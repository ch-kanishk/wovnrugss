export interface CartLine {
  productId: string;
  variantId?: string | null;
  slug: string;
  name: string;
  sku: string;
  sizeLabel?: string | null;
  image?: string | null;
  price: number; // paise, snapshot for display only — server re-prices at checkout
  quantity: number;
}

/** A product can sit in the cart once per variant. */
export function lineKey(line: Pick<CartLine, 'productId' | 'variantId'>) {
  return `${line.productId}:${line.variantId ?? ''}`;
}

export const CART_KEY = 'bonanzarugs.cart.v1';

export function readCart(): CartLine[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CART_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((l) => l && l.productId && l.quantity > 0) : [];
  } catch {
    return [];
  }
}

export function writeCart(lines: CartLine[]) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(CART_KEY, JSON.stringify(lines));
  window.dispatchEvent(new CustomEvent('bonanzarugs:cart'));
}

export function cartSubtotal(lines: CartLine[]) {
  return lines.reduce((sum, l) => sum + l.price * l.quantity, 0);
}

export function cartCount(lines: CartLine[]) {
  return lines.reduce((sum, l) => sum + l.quantity, 0);
}
