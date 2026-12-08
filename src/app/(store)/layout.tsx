import { CartProvider } from '@/components/CartProvider';
import { CurrencyProvider } from '@/components/CurrencyProvider';
import { getRates } from '@/lib/currency';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { JsonLd } from '@/components/JsonLd';
import { getShopMenu } from '@/lib/queries';
import { organizationJsonLd, websiteJsonLd } from '@/lib/seo';

export const revalidate = 300;

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const [menu, rates] = await Promise.all([getShopMenu(), getRates()]);

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:bg-ink focus:px-4 focus:py-2 focus:text-white"
      >
        Skip to content
      </a>
      <JsonLd data={[organizationJsonLd(), websiteJsonLd()]} />
      <CurrencyProvider rates={rates}>
        <CartProvider>
          <Header menu={menu} />
          <main id="main">{children}</main>
          <Footer />
        </CartProvider>
      </CurrencyProvider>
    </>
  );
}
