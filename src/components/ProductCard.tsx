import React, { useState } from 'react';
import { Heart, Plus } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatMoney, getDiscountPercentage } from '../lib/format';
import type { ProductItem } from '../types/store';
import { SafeImage } from './SafeImage';

interface ProductCardProps {
  product: ProductItem;
  layout?: 'grid' | 'list';
}

export function ProductCard({ product, layout = 'grid' }: ProductCardProps) {
  const { navigate, addToCart, wishlistIds, toggleWishlist } = useStore();
  const [hovered, setHovered] = useState(false);

  const primaryImage = product.images?.[0]?.url || '';
  const secondaryImage = product.images?.[1]?.url || primaryImage;
  const activePrice = product.salePriceCents ?? product.regularPriceCents;
  const discountPct = getDiscountPercentage(product.regularPriceCents, product.salePriceCents);
  const isWishlisted = wishlistIds.includes(product.id);
  const defaultVariantId = product.variants?.[0]?.id ?? null;

  const handleOpen = () => navigate(`/product/${product.slug}`);

  if (layout === 'list') {
    return (
      <article
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        className="group grid grid-cols-1 sm:grid-cols-[240px_1fr] gap-6 border border-[#171717]/10 bg-white p-4 transition-all duration-200 hover:border-[#171717]/25"
      >
        <button
          type="button"
          onClick={handleOpen}
          className="relative aspect-[4/3] w-full overflow-hidden bg-[#F5F1EA] text-left cursor-pointer"
        >
          <SafeImage
            src={hovered && secondaryImage ? secondaryImage : primaryImage}
            alt={product.name}
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          />
        </button>

        <div className="flex flex-col justify-between py-1">
          <div>
            <div className="flex items-center justify-between gap-4">
              <p className="text-xs tracking-wide text-[#252525]/60">
                {product.brandName}
                <span aria-hidden="true" className="mx-1.5">·</span>
                {product.categoryName}
              </p>
              <button
                type="button"
                onClick={() => toggleWishlist(product.id)}
                aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
                className="p-2 text-[#171717]/60 hover:text-[#B58B52] transition-colors cursor-pointer"
              >
                <Heart className={`h-4 w-4 ${isWishlisted ? 'fill-[#B58B52] text-[#B58B52]' : ''}`} />
              </button>
            </div>
            <button
              type="button"
              onClick={handleOpen}
              className="mt-1.5 text-left font-serif text-xl font-medium text-[#171717] group-hover:text-[#B58B52] transition-colors cursor-pointer"
            >
              {product.name}
            </button>
            <p className="mt-2 text-sm text-[#252525]/70 line-clamp-2 max-w-2xl">
              {product.shortDescription}
            </p>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-[#171717]/8">
            <div className="flex items-baseline gap-2.5 tabular-nums">
              <span className="text-base font-semibold text-[#171717]">{formatMoney(activePrice)}</span>
              {discountPct > 0 && (
                <>
                  <span className="text-sm text-[#252525]/45 line-through">
                    {formatMoney(product.regularPriceCents)}
                  </span>
                  <span className="text-xs font-medium text-[#B58B52]">Save {discountPct}%</span>
                </>
              )}
            </div>

            <div className="flex items-center gap-3">
              <span className="text-xs text-[#252525]/60">
                {product.stock > 0 ? 'In Stock' : 'Out of Stock'}
                <span aria-hidden="true" className="mx-1.5">·</span>
                {Number(product.ratingAvg).toFixed(1)} ({product.ratingCount})
              </span>
              <button
                type="button"
                disabled={product.stock <= 0}
                onClick={() => addToCart(product.id, defaultVariantId, 1, true)}
                className="px-4 py-2 text-xs font-medium bg-[#171717] text-white hover:bg-[#B58B52] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Add to Bag
              </button>
            </div>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="group flex flex-col bg-white transition-transform duration-200 hover:-translate-y-0.5"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F5F1EA]">
        <button
          type="button"
          onClick={handleOpen}
          className="block h-full w-full cursor-pointer text-left"
          aria-label={`View ${product.name}`}
        >
          <SafeImage
            src={primaryImage}
            alt={product.name}
            className={`h-full w-full object-cover transition-all duration-500 ease-out ${
              hovered && secondaryImage !== primaryImage ? 'opacity-0 scale-105' : 'opacity-100 group-hover:scale-105'
            }`}
          />
          {secondaryImage && secondaryImage !== primaryImage && (
            <SafeImage
              src={secondaryImage}
              alt={`${product.name} alternate view`}
              className={`absolute inset-0 h-full w-full object-cover transition-all duration-500 ease-out ${
                hovered ? 'opacity-100 scale-105' : 'opacity-0 scale-100'
              }`}
            />
          )}
        </button>

        {/* Quiet top-right wishlist button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleWishlist(product.id);
          }}
          aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
          className="absolute top-3 right-3 flex h-9 w-9 items-center justify-center bg-white/90 text-[#171717] hover:text-[#B58B52] transition-colors cursor-pointer"
        >
          <Heart className={`h-4 w-4 ${isWishlisted ? 'fill-[#B58B52] text-[#B58B52]' : ''}`} />
        </button>

        {/* Quick add hover bar */}
        <div
          className={`absolute inset-x-3 bottom-3 transition-all duration-200 ${
            hovered ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2 pointer-events-none'
          }`}
        >
          <button
            type="button"
            disabled={product.stock <= 0}
            onClick={(e) => {
              e.stopPropagation();
              addToCart(product.id, defaultVariantId, 1, true);
            }}
            className="flex w-full items-center justify-center gap-2 bg-[#171717] py-2.5 px-4 text-xs font-medium text-white hover:bg-[#B58B52] disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            {product.stock > 0 ? 'Quick Add to Bag' : 'Out of Stock'}
          </button>
        </div>
      </div>

      {/* Clean unboxed editorial metadata */}
      <div className="flex flex-1 flex-col pt-4">
        <div className="flex items-center justify-between gap-2 text-xs text-[#252525]/55">
          <span className="truncate">
            {product.brandName}
            <span aria-hidden="true" className="mx-1.5">·</span>
            {product.categoryName}
          </span>
          {discountPct > 0 ? (
            <span className="shrink-0 font-medium text-[#B58B52]">-{discountPct}%</span>
          ) : product.isNewArrival ? (
            <span className="shrink-0 text-[#171717]/70">New</span>
          ) : null}
        </div>

        <button
          type="button"
          onClick={handleOpen}
          className="mt-1.5 text-left text-[15px] font-semibold leading-snug text-[#171717] hover:text-[#B58B52] transition-colors line-clamp-2 cursor-pointer"
        >
          {product.name}
        </button>

        <div className="mt-auto pt-2.5 flex items-baseline justify-between gap-2 tabular-nums">
          <div className="flex items-baseline gap-2">
            <span className="text-[15px] font-semibold text-[#171717]">{formatMoney(activePrice)}</span>
            {discountPct > 0 && (
              <span className="text-xs text-[#252525]/45 line-through">
                {formatMoney(product.regularPriceCents)}
              </span>
            )}
          </div>
          <span className="text-xs text-[#252525]/55">
            ★ {Number(product.ratingAvg).toFixed(1)}
          </span>
        </div>
      </div>
    </article>
  );
}
