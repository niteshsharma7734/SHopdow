import React, { useEffect, useState } from 'react';
import { FileText, Heart, LogOut, MapPin, Package, Shield, Star, Trash2, User } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useStore } from '../context/StoreContext';
import { formatMoney, formatShortDate } from '../lib/format';
import type { AddressItem, OrderRecord, ProductItem } from '../types/store';
import { ProductCard } from '../components/ProductCard';
import { InvoiceModal } from '../components/InvoiceModal';

interface AccountReview {
  id: number;
  productId: number;
  rating: number;
  title: string;
  comment: string;
  createdAt: string;
  productName: string | null;
  productSlug: string | null;
}

export function AccountDashboardPage({ defaultTab = 'orders' }: { defaultTab?: string }) {
  const { user, authLoading, signInWithGoogle, signOut, refreshProfile, navigate, notify, route } = useStore();
  const queryTab = new URLSearchParams(route.split('?')[1] || '').get('tab');
  const [tab, setTab] = useState<'profile' | 'orders' | 'addresses' | 'wishlist' | 'reviews'>(
    (queryTab as 'profile' | 'orders' | 'addresses' | 'wishlist' | 'reviews') ||
      (defaultTab as 'profile' | 'orders' | 'addresses' | 'wishlist' | 'reviews')
  );

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [addresses, setAddresses] = useState<AddressItem[]>([]);
  const [wishlist, setWishlist] = useState<ProductItem[]>([]);
  const [myReviews, setMyReviews] = useState<AccountReview[]>([]);
  const [invoiceOrder, setInvoiceOrder] = useState<OrderRecord | null>(null);

  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [addrForm, setAddrForm] = useState({
    label: 'Residence',
    fullName: '',
    phone: '',
    line1: '',
    line2: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'United States',
    isDefault: true,
  });

  useEffect(() => {
    if (queryTab && ['profile', 'orders', 'addresses', 'wishlist', 'reviews'].includes(queryTab)) {
      setTab(queryTab as typeof tab);
    }
  }, [queryTab]);

  useEffect(() => {
    if (!user) return;
    setProfileName(user.fullName || '');
    setProfilePhone(user.phone || '');
    setAddrForm((prev) => ({ ...prev, fullName: prev.fullName || user.fullName || '' }));

    Promise.all([
      apiRequest<{ orders: OrderRecord[] }>('/api/account/orders'),
      apiRequest<{ addresses: AddressItem[] }>('/api/account/addresses'),
      apiRequest<{ items: ProductItem[] }>('/api/account/wishlist'),
      apiRequest<{ reviews: AccountReview[] }>('/api/account/reviews'),
    ])
      .then(([ordRes, addrRes, wishRes, revRes]) => {
        setOrders(ordRes.orders);
        setAddresses(addrRes.addresses);
        setWishlist(wishRes.items);
        setMyReviews(revRes.reviews);
      })
      .catch(() => {});
  }, [user]);

  if (authLoading) {
    return (
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6 py-20 text-center text-sm text-[#252525]/60">
        Loading your account...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-4 sm:px-6 py-24 text-center">
        <p className="text-xs tracking-[0.18em] text-[#B58B52] uppercase">Client Portal</p>
        <h1 className="mt-2 font-serif text-3xl sm:text-4xl text-[#171717]">
          Sign In to Maison Aurelia
        </h1>
        <p className="mt-3 text-sm text-[#252525]/70">
          Access your saved wishlist, address book, order history, downloadable invoices, and
          verified reviews using your Google account.
        </p>
        <button
          type="button"
          onClick={signInWithGoogle}
          className="mt-8 w-full bg-[#171717] py-4 px-6 text-xs font-semibold tracking-wider text-white uppercase hover:bg-[#B58B52] transition-colors cursor-pointer"
        >
          Continue with Google
        </button>
      </div>
    );
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingProfile(true);
      await apiRequest('/api/account/profile', {
        method: 'PATCH',
        body: JSON.stringify({ fullName: profileName, phone: profilePhone }),
      });
      await refreshProfile();
      notify('Profile updated.');
    } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Unable to save profile.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ address: AddressItem }>('/api/account/addresses', {
        method: 'POST',
        body: JSON.stringify({ ...addrForm, email: user.email }),
      });
      setAddresses((prev) => [res.address, ...prev]);
      setAddrForm({
        label: 'Residence',
        fullName: user.fullName || '',
        phone: '',
        line1: '',
        line2: '',
        city: '',
        state: '',
        postalCode: '',
        country: 'United States',
        isDefault: false,
      });
      notify('Address saved to your book.');
    } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Unable to save address.', 'error');
    }
  };

  const handleDeleteAddress = async (id: number) => {
    try {
      await apiRequest(`/api/account/addresses/${id}`, { method: 'DELETE' });
      setAddresses((prev) => prev.filter((a) => a.id !== id));
      notify('Address removed.', 'info');
    } catch {
      notify('Unable to remove address.', 'error');
    }
  };

  const navTabs = [
    { id: 'orders' as const, label: 'My Orders', icon: Package },
    { id: 'wishlist' as const, label: 'Wishlist', icon: Heart },
    { id: 'addresses' as const, label: 'Addresses', icon: MapPin },
    { id: 'profile' as const, label: 'Profile', icon: User },
    { id: 'reviews' as const, label: 'My Reviews', icon: Star },
  ];

  return (
    <div className="mx-auto max-w-[1320px] px-4 sm:px-6 py-12">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-8 border-b border-[#171717]/10">
        <div>
          <p className="text-xs tracking-[0.18em] text-[#B58B52] uppercase">Client Account</p>
          <h1 className="mt-1.5 font-serif text-3xl sm:text-4xl text-[#171717]">
            Welcome, {user.fullName || user.email}
          </h1>
          <p className="mt-1 text-xs text-[#252525]/60">
            {user.email} · {user.role === 'admin' ? 'Administrator' : 'Private Client'}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {user.role === 'admin' && (
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="inline-flex items-center gap-2 bg-[#B58B52] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#171717] transition-colors cursor-pointer"
            >
              <Shield className="h-3.5 w-3.5" />
              Open Admin Dashboard
            </button>
          )}
          <button
            type="button"
            onClick={signOut}
            className="inline-flex items-center gap-2 border border-[#171717]/20 px-4 py-2.5 text-xs font-medium text-[#171717] hover:border-[#171717] cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Sidebar */}
        <aside className="lg:col-span-3 space-y-1">
          {navTabs.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex w-full items-center gap-3 px-4 py-3 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#171717] text-white'
                    : 'text-[#252525]/75 hover:bg-[#F5F1EA] hover:text-[#171717]'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </aside>

        {/* Main Content */}
        <div className="lg:col-span-9">
          {tab === 'orders' && (
            <div className="space-y-5">
              <h2 className="font-serif text-2xl text-[#171717]">Order History</h2>
              {orders.length === 0 ? (
                <div className="border border-[#171717]/10 bg-[#F5F1EA]/40 p-10 text-center">
                  <p className="text-sm text-[#252525]/70">You have not placed any orders yet.</p>
                  <button
                    type="button"
                    onClick={() => navigate('/shop')}
                    className="mt-4 bg-[#171717] px-6 py-2.5 text-xs font-medium text-white cursor-pointer"
                  >
                    Explore Storefront
                  </button>
                </div>
              ) : (
                orders.map((ord) => (
                  <div key={ord.id} className="border border-[#171717]/10 p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#171717]/8">
                      <div>
                        <p className="font-mono text-sm font-semibold text-[#171717]">{ord.orderNumber}</p>
                        <p className="text-xs text-[#252525]/60">
                          {formatShortDate(ord.createdAt)} · {ord.paymentMethod.toUpperCase()} ({ord.paymentStatus})
                        </p>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="text-xs font-semibold uppercase text-[#B58B52]">{ord.status}</span>
                        <span className="text-sm font-semibold tabular-nums">{formatMoney(ord.totalCents)}</span>
                        <button
                          type="button"
                          onClick={() => setInvoiceOrder(ord)}
                          className="inline-flex items-center gap-1.5 border border-[#171717]/20 px-3 py-1.5 text-xs hover:border-[#171717] cursor-pointer"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          Invoice
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      {ord.items.map((item) => (
                        <div key={item.id} className="flex justify-between text-xs text-[#252525]/80">
                          <span>
                            {item.productName} ({item.variantLabel}) × {item.quantity}
                          </span>
                          <span className="tabular-nums">{formatMoney(item.lineTotalCents)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'wishlist' && (
            <div>
              <h2 className="font-serif text-2xl text-[#171717] mb-6">Saved Wishlist</h2>
              {wishlist.length === 0 ? (
                <p className="text-sm text-[#252525]/65">Your wishlist is currently empty.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {wishlist.map((p) => (
                    <ProductCard key={p.id} product={p} />
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'addresses' && (
            <div className="space-y-8">
              <h2 className="font-serif text-2xl text-[#171717]">Saved Addresses</h2>
              {addresses.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {addresses.map((addr) => (
                    <div key={addr.id} className="border border-[#171717]/12 p-5 text-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#171717]">
                          {addr.label} {addr.isDefault ? '· Default' : ''}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteAddress(addr.id)}
                          aria-label="Delete address"
                          className="text-[#252525]/50 hover:text-[#171717] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <p className="text-[#171717]">{addr.fullName}</p>
                      <p className="text-[#252525]/70">{addr.line1} {addr.line2}</p>
                      <p className="text-[#252525]/70">
                        {addr.city}, {addr.state} {addr.postalCode}, {addr.country}
                      </p>
                      <p className="text-[#252525]/60">{addr.phone}</p>
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={handleAddAddress} className="bg-[#F5F1EA]/60 p-6 space-y-4">
                <h3 className="font-serif text-lg text-[#171717]">Add New Address</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <input
                    required
                    placeholder="Label (Residence, Studio)"
                    value={addrForm.label}
                    onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })}
                    className="border border-[#171717]/15 bg-white px-3 py-2 text-xs"
                  />
                  <input
                    required
                    placeholder="Recipient Full Name"
                    value={addrForm.fullName}
                    onChange={(e) => setAddrForm({ ...addrForm, fullName: e.target.value })}
                    className="border border-[#171717]/15 bg-white px-3 py-2 text-xs"
                  />
                  <input
                    required
                    placeholder="Phone"
                    value={addrForm.phone}
                    onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })}
                    className="border border-[#171717]/15 bg-white px-3 py-2 text-xs"
                  />
                  <input
                    required
                    placeholder="Street Address"
                    value={addrForm.line1}
                    onChange={(e) => setAddrForm({ ...addrForm, line1: e.target.value })}
                    className="border border-[#171717]/15 bg-white px-3 py-2 text-xs"
                  />
                  <input
                    required
                    placeholder="City"
                    value={addrForm.city}
                    onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })}
                    className="border border-[#171717]/15 bg-white px-3 py-2 text-xs"
                  />
                  <input
                    required
                    placeholder="State / Province"
                    value={addrForm.state}
                    onChange={(e) => setAddrForm({ ...addrForm, state: e.target.value })}
                    className="border border-[#171717]/15 bg-white px-3 py-2 text-xs"
                  />
                  <input
                    required
                    placeholder="Postal Code"
                    value={addrForm.postalCode}
                    onChange={(e) => setAddrForm({ ...addrForm, postalCode: e.target.value })}
                    className="border border-[#171717]/15 bg-white px-3 py-2 text-xs"
                  />
                  <input
                    required
                    placeholder="Country"
                    value={addrForm.country}
                    onChange={(e) => setAddrForm({ ...addrForm, country: e.target.value })}
                    className="border border-[#171717]/15 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  className="bg-[#171717] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#B58B52] transition-colors cursor-pointer"
                >
                  Save Address
                </button>
              </form>
            </div>
          )}

          {tab === 'profile' && (
            <form onSubmit={handleSaveProfile} className="max-w-lg space-y-5">
              <h2 className="font-serif text-2xl text-[#171717]">Profile & Security</h2>
              <div>
                <label className="block text-xs font-medium text-[#171717] mb-1">Full Name</label>
                <input
                  required
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  className="w-full border border-[#171717]/20 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#171717] mb-1">Email (Google Account)</label>
                <input
                  disabled
                  value={user.email}
                  className="w-full border border-[#171717]/10 bg-[#F5F1EA]/50 px-3.5 py-2.5 text-sm text-[#252525]/60"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#171717] mb-1">Telephone</label>
                <input
                  value={profilePhone}
                  onChange={(e) => setProfilePhone(e.target.value)}
                  placeholder="+1 555 000 0000"
                  className="w-full border border-[#171717]/20 px-3.5 py-2.5 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={savingProfile}
                className="bg-[#171717] px-7 py-3 text-xs font-semibold tracking-wider text-white uppercase hover:bg-[#B58B52] cursor-pointer"
              >
                {savingProfile ? 'Saving...' : 'Update Profile'}
              </button>
            </form>
          )}

          {tab === 'reviews' && (
            <div className="space-y-4">
              <h2 className="font-serif text-2xl text-[#171717]">My Published Reviews</h2>
              {myReviews.length === 0 ? (
                <p className="text-sm text-[#252525]/65">You haven&apos;t reviewed any pieces yet.</p>
              ) : (
                myReviews.map((rev) => (
                  <div key={rev.id} className="border border-[#171717]/10 p-5">
                    <div className="flex justify-between text-xs text-[#252525]/60">
                      <span className="font-medium text-[#171717]">{rev.productName}</span>
                      <span>{formatShortDate(rev.createdAt)}</span>
                    </div>
                    <p className="mt-2 text-sm font-semibold text-[#171717]">{rev.title}</p>
                    <p className="mt-1 text-xs text-[#252525]/75">{rev.comment}</p>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      <InvoiceModal order={invoiceOrder} onClose={() => setInvoiceOrder(null)} />
    </div>
  );
}
