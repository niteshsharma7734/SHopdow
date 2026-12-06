import React, { useEffect, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Star } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { apiRequest } from '../lib/api';
import { useStore } from '../context/StoreContext';
import { formatShortDate } from '../lib/format';
import type {
  BannerItem,
  BlogPostItem,
  BrandItem,
  CategoryItem,
  ProductItem,
  ProductReviewItem,
  StoreSettingsMap,
} from '../types/store';
import { SafeImage } from '../components/SafeImage';
import { ProductCard } from '../components/ProductCard';

interface HomePayload {
  categories: CategoryItem[];
  brands: BrandItem[];
  banners: BannerItem[];
  featuredProducts: ProductItem[];
  newArrivals: ProductItem[];
  bestSellers: ProductItem[];
  trendingProducts: ProductItem[];
  blogs: BlogPostItem[];
  testimonials: ProductReviewItem[];
  settings: StoreSettingsMap;
}

export function HomePage() {
  const { navigate, setSettings, notify } = useStore();
  const [data, setData] = useState<HomePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [heroIndex, setHeroIndex] = useState(0);
  const [activeCollection, setActiveCollection] = useState<'featured' | 'new' | 'best' | 'trending'>('featured');
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [submittingNewsletter, setSubmittingNewsletter] = useState(false);

  useEffect(() => {
    let mounted = true;
    apiRequest<HomePayload>('/api/storefront/home')
      .then((res) => {
        if (!mounted) return;
        setData(res);
        setSettings(res.settings || {});
      })
      .catch(() => {
        if (mounted) notify('Unable to load storefront catalog.', 'error');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [notify, setSettings]);

  const heroBanners = (data?.banners || []).filter((b) => b.placement === 'hero');
  const promoBanner = (data?.banners || []).find((b) => b.placement === 'promo');

  useEffect(() => {
    if (heroBanners.length <= 1) return;
    const timer = setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % heroBanners.length);
    }, 7000);
    return () => clearInterval(timer);
  }, [heroBanners.length]);

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    try {
      setSubmittingNewsletter(true);
      const res = await apiRequest<{ message: string }>('/api/storefront/newsletter', {
        method: 'POST',
        body: JSON.stringify({ email: newsletterEmail.trim() }),
      });
      notify(res.message);
      setNewsletterEmail('');
    } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Subscription failed.', 'error');
    } finally {
      setSubmittingNewsletter(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6 py-12 space-y-12 animate-pulse">
        <div className="h-[520px] bg-[#F5F1EA]" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
          {[1, 2, 3].map((n) => (
            <div key={n} className="space-y-3">
              <div className="aspect-[4/3] bg-[#F5F1EA]" />
              <div className="h-4 w-2/3 bg-[#F5F1EA]" />
              <div className="h-4 w-1/3 bg-[#F5F1EA]" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  const currentHero = heroBanners[heroIndex] || heroBanners[0];
  const topCategories = (data?.categories || []).filter((c) => !c.parentId).slice(0, 5);

  const displayedProducts =
    activeCollection === 'featured'
      ? data?.featuredProducts || []
      : activeCollection === 'new'
      ? data?.newArrivals || []
      : activeCollection === 'best'
      ? data?.bestSellers || []
      : data?.trendingProducts || [];

  return (
    <div>
      {/* 1. Hero Campaign Slider */}
      {currentHero && (
        <section className="relative bg-[#171717] overflow-hidden">
          <div className="relative h-[540px] sm:h-[620px] w-full">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentHero.id}
                initial={{ opacity: 0.4, scale: 1.03 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0.4 }}
                transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
                className="absolute inset-0"
              >
                <SafeImage
                  src={currentHero.imageUrl}
                  alt={currentHero.title}
                  priority
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#171717]/80 via-[#171717]/40 to-transparent" />
              </motion.div>
            </AnimatePresence>

            <div className="relative z-10 mx-auto flex h-full max-w-[1320px] flex-col justify-end sm:justify-center px-4 sm:px-6 pb-14 sm:pb-0">
              <div className="max-w-xl">
                <p className="text-xs tracking-[0.2em] text-[#F5F1EA]/80 uppercase">
                  Geneva · Florence · Grasse
                </p>
                <h1 className="mt-3 font-serif text-4xl sm:text-5xl lg:text-6xl font-medium leading-[1.08] text-white">
                  {currentHero.title}
                </h1>
                <p className="mt-5 text-sm sm:text-base leading-relaxed text-[#F5F1EA]/85 max-w-lg">
                  {currentHero.subtitle}
                </p>
                <div className="mt-8 flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={() => navigate(currentHero.ctaHref || '/shop')}
                    className="inline-flex items-center gap-2.5 bg-white px-7 py-3.5 text-xs font-semibold tracking-wider text-[#171717] uppercase hover:bg-[#B58B52] hover:text-white transition-colors cursor-pointer"
                  >
                    {currentHero.ctaLabel || 'Explore Collection'}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/about')}
                    className="px-5 py-3.5 text-xs font-medium tracking-wider text-[#F5F1EA] uppercase underline underline-offset-4 hover:text-[#B58B52] transition-colors cursor-pointer"
                  >
                    Our Craftsmanship
                  </button>
                </div>
              </div>
            </div>

            {/* Slider Controls */}
            {heroBanners.length > 1 && (
              <div className="absolute bottom-6 right-6 z-20 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setHeroIndex((prev) => (prev - 1 + heroBanners.length) % heroBanners.length)
                  }
                  aria-label="Previous slide"
                  className="flex h-10 w-10 items-center justify-center bg-white/15 text-white backdrop-blur-sm hover:bg-white hover:text-[#171717] transition-colors cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setHeroIndex((prev) => (prev + 1) % heroBanners.length)}
                  aria-label="Next slide"
                  className="flex h-10 w-10 items-center justify-center bg-white/15 text-white backdrop-blur-sm hover:bg-white hover:text-[#171717] transition-colors cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      {/* 2. Shop by Category */}
      <section className="mx-auto max-w-[1320px] px-4 sm:px-6 pt-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs tracking-[0.18em] text-[#B58B52] uppercase">Departments</p>
            <h2 className="mt-1.5 font-serif text-3xl sm:text-4xl text-[#171717]">
              Curated Disciplines
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="text-xs font-medium tracking-wide text-[#171717] underline underline-offset-4 hover:text-[#B58B52] transition-colors cursor-pointer"
          >
            View All Departments
          </button>
        </div>

        <div className="mt-8 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-5">
          {topCategories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => navigate(`/shop?category=${encodeURIComponent(cat.slug)}`)}
              className="group text-left cursor-pointer"
            >
              <div className="aspect-[4/3] overflow-hidden bg-[#F5F1EA]">
                <SafeImage
                  src={cat.imageUrl}
                  alt={cat.name}
                  className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                />
              </div>
              <h3 className="mt-3 font-serif text-base font-medium text-[#171717] group-hover:text-[#B58B52] transition-colors">
                {cat.name}
              </h3>
              <p className="mt-0.5 text-xs text-[#252525]/60 line-clamp-1">{cat.description}</p>
            </button>
          ))}
        </div>
      </section>

      {/* 3. Curated Collection Showcase (Interactive Segmented Tabs) */}
      <section className="mx-auto max-w-[1320px] px-4 sm:px-6 pt-24">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#171717]/10">
          <div>
            <p className="text-xs tracking-[0.18em] text-[#B58B52] uppercase">The Archive</p>
            <h2 className="mt-1.5 font-serif text-3xl sm:text-4xl text-[#171717]">
              Signature Selections
            </h2>
          </div>

          <div className="inline-flex flex-wrap items-center gap-1 bg-[#F5F1EA] p-1">
            {(
              [
                { key: 'featured', label: 'Featured' },
                { key: 'new', label: 'New Arrivals' },
                { key: 'best', label: 'Best Sellers' },
                { key: 'trending', label: 'Trending' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveCollection(tab.key)}
                className={`px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeCollection === tab.key
                    ? 'bg-[#171717] text-white'
                    : 'text-[#252525]/70 hover:text-[#171717]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-7 gap-y-11">
          {displayedProducts.slice(0, 6).map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>

        <div className="mt-12 text-center">
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="inline-flex items-center gap-2 border border-[#171717] px-8 py-3.5 text-xs font-semibold tracking-wider text-[#171717] uppercase hover:bg-[#171717] hover:text-white transition-colors cursor-pointer"
          >
            Browse Complete Catalog
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </section>

      {/* 4. Editorial Promotional Split Banner */}
      {promoBanner && (
        <section className="mx-auto max-w-[1320px] px-4 sm:px-6 pt-24">
          <div className="grid grid-cols-1 lg:grid-cols-2 items-stretch bg-[#F5F1EA]">
            <div className="aspect-[4/3] lg:aspect-auto lg:h-full overflow-hidden">
              <SafeImage
                src={promoBanner.imageUrl}
                alt={promoBanner.title}
                className="h-full w-full object-cover"
              />
            </div>
            <div className="flex flex-col justify-center p-8 sm:p-14 lg:p-16">
              <p className="text-xs tracking-[0.18em] text-[#B58B52] uppercase">
                Seasonal Highlight · Special Offer
              </p>
              <h2 className="mt-3 font-serif text-3xl sm:text-4xl text-[#171717]">
                {promoBanner.title}
              </h2>
              <p className="mt-4 text-sm sm:text-base leading-relaxed text-[#252525]/75">
                {promoBanner.subtitle} Enjoy 15% privilege savings on orders above $250 with code{' '}
                <span className="font-mono font-medium text-[#171717]">AURELIA15</span> at checkout.
              </p>
              <div className="mt-8">
                <button
                  type="button"
                  onClick={() => navigate(promoBanner.ctaHref || '/shop')}
                  className="inline-flex items-center gap-2 bg-[#171717] px-7 py-3.5 text-xs font-semibold tracking-wider text-white uppercase hover:bg-[#B58B52] transition-colors cursor-pointer"
                >
                  {promoBanner.ctaLabel || 'Discover Now'}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 5. Partner Maisons & Verified Client Impressions */}
      <section className="mx-auto max-w-[1320px] px-4 sm:px-6 pt-24">
        <div className="border-y border-[#171717]/10 py-10">
          <p className="text-center text-xs tracking-[0.2em] text-[#252525]/55 uppercase">
            Partner Ateliers & Independent Houses
          </p>
          <div className="mt-7 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-6 text-center">
            {(data?.brands || []).map((brand) => (
              <button
                key={brand.id}
                type="button"
                onClick={() => navigate(`/shop?brand=${encodeURIComponent(brand.slug)}`)}
                className="group py-2 cursor-pointer"
              >
                <p className="font-serif text-lg text-[#171717] group-hover:text-[#B58B52] transition-colors">
                  {brand.name}
                </p>
                <p className="text-xs text-[#252525]/50 mt-0.5">{brand.country}</p>
              </button>
            ))}
          </div>
        </div>

        {(data?.testimonials || []).length > 0 && (
          <div className="mt-16">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-xs tracking-[0.18em] text-[#B58B52] uppercase">Client Ledger</p>
                <h2 className="mt-1.5 font-serif text-3xl text-[#171717]">Verified Impressions</h2>
              </div>
              <p className="text-xs text-[#252525]/60 hidden sm:block">
                4.93 average rating across verified international dispatches
              </p>
            </div>
            <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {(data?.testimonials || []).map((rev) => (
                <div
                  key={rev.id}
                  className="border border-[#171717]/10 bg-white p-6 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center gap-0.5 text-[#B58B52]">
                      {Array.from({ length: rev.rating }).map((_, idx) => (
                        <Star key={idx} className="h-3.5 w-3.5 fill-current" />
                      ))}
                    </div>
                    <p className="mt-3 text-sm font-semibold text-[#171717]">{rev.title}</p>
                    <p className="mt-2 text-xs leading-relaxed text-[#252525]/75">
                      “{rev.comment}”
                    </p>
                  </div>
                  <p className="mt-5 pt-4 border-t border-[#171717]/8 text-xs text-[#252525]/60">
                    {rev.authorName} · Verified Owner
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 6. Editorial Journal */}
      {(data?.blogs || []).length > 0 && (
        <section className="mx-auto max-w-[1320px] px-4 sm:px-6 pt-24">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-xs tracking-[0.18em] text-[#B58B52] uppercase">Journal</p>
              <h2 className="mt-1.5 font-serif text-3xl text-[#171717]">Notes from the Atelier</h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('/blog')}
              className="text-xs font-medium tracking-wide text-[#171717] underline underline-offset-4 hover:text-[#B58B52] cursor-pointer"
            >
              Read All Essays
            </button>
          </div>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-8">
            {(data?.blogs || []).map((post) => (
              <article
                key={post.id}
                onClick={() => navigate(`/blog/${post.slug}`)}
                className="group cursor-pointer flex flex-col"
              >
                <div className="aspect-[4/3] overflow-hidden bg-[#F5F1EA]">
                  <SafeImage
                    src={post.coverImageUrl}
                    alt={post.title}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <p className="mt-4 text-xs text-[#252525]/55">
                  {post.category} · {formatShortDate(post.publishedAt)} · {post.readTimeMinutes} min read
                </p>
                <h3 className="mt-1.5 font-serif text-xl text-[#171717] group-hover:text-[#B58B52] transition-colors">
                  {post.title}
                </h3>
                <p className="mt-2 text-sm text-[#252525]/70 line-clamp-2">{post.excerpt}</p>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* 7. Private Ledger Newsletter */}
      <section className="mx-auto max-w-[1320px] px-4 sm:px-6 pt-24">
        <div className="bg-[#F5F1EA] px-6 py-14 sm:p-16 text-center">
          <p className="text-xs tracking-[0.2em] text-[#B58B52] uppercase">Private Ledger</p>
          <h2 className="mt-2 font-serif text-3xl sm:text-4xl text-[#171717]">
            First Access to Numbered Editions
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-sm text-[#252525]/70">
            Receive quiet dispatches on seasonal releases, private archive allocations, and
            horological craft notes from Geneva.
          </p>
          <form
            onSubmit={handleNewsletterSubmit}
            className="mx-auto mt-8 flex max-w-md flex-col sm:flex-row gap-3"
          >
            <input
              type="email"
              required
              value={newsletterEmail}
              onChange={(e) => setNewsletterEmail(e.target.value)}
              placeholder="Enter your email address"
              className="flex-1 border border-[#171717]/20 bg-white px-4 py-3 text-sm text-[#171717] focus:border-[#B58B52] focus:outline-none"
            />
            <button
              type="submit"
              disabled={submittingNewsletter}
              className="bg-[#171717] px-7 py-3 text-xs font-semibold tracking-wider text-white uppercase hover:bg-[#B58B52] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {submittingNewsletter ? 'Subscribing...' : 'Subscribe'}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
