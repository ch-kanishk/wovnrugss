import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { fetchOrderStatus, getRazorpayConfig, verifyPaymentSignature } from '@/lib/razorpay';
import { markOrderFailed, markOrderPaid } from '@/lib/orders';
import { site } from '@/lib/config';

/**
 * Razorpay Checkout (redirect mode) POSTs here after the shopper pays:
 *   success: razorpay_order_id, razorpay_payment_id, razorpay_signature
 *   failure: error[code], error[description], error[metadata] (JSON)
 * The callback_url carries ?order=<orderNumber> so we know which order it is.
 * Nothing is trusted without a valid signature or a server-side order lookup.
 */
async function handle(orderNumber: string, params: Record<string, string>) {
  if (!orderNumber) return NextResponse.redirect(`${site.url}/checkout?error=missing-order`, 303);

  const order = await prisma.order.findUnique({ where: { orderNumber } });
  if (!order) return NextResponse.redirect(`${site.url}/checkout?error=unknown-order`, 303);

  const done = (status: string) => NextResponse.redirect(`${site.url}/order/${order.orderNumber}?status=${status}`, 303);
  const cfg = getRazorpayConfig();

  // Mock gateway: no signature to check.
  if (cfg.mock) {
    await markOrderPaid(order.orderNumber, { paymentId: `mock_pay_${order.orderNumber}`, raw: { mock: true } });
    return done('paid');
  }

  const paymentId = params.razorpay_payment_id || '';
  const signature = params.razorpay_signature || '';
  const rzpOrderId = params.razorpay_order_id || '';

  if (paymentId && signature) {
    const valid =
      rzpOrderId === order.gatewayOrderId &&
      verifyPaymentSignature(rzpOrderId, paymentId, signature, cfg.keySecret);
    if (!valid) {
      console.warn('[razorpay-callback] bad signature for', order.orderNumber);
      return done('pending'); // the webhook can still confirm it
    }
    await markOrderPaid(order.orderNumber, { paymentId, signature, raw: params });
    return done('paid');
  }

  if (params['error[code]']) {
    // A failed attempt. Razorpay may still settle the order on a retry, so
    // double-check before calling it failed.
    const verified = order.gatewayOrderId ? await fetchOrderStatus(order.gatewayOrderId) : null;
    if (verified?.status === 'PAID') return done('pending');
    await markOrderFailed(order.orderNumber, params);
    return done('failed');
  }

  return done('pending');
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  return handle(url.searchParams.get('order') || '', Object.fromEntries(url.searchParams.entries()));
}

export async function POST(req: Request) {
  const url = new URL(req.url);
  const form = await req.formData().catch(() => null);
  const params = form ? Object.fromEntries([...form.entries()].map(([k, v]) => [k, String(v)])) : {};
  return handle(url.searchParams.get('order') || '', params);
}
