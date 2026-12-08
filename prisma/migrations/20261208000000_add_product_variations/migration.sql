-- AlterTable
ALTER TABLE "Product" ADD COLUMN "variations" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN "pricesVary" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "quantitiesVary" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "skusVary" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "OrderItem" ADD COLUMN "variantId" TEXT;

-- CreateTable
CREATE TABLE "ProductVariant" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "options" TEXT[],
    "price" INTEGER,
    "stock" INTEGER,
    "sku" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ProductVariant_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ProductVariant_productId_idx" ON "ProductVariant"("productId");

-- AddForeignKey
ALTER TABLE "ProductVariant" ADD CONSTRAINT "ProductVariant_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
