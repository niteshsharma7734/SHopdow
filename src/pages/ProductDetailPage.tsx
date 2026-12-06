import React, { useEffect, useState } from 'react';
import { Check, Heart, Minus, Plus, ShieldCheck, Star, Truck } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useStore } from '../context/StoreContext';
import { formatMoney, formatShortDate, getDiscountPercentage } from '../lib/format';
import type { ProductItem, ProductReviewItem } from '../types/store';
import { SafeImage } from '../components/SafeImage';
import { ProductCard } from '../components/ProductCard';

export function ProductDetailPage({ slug }: { slug: string }) {
  const {
    navigate,
    addToCart,
    wishlistIds,
    toggleWishlist,
    recentlyViewed,
    recordRecentlyViewed,
    user,
    signInWithGoogle,
    notify,
  } = useStore();

  const [product, setProduct] = useState<ProductItem | null>(null);
  const [related, setRelated] = useState<ProductItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState<number | null>(null);
  const [quantity, setQuantity] = useState(1);

  // Interactive cursor-tracking zoom
  const [zoomActive, setZoomActive] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 50 });

  // Review form
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setActiveImageIdx(0);
    setQuantity(1);
    apiRequest<{ product: ProductItem; relatedProducts: ProductItem[] }>(
      `/api/storefront/products/${encodeURIComponent(slug)}`
    )
      .then((res) => {
        if (!mounted) return;
        setProduct(res.product);
        setRelated(res.relatedProducts || []);
        setSelectedVariantId(res.product.variants?.[0]?.id ?? null);
        recordRecentlyViewed(res.product);
        document.title = `${res.product.name} – Maison Aurelia`;
      })
      .catch(() => {
        if (mounted) setProduct(null);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [slug, recordRecentlyViewed]);

  // Inject Schema.org Product JSON-LD
  useEffect(() => {
    if (!product) return;
    const scriptId = 'product-jsonld';
    let el = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!el) {
      el = document.createElement('script');
      el.id = scriptId;
      el.type = 'application/ld+json';
      document.head.appendChild(el);
    }
    const price = ((product.salePriceCents ?? product.regularPriceCents) / 100).toFixed(2);
    el.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      sku: product.sku,
      description: product.shortDescription,
      brand: { '@type': 'Brand', name: product.brandName || 'Maison Aurelia' },
      offers: {
        '@type': 'Offer',
        priceCurrency: 'USD',
        price,
        availability: product.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      },
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: product.ratingAvg,
        reviewCount: Math.max(1, product.ratingCount),
      },
    });
    return () => {
      document.getElementById(scriptId)?.remove();
    };
  }, [product]);

  if (loading) {
    return (
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6 py-12 animate-pulse">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
          <div className="aspect-[4/3] bg-[#F5F1EA]" />
          <div className="space-y-4">
            <div className="h-4 w-1/3 bg-[#F5F1EA]" />
            <div className="h-10 w-3/4 bg-[#F5F1EA]" />
            <div className="h-6 w-1/4 bg-[#F5F1EA]" />
            <div className="h-24 w-full bg-[#F5F1EA]" />
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6 py-24 text-center">
        <h1 className="font-serif text-3xl text-[#171717]">Piece Not Found</h1>
        <p className="mt-2 text-sm text-[#252525]/65">
          This piece may have moved from our seasonal archive.
        </p>
        <button
          type="button"
          onClick={() => navigate('/shop')}
          className="mt-6 bg-[#171717] px-6 py-3 text-xs font-medium text-white cursor-pointer"
        >
          Return to Shop
        </button>
      </div>
    );
  }

  const selectedVariant = product.variants.find((v) => v.id === selectedVariantId) || product.variants[0];
  const baseRegular = product.regularPriceCents + (selectedVariant?.priceDeltaCents || 0);
  const activePrice =
    (product.salePriceCents ?? product.regularPriceCents) + (selectedVariant?.priceDeltaCents || 0);
  const discountPct = getDiscountPercentage(baseRegular, product.salePriceCents ? activePrice : null);
  const availableStock = selectedVariant ? selectedVariant.stock : product.stock;
  const isWishlisted = wishlistIds.includes(product.id);
  const gallery = product.images.length > 0 ? product.images : [];
  const activeImage = gallery[activeImageIdx]?.url || '';

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setZoomOrigin({ x, y });
  };

  const handleBuyNow = async () => {
    await addToCart(product.id, selectedVariant?.id ?? null, quantity, false);
    navigate('/checkout');
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      await signInWithGoogle();
      return;
    }
    try {
      setSubmittingReview(true);
      const res = await apiRequest<{ review: ProductReviewItem }>(
        `/api/storefront/products/${product.id}/reviews`,
        {
          method: 'POST',
          body: JSON.stringify({
            rating: reviewRating,
            title: reviewTitle,
            comment: reviewComment,
          }),
        }
      );
      setProduct((prev) =>
        prev ? { ...prev, reviews: [res.review, ...(prev.reviews || [])], ratingCount: prev.ratingCount + 1 } : prev
      );
      setReviewTitle('');
      setReviewComment('');
      notify('Thank you — your review has been published.');
    } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Unable to post review.', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  const otherRecentlyViewed = recentlyViewed.filter((p) => p.id !== product.id).slice(0, 4);

  return (
    <div className="mx-auto max-w-[1320px] px-4 sm:px-6 py-10">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-8 flex items-center gap-2 text-xs text-[#252525]/60">
        <button type="button" onClick={() => navigate('/')} className="hover:text-[#171717] cursor-pointer">
          Home
        </button>
        <span>/</span>
        <button type="button" onClick={() => navigate('/shop')} className="hover:text-[#171717] cursor-pointer">
          Shop
        </button>
        {product.categoryName && (
          <>
            <span>/</span>
            <button
              type="button"
              onClick={() => navigate(`/shop?category=${encodeURIComponent(product.categorySlug || '')}`)}
              className="hover:text-[#171717] cursor-pointer"
            >
              {product.categoryName}
            </button>
          </>
        )}
        <span>/</span>
        <span className="text-[#171717] truncate">{product.name}</span>
      </nav>

      {/* Contiguous PDP Split: Sticky Gallery Left, Contiguous Purchase Module Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        {/* Left Gallery with Cursor Zoom */}
        <div className="lg:col-span-7 lg:sticky lg:top-28 space-y-4">
          <div
            onMouseEnter={() => setZoomActive(true)}
            onMouseLeave={() => setZoomActive(false)}
            onMouseMove={handleMouseMove}
            className="relative aspect-[4/3] w-full overflow-hidden bg-[#F5F1EA] cursor-zoom-in"
          >
            <div
              className="h-full w-full transition-transform duration-200 ease-out"
              style={{
                transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
                transform: zoomActive ? 'scale(1.65)' : 'scale(1)',
              }}
            >
              <SafeImage
                src={activeImage}
                alt={product.name}
                priority
                className="h-full w-full object-cover"
              />
            </div>
            <span className="pointer-events-none absolute bottom-3 right-3 bg-white/85 px-2.5 py-1 text-[11px] text-[#171717]/75">
              Hover to inspect detail
            </span>
          </div>

          {gallery.length > 1 && (
            <div className="grid grid-cols-4 sm:grid-cols-5 gap-3">
              {gallery.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setActiveImageIdx(idx)}
                  className={`aspect-[4/3] overflow-hidden bg-[#F5F1EA] border transition-colors cursor-pointer ${
                    idx === activeImageIdx
                      ? 'border-[#171717]'
                      : 'border-transparent opacity-70 hover:opacity-100'
                  }`}
                >
                  <SafeImage src={img.url} alt={img.altText || product.name} className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right Contiguous Purchase Module */}
        <div className="lg:col-span-5 lg:sticky lg:top-28">
          <p className="text-xs tracking-[0.16em] text-[#B58B52] uppercase">
            {product.brandName} · {product.categoryName}
          </p>
          <h1 className="mt-2 font-serif text-3xl sm:text-4xl text-[#171717] leading-tight">
            {product.name}
          </h1>

          <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-[#252525]/65">
            <span className="inline-flex items-center gap-1 text-[#171717] font-medium">
              <Star className="h-3.5 w-3.5 fill-[#B58B52] text-[#B58B52]" />
              {Number(product.ratingAvg).toFixed(2)}
            </span>
            <span>·</span>
            <span>{product.ratingCount} client reviews</span>
            <span>·</span>
            <span className="font-mono">SKU {selectedVariant?.sku || product.sku}</span>
          </div>

          {/* Pricing */}
          <div className="mt-6 flex items-baseline gap-3 tabular-nums">
            <span className="text-2xl font-semibold text-[#171717]">{formatMoney(activePrice)}</span>
            {discountPct > 0 && (
              <>
                <span className="text-base text-[#252525]/45 line-through">
                  {formatMoney(baseRegular)}
                </span>
                <span className="text-xs font-semibold text-[#B58B52]">Save {discountPct}%</span>
              </>
            )}
          </div>

          <p className="mt-4 text-sm leading-relaxed text-[#252525]/80">{product.shortDescription}</p>

          {/* Variant Selector */}
          {product.variants.length > 0 && (
            <div className="mt-7 pt-6 border-t border-[#171717]/10 space-y-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#171717]">Edition / Configuration</span>
                <span className="text-[#252525]/65">
                  {selectedVariant?.size} · {selectedVariant?.color}
                </span>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {product.variants.map((v) => {
                  const selected = v.id === selectedVariant?.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedVariantId(v.id)}
                      className={`inline-flex items-center gap-2 border px-3.5 py-2 text-xs transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#171717] bg-[#171717] text-white'
                          : 'border-[#171717]/20 bg-white text-[#171717] hover:border-[#171717]'
                      }`}
                    >
                      <span
                        className="h-3 w-3 rounded-full border border-black/20 shrink-0"
                        style={{ backgroundColor: v.colorHex }}
                      />
                      <span>
                        {v.size} ({v.color})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Availability & Quantity */}
          <div className="mt-6 flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-[#171717]">
              <Check className="h-3.5 w-3.5 text-[#B58B52]" />
              {availableStock > 0
                ? `In Stock (${availableStock} available for immediate dispatch)`
                : 'Currently Out of Stock'}
            </span>
          </div>

          <div className="mt-5 flex items-center gap-3">
            <div className="inline-flex items-center border border-[#171717]/20 h-12">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="px-3.5 h-full text-[#171717] hover:bg-[#F5F1EA] cursor-pointer"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="w-10 text-center text-sm font-mono tabular-nums">{quantity}</span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(Math.max(1, availableStock), q + 1))}
                aria-label="Increase quantity"
                className="px-3.5 h-full text-[#171717] hover:bg-[#F5F1EA] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              disabled={availableStock <= 0}
              onClick={() => addToCart(product.id, selectedVariant?.id ?? null, quantity, true)}
              className="flex-1 h-12 bg-[#171717] text-xs font-semibold tracking-wider text-white uppercase hover:bg-[#B58B52] disabled:opacity-40 transition-colors cursor-pointer"
            >
              Add to Bag
            </button>

            <button
              type="button"
              onClick={() => toggleWishlist(product.id)}
              aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
              className="flex h-12 w-12 items-center justify-center border border-[#171717]/20 text-[#171717] hover:border-[#B58B52] hover:text-[#B58B52] transition-colors cursor-pointer"
            >
              <Heart className={`h-4 w-4 ${isWishlisted ? 'fill-[#B58B52] text-[#B58B52]' : ''}`} />
            </button>
          </div>

          <button
            type="button"
            disabled={availableStock <= 0}
            onClick={handleBuyNow}
            className="mt-3 w-full h-12 border border-[#171717] text-xs font-semibold tracking-wider text-[#171717] uppercase hover:bg-[#F5F1EA] disabled:opacity-40 transition-colors cursor-pointer"
          >
            Buy Now
          </button>

          {/* Guarantees & Craftsmanship Notes */}
          <div className="mt-8 space-y-3 border-t border-[#171717]/10 pt-6 text-xs text-[#252525]/75">
            <div className="flex items-start gap-3">
              <Truck className="h-4 w-4 text-[#B58B52] shrink-0 mt-0.5" />
              <p>Complimentary insured worldwide express shipping on orders over $350.</p>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="h-4 w-4 text-[#B58B52] shrink-0 mt-0.5" />
              <p>Certificate of authenticity, 30-day complimentary returns, and two-year atelier warranty.</p>
            </div>
          </div>

          <div className="mt-8 border-t border-[#171717]/10 pt-6">
            <h2 className="font-serif text-lg text-[#171717]">Atelier Notes</h2>
            <p className="mt-3 text-sm leading-relaxed text-[#252525]/80 whitespace-pre-line">
              {product.description}
            </p>
          </div>
        </div>
      </div>

      {/* Customer Reviews Section */}
      <section className="mt-24 pt-16 border-t border-[#171717]/10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-5">
            <p className="text-xs tracking-[0.18em] text-[#B58B52] uppercase">Client Feedback</p>
            <h2 className="mt-1.5 font-serif text-3xl text-[#171717]">Verified Reviews</h2>
            <p className="mt-2 text-sm text-[#252525]/65">
              Average {Number(product.ratingAvg).toFixed(2)} out of 5 across {product.ratingCount} ratings.
            </p>

            <form onSubmit={handleReviewSubmit} className="mt-8 bg-[#F5F1EA]/70 p-6 space-y-4">
              <h3 className="font-serif text-lg text-[#171717]">Write a Review</h3>
              <div>
                <label className="block text-xs font-medium text-[#171717] mb-1.5">Rating</label>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setReviewRating(star)}
                      aria-label={`Rate ${star} stars`}
                      className="p-1 cursor-pointer"
                    >
                      <Star
                        className={`h-5 w-5 ${
                          star <= reviewRating
                            ? 'fill-[#B58B52] text-[#B58B52]'
                            : 'text-[#171717]/20'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#171717] mb-1">Headline</label>
                <input
                  type="text"
                  required
                  value={reviewTitle}
                  onChange={(e) => setReviewTitle(e.target.value)}
                  placeholder="Summarize your impression"
                  className="w-full border border-[#171717]/15 bg-white px-3 py-2 text-sm focus:border-[#B58B52] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#171717] mb-1">Your Review</label>
                <textarea
                  required
                  rows={3}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Share details on finish, materials, and experience..."
                  className="w-full border border-[#171717]/15 bg-white px-3 py-2 text-sm focus:border-[#B58B52] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={submittingReview}
                className="w-full bg-[#171717] py-3 text-xs font-semibold tracking-wider text-white uppercase hover:bg-[#B58B52] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {user ? (submittingReview ? 'Publishing...' : 'Publish Review') : 'Sign In to Review'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 space-y-6">
            {(product.reviews || []).length === 0 ? (
              <p className="text-sm text-[#252525]/60 py-8">
                Be the first client to share an impression of this piece.
              </p>
            ) : (
              (product.reviews || []).map((rev) => (
                <article key={rev.id} className="border-b border-[#171717]/10 pb-6">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-1 text-[#B58B52]">
                      {Array.from({ length: rev.rating }).map((_, idx) => (
                        <Star key={idx} className="h-3.5 w-3.5 fill-current" />
                      ))}
                    </div>
                    <span className="text-xs text-[#252525]/50">{formatShortDate(rev.createdAt)}</span>
                  </div>
                  <h4 className="mt-2 text-sm font-semibold text-[#171717]">{rev.title}</h4>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#252525]/75">{rev.comment}</p>
                  <p className="mt-3 text-xs text-[#252525]/55">{rev.authorName} · Verified Client</p>
                </article>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="mt-24 pt-16 border-t border-[#171717]/10">
          <h2 className="font-serif text-3xl text-[#171717]">Complementary Pieces</h2>
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-7">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Recently Viewed Products */}
      {otherRecentlyViewed.length > 0 && (
        <section className="mt-20 pt-14 border-t border-[#171717]/10">
          <h2 className="font-serif text-2xl text-[#171717]">Recently Viewed</h2>
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-7">
            {otherRecentlyViewed.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
