import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { Router } from 'express';
import multer from 'multer';
import { asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/index.ts';
import {
  banners,
  blogs,
  brands,
  categories,
  contactMessages,
  coupons,
  newsletterSubscribers,
  orderItems,
  orders,
  payments,
  productImages,
  products,
  productVariants,
  reviews,
  settings,
  users,
} from '../../db/schema.ts';
import { requireAdmin, type AuthRequest } from '../../middleware/auth.ts';
import { slugify } from '../../lib/format.ts';

const router = Router();
router.use(requireAdmin);

// Secure Image Upload setup (MIME allowlist, randomized filename, 5MB cap, strict directory confinement)
const UPLOADS_DIR = path.resolve(process.cwd(), 'public', 'uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const ALLOWED_MIME: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
    filename: (_req, file, cb) => {
      const ext = ALLOWED_MIME[file.mimetype] || '.jpg';
      const randomName = `prod_${Date.now()}_${crypto.randomBytes(8).toString('hex')}${ext}`;
      const resolved = path.resolve(UPLOADS_DIR, randomName);
      if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
        return cb(new Error('Invalid upload destination'), '');
      }
      cb(null, randomName);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME[file.mimetype]) {
      cb(null, true);
    } else {
      cb(new Error('Only JPEG, PNG, and WebP images are permitted.'));
    }
  },
});

// POST /api/admin/upload
router.post('/upload', upload.single('image'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No image file provided.' });
  }
  res.status(201).json({
    url: `/uploads/${req.file.filename}`,
    filename: req.file.filename,
    size: req.file.size,
  });
});

// GET /api/admin/analytics (100% live PostgreSQL aggregates — zero static fake metrics)
router.get('/analytics', async (_req, res) => {
  try {
    const [
      revenueAgg,
      orderCounts,
      productCountRow,
      customerCountRow,
      monthlyRows,
      recentOrdersRaw,
    ] = await Promise.all([
      db
        .select({
          totalRevenueCents: sql<number>`COALESCE(SUM(CASE WHEN ${orders.status} NOT IN ('cancelled', 'refunded') THEN ${orders.totalCents} ELSE 0 END), 0)::int`,
          paidRevenueCents: sql<number>`COALESCE(SUM(CASE WHEN ${orders.paymentStatus} = 'paid' THEN ${orders.totalCents} ELSE 0 END), 0)::int`,
        })
        .from(orders),
      db
        .select({
          totalOrders: sql<number>`COUNT(*)::int`,
          pendingOrders: sql<number>`COUNT(*) FILTER (WHERE ${orders.status} IN ('pending', 'confirmed', 'processing'))::int`,
          completedOrders: sql<number>`COUNT(*) FILTER (WHERE ${orders.status} = 'delivered')::int`,
        })
        .from(orders),
      db.select({ count: sql<number>`COUNT(*)::int` }).from(products),
      db.select({ count: sql<number>`COUNT(*)::int` }).from(users),
      db
        .select({
          monthKey: sql<string>`TO_CHAR(DATE_TRUNC('month', ${orders.createdAt}), 'YYYY-MM')`,
          label: sql<string>`TO_CHAR(DATE_TRUNC('month', ${orders.createdAt}), 'Mon YYYY')`,
          revenueCents: sql<number>`COALESCE(SUM(CASE WHEN ${orders.status} NOT IN ('cancelled', 'refunded') THEN ${orders.totalCents} ELSE 0 END), 0)::int`,
          orderCount: sql<number>`COUNT(*)::int`,
        })
        .from(orders)
        .groupBy(
          sql`DATE_TRUNC('month', ${orders.createdAt})`,
          sql`TO_CHAR(DATE_TRUNC('month', ${orders.createdAt}), 'YYYY-MM')`,
          sql`TO_CHAR(DATE_TRUNC('month', ${orders.createdAt}), 'Mon YYYY')`
        )
        .orderBy(sql`DATE_TRUNC('month', ${orders.createdAt}) ASC`),
      db.select().from(orders).orderBy(desc(orders.createdAt)).limit(8),
    ]);

    res.json({
      kpis: {
        totalRevenueCents: revenueAgg[0]?.totalRevenueCents || 0,
        paidRevenueCents: revenueAgg[0]?.paidRevenueCents || 0,
        totalOrders: orderCounts[0]?.totalOrders || 0,
        pendingOrders: orderCounts[0]?.pendingOrders || 0,
        completedOrders: orderCounts[0]?.completedOrders || 0,
        totalProducts: productCountRow[0]?.count || 0,
        totalCustomers: customerCountRow[0]?.count || 0,
      },
      monthlyRevenue: monthlyRows,
      recentOrders: recentOrdersRaw,
    });
  } catch (error) {
    console.error('Analytics query failed:', error);
    res.status(500).json({ error: 'Unable to compute analytics.' });
  }
});

// --- PRODUCTS CRUD ---
router.get('/products', async (_req, res) => {
  try {
    const [allProds, allImgs, allVars, allCats, allBrands] = await Promise.all([
      db.select().from(products).orderBy(desc(products.createdAt)),
      db.select().from(productImages).orderBy(asc(productImages.sortOrder)),
      db.select().from(productVariants).orderBy(asc(productVariants.id)),
      db.select().from(categories),
      db.select().from(brands),
    ]);
    const catMap = new Map(allCats.map((c) => [c.id, c.name]));
    const brandMap = new Map(allBrands.map((b) => [b.id, b.name]));

    const items = allProds.map((p) => ({
      ...p,
      categoryName: p.categoryId ? catMap.get(p.categoryId) || '' : '',
      brandName: p.brandId ? brandMap.get(p.brandId) || '' : '',
      images: allImgs.filter((i) => i.productId === p.id),
      variants: allVars.filter((v) => v.productId === p.id),
    }));
    res.json({ products: items });
  } catch {
    res.status(500).json({ error: 'Unable to list products.' });
  }
});

const productPayloadSchema = z.object({
  name: z.string().trim().min(2).max(180),
  slug: z.string().trim().optional(),
  sku: z.string().trim().min(2).max(60),
  categoryId: z.number().int().positive().nullable().optional(),
  brandId: z.number().int().positive().nullable().optional(),
  shortDescription: z.string().trim().max(400).default(''),
  description: z.string().trim().max(5000).default(''),
  regularPriceCents: z.number().int().positive(),
  salePriceCents: z.number().int().positive().nullable().optional(),
  stock: z.number().int().min(0).default(10),
  isFeatured: z.boolean().default(false),
  isNewArrival: z.boolean().default(true),
  isBestSeller: z.boolean().default(false),
  isTrending: z.boolean().default(false),
  isActive: z.boolean().default(true),
  imageUrls: z.array(z.string().trim().min(1)).default([]),
  variants: z
    .array(
      z.object({
        size: z.string().trim().min(1),
        color: z.string().trim().min(1),
        colorHex: z.string().trim().default('#171717'),
        sku: z.string().trim().min(1),
        priceDeltaCents: z.number().int().default(0),
        stock: z.number().int().min(0).default(5),
      })
    )
    .default([]),
});

router.post('/products', async (req, res) => {
  try {
    const parsed = productPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid product fields.' });
    }
    const d = parsed.data;
    const slug = (d.slug && slugify(d.slug)) || `${slugify(d.name)}-${crypto.randomInt(100, 999)}`;

    const created = await db.transaction(async (tx) => {
      const [prod] = await tx
        .insert(products)
        .values({
          name: d.name,
          slug,
          sku: d.sku,
          categoryId: d.categoryId ?? null,
          brandId: d.brandId ?? null,
          shortDescription: d.shortDescription,
          description: d.description,
          regularPriceCents: d.regularPriceCents,
          salePriceCents: d.salePriceCents ?? null,
          stock: d.stock,
          isFeatured: d.isFeatured,
          isNewArrival: d.isNewArrival,
          isBestSeller: d.isBestSeller,
          isTrending: d.isTrending,
          isActive: d.isActive,
        })
        .returning();

      if (d.imageUrls.length > 0) {
        await tx.insert(productImages).values(
          d.imageUrls.map((url, idx) => ({
            productId: prod.id,
            url,
            altText: `${d.name} — view ${idx + 1}`,
            isPrimary: idx === 0,
            sortOrder: idx,
          }))
        );
      }

      if (d.variants.length > 0) {
        await tx.insert(productVariants).values(
          d.variants.map((v) => ({ ...v, productId: prod.id }))
        );
      }
      return prod;
    });

    res.status(201).json({ product: created });
  } catch (error) {
    console.error('Create product failed:', error);
    res.status(500).json({ error: 'Unable to create product. Ensure SKU and slug are unique.' });
  }
});

router.put('/products/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid product ID.' });

    const parsed = productPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid product update.' });
    }
    const d = parsed.data;

    const updated = await db.transaction(async (tx) => {
      const [prod] = await tx
        .update(products)
        .set({
          name: d.name,
          sku: d.sku,
          categoryId: d.categoryId ?? null,
          brandId: d.brandId ?? null,
          shortDescription: d.shortDescription,
          description: d.description,
          regularPriceCents: d.regularPriceCents,
          salePriceCents: d.salePriceCents ?? null,
          stock: d.stock,
          isFeatured: d.isFeatured,
          isNewArrival: d.isNewArrival,
          isBestSeller: d.isBestSeller,
          isTrending: d.isTrending,
          isActive: d.isActive,
          updatedAt: new Date(),
        })
        .where(eq(products.id, id))
        .returning();

      if (!prod) return null;

      await tx.delete(productImages).where(eq(productImages.productId, id));
      if (d.imageUrls.length > 0) {
        await tx.insert(productImages).values(
          d.imageUrls.map((url, idx) => ({
            productId: id,
            url,
            altText: `${d.name} — view ${idx + 1}`,
            isPrimary: idx === 0,
            sortOrder: idx,
          }))
        );
      }

      if (d.variants.length > 0) {
        await tx.delete(productVariants).where(eq(productVariants.productId, id));
        await tx.insert(productVariants).values(
          d.variants.map((v) => ({ ...v, productId: id }))
        );
      }

      return prod;
    });

    if (!updated) return res.status(404).json({ error: 'Product not found.' });
    res.json({ product: updated });
  } catch (error) {
    console.error('Update product failed:', error);
    res.status(500).json({ error: 'Unable to update product.' });
  }
});

router.delete('/products/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid product ID.' });
    await db.delete(products).where(eq(products.id, id));
    res.json({ deleted: true });
  } catch {
    res.status(500).json({ error: 'Unable to delete product.' });
  }
});

// --- CATEGORIES CRUD ---
router.get('/categories', async (_req, res) => {
  const rows = await db.select().from(categories).orderBy(asc(categories.sortOrder));
  res.json({ categories: rows });
});

router.post('/categories', async (req, res) => {
  try {
    const parsed = z
      .object({
        name: z.string().trim().min(2).max(100),
        parentId: z.number().int().positive().nullable().optional(),
        description: z.string().trim().max(400).default(''),
        imageUrl: z.string().trim().default(''),
      })
      .safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid category details.' });
    const [created] = await db
      .insert(categories)
      .values({
        name: parsed.data.name,
        slug: slugify(parsed.data.name),
        parentId: parsed.data.parentId ?? null,
        description: parsed.data.description,
        imageUrl: parsed.data.imageUrl,
      })
      .returning();
    res.status(201).json({ category: created });
  } catch {
    res.status(500).json({ error: 'Unable to create category.' });
  }
});

router.delete('/categories/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Invalid category ID.' });
    await db.delete(categories).where(eq(categories.id, id));
    res.json({ deleted: true });
  } catch {
    res.status(500).json({ error: 'Unable to delete category.' });
  }
});

// --- BRANDS CRUD ---
router.get('/brands', async (_req, res) => {
  const rows = await db.select().from(brands).orderBy(asc(brands.name));
  res.json({ brands: rows });
});

router.post('/brands', async (req, res) => {
  try {
    const parsed = z
      .object({
        name: z.string().trim().min(2).max(100),
        country: z.string().trim().max(80).default(''),
        description: z.string().trim().max(400).default(''),
      })
      .safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid brand details.' });
    const [created] = await db
      .insert(brands)
      .values({
        name: parsed.data.name,
        slug: slugify(parsed.data.name),
        country: parsed.data.country,
        description: parsed.data.description,
      })
      .returning();
    res.status(201).json({ brand: created });
  } catch {
    res.status(500).json({ error: 'Unable to create brand.' });
  }
});

router.delete('/brands/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Invalid brand ID.' });
    await db.delete(brands).where(eq(brands.id, id));
    res.json({ deleted: true });
  } catch {
    res.status(500).json({ error: 'Unable to delete brand.' });
  }
});

// --- ORDERS MANAGEMENT ---
router.get('/orders', async (_req, res) => {
  try {
    const allOrders = await db.select().from(orders).orderBy(desc(orders.createdAt));
    if (allOrders.length === 0) return res.json({ orders: [] });
    const ids = allOrders.map((o) => o.id);
    const items = await db.select().from(orderItems).where(inArray(orderItems.orderId, ids));
    const map = new Map<number, (typeof orderItems.$inferSelect)[]>();
    for (const i of items) {
      const arr = map.get(i.orderId) || [];
      arr.push(i);
      map.set(i.orderId, arr);
    }
    res.json({ orders: allOrders.map((o) => ({ ...o, items: map.get(o.id) || [] })) });
  } catch {
    res.status(500).json({ error: 'Unable to fetch orders.' });
  }
});

router.patch('/orders/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const parsed = z
      .object({
        status: z
          .enum(['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded'])
          .optional(),
        paymentStatus: z.enum(['pending', 'paid', 'failed', 'refunded']).optional(),
        trackingNumber: z.string().trim().max(80).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid order update.' });

    const [updated] = await db
      .update(orders)
      .set({
        ...(parsed.data.status ? { status: parsed.data.status } : {}),
        ...(parsed.data.paymentStatus ? { paymentStatus: parsed.data.paymentStatus } : {}),
        ...(parsed.data.trackingNumber !== undefined ? { trackingNumber: parsed.data.trackingNumber } : {}),
        updatedAt: new Date(),
      })
      .where(eq(orders.id, id))
      .returning();

    if (parsed.data.status === 'refunded' || parsed.data.paymentStatus === 'refunded') {
      await db.update(payments).set({ status: 'refunded' }).where(eq(payments.orderId, id));
    }

    res.json({ order: updated });
  } catch {
    res.status(500).json({ error: 'Unable to update order.' });
  }
});

// --- CUSTOMERS MANAGEMENT ---
router.get('/customers', async (_req, res) => {
  try {
    const allUsers = await db.select().from(users).orderBy(desc(users.createdAt));
    const orderStats = await db
      .select({
        userId: orders.userId,
        orderCount: sql<number>`COUNT(*)::int`,
        totalSpentCents: sql<number>`COALESCE(SUM(${orders.totalCents}), 0)::int`,
      })
      .from(orders)
      .groupBy(orders.userId);
    const statsMap = new Map(orderStats.map((s) => [s.userId, s]));

    res.json({
      customers: allUsers.map((u) => ({
        ...u,
        orderCount: statsMap.get(u.id)?.orderCount || 0,
        totalSpentCents: statsMap.get(u.id)?.totalSpentCents || 0,
      })),
    });
  } catch {
    res.status(500).json({ error: 'Unable to fetch customers.' });
  }
});

router.patch('/customers/:id', async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (req.dbUser?.id === id && req.body.isBlocked === true) {
      return res.status(400).json({ error: 'You cannot block your own administrator account.' });
    }
    const parsed = z
      .object({
        isBlocked: z.boolean().optional(),
        role: z.enum(['customer', 'admin']).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid customer update.' });
    const [updated] = await db
      .update(users)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    res.json({ customer: updated });
  } catch {
    res.status(500).json({ error: 'Unable to update customer account.' });
  }
});

// --- COUPONS CRUD ---
router.get('/coupons', async (_req, res) => {
  const rows = await db.select().from(coupons).orderBy(desc(coupons.createdAt));
  res.json({ coupons: rows });
});

router.post('/coupons', async (req, res) => {
  try {
    const parsed = z
      .object({
        code: z.string().trim().min(3).max(32),
        type: z.enum(['percent', 'fixed']),
        value: z.number().int().positive(),
        minOrderCents: z.number().int().min(0).default(0),
        maxUses: z.number().int().positive().default(500),
      })
      .safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid coupon details.' });
    const [created] = await db
      .insert(coupons)
      .values({ ...parsed.data, code: parsed.data.code.toUpperCase() })
      .returning();
    res.status(201).json({ coupon: created });
  } catch {
    res.status(500).json({ error: 'Coupon code already exists or is invalid.' });
  }
});

router.patch('/coupons/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Invalid coupon ID.' });
    const parsed = z.object({ isActive: z.boolean() }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid state.' });
    const [updated] = await db.update(coupons).set({ isActive: parsed.data.isActive }).where(eq(coupons.id, id)).returning();
    res.json({ coupon: updated });
  } catch {
    res.status(500).json({ error: 'Unable to update coupon.' });
  }
});

router.delete('/coupons/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Invalid coupon ID.' });
    await db.delete(coupons).where(eq(coupons.id, id));
    res.json({ deleted: true });
  } catch {
    res.status(500).json({ error: 'Unable to delete coupon.' });
  }
});

// --- BANNERS, BLOGS, REVIEWS, NEWSLETTER, MESSAGES, SETTINGS ---
router.get('/banners', async (_req, res) => {
  const rows = await db.select().from(banners).orderBy(asc(banners.sortOrder));
  res.json({ banners: rows });
});

router.post('/banners', async (req, res) => {
  try {
    const parsed = z
      .object({
        title: z.string().trim().min(2).max(160),
        subtitle: z.string().trim().max(400).default(''),
        ctaLabel: z.string().trim().max(60).default('Explore Collection'),
        ctaHref: z.string().trim().max(160).default('/shop'),
        imageUrl: z.string().trim().min(1),
        placement: z.enum(['hero', 'promo']).default('hero'),
      })
      .safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid banner payload.' });
    const [created] = await db.insert(banners).values(parsed.data).returning();
    res.status(201).json({ banner: created });
  } catch {
    res.status(500).json({ error: 'Unable to create banner.' });
  }
});

router.delete('/banners/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Invalid banner ID.' });
    await db.delete(banners).where(eq(banners.id, id));
    res.json({ deleted: true });
  } catch {
    res.status(500).json({ error: 'Unable to delete banner.' });
  }
});

router.get('/blogs', async (_req, res) => {
  try {
    const rows = await db.select().from(blogs).orderBy(desc(blogs.publishedAt));
    res.json({ blogs: rows });
  } catch {
    res.status(500).json({ error: 'Unable to load articles.' });
  }
});

router.post('/blogs', async (req, res) => {
  try {
    const parsed = z
      .object({
        title: z.string().trim().min(4).max(180),
        excerpt: z.string().trim().min(10).max(400),
        content: z.string().trim().min(20).max(12000),
        coverImageUrl: z.string().trim().min(1),
        category: z.string().trim().default('Craftsmanship'),
        authorName: z.string().trim().default('Maison Aurelia Editorial'),
        readTimeMinutes: z.number().int().min(1).max(30).default(4),
      })
      .safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid article payload.' });
    const [created] = await db
      .insert(blogs)
      .values({ ...parsed.data, slug: `${slugify(parsed.data.title)}-${crypto.randomInt(10, 99)}` })
      .returning();
    res.status(201).json({ blog: created });
  } catch {
    res.status(500).json({ error: 'Unable to publish article.' });
  }
});

router.delete('/blogs/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Invalid article ID.' });
    await db.delete(blogs).where(eq(blogs.id, id));
    res.json({ deleted: true });
  } catch {
    res.status(500).json({ error: 'Unable to delete article.' });
  }
});

router.get('/reviews', async (_req, res) => {
  try {
    const rows = await db
      .select({
        id: reviews.id,
        productId: reviews.productId,
        authorName: reviews.authorName,
        rating: reviews.rating,
        title: reviews.title,
        comment: reviews.comment,
        isApproved: reviews.isApproved,
        createdAt: reviews.createdAt,
        productName: products.name,
      })
      .from(reviews)
      .leftJoin(products, eq(reviews.productId, products.id))
      .orderBy(desc(reviews.createdAt));
    res.json({ reviews: rows });
  } catch {
    res.status(500).json({ error: 'Unable to load reviews.' });
  }
});

router.patch('/reviews/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Invalid review ID.' });
    const parsed = z.object({ isApproved: z.boolean() }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid review state.' });
    const [updated] = await db.update(reviews).set({ isApproved: parsed.data.isApproved }).where(eq(reviews.id, id)).returning();
    res.json({ review: updated });
  } catch {
    res.status(500).json({ error: 'Unable to update review.' });
  }
});

router.delete('/reviews/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Invalid review ID.' });
    await db.delete(reviews).where(eq(reviews.id, id));
    res.json({ deleted: true });
  } catch {
    res.status(500).json({ error: 'Unable to delete review.' });
  }
});

router.get('/communications', async (_req, res) => {
  const [subs, msgs] = await Promise.all([
    db.select().from(newsletterSubscribers).orderBy(desc(newsletterSubscribers.subscribedAt)),
    db.select().from(contactMessages).orderBy(desc(contactMessages.createdAt)),
  ]);
  res.json({ subscribers: subs, messages: msgs });
});

router.patch('/messages/:id', async (req, res) => {
  const id = Number(req.params.id);
  const parsed = z.object({ status: z.enum(['unread', 'read', 'replied']) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid message status.' });
  const [updated] = await db
    .update(contactMessages)
    .set({ status: parsed.data.status })
    .where(eq(contactMessages.id, id))
    .returning();
  res.json({ message: updated });
});

router.get('/settings', async (_req, res) => {
  const rows = await db.select().from(settings).orderBy(asc(settings.group), asc(settings.key));
  res.json({ settings: rows });
});

router.put('/settings', async (req, res) => {
  try {
    const parsed = z.record(z.string(), z.string()).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid settings map.' });

    for (const [key, value] of Object.entries(parsed.data)) {
      await db
        .insert(settings)
        .values({ key, value, group: key.startsWith('seo_') ? 'seo' : key.startsWith('shipping_') ? 'shipping' : key.startsWith('tax_') ? 'tax' : 'general' })
        .onConflictDoUpdate({
          target: settings.key,
          set: { value, updatedAt: new Date() },
        });
    }
    const rows = await db.select().from(settings);
    res.json({ settings: rows });
  } catch {
    res.status(500).json({ error: 'Unable to save settings.' });
  }
});

export default router;
