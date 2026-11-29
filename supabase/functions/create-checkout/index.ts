import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { getCorsHeaders } from "../_shared/cors.ts";
import { resolveReturnOrigin } from "../_shared/edge-guards.ts";
import { PROJECT_METADATA, pickOwnCustomer } from "../_shared/stripe-project.ts";

// Price IDs are configured via Supabase secrets (no hardcoded fallbacks —
// the function fails loudly if a price is not configured for the current
// Stripe account).
const PRICE_ENV_VARS = {
  monthly: "STRIPE_PRICE_MONTHLY",
  yearly: "STRIPE_PRICE_YEARLY",
  lifetime: "STRIPE_PRICE_LIFETIME",
} as const;

function getPriceId(planType: string): string {
  const envVar =
    PRICE_ENV_VARS[planType as keyof typeof PRICE_ENV_VARS] ??
    PRICE_ENV_VARS.monthly;
  const priceId = Deno.env.get(envVar);
  if (!priceId) throw new Error(`${envVar} not configured`);
  return priceId;
}

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[CREATE-CHECKOUT] ${step}${detailsStr}`);
};

serve(async (req) => {
  const corsHeaders = getCorsHeaders(req.headers.get("origin"));

  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_ANON_KEY") ?? ""
  );

  try {
    logStep("Function started");

    // Parse request body for plan_type and locale
    let planType = "monthly";
    let locale = "de";
    let returnOrigin = "";
    try {
      const body = await req.json();
      planType = body.plan_type || "monthly";
      locale = body.locale || "de";
      returnOrigin = body.return_origin || "";
    } catch {
      // No body or invalid JSON, use default
    }

    // Map our locale codes to Stripe-supported locales
    const stripeLocaleMap: Record<string, string> = {
      de: "de",
      en: "en",
      es: "es",
      fr: "fr",
      it: "it",
      nl: "nl",
      pt: "pt",
      pl: "pl",
      tr: "tr",
      ar: "ar",
    };
    const stripeLocale = stripeLocaleMap[locale] || "de";

    logStep("Plan type and locale requested", { planType, locale, stripeLocale });

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("No authorization header provided");
    
    const token = authHeader.replace("Bearer ", "");
    const { data } = await supabaseClient.auth.getUser(token);
    const user = data.user;
    if (!user?.email) throw new Error("User not authenticated or email not available");
    logStep("User authenticated", { userId: user.id, email: user.email });

    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) throw new Error("STRIPE_SECRET_KEY is not set");

    const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });
    
    // Check if customer already exists
    // Shared Stripe account: the same e-mail can belong to a customer of a
    // sibling app. Reuse only a customer tagged for EventBliss; otherwise let
    // Checkout create a fresh one (the webhook tags it after payment).
    const customers = await stripe.customers.list({ email: user.email, limit: 20 });
    const customerId = pickOwnCustomer(customers.data)?.id;
    if (customerId) logStep("Found existing EventBliss customer", { customerId });

    // Never trust a raw body origin for Stripe redirects (open redirect /
    // phishing via our checkout). Only our own hosts are honoured.
    const origin = resolveReturnOrigin(req, returnOrigin);
    const priceId = getPriceId(planType);
    const mode = planType === "lifetime" ? "payment" : "subscription";
    
    logStep("Selected price", { priceId, mode, planType });

    logStep("Creating checkout session", { priceId, mode, planType });

    const checkoutMetadata = { ...PROJECT_METADATA, user_id: user.id, plan_type: planType };

    // Create checkout session with locale for Stripe UI
    // Use English locale and allow promotion codes for coupon input
    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      customer_email: customerId ? undefined : user.email,
      line_items: [
        {
          price: priceId,
          quantity: 1,
        },
      ],
      mode: mode,
      locale: "en", // Always English for Stripe UI
      allow_promotion_codes: true, // Allow users to enter coupon codes
      success_url: `${origin}/premium?success=true`,
      cancel_url: `${origin}/premium?canceled=true`,
      client_reference_id: user.id,
      metadata: checkoutMetadata,
      // The tag must also sit on what Stripe bills later: renewals read the
      // subscription, one-time (lifetime) payments read the payment intent.
      ...(mode === "subscription"
        ? { subscription_data: { metadata: checkoutMetadata } }
        : {
          payment_intent_data: { metadata: checkoutMetadata },
          // Stripe rejects customer_creation together with an existing customer.
          ...(customerId ? {} : { customer_creation: "always" as const }),
        }),
    });

    logStep("Checkout session created", { sessionId: session.id, url: session.url });

    return new Response(JSON.stringify({ url: session.url }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logStep("ERROR", { message: errorMessage });
    return new Response(JSON.stringify({ error: errorMessage }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
