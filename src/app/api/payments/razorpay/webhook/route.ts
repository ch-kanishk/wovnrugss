import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getRazorpayConfig, parseWebhookEvent, verifyWebhookBody } from '@/lib/razorpay';
import { markOrderFailed, markOrderPaid } from '@/lib/orders';

export const dynamic = 'force-dynamic';

/**
 * Server-to-server notification from Razorpay — the authoritative source of
 * payment truth. Subscribe to: order.paid, payment.captured, payment.failed.
 * X-Razorpay-Signature is verified over the raw body before anything is written.
 */
export async function POST(req: Request) {
  const cfg = getRazorpayConfig();
  const raw = await req.text();

  if (!cfg.mock && !verifyWebhookBody(raw, req.headers.get('x-razorpay-signature'), cfg.webhookSecret)) {
    console.warn('[razorpay-webhook] rejected: bad signature');
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
  }

  let body: Record<string, any>;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const event = parseWebhookEvent(body);
  if (event.outcome === 'IGNORED') return NextResponse.json({ received: true, ignored: event.event });

  let orderNumber = event.orderNumber;
  if (!orderNumber && event.gatewayOrderId) {
    const found = await prisma.order.findFirst({ where: { gatewayOrderId: event.gatewayOrderId } });
    orderNumber = found?.orderNumber || '';
  }
  // Ack unknown orders with 200 so Razorpay doesn't retry (and disable) the webhook
  // for payments that were not made through this store.
  if (!orderNumber) return NextResponse.json({ received: true, unknownOrder: true });

  if (event.outcome === 'PAID') {
    const result = await markOrderPaid(orderNumber, { paymentId: event.paymentId, raw: body });
    return NextResponse.json({ received: true, alreadyPaid: result.ok ? result.alreadyPaid : undefined });
  }

  await markOrderFailed(orderNumber, body);
  return NextResponse.json({ received: true });
}
