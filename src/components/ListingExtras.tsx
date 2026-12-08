import { LISTING_BADGES, LISTING_VALUE_PROPS } from '@/lib/listing-content';

const ICONS: Record<string, React.ReactNode> = {
  hand: <path d="M8 13V5a1.5 1.5 0 013 0v6m0-1V4a1.5 1.5 0 013 0v7m0-5a1.5 1.5 0 013 0v8a7 7 0 01-7 7c-2.5 0-4-1-5.5-3L3 14.5a1.6 1.6 0 012.6-1.8L8 15" />,
  star: <path d="M12 3l2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 16.9 6.6 19.8l1.1-6.1L3.2 9.4l6.1-.8z" />,
  truck: <><path d="M2 6h12v10H2zM14 9h4l3 3v4h-7z" /><circle cx="6.5" cy="17.5" r="1.8" /><circle cx="17" cy="17.5" r="1.8" /></>,
  return: <><path d="M4 9h11a5 5 0 010 10H8" /><path d="M8 5L4 9l4 4" /></>,
  ruler: <><path d="M3 15L15 3l6 6L9 21z" /><path d="M7.5 13.5l2 2M10.5 10.5l2 2M13.5 7.5l2 2" /></>,
};

function Icon({ name }: { name: string }) {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONS[name]}
    </svg>
  );
}

export function ListingBadges() {
  return (
    <ul className="grid grid-cols-3 gap-x-3 gap-y-5 py-7 sm:grid-cols-5">
      {LISTING_BADGES.map((b) => (
        <li key={b.label} className="flex flex-col items-center gap-2 text-center text-[11px] leading-snug text-ink/70">
          <span className="text-brand-700"><Icon name={b.icon} /></span>
          {b.label}
        </li>
      ))}
    </ul>
  );
}

export function ShareLinks({ url, title, image }: { url: string; title: string; image?: string | null }) {
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(title);
  const links = [
    { label: 'Facebook', href: `https://www.facebook.com/sharer/sharer.php?u=${u}` },
    { label: 'X', href: `https://twitter.com/intent/tweet?url=${u}&text=${t}` },
    { label: 'Pinterest', href: `https://pinterest.com/pin/create/button/?url=${u}&description=${t}${image ? `&media=${encodeURIComponent(image)}` : ''}` },
    { label: 'WhatsApp', href: `https://wa.me/?text=${t}%20${u}` },
    { label: 'Email', href: `mailto:?subject=${t}&body=${u}` },
  ];
  return (
    <p className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-6 text-xs text-ink/60">
      <span className="font-semibold uppercase tracking-[0.16em] text-ink">Share</span>
      {links.map((l) => (
        <a key={l.label} href={l.href} target="_blank" rel="noopener noreferrer" className="underline-offset-4 hover:text-brand-700 hover:underline">
          {l.label}
        </a>
      ))}
    </p>
  );
}

export function ListingValueProps() {
  return (
    <section className="mt-24 border-y border-ink/10 py-14">
      <ul className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
        {LISTING_VALUE_PROPS.map((v) => (
          <li key={v.title} className="text-center">
            <h3 className="font-display text-xl">{v.title}</h3>
            <p className="mx-auto mt-3 max-w-xs text-sm leading-relaxed text-ink/60">{v.body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
