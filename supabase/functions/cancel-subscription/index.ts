import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { getCorsHeaders } from "../_shared/cors.ts";
import { findOwnSubscription, ownCustomerCandidates, ownPriceIds } from "../_shared/stripe-project.ts";
import { getPeriodEnd, unixToIso } from "../_shared/stripe-compat.ts";

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[CANCEL-SUBSCRIPTION] ${step}${detailsStr}`);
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

    // Check for subscription in database
    const { data: dbSub } = await supabaseClient
      .from("subscriptions")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle();

    // Check if it's a lifetime subscription (cannot be cancelled)
    if (dbSub && dbSub.plan === "premium" && !dbSub.stripe_subscription_id && !dbSub.expires_at) {
      throw new Error("Lifetime subscriptions cannot be cancelled");
    }

    const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });
    // Shared Stripe account: cancel ONLY an EventBliss subscription. The first
    // active subscription of the first customer with this e-mail may belong to
    // a sibling app.
    const ownPrices = ownPriceIds((name) => Deno.env.get(name));
    const customers = await stripe.customers.list({ email: user.email, limit: 20 });
    const own = await findOwnSubscription<Stripe.Subscription>(
      ownCustomerCandidates(dbSub?.stripe_customer_id, customers.data),
      async (id) => (await stripe.subscriptions.list({ customer: id, status: "active", limit: 20 })).data,
      ownPrices,
    );

    if (!own) {
      throw new Error("No active subscription found to cancel");
    }

    const subscription = own.subscription;
    logStep("Found active subscription", { subscriptionId: subscription.id, customerId: own.customerId });

    // Cancel at period end (not immediately)
    const cancelledSubscription = await stripe.subscriptions.update(subscription.id, {
      cancel_at_period_end: true,
    });

    // Basil: current_period_end lives on the items; `cancel_at` is set by
    // Stripe when cancel_at_period_end is true. Prefer it, fall back to the
    // period end; null (never NaN) if neither is present.
    const cancelDate =
      unixToIso(cancelledSubscription.cancel_at) ??
      unixToIso(getPeriodEnd(cancelledSubscription));

    logStep("Subscription cancelled at period end", {
      subscriptionId: cancelledSubscription.id,
      cancelAt: cancelDate,
    });

    return new Response(JSON.stringify({ 
      success: true,
      cancel_at: cancelDate,
      message: "Subscription will be cancelled at the end of the billing period"
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logStep("ERROR in cancel-subscription", { message: errorMessage });
    return new Response(JSON.stringify({ error: errorMessage }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
