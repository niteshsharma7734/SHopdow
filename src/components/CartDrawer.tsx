import React, { useState } from 'react';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatMoney } from '../lib/format';
import { SafeImage } from './SafeImage';

export function CartDrawer() {
  const {
    cart,
    cartDrawerOpen,
    setCartDrawerOpen,
    updateCartItemQty,
    removeCartItem,
    applyCoupon,
    navigate,
    notify,
  } = useStore();

  const [couponInput, setCouponInput] = useState('');
  const [applying, setApplying] = useState(false);

  if (!cartDrawerOpen) return null;

  const remainingForFreeShipping = Math.max(
    0,
    cart.freeShippingThresholdCents - (cart.subtotalCents - cart.discountCents)
  );

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    try {
      setApplying(true);
      await applyCoupon(couponInput.trim());
      setCouponInput('');
    } catch (error: unknown) {
      notify(error instanceof Error ? error.message : 'Invalid coupon code.', 'error');
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-[#171717]/45 backdrop-blur-[1px]"
        onClick={() => setCartDrawerOpen(false)}
      />

      <aside className="relative z-10 flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#171717]/10 px-6 py-5">
          <div>
            <h2 className="font-serif text-xl text-[#171717]">Shopping Bag</h2>
            <p className="text-xs text-[#252525]/60 tabular-nums">
              {cart.itemCount} {cart.itemCount === 1 ? 'item' : 'items'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCartDrawerOpen(false)}
            aria-label="Close shopping bag"
            className="p-2 text-[#171717]/70 hover:text-[#171717] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Free shipping indicator */}
        {cart.items.length > 0 && (
          <div className="bg-[#F5F1EA] px-6 py-3 text-xs text-[#252525]">
            {remainingForFreeShipping === 0 ? (
              <p className="font-medium text-[#171717]">
                Your order qualifies for complimentary insured express delivery.
              </p>
            ) : (
              <p>
                Add <span className="font-semibold tabular-nums">{formatMoney(remainingForFreeShipping)}</span> more for complimentary insured shipping.
              </p>
            )}
          </div>
        )}

        {/* Line items */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {cart.items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center py-12">
              <ShoppingBag className="h-10 w-10 text-[#171717]/25 mb-4" />
              <p className="font-serif text-lg text-[#171717]">Your bag is empty</p>
              <p className="mt-1.5 text-sm text-[#252525]/60 max-w-xs">
                Explore our seasonal edit of Swiss timepieces, Grasse extraits, and artisanal leathercraft.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCartDrawerOpen(false);
                  navigate('/shop');
                }}
                className="mt-6 bg-[#171717] px-6 py-3 text-xs font-medium text-white hover:bg-[#B58B52] transition-colors cursor-pointer"
              >
                Explore Collection
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#171717]/10">
              {cart.items.map((item) => (
                <li key={item.id} className="flex gap-4 py-4 first:pt-0">
                  <button
                    type="button"
                    onClick={() => {
                      setCartDrawerOpen(false);
                      navigate(`/product/${item.productSlug}`);
                    }}
                    className="h-20 w-24 shrink-0 overflow-hidden bg-[#F5F1EA] cursor-pointer"
                  >
                    <SafeImage src={item.imageUrl} alt={item.productName} className="h-full w-full object-cover" />
                  </button>

                  <div className="flex flex-1 flex-col justify-between min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#171717] truncate">{item.productName}</p>
                        <p className="text-xs text-[#252525]/55 truncate">{item.variantLabel}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeCartItem(item.id)}
                        aria-label={`Remove ${item.productName}`}
                        className="p-1 text-[#252525]/45 hover:text-[#171717] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <div className="inline-flex items-center border border-[#171717]/15">
                        <button
                          type="button"
                          onClick={() => updateCartItemQty(item.id, item.quantity - 1)}
                          aria-label="Decrease quantity"
                          className="h-7 w-7 flex items-center justify-center text-[#171717] hover:bg-[#F5F1EA] cursor-pointer"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-8 text-center text-xs font-mono tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCartItemQty(item.id, item.quantity + 1)}
                          aria-label="Increase quantity"
                          className="h-7 w-7 flex items-center justify-center text-[#171717] hover:bg-[#F5F1EA] cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <span className="text-sm font-semibold text-[#171717] tabular-nums">
                        {formatMoney(item.lineTotalCents)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Summary & Actions */}
        {cart.items.length > 0 && (
          <div className="border-t border-[#171717]/10 bg-[#F5F1EA]/50 px-6 py-5 space-y-4">
            <form onSubmit={handleApplyCoupon} className="flex gap-2">
              <input
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value)}
                placeholder="Coupon code (e.g. AURELIA15)"
                className="flex-1 border border-[#171717]/15 bg-white px-3 py-2 text-xs text-[#171717] focus:border-[#B58B52] focus:outline-none"
              />
              <button
                type="submit"
                disabled={applying}
                className="border border-[#171717] px-4 py-2 text-xs font-medium text-[#171717] hover:bg-[#171717] hover:text-white transition-colors cursor-pointer"
              >
                Apply
              </button>
            </form>

            <div className="space-y-1.5 text-xs tabular-nums">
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
                <span>Estimated Tax</span>
                <span>{formatMoney(cart.taxCents)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#171717]/10 text-sm font-semibold text-[#171717]">
                <span>Total</span>
                <span>{formatMoney(cart.totalCents)}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setCartDrawerOpen(false);
                  navigate('/cart');
                }}
                className="border border-[#171717]/25 bg-white py-3 text-xs font-medium text-[#171717] hover:border-[#171717] transition-colors cursor-pointer"
              >
                View Full Bag
              </button>
              <button
                type="button"
                onClick={() => {
                  setCartDrawerOpen(false);
                  navigate('/checkout');
                }}
                className="bg-[#171717] py-3 text-xs font-medium text-white hover:bg-[#B58B52] transition-colors cursor-pointer"
              >
                Checkout
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
