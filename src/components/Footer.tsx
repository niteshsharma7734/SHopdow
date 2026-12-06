import React from 'react';
import { useStore } from '../context/StoreContext';

export function Footer() {
  const { navigate, user } = useStore();

  const shopLinks = [
    { label: 'All Objects', href: '/shop' },
    { label: 'New Arrivals', href: '/collections/new-arrivals' },
    { label: 'Best Sellers', href: '/collections/best-sellers' },
    { label: 'Featured Edit', href: '/collections/featured' },
    { label: 'Trending Now', href: '/collections/trending' },
  ];

  const clientLinks = [
    { label: 'Track Your Order', href: '/track-order' },
    { label: 'My Account', href: '/account' },
    { label: 'Wishlist', href: '/wishlist' },
    { label: 'Shopping Bag', href: '/cart' },
    { label: 'FAQ', href: '/faq' },
    ...(user?.role === 'admin' ? [{ label: 'Admin Console', href: '/admin' }] : []),
  ];

  const houseLinks = [
    { label: 'Our Atelier', href: '/about' },
    { label: 'Editorial Journal', href: '/blog' },
    { label: 'Contact Concierge', href: '/contact' },
    { label: 'Privacy Policy', href: '/privacy' },
    { label: 'Terms & Conditions', href: '/terms' },
    { label: 'Returns & Refunds', href: '/returns' },
  ];

  return (
    <footer className="no-print bg-[#171717] text-[#F5F1EA] mt-24">
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12">
          <div>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="font-serif text-xl tracking-[0.08em] text-white cursor-pointer"
            >
              MAISON AURELIA
            </button>
            <p className="mt-4 text-sm leading-relaxed text-[#F5F1EA]/70 max-w-xs">
              Swiss horology, Grasse fine fragrance, Tuscan leathercraft, and architectural home
              objects curated for enduring permanence.
            </p>
            <p className="mt-5 text-xs text-[#F5F1EA]/55">
              Rue du Rhone 42 · 1204 Geneva
              <br />
              concierge@maisonaurelia.com · +41 22 518 0940
            </p>
          </div>

          <div>
            <h3 className="font-sans text-xs font-semibold tracking-wider text-[#B58B52] uppercase">
              Collections
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#F5F1EA]/75">
              {shopLinks.map((l) => (
                <li key={l.href}>
                  <button
                    type="button"
                    onClick={() => navigate(l.href)}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    {l.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="font-sans text-xs font-semibold tracking-wider text-[#B58B52] uppercase">
              Client Services
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#F5F1EA]/75">
              {clientLinks.map((l) => (
                <li key={l.href}>
                  <button
                    type="button"
                    onClick={() => navigate(l.href)}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    {l.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="font-sans text-xs font-semibold tracking-wider text-[#B58B52] uppercase">
              The House
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#F5F1EA]/75">
              {houseLinks.map((l) => (
                <li key={l.href}>
                  <button
                    type="button"
                    onClick={() => navigate(l.href)}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    {l.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-14 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#F5F1EA]/50">
          <p>© {new Date().getFullYear()} Maison Aurelia SA. All rights reserved.</p>
          <p>Insured Worldwide Express · Razorpay Verified Payments · Cash on Delivery</p>
        </div>
      </div>
    </footer>
  );
}
