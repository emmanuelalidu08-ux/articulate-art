import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, CreditCard, Lock, Truck } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import { createOrderAndReduceStock } from '../services/firestoreService';
import { hasPaystackPublicKey, openPaystackPopup, verifyPaystackOnServer } from '../lib/paystack';
import { formatNaira, generateOrderNumber, NIGERIAN_STATES } from '../lib/utils';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import type { Order, PaymentMethod } from '../types';
import { SafeImage } from '../components/SafeImage';

export function CheckoutPage() {
  useDocumentTitle('Checkout', 'Complete your Articulate Art order with Paystack or Pay on Delivery.');

  const { items, subtotal, clearCart } = useCart();
  const { settings, refreshStore } = useStore();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [state, setState] = useState('Lagos');
  const [city, setCity] = useState('');
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Paystack');
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const paystackReady = hasPaystackPublicKey();

  const deliveryFee = useMemo(() => {
    if (subtotal === 0) return 0;
    if (settings.freeDeliveryThreshold > 0 && subtotal >= settings.freeDeliveryThreshold) {
      return 0;
    }
    return settings.deliveryFees[state] ?? 6000;
  }, [subtotal, state, settings]);

  const total = subtotal + deliveryFee;

  const validateForm = () => {
    const next: Record<string, string> = {};
    if (customerName.trim().length < 2) next.customerName = 'Please enter your full name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.trim())) {
      next.customerEmail = 'Please enter a valid email address.';
    }
    if (customerPhone.trim().length < 7) next.customerPhone = 'Please enter a valid phone number.';
    if (deliveryAddress.trim().length < 5) next.deliveryAddress = 'Please enter your street address.';
    if (city.trim().length < 2) next.city = 'Please enter your city or town.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const finalizeOrder = async (
    method: PaymentMethod,
    paymentStatus: 'Pending' | 'Paid',
    paymentReference?: string
  ) => {
    const orderNumber = generateOrderNumber('ART');
    const orderPayload: Omit<Order, 'id' | 'createdAt' | 'updatedAt'> = {
      orderNumber,
      customerName: customerName.trim(),
      customerEmail: customerEmail.trim(),
      customerPhone: customerPhone.trim(),
      deliveryAddress: deliveryAddress.trim(),
      city: city.trim(),
      state,
      items: items.map((i) => ({
        productId: i.productId,
        name: i.name,
        sizeLabel: i.sizeLabel,
        colorName: i.colorName,
        colorHex: i.colorHex,
        image: i.image,
        unitPrice: i.unitPrice,
        quantity: i.quantity,
      })),
      subtotal,
      deliveryFee,
      total,
      paymentMethod: method,
      paymentStatus,
      ...(paymentReference ? { paymentReference } : {}),
      status: paymentStatus === 'Paid' ? 'Paid' : 'Pending',
      ...(notes.trim() ? { notes: notes.trim() } : {}),
    };

    await createOrderAndReduceStock(orderPayload);

    try {
      sessionStorage.setItem(
        `articulate_receipt_${orderNumber}`,
        JSON.stringify({ ...orderPayload, createdAt: new Date().toISOString() })
      );
    } catch {
      // Ignore sessionStorage errors
    }

    clearCart();
    await refreshStore();
    showToast(`Order ${orderNumber} confirmed.`);
    navigate(`/order-confirmation/${orderNumber}`, {
      state: { order: { ...orderPayload, createdAt: new Date().toISOString() } },
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) {
      showToast('Your shopping bag is empty.', 'error');
      return;
    }
    if (!validateForm()) {
      showToast('Please check the highlighted delivery fields.', 'error');
      return;
    }

    setSubmitting(true);

    try {
      if (paymentMethod === 'Pay on Delivery') {
        if (!settings.payOnDeliveryEnabled) {
          showToast('Pay on Delivery is currently unavailable.', 'error');
          setSubmitting(false);
          return;
        }
        await finalizeOrder('Pay on Delivery', 'Pending');
        return;
      }

      // Paystack flow
      const ref = `ART_${Date.now()}_${Math.random().toString(36).slice(2, 7).toUpperCase()}`;

      if (paystackReady) {
        const opened = openPaystackPopup({
          email: customerEmail.trim(),
          amountNaira: total,
          reference: ref,
          metadata: {
            customer_name: customerName.trim(),
            state,
            city: city.trim(),
          },
          onSuccess: async (verifiedRef) => {
            try {
              const verification = await verifyPaystackOnServer(verifiedRef, total);
              if (!verification.verified) {
                showToast(verification.error || 'Payment verification failed.', 'error');
                setSubmitting(false);
                return;
              }
              await finalizeOrder('Paystack', 'Paid', verifiedRef);
            } catch (err) {
              showToast(err instanceof Error ? err.message : 'Order creation failed.', 'error');
              setSubmitting(false);
            }
          },
          onCancel: () => {
            showToast('Paystack checkout was closed before payment completed.', 'info');
            setSubmitting(false);
          },
        });

        if (!opened) {
          showToast('Paystack payment modal could not load. Check your network connection.', 'error');
          setSubmitting(false);
        }
        return;
      }

      // Preview Test-Mode Simulation when VITE_PAYSTACK_PUBLIC_KEY is not yet configured
      const testRef = `ART_TEST_${Date.now()}`;
      const verification = await verifyPaystackOnServer(testRef, total);
      if (!verification.verified) {
        throw new Error(verification.error || 'Test payment verification failed.');
      }
      await finalizeOrder('Paystack', 'Paid', testRef);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Checkout failed. Please try again.', 'error');
      setSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center">
        <h1 className="font-serif text-3xl text-[#1C1917] mb-3">Your bag is empty</h1>
        <p className="text-sm text-[#57534E] mb-6">Add prints to your bag before checking out.</p>
        <Link
          to="/shop"
          className="inline-flex items-center gap-2 px-6 py-3 bg-[#1C1917] text-white text-sm font-medium rounded-lg"
        >
          Browse Gallery
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
      <Link
        to="/cart"
        className="inline-flex items-center gap-2 text-xs font-medium text-[#78716C] hover:text-[#1C1917] mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        Return to Bag
      </Link>

      <h1 className="font-serif text-4xl text-[#1C1917] mb-10">Checkout & Delivery</h1>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Left: Delivery & Payment Details */}
        <div className="lg:col-span-7 space-y-8">
          <section className="bg-white border border-[#E6DFD5] rounded-2xl p-6 sm:p-8 space-y-5">
            <h2 className="font-serif text-2xl text-[#1C1917]">1. Contact & Delivery Details</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#44403C] mb-1.5">Full Name</label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Adaobi Nwosu"
                  className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm text-[#1C1917] focus:outline-none focus:border-[#B4532A]"
                />
                {errors.customerName && (
                  <p className="text-xs text-[#B43C2A] mt-1">{errors.customerName}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1.5">Email Address</label>
                <input
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="adaobi@example.com"
                  className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm text-[#1C1917] focus:outline-none focus:border-[#B4532A]"
                />
                {errors.customerEmail && (
                  <p className="text-xs text-[#B43C2A] mt-1">{errors.customerEmail}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1.5">Phone Number</label>
                <input
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="+234 803 000 0000"
                  className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm text-[#1C1917] focus:outline-none focus:border-[#B4532A]"
                />
                {errors.customerPhone && (
                  <p className="text-xs text-[#B43C2A] mt-1">{errors.customerPhone}</p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                  Delivery Street Address
                </label>
                <input
                  type="text"
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="House number, street name, estate or landmark"
                  className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm text-[#1C1917] focus:outline-none focus:border-[#B4532A]"
                />
                {errors.deliveryAddress && (
                  <p className="text-xs text-[#B43C2A] mt-1">{errors.deliveryAddress}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1.5">State</label>
                <select
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm text-[#1C1917] focus:outline-none focus:border-[#B4532A]"
                >
                  {NIGERIAN_STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1.5">City</label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g. Victoria Island"
                  className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm text-[#1C1917] focus:outline-none focus:border-[#B4532A]"
                />
                {errors.city && <p className="text-xs text-[#B43C2A] mt-1">{errors.city}</p>}
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                  Delivery Instructions (Optional)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Gate code, preferred delivery window, or gift note..."
                  className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm text-[#1C1917] focus:outline-none focus:border-[#B4532A]"
                />
              </div>
            </div>
          </section>

          <section className="bg-white border border-[#E6DFD5] rounded-2xl p-6 sm:p-8 space-y-4">
            <h2 className="font-serif text-2xl text-[#1C1917]">2. Payment Method</h2>

            <div className="space-y-3">
              <label
                className={`flex items-start gap-3.5 p-4 rounded-xl border cursor-pointer transition-colors ${
                  paymentMethod === 'Paystack'
                    ? 'border-[#1C1917] bg-[#FAF8F5]'
                    : 'border-[#D6CFC5] bg-white hover:border-[#78716C]'
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === 'Paystack'}
                  onChange={() => setPaymentMethod('Paystack')}
                  className="mt-1 accent-[#B4532A]"
                />
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-[#1C1917] inline-flex items-center gap-2">
                      <CreditCard className="w-4 h-4 text-[#B4532A]" />
                      Paystack (Card, Bank Transfer, USSD)
                    </span>
                    <span className="text-xs text-[#78716C]">NGN (₦)</span>
                  </div>
                  <p className="text-xs text-[#57534E] mt-1">
                    {paystackReady
                      ? 'Secured Paystack Naira checkout in test mode.'
                      : 'Preview test mode active (add VITE_PAYSTACK_PUBLIC_KEY in environment to launch live Paystack popup).'}
                  </p>
                </div>
              </label>

              {settings.payOnDeliveryEnabled && (
                <label
                  className={`flex items-start gap-3.5 p-4 rounded-xl border cursor-pointer transition-colors ${
                    paymentMethod === 'Pay on Delivery'
                      ? 'border-[#1C1917] bg-[#FAF8F5]'
                      : 'border-[#D6CFC5] bg-white hover:border-[#78716C]'
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === 'Pay on Delivery'}
                    onChange={() => setPaymentMethod('Pay on Delivery')}
                    className="mt-1 accent-[#B4532A]"
                  />
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-[#1C1917] inline-flex items-center gap-2">
                        <Truck className="w-4 h-4 text-[#B4532A]" />
                        Pay on Delivery
                      </span>
                    </div>
                    <p className="text-xs text-[#57534E] mt-1">
                      Pay via POS transfer or cash when our courier delivers your framed prints.
                    </p>
                  </div>
                </label>
              )}
            </div>
          </section>
        </div>

        {/* Right: Order Summary */}
        <aside className="lg:col-span-5 bg-white border border-[#E6DFD5] rounded-2xl p-6 sm:p-8 space-y-6 lg:sticky lg:top-24">
          <h2 className="font-serif text-2xl text-[#1C1917]">Order Summary</h2>

          <div className="space-y-4 max-h-[340px] overflow-y-auto pr-1 divide-y divide-[#F2EDE6]">
            {items.map((item) => (
              <div key={item.cartKey} className="pt-4 first:pt-0 flex gap-3.5">
                <div className="w-16 h-20 rounded-lg overflow-hidden bg-[#F2EDE6] shrink-0">
                  <SafeImage
                    src={item.image}
                    alt={`${item.name} in ${item.colorName}`}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-[#1C1917] truncate">{item.name}</p>
                  <p className="text-xs text-[#78716C] mt-0.5">
                    {item.colorName} · {item.sizeLabel}
                  </p>
                  <p className="text-xs text-[#78716C] mt-0.5">Qty: {item.quantity}</p>
                </div>
                <div className="text-sm font-mono tabular-nums font-medium text-[#1C1917]">
                  {formatNaira(item.unitPrice * item.quantity)}
                </div>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-[#E6DFD5] space-y-2.5 text-sm">
            <div className="flex justify-between">
              <span className="text-[#57534E]">Subtotal</span>
              <span className="font-mono tabular-nums text-[#1C1917]">{formatNaira(subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#57534E]">Delivery ({state})</span>
              <span className="font-mono tabular-nums text-[#1C1917]">
                {deliveryFee === 0 ? 'Free' : formatNaira(deliveryFee)}
              </span>
            </div>
            <div className="flex justify-between pt-3 border-t border-[#F2EDE6] text-base font-semibold">
              <span className="text-[#1C1917]">Total</span>
              <span className="font-mono tabular-nums text-[#1C1917]">{formatNaira(total)}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 py-4 px-6 rounded-lg bg-[#B4532A] text-white text-sm font-medium hover:bg-[#96421F] transition-colors disabled:opacity-60"
          >
            <Lock className="w-4 h-4" />
            <span>
              {submitting
                ? 'Processing Order...'
                : paymentMethod === 'Paystack'
                ? `Pay ${formatNaira(total)} with Paystack`
                : `Confirm Order (${formatNaira(total)})`}
            </span>
          </button>
        </aside>
      </form>
    </div>
  );
}
