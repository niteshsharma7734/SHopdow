import crypto from 'crypto';
import { Router } from 'express';
import { and, asc, desc, eq, gte, ilike, inArray, lte, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/index.ts';
import {
  banners,
  blogs,
  brands,
  cartItems,
  carts,
  categories,
  contactMessages,
  coupons,
  couponUsages,
  newsletterSubscribers,
  orderItems,
  orders,
  payments,
  productImages,
  products,
  productVariants,
  reviews,
  settings,
} from '../../db/schema.ts';
import { ensureSeeded } from '../../db/seed.ts';
import { optionalAuth, requireAuth, type AuthRequest } from '../../middleware/auth.ts';

const router = Router();

// Ephemeral in-memory fallback secret for Razorpay sandbox mode when env keys are not yet configured
const SANDBOX_SIGNING_KEY = crypto.randomBytes(32).toString('hex');

function getRazorpayConfig() {
  const keyId = process.env.RAZORPAY_KEY_ID || '';
  const keySecret = process.env.RAZORPAY_KEY_SECRET || '';
  const isLiveConfigured = Boolean(keyId && keySecret);
  return {
    isLiveConfigured,
    keyId: isLiveConfigured ? keyId : 'rzp_test_aurelia_sandbox',
    signingSecret: isLiveConfigured ? keySecret : SANDBOX_SIGNING_KEY,
  };
}

function timingSafeHexEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

async function getStoreSettingsMap(): Promise<Record<string, string>> {
  const rows = await db.select().from(settings);
  const map: Record<string, string> = {};
  for (const r of rows) map[r.key] = r.value;
  return map;
}

async function hydrateProducts(rawProducts: (typeof products.$inferSelect)[]) {
  if (rawProducts.length === 0) return [];
  const productIds = rawProducts.map((p) => p.id);

  const [allImages, allVariants, allCats, allBrands] = await Promise.all([
    db
      .select()
      .from(productImages)
      .where(inArray(productImages.productId, productIds))
      .orderBy(asc(productImages.sortOrder), asc(productImages.id)),
    db
      .select()
      .from(productVariants)
      .where(inArray(productVariants.productId, productIds))
      .orderBy(asc(productVariants.id)),
    db.select().from(categories),
    db.select().from(brands),
  ]);

  const catById = new Map(allCats.map((c) => [c.id, c]));
  const brandById = new Map(allBrands.map((b) => [b.id, b]));
  const imgsByProduct = new Map<number, (typeof productImages.$inferSelect)[]>();
  for (const img of allImages) {
    const arr = imgsByProduct.get(img.productId) || [];
    arr.push(img);
    imgsByProduct.set(img.productId, arr);
  }
  const varsByProduct = new Map<number, (typeof productVariants.$inferSelect)[]>();
  for (const v of allVariants) {
    const arr = varsByProduct.get(v.productId) || [];
    arr.push(v);
    varsByProduct.set(v.productId, arr);
  }

  return rawProducts.map((p) => {
    const cat = p.categoryId ? catById.get(p.categoryId) : undefined;
    const br = p.brandId ? brandById.get(p.brandId) : undefined;
    return {
      ...p,
      categoryName: cat?.name || 'Atelier',
      categorySlug: cat?.slug || '',
      brandName: br?.name || 'Maison Aurelia',
      brandSlug: br?.slug || '',
      images: imgsByProduct.get(p.id) || [],
      variants: varsByProduct.get(p.id) || [],
    };
  });
}

// Middleware to ensure initial catalog seed exists on first public request
router.use(async (_req, _res, next) => {
  await ensureSeeded();
  next();
});

// GET /api/storefront/home
router.get('/home', async (_req, res) => {
  try {
    const [
      allCategories,
      allBrands,
      allBanners,
      featuredRaw,
      newRaw,
      bestRaw,
      trendingRaw,
      recentBlogs,
      settingsMap,
      recentReviews,
    ] = await Promise.all([
      db.select().from(categories).where(eq(categories.isActive, true)).orderBy(asc(categories.sortOrder)),
      db.select().from(brands).where(eq(brands.isActive, true)).orderBy(asc(brands.name)),
      db.select().from(banners).where(eq(banners.isActive, true)).orderBy(asc(banners.sortOrder)),
      db.select().from(products).where(and(eq(products.isActive, true), eq(products.isFeatured, true))).limit(6),
      db.select().from(products).where(and(eq(products.isActive, true), eq(products.isNewArrival, true))).orderBy(desc(products.createdAt)).limit(6),
      db.select().from(products).where(and(eq(products.isActive, true), eq(products.isBestSeller, true))).limit(6),
      db.select().from(products).where(and(eq(products.isActive, true), eq(products.isTrending, true))).limit(6),
      db.select().from(blogs).where(eq(blogs.isPublished, true)).orderBy(desc(blogs.publishedAt)).limit(3),
      getStoreSettingsMap(),
      db.select().from(reviews).where(eq(reviews.isApproved, true)).orderBy(desc(reviews.createdAt)).limit(4),
    ]);

    const [featuredProducts, newArrivals, bestSellers, trendingProducts] = await Promise.all([
      hydrateProducts(featuredRaw),
      hydrateProducts(newRaw),
      hydrateProducts(bestRaw),
      hydrateProducts(trendingRaw),
    ]);

    res.json({
      categories: allCategories,
      brands: allBrands,
      banners: allBanners,
      featuredProducts,
      newArrivals,
      bestSellers,
      trendingProducts,
      blogs: recentBlogs,
      testimonials: recentReviews,
      settings: settingsMap,
    });
  } catch (error) {
    console.error('Home payload error:', error);
    res.status(500).json({ error: 'Unable to load storefront catalog.' });
  }
});

// GET /api/storefront/products (AJAX filtering, search, sort, pagination)
router.get('/products', async (req, res) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const categorySlug = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const brandSlug = typeof req.query.brand === 'string' ? req.query.brand.trim() : '';
    const collection = typeof req.query.collection === 'string' ? req.query.collection.trim() : '';
    const minPrice = req.query.minPrice ? Math.max(0, Number(req.query.minPrice)) : null;
    const maxPrice = req.query.maxPrice ? Math.max(0, Number(req.query.maxPrice)) : null;
    const minRating = req.query.minRating ? Number(req.query.minRating) : null;
    const inStockOnly = req.query.inStock === 'true';
    const sort = typeof req.query.sort === 'string' ? req.query.sort : 'featured';
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(48, Math.max(1, Number(req.query.limit) || 12));

    const conditions = [eq(products.isActive, true)];

    if (q) {
      const pattern = `%${q}%`;
      conditions.push(
        or(
          ilike(products.name, pattern),
          ilike(products.shortDescription, pattern),
          ilike(products.description, pattern),
          ilike(products.sku, pattern)
        )!
      );
    }

    if (categorySlug) {
      const matchingCats = await db
        .select()
        .from(categories)
        .where(eq(categories.slug, categorySlug));
      if (matchingCats.length > 0) {
        const parentId = matchingCats[0].id;
        const children = await db.select().from(categories).where(eq(categories.parentId, parentId));
        const ids = [parentId, ...children.map((c) => c.id)];
        conditions.push(inArray(products.categoryId, ids));
      } else {
        return res.json({ items: [], total: 0, page, totalPages: 1 });
      }
    }

    if (brandSlug) {
      const matchingBrands = await db.select().from(brands).where(eq(brands.slug, brandSlug));
      if (matchingBrands.length > 0) {
        conditions.push(eq(products.brandId, matchingBrands[0].id));
      } else {
        return res.json({ items: [], total: 0, page, totalPages: 1 });
      }
    }

    if (collection === 'new-arrivals') conditions.push(eq(products.isNewArrival, true));
    if (collection === 'best-sellers') conditions.push(eq(products.isBestSeller, true));
    if (collection === 'featured') conditions.push(eq(products.isFeatured, true));
    if (collection === 'trending') conditions.push(eq(products.isTrending, true));

    if (minPrice !== null && !Number.isNaN(minPrice)) {
      const cents = Math.round(minPrice * 100);
      conditions.push(sql`COALESCE(${products.salePriceCents}, ${products.regularPriceCents}) >= ${cents}`);
    }
    if (maxPrice !== null && !Number.isNaN(maxPrice) && maxPrice > 0) {
      const cents = Math.round(maxPrice * 100);
      conditions.push(sql`COALESCE(${products.salePriceCents}, ${products.regularPriceCents}) <= ${cents}`);
    }
    if (minRating !== null && !Number.isNaN(minRating) && minRating > 0) {
      conditions.push(gte(products.ratingAvg, String(minRating)));
    }
    if (inStockOnly) {
      conditions.push(gte(products.stock, 1));
    }

    let orderByClause = [desc(products.isFeatured), desc(products.createdAt)];
    if (sort === 'price-asc') {
      orderByClause = [sql`COALESCE(${products.salePriceCents}, ${products.regularPriceCents}) ASC`];
    } else if (sort === 'price-desc') {
      orderByClause = [sql`COALESCE(${products.salePriceCents}, ${products.regularPriceCents}) DESC`];
    } else if (sort === 'newest') {
      orderByClause = [desc(products.createdAt)];
    } else if (sort === 'popular') {
      orderByClause = [desc(products.ratingCount), desc(products.ratingAvg)];
    }

    const whereExpr = and(...conditions);
    const [{ totalCount }] = await db
      .select({ totalCount: sql<number>`count(*)::int` })
      .from(products)
      .where(whereExpr);

    const rows = await db
      .select()
      .from(products)
      .where(whereExpr)
      .orderBy(...orderByClause)
      .limit(limit)
      .offset((page - 1) * limit);

    const hydrated = await hydrateProducts(rows);
    res.json({
      items: hydrated,
      total: totalCount,
      page,
      totalPages: Math.max(1, Math.ceil(totalCount / limit)),
    });
  } catch (error) {
    console.error('Products query failed:', error);
    res.status(500).json({ error: 'Unable to filter products.' });
  }
});

// GET /api/storefront/products/:slug
router.get('/products/:slug', async (req, res) => {
  try {
    const slug = req.params.slug;
    const rows = await db
      .select()
      .from(products)
      .where(and(eq(products.slug, slug), eq(products.isActive, true)))
      .limit(1);

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    const [product] = await hydrateProducts(rows);
    const productReviews = await db
      .select()
      .from(reviews)
      .where(and(eq(reviews.productId, product.id), eq(reviews.isApproved, true)))
      .orderBy(desc(reviews.createdAt));

    const relatedRaw = await db
      .select()
      .from(products)
      .where(
        and(
          eq(products.isActive, true),
          product.categoryId ? eq(products.categoryId, product.categoryId) : sql`true`,
          sql`${products.id} != ${product.id}`
        )
      )
      .limit(4);

    const relatedProducts = await hydrateProducts(relatedRaw);

    res.json({
      product: { ...product, reviews: productReviews },
      relatedProducts,
    });
  } catch (error) {
    console.error('Product detail error:', error);
    res.status(500).json({ error: 'Unable to load product details.' });
  }
});

// POST /api/storefront/products/:id/reviews
const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().min(2).max(120),
  comment: z.string().trim().min(5).max(1500),
});

router.post('/products/:id/reviews', requireAuth, async (req: AuthRequest, res) => {
  try {
    const productId = Number(req.params.id);
    if (!Number.isInteger(productId) || productId <= 0) {
      return res.status(400).json({ error: 'Invalid product ID.' });
    }
    const parsed = reviewSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid review input.' });
    }

    const [inserted] = await db
      .insert(reviews)
      .values({
        productId,
        userId: req.dbUser!.id,
        authorName: req.dbUser!.fullName || req.dbUser!.email.split('@')[0],
        rating: parsed.data.rating,
        title: parsed.data.title,
        comment: parsed.data.comment,
        isApproved: true,
      })
      .returning();

    // Recalculate product rating
    const stats = await db
      .select({
        avg: sql<string>`ROUND(AVG(${reviews.rating})::numeric, 2)::text`,
        cnt: sql<number>`COUNT(*)::int`,
      })
      .from(reviews)
      .where(and(eq(reviews.productId, productId), eq(reviews.isApproved, true)));

    if (stats[0]) {
      await db
        .update(products)
        .set({
          ratingAvg: stats[0].avg || '5.00',
          ratingCount: stats[0].cnt || 1,
        })
        .where(eq(products.id, productId));
    }

    res.status(201).json({ review: inserted });
  } catch (error) {
    console.error('Submit review failed:', error);
    res.status(500).json({ error: 'Unable to publish your review.' });
  }
});

// GET /api/storefront/categories & /api/storefront/brands
router.get('/categories', async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(categories)
      .where(eq(categories.isActive, true))
      .orderBy(asc(categories.sortOrder));
    res.json({ categories: rows });
  } catch {
    res.status(500).json({ error: 'Unable to load categories.' });
  }
});

router.get('/brands', async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(brands)
      .where(eq(brands.isActive, true))
      .orderBy(asc(brands.name));
    res.json({ brands: rows });
  } catch {
    res.status(500).json({ error: 'Unable to load brands.' });
  }
});

// GET /api/storefront/blogs & /api/storefront/blogs/:slug
router.get('/blogs', async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(blogs)
      .where(eq(blogs.isPublished, true))
      .orderBy(desc(blogs.publishedAt));
    res.json({ blogs: rows });
  } catch {
    res.status(500).json({ error: 'Unable to load journal articles.' });
  }
});

router.get('/blogs/:slug', async (req, res) => {
  try {
    const rows = await db
      .select()
      .from(blogs)
      .where(and(eq(blogs.slug, req.params.slug), eq(blogs.isPublished, true)))
      .limit(1);
    if (rows.length === 0) return res.status(404).json({ error: 'Article not found.' });
    res.json({ blog: rows[0] });
  } catch {
    res.status(500).json({ error: 'Unable to load article.' });
  }
});

// POST /api/storefront/newsletter
router.post('/newsletter', async (req, res) => {
  try {
    const parsed = z.object({ email: z.string().trim().email().max(180) }).safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Please provide a valid email address.' });
    }
    const email = parsed.data.email.toLowerCase();
    await db.insert(newsletterSubscribers).values({ email }).onConflictDoNothing();
    res.status(201).json({ message: 'Subscribed to the Maison Aurelia private ledger.' });
  } catch (error) {
    console.error('Newsletter error:', error);
    res.status(500).json({ error: 'Unable to subscribe right now.' });
  }
});

// POST /api/storefront/contact
const contactSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(180),
  subject: z.string().trim().min(2).max(160),
  message: z.string().trim().min(10).max(3000),
});

router.post('/contact', async (req, res) => {
  try {
    const parsed = contactSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid message fields.' });
    }
    await db.insert(contactMessages).values(parsed.data);
    res.status(201).json({ message: 'Your inquiry has been received by our client concierge.' });
  } catch (error) {
    console.error('Contact error:', error);
    res.status(500).json({ error: 'Unable to send message.' });
  }
});

// --- CART HELPERS (supports both authenticated users & guest tokens) ---
async function resolveOrCreateCart(req: AuthRequest): Promise<number> {
  const guestToken = typeof req.headers['x-guest-token'] === 'string' ? req.headers['x-guest-token'].trim() : '';

  if (req.dbUser) {
    const userCarts = await db.select().from(carts).where(eq(carts.userId, req.dbUser.id)).limit(1);
    let userCartId: number;
    if (userCarts.length > 0) {
      userCartId = userCarts[0].id;
    } else {
      const [created] = await db.insert(carts).values({ userId: req.dbUser.id }).returning();
      userCartId = created.id;
    }

    // Merge guest cart into logged-in user cart if present
    if (guestToken) {
      const guestCarts = await db.select().from(carts).where(eq(carts.guestToken, guestToken)).limit(1);
      if (guestCarts.length > 0 && guestCarts[0].id !== userCartId) {
        const gItems = await db.select().from(cartItems).where(eq(cartItems.cartId, guestCarts[0].id));
        for (const gi of gItems) {
          const existing = await db
            .select()
            .from(cartItems)
            .where(
              and(
                eq(cartItems.cartId, userCartId),
                eq(cartItems.productId, gi.productId),
                gi.variantId ? eq(cartItems.variantId, gi.variantId) : sql`${cartItems.variantId} IS NULL`
              )
            )
            .limit(1);
          if (existing.length > 0) {
            await db
              .update(cartItems)
              .set({ quantity: existing[0].quantity + gi.quantity })
              .where(eq(cartItems.id, existing[0].id));
          } else {
            await db.insert(cartItems).values({
              cartId: userCartId,
              productId: gi.productId,
              variantId: gi.variantId,
              quantity: gi.quantity,
            });
          }
        }
        await db.delete(carts).where(eq(carts.id, guestCarts[0].id));
      }
    }
    return userCartId;
  }

  if (!guestToken) {
    throw new Error('MISSING_GUEST_TOKEN');
  }
  const existingGuest = await db.select().from(carts).where(eq(carts.guestToken, guestToken)).limit(1);
  if (existingGuest.length > 0) return existingGuest[0].id;
  const [created] = await db.insert(carts).values({ guestToken }).returning();
  return created.id;
}

async function computeCartResponse(cartId: number, couponCode?: string) {
  const rows = await db.select().from(cartItems).where(eq(cartItems.cartId, cartId)).orderBy(asc(cartItems.id));
  const settingsMap = await getStoreSettingsMap();
  const flatShipping = Number(settingsMap.shipping_flat_cents || 2500);
  const freeThreshold = Number(settingsMap.shipping_free_threshold_cents || 35000);
  const taxRate = Number(settingsMap.tax_rate_percent || 8) / 100;

  if (rows.length === 0) {
    return {
      items: [],
      itemCount: 0,
      subtotalCents: 0,
      shippingCents: 0,
      taxCents: 0,
      discountCents: 0,
      totalCents: 0,
      freeShippingThresholdCents: freeThreshold,
      coupon: null,
    };
  }

  const productIds = [...new Set(rows.map((r) => r.productId))];
  const [prodRows, imgRows, varRows] = await Promise.all([
    db.select().from(products).where(inArray(products.id, productIds)),
    db.select().from(productImages).where(inArray(productImages.productId, productIds)).orderBy(asc(productImages.sortOrder)),
    db.select().from(productVariants).where(inArray(productVariants.productId, productIds)),
  ]);

  const prodMap = new Map(prodRows.map((p) => [p.id, p]));
  const primaryImgMap = new Map<number, string>();
  for (const img of imgRows) {
    if (!primaryImgMap.has(img.productId) || img.isPrimary) {
      primaryImgMap.set(img.productId, img.url);
    }
  }
  const varMap = new Map(varRows.map((v) => [v.id, v]));

  const items = rows
    .map((row) => {
      const p = prodMap.get(row.productId);
      if (!p) return null;
      const v = row.variantId ? varMap.get(row.variantId) : undefined;
      const baseUnit = p.salePriceCents ?? p.regularPriceCents;
      const unitPriceCents = Math.max(0, baseUnit + (v?.priceDeltaCents || 0));
      return {
        id: row.id,
        productId: p.id,
        variantId: v?.id ?? null,
        quantity: row.quantity,
        productName: p.name,
        productSlug: p.slug,
        sku: v?.sku || p.sku,
        variantLabel: v ? `${v.size} · ${v.color}` : 'Standard Edition',
        unitPriceCents,
        regularPriceCents: p.regularPriceCents + (v?.priceDeltaCents || 0),
        lineTotalCents: unitPriceCents * row.quantity,
        stock: v ? v.stock : p.stock,
        imageUrl: primaryImgMap.get(p.id) || '',
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const subtotalCents = items.reduce((sum, i) => sum + i.lineTotalCents, 0);
  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);

  let discountCents = 0;
  let appliedCoupon: { code: string; type: string; value: number } | null = null;

  if (couponCode) {
    const codeUpper = couponCode.trim().toUpperCase();
    const [c] = await db
      .select()
      .from(coupons)
      .where(and(eq(coupons.code, codeUpper), eq(coupons.isActive, true)))
      .limit(1);
    if (
      c &&
      subtotalCents >= c.minOrderCents &&
      c.usedCount < c.maxUses &&
      (!c.expiresAt || new Date(c.expiresAt) > new Date())
    ) {
      discountCents =
        c.type === 'percent' ? Math.round((subtotalCents * c.value) / 100) : Math.min(subtotalCents, c.value);
      appliedCoupon = { code: c.code, type: c.type, value: c.value };
    }
  }

  const discountedSubtotal = Math.max(0, subtotalCents - discountCents);
  const shippingCents = discountedSubtotal >= freeThreshold || discountedSubtotal === 0 ? 0 : flatShipping;
  const taxCents = Math.round(discountedSubtotal * taxRate);
  const totalCents = discountedSubtotal + shippingCents + taxCents;

  return {
    items,
    itemCount,
    subtotalCents,
    shippingCents,
    taxCents,
    discountCents,
    totalCents,
    freeShippingThresholdCents: freeThreshold,
    coupon: appliedCoupon,
  };
}

// GET /api/storefront/cart
router.get('/cart', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const couponCode = typeof req.query.coupon === 'string' ? req.query.coupon : undefined;
    const cartId = await resolveOrCreateCart(req);
    const data = await computeCartResponse(cartId, couponCode);
    res.json(data);
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'MISSING_GUEST_TOKEN') {
      return res.json({
        items: [],
        itemCount: 0,
        subtotalCents: 0,
        shippingCents: 0,
        taxCents: 0,
        discountCents: 0,
        totalCents: 0,
        freeShippingThresholdCents: 35000,
        coupon: null,
      });
    }
    console.error('Cart load error:', error);
    res.status(500).json({ error: 'Unable to load shopping bag.' });
  }
});

// POST /api/storefront/cart/items
const addCartSchema = z.object({
  productId: z.number().int().positive(),
  variantId: z.number().int().positive().nullable().optional(),
  quantity: z.number().int().min(1).max(20).default(1),
  couponCode: z.string().optional(),
});

router.post('/cart/items', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = addCartSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid cart item payload.' });
    }
    const cartId = await resolveOrCreateCart(req);
    const { productId, variantId = null, quantity, couponCode } = parsed.data;

    const existing = await db
      .select()
      .from(cartItems)
      .where(
        and(
          eq(cartItems.cartId, cartId),
          eq(cartItems.productId, productId),
          variantId ? eq(cartItems.variantId, variantId) : sql`${cartItems.variantId} IS NULL`
        )
      )
      .limit(1);

    if (existing.length > 0) {
      await db
        .update(cartItems)
        .set({ quantity: Math.min(20, existing[0].quantity + quantity) })
        .where(eq(cartItems.id, existing[0].id));
    } else {
      await db.insert(cartItems).values({ cartId, productId, variantId, quantity });
    }

    const data = await computeCartResponse(cartId, couponCode);
    res.status(201).json(data);
  } catch (error) {
    console.error('Add to cart error:', error);
    res.status(500).json({ error: 'Unable to add item to bag.' });
  }
});

// PATCH /api/storefront/cart/items/:id
router.patch('/cart/items/:id', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const itemId = Number(req.params.id);
    const parsed = z
      .object({
        quantity: z.number().int().min(0).max(20),
        couponCode: z.string().optional(),
      })
      .safeParse(req.body);
    if (!Number.isInteger(itemId) || !parsed.success) {
      return res.status(400).json({ error: 'Invalid quantity update.' });
    }
    const cartId = await resolveOrCreateCart(req);
    if (parsed.data.quantity === 0) {
      await db.delete(cartItems).where(and(eq(cartItems.id, itemId), eq(cartItems.cartId, cartId)));
    } else {
      await db
        .update(cartItems)
        .set({ quantity: parsed.data.quantity })
        .where(and(eq(cartItems.id, itemId), eq(cartItems.cartId, cartId)));
    }
    const data = await computeCartResponse(cartId, parsed.data.couponCode);
    res.json(data);
  } catch (error) {
    console.error('Update cart error:', error);
    res.status(500).json({ error: 'Unable to update item quantity.' });
  }
});

// DELETE /api/storefront/cart/items/:id
router.delete('/cart/items/:id', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const itemId = Number(req.params.id);
    const couponCode = typeof req.query.coupon === 'string' ? req.query.coupon : undefined;
    const cartId = await resolveOrCreateCart(req);
    await db.delete(cartItems).where(and(eq(cartItems.id, itemId), eq(cartItems.cartId, cartId)));
    const data = await computeCartResponse(cartId, couponCode);
    res.json(data);
  } catch (error) {
    console.error('Delete cart item error:', error);
    res.status(500).json({ error: 'Unable to remove item.' });
  }
});

// POST /api/storefront/coupons/validate
router.post('/coupons/validate', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = z.object({ code: z.string().trim().min(2).max(40) }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Please enter a coupon code.' });

    const codeUpper = parsed.data.code.toUpperCase();
    const cartId = await resolveOrCreateCart(req);
    const cartWithout = await computeCartResponse(cartId);
    const [c] = await db
      .select()
      .from(coupons)
      .where(and(eq(coupons.code, codeUpper), eq(coupons.isActive, true)))
      .limit(1);

    if (!c) return res.status(404).json({ error: 'Coupon code is invalid or inactive.' });
    if (c.expiresAt && new Date(c.expiresAt) <= new Date()) {
      return res.status(400).json({ error: 'This coupon has expired.' });
    }
    if (c.usedCount >= c.maxUses) {
      return res.status(400).json({ error: 'This coupon has reached its redemption limit.' });
    }
    if (cartWithout.subtotalCents < c.minOrderCents) {
      return res.status(400).json({
        error: `Minimum order of $${(c.minOrderCents / 100).toFixed(0)} required for ${c.code}.`,
      });
    }

    const cartWith = await computeCartResponse(cartId, c.code);
    res.json({ cart: cartWith, message: `Code ${c.code} applied.` });
  } catch (error) {
    console.error('Coupon validation error:', error);
    res.status(500).json({ error: 'Unable to validate coupon.' });
  }
});

// --- CHECKOUT & RAZORPAY SERVER-VERIFIED PAYMENT FLOW ---
const checkoutSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(180),
  phone: z.string().trim().min(6).max(30),
  address: z.string().trim().min(5).max(240),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().min(2).max(100),
  postalCode: z.string().trim().min(3).max(20),
  country: z.string().trim().min(2).max(100),
  paymentMethod: z.enum(['razorpay', 'cod', 'online']),
  couponCode: z.string().optional(),
  notes: z.string().max(500).optional(),
});

// POST /api/storefront/checkout
router.post('/checkout', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = checkoutSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Please complete all shipping fields.' });
    }
    const cartId = await resolveOrCreateCart(req);
    const cart = await computeCartResponse(cartId, parsed.data.couponCode);

    if (cart.items.length === 0) {
      return res.status(400).json({ error: 'Your shopping bag is empty.' });
    }

    // Verify stock
    for (const item of cart.items) {
      if (item.stock < item.quantity) {
        return res.status(400).json({ error: `Insufficient stock for ${item.productName}.` });
      }
    }

    const orderNumber = `MA-${new Date().getFullYear()}-${crypto.randomInt(10000, 99999)}`;
    const isCod = parsed.data.paymentMethod === 'cod';
    const rzpConfig = getRazorpayConfig();

    let providerOrderId = '';
    if (!isCod) {
      if (rzpConfig.isLiveConfigured) {
        const authBasic = Buffer.from(`${rzpConfig.keyId}:${rzpConfig.signingSecret}`).toString('base64');
        const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
          method: 'POST',
          headers: {
            Authorization: `Basic ${authBasic}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            amount: cart.totalCents,
            currency: 'USD',
            receipt: orderNumber,
          }),
        });
        if (!rzpRes.ok) {
          return res.status(502).json({ error: 'Unable to initialize Razorpay order. Please verify gateway settings.' });
        }
        const rzpData = (await rzpRes.json()) as { id: string };
        providerOrderId = rzpData.id;
      } else {
        providerOrderId = `order_rzp_${crypto.randomBytes(6).toString('hex')}`;
      }
    }

    // Create order + order_items + payment record in a transaction
    const createdOrder = await db.transaction(async (tx) => {
      const [ord] = await tx
        .insert(orders)
        .values({
          orderNumber,
          userId: req.dbUser?.id ?? null,
          guestEmail: parsed.data.email.toLowerCase(),
          status: isCod ? 'confirmed' : 'pending',
          paymentMethod: parsed.data.paymentMethod,
          paymentStatus: 'pending',
          subtotalCents: cart.subtotalCents,
          discountCents: cart.discountCents,
          shippingCents: cart.shippingCents,
          taxCents: cart.taxCents,
          totalCents: cart.totalCents,
          couponCode: cart.coupon?.code ?? null,
          shippingName: parsed.data.fullName,
          shippingEmail: parsed.data.email.toLowerCase(),
          shippingPhone: parsed.data.phone,
          shippingAddress: parsed.data.address,
          shippingCity: parsed.data.city,
          shippingState: parsed.data.state,
          shippingPostalCode: parsed.data.postalCode,
          shippingCountry: parsed.data.country,
          notes: parsed.data.notes || '',
        })
        .returning();

      await tx.insert(orderItems).values(
        cart.items.map((item) => ({
          orderId: ord.id,
          productId: item.productId,
          variantId: item.variantId,
          productName: item.productName,
          variantLabel: item.variantLabel,
          unitPriceCents: item.unitPriceCents,
          quantity: item.quantity,
          lineTotalCents: item.lineTotalCents,
          imageUrl: item.imageUrl,
        }))
      );

      await tx.insert(payments).values({
        orderId: ord.id,
        provider: parsed.data.paymentMethod,
        providerOrderId: providerOrderId || `cod_${orderNumber}`,
        amountCents: cart.totalCents,
        currency: 'USD',
        status: 'pending',
      });

      if (cart.coupon) {
        const [couponRow] = await tx.select().from(coupons).where(eq(coupons.code, cart.coupon.code)).limit(1);
        if (couponRow) {
          await tx
            .update(coupons)
            .set({ usedCount: couponRow.usedCount + 1 })
            .where(eq(coupons.id, couponRow.id));
          await tx.insert(couponUsages).values({
            couponId: couponRow.id,
            userId: req.dbUser?.id ?? null,
            orderId: ord.id,
          });
        }
      }

      // Decrement inventory and clear cart immediately for COD; for online/Razorpay decrement on verification
      if (isCod) {
        for (const item of cart.items) {
          await tx
            .update(products)
            .set({ stock: sql`GREATEST(0, ${products.stock} - ${item.quantity})` })
            .where(eq(products.id, item.productId));
          if (item.variantId) {
            await tx
              .update(productVariants)
              .set({ stock: sql`GREATEST(0, ${productVariants.stock} - ${item.quantity})` })
              .where(eq(productVariants.id, item.variantId));
          }
        }
        await tx.delete(cartItems).where(eq(cartItems.cartId, cartId));
      }

      return ord;
    });

    const items = await db.select().from(orderItems).where(eq(orderItems.orderId, createdOrder.id));

    if (isCod) {
      return res.status(201).json({
        order: { ...createdOrder, items },
        requiresPaymentVerification: false,
      });
    }

    // For Razorpay / Online checkout, return order details + server-generated Razorpay order ID.
    // In sandbox mode (no live Razorpay credentials in env), also provide a server-signed sandbox challenge token
    // so the sandbox modal can complete HMAC-SHA256 verification on /checkout/verify-payment.
    const sandboxPaymentId = !rzpConfig.isLiveConfigured
      ? `pay_rzp_${crypto.randomBytes(6).toString('hex')}`
      : undefined;
    const sandboxSignature =
      !rzpConfig.isLiveConfigured && sandboxPaymentId
        ? crypto
            .createHmac('sha256', rzpConfig.signingSecret)
            .update(`${providerOrderId}|${sandboxPaymentId}`)
            .digest('hex')
        : undefined;

    res.status(201).json({
      order: { ...createdOrder, items },
      requiresPaymentVerification: true,
      razorpay: {
        keyId: rzpConfig.keyId,
        orderId: providerOrderId,
        amount: cart.totalCents,
        currency: 'USD',
        isSandbox: !rzpConfig.isLiveConfigured,
        sandboxPaymentId,
        sandboxSignature,
      },
    });
  } catch (error) {
    console.error('Checkout error:', error);
    res.status(500).json({ error: 'Unable to process checkout.' });
  }
});

// POST /api/storefront/checkout/verify-payment (Never trusts frontend alone — strictly verifies HMAC-SHA256 signature)
const verifyPaymentSchema = z.object({
  orderNumber: z.string().min(4),
  razorpayOrderId: z.string().min(4),
  razorpayPaymentId: z.string().min(4),
  razorpaySignature: z.string().min(16),
});

router.post('/checkout/verify-payment', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = verifyPaymentSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Missing required payment verification fields.' });
    }
    const { orderNumber, razorpayOrderId, razorpayPaymentId, razorpaySignature } = parsed.data;
    const rzpConfig = getRazorpayConfig();

    const expectedSignature = crypto
      .createHmac('sha256', rzpConfig.signingSecret)
      .update(`${razorpayOrderId}|${razorpayPaymentId}`)
      .digest('hex');

    if (!timingSafeHexEqual(expectedSignature, razorpaySignature)) {
      return res.status(400).json({ error: 'Payment signature verification failed.' });
    }

    const [ord] = await db.select().from(orders).where(eq(orders.orderNumber, orderNumber)).limit(1);
    if (!ord) return res.status(404).json({ error: 'Order not found.' });

    const [paymentRow] = await db
      .select()
      .from(payments)
      .where(and(eq(payments.orderId, ord.id), eq(payments.providerOrderId, razorpayOrderId)))
      .limit(1);
    if (!paymentRow) {
      return res.status(400).json({ error: 'Payment order reference mismatch.' });
    }

    const items = await db.select().from(orderItems).where(eq(orderItems.orderId, ord.id));

    await db.transaction(async (tx) => {
      await tx
        .update(orders)
        .set({
          status: 'confirmed',
          paymentStatus: 'paid',
          updatedAt: new Date(),
        })
        .where(eq(orders.id, ord.id));

      await tx
        .update(payments)
        .set({
          providerPaymentId: razorpayPaymentId,
          providerSignature: razorpaySignature,
          status: 'captured',
          verifiedAt: new Date(),
        })
        .where(eq(payments.id, paymentRow.id));

      // Decrement stock if not already paid
      if (ord.paymentStatus !== 'paid') {
        for (const item of items) {
          if (item.productId) {
            await tx
              .update(products)
              .set({ stock: sql`GREATEST(0, ${products.stock} - ${item.quantity})` })
              .where(eq(products.id, item.productId));
          }
          if (item.variantId) {
            await tx
              .update(productVariants)
              .set({ stock: sql`GREATEST(0, ${productVariants.stock} - ${item.quantity})` })
              .where(eq(productVariants.id, item.variantId));
          }
        }
      }
    });

    // Clear active cart
    try {
      const cartId = await resolveOrCreateCart(req);
      await db.delete(cartItems).where(eq(cartItems.cartId, cartId));
    } catch {
      // Ignore if guest header not present
    }

    const [updatedOrder] = await db.select().from(orders).where(eq(orders.id, ord.id)).limit(1);
    res.json({ verified: true, order: { ...updatedOrder, items } });
  } catch (error) {
    console.error('Payment verification error:', error);
    res.status(500).json({ error: 'Unable to verify payment signature.' });
  }
});

// GET /api/storefront/orders/track?orderNumber=...&email=...
router.get('/orders/track', async (req, res) => {
  try {
    const orderNumber = typeof req.query.orderNumber === 'string' ? req.query.orderNumber.trim().toUpperCase() : '';
    const email = typeof req.query.email === 'string' ? req.query.email.trim().toLowerCase() : '';
    if (!orderNumber || !email) {
      return res.status(400).json({ error: 'Enter both your order number and email address.' });
    }
    const [ord] = await db
      .select()
      .from(orders)
      .where(and(eq(orders.orderNumber, orderNumber), eq(orders.shippingEmail, email)))
      .limit(1);

    if (!ord) {
      return res.status(404).json({ error: 'No matching order found. Please verify your order number and email.' });
    }
    const items = await db.select().from(orderItems).where(eq(orderItems.orderId, ord.id));
    res.json({ order: { ...ord, items } });
  } catch (error) {
    console.error('Order tracking error:', error);
    res.status(500).json({ error: 'Unable to look up order status.' });
  }
});

// GET /api/storefront/orders/:orderNumber/invoice
router.get('/orders/:orderNumber/invoice', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const orderNumber = req.params.orderNumber.trim().toUpperCase();
    const emailParam = typeof req.query.email === 'string' ? req.query.email.trim().toLowerCase() : '';

    const [ord] = await db.select().from(orders).where(eq(orders.orderNumber, orderNumber)).limit(1);
    if (!ord) return res.status(404).json({ error: 'Order not found.' });

    const isAdmin = req.dbUser?.role === 'admin';
    const isOwner = req.dbUser && ord.userId === req.dbUser.id;
    const isEmailMatch = emailParam && ord.shippingEmail.toLowerCase() === emailParam;

    if (!isAdmin && !isOwner && !isEmailMatch) {
      return res.status(403).json({ error: 'Unauthorized to view this invoice.' });
    }

    const items = await db.select().from(orderItems).where(eq(orderItems.orderId, ord.id));
    res.json({
      invoice: {
        invoiceNumber: `INV-${ord.orderNumber}`,
        issuedAt: ord.createdAt,
        merchant: {
          name: 'Maison Aurelia SA',
          address: 'Rue du Rhone 42, 1204 Geneva, Switzerland',
          email: 'concierge@maisonaurelia.com',
        },
        order: { ...ord, items },
      },
    });
  } catch (error) {
    console.error('Invoice error:', error);
    res.status(500).json({ error: 'Unable to generate invoice.' });
  }
});

export default router;
