/**
 * Razorpay payment gateway adapter (Standard Checkout).
 * ---------------------------------------------------------------------------
 *   1. Server creates a Razorpay order          ->  createPaymentOrder()
 *   2. Browser opens Razorpay Checkout (checkout.js) with that order_id,
 *      redirect mode, callback_url = /api/payments/razorpay/callback
 *   3. Razorpay POSTs razorpay_order_id / razorpay_payment_id /
 *      razorpay_signature to the callback; we verify the signature
 *      (HMAC-SHA256 of "order_id|payment_id" with the key secret).
 *   4. Razorpay also calls /api/payments/razorpay/webhook (order.paid,
 *      payment.captured, payment.failed) — the authoritative signal, verified
 *      with X-Razorpay-Signature over the raw body using the webhook secret.
 *
 * Test vs live is decided by the key itself (rzp_test_… / rzp_live_…).
 * In dev, leave the keys empty (or set RAZORPAY_MODE=mock) to run checkout locally:
 * the app then routes to /checkout/mock-gateway which simulates success.
 */
import crypto from 'crypto';

const API = 'https://api.razorpay.com/v1';

export interface RazorpayConfig {
  mock: boolean;
  keyId: string;
  keySecret: string;
  webhookSecret: string;
}

export function getRazorpayConfig(): RazorpayConfig {
  const keyId = process.env.RAZORPAY_KEY_ID || '';
  const keySecret = process.env.RAZORPAY_KEY_SECRET || '';
  // Missing keys only fall back to the mock gateway in development — a live
  // store (Hostinger, Vercel, `next start`) must never accept simulated payments
  // by accident. Set RAZORPAY_MODE=mock to force it, e.g. for a local `npm start`.
  const isProd = process.env.NODE_ENV === 'production';
  return {
    mock: process.env.RAZORPAY_MODE === 'mock' || (!isProd && (!keyId || !keySecret)),
    keyId,
    keySecret,
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',
  };
}

export function isMockMode(cfg = getRazorpayConfig()) {
  return cfg.mock;
}

function safeEqual(expected: string, provided: string) {
  const a = Buffer.from(expected);
  const b = Buffer.from(provided);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** Verify the signature Razorpay Checkout returns after a successful payment. */
export function verifyPaymentSignature(orderId: string, paymentId: string, signature: string, secret: string) {
  if (!orderId || !paymentId || !signature || !secret) return false;
  const expected = crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');
  return safeEqual(expected, signature);
}

/** Verify a raw webhook body against the X-Razorpay-Signature header. */
export function verifyWebhookBody(rawBody: string, header: string | null, secret: string) {
  if (!header || !secret) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  return safeEqual(expected, header.trim());
}

function authHeader(cfg: RazorpayConfig) {
  return `Basic ${Buffer.from(`${cfg.keyId}:${cfg.keySecret}`).toString('base64')}`;
}

export interface CreateOrderInput {
  orderNumber: string;
  amount: number; // paise
  currency: string;
}

export type CreateOrderResult =
  | { mock: true; gatewayOrderId: string; paymentUrl: string; raw: unknown }
  | { mock: false; gatewayOrderId: string; keyId: string; raw: unknown };

export async function createPaymentOrder(input: CreateOrderInput, origin: string): Promise<CreateOrderResult> {
  const cfg = getRazorpayConfig();

  if (cfg.mock) {
    const url = new URL('/checkout/mock-gateway', origin);
    url.searchParams.set('order', input.orderNumber);
    url.searchParams.set('amount', String(input.amount));
    return { mock: true, gatewayOrderId: `mock_${input.orderNumber}`, paymentUrl: url.toString(), raw: { mock: true } };
  }
  if (!cfg.keyId || !cfg.keySecret) {
    console.error('[razorpay] RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET are not set');
    throw new Error('Online payments are temporarily unavailable. Please contact us to complete your order.');
  }

  const res = await fetch(`${API}/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: authHeader(cfg) },
    body: JSON.stringify({
      amount: input.amount,
      currency: input.currency,
      receipt: input.orderNumber, // max 40 chars
      notes: { order_number: input.orderNumber },
    }),
    cache: 'no-store',
  });

  const data: any = await res.json().catch(() => ({}));
  if (!res.ok || !data.id) {
    throw new Error(data?.error?.description || `Razorpay order creation failed (${res.status})`);
  }
  return { mock: false, gatewayOrderId: data.id, keyId: cfg.keyId, raw: data };
}

/** Server-side lookup of a Razorpay order, used when the callback has no signature. */
export async function fetchOrderStatus(gatewayOrderId: string): Promise<{
  status: 'PAID' | 'PENDING';
  raw: unknown;
}> {
  const cfg = getRazorpayConfig();
  if (cfg.mock) return { status: 'PAID', raw: { mock: true } };

  const res = await fetch(`${API}/orders/${encodeURIComponent(gatewayOrderId)}`, {
    headers: { Authorization: authHeader(cfg) },
    cache: 'no-store',
  });
  const data: any = await res.json().catch(() => ({}));
  return { status: data.status === 'paid' ? 'PAID' : 'PENDING', raw: data };
}

/** Normalise a Razorpay webhook body into the fields the app cares about. */
export function parseWebhookEvent(body: Record<string, any>) {
  const event = String(body.event || '');
  const payment = body.payload?.payment?.entity ?? {};
  const order = body.payload?.order?.entity ?? {};
  return {
    event,
    orderNumber: String(order.receipt || payment.notes?.order_number || order.notes?.order_number || ''),
    gatewayOrderId: String(order.id || payment.order_id || ''),
    paymentId: String(payment.id || ''),
    outcome:
      event === 'order.paid' || event === 'payment.captured'
        ? ('PAID' as const)
        : event === 'payment.failed'
          ? ('FAILED' as const)
          : ('IGNORED' as const),
  };
}
