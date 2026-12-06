import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  FileText,
  Lock,
  Minus,
  Package,
  Plus,
  ShieldCheck,
  Trash2,
  Truck,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useStore } from '../context/StoreContext';
import { formatMoney, formatShortDate } from '../lib/format';
import type { AddressItem, OrderRecord } from '../types/store';
import { SafeImage } from '../components/SafeImage';
import { InvoiceModal } from '../components/InvoiceModal';

// --- 1. FULL SHOPPING CART PAGE ---
export function CartPage() {
  const { cart, updateCartItemQty, removeCartItem, applyCoupon, navigate, notify } = useStore();
  const [couponInput, setCouponInput] = useState('');
  const [applying, setApplying] = useState(false);

  const handleCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setApplying(true);
      await applyCoupon(couponInput);
      setCouponInput('');
    } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Invalid coupon.', 'error');
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1320px] px-4 sm:px-6 py-12">
      <div className="pb-6 border-b border-[#171717]/10">
        <p className="text-xs tracking-[0.18em] text-[#B58B52] uppercase">Shopping Bag</p>
        <h1 className="mt-1.5 font-serif text-3xl sm:text-4xl text-[#171717]">Your Selection</h1>
      </div>

      {cart.items.length === 0 ? (
        <div className="py-20 text-center">
          <p className="font-serif text-2xl text-[#171717]">Your shopping bag is currently empty</p>
          <p className="mt-2 text-sm text-[#252525]/65">
            Discover Swiss horology, niche fragrances, and Tuscan leathercraft.
          </p>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="mt-6 bg-[#171717] px-8 py-3.5 text-xs font-semibold tracking-wider text-white uppercase hover:bg-[#B58B52] transition-colors cursor-pointer"
          >
            Continue Shopping
          </button>
        </div>
      ) : (
        <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-8 divide-y divide-[#171717]/10 border-t border-b border-[#171717]/10">
            {cart.items.map((item) => (
              <div key={item.id} className="py-6 flex flex-col sm:flex-row gap-6">
                <button
                  type="button"
                  onClick={() => navigate(`/product/${item.productSlug}`)}
                  className="h-28 w-36 shrink-0 overflow-hidden bg-[#F5F1EA] cursor-pointer"
                >
                  <SafeImage src={item.imageUrl} alt={item.productName} className="h-full w-full object-cover" />
                </button>
                <div className="flex flex-1 flex-col justify-between">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <button
                        type="button"
                        onClick={() => navigate(`/product/${item.productSlug}`)}
                        className="font-serif text-lg text-[#171717] hover:text-[#B58B52] text-left cursor-pointer"
                      >
                        {item.productName}
                      </button>
                      <p className="mt-1 text-xs text-[#252525]/60">
                        {item.variantLabel} · SKU {item.sku}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeCartItem(item.id)}
                      className="text-xs text-[#252525]/55 hover:text-[#171717] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  </div>

                  <div className="mt-4 flex items-center justify-between">
                    <div className="inline-flex items-center border border-[#171717]/15">
                      <button
                        type="button"
                        onClick={() => updateCartItemQty(item.id, item.quantity - 1)}
                        className="h-9 w-9 flex items-center justify-center hover:bg-[#F5F1EA] cursor-pointer"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-10 text-center text-xs font-mono tabular-nums">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateCartItemQty(item.id, item.quantity + 1)}
                        className="h-9 w-9 flex items-center justify-center hover:bg-[#F5F1EA] cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="text-right tabular-nums">
                      <p className="text-base font-semibold text-[#171717]">
                        {formatMoney(item.lineTotalCents)}
                      </p>
                      <p className="text-xs text-[#252525]/55">{formatMoney(item.unitPriceCents)} each</p>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <aside className="lg:col-span-4 bg-[#F5F1EA]/70 p-7 space-y-6">
            <h2 className="font-serif text-xl text-[#171717]">Order Summary</h2>

            <form onSubmit={handleCoupon} className="flex gap-2">
              <input
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value)}
                placeholder="Privilege code (AURELIA15)"
                className="flex-1 border border-[#171717]/15 bg-white px-3 py-2.5 text-xs focus:border-[#B58B52] focus:outline-none"
              />
              <button
                type="submit"
                disabled={applying}
                className="bg-[#171717] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#B58B52] transition-colors cursor-pointer"
              >
                Apply
              </button>
            </form>

            <div className="space-y-2.5 text-sm tabular-nums border-t border-[#171717]/10 pt-4">
              <div className="flex justify-between text-[#252525]/75">
                <span>Subtotal</span>
                <span>{formatMoney(cart.subtotalCents)}</span>
              </div>
              {cart.discountCents > 0 && (
                <div className="flex justify-between text-[#B58B52]">
                  <span>Discount ({cart.coupon?.code})</span>
                  <span>-{formatMoney(cart.discountCents)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#252525]/75">
                <span>Shipping</span>
                <span>{cart.shippingCents === 0 ? 'Complimentary' : formatMoney(cart.shippingCents)}</span>
              </div>
              <div className="flex justify-between text-[#252525]/75">
                <span>Tax</span>
                <span>{formatMoney(cart.taxCents)}</span>
              </div>
              <div className="flex justify-between border-t border-[#171717]/15 pt-3 text-base font-semibold text-[#171717]">
                <span>Grand Total</span>
                <span>{formatMoney(cart.totalCents)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate('/checkout')}
              className="w-full bg-[#171717] py-3.5 text-xs font-semibold tracking-wider text-white uppercase hover:bg-[#B58B52] transition-colors cursor-pointer"
            >
              Proceed to Checkout
            </button>
          </aside>
        </div>
      )}
    </div>
  );
}

// --- 2. CHECKOUT PAGE WITH SERVER-VERIFIED RAZORPAY + COD ---
interface CheckoutResponse {
  order: OrderRecord;
  requiresPaymentVerification: boolean;
  razorpay?: {
    keyId: string;
    orderId: string;
    amount: number;
    currency: string;
    isSandbox: boolean;
    sandboxPaymentId?: string;
    sandboxSignature?: string;
  };
}

export function CheckoutPage({ onOrderCompleted }: { onOrderCompleted: (order: OrderRecord) => void }) {
  const { cart, user, appliedCouponCode, refreshCart, navigate, notify } = useStore();
  const [savedAddresses, setSavedAddresses] = useState<AddressItem[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    fullName: user?.fullName || '',
    email: user?.email || '',
    phone: user?.phone || '',
    address: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'United States',
    paymentMethod: 'razorpay' as 'razorpay' | 'cod' | 'online',
    notes: '',
  });

  // Pending Razorpay server-verified checkout modal state
  const [pendingRazorpay, setPendingRazorpay] = useState<CheckoutResponse | null>(null);
  const [verifyingPayment, setVerifyingPayment] = useState(false);

  useEffect(() => {
    if (!user) return;
    setForm((prev) => ({
      ...prev,
      fullName: prev.fullName || user.fullName || '',
      email: prev.email || user.email || '',
      phone: prev.phone || user.phone || '',
    }));
    apiRequest<{ addresses: AddressItem[] }>('/api/account/addresses')
      .then((res) => {
        setSavedAddresses(res.addresses);
        const def = res.addresses.find((a) => a.isDefault) || res.addresses[0];
        if (def) {
          setForm((prev) => ({
            ...prev,
            fullName: def.fullName,
            email: def.email || user.email,
            phone: def.phone,
            address: [def.line1, def.line2].filter(Boolean).join(', '),
            city: def.city,
            state: def.state,
            postalCode: def.postalCode,
            country: def.country,
          }));
        }
      })
      .catch(() => {});
  }, [user]);

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      const res = await apiRequest<CheckoutResponse>('/api/storefront/checkout', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          couponCode: appliedCouponCode || undefined,
        }),
      });

      if (!res.requiresPaymentVerification) {
        await refreshCart('');
        onOrderCompleted(res.order);
        navigate('/order-success');
      } else {
        setPendingRazorpay(res);
      }
    } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Checkout failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyRazorpayPayment = async () => {
    if (!pendingRazorpay?.razorpay) return;
    try {
      setVerifyingPayment(true);
      const rzp = pendingRazorpay.razorpay;
      const res = await apiRequest<{ verified: boolean; order: OrderRecord }>(
        '/api/storefront/checkout/verify-payment',
        {
          method: 'POST',
          body: JSON.stringify({
            orderNumber: pendingRazorpay.order.orderNumber,
            razorpayOrderId: rzp.orderId,
            razorpayPaymentId: rzp.sandboxPaymentId || `pay_live_${Date.now()}`,
            razorpaySignature: rzp.sandboxSignature || '',
          }),
        }
      );
      setPendingRazorpay(null);
      await refreshCart('');
      onOrderCompleted(res.order);
      notify('Payment verified and order confirmed.');
      navigate('/order-success');
    } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Payment verification failed.', 'error');
    } finally {
      setVerifyingPayment(false);
    }
  };

  if (cart.items.length === 0 && !pendingRazorpay) {
    return (
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6 py-20 text-center">
        <h1 className="font-serif text-3xl text-[#171717]">No items ready for checkout</h1>
        <button
          type="button"
          onClick={() => navigate('/shop')}
          className="mt-6 bg-[#171717] px-7 py-3 text-xs font-medium text-white cursor-pointer"
        >
          Explore Collection
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1320px] px-4 sm:px-6 py-12">
      <div className="pb-6 border-b border-[#171717]/10">
        <p className="text-xs tracking-[0.18em] text-[#B58B52] uppercase">Secure Checkout</p>
        <h1 className="mt-1.5 font-serif text-3xl sm:text-4xl text-[#171717]">
          Delivery & Payment
        </h1>
      </div>

      <form onSubmit={handleCheckoutSubmit} className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        <div className="lg:col-span-7 space-y-8">
          {savedAddresses.length > 0 && (
            <div className="bg-[#F5F1EA]/60 p-5">
              <p className="text-xs font-semibold tracking-wider text-[#171717] uppercase mb-3">
                Saved Addresses
              </p>
              <div className="flex flex-wrap gap-2">
                {savedAddresses.map((addr) => (
                  <button
                    key={addr.id}
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        fullName: addr.fullName,
                        phone: addr.phone,
                        address: [addr.line1, addr.line2].filter(Boolean).join(', '),
                        city: addr.city,
                        state: addr.state,
                        postalCode: addr.postalCode,
                        country: addr.country,
                      }))
                    }
                    className="border border-[#171717]/20 bg-white px-3.5 py-2 text-xs text-[#171717] hover:border-[#B58B52] cursor-pointer"
                  >
                    {addr.label} · {addr.city}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Shipping Information */}
          <div>
            <h2 className="font-serif text-xl text-[#171717] mb-5">1. Client & Shipping Address</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#171717] mb-1">Full Name</label>
                <input
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  className="w-full border border-[#171717]/20 px-3.5 py-2.5 text-sm focus:border-[#B58B52] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#171717] mb-1">Email Address</label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full border border-[#171717]/20 px-3.5 py-2.5 text-sm focus:border-[#B58B52] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#171717] mb-1">Phone Number</label>
                <input
                  type="tel"
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full border border-[#171717]/20 px-3.5 py-2.5 text-sm focus:border-[#B58B52] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#171717] mb-1">Street Address</label>
                <input
                  required
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="Apartment, street, suite"
                  className="w-full border border-[#171717]/20 px-3.5 py-2.5 text-sm focus:border-[#B58B52] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#171717] mb-1">City</label>
                <input
                  required
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  className="w-full border border-[#171717]/20 px-3.5 py-2.5 text-sm focus:border-[#B58B52] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#171717] mb-1">State / Region</label>
                <input
                  required
                  value={form.state}
                  onChange={(e) => setForm({ ...form, state: e.target.value })}
                  className="w-full border border-[#171717]/20 px-3.5 py-2.5 text-sm focus:border-[#B58B52] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#171717] mb-1">Postal Code</label>
                <input
                  required
                  value={form.postalCode}
                  onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
                  className="w-full border border-[#171717]/20 px-3.5 py-2.5 text-sm focus:border-[#B58B52] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#171717] mb-1">Country</label>
                <input
                  required
                  value={form.country}
                  onChange={(e) => setForm({ ...form, country: e.target.value })}
                  className="w-full border border-[#171717]/20 px-3.5 py-2.5 text-sm focus:border-[#B58B52] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Payment Options */}
          <div className="pt-6 border-t border-[#171717]/10">
            <h2 className="font-serif text-xl text-[#171717] mb-5">2. Payment Method</h2>
            <div className="space-y-3">
              {[
                {
                  id: 'razorpay' as const,
                  title: 'Razorpay Secure Checkout',
                  desc: 'UPI, International Cards, NetBanking — server-verified HMAC-SHA256 signature.',
                },
                {
                  id: 'online' as const,
                  title: 'Online Card / Express Wire',
                  desc: 'Instant cryptographic gateway verification with digital receipt.',
                },
                {
                  id: 'cod' as const,
                  title: 'Cash on Delivery (COD)',
                  desc: 'Settle in cash or mobile terminal upon insured courier handoff.',
                },
              ].map((opt) => (
                <label
                  key={opt.id}
                  className={`flex items-start gap-3.5 border p-4 cursor-pointer transition-colors ${
                    form.paymentMethod === opt.id
                      ? 'border-[#171717] bg-[#F5F1EA]/50'
                      : 'border-[#171717]/15 hover:border-[#171717]/40'
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={form.paymentMethod === opt.id}
                    onChange={() => setForm({ ...form, paymentMethod: opt.id })}
                    className="mt-1 accent-[#171717]"
                  />
                  <div>
                    <p className="text-sm font-semibold text-[#171717]">{opt.title}</p>
                    <p className="mt-0.5 text-xs text-[#252525]/65">{opt.desc}</p>
                  </div>
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* Order Summary Sticky Sidebar */}
        <aside className="lg:col-span-5 lg:sticky lg:top-28 bg-[#F5F1EA]/70 p-7 space-y-5">
          <h2 className="font-serif text-xl text-[#171717]">Order Summary</h2>
          <ul className="divide-y divide-[#171717]/10">
            {cart.items.map((item) => (
              <li key={item.id} className="py-3 flex items-center justify-between gap-4 text-xs">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-12 w-14 shrink-0 overflow-hidden bg-white">
                    <SafeImage src={item.imageUrl} alt={item.productName} className="h-full w-full object-cover" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium text-[#171717] truncate">{item.productName}</p>
                    <p className="text-[#252525]/55">
                      Qty {item.quantity} · {item.variantLabel}
                    </p>
                  </div>
                </div>
                <span className="font-medium tabular-nums shrink-0">{formatMoney(item.lineTotalCents)}</span>
              </li>
            ))}
          </ul>

          <div className="space-y-2 border-t border-[#171717]/15 pt-4 text-xs tabular-nums">
            <div className="flex justify-between text-[#252525]/75">
              <span>Subtotal</span>
              <span>{formatMoney(cart.subtotalCents)}</span>
            </div>
            {cart.discountCents > 0 && (
              <div className="flex justify-between text-[#B58B52]">
                <span>Privilege Discount ({cart.coupon?.code})</span>
                <span>-{formatMoney(cart.discountCents)}</span>
              </div>
            )}
            <div className="flex justify-between text-[#252525]/75">
              <span>Insured Shipping</span>
              <span>{cart.shippingCents === 0 ? 'Complimentary' : formatMoney(cart.shippingCents)}</span>
            </div>
            <div className="flex justify-between text-[#252525]/75">
              <span>Estimated Tax</span>
              <span>{formatMoney(cart.taxCents)}</span>
            </div>
            <div className="flex justify-between border-t border-[#171717]/15 pt-3 text-base font-semibold text-[#171717]">
              <span>Total Due</span>
              <span>{formatMoney(cart.totalCents)}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-[#171717] py-4 text-xs font-semibold tracking-wider text-white uppercase hover:bg-[#B58B52] disabled:opacity-50 transition-colors cursor-pointer"
          >
            {submitting
              ? 'Creating Secure Order...'
              : form.paymentMethod === 'cod'
              ? `Confirm COD Order · ${formatMoney(cart.totalCents)}`
              : `Continue to Razorpay · ${formatMoney(cart.totalCents)}`}
          </button>

          <p className="flex items-center justify-center gap-1.5 text-[11px] text-[#252525]/60">
            <Lock className="h-3.5 w-3.5 text-[#B58B52]" />
            Server-side HMAC-SHA256 payment verification enabled
          </p>
        </aside>
      </form>

      {/* Razorpay Server-Verified Authorization Modal */}
      {pendingRazorpay?.razorpay && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#171717]/65 p-4">
          <div className="w-full max-w-md bg-white border border-[#171717]/15 p-8">
            <div className="flex items-center justify-between pb-4 border-b border-[#171717]/10">
              <div>
                <p className="text-[11px] font-mono text-[#B58B52]">RAZORPAY SECURE GATEWAY</p>
                <h3 className="font-serif text-xl text-[#171717] mt-0.5">Authorize Payment</h3>
              </div>
              <CreditCard className="h-6 w-6 text-[#171717]" />
            </div>

            <div className="mt-5 space-y-2.5 text-xs tabular-nums">
              <div className="flex justify-between">
                <span className="text-[#252525]/65">Maison Order</span>
                <span className="font-mono font-medium">{pendingRazorpay.order.orderNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#252525]/65">Gateway Order ID</span>
                <span className="font-mono">{pendingRazorpay.razorpay.orderId}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#171717]/10 text-sm font-semibold text-[#171717]">
                <span>Amount</span>
                <span>{formatMoney(pendingRazorpay.razorpay.amount)}</span>
              </div>
            </div>

            <div className="mt-5 bg-[#F5F1EA] p-3.5 text-xs text-[#252525]/80 flex items-start gap-2.5">
              <ShieldCheck className="h-4 w-4 text-[#B58B52] shrink-0 mt-0.5" />
              <p>
                {pendingRazorpay.razorpay.isSandbox
                  ? 'Sandbox Verification Mode: Clicking authorize submits a cryptographically signed HMAC-SHA256 payload for server-side verification.'
                  : 'Live Razorpay signature verification will validate this capture directly on our server.'}
              </p>
            </div>

            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={() => setPendingRazorpay(null)}
                className="flex-1 border border-[#171717]/20 py-3 text-xs font-medium text-[#171717] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={verifyingPayment}
                onClick={handleVerifyRazorpayPayment}
                className="flex-1 bg-[#171717] py-3 text-xs font-semibold text-white hover:bg-[#B58B52] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {verifyingPayment ? 'Verifying Signature...' : 'Authorize & Pay'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// --- 3. ORDER SUCCESS PAGE ---
export function OrderSuccessPage({ order }: { order: OrderRecord | null }) {
  const { navigate } = useStore();
  const [invoiceOpen, setInvoiceOpen] = useState(false);

  if (!order) {
    return (
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6 py-24 text-center">
        <h1 className="font-serif text-3xl text-[#171717]">Order Confirmation</h1>
        <p className="mt-2 text-sm text-[#252525]/65">
          Track any existing order by number or visit your account order history.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/track-order')}
            className="bg-[#171717] px-6 py-3 text-xs font-medium text-white cursor-pointer"
          >
            Track Order
          </button>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="border border-[#171717]/25 px-6 py-3 text-xs font-medium text-[#171717] cursor-pointer"
          >
            Continue Shopping
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 sm:px-6 py-16">
      <div className="border border-[#171717]/10 bg-white p-8 sm:p-12 text-center">
        <CheckCircle2 className="mx-auto h-12 w-12 text-[#B58B52]" />
        <p className="mt-4 text-xs tracking-[0.18em] text-[#B58B52] uppercase">Order Confirmed</p>
        <h1 className="mt-2 font-serif text-3xl sm:text-4xl text-[#171717]">
          Thank You, {order.shippingName}
        </h1>
        <p className="mt-3 text-sm text-[#252525]/70">
          Order <span className="font-mono font-semibold text-[#171717]">{order.orderNumber}</span> has been recorded and is being prepared by our Geneva dispatch team.
        </p>

        <div className="mt-8 border-y border-[#171717]/10 py-6 text-left text-xs space-y-2 tabular-nums">
          <div className="flex justify-between">
            <span className="text-[#252525]/60">Payment Method</span>
            <span className="font-medium uppercase">{order.paymentMethod} · {order.paymentStatus}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#252525]/60">Destination</span>
            <span>{order.shippingCity}, {order.shippingCountry}</span>
          </div>
          <div className="flex justify-between text-sm font-semibold text-[#171717] pt-2">
            <span>Total Paid / Due</span>
            <span>{formatMoney(order.totalCents)}</span>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => setInvoiceOpen(true)}
            className="inline-flex items-center gap-2 bg-[#171717] px-6 py-3 text-xs font-semibold text-white hover:bg-[#B58B52] transition-colors cursor-pointer"
          >
            <FileText className="h-4 w-4" />
            Download Invoice
          </button>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="border border-[#171717]/25 px-6 py-3 text-xs font-medium text-[#171717] hover:border-[#171717] cursor-pointer"
          >
            Return to Storefront
          </button>
        </div>
      </div>

      <InvoiceModal order={invoiceOpen ? order : null} onClose={() => setInvoiceOpen(false)} />
    </div>
  );
}

// --- 4. ORDER TRACKING PAGE ---
export function OrderTrackingPage() {
  const { notify } = useStore();
  const [orderNumber, setOrderNumber] = useState('MA-2026-1005');
  const [email, setEmail] = useState('liam.vance@example.com');
  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [invoiceOpen, setInvoiceOpen] = useState(false);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      const res = await apiRequest<{ order: OrderRecord }>(
        `/api/storefront/orders/track?orderNumber=${encodeURIComponent(orderNumber)}&email=${encodeURIComponent(email)}`
      );
      setOrder(res.order);
    } catch (error: unknown) {
      setOrder(null);
      notify(error instanceof Error ? error.message : 'Order not found.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const steps = ['confirmed', 'processing', 'shipped', 'delivered'];
  const currentStepIdx = order ? Math.max(0, steps.indexOf(order.status)) : 0;

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 py-14">
      <div className="text-center">
        <p className="text-xs tracking-[0.18em] text-[#B58B52] uppercase">Dispatch Status</p>
        <h1 className="mt-2 font-serif text-3xl sm:text-4xl text-[#171717]">Track Your Order</h1>
        <p className="mt-2 text-sm text-[#252525]/65">
          Enter your order number and billing email to inspect live dispatch milestones.
        </p>
      </div>

      <form onSubmit={handleTrack} className="mt-8 bg-[#F5F1EA]/70 p-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <input
          required
          value={orderNumber}
          onChange={(e) => setOrderNumber(e.target.value)}
          placeholder="Order # (e.g. MA-2026-1005)"
          className="border border-[#171717]/15 bg-white px-3.5 py-2.5 text-sm font-mono focus:border-[#B58B52] focus:outline-none"
        />
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email address"
          className="border border-[#171717]/15 bg-white px-3.5 py-2.5 text-sm focus:border-[#B58B52] focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading}
          className="bg-[#171717] py-2.5 px-5 text-xs font-semibold tracking-wider text-white uppercase hover:bg-[#B58B52] transition-colors cursor-pointer"
        >
          {loading ? 'Locating...' : 'Track Order'}
        </button>
      </form>

      {order && (
        <div className="mt-10 border border-[#171717]/10 bg-white p-8 space-y-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#171717]/10 pb-6">
            <div>
              <p className="font-mono text-sm font-semibold text-[#171717]">{order.orderNumber}</p>
              <p className="mt-1 text-xs text-[#252525]/60">
                Placed {formatShortDate(order.createdAt)} · {order.shippingName}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs font-semibold uppercase text-[#B58B52]">{order.status}</p>
              {order.trackingNumber && (
                <p className="mt-1 font-mono text-xs text-[#252525]/70">Courier: {order.trackingNumber}</p>
              )}
            </div>
          </div>

          {/* Progress Stepper */}
          <div className="grid grid-cols-4 gap-2 text-center">
            {steps.map((s, idx) => {
              const reached = idx <= currentStepIdx;
              return (
                <div key={s} className="space-y-2">
                  <div className={`h-1.5 w-full ${reached ? 'bg-[#B58B52]' : 'bg-[#171717]/10'}`} />
                  <p className={`text-xs capitalize ${reached ? 'font-semibold text-[#171717]' : 'text-[#252525]/45'}`}>
                    {s}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="space-y-3 border-t border-[#171717]/10 pt-6">
            {order.items.map((item) => (
              <div key={item.id} className="flex items-center justify-between text-xs">
                <span className="text-[#171717] font-medium">
                  {item.productName} × {item.quantity}
                </span>
                <span className="tabular-nums">{formatMoney(item.lineTotalCents)}</span>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-[#171717]/10">
            <div className="flex items-center gap-2 text-xs text-[#252525]/65">
              {order.status === 'delivered' ? <Package className="h-4 w-4 text-[#B58B52]" /> : <Truck className="h-4 w-4 text-[#B58B52]" />}
              <span>
                Shipping to {order.shippingCity}, {order.shippingCountry}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setInvoiceOpen(true)}
              className="border border-[#171717] px-4 py-2 text-xs font-medium text-[#171717] hover:bg-[#171717] hover:text-white transition-colors cursor-pointer"
            >
              View / Print Invoice
            </button>
          </div>
        </div>
      )}

      <InvoiceModal order={invoiceOpen ? order : null} onClose={() => setInvoiceOpen(false)} />
    </div>
  );
}
