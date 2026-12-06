import React, { useEffect, useState } from 'react';
import { LayoutGrid, List, Search, SlidersHorizontal, X } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useStore } from '../context/StoreContext';
import type { BrandItem, CategoryItem, ProductItem } from '../types/store';
import { ProductCard } from '../components/ProductCard';

interface ShopPageProps {
  initialCollection?: string;
}

export function ShopPage({ initialCollection = '' }: ShopPageProps) {
  const { route, navigate } = useStore();
  const params = new URLSearchParams(route.split('?')[1] || '');

  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [brands, setBrands] = useState<BrandItem[]>([]);
  const [items, setItems] = useState<ProductItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [q, setQ] = useState(params.get('q') || '');
  const [category, setCategory] = useState(params.get('category') || '');
  const [brand, setBrand] = useState(params.get('brand') || '');
  const [collection, setCollection] = useState(initialCollection || params.get('collection') || '');
  const [minPrice, setMinPrice] = useState(params.get('minPrice') || '');
  const [maxPrice, setMaxPrice] = useState(params.get('maxPrice') || '');
  const [minRating, setMinRating] = useState(params.get('minRating') || '');
  const [inStock, setInStock] = useState(params.get('inStock') === 'true');
  const [sort, setSort] = useState(params.get('sort') || 'featured');
  const [page, setPage] = useState(1);

  // Sync when URL query or route collection changes externally
  useEffect(() => {
    const p = new URLSearchParams(route.split('?')[1] || '');
    setQ(p.get('q') || '');
    setCategory(p.get('category') || '');
    setBrand(p.get('brand') || '');
    setCollection(initialCollection || p.get('collection') || '');
    setPage(1);
  }, [initialCollection, route]);

  useEffect(() => {
    Promise.all([
      apiRequest<{ categories: CategoryItem[] }>('/api/storefront/categories'),
      apiRequest<{ brands: BrandItem[] }>('/api/storefront/brands'),
    ])
      .then(([catRes, brandRes]) => {
        setCategories(catRes.categories);
        setBrands(brandRes.brands);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    const sp = new URLSearchParams();
    if (q.trim()) sp.set('q', q.trim());
    if (category) sp.set('category', category);
    if (brand) sp.set('brand', brand);
    if (collection) sp.set('collection', collection);
    if (minPrice) sp.set('minPrice', minPrice);
    if (maxPrice) sp.set('maxPrice', maxPrice);
    if (minRating) sp.set('minRating', minRating);
    if (inStock) sp.set('inStock', 'true');
    if (sort) sp.set('sort', sort);
    sp.set('page', String(page));
    sp.set('limit', '9');

    setLoading(true);
    apiRequest<{ items: ProductItem[]; total: number; totalPages: number }>(
      `/api/storefront/products?${sp.toString()}`
    )
      .then((res) => {
        if (!active) return;
        setItems(res.items);
        setTotal(res.total);
        setTotalPages(res.totalPages);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [q, category, brand, collection, minPrice, maxPrice, minRating, inStock, sort, page]);

  const resetFilters = () => {
    setQ('');
    setCategory('');
    setBrand('');
    setCollection('');
    setMinPrice('');
    setMaxPrice('');
    setMinRating('');
    setInStock(false);
    setSort('featured');
    setPage(1);
    navigate('/shop');
  };

  const pageTitle =
    collection === 'new-arrivals'
      ? 'New Arrivals'
      : collection === 'best-sellers'
      ? 'Best Sellers'
      : collection === 'featured'
      ? 'Featured Edit'
      : collection === 'trending'
      ? 'Trending Now'
      : category
      ? categories.find((c) => c.slug === category)?.name || 'Collection'
      : 'All Objects';

  const parentCategories = categories.filter((c) => !c.parentId);
  const subCategoriesByParent = new Map<number, CategoryItem[]>();
  for (const c of categories) {
    if (c.parentId) {
      const arr = subCategoriesByParent.get(c.parentId) || [];
      arr.push(c);
      subCategoriesByParent.set(c.parentId, arr);
    }
  }

  const filterSidebar = (
    <div className="space-y-8 text-sm">
      {/* Search */}
      <div>
        <label className="block text-xs font-semibold tracking-wider text-[#171717] uppercase mb-2.5">
          Search Catalog
        </label>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#252525]/40" />
          <input
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="Keyword or SKU..."
            className="w-full border border-[#171717]/15 bg-white pl-9 pr-3 py-2 text-xs text-[#171717] focus:border-[#B58B52] focus:outline-none"
          />
        </div>
      </div>

      {/* Collection */}
      <div>
        <p className="text-xs font-semibold tracking-wider text-[#171717] uppercase mb-2.5">
          Curated Edit
        </p>
        <div className="space-y-1.5">
          {[
            { value: '', label: 'All Pieces' },
            { value: 'new-arrivals', label: 'New Arrivals' },
            { value: 'best-sellers', label: 'Best Sellers' },
            { value: 'featured', label: 'Featured Edit' },
            { value: 'trending', label: 'Trending Now' },
          ].map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => {
                setCollection(opt.value);
                setPage(1);
              }}
              className={`block w-full text-left py-1 text-xs transition-colors cursor-pointer ${
                collection === opt.value
                  ? 'font-semibold text-[#B58B52]'
                  : 'text-[#252525]/70 hover:text-[#171717]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Categories & Subcategories */}
      <div>
        <p className="text-xs font-semibold tracking-wider text-[#171717] uppercase mb-2.5">
          Categories
        </p>
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={() => {
              setCategory('');
              setPage(1);
            }}
            className={`block w-full text-left py-1 text-xs cursor-pointer ${
              category === '' ? 'font-semibold text-[#B58B52]' : 'text-[#252525]/70 hover:text-[#171717]'
            }`}
          >
            All Categories
          </button>
          {parentCategories.map((cat) => (
            <div key={cat.id}>
              <button
                type="button"
                onClick={() => {
                  setCategory(cat.slug);
                  setPage(1);
                }}
                className={`block w-full text-left py-1 text-xs cursor-pointer ${
                  category === cat.slug
                    ? 'font-semibold text-[#B58B52]'
                    : 'text-[#252525]/80 hover:text-[#171717]'
                }`}
              >
                {cat.name}
              </button>
              {(subCategoriesByParent.get(cat.id) || []).map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => {
                    setCategory(sub.slug);
                    setPage(1);
                  }}
                  className={`block w-full text-left pl-3.5 py-0.5 text-[11px] cursor-pointer ${
                    category === sub.slug
                      ? 'font-semibold text-[#B58B52]'
                      : 'text-[#252525]/55 hover:text-[#171717]'
                  }`}
                >
                  — {sub.name}
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Brands */}
      <div>
        <p className="text-xs font-semibold tracking-wider text-[#171717] uppercase mb-2.5">
          Maison / Brand
        </p>
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={() => {
              setBrand('');
              setPage(1);
            }}
            className={`block w-full text-left py-1 text-xs cursor-pointer ${
              brand === '' ? 'font-semibold text-[#B58B52]' : 'text-[#252525]/70 hover:text-[#171717]'
            }`}
          >
            All Houses
          </button>
          {brands.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => {
                setBrand(b.slug);
                setPage(1);
              }}
              className={`block w-full text-left py-1 text-xs cursor-pointer ${
                brand === b.slug
                  ? 'font-semibold text-[#B58B52]'
                  : 'text-[#252525]/70 hover:text-[#171717]'
              }`}
            >
              {b.name}
            </button>
          ))}
        </div>
      </div>

      {/* Price Range */}
      <div>
        <p className="text-xs font-semibold tracking-wider text-[#171717] uppercase mb-2.5">
          Price Range (USD)
        </p>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            min="0"
            placeholder="Min $"
            value={minPrice}
            onChange={(e) => {
              setMinPrice(e.target.value);
              setPage(1);
            }}
            className="border border-[#171717]/15 px-2.5 py-1.5 text-xs tabular-nums focus:border-[#B58B52] focus:outline-none"
          />
          <input
            type="number"
            min="0"
            placeholder="Max $"
            value={maxPrice}
            onChange={(e) => {
              setMaxPrice(e.target.value);
              setPage(1);
            }}
            className="border border-[#171717]/15 px-2.5 py-1.5 text-xs tabular-nums focus:border-[#B58B52] focus:outline-none"
          />
        </div>
      </div>

      {/* Rating & Availability */}
      <div className="space-y-4">
        <div>
          <p className="text-xs font-semibold tracking-wider text-[#171717] uppercase mb-2">
            Minimum Rating
          </p>
          <select
            value={minRating}
            onChange={(e) => {
              setMinRating(e.target.value);
              setPage(1);
            }}
            className="w-full border border-[#171717]/15 bg-white px-2.5 py-2 text-xs text-[#171717] focus:border-[#B58B52] focus:outline-none"
          >
            <option value="">Any Rating</option>
            <option value="4.9">4.9 ★ & above</option>
            <option value="4.5">4.5 ★ & above</option>
            <option value="4.0">4.0 ★ & above</option>
          </select>
        </div>

        <label className="flex items-center gap-2.5 text-xs text-[#252525] cursor-pointer">
          <input
            type="checkbox"
            checked={inStock}
            onChange={(e) => {
              setInStock(e.target.checked);
              setPage(1);
            }}
            className="accent-[#171717]"
          />
          In Stock Only
        </label>
      </div>

      <button
        type="button"
        onClick={resetFilters}
        className="w-full border border-[#171717]/20 py-2 text-xs font-medium text-[#171717] hover:border-[#171717] transition-colors cursor-pointer"
      >
        Reset All Filters
      </button>
    </div>
  );

  return (
    <div className="mx-auto max-w-[1320px] px-4 sm:px-6 py-12">
      {/* Header */}
      <div className="pb-8 border-b border-[#171717]/10">
        <p className="text-xs tracking-[0.18em] text-[#B58B52] uppercase">Catalogue</p>
        <div className="mt-2 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <h1 className="font-serif text-3xl sm:text-4xl text-[#171717]">{pageTitle}</h1>
          <p className="text-xs text-[#252525]/60 tabular-nums">
            Showing {items.length} of {total} {total === 1 ? 'piece' : 'pieces'}
          </p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 py-5 border-b border-[#171717]/8">
        <button
          type="button"
          onClick={() => setMobileFiltersOpen(true)}
          className="lg:hidden inline-flex items-center gap-2 border border-[#171717]/20 px-3.5 py-2 text-xs font-medium text-[#171717]"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Filters
        </button>

        <div className="hidden lg:flex items-center gap-2 text-xs text-[#252525]/60">
          <span>Refine your selection</span>
          {(q || category || brand || collection || minPrice || maxPrice || minRating || inStock) && (
            <button
              type="button"
              onClick={resetFilters}
              className="ml-2 text-[#B58B52] underline underline-offset-2 cursor-pointer"
            >
              Clear active filters
            </button>
          )}
        </div>

        <div className="flex items-center gap-3 ml-auto">
          <select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(1);
            }}
            aria-label="Sort products"
            className="border border-[#171717]/15 bg-white px-3 py-2 text-xs text-[#171717] focus:border-[#B58B52] focus:outline-none"
          >
            <option value="featured">Sort: Featured</option>
            <option value="newest">Sort: Newest</option>
            <option value="popular">Sort: Most Popular</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
          </select>

          <div className="inline-flex border border-[#171717]/15">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={`p-2 cursor-pointer ${
                viewMode === 'grid' ? 'bg-[#171717] text-white' : 'text-[#171717]/60 hover:text-[#171717]'
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              className={`p-2 cursor-pointer ${
                viewMode === 'list' ? 'bg-[#171717] text-white' : 'text-[#171717]/60 hover:text-[#171717]'
              }`}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Split */}
      <div className="mt-8 grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-10">
        <aside className="hidden lg:block">{filterSidebar}</aside>

        <div>
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7 animate-pulse">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="space-y-3">
                  <div className="aspect-[4/3] bg-[#F5F1EA]" />
                  <div className="h-4 w-3/4 bg-[#F5F1EA]" />
                  <div className="h-4 w-1/3 bg-[#F5F1EA]" />
                </div>
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="border border-[#171717]/10 bg-[#F5F1EA]/40 py-20 px-6 text-center">
              <p className="font-serif text-2xl text-[#171717]">No matching pieces found</p>
              <p className="mt-2 text-sm text-[#252525]/65">
                Try broadening your price range or clearing category filters.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-6 bg-[#171717] px-6 py-2.5 text-xs font-medium text-white hover:bg-[#B58B52] transition-colors cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : viewMode === 'list' ? (
            <div className="space-y-5">
              {items.map((p) => (
                <ProductCard key={p.id} product={p} layout="list" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-x-7 gap-y-10">
              {items.map((p) => (
                <ProductCard key={p.id} product={p} layout="grid" />
              ))}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="mt-12 flex items-center justify-center gap-2 pt-8 border-t border-[#171717]/10">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="border border-[#171717]/20 px-4 py-2 text-xs disabled:opacity-35 hover:border-[#171717] cursor-pointer"
              >
                Previous
              </button>
              {Array.from({ length: totalPages }).map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setPage(idx + 1)}
                  className={`h-9 w-9 text-xs font-mono tabular-nums cursor-pointer ${
                    page === idx + 1
                      ? 'bg-[#171717] text-white'
                      : 'border border-[#171717]/15 text-[#171717] hover:border-[#171717]'
                  }`}
                >
                  {idx + 1}
                </button>
              ))}
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="border border-[#171717]/20 px-4 py-2 text-xs disabled:opacity-35 hover:border-[#171717] cursor-pointer"
              >
                Next
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-[#171717]/50" onClick={() => setMobileFiltersOpen(false)} />
          <div className="relative z-10 w-80 max-w-[85vw] bg-white p-6 overflow-y-auto">
            <div className="flex items-center justify-between pb-4 mb-5 border-b border-[#171717]/10">
              <span className="font-serif text-lg text-[#171717]">Filter Catalog</span>
              <button type="button" onClick={() => setMobileFiltersOpen(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            {filterSidebar}
          </div>
        </div>
      )}
    </div>
  );
}
