import { prisma } from './db';
import { store } from './config';
import { parseVariations, variantLabel } from './variations';

export interface RequestedLine { productId: string; variantId?: string | null; quantity: number }

export interface PricedLine {
  productId: string;
  variantId: string | null;
  name: string;
  sku: string;
  sizeLabel: string | null;
  image: string | null;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface PricedCart {
  lines: PricedLine[];
  subtotal: number;
  shippingFee: number;
  taxAmount: number;
  total: number;
  currency: string;
}

/**
 * Re-prices a cart from the database. The client's prices are never trusted —
 * this is the only place an order total is computed.
 */
export async function priceCart(requested: RequestedLine[]): Promise<PricedCart> {
  const clean = requested
    .filter((l) => l && typeof l.productId === 'string' && Number.isFinite(l.quantity))
    .map((l) => ({
      productId: l.productId,
      variantId: typeof l.variantId === 'string' && l.variantId ? l.variantId : null,
      quantity: Math.max(1, Math.min(99, Math.floor(l.quantity))),
    }));

  if (!clean.length) throw new Error('Your cart is empty.');

  const products = await prisma.product.findMany({
    where: { id: { in: clean.map((l) => l.productId) }, isActive: true },
    include: {
      images: { orderBy: { sortOrder: 'asc' }, take: 1 },
      variants: { where: { id: { in: clean.map((l) => l.variantId).filter((v): v is string => Boolean(v)) } } },
    },
  });

  // Variants that share the product's stock are checked together.
  const sharedQty = new Map<string, number>();
  const lines: PricedLine[] = [];
  for (const item of clean) {
    const product = products.find((p) => p.id === item.productId);
    if (!product) throw new Error('One of the rugs in your cart is no longer available.');

    const variations = parseVariations(product.variations);
    const variant = variations.length ? product.variants.find((v) => v.id === item.variantId) : null;
    if (variations.length ? !variant : item.variantId) {
      throw new Error(`The options for “${product.name}” have changed. Please remove it from your cart and add it again.`);
    }
    const label = variant ? variantLabel(variations, variant.options) : null;

    if (variant && product.quantitiesVary) {
      const left = variant.stock ?? 0;
      if (left < item.quantity) {
        throw new Error(
          left > 0
            ? `Only ${left} left of “${product.name}” (${label}). Please adjust the quantity.`
            : `“${product.name}” (${label}) is sold out.`
        );
      }
    } else {
      const wanted = (sharedQty.get(product.id) ?? 0) + item.quantity;
      sharedQty.set(product.id, wanted);
      if (product.stock < wanted) {
        throw new Error(`Only ${product.stock} left of “${product.name}”. Please adjust the quantity.`);
      }
    }

    const unitPrice = variant && product.pricesVary && variant.price ? variant.price : product.price;
    lines.push({
      productId: product.id,
      variantId: variant?.id ?? null,
      name: product.name,
      sku: (variant && product.skusVary && variant.sku) || product.sku,
      sizeLabel: label ?? product.sizeLabel,
      image: product.images[0]?.url ?? null,
      unitPrice,
      quantity: item.quantity,
      lineTotal: unitPrice * item.quantity,
    });
  }

  const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);
  const shippingFee = subtotal >= store.freeShippingAbove ? 0 : store.flatShippingFee;
  // Catalogue prices are GST-inclusive, so tax is shown as the extracted component.
  const taxAmount = Math.round(subtotal - subtotal / (1 + store.gstPercent / 100));
  const total = subtotal + shippingFee;

  return { lines, subtotal, shippingFee, taxAmount, total, currency: store.currency };
}
