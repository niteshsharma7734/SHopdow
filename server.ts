import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import express from 'express';
import dotenv from 'dotenv';
import { eq } from 'drizzle-orm';
import { createServer as createViteServer } from 'vite';
import { db } from './src/db/index.ts';
import { blogs, orders, payments, products } from './src/db/schema.ts';
import storefrontRouter from './src/server/routes/storefront.ts';
import accountRouter from './src/server/routes/account.ts';
import adminRouter from './src/server/routes/admin.ts';

dotenv.config();

const PORT = 3000;
const app = express();
app.set('trust proxy', 1);

// Lightweight sliding-window rate limiter for sensitive write endpoints
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function rateLimit(maxPerMinute: number) {
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const key = `${req.ip}:${req.baseUrl}${req.path}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      rateBuckets.set(key, { count: 1, resetAt: now + 60_000 });
      return next();
    }
    if (bucket.count >= maxPerMinute) {
      return res.status(429).json({ error: 'Too many requests. Please try again shortly.' });
    }
    bucket.count += 1;
    return next();
  };
}

// Security headers (iframe-safe, no X-Frame-Options)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Razorpay Webhook Endpoint (raw body required for HMAC-SHA256 verification)
app.post('/api/webhooks/razorpay', express.raw({ type: 'application/json' }), async (req, res) => {
  try {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || '';
    const signature = req.headers['x-razorpay-signature'];
    if (!webhookSecret || typeof signature !== 'string') {
      return res.status(400).json({ error: 'Webhook secret or signature missing.' });
    }

    const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from(JSON.stringify(req.body));
    const expected = crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');

    const sigBuf = Buffer.from(signature, 'utf8');
    const expBuf = Buffer.from(expected, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return res.status(400).json({ error: 'Invalid webhook signature.' });
    }

    const payload = JSON.parse(rawBody.toString('utf8'));
    const event = payload.event;
    const entity = payload.payload?.payment?.entity;

    if (event === 'payment.captured' && entity?.order_id) {
      const [payRow] = await db
        .select()
        .from(payments)
        .where(eq(payments.providerOrderId, String(entity.order_id)))
        .limit(1);
      if (payRow) {
        await db
          .update(payments)
          .set({
            providerPaymentId: String(entity.id || ''),
            status: 'captured',
            verifiedAt: new Date(),
          })
          .where(eq(payments.id, payRow.id));
        await db
          .update(orders)
          .set({ paymentStatus: 'paid', status: 'confirmed', updatedAt: new Date() })
          .where(eq(orders.id, payRow.orderId));
      }
    } else if (event === 'payment.failed' && entity?.order_id) {
      const [payRow] = await db
        .select()
        .from(payments)
        .where(eq(payments.providerOrderId, String(entity.order_id)))
        .limit(1);
      if (payRow) {
        await db.update(payments).set({ status: 'failed' }).where(eq(payments.id, payRow.id));
        await db.update(orders).set({ paymentStatus: 'failed', updatedAt: new Date() }).where(eq(orders.id, payRow.orderId));
      }
    }

    res.json({ received: true });
  } catch (error) {
    console.error('Webhook handling error:', error);
    res.status(500).json({ error: 'Webhook processing failed.' });
  }
});

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

// Static public uploads directory
const uploadsPath = path.resolve(process.cwd(), 'public', 'uploads');
fs.mkdirSync(uploadsPath, { recursive: true });
app.use('/uploads', express.static(uploadsPath, { maxAge: '7d' }));

// Dynamic SEO routes
app.get('/robots.txt', (_req, res) => {
  const baseUrl = process.env.APP_URL || 'http://localhost:3000';
  res.type('text/plain').send(
    `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nSitemap: ${baseUrl}/sitemap.xml\n`
  );
});

app.get('/sitemap.xml', async (_req, res) => {
  try {
    const baseUrl = (process.env.APP_URL || 'http://localhost:3000').replace(/\/+$/, '');
    const [allProducts, allBlogs] = await Promise.all([
      db.select({ slug: products.slug, updatedAt: products.updatedAt }).from(products).where(eq(products.isActive, true)),
      db.select({ slug: blogs.slug, publishedAt: blogs.publishedAt }).from(blogs).where(eq(blogs.isPublished, true)),
    ]);

    const staticPages = ['', '/shop', '/about', '/contact', '/faq', '/blog', '/track-order'];
    const urls = [
      ...staticPages.map((p) => `<url><loc>${baseUrl}${p}</loc><changefreq>weekly</changefreq></url>`),
      ...allProducts.map(
        (p) =>
          `<url><loc>${baseUrl}/product/${p.slug}</loc><lastmod>${new Date(p.updatedAt).toISOString()}</lastmod></url>`
      ),
      ...allBlogs.map(
        (b) =>
          `<url><loc>${baseUrl}/blog/${b.slug}</loc><lastmod>${new Date(b.publishedAt).toISOString()}</lastmod></url>`
      ),
    ];

    res
      .type('application/xml')
      .send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`);
  } catch {
    res.status(500).send('Unable to build sitemap.');
  }
});

// Mount API routes with targeted rate limits
app.use('/api/storefront/checkout', rateLimit(20));
app.use('/api/storefront/contact', rateLimit(10));
app.use('/api/storefront/newsletter', rateLimit(15));
app.use('/api/storefront', storefrontRouter);
app.use('/api/account', accountRouter);
app.use('/api/admin', adminRouter);

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Maison Aurelia server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
