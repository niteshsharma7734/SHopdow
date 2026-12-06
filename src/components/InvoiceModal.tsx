import React from 'react';
import { Printer, X } from 'lucide-react';
import { formatMoney, formatShortDate } from '../lib/format';
import type { OrderRecord } from '../types/store';

interface InvoiceModalProps {
  order: OrderRecord | null;
  onClose: () => void;
}

export function InvoiceModal({ order, onClose }: InvoiceModalProps) {
  if (!order) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#171717]/60 p-4 overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-white border border-[#171717]/15 p-8 my-8">
        <div className="no-print flex items-center justify-between pb-6 mb-6 border-b border-[#171717]/10">
          <span className="text-xs font-medium tracking-wide text-[#252525]/60">
            Official Tax Invoice · INV-{order.orderNumber}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 bg-[#171717] px-4 py-2 text-xs font-medium text-white hover:bg-[#B58B52] transition-colors cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close invoice"
              className="p-2 text-[#171717]/60 hover:text-[#171717] cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-start justify-between gap-6">
          <div>
            <h2 className="font-serif text-2xl text-[#171717]">Maison Aurelia</h2>
            <p className="mt-1 text-xs text-[#252525]/65">
              Rue du Rhone 42, 1204 Geneva, Switzerland
            </p>
            <p className="text-xs text-[#252525]/65">concierge@maisonaurelia.com</p>
          </div>
          <div className="text-right text-xs text-[#252525]/70 tabular-nums">
            <p className="font-mono text-sm font-medium text-[#171717]">INV-{order.orderNumber}</p>
            <p className="mt-1">Issued: {formatShortDate(order.createdAt)}</p>
            <p>Payment: {order.paymentMethod.toUpperCase()} · {order.paymentStatus}</p>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-6 py-5 border-y border-[#171717]/10 text-xs">
          <div>
            <p className="font-medium text-[#171717]">Billed & Shipped To</p>
            <p className="mt-1.5 text-[#252525]/80">{order.shippingName}</p>
            <p className="text-[#252525]/70">{order.shippingAddress}</p>
            <p className="text-[#252525]/70">
              {order.shippingCity}, {order.shippingState} {order.shippingPostalCode}
            </p>
            <p className="text-[#252525]/70">{order.shippingCountry}</p>
          </div>
          <div className="sm:text-right">
            <p className="font-medium text-[#171717]">Order Status</p>
            <p className="mt-1.5 capitalize text-[#252525]/80">{order.status}</p>
            <p className="text-[#252525]/70">{order.shippingEmail}</p>
            <p className="text-[#252525]/70">{order.shippingPhone}</p>
            {order.trackingNumber && (
              <p className="mt-1 font-mono text-[#B58B52]">Tracking: {order.trackingNumber}</p>
            )}
          </div>
        </div>

        <table className="mt-6 w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#171717]/15 text-[#252525]/60">
              <th className="py-2 font-medium">Item</th>
              <th className="py-2 font-medium text-right">Qty</th>
              <th className="py-2 font-medium text-right">Unit Price</th>
              <th className="py-2 font-medium text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#171717]/8">
            {order.items.map((item) => (
              <tr key={item.id}>
                <td className="py-3">
                  <p className="font-medium text-[#171717]">{item.productName}</p>
                  {item.variantLabel && (
                    <p className="text-[11px] text-[#252525]/55">{item.variantLabel}</p>
                  )}
                </td>
                <td className="py-3 text-right tabular-nums">{item.quantity}</td>
                <td className="py-3 text-right tabular-nums">{formatMoney(item.unitPriceCents)}</td>
                <td className="py-3 text-right font-medium tabular-nums">
                  {formatMoney(item.lineTotalCents)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-6 ml-auto max-w-xs space-y-2 border-t border-[#171717]/15 pt-4 text-xs tabular-nums">
          <div className="flex justify-between text-[#252525]/75">
            <span>Subtotal</span>
            <span>{formatMoney(order.subtotalCents)}</span>
          </div>
          {order.discountCents > 0 && (
            <div className="flex justify-between text-[#B58B52]">
              <span>Discount {order.couponCode ? `(${order.couponCode})` : ''}</span>
              <span>-{formatMoney(order.discountCents)}</span>
            </div>
          )}
          <div className="flex justify-between text-[#252525]/75">
            <span>Shipping</span>
            <span>{order.shippingCents === 0 ? 'Complimentary' : formatMoney(order.shippingCents)}</span>
          </div>
          <div className="flex justify-between text-[#252525]/75">
            <span>Tax</span>
            <span>{formatMoney(order.taxCents)}</span>
          </div>
          <div className="flex justify-between border-t border-[#171717]/15 pt-2 text-sm font-semibold text-[#171717]">
            <span>Grand Total</span>
            <span>{formatMoney(order.totalCents)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
