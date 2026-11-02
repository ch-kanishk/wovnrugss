'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useCart } from './CartProvider';
import { Logo } from './Logo';
import { cn } from '@/lib/utils';

const NAV = [
  { label: 'Best Sellers', href: '/best-sellers' },
  { label: 'New Arrivals', href: '/new-arrivals' },
  { label: 'Custom Orders', href: '/custom-orders' },
  { label: 'Reviews', href: '/reviews' },
  { label: 'Journal', href: '/blog' },
  { label: 'Contact', href: '/contact' },
];

const TECHNIQUES = [
  { label: 'Hand-Knotted', href: '/collections/hand-knotted' },
  { label: 'Hand-Tufted', href: '/collections/hand-tufted' },
  { label: 'Flatweave', href: '/collections/flatweave' },
  { label: 'Runners', href: '/collections/runners' },
];

const styleHref = (style: string) => `/rugs?style=${encodeURIComponent(style)}`;

export function Header({ styles }: { styles: string[] }) {
  const pathname = usePathname();
  const { count, ready } = useCart();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  // Bumped on navigation to remount the Shop menu, which would otherwise stay
  // open after a click because the link inside it keeps :focus-within.
  const [menuKey, setMenuKey] = useState(0);

  useEffect(() => {
    setOpen(false);
    setMenuKey((k) => k + 1);
  }, [pathname]);

  return (
    <header className="sticky top-0 z-50 border-b border-ink/10 bg-white/95 backdrop-blur">
      <div className="bg-ink text-white">
        <div className="container-page flex min-h-9 items-center justify-center py-1.5 text-center text-[10px] uppercase tracking-[0.12em] sm:text-[11px] sm:tracking-[0.18em]">
          Free shipping across India on orders above ₹15,000
        </div>
      </div>

      <div className="container-page grid h-20 grid-cols-[1fr_auto_1fr] items-center gap-6">
        <div className="flex items-center">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label="Toggle navigation menu"
            className="-ml-2 p-2 lg:hidden"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              {open ? <path d="M6 6l12 12M18 6L6 18" /> : <><path d="M3 6h18" /><path d="M3 12h18" /><path d="M3 18h18" /></>}
            </svg>
          </button>

          <form action="/search" role="search" className="hidden items-center lg:flex">
            <label htmlFor="site-search" className="sr-only">Search rugs</label>
            <input
              id="site-search"
              name="q"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search rugs…"
              className="w-44 border-b border-ink/20 bg-transparent px-1 py-1.5 text-sm outline-none transition-[width] focus:w-60 focus:border-brand-600"
            />
          </form>
        </div>

        <Link href="/" aria-label="Bonanza Rugs — home" className="shrink-0">
          <Logo variant="lockup-h" height={40} priority className="h-9 w-auto sm:h-10" />
        </Link>

        <div className="flex items-center justify-end">
          <Link href="/cart" className="relative -mr-2 p-2" aria-label={`Cart, ${ready ? count : 0} items`}>
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <path d="M6 2l1.5 4h13L19 15H8L6 2H3" />
              <circle cx="10" cy="20" r="1.4" /><circle cx="18" cy="20" r="1.4" />
            </svg>
            {ready && count > 0 && (
              <span className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-700 px-1 text-[10px] font-semibold text-white">
                {count}
              </span>
            )}
          </Link>
        </div>
      </div>

      <nav aria-label="Primary" className="relative hidden border-t border-ink/10 lg:block">
        <ul className="container-page flex h-12 items-center justify-center gap-9">
          <li key={menuKey} className="group flex h-full items-center">
            <Link href="/rugs" className="text-[13px] uppercase tracking-[0.1em] text-ink/70 transition-colors group-hover:text-ink">
              Shop <span aria-hidden="true" className="text-[10px]">▾</span>
            </Link>
            <div className="invisible absolute inset-x-0 top-full border-y border-ink/10 bg-white opacity-0 transition-opacity group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
              <div className="container-page grid grid-cols-3 gap-10 py-10">
                <MenuColumn title="Shop by style" links={styles.map((s) => ({ label: s, href: styleHref(s) }))} />
                <MenuColumn title="Shop by technique" links={TECHNIQUES} />
                <MenuColumn
                  title="Discover"
                  links={[
                    { label: 'All Rugs', href: '/rugs' },
                    { label: 'Best Sellers', href: '/best-sellers' },
                    { label: 'New Arrivals', href: '/new-arrivals' },
                    { label: 'Custom Orders', href: '/custom-orders' },
                  ]}
                />
              </div>
            </div>
          </li>
          {NAV.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={cn(
                    'text-[13px] uppercase tracking-[0.1em] transition-colors',
                    active ? 'text-brand-700' : 'text-ink/70 hover:text-ink'
                  )}
                >
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {open && (
        <nav aria-label="Mobile" className="border-t border-ink/10 bg-white lg:hidden">
          <ul className="container-page py-2">
            {[{ label: 'All Rugs', href: '/rugs' }, ...NAV].map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="block border-b border-ink/5 py-3 text-sm uppercase tracking-wider text-ink/80">
                  {item.label}
                </Link>
              </li>
            ))}
            {[...styles.map((s) => ({ label: `${s} rugs`, href: styleHref(s) })), ...TECHNIQUES].map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="block border-b border-ink/5 py-2.5 pl-4 text-sm text-ink/65">
                  {item.label}
                </Link>
              </li>
            ))}
            <li>
              <form action="/search" role="search" className="py-3">
                <label htmlFor="mobile-search" className="sr-only">Search rugs</label>
                <input id="mobile-search" name="q" placeholder="Search rugs…" className="input" />
              </form>
            </li>
          </ul>
        </nav>
      )}
    </header>
  );
}

function MenuColumn({ title, links }: { title: string; links: { label: string; href: string }[] }) {
  return (
    <div>
      <p className="mb-4 text-xs font-semibold uppercase tracking-[0.18em] text-ink">{title}</p>
      <ul className="space-y-2.5">
        {links.map((link) => (
          <li key={link.href}>
            <Link href={link.href} className="text-sm text-ink/65 transition-colors hover:text-brand-700">
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
