import Image from 'next/image';
import Link from 'next/link';
import { prisma } from '@/lib/db';
import { ProductGrid } from '@/components/ProductGrid';
import { ReviewCard } from '@/components/ReviewCard';
import { Stars } from '@/components/Stars';
import { getBestSellers, getNewArrivals, getRecentReviews, getReviewSummary, getStyleTiles } from '@/lib/queries';
import { JsonLd } from '@/components/JsonLd';
import { faqJsonLd } from '@/lib/seo';
import { formatDate } from '@/lib/utils';

export const revalidate = 300;

const HOME_FAQS = [
  { q: 'What is the difference between hand-knotted and hand-tufted rugs?',
    a: 'A hand-knotted rug is woven knot by knot on a loom and can take six to twelve months to complete, giving it a lifespan of several decades. A hand-tufted rug is punched into a canvas backing with a tufting tool, which is faster to make and more affordable while still handcrafted.' },
  { q: 'Do you ship Bonanza Rugs worldwide?',
    a: 'Yes. We ship from Jaipur to over 40 countries with tracked, insured courier partners. Shipping within India is free on orders above ₹15,000.' },
  { q: 'Can I order a custom size or colour?',
    a: 'Every design in our catalogue can be woven to a custom size, colour palette or shape. Share your requirement through our contact form and our studio will respond within two working days with a quote and timeline.' },
  { q: 'How do I care for a wool rug?',
    a: 'Vacuum weekly without a beater bar, rotate the rug every six months for even wear, blot spills immediately with a dry cloth, and have it professionally cleaned every two to three years.' },
];

const CRAFT_STEPS = [
  { n: '01', title: 'Design', body: 'Every rug begins as a hand-painted graph in our Jaipur studio, colour-matched against natural dye swatches.' },
  { n: '02', title: 'Dye', body: 'Wool from Bikaner and silk from Bengal are dyed in small batches, then sun-dried on the roof for depth of tone.' },
  { n: '03', title: 'Weave', body: 'Master weavers tie 120–400 knots per square inch on vertical looms — a 8×10 can take nine months.' },
  { n: '04', title: 'Finish', body: 'The rug is washed, hand-clipped, carved and stretched flat before a final quality inspection.' },
];

export default async function HomePage() {
  const [bestSellers, newArrivals, styles, reviews, reviewSummary, posts] = await Promise.all([
    getBestSellers(8),
    getNewArrivals(4),
    getStyleTiles(),
    getRecentReviews(3),
    getReviewSummary(),
    prisma.post.findMany({ where: { isPublished: true }, orderBy: { publishedAt: 'desc' }, take: 3 }),
  ]);

  return (
    <>
      <JsonLd data={faqJsonLd(HOME_FAQS)} />

      {/* Hero */}
      <section className="relative">
        <div className="relative h-[68vh] min-h-[460px] w-full overflow-hidden bg-sand">
          <Image
            src="https://images.unsplash.com/photo-1600166898405-da9535204843?w=2000&q=80"
            alt="A hand-knotted wool rug layered under a mid-century armchair in a sunlit room"
            fill
            priority
            sizes="100vw"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black/55 via-black/25 to-transparent" />
          <div className="container-page relative flex h-full items-center">
            <div className="max-w-xl text-white">
              <p className="eyebrow text-brand-200">Woven in Jaipur since 1998</p>
              <h1 className="mt-4 font-display text-5xl leading-[1.05] sm:text-6xl">
                Rugs made one knot at a time
              </h1>
              <p className="mt-5 max-w-md text-base leading-relaxed text-white/85">
                Hand-knotted wool and silk carpets from the looms of Rajasthan — designed in-house,
                woven by artisan families, shipped worldwide.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/rugs" className="btn bg-white text-ink hover:bg-brand-100">Shop all rugs</Link>
                <Link href="/custom-orders" className="btn border border-white/60 text-white hover:bg-white hover:text-ink">
                  Design your own
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* USP strip */}
      <section aria-label="Why shop with us" className="border-b border-ink/10 bg-sand">
        <div className="container-page grid grid-cols-2 gap-6 py-8 text-center lg:grid-cols-4">
          {[
            ['Handmade', 'Every piece woven by hand, never machine-made'],
            ['Free India shipping', 'On all orders above ₹15,000'],
            ['30-day returns', 'Room-tested, or send it back'],
            ['Custom weaves', 'Any size, colour or shape'],
          ].map(([title, body]) => (
            <div key={title}>
              <p className="text-sm font-medium uppercase tracking-[0.12em] text-ink">{title}</p>
              <p className="mt-1 text-xs text-ink/55">{body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Shop by style */}
      {styles.length > 0 && (
        <section className="container-page py-20">
          <header className="mb-10 text-center">
            <p className="eyebrow">Find your look</p>
            <h2 className="mt-3 font-display text-4xl">Shop by style</h2>
          </header>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
            {styles.slice(0, 5).map((tile) => (
              <Link key={tile.style} href={`/rugs?style=${encodeURIComponent(tile.style)}`} className="group block">
                <div className="relative aspect-square overflow-hidden bg-sand">
                  {tile.image && (
                    <Image
                      src={tile.image}
                      alt=""
                      fill
                      sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 20vw"
                      className="object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                  )}
                </div>
                <h3 className="mt-3 text-center font-display text-xl transition-colors group-hover:text-brand-700">{tile.style}</h3>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Best sellers */}
      {bestSellers.length > 0 && (
        <section className="container-page pb-20">
          <SectionHeader eyebrow="Most loved" title="Best sellers" href="/best-sellers" />
          <ProductGrid products={bestSellers} className="lg:grid-cols-4" />
        </section>
      )}

      {/* Custom orders */}
      <section className="bg-sand">
        <div className="container-page grid gap-10 py-16 lg:grid-cols-2 lg:items-center lg:gap-16">
          <div className="relative aspect-[16/10] overflow-hidden">
            <Image
              src="https://images.unsplash.com/photo-1567016432779-094069958ea5?w=1400&q=80"
              alt="A handmade rug in a furnished living room"
              fill
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-cover"
            />
          </div>
          <div>
            <p className="eyebrow">Custom orders</p>
            <h2 className="mt-3 font-display text-4xl leading-tight">Made to fit your room</h2>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-ink/65">
              Any design, woven to your size, colours and shape. Send us your brief and our studio will reply
              within two working days with a quote and timeline.
            </p>
            <Link href="/custom-orders" className="btn-primary mt-8">Start a custom order</Link>
          </div>
        </div>
      </section>

      {/* New arrivals */}
      {newArrivals.length > 0 && (
        <section className="container-page py-20">
          <SectionHeader eyebrow="Just off the loom" title="New arrivals" href="/new-arrivals" />
          <ProductGrid products={newArrivals} className="lg:grid-cols-4" />
        </section>
      )}

      {/* Reviews — only ever shows approved customer reviews */}
      {reviews.length > 0 && (
        <section className="border-t border-ink/10 bg-sand py-20">
          <div className="container-page">
            <header className="mb-10 text-center">
              <p className="eyebrow">Customer reviews</p>
              <h2 className="mt-3 font-display text-4xl">In their own words</h2>
              <p className="mt-3 flex items-center justify-center gap-2 text-sm text-ink/60">
                <Stars rating={reviewSummary.average} />
                {reviewSummary.average.toFixed(1)} from {reviewSummary.count} {reviewSummary.count === 1 ? 'review' : 'reviews'}
              </p>
            </header>
            <div className="flex flex-col justify-center gap-5 md:flex-row">
              {reviews.map((r) => (
                <div key={r.id} className="flex md:w-1/3 [&>article]:w-full"><ReviewCard review={r} /></div>
              ))}
            </div>
            <p className="mt-10 text-center">
              <Link href="/reviews" className="text-sm uppercase tracking-[0.12em] text-brand-700 underline underline-offset-8">
                Read all reviews
              </Link>
            </p>
          </div>
        </section>
      )}

      {/* Craft story */}
      <section className="bg-ink py-24 text-white">
        <div className="container-page grid gap-14 lg:grid-cols-2 lg:items-center">
          <div className="relative aspect-[4/3] overflow-hidden">
            <Image
              src="https://images.unsplash.com/photo-1615873968403-89e068629265?w=1400&q=80"
              alt="A weaver tying knots on a vertical loom in a Jaipur workshop"
              fill
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-cover"
            />
          </div>
          <div>
            <p className="eyebrow text-brand-300">The making of a Bonanza rug</p>
            <h2 className="mt-4 font-display text-4xl leading-tight">Four hands, nine months, one carpet</h2>
            <div className="mt-10 grid gap-8 sm:grid-cols-2">
              {CRAFT_STEPS.map((step) => (
                <div key={step.n}>
                  <p className="font-display text-3xl text-brand-400">{step.n}</p>
                  <h3 className="mt-2 text-sm font-medium uppercase tracking-[0.14em]">{step.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-white/65">{step.body}</p>
                </div>
              ))}
            </div>
            <Link href="/about" className="btn mt-10 border border-white/50 text-white hover:bg-white hover:text-ink">
              Read our story
            </Link>
          </div>
        </div>
      </section>

      {/* Journal */}
      {posts.length > 0 && (
        <section className="container-page py-20">
          <header className="mb-10 text-center">
            <p className="eyebrow">The journal</p>
            <h2 className="mt-3 font-display text-4xl">Styling notes & care guides</h2>
          </header>
          <div className="grid gap-8 md:grid-cols-3">
            {posts.map((post) => (
              <article key={post.id}>
                <Link href={`/blog/${post.slug}`} className="group block">
                  <div className="relative aspect-[16/10] overflow-hidden bg-sand">
                    {post.coverImage && (
                      <Image
                        src={post.coverImage}
                        alt={post.title}
                        fill
                        sizes="(max-width: 768px) 100vw, 33vw"
                        className="object-cover transition-transform duration-700 group-hover:scale-105"
                      />
                    )}
                  </div>
                  <p className="mt-4 text-[11px] uppercase tracking-[0.16em] text-ink/45">
                    {post.publishedAt ? formatDate(post.publishedAt) : ''}
                  </p>
                  <h3 className="mt-2 font-display text-xl leading-snug transition-colors group-hover:text-brand-700">
                    {post.title}
                  </h3>
                  {post.excerpt && <p className="mt-2 line-clamp-2 text-sm text-ink/60">{post.excerpt}</p>}
                </Link>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* FAQ — mirrors the FAQPage JSON-LD above for rich results */}
      <section className="border-t border-ink/10 bg-sand py-20">
        <div className="container-page max-w-3xl">
          <h2 className="mb-10 text-center font-display text-4xl">Frequently asked</h2>
          <div className="divide-y divide-ink/10 border-y border-ink/10">
            {HOME_FAQS.map((faq) => (
              <details key={faq.q} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-6 font-display text-lg text-ink [&::-webkit-details-marker]:hidden">
                  {faq.q}
                  <span aria-hidden="true" className="font-body text-xl text-ink/50 group-open:hidden">+</span>
                  <span aria-hidden="true" className="hidden font-body text-xl text-ink/50 group-open:inline">−</span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-ink/65">{faq.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

function SectionHeader({ eyebrow, title, href }: { eyebrow: string; title: string; href: string }) {
  return (
    <header className="mb-10 flex items-end justify-between">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h2 className="mt-3 font-display text-4xl">{title}</h2>
      </div>
      <Link href={href} className="text-sm uppercase tracking-[0.12em] text-brand-700 underline underline-offset-8">
        View all
      </Link>
    </header>
  );
}
