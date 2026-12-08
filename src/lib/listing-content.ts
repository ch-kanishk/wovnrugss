/**
 * Copy shown on every product page: trust badges, the info accordions, FAQs and
 * the closing value props. Edit here to change it across all listings.
 * Keep it in step with the policies in app/(store)/policies.
 */

export const LISTING_BADGES = [
  { icon: 'hand', label: 'Handcrafted in Jaipur' },
  { icon: 'star', label: 'One of a kind' },
  { icon: 'truck', label: 'Free shipping above ₹15,000' },
  { icon: 'return', label: '30-day room trial' },
  { icon: 'ruler', label: 'Custom sizes' },
] as const;

export const LISTING_SECTIONS: { title: string; body: string[]; link?: { label: string; href: string } }[] = [
  {
    title: 'Product note',
    body: [
      'Every rug is made by hand, so small variations in knotting, size (up to 3%) and shade are part of its character rather than flaws.',
      'Colours can look slightly different from screen to screen and under different lighting.',
    ],
  },
  {
    title: 'One of a kind & custom-fit',
    body: [
      'Need a different size, shape or colourway? Our studio can weave this design to your specification.',
      'Custom rugs typically take 8 to 20 weeks depending on knot density and size.',
    ],
    link: { label: 'Request a custom weave', href: '/custom-orders' },
  },
  {
    title: 'Shipping',
    body: [
      'Dispatched from our Jaipur studio within 3–5 working days, fully tracked.',
      'Free shipping across India on orders above ₹15,000; a flat ₹499 below that. Delivery takes 4–8 working days.',
      'International orders ship by DHL or FedEx. Import duties and taxes are payable by the recipient.',
    ],
    link: { label: 'Shipping policy', href: '/policies/shipping' },
  },
  {
    title: 'Returns + exchanges',
    body: [
      '30-day room trial: if the colour is not right in your light, tell us within 30 days of delivery and we will arrange a return.',
      'The rug must be unwashed and unaltered. Custom-woven rugs are made to your specification and cannot be returned.',
    ],
    link: { label: 'Returns policy', href: '/policies/returns' },
  },
  {
    title: 'Origin',
    body: [
      'Designed and handmade in Jaipur, Rajasthan, by artisan weavers, then inspected, washed and finished in our own studio.',
    ],
  },
  {
    title: 'Care instructions',
    body: [
      'Vacuum regularly on a low setting without the beater bar, and never over the fringes.',
      'Rotate the rug every few months so it wears and fades evenly. A rug pad underneath reduces slipping and wear.',
      'Blot spills straight away with a clean dry cloth — do not rub. Have the rug professionally cleaned when it needs a deep wash.',
      'Light shedding is normal for new wool rugs and settles within a few months.',
    ],
  },
];

export function listingFaqs(product: { technique: string | null; material: string | null }) {
  const made = [product.technique?.toLowerCase(), product.material ? `in ${product.material.toLowerCase()}` : null]
    .filter(Boolean)
    .join(' ');
  return [
    {
      q: 'How long does the rug take to arrive?',
      a: 'Rugs in stock leave our Jaipur studio within 3–5 working days. Delivery within India then takes 4–8 working days; international orders travel by DHL or FedEx with full tracking.',
    },
    {
      q: 'Can I order a custom size or colour?',
      a: 'Yes. Any design can be woven to your size, shape and colours. Custom rugs typically take 8 to 20 weeks — send us your requirements from the Custom Orders page for a quote.',
    },
    {
      q: 'What is this rug made of and where is it made?',
      a: `This rug is ${made ? `${made}, ` : ''}made by hand in Jaipur, India.`,
    },
    {
      q: 'Is shipping free?',
      a: 'Shipping is free across India on orders above ₹15,000, and a flat ₹499 below that. International rates depend on size and destination; import duties are paid by the recipient.',
    },
    {
      q: 'Can I return my rug?',
      a: 'Yes — you have a 30-day room trial. If the rug is not right, tell us within 30 days of delivery and return it unwashed and unaltered. Custom-woven rugs cannot be returned.',
    },
  ];
}

export const LISTING_VALUE_PROPS = [
  { title: 'More than a rug', body: 'Each piece is knotted or tufted by hand, so no two are exactly alike — a rug made to be lived on for decades.' },
  { title: 'Made to fit your room', body: 'Choose from the sizes listed or have the design woven to your own dimensions and colours.' },
  { title: 'Delivered with care', body: 'Inspected, rolled in a waterproof sleeve and shipped fully tracked from our Jaipur studio.' },
  { title: 'A trial at home', body: 'Live with your rug for 30 days. If the colour is not right in your light, send it back.' },
];
