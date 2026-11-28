-- Payment gateway switched from XPay to Razorpay. Columns are renamed (not
-- dropped) so references on existing orders are kept.
ALTER TABLE "Order" RENAME COLUMN "xpayOrderId" TO "gatewayOrderId";
ALTER TABLE "Order" RENAME COLUMN "xpayPaymentId" TO "gatewayPaymentId";
ALTER TABLE "Order" RENAME COLUMN "xpaySignature" TO "gatewaySignature";
ALTER TABLE "Order" ALTER COLUMN "paymentProvider" SET DEFAULT 'razorpay';
