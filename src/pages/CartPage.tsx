import { Link } from 'react-router-dom';
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';
import { formatNaira } from '../lib/utils';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { SafeImage } from '../components/SafeImage';

export function CartPage() {
  useDocumentTitle('Your Bag', 'Review selected prints, sizes, and colour variants before checkout.');

  const { items, updateQuantity, removeItem, subtotal, itemCount } = useCart();
  const { settings } = useStore();

  const threshold = settings.freeDeliveryThreshold || 100000;
  const remaining = Math.max(0, threshold - subtotal);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
      <div className="border-b border-[#E6DFD5] pb-6 mb-10 flex items-end justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.14em] text-[#B4532A] font-medium mb-1">
            Order Review
          </p>
          <h1 className="font-serif text-4xl text-[#1C1917]">Shopping Bag ({itemCount})</h1>
        </div>
        <Link to="/shop" className="text-sm font-medium text-[#57534E] hover:text-[#1C1917]">
          Continue Shopping
        </Link>
      </div>

      {items.length === 0 ? (
        <div className="bg-white border border-[#E6DFD5] rounded-2xl p-12 text-center max-w-lg mx-auto">
          <div className="w-14 h-14 rounded-full bg-[#F2EDE6] flex items-center justify-center mx-auto mb-4">
            <ShoppingBag className="w-6 h-6 text-[#78716C]" />
          </div>
          <h2 className="font-serif text-2xl text-[#1C1917] mb-2">Your bag is currently empty</h2>
          <p className="text-sm text-[#57534E] mb-6">
            Explore our printed African art and cartoon art collections to begin curating your space.
          </p>
          <Link
            to="/shop"
            className="inline-flex items-center gap-2 px-6 py-3 bg-[#1C1917] text-white text-sm font-medium rounded-lg hover:bg-[#B4532A] transition-colors"
          >
            Browse Gallery
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-8 bg-white border border-[#E6DFD5] rounded-2xl divide-y divide-[#F2EDE6]">
            {items.map((item) => (
              <div key={item.cartKey} className="p-6 flex flex-col sm:flex-row gap-5">
                <Link
                  to={`/product/${item.productId}`}
                  className="w-28 h-36 rounded-xl overflow-hidden bg-[#F2EDE6] shrink-0"
                >
                  <SafeImage
                    src={item.image}
                    alt={`${item.name} in ${item.colorName}`}
                    className="w-full h-full object-cover"
                  />
                </Link>

                <div className="flex-1 flex flex-col justify-between">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs text-[#78716C] mb-1">{item.category}</p>
                      <Link
                        to={`/product/${item.productId}`}
                        className="font-serif text-2xl text-[#1C1917] hover:text-[#B4532A]"
                      >
                        {item.name}
                      </Link>
                      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-[#57534E]">
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-black/15"
                            style={{ backgroundColor: item.colorHex }}
                          />
                          {item.colorName}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{item.sizeLabel}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeItem(item.cartKey)}
                      className="text-[#78716C] hover:text-[#B43C2A] p-1.5 transition-colors"
                      aria-label={`Remove ${item.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="mt-5 flex items-center justify-between">
                    <div className="inline-flex items-center border border-[#D6CFC5] rounded-lg bg-[#FAF8F5]">
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.cartKey, item.quantity - 1)}
                        className="p-2 text-[#57534E] hover:text-[#1C1917]"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="px-3 text-sm font-mono tabular-nums text-[#1C1917]">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.cartKey, item.quantity + 1)}
                        disabled={item.quantity >= item.maxStock}
                        className="p-2 text-[#57534E] hover:text-[#1C1917] disabled:opacity-35"
                        aria-label="Increase quantity"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="text-right font-mono tabular-nums">
                      <p className="text-base font-semibold text-[#1C1917]">
                        {formatNaira(item.unitPrice * item.quantity)}
                      </p>
                      <p className="text-xs text-[#78716C]">{formatNaira(item.unitPrice)} each</p>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <aside className="lg:col-span-4 bg-white border border-[#E6DFD5] rounded-2xl p-6 sm:p-7 space-y-5 lg:sticky lg:top-24">
            <h2 className="font-serif text-2xl text-[#1C1917]">Order Summary</h2>

            <div className="space-y-3 text-sm border-b border-[#F2EDE6] pb-4">
              <div className="flex justify-between">
                <span className="text-[#57534E]">Subtotal</span>
                <span className="font-mono tabular-nums font-medium text-[#1C1917]">
                  {formatNaira(subtotal)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#57534E]">Delivery</span>
                <span className="text-[#78716C]">Calculated at checkout</span>
              </div>
            </div>

            {threshold > 0 && (
              <p className="text-xs text-[#57534E] bg-[#FAF8F5] border border-[#E6DFD5] rounded-lg p-3">
                {remaining === 0
                  ? 'Your order qualifies for free nationwide delivery.'
                  : `Add ${formatNaira(remaining)} more to unlock free delivery.`}
              </p>
            )}

            <Link
              to="/checkout"
              className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-lg bg-[#B4532A] text-white text-sm font-medium hover:bg-[#96421F] transition-colors"
            >
              <span>Proceed to Checkout</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </aside>
        </div>
      )}
    </div>
  );
}
