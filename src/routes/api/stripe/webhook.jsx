import { createFileRoute } from "@tanstack/react-router";
import { secrets } from "base44:runtime";
import { recordPartnerInvoice, PARTNER_VERSION } from "@/lib/creator-partner-fns";

const encoder = new TextEncoder();
const hex = bytes => Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, "0")).join("");
const safeEqual = (a, b) => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};
async function verifyStripeSignature(rawBody, header, secret) {
  const parts = Object.fromEntries(header.split(",").map(part => part.trim().split("=", 2)));
  const timestamp = Number(parts.t);
  const signatures = header.split(",").map(part => part.trim()).filter(part => part.startsWith("v1=")).map(part => part.slice(3));
  if (!timestamp || Math.abs(Date.now() / 1000 - timestamp) > 300 || !signatures.length) return false;
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const digest = hex(await crypto.subtle.sign("HMAC", key, encoder.encode(timestamp + "." + rawBody)));
  return signatures.some(signature => safeEqual(signature, digest));
}
function localStatus(status) {
  if (status === "active") return "active";
  if (status === "trialing") return "trialing";
  if (status === "past_due") return "past_due";
  if (status === "canceled") return "cancelled";
  return "inactive";
}
async function stripeRequest(path, method = "GET", form = null) {
  const key = secrets.get("STRIPE_SECRET_KEY");
  if (!key) throw new Error("STRIPE_SECRET_KEY is not configured.");
  const response = await fetch("https://api.stripe.com/v1/" + path, {
    method,
    headers: { Authorization: "Bearer " + key, ...(form ? { "Content-Type": "application/x-www-form-urlencoded" } : {}) },
    ...(form ? { body: form.toString() } : {}),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body?.error?.message || "Stripe API request failed.");
  return body;
}
const stripeGet = path => stripeRequest(path);
async function saveInvoiceLedger(db, invoice, status, eventId) {
  const invoiceId = invoice.id;
  if (!invoiceId) return;
  const subscriptionRef = invoice.subscription || invoice.parent?.subscription_details?.subscription;
  const subscriptionId = typeof subscriptionRef === "string" ? subscriptionRef : subscriptionRef?.id || "";
  const customerId = typeof invoice.customer === "string" ? invoice.customer : invoice.customer?.id || "";
  const subscriptions = subscriptionId ? await db.UserSubscription.filter({ stripe_subscription_id: subscriptionId }, "-created_date", 1, 0) : [];
  const linePeriod = invoice.lines?.data?.[0]?.period || {};
  const taxRows = invoice.total_taxes || invoice.total_tax_amounts || [];
  const taxCents = taxRows.reduce((sum, row) => sum + Number(row.amount || 0), 0);
  const existing = (await db.PaymentLedgerEntry.filter({ stripe_invoice_id: invoiceId }, "-created_date", 1, 0))[0];
  if (existing && status === "failed" && ["paid","refunded","disputed"].includes(existing.status)) return existing;
  const payload = {
    stripe_invoice_id: invoiceId,
    stripe_customer_id: customerId,
    stripe_subscription_id: subscriptionId,
    user_id: subscriptions[0]?.user_id || "",
    customer_email: invoice.customer_email || invoice.customer_details?.email || "",
    currency: String(invoice.currency || "gbp").toUpperCase(),
    amount_paid_cents: Number(invoice.amount_paid || 0),
    amount_due_cents: Number(invoice.amount_due || 0),
    tax_cents: taxCents,
    refund_amount_cents: Number(existing?.refund_amount_cents || 0),
    status: ["refunded","disputed"].includes(existing?.status) ? existing.status : status,
    billing_reason: invoice.billing_reason || "",
    ...(linePeriod.start ? { period_start: new Date(linePeriod.start * 1000).toISOString() } : {}),
    ...(linePeriod.end ? { period_end: new Date(linePeriod.end * 1000).toISOString() } : {}),
    ...(invoice.status_transitions?.paid_at ? { paid_at: new Date(invoice.status_transitions.paid_at * 1000).toISOString() } : {}),
    ...(invoice.invoice_pdf ? { invoice_pdf_url: invoice.invoice_pdf } : {}),
    ...(invoice.hosted_invoice_url ? { hosted_invoice_url: invoice.hosted_invoice_url } : {}),
    source_event_id: eventId,
  };
  if (existing) return db.PaymentLedgerEntry.update(existing.id, payload);
  return db.PaymentLedgerEntry.create(payload);
}
async function saveStripeSubscription(db, stripeSub, fallback = {}) {
  const userId = stripeSub.metadata?.user_id || fallback.user_id;
  const tierCode = stripeSub.metadata?.tier_code || fallback.tier_code;
  if (!userId || !["starter", "pro", "premium"].includes(tierCode)) return false;
  const rows = await db.UserSubscription.filter({ stripe_subscription_id: stripeSub.id }, "-created_date", 1, 0);
  const existing = rows[0] || (await db.UserSubscription.filter({ user_id: userId }, "-created_date", 1, 0))[0];
  const status = localStatus(stripeSub.status);
  const item = stripeSub.items?.data?.[0];
  const customerId = typeof stripeSub.customer === "string" ? stripeSub.customer : stripeSub.customer?.id;
  const currency = (item?.price?.currency || fallback.currency || "usd").toUpperCase();
  const sameSubscription = existing?.stripe_subscription_id === stripeSub.id;
  if (!sameSubscription && existing?.stripe_subscription_id && (!["active","trialing"].includes(status) || ["active","trialing","past_due"].includes(existing.status))) return false;
  const firstStart = stripeSub.start_date || stripeSub.created || item?.current_period_start || stripeSub.current_period_start;
  if (!firstStart && !(sameSubscription && existing?.started_at)) throw Error("Subscription start timestamp missing.");
  const startedAt = sameSubscription && existing?.started_at ? existing.started_at : new Date(firstStart * 1000).toISOString();
  const resetStreak = !!existing && existing.stripe_subscription_id !== stripeSub.id;
  const payload = {
    user_id: userId, tier_code: tierCode, status, currency, started_at: startedAt,
    streak_months: resetStreak ? 0 : Number(existing?.streak_months || 0),
    stripe_customer_id: customerId, stripe_subscription_id: stripeSub.id,
    current_monthly_price_cents: Number(item?.price?.unit_amount || fallback.price_cents || 0),
    loyalty_discount_percent: Number(stripeSub.metadata?.discount_percent || fallback.discount_percent || 0),
    voluntary_cancelled: !!stripeSub.cancel_at_period_end || stripeSub.status === "canceled",
    ...(stripeSub.cancel_at ? { cancelled_at: new Date(stripeSub.cancel_at * 1000).toISOString() } : {}),
  };
  if (existing) await db.UserSubscription.update(existing.id, payload);
  else await db.UserSubscription.create({ ...payload, streak_months: 0 });
  return true;
}

async function reverseAffiliateCommissions(db, invoiceId, refundedCents, grossCents, eventId) {
  if (!invoiceId || refundedCents <= 0) return;
  const credits = await db.ReferralCredit.filter({ stripe_invoice_id: invoiceId }, "-created_date", 100, 0);
  for (const credit of credits) {
    const original = Number(credit.amount_cents || 0);
    const basis = Number(credit.gross_payment_cents || grossCents || 0);
    const targetReversed = basis > 0 ? Math.min(original, Math.floor(original * Math.min(refundedCents, basis) / basis)) : original;
    const delta = targetReversed - Number(credit.reversed_cents || 0);
    if (delta <= 0) continue;
    let remaining = delta;
    const available = Number(credit.available_cents || 0);
    const reserved = Number(credit.reserved_cents || 0);
    const paid = Number(credit.paid_cents || 0);
    const fromAvailable = Math.min(available, remaining); remaining -= fromAvailable;
    const fromReserved = Math.min(reserved, remaining); remaining -= fromReserved;
    const fromPaid = Math.min(paid, remaining); remaining -= fromPaid;
    let transferredReserved = 0;
    if (fromReserved > 0) {
      const payoutRows = await db.AffiliatePayoutRequest.filter({ user_id: credit.referrer_user_id, status: { $in: ["requested", "processing", "failed"] } }, "-created_date", 500, 0);
      let toRelease = fromReserved;
      for (const payout of payoutRows) {
        const allocations = Array.isArray(payout.allocations) ? payout.allocations.map(x => ({ ...x })) : [];
        let changed = false;
        for (const allocation of allocations) {
          if (allocation.credit_id !== credit.id || toRelease <= 0) continue;
          const reduction = Math.min(Number(allocation.amount_cents || 0), toRelease);
          if (payout.stripe_transfer_id) transferredReserved += reduction;
          else { allocation.amount_cents = Math.max(0, Number(allocation.amount_cents || 0) - reduction); changed = true; }
          toRelease -= reduction;
        }
        if (changed) {
          const kept = allocations.filter(x => Number(x.amount_cents || 0) > 0);
          const newAmount = kept.reduce((sum, x) => sum + Number(x.amount_cents || 0), 0);
          await db.AffiliatePayoutRequest.update(payout.id, {
            allocations: kept, amount_cents: newAmount,
            ...(newAmount === 0 ? { status: "rejected", processed_at: new Date().toISOString() } : {}),
            admin_note: [payout.admin_note, "Commission reduced automatically following a refund on the referred subscription."].filter(Boolean).join(" ").slice(0, 1000),
          });
        }
        if (toRelease <= 0) break;
      }
    }
    const recoveryCents = fromPaid + transferredReserved + remaining;
    if (recoveryCents > 0) {
      const prior = await db.AffiliateCommissionAdjustment.filter({ stripe_event_id: eventId, referral_credit_id: credit.id }, "-created_date", 1, 0);
      if (!prior.length) await db.AffiliateCommissionAdjustment.create({
        user_id: credit.referrer_user_id, referral_credit_id: credit.id, stripe_invoice_id: invoiceId,
        stripe_event_id: eventId, currency: credit.currency, amount_cents: recoveryCents,
        reason: "A referred subscription payment was refunded after the commission had been reserved or paid.", status: "open",
      });
    }
    const availableAfter = Math.max(0, available - fromAvailable);
    const reservedAfter = Math.max(0, reserved - fromReserved);
    const fullyReversed = targetReversed >= original;
    let status = credit.status;
    if (fullyReversed) status = "reversed";
    else if (reservedAfter > 0) status = "reserved";
    else if (availableAfter > 0) status = credit.status === "pending" ? "pending" : "available";
    else if (paid > 0) status = "paid";
    else status = "reversed";
    await db.ReferralCredit.update(credit.id, { reversed_cents: targetReversed, available_cents: availableAfter, reserved_cents: reservedAfter, status });
  }
}

export const Route = createFileRoute("/api/stripe/webhook")({
  server: {
    handlers: {
      POST: async ({ request, context }) => {
        // Explicit sandbox destination: separate signing key and no business writes.
        const sandbox = new URL(request.url).searchParams.get("environment") === "test";
        const signingSecret = secrets.get(sandbox ? "STRIPE_TEST_WEBHOOK_SECRET" : "STRIPE_WEBHOOK_SECRET");
        if (!signingSecret) return Response.json({ error: "Webhook signing secret is not configured." }, { status: 503 });
        const signature = request.headers.get("stripe-signature") || "";
        const rawBody = await request.text();
        if (!(await verifyStripeSignature(rawBody, signature, signingSecret))) {
          return Response.json({ error: "Invalid Stripe signature." }, { status: 400 });
        }
        let event;
        try { event = JSON.parse(rawBody); }
        catch { return Response.json({ error: "Invalid event JSON." }, { status: 400 }); }
        if (sandbox) {
          if (event?.livemode !== false || event?.object !== "event" || typeof event.id !== "string" || typeof event.type !== "string") return Response.json({ error: "Sandbox event required." }, { status: 400 });
          return Response.json({ received: true, signatureVerified: true, environment: "test", eventType: event.type, productionUpdates: false });
        }
        if(event.livemode!==true)return Response.json({received:true,ignored:"test_event_no_production_updates"});
        if(!/^(sk|rk)_live_/.test(secrets.get("STRIPE_SECRET_KEY")||""))return Response.json({error:"Live credentials required."},{status:503});
        try {
          const db = context.getBase44().asServiceRole.entities;
          const seen = await db.StripeWebhookEvent.filter({ event_id: event.id }, "-created_date", 1, 0);
          if (seen.length) return Response.json({ received: true, duplicate: true });
          const object = event.data?.object || {};
          if (["checkout.session.completed", "checkout.session.async_payment_succeeded"].includes(event.type) && object.mode === "subscription" && object.subscription && object.payment_status === "paid" && object.metadata?.user_id) {
            const subscriptionId = typeof object.subscription === "string" ? object.subscription : object.subscription.id;
            const stripeSub = await stripeGet("subscriptions/" + encodeURIComponent(subscriptionId));
            const latestInvoiceRef = stripeSub.latest_invoice;
            const referralInvoiceId = typeof latestInvoiceRef === "string" ? latestInvoiceRef : latestInvoiceRef?.id || "";
            if (stripeSub.metadata?.user_id !== object.metadata?.user_id || !["starter","pro","premium"].includes(stripeSub.metadata?.tier_code)) throw Error("Membership ownership mismatch.");
            await saveStripeSubscription(db, stripeSub, {
              user_id: object.metadata?.user_id || object.client_reference_id,
              tier_code: object.metadata?.tier_code,
              currency: object.metadata?.currency,
              price_cents: Number(object.metadata?.monthly_price_cents || 0),
              discount_percent: Number(object.metadata?.discount_percent || 0),
            });
            const referrerUserId = String(object.metadata?.referrer_user_id || stripeSub.metadata?.referrer_user_id || "");
            const referredUserId = String(object.metadata?.user_id || object.client_reference_id || "");
            if (referralInvoiceId && object.payment_status === "paid") {
              const firstInvoice = await stripeGet("invoices/" + encodeURIComponent(referralInvoiceId));
              if(firstInvoice.status==="paid") await saveInvoiceLedger(db, firstInvoice, "paid", event.id);
            }
            if (stripeSub.metadata?.programme_version === PARTNER_VERSION && referralInvoiceId && object.payment_status === "paid") {
              const invoice = await stripeGet("invoices/" + encodeURIComponent(referralInvoiceId));
              await recordPartnerInvoice(db,invoice,stripeSub);
            } else if (stripeSub.metadata?.programme_version !== PARTNER_VERSION && referrerUserId && referredUserId && referrerUserId !== referredUserId && object.payment_status === "paid") {
              const existingReferral = await db.ReferralCredit.filter({ referred_user_id: referredUserId }, "-created_date", 1, 0);
              if (!existingReferral.length) {
                const grossCents = Number(object.amount_total || 0);
                const taxCents = Number(object.total_details?.amount_tax || 0);
                const eligibleCents = Math.max(0, grossCents - taxCents);
                const commissionCents = Math.floor(eligibleCents * 0.20);
                if (commissionCents > 0) await db.ReferralCredit.create({
                  referrer_user_id: referrerUserId, referred_user_id: referredUserId,
                  stripe_session_id: object.id, stripe_subscription_id: subscriptionId, stripe_invoice_id: referralInvoiceId,
                  currency: String(object.currency || object.metadata?.currency || "gbp").toUpperCase(),
                  amount_cents: commissionCents, available_cents: commissionCents, reserved_cents: 0, paid_cents: 0, redeemed_cents: 0,
                  eligible_payment_cents: eligibleCents, gross_payment_cents: grossCents, reversed_cents: 0,
                  commission_rate_percent: 20, referral_discount_percent: 5,
                  status: "pending", available_at: new Date(Date.now() + 30 * 86400000).toISOString(),
                });
              }
            }
          } else if (["checkout.session.completed", "checkout.session.async_payment_succeeded"].includes(event.type) && object.mode === "payment" && object.payment_status === "paid" && object.metadata?.order_id) {
            const order = await db.ShopOrder.get(object.metadata.order_id).catch(() => null);
            if (!order || order.user_id !== (object.metadata.user_id || object.client_reference_id) || order.stripe_session_id !== object.id) {
              throw new Error("Shop order metadata does not match the completed Stripe session.");
            }
            if (!["paid", "paid_stock_issue", "processing", "shipped", "delivered", "refunded", "payment_verifying"].includes(order.status)) {
              const claim = await db.ShopOrder.updateMany({ id: order.id, status: "pending_payment" }, { $set: { status: "payment_verifying" } });
              if (claim?.updated) {
              let stockIssue = false;
              for (const item of order.items || []) {
                if (item.product_type !== "physical") continue;
                const reservation = await db.ShopProduct.updateMany(
                  { id: item.product_id, stock_quantity: { $gte: Number(item.quantity) } },
                  { $inc: { stock_quantity: -Number(item.quantity) } },
                );
                if (!reservation?.updated) stockIssue = true;
              }
              const address = object.shipping_details?.address || object.customer_details?.address || {};
              await db.ShopOrder.update(order.id, {
                status: stockIssue ? "paid_stock_issue" : "paid",
                paid_at: new Date().toISOString(),
                total_cents: Number(object.amount_total || order.total_cents),
                tax_cents: Number(object.total_details?.amount_tax || 0),
                stripe_payment_intent_id: typeof object.payment_intent === "string" ? object.payment_intent : object.payment_intent?.id || "",
                customer_email: object.customer_details?.email || order.customer_email,
                customer_name: object.shipping_details?.name || object.customer_details?.name || order.customer_name,
                shipping_address: address,
              });
              if(order.coupon_id)await db.ShopCoupon.updateMany({id:order.coupon_id},{$inc:{redemption_count:1}}).catch(()=>null);
              }
            }
          } else if (event.type === "checkout.session.expired" && object.mode === "payment") {
            const rows = await db.ShopOrder.filter({ stripe_session_id: object.id, status: "pending_payment" }, "-created_date", 1, 0);
            if (rows[0]) await db.ShopOrder.update(rows[0].id, { status: "payment_failed" });
          } else if (event.type === "customer.subscription.updated" || event.type === "customer.subscription.deleted") {
            const current = await stripeGet("subscriptions/" + encodeURIComponent(object.id));
            await saveStripeSubscription(db, current);
            if(event.type==="customer.subscription.deleted"){const attrs=await db.PartnerAttribution.filter({stripe_subscription_id:object.id,status:"active"},"-created_date",10,0);for(const a of attrs)await db.PartnerAttribution.update(a.id,{status:"ended"});}
          } else if (event.type === "invoice.payment_failed" || event.type === "invoice.paid") {
            let subscriptionId = object.subscription || object.parent?.subscription_details?.subscription;
            if (subscriptionId && typeof subscriptionId === "object") subscriptionId = subscriptionId.id;
            if (subscriptionId) {
              const stripeSub = await stripeGet("subscriptions/" + encodeURIComponent(subscriptionId));
              if (stripeSub.metadata?.user_id && ["starter","pro","premium"].includes(stripeSub.metadata?.tier_code)) {
                await saveStripeSubscription(db, stripeSub);
                const currentInvoice = await stripeGet("invoices/" + encodeURIComponent(object.id));
                await saveInvoiceLedger(db, currentInvoice, currentInvoice.status === "paid" ? "paid" : "failed", event.id);
                if (currentInvoice.status === "paid") await recordPartnerInvoice(db, currentInvoice, stripeSub);
              }
            }
          } else if (event.type === "charge.refunded") {
            const paymentIntentId = typeof object.payment_intent === "string" ? object.payment_intent : object.payment_intent?.id || "";
            const shopOrders = paymentIntentId ? await db.ShopOrder.filter({ stripe_payment_intent_id: paymentIntentId }, "-created_date", 1, 0) : [];
            if (shopOrders[0]) {
              const fullyRefunded = Number(object.amount_refunded || 0) >= Number(object.amount || 0);
              await db.ShopOrder.update(shopOrders[0].id, {
                status: fullyRefunded ? "refunded" : shopOrders[0].status,
                refunded_at: fullyRefunded ? new Date().toISOString() : shopOrders[0].refunded_at,
                stripe_refund_id: object.refunds?.data?.[0]?.id || shopOrders[0].stripe_refund_id || "",
              });
            } else if (object.invoice) {
              const invoiceId = typeof object.invoice === "string" ? object.invoice : object.invoice.id;
              const rows = await db.PaymentLedgerEntry.filter({ stripe_invoice_id: invoiceId }, "-created_date", 1, 0);
              if (rows[0]) await db.PaymentLedgerEntry.update(rows[0].id, {
                status: Number(object.amount_refunded || 0) >= Number(object.amount || 0) ? "refunded" : rows[0].status,
                refund_amount_cents: Number(object.amount_refunded || 0),
                source_event_id: event.id,
              });
              await reverseAffiliateCommissions(db, invoiceId, Number(object.amount_refunded || 0), Number(object.amount || 0), event.id);
            }
          }
          await db.StripeWebhookEvent.create({ event_id: event.id, event_type: event.type, processed_at: new Date().toISOString() });
          return Response.json({ received: true });
        } catch (error) {
          return Response.json({ error: error?.message || "Webhook processing failed." }, { status: 500 });
        }
      },
    },
  },
});
