import { count, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  banners,
  blogs,
  brands,
  categories,
  coupons,
  orderItems,
  orders,
  payments,
  productImages,
  products,
  productVariants,
  reviews,
  settings,
} from './schema.ts';

export const STUDIO_IMAGES = {
  hero: '/src/assets/images/hero_atelier_collection_1796547952392.jpg',
  watch: '/src/assets/images/product_chronograph_watch_1796547951721.jpg',
  parfum: '/src/assets/images/product_amber_parfum_1796547951647.jpg',
  weekender: '/src/assets/images/product_saddle_weekender_1796547953769.jpg',
  lamp: '/src/assets/images/product_brass_table_lamp_1796547953203.jpg',
  cashmere: '/src/assets/images/product_cashmere_throw_1796547951520.jpg',
};

let seedPromise: Promise<void> | null = null;

export async function ensureSeeded(): Promise<void> {
  if (seedPromise) return seedPromise;
  seedPromise = runSeedIfNeeded().catch((err) => {
    seedPromise = null;
    console.error('Seed check error:', err);
  });
  return seedPromise;
}

async function runSeedIfNeeded(): Promise<void> {
  const [{ value: productCount }] = await db.select({ value: count() }).from(products);
  if (productCount > 0) return;

  // 1. Categories & Subcategories
  const insertedCategories = await db
    .insert(categories)
    .values([
      {
        name: 'Horology',
        slug: 'horology',
        description: 'Mechanical Swiss timepieces crafted in brushed gold and sapphire crystal.',
        imageUrl: STUDIO_IMAGES.watch,
        sortOrder: 1,
      },
      {
        name: 'Fine Fragrance',
        slug: 'fine-fragrance',
        description: 'Small-batch extrait de parfum macerated in Grasse.',
        imageUrl: STUDIO_IMAGES.parfum,
        sortOrder: 2,
      },
      {
        name: 'Leathercraft',
        slug: 'leathercraft',
        description: 'Vegetable-tanned Tuscan saddle leather travel and studio goods.',
        imageUrl: STUDIO_IMAGES.weekender,
        sortOrder: 3,
      },
      {
        name: 'Lighting & Objects',
        slug: 'lighting-objects',
        description: 'Architectural brass luminaires and hand-carved alabaster sculpture.',
        imageUrl: STUDIO_IMAGES.lamp,
        sortOrder: 4,
      },
      {
        name: 'Textiles & Living',
        slug: 'textiles-living',
        description: 'Mongolian cashmere throws and wheel-thrown stoneware vessels.',
        imageUrl: STUDIO_IMAGES.cashmere,
        sortOrder: 5,
      },
    ])
    .onConflictDoNothing()
    .returning();

  const catMap = new Map<string, number>();
  for (const c of insertedCategories) catMap.set(c.slug, c.id);

  // Add subcategories
  if (catMap.has('horology') && catMap.has('leathercraft') && catMap.has('fine-fragrance')) {
    await db
      .insert(categories)
      .values([
        {
          parentId: catMap.get('horology'),
          name: 'Automatic Dress Watches',
          slug: 'automatic-dress-watches',
          description: 'Ultra-thin mechanical dress calibres.',
          imageUrl: STUDIO_IMAGES.watch,
          sortOrder: 6,
        },
        {
          parentId: catMap.get('leathercraft'),
          name: 'Weekenders & Holdalls',
          slug: 'weekenders-holdalls',
          description: 'Cabin-approved full-grain travel bags.',
          imageUrl: STUDIO_IMAGES.weekender,
          sortOrder: 7,
        },
        {
          parentId: catMap.get('fine-fragrance'),
          name: 'Amber & Oud Extraits',
          slug: 'amber-oud-extraits',
          description: 'Resinous, warm evening compositions.',
          imageUrl: STUDIO_IMAGES.parfum,
          sortOrder: 8,
        },
      ])
      .onConflictDoNothing();
  }

  // 2. Brands
  const insertedBrands = await db
    .insert(brands)
    .values([
      {
        name: 'Aurelia Geneve',
        slug: 'aurelia-geneve',
        country: 'Switzerland',
        description: 'Independent horological atelier founded in Geneva.',
      },
      {
        name: 'Maison Grasse',
        slug: 'maison-grasse',
        country: 'France',
        description: 'Haute parfumerie rooted in botanical distillation.',
      },
      {
        name: 'Atelier Valenti',
        slug: 'atelier-valenti',
        country: 'Italy',
        description: 'Third-generation Florentine saddlery and travel leatherworks.',
      },
      {
        name: 'Lumen Nord',
        slug: 'lumen-nord',
        country: 'Denmark',
        description: 'Architectural lighting cast in unlacquered brass and stone.',
      },
      {
        name: 'Khorlo Looms',
        slug: 'khorlo-looms',
        country: 'Scotland',
        description: 'Heritage textile weavers working exclusively in Grade-A cashmere.',
      },
    ])
    .onConflictDoNothing()
    .returning();

  const brandMap = new Map<string, number>();
  for (const b of insertedBrands) brandMap.set(b.slug, b.id);

  // 3. Curated Luxury Products (12 distinct items across all 5 collections)
  const productSeeds = [
    {
      name: 'Calibre IV Brushed Gold Dress Watch',
      slug: 'calibre-iv-brushed-gold-dress-watch',
      sku: 'MA-HOR-001',
      categorySlug: 'horology',
      brandSlug: 'aurelia-geneve',
      shortDescription: '39mm satin-brushed 18k gold-plated case, ivory enamel dial, Swiss automatic movement.',
      description:
        'Assembled by hand in Geneva, the Calibre IV pairs a slender 8.4mm brushed bronze-gold profile with a grand-feu inspired warm ivory dial. Powered by an in-house 68-hour power reserve automatic calibre and fitted with a hand-stitched espresso alligator-grain calfskin strap.',
      regularPriceCents: 185000,
      salePriceCents: 162000,
      stock: 14,
      ratingAvg: '4.95',
      ratingCount: 38,
      isFeatured: true,
      isNewArrival: true,
      isBestSeller: true,
      isTrending: true,
      images: [STUDIO_IMAGES.watch, STUDIO_IMAGES.hero, STUDIO_IMAGES.weekender],
      variants: [
        { size: '38mm', color: 'Espresso Strap', colorHex: '#3B281E', sku: 'MA-HOR-001-38E', priceDeltaCents: 0, stock: 7 },
        { size: '40mm', color: 'Espresso Strap', colorHex: '#3B281E', sku: 'MA-HOR-001-40E', priceDeltaCents: 5000, stock: 4 },
        { size: '40mm', color: 'Obsidian Strap', colorHex: '#171717', sku: 'MA-HOR-001-40O', priceDeltaCents: 5000, stock: 3 },
      ],
    },
    {
      name: 'Ambre Souverain Extrait de Parfum',
      slug: 'ambre-souverain-extrait-de-parfum',
      sku: 'MA-FRA-002',
      categorySlug: 'fine-fragrance',
      brandSlug: 'maison-grasse',
      shortDescription: '100ml faceted crystal flacon with Calabrian bergamot, smoked ambergris, and Mysore sandalwood.',
      description:
        'Macerated for twelve weeks in Grasse at 28% oil concentration, Ambre Souverain opens with sunlit bergamot peel before settling into resinous labdanum, Madagascar vanilla bean, and aged sandalwood. Sealed beneath a weighted brushed-brass cap.',
      regularPriceCents: 32000,
      salePriceCents: 28500,
      stock: 42,
      ratingAvg: '4.92',
      ratingCount: 64,
      isFeatured: true,
      isNewArrival: true,
      isBestSeller: true,
      isTrending: true,
      images: [STUDIO_IMAGES.parfum, STUDIO_IMAGES.hero, STUDIO_IMAGES.lamp],
      variants: [
        { size: '50ml', color: 'Amber Flacon', colorHex: '#B58B52', sku: 'MA-FRA-002-50', priceDeltaCents: -9000, stock: 22 },
        { size: '100ml', color: 'Amber Flacon', colorHex: '#B58B52', sku: 'MA-FRA-002-100', priceDeltaCents: 0, stock: 20 },
      ],
    },
    {
      name: 'Valenti No. 08 Cognac Saddle Weekender',
      slug: 'valenti-no-08-cognac-saddle-weekender',
      sku: 'MA-LEA-003',
      categorySlug: 'leathercraft',
      brandSlug: 'atelier-valenti',
      shortDescription: 'Full-grain Tuscan vegetable-tanned leather cabin holdall with solid sand-cast brass hardware.',
      description:
        'Cut from a single hide of slow-tanned Tuscan vachetta that develops a rich chestnut patina with every voyage. Features double-gusseted bridle straps, unlined suede interior pocket, reinforced base feet, and a detachable padded shoulder harness.',
      regularPriceCents: 98000,
      salePriceCents: 89000,
      stock: 11,
      ratingAvg: '4.98',
      ratingCount: 29,
      isFeatured: true,
      isNewArrival: false,
      isBestSeller: true,
      isTrending: true,
      images: [STUDIO_IMAGES.weekender, STUDIO_IMAGES.hero, STUDIO_IMAGES.watch],
      variants: [
        { size: '45L Cabin', color: 'Cognac', colorHex: '#8C4E27', sku: 'MA-LEA-003-45C', priceDeltaCents: 0, stock: 7 },
        { size: '55L Grand', color: 'Cognac', colorHex: '#8C4E27', sku: 'MA-LEA-003-55C', priceDeltaCents: 12000, stock: 4 },
        { size: '45L Cabin', color: 'Espresso', colorHex: '#2C221E', sku: 'MA-LEA-003-45E', priceDeltaCents: 0, stock: 5 },
      ],
    },
    {
      name: 'Solis Fluted Alabaster & Brass Table Lamp',
      slug: 'solis-fluted-alabaster-brass-table-lamp',
      sku: 'MA-LIG-004',
      categorySlug: 'lighting-objects',
      brandSlug: 'lumen-nord',
      shortDescription: 'Turned Spanish alabaster column on hand-spun antique brass base with raw linen drum shade.',
      description:
        'Designed to bathe architectural interiors in a tranquil candle-warm 2700K glow, the Solis lamp features an internally illuminated fluted alabaster core paired with patinated brass trim and a woven Belgian linen diffuser.',
      regularPriceCents: 74000,
      salePriceCents: null,
      stock: 9,
      ratingAvg: '4.90',
      ratingCount: 19,
      isFeatured: true,
      isNewArrival: true,
      isBestSeller: false,
      isTrending: true,
      images: [STUDIO_IMAGES.lamp, STUDIO_IMAGES.cashmere, STUDIO_IMAGES.hero],
      variants: [
        { size: 'Table (52cm)', color: 'Antique Brass', colorHex: '#B58B52', sku: 'MA-LIG-004-TB', priceDeltaCents: 0, stock: 6 },
        { size: 'Console (64cm)', color: 'Antique Brass', colorHex: '#B58B52', sku: 'MA-LIG-004-CB', priceDeltaCents: 14000, stock: 3 },
      ],
    },
    {
      name: 'Khorlo Heritage Cashmere & Stoneware Set',
      slug: 'khorlo-heritage-cashmere-stoneware-set',
      sku: 'MA-TEX-005',
      categorySlug: 'textiles-living',
      brandSlug: 'khorlo-looms',
      shortDescription: '4-ply Mongolian brushed cashmere throw paired with a hand-thrown matte espresso vessel.',
      description:
        'Woven on historic shuttle looms in Scotland from Grade-A Inner Mongolian cashmere fibers and finished with hand-twisted tassels. Accompanied by a kiln-fired dark stoneware carafe for an understated living room composition.',
      regularPriceCents: 54000,
      salePriceCents: 48000,
      stock: 18,
      ratingAvg: '4.88',
      ratingCount: 24,
      isFeatured: true,
      isNewArrival: true,
      isBestSeller: true,
      isTrending: false,
      images: [STUDIO_IMAGES.cashmere, STUDIO_IMAGES.lamp, STUDIO_IMAGES.hero],
      variants: [
        { size: '140 × 190 cm', color: 'Oatmeal & Espresso', colorHex: '#D6CBBF', sku: 'MA-TEX-005-OE', priceDeltaCents: 0, stock: 12 },
        { size: '160 × 210 cm', color: 'Oatmeal & Espresso', colorHex: '#D6CBBF', sku: 'MA-TEX-005-LG', priceDeltaCents: 8000, stock: 6 },
      ],
    },
    {
      name: 'Atelier Collector Edition Box Set',
      slug: 'atelier-collector-edition-box-set',
      sku: 'MA-COL-006',
      categorySlug: 'horology',
      brandSlug: 'aurelia-geneve',
      shortDescription: 'Curated travertine-inspired presentation uniting our signature timepiece, extrait, and leather folio.',
      description:
        'A numbered seasonal archive created for collectors of enduring design. Presented in a walnut and suede travel coffret containing the Calibre dress timepiece, a 50ml Ambre Souverain flacon, and a bespoke monogrammed travel leather pouch.',
      regularPriceCents: 265000,
      salePriceCents: 239000,
      stock: 5,
      ratingAvg: '5.00',
      ratingCount: 11,
      isFeatured: true,
      isNewArrival: true,
      isBestSeller: false,
      isTrending: true,
      images: [STUDIO_IMAGES.hero, STUDIO_IMAGES.watch, STUDIO_IMAGES.parfum],
      variants: [
        { size: 'Numbered Set', color: 'Gold & Cognac', colorHex: '#B58B52', sku: 'MA-COL-006-GC', priceDeltaCents: 0, stock: 5 },
      ],
    },
    {
      name: 'Geneve Chronometre Slim 36mm',
      slug: 'geneve-chronometre-slim-36mm',
      sku: 'MA-HOR-007',
      categorySlug: 'horology',
      brandSlug: 'aurelia-geneve',
      shortDescription: 'Classic 36mm proportion with domed sapphire crystal and hand-applied baton indices.',
      description:
        'A refined study in restraint for smaller wrists or formal tailoring. Features a sunray champagne-ivory dial, thermally blued seconds hand, and quick-release vegetable-tanned strap.',
      regularPriceCents: 149000,
      salePriceCents: null,
      stock: 10,
      ratingAvg: '4.91',
      ratingCount: 16,
      isFeatured: false,
      isNewArrival: false,
      isBestSeller: true,
      isTrending: false,
      images: [STUDIO_IMAGES.watch, STUDIO_IMAGES.hero],
      variants: [
        { size: '36mm', color: 'Champagne Gold', colorHex: '#C5A059', sku: 'MA-HOR-007-36', priceDeltaCents: 0, stock: 10 },
      ],
    },
    {
      name: 'Bois de Travertin Eau de Parfum',
      slug: 'bois-de-travertin-eau-de-parfum',
      sku: 'MA-FRA-008',
      categorySlug: 'fine-fragrance',
      brandSlug: 'maison-grasse',
      shortDescription: 'Mineral cedarwood, white iris butter, and warm cardamom spice in a heavy glass flacon.',
      description:
        'Inspired by cool limestone galleries warmed by late afternoon sun. Dry Atlas cedar and orris root bring architectural clarity over a lingering base of vetiver and white musk.',
      regularPriceCents: 26000,
      salePriceCents: 23500,
      stock: 35,
      ratingAvg: '4.85',
      ratingCount: 41,
      isFeatured: false,
      isNewArrival: true,
      isBestSeller: false,
      isTrending: true,
      images: [STUDIO_IMAGES.parfum, STUDIO_IMAGES.cashmere],
      variants: [
        { size: '100ml', color: 'Mineral Amber', colorHex: '#C8A267', sku: 'MA-FRA-008-100', priceDeltaCents: 0, stock: 35 },
      ],
    },
    {
      name: 'Florentine Architect Leather Folio',
      slug: 'florentine-architect-leather-folio',
      sku: 'MA-LEA-009',
      categorySlug: 'leathercraft',
      brandSlug: 'atelier-valenti',
      shortDescription: 'Structured 16-inch saddle-leather portfolio with solid brass YKK Excella zip.',
      description:
        'Hand-burnished edges and saddle-stitched corners frame a supple suede-lined document and laptop sleeve engineered for transatlantic travel.',
      regularPriceCents: 46000,
      salePriceCents: null,
      stock: 21,
      ratingAvg: '4.87',
      ratingCount: 18,
      isFeatured: false,
      isNewArrival: false,
      isBestSeller: true,
      isTrending: false,
      images: [STUDIO_IMAGES.weekender, STUDIO_IMAGES.hero],
      variants: [
        { size: '14-inch', color: 'Cognac', colorHex: '#8C4E27', sku: 'MA-LEA-009-14', priceDeltaCents: -4000, stock: 10 },
        { size: '16-inch', color: 'Cognac', colorHex: '#8C4E27', sku: 'MA-LEA-009-16', priceDeltaCents: 0, stock: 11 },
      ],
    },
    {
      name: 'Atelier Sculpted Travertine Desk Lamp',
      slug: 'atelier-sculpted-travertine-desk-lamp',
      sku: 'MA-LIG-010',
      categorySlug: 'lighting-objects',
      brandSlug: 'lumen-nord',
      shortDescription: 'Compact reading luminaire pairing brushed brass hardware with warm diffused linen.',
      description:
        'Sized for writing desks and bedside consoles, featuring a rotary solid brass dimmer switch and fabric-braided silk power cord.',
      regularPriceCents: 58000,
      salePriceCents: 52000,
      stock: 13,
      ratingAvg: '4.93',
      ratingCount: 15,
      isFeatured: false,
      isNewArrival: true,
      isBestSeller: false,
      isTrending: false,
      images: [STUDIO_IMAGES.lamp, STUDIO_IMAGES.hero],
      variants: [
        { size: 'Desk (42cm)', color: 'Warm Brass', colorHex: '#B58B52', sku: 'MA-LIG-010-42', priceDeltaCents: 0, stock: 13 },
      ],
    },
    {
      name: 'Highland Brushed Cashmere Blanket',
      slug: 'highland-brushed-cashmere-blanket',
      sku: 'MA-TEX-011',
      categorySlug: 'textiles-living',
      brandSlug: 'khorlo-looms',
      shortDescription: 'Extra-long herringbone plaid woven in undyed oatmeal and roasted espresso yarns.',
      description:
        'Washed in soft Scottish spring water to raise an impossibly lofty halo without synthetic softeners. Generously scaled for sofa or king bed draping.',
      regularPriceCents: 49000,
      salePriceCents: null,
      stock: 25,
      ratingAvg: '4.94',
      ratingCount: 32,
      isFeatured: false,
      isNewArrival: false,
      isBestSeller: true,
      isTrending: true,
      images: [STUDIO_IMAGES.cashmere, STUDIO_IMAGES.lamp],
      variants: [
        { size: 'Standard Throw', color: 'Undyed Oatmeal', colorHex: '#D8CFC4', sku: 'MA-TEX-011-OA', priceDeltaCents: 0, stock: 15 },
        { size: 'Bed Blanket', color: 'Roasted Espresso', colorHex: '#46372E', sku: 'MA-TEX-011-ES', priceDeltaCents: 11000, stock: 10 },
      ],
    },
    {
      name: 'Kiln-Fired Espresso Ceramic Vessel',
      slug: 'kiln-fired-espresso-ceramic-vessel',
      sku: 'MA-TEX-012',
      categorySlug: 'textiles-living',
      brandSlug: 'lumen-nord',
      shortDescription: 'Wheel-thrown dark stoneware architectural vessel with satin iron-oxide glaze.',
      description:
        'Each vessel is shaped individually by hand and high-fired at 1280°C for a tactile raw mineral exterior and waterproof glazed interior.',
      regularPriceCents: 18500,
      salePriceCents: 16500,
      stock: 30,
      ratingAvg: '4.86',
      ratingCount: 22,
      isFeatured: false,
      isNewArrival: true,
      isBestSeller: false,
      isTrending: false,
      images: [STUDIO_IMAGES.cashmere, STUDIO_IMAGES.lamp],
      variants: [
        { size: 'Medium (24cm)', color: 'Iron Espresso', colorHex: '#332620', sku: 'MA-TEX-012-M', priceDeltaCents: 0, stock: 18 },
        { size: 'Tall (34cm)', color: 'Iron Espresso', colorHex: '#332620', sku: 'MA-TEX-012-T', priceDeltaCents: 4500, stock: 12 },
      ],
    },
  ];

  const createdProducts: { id: number; name: string; slug: string; price: number; image: string }[] = [];

  for (const p of productSeeds) {
    const [inserted] = await db
      .insert(products)
      .values({
        categoryId: catMap.get(p.categorySlug) ?? null,
        brandId: brandMap.get(p.brandSlug) ?? null,
        name: p.name,
        slug: p.slug,
        sku: p.sku,
        shortDescription: p.shortDescription,
        description: p.description,
        regularPriceCents: p.regularPriceCents,
        salePriceCents: p.salePriceCents,
        stock: p.stock,
        ratingAvg: p.ratingAvg,
        ratingCount: p.ratingCount,
        isFeatured: p.isFeatured,
        isNewArrival: p.isNewArrival,
        isBestSeller: p.isBestSeller,
        isTrending: p.isTrending,
      })
      .onConflictDoNothing()
      .returning();

    if (!inserted) continue;

    createdProducts.push({
      id: inserted.id,
      name: inserted.name,
      slug: inserted.slug,
      price: inserted.salePriceCents ?? inserted.regularPriceCents,
      image: p.images[0],
    });

    await db.insert(productImages).values(
      p.images.map((url, idx) => ({
        productId: inserted.id,
        url,
        altText: `${p.name} — view ${idx + 1}`,
        isPrimary: idx === 0,
        sortOrder: idx,
      }))
    );

    await db.insert(productVariants).values(
      p.variants.map((v) => ({
        productId: inserted.id,
        size: v.size,
        color: v.color,
        colorHex: v.colorHex,
        sku: v.sku,
        priceDeltaCents: v.priceDeltaCents,
        stock: v.stock,
      }))
    );
  }

  // 4. Customer Reviews
  if (createdProducts.length >= 4) {
    await db.insert(reviews).values([
      {
        productId: createdProducts[0].id,
        authorName: 'Henrik Lindqvist',
        rating: 5,
        title: 'Remarkable finishing on the brushed case',
        comment:
          'Worn daily for two months now. The ivory dial catches morning light subtly and the 8.4mm case slips cleanly under tailored cuffs without any bulk.',
      },
      {
        productId: createdProducts[0].id,
        authorName: 'Camille Laurent',
        rating: 5,
        title: 'Timeless Geneva proportion',
        comment:
          'Ordered the 38mm with espresso leather strap. Packaging, calibration certificate, and strap suppleness rival houses twice this price.',
      },
      {
        productId: createdProducts[1].id,
        authorName: 'Rohan Deshmukh',
        rating: 5,
        title: 'Dry, warm amber with twelve-hour longevity',
        comment:
          'Never overly sweet. The bergamot opening gives way to dry sandalwood and ambergris that lingers softly on wool coats well into the next day.',
      },
      {
        productId: createdProducts[2].id,
        authorName: 'Claire Thornton',
        rating: 5,
        title: 'Built for decades of international flights',
        comment:
          'The Tuscan leather arrived supple right out of the linen dust bag and already shows a gorgeous warm patina after three trips to Milan and Zurich.',
      },
      {
        productId: createdProducts[3].id,
        authorName: 'Soren Vestergaard',
        rating: 5,
        title: 'Warm architectural presence',
        comment:
          'The illuminated alabaster shaft softens the entire living room at dusk. Solid weight and effortless rotary dimming.',
      },
    ]);
  }

  // 5. Coupons
  await db
    .insert(coupons)
    .values([
      {
        code: 'AURELIA15',
        type: 'percent',
        value: 15,
        minOrderCents: 25000,
        maxUses: 1000,
        isActive: true,
      },
      {
        code: 'WELCOME50',
        type: 'fixed',
        value: 5000,
        minOrderCents: 20000,
        maxUses: 500,
        isActive: true,
      },
      {
        code: 'COLLECTOR20',
        type: 'percent',
        value: 20,
        minOrderCents: 100000,
        maxUses: 200,
        isActive: true,
      },
    ])
    .onConflictDoNothing();

  // 6. Banners
  await db.insert(banners).values([
    {
      title: 'Objects of Quiet Permanence',
      subtitle:
        'Autumn/Winter Atelier Edit — Swiss mechanical horology, Grasse extraits, and Tuscan saddle leather crafted in numbered runs.',
      ctaLabel: 'Explore the Edit',
      ctaHref: '/shop',
      imageUrl: STUDIO_IMAGES.hero,
      placement: 'hero',
      sortOrder: 1,
    },
    {
      title: 'The Solis Alabaster Luminaire',
      subtitle:
        'Turned Spanish alabaster and patinated antique brass, engineered to cast a serene gallery warmth.',
      ctaLabel: 'Discover Lighting',
      ctaHref: '/shop?category=lighting-objects',
      imageUrl: STUDIO_IMAGES.lamp,
      placement: 'hero',
      sortOrder: 2,
    },
    {
      title: 'Tuscan Leathercraft, Built for Patina',
      subtitle:
        'Slow vegetable-tanned weekender holdalls stitched by hand in Florence for effortless transatlantic travel.',
      ctaLabel: 'Shop Leathercraft',
      ctaHref: '/shop?category=leathercraft',
      imageUrl: STUDIO_IMAGES.weekender,
      placement: 'promo',
      sortOrder: 3,
    },
  ]);

  // 7. Editorial Journal (Blogs)
  await db
    .insert(blogs)
    .values([
      {
        title: 'Inside Our Geneva Atelier: Hand-Brushing the Calibre IV',
        slug: 'inside-our-geneva-atelier-calibre-iv',
        excerpt:
          'How twelve hours of manual satin graining and thermal regulation shape the warm lustre of our flagship mechanical dress timepiece.',
        content:
          'True luxury horology announces itself not through ostentatious complexity, but through how light travels across a chamfered lug at dusk.\n\nIn our Geneva workshop, every Calibre IV case begins as a cold-forged blank milled to five-micron tolerances. Master finishers then spend over twelve hours applying directional satin brushing by hand before polishing the recessed bevels.\n\nBeneath the domed sapphire sits a subtly curved warm ivory dial paired with diamond-cut indices. Each movement is regulated across five positions for 120 hours prior to casing, ensuring generational reliability.',
        coverImageUrl: STUDIO_IMAGES.watch,
        authorName: 'Julian Moreau',
        category: 'Horology',
        readTimeMinutes: 5,
      },
      {
        title: 'The Architecture of Amber: Twelve Weeks of Cold Maceration in Grasse',
        slug: 'architecture-of-amber-grasse-maceration',
        excerpt:
          'Why patience, natural resinous absolutes, and unhurried cold filtration define the quiet sillage of Ambre Souverain.',
        content:
          'Modern commercial fragrances are routinely bottled within days of compounding. At Maison Grasse, our extraits rest undisturbed in darkened stainless vats for twelve full weeks.\n\nDuring this quiet interval, raw Calabrian bergamot, smoked labdanum resin, and sustainably harvested Mysore sandalwood marry at the molecular level, rounding sharp edges into a unified warm aura.\n\nEvery flacon is hand-filled, sealed with a weighted brushed-brass cap, and stamped with its batch harvest year.',
        coverImageUrl: STUDIO_IMAGES.parfum,
        authorName: 'Elodie Marchand',
        category: 'Fragrance',
        readTimeMinutes: 4,
      },
      {
        title: 'Vegetable-Tanned Vachetta: A Field Guide to Patina & Leather Care',
        slug: 'vegetable-tanned-vachetta-patina-guide',
        excerpt:
          'From chestnut bark pits in Tuscany to your fiftieth boarding pass — how to condition and preserve full-grain travel leather.',
        content:
          'Unlike chrome-tanned skins coated in synthetic pigments, full-grain vegetable-tanned leather breathes, absorbs sunlight, and records the geography of its owner.\n\nTanned over forty days in oak and chestnut bark infusions outside Florence, every Atelier Valenti weekender begins in a warm cognac tone that deepens into burnished amber over the years.\n\nTwice a year, wipe the hide with a dry cotton cloth and massage a pea-sized drop of neutral beeswax balm into stress points along the bridle handles.',
        coverImageUrl: STUDIO_IMAGES.weekender,
        authorName: 'Matteo Valenti',
        category: 'Craftsmanship',
        readTimeMinutes: 6,
      },
    ])
    .onConflictDoNothing();

  // 8. Seed Realistic Historical Orders (so Admin Revenue Chart & Analytics reflect genuine DB aggregates!)
  if (createdProducts.length >= 5) {
    const now = new Date();
    const historicalOrders = [
      {
        orderNumber: 'MA-2026-1001',
        status: 'delivered',
        paymentMethod: 'razorpay',
        paymentStatus: 'paid',
        daysAgo: 150,
        customer: { name: 'Aarav Mehta', email: 'aarav.mehta@example.com', city: 'Mumbai', state: 'MH', country: 'India' },
        itemIdx: 0,
        qty: 1,
      },
      {
        orderNumber: 'MA-2026-1002',
        status: 'delivered',
        paymentMethod: 'razorpay',
        paymentStatus: 'paid',
        daysAgo: 120,
        customer: { name: 'Elena Rostova', email: 'elena.rostova@example.com', city: 'Zurich', state: 'ZH', country: 'Switzerland' },
        itemIdx: 2,
        qty: 1,
      },
      {
        orderNumber: 'MA-2026-1003',
        status: 'delivered',
        paymentMethod: 'online',
        paymentStatus: 'paid',
        daysAgo: 92,
        customer: { name: 'Marcus Sterling', email: 'marcus.sterling@example.com', city: 'London', state: 'LDN', country: 'United Kingdom' },
        itemIdx: 5,
        qty: 1,
      },
      {
        orderNumber: 'MA-2026-1004',
        status: 'delivered',
        paymentMethod: 'razorpay',
        paymentStatus: 'paid',
        daysAgo: 62,
        customer: { name: 'Sophia Chen', email: 'sophia.chen@example.com', city: 'Singapore', state: 'SG', country: 'Singapore' },
        itemIdx: 1,
        qty: 2,
      },
      {
        orderNumber: 'MA-2026-1005',
        status: 'shipped',
        paymentMethod: 'razorpay',
        paymentStatus: 'paid',
        daysAgo: 28,
        customer: { name: 'Liam Vance', email: 'liam.vance@example.com', city: 'New York', state: 'NY', country: 'United States' },
        itemIdx: 3,
        qty: 1,
      },
      {
        orderNumber: 'MA-2026-1006',
        status: 'confirmed',
        paymentMethod: 'cod',
        paymentStatus: 'pending',
        daysAgo: 6,
        customer: { name: 'Priya Nair', email: 'priya.nair@example.com', city: 'Bengaluru', state: 'KA', country: 'India' },
        itemIdx: 4,
        qty: 1,
      },
      {
        orderNumber: 'MA-2026-1007',
        status: 'pending',
        paymentMethod: 'razorpay',
        paymentStatus: 'paid',
        daysAgo: 2,
        customer: { name: 'Lucas Meyer', email: 'lucas.meyer@example.com', city: 'Paris', state: 'IDF', country: 'France' },
        itemIdx: 0,
        qty: 1,
      },
    ];

    for (const ho of historicalOrders) {
      const prod = createdProducts[ho.itemIdx];
      const subtotal = prod.price * ho.qty;
      const tax = Math.round(subtotal * 0.08);
      const total = subtotal + tax;
      const createdDate = new Date(now.getTime() - ho.daysAgo * 86400000);

      const [ord] = await db
        .insert(orders)
        .values({
          orderNumber: ho.orderNumber,
          guestEmail: ho.customer.email,
          status: ho.status,
          paymentMethod: ho.paymentMethod,
          paymentStatus: ho.paymentStatus,
          subtotalCents: subtotal,
          discountCents: 0,
          shippingCents: 0,
          taxCents: tax,
          totalCents: total,
          shippingName: ho.customer.name,
          shippingEmail: ho.customer.email,
          shippingPhone: '+1 555 019 2834',
          shippingAddress: '42 Gallery Row, Suite 8B',
          shippingCity: ho.customer.city,
          shippingState: ho.customer.state,
          shippingPostalCode: '10013',
          shippingCountry: ho.customer.country,
          trackingNumber: ho.status === 'shipped' || ho.status === 'delivered' ? `DHL-${ho.orderNumber.slice(-4)}892` : '',
          createdAt: createdDate,
          updatedAt: createdDate,
        })
        .onConflictDoNothing()
        .returning();

      if (!ord) continue;

      await db.insert(orderItems).values({
        orderId: ord.id,
        productId: prod.id,
        productName: prod.name,
        variantLabel: 'Signature Edition',
        unitPriceCents: prod.price,
        quantity: ho.qty,
        lineTotalCents: subtotal,
        imageUrl: prod.image,
      });

      await db.insert(payments).values({
        orderId: ord.id,
        provider: ho.paymentMethod,
        providerOrderId: `order_${ho.orderNumber}`,
        providerPaymentId: ho.paymentStatus === 'paid' ? `pay_${ho.orderNumber}` : '',
        amountCents: total,
        currency: 'USD',
        status: ho.paymentStatus === 'paid' ? 'captured' : 'pending',
        verifiedAt: ho.paymentStatus === 'paid' ? createdDate : null,
        createdAt: createdDate,
      });
    }
  }

  // 9. Storefront Settings (Website, SEO, Shipping, Tax)
  const defaultSettings = [
    { key: 'store_name', value: 'Maison Aurelia', group: 'general' },
    { key: 'store_tagline', value: 'Objects of Quiet Permanence', group: 'general' },
    { key: 'announcement_text', value: 'Complimentary insured express shipping worldwide on orders over $350 · Use code AURELIA15', group: 'general' },
    { key: 'support_email', value: 'concierge@maisonaurelia.com', group: 'general' },
    { key: 'support_phone', value: '+41 22 518 0940', group: 'general' },
    { key: 'seo_title', value: 'Maison Aurelia – Luxury Horology, Fragrance & Architectural Objects', group: 'seo' },
    { key: 'seo_description', value: 'Discover Swiss-crafted timepieces, Grasse extraits, Tuscan leathercraft, and sculpted homeware with worldwide express delivery.', group: 'seo' },
    { key: 'shipping_flat_cents', value: '2500', group: 'shipping' },
    { key: 'shipping_free_threshold_cents', value: '35000', group: 'shipping' },
    { key: 'tax_rate_percent', value: '8', group: 'tax' },
  ];

  for (const s of defaultSettings) {
    const existing = await db.select().from(settings).where(eq(settings.key, s.key)).limit(1);
    if (existing.length === 0) {
      await db.insert(settings).values(s).onConflictDoNothing();
    }
  }
}
