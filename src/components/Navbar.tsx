import React, { useState } from 'react';
import { Heart, Menu, Search, Shield, ShoppingBag, User, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export function Navbar() {
  const {
    route,
    navigate,
    user,
    cart,
    setCartDrawerOpen,
    wishlistIds,
    settings,
    signInWithGoogle,
  } = useStore();

  const [bannerVisible, setBannerVisible] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const announcement =
    settings.announcement_text ||
    'Complimentary insured express shipping worldwide on orders over $350 · Code AURELIA15';

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    setSearchOpen(false);
    setMobileMenuOpen(false);
    navigate(trimmed ? `/shop?q=${encodeURIComponent(trimmed)}` : '/shop');
  };

  const navLinks = [
    { label: 'Shop', href: '/shop' },
    { label: 'New Arrivals', href: '/collections/new-arrivals' },
    { label: 'Best Sellers', href: '/collections/best-sellers' },
    { label: 'Journal', href: '/blog' },
    { label: 'Atelier', href: '/about' },
  ];

  const isActive = (href: string) =>
    route === href || (href === '/shop' && route.startsWith('/shop'));

  return (
    <div className="no-print sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-[#171717]/10">
      {/* Slim dismissible announcement bar (<= 34px) */}
      {bannerVisible && (
        <div className="bg-[#171717] text-[#F5F1EA] text-xs">
          <div className="mx-auto flex max-w-[1320px] items-center justify-between px-4 sm:px-6 h-8">
            <span className="w-6 shrink-0 hidden sm:block" />
            <p className="truncate text-center tracking-wide text-[11px] sm:text-xs">
              {announcement}
            </p>
            <button
              type="button"
              onClick={() => setBannerVisible(false)}
              aria-label="Dismiss announcement"
              className="ml-3 p-1 text-[#F5F1EA]/70 hover:text-white transition-colors shrink-0 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Three-Zone Top Bar */}
      <header className="mx-auto flex max-w-[1320px] items-center justify-between gap-8 px-4 sm:px-6 h-16">
        {/* Zone 1: Single-line Brand Wordmark */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open menu"
            className="lg:hidden p-2 -ml-2 text-[#171717] hover:text-[#B58B52] cursor-pointer"
          >
            <Menu className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="font-serif text-xl sm:text-2xl font-medium tracking-[0.06em] text-[#171717] whitespace-nowrap shrink-0 cursor-pointer"
          >
            MAISON AURELIA
          </button>
        </div>

        {/* Zone 2: 5 concise single-line text nav links */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#252525]/75"
        >
          {navLinks.map((link) => (
            <button
              key={link.href}
              type="button"
              onClick={() => navigate(link.href)}
              className={`relative py-1 whitespace-nowrap shrink-0 transition-colors hover:text-[#171717] cursor-pointer ${
                isActive(link.href)
                  ? 'text-[#171717] after:absolute after:inset-x-0 after:-bottom-0.5 after:h-px after:bg-[#B58B52]'
                  : ''
              }`}
            >
              {link.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: Functional shopping utilities & Bag trigger */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            aria-label="Search catalog"
            className="flex h-10 w-10 items-center justify-center text-[#171717] hover:text-[#B58B52] transition-colors cursor-pointer"
          >
            <Search className="h-[18px] w-[18px]" />
          </button>

          <button
            type="button"
            onClick={() => navigate(user ? '/account?tab=wishlist' : '/wishlist')}
            aria-label="Wishlist"
            className="relative hidden sm:flex h-10 w-10 items-center justify-center text-[#171717] hover:text-[#B58B52] transition-colors cursor-pointer"
          >
            <Heart className="h-[18px] w-[18px]" />
            {wishlistIds.length > 0 && (
              <span className="absolute top-1.5 right-1 text-[10px] font-mono font-medium text-[#B58B52] tabular-nums">
                {wishlistIds.length}
              </span>
            )}
          </button>

          {user?.role === 'admin' && (
            <button
              type="button"
              onClick={() => navigate('/admin')}
              aria-label="Admin panel"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#B58B52] hover:text-[#171717] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Shield className="h-3.5 w-3.5" />
              Admin
            </button>
          )}

          <button
            type="button"
            onClick={() => (user ? navigate('/account') : signInWithGoogle())}
            aria-label={user ? 'My account' : 'Sign in'}
            className="flex h-10 items-center gap-1.5 px-2.5 text-xs font-medium text-[#171717] hover:text-[#B58B52] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <User className="h-[18px] w-[18px]" />
            <span className="hidden md:inline max-w-[110px] truncate">
              {user ? user.fullName.split(' ')[0] : 'Sign In'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setCartDrawerOpen(true)}
            className="inline-flex h-10 items-center gap-2 bg-[#171717] px-4 text-xs font-medium text-white hover:bg-[#B58B52] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="h-4 w-4" />
            <span>Bag</span>
            <span className="font-mono tabular-nums">({cart.itemCount})</span>
          </button>
        </div>
      </header>

      {/* Expandable Search Bar */}
      {searchOpen && (
        <div className="border-t border-[#171717]/10 bg-[#F5F1EA]/70">
          <form
            onSubmit={handleSearchSubmit}
            className="mx-auto flex max-w-[1320px] items-center gap-3 px-4 sm:px-6 py-3"
          >
            <Search className="h-4 w-4 text-[#252525]/50 shrink-0" />
            <input
              type="search"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Swiss watches, amber extraits, Tuscan leather, lamps..."
              className="w-full bg-transparent text-sm text-[#171717] placeholder:text-[#252525]/45 focus:outline-none"
            />
            <button
              type="submit"
              className="px-4 py-1.5 bg-[#171717] text-xs font-medium text-white hover:bg-[#B58B52] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Search
            </button>
            <button
              type="button"
              onClick={() => setSearchOpen(false)}
              aria-label="Close search"
              className="p-1.5 text-[#171717]/60 hover:text-[#171717] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-[#171717]/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="fixed inset-y-0 left-0 w-80 max-w-[85vw] bg-white p-6 flex flex-col justify-between shadow-xl">
            <div>
              <div className="flex items-center justify-between pb-5 border-b border-[#171717]/10">
                <span className="font-serif text-lg tracking-[0.06em] text-[#171717]">
                  MAISON AURELIA
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation"
                  className="p-2 text-[#171717]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleSearchSubmit} className="mt-5 flex border border-[#171717]/15">
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search catalog..."
                  className="w-full px-3 py-2 text-sm focus:outline-none"
                />
                <button type="submit" className="px-3 bg-[#171717] text-white">
                  <Search className="h-4 w-4" />
                </button>
              </form>

              <nav className="mt-6 flex flex-col divide-y divide-[#171717]/8">
                {[
                  ...navLinks,
                  { label: 'Featured Edit', href: '/collections/featured' },
                  { label: 'Trending Now', href: '/collections/trending' },
                  { label: 'Track Order', href: '/track-order' },
                  { label: 'Contact Concierge', href: '/contact' },
                  ...(user?.role === 'admin' ? [{ label: 'Admin Dashboard', href: '/admin' }] : []),
                ].map((item) => (
                  <button
                    key={item.href}
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      navigate(item.href);
                    }}
                    className="py-3.5 text-left text-sm font-medium text-[#171717] hover:text-[#B58B52]"
                  >
                    {item.label}
                  </button>
                ))}
              </nav>
            </div>

            <div className="pt-4 border-t border-[#171717]/10">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  if (user) navigate('/account');
                  else signInWithGoogle();
                }}
                className="w-full bg-[#171717] py-3 text-xs font-medium text-white hover:bg-[#B58B52] transition-colors"
              >
                {user ? `Account (${user.email})` : 'Sign In with Google'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
