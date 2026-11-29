import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { getCorsHeaders } from "../_shared/cors.ts";
import { findOwnSubscription, isForeignProject, isMissingResource, ownCustomerCandidates, ownPriceIds, pickOwnCustomer } from "../_shared/stripe-project.ts";

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[CUSTOMER-PORTAL] ${step}${detailsStr}`);
};

serve(async (req) => {
  const corsHeaders = getCorsHeaders(req.headers.get("origin"));

  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    logStep("Function started");

    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) throw new Error("STRIPE_SECRET_KEY is not set");
    logStep("Stripe key verified");

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } }
    );

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("No authorization header provided");
    logStep("Authorization header found");

    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userError } = await supabaseClient.auth.getUser(token);
    if (userError) throw new Error(`Authentication error: ${userError.message}`);
    const user = userData.user;
    if (!user?.email) throw new Error("User not authenticated or email not available");
    logStep("User authenticated", { userId: user.id, email: user.email });

    const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });
    // Shared Stripe account: open the portal only for the EventBliss customer.
    // The first customer with this e-mail may belong to a sibling app, and its
    // portal would show and let the user cancel that subscription.
    const ownPrices = ownPriceIds((name) => Deno.env.get(name));
    const customers = await stripe.customers.list({ email: user.email, limit: 20 });
    // The customer id our own webhook stored (covers lifetime buyers, who have
    // no subscription to find them by).
    const { data: storedSub } = await supabaseClient
      .from("subscriptions")
      .select("stripe_customer_id")
      .eq("user_id", user.id)
      .maybeSingle();
    const storedCustomerId: string | null = storedSub?.stripe_customer_id ?? null;

    const withSubscription = await findOwnSubscription<Stripe.Subscription>(
      ownCustomerCandidates(storedCustomerId, customers.data),
      async (id) => (await stripe.subscriptions.list({ customer: id, status: "active", limit: 20 })).data,
      ownPrices,
    );
    let ownCustomerId = withSubscription?.customerId ?? pickOwnCustomer(customers.data)?.id;
    if (!ownCustomerId && storedCustomerId) {
      // Use the stored id only if it still exists in this Stripe account and
      // is not tagged for a sibling app.
      try {
        const stored = await stripe.customers.retrieve(storedCustomerId);
        if (!stored.deleted && !isForeignProject(stored.metadata)) ownCustomerId = stored.id;
      } catch (error) {
        if (!isMissingResource(error)) throw error;
      }
    }

    if (!ownCustomerId) {
      logStep("No Stripe customer found - user has never subscribed");
      return new Response(JSON.stringify({ 
        error: "no_subscription",
        message: "You don't have an active subscription yet. Please subscribe first." 
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 404,
      });
    }
    
    const customerId = ownCustomerId;
    logStep("Found Stripe customer", { customerId });

    const origin = req.headers.get("origin") || "https://event-bliss.com";
    // Own portal configuration (EventBliss branding and products). Without it
    // Stripe uses the account default, which another app may have branded.
    const portalConfiguration = Deno.env.get("STRIPE_PORTAL_CONFIGURATION_ID")?.trim();
    const portalSession = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: `${origin}/premium`,
      ...(portalConfiguration ? { configuration: portalConfiguration } : {}),
    });
    logStep("Customer portal session created", { sessionId: portalSession.id, url: portalSession.url });

    return new Response(JSON.stringify({ url: portalSession.url }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logStep("ERROR in customer-portal", { message: errorMessage });
    return new Response(JSON.stringify({ error: errorMessage }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
