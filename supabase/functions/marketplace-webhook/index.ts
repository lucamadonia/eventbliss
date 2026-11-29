import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
// ?target=deno for SubtleCrypto-safe build (see stripe-webhook for details)
import Stripe from "https://esm.sh/stripe@18.5.0?target=deno";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { getCorsHeadersWithStripe } from "../_shared/cors.ts";
import { isCheckoutSessionPaid, isUniqueViolation } from "../_shared/stripe-compat.ts";
import { isForeignProject, isOwnProject } from "../_shared/stripe-project.ts";

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[MARKETPLACE-WEBHOOK] ${step}${detailsStr}`);
};

serve(async (req) => {
  const corsHeaders = getCorsHeadersWithStripe(req.headers.get("origin"));

  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
  const webhookSecret = Deno.env.get("STRIPE_MARKETPLACE_WEBHOOK_SECRET");

  if (!stripeKey || !webhookSecret) {
    logStep("ERROR", { message: "Missing Stripe configuration" });
    return new Response(JSON.stringify({ error: "Server configuration error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });

  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } },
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

    // Idempotency. Namespaced with "mp_" because stripe-webhook receives the
    // SAME event ids: with a shared key, a no-op here (e.g. a subscription
    // checkout without booking_id) would mark the event and make
    // stripe-webhook skip the premium grant. The booking update is guarded by
    // status = pending_payment, so both endpoints processing it is safe.
    const idempotencyKey = `mp_${event.id}`;
    const { data: existingEvent } = await supabaseClient
      .from("processed_webhook_events")
      .select("id")
      .eq("stripe_event_id", idempotencyKey)
      .maybeSingle();

    if (existingEvent) {
      logStep("Event already processed, skipping", { eventId: event.id });
      return new Response(JSON.stringify({ received: true, skipped: true }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // The processed marker is written only after the handler succeeded (end
    // of try) so a failed run is retried by Stripe instead of being skipped.

    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded": {
        const session = event.data.object as Stripe.Checkout.Session;
        const bookingId = session.metadata?.booking_id;

        if (!bookingId) {
          logStep("No booking_id in session metadata, skipping (not a marketplace payment)");
          break;
        }

        logStep("Checkout completed for booking", {
          eventType: event.type,
          bookingId,
          sessionId: session.id,
          paymentStatus: session.payment_status,
        });

        // Delayed payment methods finish with payment_status "unpaid"; the
        // booking is confirmed later on async_payment_succeeded.
        if (!isCheckoutSessionPaid(session)) {
          logStep("Session not paid yet, booking stays pending_payment", {
            bookingId,
            paymentStatus: session.payment_status,
          });
          break;
        }

        // Shared Stripe account: sibling apps also send booking_id metadata.
        // A session tagged for another project is not ours; an untagged one
        // counts only if our booking row stores exactly this session id.
        if (isForeignProject(session.metadata)) {
          logStep("Checkout of another project ignored", { sessionId: session.id });
          break;
        }

        // Fetch the booking to check auto_confirm on its service
        let bookingQuery = supabaseClient
          .from("marketplace_bookings")
          .select("service_id")
          .eq("id", bookingId);
        if (!isOwnProject(session.metadata)) {
          bookingQuery = bookingQuery.eq("stripe_checkout_session_id", session.id);
        }
        const { data: booking } = await bookingQuery.maybeSingle();
        if (!booking) {
          logStep("No EventBliss booking for this checkout, ignored", { bookingId, sessionId: session.id });
          break;
        }

        let newStatus = "pending_confirmation";

        if (booking?.service_id) {
          const { data: service } = await supabaseClient
            .from("marketplace_services")
            .select("auto_confirm")
            .eq("id", booking.service_id)
            .single();

          if (service?.auto_confirm) {
            newStatus = "confirmed";
          }
        }

        const paymentIntentId = typeof session.payment_intent === "string"
          ? session.payment_intent
          : session.payment_intent?.id || null;

        const updateData: Record<string, any> = {
          status: newStatus,
          stripe_payment_intent_id: paymentIntentId,
          stripe_checkout_session_id: session.id,
        };

        if (newStatus === "confirmed") {
          updateData.confirmed_at = new Date().toISOString();
        }

        // Only advance a booking still waiting for payment — stripe-webhook or
        // marketplace-verify-payment may already have moved it on.
        const { data: updatedRows, error: updateError } = await supabaseClient
          .from("marketplace_bookings")
          .update(updateData)
          .eq("id", bookingId)
          .eq("status", "pending_payment")
          .select("id");

        if (updateError) {
          logStep("ERROR updating booking", { error: updateError, bookingId });
          throw new Error(`Booking update failed: ${updateError.message}`);
        }
        logStep(
          updatedRows && updatedRows.length > 0
            ? "Booking updated"
            : "Booking not in pending_payment, left unchanged",
          { bookingId, newStatus },
        );

        break;
      }

      case "checkout.session.async_payment_failed": {
        const session = event.data.object as Stripe.Checkout.Session;
        // Booking stays pending_payment (booking_status has no failed value).
        logStep("Async payment failed, booking stays pending_payment", {
          bookingId: session.metadata?.booking_id ?? null,
          sessionId: session.id,
        });
        break;
      }

      case "charge.refunded": {
        const charge = event.data.object as Stripe.Charge;
        const paymentIntentId = typeof charge.payment_intent === "string"
          ? charge.payment_intent
          : charge.payment_intent?.id || null;

        if (!paymentIntentId) {
          logStep("No payment_intent on charge, skipping");
          break;
        }

        logStep("Charge refunded", { paymentIntentId, chargeId: charge.id });

        // Find booking by payment intent
        const { data: booking, error: findError } = await supabaseClient
          .from("marketplace_bookings")
          .select("id")
          .eq("stripe_payment_intent_id", paymentIntentId)
          .maybeSingle();

        if (findError || !booking) {
          logStep("No marketplace booking found for payment intent", { paymentIntentId });
          break;
        }

        const refundAmountCents = charge.amount_refunded || 0;

        const { error: updateError } = await supabaseClient
          .from("marketplace_bookings")
          .update({
            status: "refunded",
            stripe_refund_id: charge.refunds?.data?.[0]?.id || null,
            refund_amount_cents: refundAmountCents,
            refunded_at: new Date().toISOString(),
          })
          .eq("id", booking.id);

        if (updateError) {
          logStep("ERROR updating booking for refund", { error: updateError, bookingId: booking.id });
          throw new Error(`Booking refund update failed: ${updateError.message}`);
        } else {
          logStep("Booking refunded", { bookingId: booking.id, refundAmountCents });
        }

        break;
      }

      case "transfer.created": {
        const transfer = event.data.object as Stripe.Transfer;
        logStep("Transfer created", {
          transferId: transfer.id,
          amount: transfer.amount,
          destination: transfer.destination,
        });

        // Optional: track transfer on the booking if metadata contains booking_id
        const sourceTransaction = transfer.source_transaction;
        if (sourceTransaction) {
          // Try to find a booking linked to this transfer's payment intent
          // This is informational logging — no booking update required
          logStep("Transfer source transaction", { sourceTransaction });
        }

        break;
      }

      default:
        logStep("Unhandled event type", { type: event.type });
    }

    // Mark processed only after success; a unique violation = a concurrent
    // delivery of the same event finished first.
    const { error: markError } = await supabaseClient
      .from("processed_webhook_events")
      .insert({ stripe_event_id: idempotencyKey, event_type: `marketplace.${event.type}` });
    if (markError && !isUniqueViolation(markError)) {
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
