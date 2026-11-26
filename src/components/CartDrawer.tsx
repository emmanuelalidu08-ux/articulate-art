import { Link } from 'react-router-dom';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';
import { formatNaira } from '../lib/utils';
import { SafeImage } from './SafeImage';

export function CartDrawer() {
  const { items, isDrawerOpen, closeDrawer, updateQuantity, removeItem, subtotal, itemCount } = useCart();
  const { settings } = useStore();

  if (!isDrawerOpen) return null;

  const threshold = settings.freeDeliveryThreshold || 100000;
  const remaining = Math.max(0, threshold - subtotal);
  const progress = Math.min(100, (subtotal / threshold) * 100);

  return (
    <div className="fixed inset-0 z-50 flex justify-end no-print" role="dialog" aria-modal="true" aria-label="Shopping bag">
      <div
        className="fixed inset-0 bg-black/45 backdrop-blur-[2px] transition-opacity"
        onClick={closeDrawer}
      />

      <aside className="relative z-10 w-full max-w-md bg-[#FAF8F5] h-full flex flex-col shadow-2xl border-l border-[#E6DFD5]">
        <div className="px-6 py-5 border-b border-[#E6DFD5] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#B4532A]" />
            <h2 className="font-serif text-2xl text-[#1C1917]">
              Your Bag <span className="text-base text-[#78716C] font-sans">({itemCount})</span>
            </h2>
          </div>
          <button
            type="button"
            onClick={closeDrawer}
            className="p-2 rounded-lg text-[#57534E] hover:text-[#1C1917] hover:bg-[#F2EDE6] transition-colors"
            aria-label="Close shopping bag"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Free Delivery Progress */}
        {items.length > 0 && threshold > 0 && (
          <div className="px-6 py-3 bg-[#F2EDE6] border-b border-[#E6DFD5]">
            <p className="text-xs text-[#44403C] mb-1.5">
              {remaining === 0 ? (
                <span className="font-medium text-[#1C1917]">You qualify for complimentary nationwide delivery.</span>
              ) : (
                <>
                  Add <span className="font-semibold tabular-nums">{formatNaira(remaining)}</span> more for free delivery.
                </>
              )}
            </p>
            <div className="w-full h-1.5 bg-[#E6DFD5] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#B4532A] transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <div className="w-14 h-14 rounded-full bg-[#F2EDE6] flex items-center justify-center mb-4">
                <ShoppingBag className="w-6 h-6 text-[#78716C]" />
              </div>
              <p className="font-serif text-xl text-[#1C1917] mb-1">Your bag is empty</p>
              <p className="text-sm text-[#78716C] mb-6 max-w-xs">
                Discover African fine art prints and contemporary cartoon editions for your space.
              </p>
              <Link
                to="/shop"
                onClick={closeDrawer}
                className="px-6 py-2.5 bg-[#1C1917] text-[#FAF8F5] text-sm font-medium rounded-lg hover:bg-[#B4532A] transition-colors"
              >
                Browse Gallery
              </Link>
            </div>
          ) : (
            items.map((item) => (
              <div key={item.cartKey} className="flex gap-4 pb-5 border-b border-[#E6DFD5] last:border-b-0">
                <Link
                  to={`/product/${item.productId}`}
                  onClick={closeDrawer}
                  className="w-20 h-24 rounded-lg overflow-hidden bg-[#F2EDE6] shrink-0"
                >
                  <SafeImage
                    src={item.image}
                    alt={`${item.name} in ${item.colorName}`}
                    className="w-full h-full object-cover"
                  />
                </Link>

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      to={`/product/${item.productId}`}
                      onClick={closeDrawer}
                      className="text-sm font-semibold text-[#1C1917] hover:text-[#B4532A] truncate"
                    >
                      {item.name}
                    </Link>
                    <button
                      type="button"
                      onClick={() => removeItem(item.cartKey)}
                      className="text-[#78716C] hover:text-[#B43C2A] p-1 -mr-1 transition-colors"
                      aria-label={`Remove ${item.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="mt-1 flex items-center gap-2 text-xs text-[#78716C]">
                    <span
                      className="w-3 h-3 rounded-full border border-black/15 inline-block shrink-0"
                      style={{ backgroundColor: item.colorHex }}
                    />
                    <span className="truncate">{item.colorName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{item.sizeLabel}</span>
                  </div>

                  <div className="mt-3 flex items-center justify-between">
                    <div className="inline-flex items-center border border-[#D6CFC5] rounded-lg bg-white">
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.cartKey, item.quantity - 1)}
                        className="p-1.5 text-[#57534E] hover:text-[#1C1917]"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-2.5 text-xs font-mono tabular-nums text-[#1C1917]">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.cartKey, item.quantity + 1)}
                        disabled={item.quantity >= item.maxStock}
                        className="p-1.5 text-[#57534E] hover:text-[#1C1917] disabled:opacity-35"
                        aria-label="Increase quantity"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <span className="text-sm font-medium font-mono tabular-nums text-[#1C1917]">
                      {formatNaira(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer Actions */}
        {items.length > 0 && (
          <div className="p-6 border-t border-[#E6DFD5] bg-white space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-[#57534E]">Subtotal</span>
              <span className="text-lg font-semibold font-mono tabular-nums text-[#1C1917]">
                {formatNaira(subtotal)}
              </span>
            </div>
            <p className="text-xs text-[#78716C]">Delivery fee is calculated by state at checkout.</p>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <Link
                to="/cart"
                onClick={closeDrawer}
                className="text-center py-3 px-4 rounded-lg border border-[#D6CFC5] text-sm font-medium text-[#1C1917] hover:bg-[#F2EDE6] transition-colors whitespace-nowrap"
              >
                View Cart
              </Link>
              <Link
                to="/checkout"
                onClick={closeDrawer}
                className="text-center py-3 px-4 rounded-lg bg-[#B4532A] text-white text-sm font-medium hover:bg-[#96421F] transition-colors whitespace-nowrap"
              >
                Checkout
              </Link>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
