import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onIdTokenChanged, signInWithPopup, signOut as firebaseSignOut } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';
import { apiRequest, setInMemoryAuthToken } from '../lib/api';
import type { CartState, ProductItem, StoreSettingsMap, UserProfile } from '../types/store';

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'error' | 'info';
}

interface StoreContextValue {
  route: string;
  navigate: (to: string) => void;
  user: UserProfile | null;
  authLoading: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  cart: CartState;
  cartLoading: boolean;
  cartDrawerOpen: boolean;
  setCartDrawerOpen: (open: boolean) => void;
  appliedCouponCode: string;
  setAppliedCouponCode: (code: string) => void;
  refreshCart: (coupon?: string) => Promise<void>;
  addToCart: (productId: number, variantId?: number | null, quantity?: number, openDrawer?: boolean) => Promise<void>;
  updateCartItemQty: (itemId: number, quantity: number) => Promise<void>;
  removeCartItem: (itemId: number) => Promise<void>;
  applyCoupon: (code: string) => Promise<void>;
  wishlistIds: number[];
  toggleWishlist: (productId: number) => Promise<void>;
  recentlyViewed: ProductItem[];
  recordRecentlyViewed: (product: ProductItem) => void;
  settings: StoreSettingsMap;
  setSettings: (s: StoreSettingsMap) => void;
  toasts: ToastMessage[];
  notify: (text: string, tone?: 'success' | 'error' | 'info') => void;
  dismissToast: (id: number) => void;
}

const EMPTY_CART: CartState = {
  items: [],
  itemCount: 0,
  subtotalCents: 0,
  shippingCents: 0,
  taxCents: 0,
  discountCents: 0,
  totalCents: 0,
  freeShippingThresholdCents: 35000,
  coupon: null,
};

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [route, setRoute] = useState<string>(() => window.location.pathname + window.location.search);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [cart, setCart] = useState<CartState>(EMPTY_CART);
  const [cartLoading, setCartLoading] = useState(false);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [appliedCouponCode, setAppliedCouponCode] = useState('');
  const [wishlistIds, setWishlistIds] = useState<number[]>([]);
  const [recentlyViewed, setRecentlyViewed] = useState<ProductItem[]>([]);
  const [settings, setSettings] = useState<StoreSettingsMap>({});
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((text: string, tone: 'success' | 'error' | 'info' = 'success') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const navigate = useCallback((to: string) => {
    if (to !== window.location.pathname + window.location.search) {
      window.history.pushState({}, '', to);
    }
    setRoute(to);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setRoute(window.location.pathname + window.location.search);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const refreshCart = useCallback(
    async (couponOverride?: string) => {
      const code = couponOverride !== undefined ? couponOverride : appliedCouponCode;
      try {
        setCartLoading(true);
        const query = code ? `?coupon=${encodeURIComponent(code)}` : '';
        const data = await apiRequest<CartState>(`/api/storefront/cart${query}`);
        setCart(data);
      } catch {
        // Keep current cart state on transient failure
      } finally {
        setCartLoading(false);
      }
    },
    [appliedCouponCode]
  );

  const refreshProfile = useCallback(async () => {
    try {
      const [meRes, wishRes] = await Promise.all([
        apiRequest<{ user: UserProfile }>('/api/account/me'),
        apiRequest<{ productIds: number[] }>('/api/account/wishlist'),
      ]);
      setUser(meRes.user);
      setWishlistIds(wishRes.productIds || []);
    } catch {
      setUser(null);
      setWishlistIds([]);
    }
  }, []);

  // Firebase Auth listener — keeps ID token strictly in memory
  useEffect(() => {
    const unsubscribe = onIdTokenChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        try {
          const token = await firebaseUser.getIdToken();
          setInMemoryAuthToken(token);
          await refreshProfile();
          await refreshCart();
        } catch {
          setInMemoryAuthToken(null);
          setUser(null);
        }
      } else {
        setInMemoryAuthToken(null);
        setUser(null);
        setWishlistIds([]);
        await refreshCart();
      }
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, [refreshCart, refreshProfile]);

  const signInWithGoogle = useCallback(async () => {
    try {
      const result = await signInWithPopup(auth, googleAuthProvider);
      const token = await result.user.getIdToken();
      setInMemoryAuthToken(token);
      await refreshProfile();
      await refreshCart();
      notify(`Welcome, ${result.user.displayName || 'Client'}.`);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Sign-in was cancelled.';
      if (!msg.includes('popup-closed-by-user')) {
        notify(msg, 'error');
      }
    }
  }, [notify, refreshCart, refreshProfile]);

  const signOut = useCallback(async () => {
    await firebaseSignOut(auth);
    setInMemoryAuthToken(null);
    setUser(null);
    setWishlistIds([]);
    notify('You have been signed out.', 'info');
    if (route.startsWith('/admin') || route.startsWith('/account')) {
      navigate('/');
    }
  }, [navigate, notify, route]);

  const addToCart = useCallback(
    async (productId: number, variantId: number | null = null, quantity = 1, openDrawer = true) => {
      try {
        const data = await apiRequest<CartState>('/api/storefront/cart/items', {
          method: 'POST',
          body: JSON.stringify({
            productId,
            variantId,
            quantity,
            couponCode: appliedCouponCode || undefined,
          }),
        });
        setCart(data);
        if (openDrawer) setCartDrawerOpen(true);
        notify('Added to your shopping bag.');
      } catch (error: unknown) {
        notify(error instanceof Error ? error.message : 'Unable to add item.', 'error');
      }
    },
    [appliedCouponCode, notify]
  );

  const updateCartItemQty = useCallback(
    async (itemId: number, quantity: number) => {
      try {
        const data = await apiRequest<CartState>(`/api/storefront/cart/items/${itemId}`, {
          method: 'PATCH',
          body: JSON.stringify({ quantity, couponCode: appliedCouponCode || undefined }),
        });
        setCart(data);
      } catch (error: unknown) {
        notify(error instanceof Error ? error.message : 'Unable to update quantity.', 'error');
      }
    },
    [appliedCouponCode, notify]
  );

  const removeCartItem = useCallback(
    async (itemId: number) => {
      try {
        const q = appliedCouponCode ? `?coupon=${encodeURIComponent(appliedCouponCode)}` : '';
        const data = await apiRequest<CartState>(`/api/storefront/cart/items/${itemId}${q}`, {
          method: 'DELETE',
        });
        setCart(data);
        notify('Item removed from bag.', 'info');
      } catch (error: unknown) {
        notify(error instanceof Error ? error.message : 'Unable to remove item.', 'error');
      }
    },
    [appliedCouponCode, notify]
  );

  const applyCoupon = useCallback(
    async (code: string) => {
      const clean = code.trim().toUpperCase();
      if (!clean) {
        setAppliedCouponCode('');
        await refreshCart('');
        return;
      }
      const res = await apiRequest<{ cart: CartState; message: string }>('/api/storefront/coupons/validate', {
        method: 'POST',
        body: JSON.stringify({ code: clean }),
      });
      setAppliedCouponCode(clean);
      setCart(res.cart);
      notify(res.message);
    },
    [notify, refreshCart]
  );

  const toggleWishlist = useCallback(
    async (productId: number) => {
      if (!user) {
        notify('Sign in with Google to save pieces to your wishlist.', 'info');
        await signInWithGoogle();
        return;
      }
      try {
        const res = await apiRequest<{ wishlisted: boolean }>('/api/account/wishlist/toggle', {
          method: 'POST',
          body: JSON.stringify({ productId }),
        });
        setWishlistIds((prev) =>
          res.wishlisted ? [...new Set([...prev, productId])] : prev.filter((id) => id !== productId)
        );
        notify(res.wishlisted ? 'Saved to your wishlist.' : 'Removed from wishlist.', 'info');
      } catch (error: unknown) {
        notify(error instanceof Error ? error.message : 'Unable to update wishlist.', 'error');
      }
    },
    [notify, signInWithGoogle, user]
  );

  const recordRecentlyViewed = useCallback((product: ProductItem) => {
    setRecentlyViewed((prev) => {
      const filtered = prev.filter((p) => p.id !== product.id);
      return [product, ...filtered].slice(0, 6);
    });
  }, []);

  return (
    <StoreContext.Provider
      value={{
        route,
        navigate,
        user,
        authLoading,
        signInWithGoogle,
        signOut,
        refreshProfile,
        cart,
        cartLoading,
        cartDrawerOpen,
        setCartDrawerOpen,
        appliedCouponCode,
        setAppliedCouponCode,
        refreshCart,
        addToCart,
        updateCartItemQty,
        removeCartItem,
        applyCoupon,
        wishlistIds,
        toggleWishlist,
        recentlyViewed,
        recordRecentlyViewed,
        settings,
        setSettings,
        toasts,
        notify,
        dismissToast,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
