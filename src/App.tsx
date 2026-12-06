import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { StoreProvider, useStore } from './context/StoreContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { CartDrawer } from './components/CartDrawer';
import { HomePage } from './pages/HomePage';
import { ShopPage } from './pages/ShopPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import {
  CartPage,
  CheckoutPage,
  OrderSuccessPage,
  OrderTrackingPage,
} from './pages/CartCheckoutPages';
import { AccountDashboardPage } from './pages/AccountDashboardPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import {
  AboutPage,
  BlogDetailPage,
  BlogListPage,
  ContactPage,
  FaqPage,
  PolicyPage,
} from './pages/EditorialPages';
import type { OrderRecord } from './types/store';

function ToastStack() {
  const { toasts, dismissToast } = useStore();
  if (toasts.length === 0) return null;

  return (
    <div className="no-print fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`flex items-center justify-between gap-3 px-4 py-3 text-xs shadow-lg border ${
            t.tone === 'error'
              ? 'bg-[#171717] text-white border-red-400'
              : 'bg-[#171717] text-[#F5F1EA] border-[#B58B52]/50'
          }`}
        >
          <span>{t.text}</span>
          <button
            type="button"
            onClick={() => dismissToast(t.id)}
            aria-label="Dismiss notification"
            className="text-white/60 hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}

function AppShell() {
  const { route } = useStore();
  const [lastCompletedOrder, setLastCompletedOrder] = useState<OrderRecord | null>(null);

  const pathname = route.split('?')[0].replace(/\/+$/, '') || '/';

  // Dynamic SEO document title per route
  useEffect(() => {
    const titleMap: Record<string, string> = {
      '/': 'Maison Aurelia – Luxury Horology, Fragrance & Architectural Objects',
      '/shop': 'Shop Collection – Maison Aurelia',
      '/cart': 'Shopping Bag – Maison Aurelia',
      '/checkout': 'Secure Checkout – Maison Aurelia',
      '/order-success': 'Order Confirmed – Maison Aurelia',
      '/track-order': 'Track Order – Maison Aurelia',
      '/account': 'Client Account – Maison Aurelia',
      '/wishlist': 'Saved Wishlist – Maison Aurelia',
      '/admin': 'Admin Console – Maison Aurelia',
      '/blog': 'Editorial Journal – Maison Aurelia',
      '/about': 'Our Atelier – Maison Aurelia',
      '/contact': 'Client Concierge – Maison Aurelia',
      '/faq': 'Frequently Asked Questions – Maison Aurelia',
      '/privacy': 'Privacy Policy – Maison Aurelia',
      '/terms': 'Terms & Conditions – Maison Aurelia',
      '/returns': 'Return & Refund Policy – Maison Aurelia',
    };
    if (titleMap[pathname]) {
      document.title = titleMap[pathname];
    }
  }, [pathname]);

  const renderPage = () => {
    if (pathname === '/') return <HomePage />;
    if (pathname === '/shop') return <ShopPage />;
    if (pathname === '/collections/new-arrivals') return <ShopPage initialCollection="new-arrivals" />;
    if (pathname === '/collections/best-sellers') return <ShopPage initialCollection="best-sellers" />;
    if (pathname === '/collections/featured') return <ShopPage initialCollection="featured" />;
    if (pathname === '/collections/trending') return <ShopPage initialCollection="trending" />;
    if (pathname.startsWith('/product/')) {
      const slug = decodeURIComponent(pathname.slice('/product/'.length));
      return <ProductDetailPage slug={slug} />;
    }
    if (pathname === '/cart') return <CartPage />;
    if (pathname === '/checkout') return <CheckoutPage onOrderCompleted={setLastCompletedOrder} />;
    if (pathname === '/order-success') return <OrderSuccessPage order={lastCompletedOrder} />;
    if (pathname === '/track-order') return <OrderTrackingPage />;
    if (pathname === '/account') return <AccountDashboardPage defaultTab="orders" />;
    if (pathname === '/wishlist') return <AccountDashboardPage defaultTab="wishlist" />;
    if (pathname === '/admin') return <AdminDashboardPage />;
    if (pathname === '/blog') return <BlogListPage />;
    if (pathname.startsWith('/blog/')) {
      const slug = decodeURIComponent(pathname.slice('/blog/'.length));
      return <BlogDetailPage slug={slug} />;
    }
    if (pathname === '/about') return <AboutPage />;
    if (pathname === '/contact') return <ContactPage />;
    if (pathname === '/faq') return <FaqPage />;
    if (pathname === '/privacy') return <PolicyPage type="privacy" />;
    if (pathname === '/terms') return <PolicyPage type="terms" />;
    if (pathname === '/returns') return <PolicyPage type="returns" />;
    return <HomePage />;
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#252525]">
      <Navbar />
      <main className="flex-1">{renderPage()}</main>
      <Footer />
      <CartDrawer />
      <ToastStack />
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <AppShell />
    </StoreProvider>
  );
}
