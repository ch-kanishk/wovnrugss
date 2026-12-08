'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import {
  SESSION_COOKIE, SESSION_MAX_AGE, checkCredentials, createSessionToken, requireSession,
} from '@/lib/auth';
import { slugify } from '@/lib/utils';
import type { Prisma } from '@prisma/client';
import { MAX_COMBINATIONS, MAX_OPTIONS, MAX_VARIATIONS, combinations, variantKey, type Variation } from '@/lib/variations';

export type ActionState = {
  error?: string;
  success?: string;
  /**
   * The submitted values, echoed back on error. React 19 resets an uncontrolled
   * form once its action resolves, so without this a validation error would wipe
   * everything the user typed. Forms feed these back through defaultValue.
   */
  values?: Record<string, string>;
} | null;

/** Plain string entries of a submission, for echoing back on error. */
function formValues(formData: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === 'string' && key !== 'password') out[key] = value;
  }
  return out;
}

/* --------------------------------- auth --------------------------------- */

export async function login(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const email = String(formData.get('email') ?? '');
  const password = String(formData.get('password') ?? '');
  const next = String(formData.get('next') ?? '/admin');

  if (!checkCredentials(email, password)) {
    return { error: 'Incorrect email or password.', values: { email } };
  }

  const store = await cookies();
  store.set(SESSION_COOKIE, createSessionToken(email), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_MAX_AGE,
  });
  redirect(next.startsWith('/admin') ? next : '/admin');
}

export async function logout() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  redirect('/admin/login');
}

/* ------------------------------- products ------------------------------- */

const productSchema = z.object({
  name: z.string().trim().min(2, 'Name is required'),
  slug: z.string().trim().optional(),
  sku: z.string().trim().min(1, 'SKU is required'),
  shortDesc: z.string().trim().max(400).optional(),
  description: z.string().trim().max(8000).optional(),
  price: z.coerce.number().min(1, 'Price must be greater than zero'),
  compareAt: z.coerce.number().optional(),
  stock: z.coerce.number().int().min(0).default(0),
  categoryId: z.string().optional(),
  material: z.string().trim().optional(),
  technique: z.string().trim().optional(),
  style: z.string().trim().optional(),
  colorFamily: z.string().trim().optional(),
  shape: z.string().trim().optional(),
  sizeLabel: z.string().trim().optional(),
  widthCm: z.coerce.number().int().optional(),
  lengthCm: z.coerce.number().int().optional(),
  pileHeight: z.string().trim().optional(),
  knotsPerSqIn: z.coerce.number().int().optional(),
  metaTitle: z.string().trim().max(70).optional(),
  metaDescription: z.string().trim().max(180).optional(),
  isActive: z.coerce.boolean().default(true),
  isFeatured: z.coerce.boolean().default(false),
});

const variationFormSchema = z.object({
  variations: z
    .array(
      z.object({
        name: z.string().trim().min(1, 'Every variation needs a name').max(40),
        options: z.array(z.string().trim().min(1).max(60)).min(1, 'Every variation needs at least one option').max(MAX_OPTIONS),
      })
    )
    .max(MAX_VARIATIONS),
  pricesVary: z.boolean().default(false),
  quantitiesVary: z.boolean().default(false),
  skusVary: z.boolean().default(false),
  variants: z
    .array(
      z.object({
        options: z.array(z.string()),
        price: z.number().nullable().optional(), // rupees
        stock: z.number().int().min(0).nullable().optional(),
        sku: z.string().trim().max(80).nullable().optional(),
      })
    )
    .default([]),
});

/** Validates the variations editor's JSON and expands it into one row per combination. */
function parseVariations(formData: FormData) {
  const rawJson = String(formData.get('variationsJson') ?? '').trim();
  const empty = { variations: [] as Variation[], pricesVary: false, quantitiesVary: false, skusVary: false, variants: [] as VariantRow[] };
  if (!rawJson) return empty;

  let json: unknown;
  try { json = JSON.parse(rawJson); } catch { throw new Error('Could not read the variations. Please try again.'); }
  const parsed = variationFormSchema.parse(json);
  if (!parsed.variations.length) return empty;

  const dupe = (list: string[]) => new Set(list.map((x) => x.toLowerCase())).size !== list.length;
  if (dupe(parsed.variations.map((v) => v.name))) throw new Error('Two variations have the same name.');
  for (const v of parsed.variations) {
    if (dupe(v.options)) throw new Error(`“${v.name}” has the same option twice.`);
  }

  const combos = combinations(parsed.variations);
  if (combos.length > MAX_COMBINATIONS) {
    throw new Error(`These variations make ${combos.length} combinations — the limit is ${MAX_COMBINATIONS}. Remove some options.`);
  }

  const submitted = new Map(parsed.variants.map((v) => [variantKey(v.options.map((o) => o.trim())), v]));
  const variants: VariantRow[] = combos.map((options, i) => {
    const row = submitted.get(variantKey(options));
    const label = options.join(' / ');
    let price: number | null = null;
    if (parsed.pricesVary) {
      if (!row?.price || row.price <= 0) throw new Error(`Enter a price for “${label}”.`);
      price = Math.round(row.price * 100);
    }
    return {
      options,
      price,
      stock: parsed.quantitiesVary ? row?.stock ?? 0 : null,
      sku: parsed.skusVary ? row?.sku || null : null,
      sortOrder: i,
    };
  });

  return {
    variations: parsed.variations,
    pricesVary: parsed.pricesVary,
    quantitiesVary: parsed.quantitiesVary,
    skusVary: parsed.skusVary,
    variants,
  };
}

interface VariantRow { options: string[]; price: number | null; stock: number | null; sku: string | null; sortOrder: number }

function blankToUndefined(v: FormDataEntryValue | null) {
  const s = v === null ? '' : String(v).trim();
  return s === '' ? undefined : s;
}

/** Turns the product form into validated data. Prices arrive in rupees, stored in paise. */
async function parseProductForm(formData: FormData) {
  const v = parseVariations(formData);
  // With per-variation prices/quantities the listing shows the lowest price and the total stock.
  const fromPrice = v.pricesVary ? Math.min(...v.variants.map((x) => x.price ?? 0)) / 100 : null;
  const totalStock = v.quantitiesVary ? v.variants.reduce((sum, x) => sum + (x.stock ?? 0), 0) : null;

  const raw = {
    name: String(formData.get('name') ?? ''),
    slug: blankToUndefined(formData.get('slug')),
    sku: String(formData.get('sku') ?? ''),
    shortDesc: blankToUndefined(formData.get('shortDesc')),
    description: blankToUndefined(formData.get('description')),
    price: fromPrice ?? formData.get('price'),
    compareAt: blankToUndefined(formData.get('compareAt')),
    stock: totalStock ?? formData.get('stock') ?? 0,
    categoryId: blankToUndefined(formData.get('categoryId')),
    material: blankToUndefined(formData.get('material')),
    technique: blankToUndefined(formData.get('technique')),
    style: blankToUndefined(formData.get('style')),
    colorFamily: blankToUndefined(formData.get('colorFamily')),
    shape: blankToUndefined(formData.get('shape')),
    sizeLabel: blankToUndefined(formData.get('sizeLabel')),
    widthCm: blankToUndefined(formData.get('widthCm')),
    lengthCm: blankToUndefined(formData.get('lengthCm')),
    pileHeight: blankToUndefined(formData.get('pileHeight')),
    knotsPerSqIn: blankToUndefined(formData.get('knotsPerSqIn')),
    metaTitle: blankToUndefined(formData.get('metaTitle')),
    metaDescription: blankToUndefined(formData.get('metaDescription')),
    isActive: formData.get('isActive') === 'on',
    isFeatured: formData.get('isFeatured') === 'on',
  };

  const parsed = productSchema.parse(raw);
  const images = formData
    .getAll('images')
    .map((v) => String(v).trim())
    .filter(Boolean);

  return {
    data: {
      name: parsed.name,
      slug: slugify(parsed.slug || parsed.name),
      sku: parsed.sku,
      shortDesc: parsed.shortDesc ?? null,
      description: parsed.description ?? null,
      price: Math.round(parsed.price * 100),
      compareAt: parsed.compareAt ? Math.round(parsed.compareAt * 100) : null,
      stock: parsed.stock,
      categoryId: parsed.categoryId ?? null,
      material: parsed.material ?? null,
      technique: parsed.technique ?? null,
      style: parsed.style ?? null,
      colorFamily: parsed.colorFamily ?? null,
      shape: parsed.shape ?? null,
      sizeLabel: parsed.sizeLabel ?? null,
      widthCm: parsed.widthCm ?? null,
      lengthCm: parsed.lengthCm ?? null,
      pileHeight: parsed.pileHeight ?? null,
      knotsPerSqIn: parsed.knotsPerSqIn ?? null,
      metaTitle: parsed.metaTitle ?? null,
      metaDescription: parsed.metaDescription ?? null,
      isActive: parsed.isActive,
      isFeatured: parsed.isFeatured,
      variations: v.variations as unknown as Prisma.InputJsonValue,
      pricesVary: v.pricesVary,
      quantitiesVary: v.quantitiesVary,
      skusVary: v.skusVary,
    },
    images,
    variants: v.variants,
  };
}

function friendlyError(err: unknown) {
  if (err instanceof z.ZodError) return err.errors[0]?.message ?? 'Please check the form.';
  if (typeof err === 'object' && err && 'code' in err && (err as any).code === 'P2002') {
    return 'That SKU or slug is already in use.';
  }
  return err instanceof Error ? err.message : 'Something went wrong.';
}

export async function saveProduct(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireSession();
  const id = String(formData.get('id') ?? '');

  let payload;
  try {
    payload = await parseProductForm(formData);
  } catch (err) {
    return { error: friendlyError(err), values: formValues(formData) };
  }

  try {
    const { data, images, variants } = payload;
    const imageRows = images.map((url, i) => ({ url, alt: data.name, sortOrder: i }));
    await prisma.$transaction(
      async (tx) => {
        const product = id
          ? await tx.product.update({ where: { id }, data: { ...data, images: { deleteMany: {}, create: imageRows } } })
          : await tx.product.create({ data: { ...data, images: { create: imageRows } } });

        // Keep the ids of combinations that still exist, so carts and past orders keep pointing at them.
        const existing = await tx.productVariant.findMany({ where: { productId: product.id } });
        const byKey = new Map(existing.map((e) => [variantKey(e.options), e]));
        const keep = new Set<string>();
        const fresh: (VariantRow & { productId: string })[] = [];
        for (const row of variants) {
          const match = byKey.get(variantKey(row.options));
          if (!match || keep.has(match.id)) { fresh.push({ ...row, productId: product.id }); continue; }
          keep.add(match.id);
          if (match.price !== row.price || match.stock !== row.stock || match.sku !== row.sku || match.sortOrder !== row.sortOrder) {
            await tx.productVariant.update({
              where: { id: match.id },
              data: { price: row.price, stock: row.stock, sku: row.sku, sortOrder: row.sortOrder },
            });
          }
        }
        await tx.productVariant.deleteMany({ where: { productId: product.id, id: { notIn: [...keep] } } });
        if (fresh.length) await tx.productVariant.createMany({ data: fresh });
      },
      { timeout: 60_000, maxWait: 20_000 }
    );
  } catch (err) {
    return { error: friendlyError(err), values: formValues(formData) };
  }

  revalidatePath('/admin/products');
  revalidatePath('/rugs');
  revalidatePath(`/rugs/${payload.data.slug}`);
  revalidatePath('/');
  redirect('/admin/products?saved=1');
}

export async function deleteProduct(formData: FormData) {
  await requireSession();
  const id = String(formData.get('id') ?? '');
  if (id) await prisma.product.delete({ where: { id } });
  revalidatePath('/admin/products');
  revalidatePath('/rugs');
}

export async function toggleProductActive(formData: FormData) {
  await requireSession();
  const id = String(formData.get('id') ?? '');
  const product = await prisma.product.findUnique({ where: { id }, select: { isActive: true, slug: true } });
  if (!product) return;
  await prisma.product.update({ where: { id }, data: { isActive: !product.isActive } });
  revalidatePath('/admin/products');
  revalidatePath('/rugs');
  revalidatePath(`/rugs/${product.slug}`);
}

/* -------------------------------- orders -------------------------------- */

const ORDER_STATUSES = ['PENDING', 'PAID', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'REFUNDED', 'FAILED'] as const;

export async function updateOrder(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireSession();
  const id = String(formData.get('id') ?? '');
  const status = String(formData.get('status') ?? '');
  if (!id || !ORDER_STATUSES.includes(status as (typeof ORDER_STATUSES)[number])) {
    return { error: 'Invalid order status.' };
  }

  await prisma.order.update({
    where: { id },
    data: {
      status,
      trackingNumber: blankToUndefined(formData.get('trackingNumber')) ?? null,
      carrier: blankToUndefined(formData.get('carrier')) ?? null,
      notes: blankToUndefined(formData.get('notes')) ?? null,
      ...(status === 'REFUNDED' ? { paymentStatus: 'REFUNDED' } : {}),
      ...(status === 'PAID' ? { paymentStatus: 'PAID' } : {}),
    },
  });

  revalidatePath('/admin/orders');
  revalidatePath(`/admin/orders/${id}`);
  return { success: 'Order updated.' };
}

/* --------------------------------- blog --------------------------------- */

const postSchema = z.object({
  title: z.string().trim().min(3, 'Title is required'),
  slug: z.string().trim().optional(),
  excerpt: z.string().trim().max(400).optional(),
  content: z.string().trim().min(20, 'Content is too short'),
  coverImage: z.string().trim().optional(),
  author: z.string().trim().default('Bonanza Rugs'),
  tags: z.string().trim().optional(),
  metaTitle: z.string().trim().max(70).optional(),
  metaDescription: z.string().trim().max(180).optional(),
  isPublished: z.boolean().default(false),
});

export async function savePost(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireSession();
  const id = String(formData.get('id') ?? '');

  let parsed;
  try {
    parsed = postSchema.parse({
      title: String(formData.get('title') ?? ''),
      slug: blankToUndefined(formData.get('slug')),
      excerpt: blankToUndefined(formData.get('excerpt')),
      content: String(formData.get('content') ?? ''),
      coverImage: blankToUndefined(formData.get('coverImage')),
      author: blankToUndefined(formData.get('author')) ?? 'Bonanza Rugs',
      tags: blankToUndefined(formData.get('tags')),
      metaTitle: blankToUndefined(formData.get('metaTitle')),
      metaDescription: blankToUndefined(formData.get('metaDescription')),
      isPublished: formData.get('isPublished') === 'on',
    });
  } catch (err) {
    return { error: friendlyError(err), values: formValues(formData) };
  }

  const slug = slugify(parsed.slug || parsed.title);
  const data = {
    title: parsed.title,
    slug,
    excerpt: parsed.excerpt ?? null,
    content: parsed.content,
    coverImage: parsed.coverImage ?? null,
    author: parsed.author,
    tags: parsed.tags ?? null,
    metaTitle: parsed.metaTitle ?? null,
    metaDescription: parsed.metaDescription ?? null,
    isPublished: parsed.isPublished,
  };

  try {
    if (id) {
      const existing = await prisma.post.findUnique({ where: { id }, select: { publishedAt: true } });
      await prisma.post.update({
        where: { id },
        data: {
          ...data,
          // Stamp publishedAt the first time a post goes live; never move it after.
          publishedAt: parsed.isPublished ? (existing?.publishedAt ?? new Date()) : null,
        },
      });
    } else {
      await prisma.post.create({
        data: { ...data, publishedAt: parsed.isPublished ? new Date() : null },
      });
    }
  } catch (err) {
    return { error: friendlyError(err), values: formValues(formData) };
  }

  revalidatePath('/admin/blog');
  revalidatePath('/blog');
  revalidatePath(`/blog/${slug}`);
  redirect('/admin/blog?saved=1');
}

export async function deletePost(formData: FormData) {
  await requireSession();
  const id = String(formData.get('id') ?? '');
  if (id) await prisma.post.delete({ where: { id } });
  revalidatePath('/admin/blog');
  revalidatePath('/blog');
}

export async function togglePostPublished(formData: FormData) {
  await requireSession();
  const id = String(formData.get('id') ?? '');
  const post = await prisma.post.findUnique({ where: { id }, select: { isPublished: true, publishedAt: true, slug: true } });
  if (!post) return;
  const next = !post.isPublished;
  await prisma.post.update({
    where: { id },
    data: { isPublished: next, publishedAt: next ? (post.publishedAt ?? new Date()) : null },
  });
  revalidatePath('/admin/blog');
  revalidatePath('/blog');
  revalidatePath(`/blog/${post.slug}`);
}

/* ------------------------------ categories ------------------------------ */

export async function saveCategory(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireSession();
  const id = String(formData.get('id') ?? '');
  const name = String(formData.get('name') ?? '').trim();
  if (name.length < 2) return { error: 'Name is required.', values: formValues(formData) };

  const data = {
    name,
    slug: slugify(blankToUndefined(formData.get('slug')) || name),
    description: blankToUndefined(formData.get('description')) ?? null,
    heroImage: blankToUndefined(formData.get('heroImage')) ?? null,
    metaTitle: blankToUndefined(formData.get('metaTitle')) ?? null,
    metaDescription: blankToUndefined(formData.get('metaDescription')) ?? null,
    sortOrder: Number(formData.get('sortOrder') ?? 0) || 0,
    isActive: formData.get('isActive') === 'on',
  };

  try {
    if (id) await prisma.category.update({ where: { id }, data });
    else await prisma.category.create({ data });
  } catch (err) {
    return { error: friendlyError(err), values: formValues(formData) };
  }

  revalidatePath('/admin/categories');
  revalidatePath('/');
  revalidatePath(`/collections/${data.slug}`);
  return { success: 'Collection saved.' };
}

export async function deleteCategory(formData: FormData) {
  await requireSession();
  const id = String(formData.get('id') ?? '');
  if (id) await prisma.category.delete({ where: { id } });
  revalidatePath('/admin/categories');
  revalidatePath('/');
}

/* ------------------------------- enquiries ------------------------------ */

export async function markEnquiryRead(formData: FormData) {
  await requireSession();
  const id = String(formData.get('id') ?? '');
  if (id) await prisma.enquiry.update({ where: { id }, data: { isRead: true } });
  revalidatePath('/admin/enquiries');
}

export async function deleteEnquiry(formData: FormData) {
  await requireSession();
  const id = String(formData.get('id') ?? '');
  if (id) await prisma.enquiry.delete({ where: { id } });
  revalidatePath('/admin/enquiries');
}

/* -------------------------------- reviews -------------------------------- */

function revalidateReviewPages(slug: string) {
  revalidatePath('/admin/reviews');
  revalidatePath('/reviews');
  revalidatePath('/rugs');
  revalidatePath(`/rugs/${slug}`);
  revalidatePath('/');
}

export async function setReviewApproved(formData: FormData) {
  await requireSession();
  const id = String(formData.get('id') ?? '');
  if (!id) return;
  const review = await prisma.review.update({
    where: { id },
    data: { isApproved: formData.get('approved') === 'true' },
    select: { product: { select: { slug: true } } },
  });
  revalidateReviewPages(review.product.slug);
}

export async function deleteReview(formData: FormData) {
  await requireSession();
  const id = String(formData.get('id') ?? '');
  if (!id) return;
  const review = await prisma.review.delete({
    where: { id },
    select: { product: { select: { slug: true } } },
  });
  revalidateReviewPages(review.product.slug);
}
