import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
// NOTE: ?target=deno forces esm.sh to serve a SubtleCrypto-compatible build.
// Without it, `constructEventAsync` can fall back to Node's sync `crypto`
// which is absent in Deno Edge Runtime and throws
// "SubtleCryptoProvider cannot be used in a synchronous context".
import Stripe from "https://esm.sh/stripe@18.5.0?target=deno";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { getCorsHeadersWithStripe } from "../_shared/cors.ts";
import {
  PROJECT_METADATA,
  declaredProject,
  isForeignProject,
  isOwnProject,
  isOwnSubscription,
  lineItemsUseOwnPrice,
  ownPriceIds,
} from "../_shared/stripe-project.ts";
import {
  getInvoiceSubscriptionId,
  getPeriodEnd,
  isCheckoutSessionPaid,
  isUniqueViolation,
  unixToIso,
} from "../_shared/stripe-compat.ts";

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[STRIPE-WEBHOOK] ${step}${detailsStr}`);
};

// Track affiliate commission when a coupon is used
async function trackAffiliateCommission(
  supabaseClient: any,
  session: Stripe.Checkout.Session,
  stripe: Stripe
) {
  try {
    // Webhook payloads carry `session.discounts[]` ({ coupon, promotion_code },
    // coupon as an id string unless expanded). `total_details.breakdown` is
    // only present when explicitly expanded, so it is a secondary source.
    // deno-lint-ignore no-explicit-any
    const s = session as any;
    // deno-lint-ignore no-explicit-any
    const sessionDiscounts: any[] = Array.isArray(s.discounts) ? s.discounts : [];
    // deno-lint-ignore no-explicit-any
    const breakdownDiscounts: any[] = s.total_details?.breakdown?.discounts || [];
    if (sessionDiscounts.length === 0 && breakdownDiscounts.length === 0) {
      logStep("No discounts applied to session");
      return;
    }

    const couponRef =
      sessionDiscounts[0]?.coupon ??
      breakdownDiscounts[0]?.discount?.coupon ??
      breakdownDiscounts[0]?.discount?.source?.coupon ??
      null;
    const stripeCouponId: string | null =
      typeof couponRef === "string" ? couponRef : couponRef?.id ?? null;

    if (!stripeCouponId) {
      logStep("No coupon ID found in session");
      return;
    }

    logStep("Coupon found", { stripeCouponId });

    // Find the voucher in our database
    const { data: voucher, error: voucherError } = await supabaseClient
      .from("vouchers")
      .select("id, code")
      .eq("stripe_coupon_id", stripeCouponId)
      .maybeSingle();

    if (voucherError || !voucher) {
      logStep("Voucher not found for coupon", { stripeCouponId, error: voucherError });
      return;
    }

    logStep("Found voucher", { voucherId: voucher.id, code: voucher.code });

    // Find the affiliate linked to this voucher
    const { data: affiliateVoucher, error: avError } = await supabaseClient
      .from("affiliate_vouchers")
      .select(`
        id,
        custom_commission_type,
        custom_commission_rate,
        affiliate:affiliates!inner(
          id,
          status,
          commission_type,
          commission_rate
        )
      `)
      .eq("voucher_id", voucher.id)
      .maybeSingle();

    if (avError || !affiliateVoucher) {
      logStep("No affiliate found for voucher", { voucherId: voucher.id, error: avError });
      return;
    }

    const affiliate = affiliateVoucher.affiliate;
    
    if (affiliate.status !== 'active') {
      logStep("Affiliate is not active", { affiliateId: affiliate.id, status: affiliate.status });
      return;
    }

    logStep("Found affiliate", { affiliateId: affiliate.id });

    // Determine commission type and rate (custom overrides default)
    const commissionType = affiliateVoucher.custom_commission_type || affiliate.commission_type;
    const commissionRate = affiliateVoucher.custom_commission_rate || affiliate.commission_rate;

    // Calculate commission amount (session.amount_total is in cents)
    const orderAmount = (session.amount_total || 0) / 100; // Convert to decimal
    let commissionAmount: number;

    if (commissionType === 'percentage') {
      commissionAmount = (orderAmount * commissionRate) / 100;
    } else {
      commissionAmount = commissionRate; // Fixed amount
    }

    logStep("Calculated commission", { 
      orderAmount, 
      commissionType, 
      commissionRate, 
      commissionAmount 
    });

    // Create commission record
    const { error: commissionError } = await supabaseClient
      .from("affiliate_commissions")
      .insert({
        affiliate_id: affiliate.id,
        voucher_id: voucher.id,
        stripe_session_id: session.id,
        stripe_payment_intent_id: session.payment_intent as string,
        customer_email: session.customer_email || session.customer_details?.email,
        order_amount: orderAmount,
        commission_type: commissionType,
        commission_rate: commissionRate,
        commission_amount: commissionAmount,
        currency: session.currency?.toUpperCase() || 'EUR',
        status: 'pending'
      });

    if (commissionError) {
      logStep("ERROR creating commission", { error: commissionError });
      return;
    }

    // Update affiliate's pending balance and total earnings
    const { error: updateError } = await supabaseClient.rpc("increment_affiliate_balance", {
      p_affiliate_id: affiliate.id,
      p_amount: commissionAmount,
    });

    if (updateError) {
      logStep("ERROR updating affiliate balance", { error: updateError });
    } else {
      logStep("Commission tracked successfully", { 
        affiliateId: affiliate.id, 
        commissionAmount 
      });
    }

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logStep("ERROR in trackAffiliateCommission", { message: errorMessage });
  }
}

type CheckoutOwnership = "own" | "foreign_project" | "unproven";

/**
 * Does this paid checkout belong to EventBliss? The Stripe account is shared
 * with sibling apps, so their checkouts arrive here too and must never grant
 * Premium, an agency tier or a booking.
 *   - tagged project=EVENT            -> own
 *   - tagged for another project      -> foreign
 *   - untagged (created before the tag existed): own only on hard evidence -
 *     our booking row stores exactly this session id, the subscription bills
 *     one of our prices, or the one-time line item is our lifetime price.
 */
async function checkoutOwnership(
  stripe: Stripe,
  // deno-lint-ignore no-explicit-any
  supabaseClient: any,
  session: Stripe.Checkout.Session,
  ownPrices: ReadonlySet<string>,
): Promise<CheckoutOwnership> {
  if (isOwnProject(session.metadata)) return "own";
  if (isForeignProject(session.metadata)) return "foreign_project";

  const bookingId = session.metadata?.booking_id;
  if (bookingId) {
    const { data: booking } = await supabaseClient
      .from("marketplace_bookings")
      .select("id")
      .eq("id", bookingId)
      .eq("stripe_checkout_session_id", session.id)
      .maybeSingle();
    return booking ? "own" : "unproven";
  }

  if (session.subscription) {
    const subscriptionId = typeof session.subscription === "string" ? session.subscription : session.subscription.id;
    const subscription = await stripe.subscriptions.retrieve(subscriptionId);
    return isOwnSubscription(subscription, ownPrices) ? "own" : "unproven";
  }

  const lineItems = await stripe.checkout.sessions.listLineItems(session.id, { limit: 10 });
  return lineItemsUseOwnPrice(lineItems, ownPrices) ? "own" : "unproven";
}

/**
 * Marks the Stripe customer as an EventBliss customer so later lookups by
 * e-mail find exactly this one. A customer already tagged for a sibling app is
 * left alone. Best effort: a failure here must not undo a paid purchase.
 */
async function tagCustomerAsOwn(stripe: Stripe, customerId: string | null | undefined) {
  if (!customerId) return;
  try {
    const customer = await stripe.customers.retrieve(customerId);
    if (customer.deleted || declaredProject(customer.metadata) !== null) return;
    await stripe.customers.update(customerId, { metadata: PROJECT_METADATA });
  } catch (error) {
    logStep("WARN could not tag customer", { customerId, message: error instanceof Error ? error.message : String(error) });
  }
}

serve(async (req) => {
  const corsHeaders = getCorsHeadersWithStripe(req.headers.get("origin"));

  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
  const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  
  if (!stripeKey || !webhookSecret) {
    logStep("ERROR", { message: "Missing Stripe configuration" });
    return new Response(JSON.stringify({ error: "Server configuration error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });
  const ownPrices = ownPriceIds((name) => Deno.env.get(name));

  // Create Supabase client with service role for database updates
  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } }
  );

  try {
    const signature = req.headers.get("stripe-signature");
    if (!signature) {
      logStep("ERROR", { message: "No signature provided" });
      return new Response(JSON.stringify({ error: "No signature" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.text();
    let event: Stripe.Event;

    try {
      event = await stripe.webhooks.constructEventAsync(body, signature, webhookSecret);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      logStep("ERROR", { message: "Webhook signature verification failed", error: errorMessage });
      return new Response(JSON.stringify({ error: "Invalid signature" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    logStep("Event received", { type: event.type, id: event.id });

    // Idempotency check - skip already processed events
    const { data: existingEvent } = await supabaseClient
      .from("processed_webhook_events")
      .select("id")
      .eq("stripe_event_id", event.id)
      .maybeSingle();

    if (existingEvent) {
      logStep("Event already processed, skipping", { eventId: event.id });
      return new Response(JSON.stringify({ received: true, skipped: true }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // The processed marker is written only AFTER the handler succeeded (end
    // of try). A failing handler throws → 500 → Stripe retries. Previously the
    // marker was written first, so a failed run swallowed every retry.

    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded": {
        const session = event.data.object as Stripe.Checkout.Session;
        logStep("Checkout completed", {
          eventType: event.type,
          sessionId: session.id,
          customerId: session.customer,
          paymentStatus: session.payment_status,
        });

        // Delayed payment methods (SEPA, Sofort, …) complete the session with
        // payment_status "unpaid"; access follows on async_payment_succeeded.
        if (!isCheckoutSessionPaid(session)) {
          logStep("Checkout session not paid yet, no access granted", {
            sessionId: session.id,
            paymentStatus: session.payment_status,
          });
          break;
        }

        // Shared Stripe account: a checkout of a sibling app (or one we cannot
        // prove to be ours) grants nothing here. Answer 200 so Stripe does not
        // retry an event that is simply not for us.
        const ownership = await checkoutOwnership(stripe, supabaseClient, session, ownPrices);
        if (ownership !== "own") {
          logStep("Checkout does not belong to EventBliss, ignored", { sessionId: session.id, ownership });
          break;
        }

        // Marketplace booking? Route to marketplace handling instead of the
        // subscription flow. This makes a SINGLE Stripe Dashboard endpoint
        // work for both worlds — if the user also has a dedicated
        // marketplace-webhook endpoint, that one processes it independently
        // (separate idempotency keys; the booking update is guarded by status = pending_payment).
        const isMarketplace =
          session.metadata?.source === "marketplace" ||
          !!session.metadata?.booking_id;
        if (isMarketplace) {
          const bookingId = session.metadata?.booking_id;
          if (bookingId) {
            logStep("Routing marketplace checkout.session.completed", { bookingId });

            // Determine status based on service.auto_confirm — mirror of
            // marketplace-webhook logic
            const { data: booking } = await supabaseClient
              .from("marketplace_bookings")
              .select("service_id")
              .eq("id", bookingId)
              .single();
            let newStatus = "pending_confirmation";
            if (booking?.service_id) {
              const { data: service } = await supabaseClient
                .from("marketplace_services")
                .select("auto_confirm")
                .eq("id", booking.service_id)
                .single();
              if (service?.auto_confirm) newStatus = "confirmed";
            }
            const paymentIntentId = typeof session.payment_intent === "string"
              ? session.payment_intent
              : session.payment_intent?.id || null;
            const update: Record<string, unknown> = {
              status: newStatus,
              stripe_payment_intent_id: paymentIntentId,
              stripe_checkout_session_id: session.id,
            };
            if (newStatus === "confirmed") update.confirmed_at = new Date().toISOString();

            // Only advance a booking still waiting for payment —
            // marketplace-verify-payment / marketplace-webhook may already
            // have moved it on; a late duplicate must not reset it.
            const { data: updatedRows, error: updateError } = await supabaseClient
              .from("marketplace_bookings")
              .update(update)
              .eq("id", bookingId)
              .eq("status", "pending_payment")
              .select("id");
            if (updateError) {
              logStep("ERROR updating marketplace booking", { bookingId, error: updateError });
              throw new Error(`Marketplace booking update failed: ${updateError.message}`);
            }
            logStep(
              updatedRows && updatedRows.length > 0
                ? "Marketplace booking updated via stripe-webhook"
                : "Marketplace booking not in pending_payment, left unchanged",
              { bookingId, newStatus },
            );
          }
          break;
        }

        // Track affiliate commission if a coupon was used
        await trackAffiliateCommission(supabaseClient, session, stripe);

        const customerId = session.customer as string;
        await tagCustomerAsOwn(stripe, customerId);
        const customerEmail = session.customer_email || session.customer_details?.email;
        const planType = session.metadata?.plan_type || "monthly";
        let userId = session.metadata?.user_id;

        // B2B Agency tier subscription: route to agency_marketplace_subscriptions
        if (planType.startsWith("agency_") && session.subscription) {
          const tier = session.metadata?.tier as "professional" | "enterprise";
          const agencyId = session.metadata?.agency_id;
          const subscriptionId = session.subscription as string;
          if (!agencyId || (tier !== "professional" && tier !== "enterprise")) {
            logStep("Agency checkout missing agency_id or invalid tier", { agencyId, tier });
            break;
          }
          const subscription = await stripe.subscriptions.retrieve(subscriptionId);
          const agencyExpiresAt = unixToIso(getPeriodEnd(subscription));
          const agencyRow: Record<string, unknown> = {
            agency_id: agencyId,
            tier,
            stripe_subscription_id: subscriptionId,
            stripe_customer_id: customerId,
            started_at: unixToIso(subscription.start_date) ?? new Date().toISOString(),
            is_active: true,
          };
          if (agencyExpiresAt) {
            agencyRow.expires_at = agencyExpiresAt;
          } else {
            logStep("WARN agency subscription has no period end, expires_at left unset", { subscriptionId });
          }
          const { error: agencyUpsertError } = await supabaseClient
            .from("agency_marketplace_subscriptions")
            .upsert(agencyRow, { onConflict: "agency_id" });
          if (agencyUpsertError) {
            throw new Error(`Agency subscription upsert failed: ${agencyUpsertError.message}`);
          }
          const { error: agencyTierError } = await supabaseClient
            .from("agencies")
            .update({ marketplace_tier: tier })
            .eq("id", agencyId);
          if (agencyTierError) {
            throw new Error(`Agency tier update failed: ${agencyTierError.message}`);
          }
          logStep("Agency tier subscription created", { agencyId, tier, subscriptionId });
          break;
        }

        // Fallback: Find user by email if user_id is missing from metadata
        if (!userId && customerEmail) {
          logStep("No user_id in metadata, searching by email", { email: customerEmail });
          
          const { data: profile, error: profileError } = await supabaseClient
            .from("profiles")
            .select("id")
            .eq("email", customerEmail)
            .maybeSingle();
          
          if (profileError) {
            logStep("Error searching profile by email", { error: profileError });
          } else if (profile) {
            userId = profile.id;
            logStep("Found user by email", { userId, email: customerEmail });
          }
        }

        if (!userId) {
          logStep("ERROR", { message: "No user_id found by metadata or email", customerEmail });
          break;
        }

        // Determine subscription details based on plan type
        if (planType === "lifetime") {
          // Lifetime purchase - no expiration
          logStep("Processing lifetime purchase", { userId, customerId });
          
          const { error: lifetimeError } = await supabaseClient
            .from("subscriptions")
            .upsert({
              user_id: userId,
              plan: "premium",
              provider: "stripe",
              plan_type: "lifetime",
              // Price id is not on the session object without expanding
              // line items — skip it for one-time payments.
              stripe_customer_id: customerId,
              stripe_subscription_id: null, // No subscription for one-time payments
              expires_at: null, // Lifetime = no expiration
              started_at: new Date().toISOString(),
            }, { onConflict: "user_id" });
          if (lifetimeError) {
            throw new Error(`Lifetime subscription upsert failed: ${lifetimeError.message}`);
          }

          logStep("Lifetime subscription created", { userId });
        } else if (session.subscription) {
          // Monthly subscription
          const subscriptionId = session.subscription as string;
          const subscription = await stripe.subscriptions.retrieve(subscriptionId);
          
          logStep("Processing monthly subscription", { userId, subscriptionId });
          
          const periodEndIso = unixToIso(getPeriodEnd(subscription));
          if (!periodEndIso) {
            // expires_at: null would read as LIFETIME premium — fail loudly so
            // Stripe retries and the log shows the payload gap.
            throw new Error(`Subscription ${subscriptionId} has no current_period_end`);
          }
          const { error: subUpsertError } = await supabaseClient
            .from("subscriptions")
            .upsert({
              user_id: userId,
              plan: "premium",
              provider: "stripe",
              plan_type: planType,
              product_id: subscription.items.data[0]?.price?.id ?? null,
              stripe_customer_id: customerId,
              stripe_subscription_id: subscriptionId,
              expires_at: periodEndIso,
              started_at: unixToIso(subscription.start_date) ?? new Date().toISOString(),
            }, { onConflict: "user_id" });
          if (subUpsertError) {
            throw new Error(`Subscription upsert failed: ${subUpsertError.message}`);
          }
          
          logStep("Monthly subscription created", { userId, subscriptionId });
        }
        break;
      }

      case "checkout.session.async_payment_failed": {
        const session = event.data.object as Stripe.Checkout.Session;
        // No access was granted for the unpaid session, so nothing to revoke.
        // Marketplace bookings stay in pending_payment (the booking_status
        // enum has no payment_failed value).
        logStep("Async checkout payment failed", {
          sessionId: session.id,
          customerId: session.customer,
          bookingId: session.metadata?.booking_id ?? null,
          userId: session.metadata?.user_id ?? null,
          planType: session.metadata?.plan_type ?? null,
        });
        break;
      }

      case "charge.refunded": {
        // Also mirror the marketplace-webhook refund handling here so a
        // single Stripe endpoint can cover both subscription and
        // marketplace refunds.
        const charge = event.data.object as Stripe.Charge;
        const paymentIntentId = typeof charge.payment_intent === "string"
          ? charge.payment_intent
          : charge.payment_intent?.id || null;
        if (paymentIntentId) {
          const { data: mpBooking } = await supabaseClient
            .from("marketplace_bookings")
            .select("id")
            .eq("stripe_payment_intent_id", paymentIntentId)
            .maybeSingle();
          if (mpBooking) {
            const refundAmountCents = charge.amount_refunded || 0;
            await supabaseClient
              .from("marketplace_bookings")
              .update({
                status: "refunded",
                stripe_refund_id: charge.refunds?.data?.[0]?.id || null,
                refund_amount_cents: refundAmountCents,
                refunded_at: new Date().toISOString(),
              })
              .eq("id", mpBooking.id);
            logStep("Marketplace booking refunded via stripe-webhook", {
              bookingId: mpBooking.id,
              refundAmountCents,
            });
          }
        }
        break;
      }

      case "customer.subscription.updated": {
        const subscription = event.data.object as Stripe.Subscription;
        logStep("Subscription updated", { subscriptionId: subscription.id, status: subscription.status });

        // Check if this is an agency tier subscription first
        const { data: agencySub } = await supabaseClient
          .from("agency_marketplace_subscriptions")
          .select("agency_id, tier")
          .eq("stripe_subscription_id", subscription.id)
          .maybeSingle();

        if (agencySub) {
          const isActive = subscription.status === "active" || subscription.status === "trialing";
          const agencyUpdate: Record<string, unknown> = { is_active: isActive };
          const agencyExpiresAt = unixToIso(getPeriodEnd(subscription));
          if (agencyExpiresAt) {
            agencyUpdate.expires_at = agencyExpiresAt;
          } else {
            logStep("WARN no period end on agency subscription, expires_at unchanged", { subscriptionId: subscription.id });
          }
          const { error: agencyUpdateError } = await supabaseClient
            .from("agency_marketplace_subscriptions")
            .update(agencyUpdate)
            .eq("stripe_subscription_id", subscription.id);
          if (agencyUpdateError) {
            throw new Error(`Agency subscription update failed: ${agencyUpdateError.message}`);
          }
          if (!isActive) {
            await supabaseClient
              .from("agencies")
              .update({ marketplace_tier: "starter" })
              .eq("id", agencySub.agency_id);
          }
          logStep("Agency subscription updated", { agencyId: agencySub.agency_id, isActive });
          break;
        }

        // Find user by stripe_subscription_id
        const { data: existingSub } = await supabaseClient
          .from("subscriptions")
          .select("user_id")
          .eq("stripe_subscription_id", subscription.id)
          .maybeSingle();

        if (existingSub) {
          if (subscription.status === "active") {
            const renewUpdate: Record<string, unknown> = { plan: "premium" };
            const renewExpiresAt = unixToIso(getPeriodEnd(subscription));
            if (renewExpiresAt) {
              renewUpdate.expires_at = renewExpiresAt;
            } else {
              logStep("WARN no period end on subscription, expires_at unchanged", { subscriptionId: subscription.id });
            }
            const { error: renewError } = await supabaseClient
              .from("subscriptions")
              .update(renewUpdate)
              .eq("stripe_subscription_id", subscription.id);
            if (renewError) {
              throw new Error(`Subscription renew update failed: ${renewError.message}`);
            }
            
            logStep("Subscription renewed", { userId: existingSub.user_id });
          } else if (subscription.status === "canceled" || subscription.status === "unpaid") {
            await supabaseClient
              .from("subscriptions")
              .update({
                plan: "free",
                expires_at: null,
              })
              .eq("stripe_subscription_id", subscription.id);
            
            logStep("Subscription canceled", { userId: existingSub.user_id });
          }
        }
        break;
      }

      case "customer.subscription.deleted": {
        const subscription = event.data.object as Stripe.Subscription;
        logStep("Subscription deleted", { subscriptionId: subscription.id });

        // Handle agency tier cancellation first
        const { data: agencySub } = await supabaseClient
          .from("agency_marketplace_subscriptions")
          .select("agency_id")
          .eq("stripe_subscription_id", subscription.id)
          .maybeSingle();

        if (agencySub) {
          await supabaseClient
            .from("agency_marketplace_subscriptions")
            .update({ tier: "starter", is_active: false, expires_at: new Date().toISOString() })
            .eq("stripe_subscription_id", subscription.id);
          await supabaseClient
            .from("agencies")
            .update({ marketplace_tier: "starter" })
            .eq("id", agencySub.agency_id);
          logStep("Agency tier downgraded to starter", { agencyId: agencySub.agency_id });
          break;
        }

        await supabaseClient
          .from("subscriptions")
          .update({
            plan: "free",
            stripe_subscription_id: null,
            expires_at: null,
          })
          .eq("stripe_subscription_id", subscription.id);
        
        logStep("User downgraded to free");
        break;
      }

      case "invoice.payment_succeeded": {
        const invoice = event.data.object as Stripe.Invoice;
        // Basil: invoice.subscription moved to invoice.parent.subscription_details.subscription
        const invoiceSubscriptionId = getInvoiceSubscriptionId(invoice);
        if (!invoiceSubscriptionId) {
          logStep("Invoice not linked to a subscription, ignoring", { invoiceId: invoice.id });
          break;
        }
        const subscription = await stripe.subscriptions.retrieve(invoiceSubscriptionId);
        const invoiceExpiresAt = unixToIso(getPeriodEnd(subscription));

        logStep("Invoice paid, updating subscription", { subscriptionId: subscription.id });

        if (!invoiceExpiresAt) {
          logStep("WARN no period end on subscription, skipping expires_at update", { subscriptionId: subscription.id });
          break;
        }

        const { error: invoiceUpdateError } = await supabaseClient
          .from("subscriptions")
          .update({ plan: "premium", expires_at: invoiceExpiresAt })
          .eq("stripe_subscription_id", subscription.id);
        if (invoiceUpdateError) {
          throw new Error(`Invoice subscription update failed: ${invoiceUpdateError.message}`);
        }
        break;
      }

      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice;
        logStep("Payment failed", { invoiceId: invoice.id, customerId: invoice.customer });
        // Optionally mark subscription as past_due or send notification
        break;
      }

      default:
        logStep("Unhandled event type", { type: event.type });
    }

    // Mark as processed only after success. A unique violation means a
    // concurrent delivery of the same event finished first — still success.
    const { error: markError } = await supabaseClient
      .from("processed_webhook_events")
      .insert({ stripe_event_id: event.id, event_type: event.type });
    if (markError && !isUniqueViolation(markError)) {
      // Processing already succeeded and the handlers are idempotent, so a
      // redelivery is harmless — log instead of failing the delivery.
      logStep("WARN could not record processed event", { eventId: event.id, error: markError.message });
    }

    return new Response(JSON.stringify({ received: true }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logStep("ERROR", { message: errorMessage });
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});