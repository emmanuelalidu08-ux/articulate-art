import { Link, useLocation, useParams } from 'react-router-dom';
import { CheckCircle2, Printer, ArrowRight } from 'lucide-react';
import { formatNaira, formatTimestamp } from '../lib/utils';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import type { Order } from '../types';
import { SafeImage } from '../components/SafeImage';

export function OrderConfirmationPage() {
  const { orderNumber } = useParams<{ orderNumber: string }>();
  const location = useLocation();
  useDocumentTitle(`Order ${orderNumber || 'Confirmed'}`, 'Thank you for collecting with Articulate Art.');

  let order: Order | null = (location.state as { order?: Order } | null)?.order || null;
  if (!order && orderNumber) {
    try {
      const saved = sessionStorage.getItem(`articulate_receipt_${orderNumber}`);
      if (saved) order = JSON.parse(saved) as Order;
    } catch {
      // Ignore storage read error
    }
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
      <div className="bg-white border border-[#E6DFD5] rounded-2xl p-8 sm:p-10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-8 border-b border-[#F2EDE6]">
          <div className="flex items-start gap-3.5">
            <CheckCircle2 className="w-8 h-8 text-[#2D6A4F] shrink-0 mt-0.5" />
            <div>
              <p className="text-xs uppercase tracking-[0.14em] text-[#B4532A] font-medium">
                Order Confirmed
              </p>
              <h1 className="font-serif text-3xl sm:text-4xl text-[#1C1917] mt-1">
                Thank you{order ? `, ${order.customerName.split(' ')[0]}` : ''}
              </h1>
              <p className="text-sm text-[#57534E] mt-1">
                Order Reference:{' '}
                <span className="font-mono font-semibold text-[#1C1917]">{orderNumber}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="no-print inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#D6CFC5] text-xs font-medium text-[#1C1917] hover:bg-[#FAF8F5] self-start"
          >
            <Printer className="w-4 h-4" />
            Print Receipt
          </button>
        </div>

        {order ? (
          <div className="mt-8 space-y-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm bg-[#FAF8F5] border border-[#E6DFD5] rounded-xl p-5">
              <div>
                <p className="text-xs uppercase tracking-wider text-[#78716C] mb-1">Delivery Address</p>
                <p className="font-medium text-[#1C1917]">{order.customerName}</p>
                <p className="text-[#57534E]">{order.deliveryAddress}</p>
                <p className="text-[#57534E]">
                  {order.city}, {order.state}
                </p>
                <p className="text-[#57534E] mt-1">{order.customerPhone}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wider text-[#78716C] mb-1">Payment Summary</p>
                <p className="text-[#1C1917]">
                  Method: <span className="font-medium">{order.paymentMethod}</span>
                </p>
                <p className="text-[#1C1917]">
                  Payment Status: <span className="font-medium">{order.paymentStatus}</span>
                </p>
                <p className="text-[#57534E] mt-1">Date: {formatTimestamp(order.createdAt)}</p>
                {order.paymentReference && (
                  <p className="text-xs font-mono text-[#78716C] mt-1">Ref: {order.paymentReference}</p>
                )}
              </div>
            </div>

            <div className="divide-y divide-[#F2EDE6]">
              {order.items.map((item, idx) => (
                <div key={`${item.productId}-${idx}`} className="py-4 flex items-center gap-4">
                  <div className="w-14 h-18 rounded-lg overflow-hidden bg-[#F2EDE6] shrink-0">
                    <SafeImage
                      src={item.image}
                      alt={`${item.name} in ${item.colorName}`}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-[#1C1917]">{item.name}</p>
                    <p className="text-xs text-[#78716C] mt-0.5">
                      {item.colorName} · {item.sizeLabel} · Qty {item.quantity}
                    </p>
                  </div>
                  <span className="text-sm font-mono tabular-nums font-medium text-[#1C1917]">
                    {formatNaira(item.unitPrice * item.quantity)}
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-4 border-t border-[#E6DFD5] space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-[#57534E]">Subtotal</span>
                <span className="font-mono tabular-nums">{formatNaira(order.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#57534E]">Delivery ({order.state})</span>
                <span className="font-mono tabular-nums">
                  {order.deliveryFee === 0 ? 'Free' : formatNaira(order.deliveryFee)}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#F2EDE6] text-base font-semibold">
                <span>Total</span>
                <span className="font-mono tabular-nums">{formatNaira(order.total)}</span>
              </div>
            </div>
          </div>
        ) : (
          <p className="mt-6 text-sm text-[#57534E]">
            Your order <span className="font-mono font-medium text-[#1C1917]">{orderNumber}</span> has been recorded with our Lagos studio and is being prepared for dispatch.
          </p>
        )}

        <div className="mt-10 pt-6 border-t border-[#F2EDE6] flex justify-between items-center no-print">
          <Link
            to="/shop"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#1C1917] text-white text-sm font-medium hover:bg-[#B4532A] transition-colors"
          >
            Continue Exploring Prints
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
