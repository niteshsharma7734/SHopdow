import { Router } from 'express';
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/index.ts';
import {
  addresses,
  orderItems,
  orders,
  productImages,
  products,
  reviews,
  users,
  wishlistItems,
} from '../../db/schema.ts';
import { requireAuth, type AuthRequest } from '../../middleware/auth.ts';

const router = Router();
router.use(requireAuth);

// GET /api/account/me
router.get('/me', async (req: AuthRequest, res) => {
  res.json({ user: req.dbUser });
});

// PATCH /api/account/profile
const profileSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(30).default(''),
});

router.patch('/profile', async (req: AuthRequest, res) => {
  try {
    const parsed = profileSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile details.' });
    }
    const [updated] = await db
      .update(users)
      .set({
        fullName: parsed.data.fullName,
        phone: parsed.data.phone,
        updatedAt: new Date(),
      })
      .where(eq(users.id, req.dbUser!.id))
      .returning();
    res.json({ user: updated });
  } catch (error) {
    console.error('Profile update failed:', error);
    res.status(500).json({ error: 'Unable to update profile.' });
  }
});

// GET /api/account/addresses
router.get('/addresses', async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(addresses)
      .where(eq(addresses.userId, req.dbUser!.id))
      .orderBy(desc(addresses.isDefault), desc(addresses.createdAt));
    res.json({ addresses: rows });
  } catch {
    res.status(500).json({ error: 'Unable to fetch saved addresses.' });
  }
});

// POST /api/account/addresses
const addressSchema = z.object({
  label: z.string().trim().min(2).max(40).default('Residence'),
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(180).optional().default(''),
  phone: z.string().trim().min(6).max(30),
  line1: z.string().trim().min(4).max(200),
  line2: z.string().trim().max(200).optional().default(''),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().min(2).max(100),
  postalCode: z.string().trim().min(3).max(20),
  country: z.string().trim().min(2).max(100),
  isDefault: z.boolean().optional().default(false),
});

router.post('/addresses', async (req: AuthRequest, res) => {
  try {
    const parsed = addressSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid address.' });
    }
    if (parsed.data.isDefault) {
      await db.update(addresses).set({ isDefault: false }).where(eq(addresses.userId, req.dbUser!.id));
    }
    const [created] = await db
      .insert(addresses)
      .values({ ...parsed.data, userId: req.dbUser!.id })
      .returning();
    res.status(201).json({ address: created });
  } catch (error) {
    console.error('Create address failed:', error);
    res.status(500).json({ error: 'Unable to save address.' });
  }
});

// DELETE /api/account/addresses/:id
router.delete('/addresses/:id', async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid address ID.' });
    await db
      .delete(addresses)
      .where(and(eq(addresses.id, id), eq(addresses.userId, req.dbUser!.id)));
    res.json({ deleted: true });
  } catch {
    res.status(500).json({ error: 'Unable to delete address.' });
  }
});

// GET /api/account/orders
router.get('/orders', async (req: AuthRequest, res) => {
  try {
    const userOrders = await db
      .select()
      .from(orders)
      .where(eq(orders.userId, req.dbUser!.id))
      .orderBy(desc(orders.createdAt));

    if (userOrders.length === 0) return res.json({ orders: [] });

    const orderIds = userOrders.map((o) => o.id);
    const items = await db.select().from(orderItems).where(inArray(orderItems.orderId, orderIds));
    const itemsMap = new Map<number, (typeof orderItems.$inferSelect)[]>();
    for (const it of items) {
      const arr = itemsMap.get(it.orderId) || [];
      arr.push(it);
      itemsMap.set(it.orderId, arr);
    }

    res.json({
      orders: userOrders.map((o) => ({ ...o, items: itemsMap.get(o.id) || [] })),
    });
  } catch (error) {
    console.error('Fetch account orders failed:', error);
    res.status(500).json({ error: 'Unable to load your order history.' });
  }
});

// GET /api/account/wishlist
router.get('/wishlist', async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(wishlistItems)
      .where(eq(wishlistItems.userId, req.dbUser!.id))
      .orderBy(desc(wishlistItems.createdAt));

    if (rows.length === 0) return res.json({ items: [], productIds: [] });

    const productIds = rows.map((r) => r.productId);
    const [prodRows, imgRows] = await Promise.all([
      db.select().from(products).where(inArray(products.id, productIds)),
      db.select().from(productImages).where(inArray(productImages.productId, productIds)).orderBy(asc(productImages.sortOrder)),
    ]);

    const imgMap = new Map<number, (typeof productImages.$inferSelect)[]>();
    for (const img of imgRows) {
      const arr = imgMap.get(img.productId) || [];
      arr.push(img);
      imgMap.set(img.productId, arr);
    }

    const hydrated = prodRows.map((p) => ({
      ...p,
      images: imgMap.get(p.id) || [],
      variants: [],
    }));

    res.json({ items: hydrated, productIds });
  } catch (error) {
    console.error('Wishlist fetch failed:', error);
    res.status(500).json({ error: 'Unable to load wishlist.' });
  }
});

// POST /api/account/wishlist/toggle
router.post('/wishlist/toggle', async (req: AuthRequest, res) => {
  try {
    const parsed = z.object({ productId: z.number().int().positive() }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid product ID.' });

    const existing = await db
      .select()
      .from(wishlistItems)
      .where(
        and(eq(wishlistItems.userId, req.dbUser!.id), eq(wishlistItems.productId, parsed.data.productId))
      )
      .limit(1);

    if (existing.length > 0) {
      await db.delete(wishlistItems).where(eq(wishlistItems.id, existing[0].id));
      return res.json({ wishlisted: false });
    }
    await db.insert(wishlistItems).values({
      userId: req.dbUser!.id,
      productId: parsed.data.productId,
    });
    res.status(201).json({ wishlisted: true });
  } catch (error) {
    console.error('Wishlist toggle failed:', error);
    res.status(500).json({ error: 'Unable to update wishlist.' });
  }
});

// GET /api/account/reviews
router.get('/reviews', async (req: AuthRequest, res) => {
  try {
    const userReviews = await db
      .select({
        id: reviews.id,
        productId: reviews.productId,
        rating: reviews.rating,
        title: reviews.title,
        comment: reviews.comment,
        isApproved: reviews.isApproved,
        createdAt: reviews.createdAt,
        productName: products.name,
        productSlug: products.slug,
      })
      .from(reviews)
      .leftJoin(products, eq(reviews.productId, products.id))
      .where(eq(reviews.userId, req.dbUser!.id))
      .orderBy(desc(reviews.createdAt));

    res.json({ reviews: userReviews });
  } catch {
    res.status(500).json({ error: 'Unable to load your reviews.' });
  }
});

export default router;
