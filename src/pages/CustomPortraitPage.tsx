import React, { useState } from 'react';
import { CheckCircle2, Clock, ImagePlus, Lock, Trash2, ZoomIn } from 'lucide-react';
import { DEFAULT_PORTRAIT_EXAMPLES } from '../data/seedData';
import { uploadImageFile } from '../services/storageService';
import { createCustomRequest } from '../services/firestoreService';
import { hasPaystackPublicKey, openPaystackPopup, verifyPaystackOnServer } from '../lib/paystack';
import { formatNaira, generateOrderNumber } from '../lib/utils';
import { useToast } from '../context/ToastContext';
import { useStore } from '../context/StoreContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import type { CustomPortraitExample, CustomPortraitStyle, CustomRequest } from '../types';
import { SafeImage } from '../components/SafeImage';
import { ImageZoomModal } from '../components/ImageZoomModal';

const PORTRAIT_SIZES = [
  { label: 'A3 Fine Art Print (Framed Oak/Black)', price: 45000 },
  { label: 'A2 Gallery Statement Frame', price: 75000 },
  { label: 'A1 Museum Canvas Edition', price: 120000 },
];

const PORTRAIT_STYLES: { value: CustomPortraitStyle; desc: string }[] = [
  {
    value: 'African Art Style',
    desc: 'Rich terracotta, ochre & gold brushwork rooted in contemporary African portraiture.',
  },
  {
    value: 'Cartoon Style',
    desc: 'Crisp editorial ink linework and warm modern colour washes.',
  },
  {
    value: 'Mixed Heritage',
    desc: 'Expressive character illustration blended with subtle West African textile motifs.',
  },
];

export function CustomPortraitPage() {
  useDocumentTitle(
    'Custom Portrait Studio',
    'Commission a bespoke African fine art or cartoon portrait from your photographs.'
  );

  const { showToast } = useToast();
  const { settings } = useStore();
  const paystackReady = hasPaystackPublicKey();

  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [style, setStyle] = useState<CustomPortraitStyle>('African Art Style');
  const [selectedSizeIdx, setSelectedSizeIdx] = useState(1);
  const [paymentOption, setPaymentOption] = useState<'Deposit (50%)' | 'Full Payment'>('Deposit (50%)');
  const [notes, setNotes] = useState('');
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmedRequest, setConfirmedRequest] = useState<CustomRequest | null>(null);
  const [zoomExampleState, setZoomExampleState] = useState<{
    example: CustomPortraitExample;
    initialIndex: number;
  } | null>(null);

  const selectedSize = PORTRAIT_SIZES[selectedSizeIdx];
  const amountDueNow =
    paymentOption === 'Deposit (50%)' ? Math.round(selectedSize.price * 0.5) : selectedSize.price;

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const remainingSlots = 3 - photoUrls.length;
    if (remainingSlots <= 0) {
      showToast('You can upload up to 3 reference photos.', 'info');
      return;
    }

    const toUpload = files.slice(0, remainingSlots);
    setUploading(true);
    try {
      const uploaded: string[] = [];
      for (const file of toUpload) {
        const url = await uploadImageFile(file, 'custom-portraits');
        uploaded.push(url);
      }
      setPhotoUrls((prev) => [...prev, ...uploaded]);
      showToast(`Uploaded ${uploaded.length} photo${uploaded.length > 1 ? 's' : ''}.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Photo upload failed.', 'error');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const removePhoto = (index: number) => {
    setPhotoUrls((prev) => prev.filter((_, idx) => idx !== index));
  };

  const saveCommission = async (
    paymentStatus: 'Unpaid' | 'Deposit Paid' | 'Paid in Full',
    amountPaid: number,
    paymentReference?: string
  ) => {
    const requestNumber = generateOrderNumber('PORT');
    const payload: Omit<CustomRequest, 'id' | 'createdAt' | 'updatedAt'> = {
      requestNumber,
      customerName: customerName.trim(),
      customerEmail: customerEmail.trim(),
      customerPhone: customerPhone.trim(),
      style,
      size: selectedSize.label,
      price: selectedSize.price,
      paymentOption,
      amountPaid,
      paymentStatus,
      ...(paymentReference ? { paymentReference } : {}),
      photoUrls,
      ...(notes.trim() ? { notes: notes.trim() } : {}),
      status: 'New',
    };

    await createCustomRequest(payload);
    setConfirmedRequest({ ...payload, id: requestNumber });
    showToast(`Portrait request ${requestNumber} submitted.`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (customerName.trim().length < 2) {
      showToast('Please enter your name.', 'error');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.trim())) {
      showToast('Please enter a valid email address.', 'error');
      return;
    }
    if (customerPhone.trim().length < 7) {
      showToast('Please enter a valid phone number.', 'error');
      return;
    }
    if (photoUrls.length === 0) {
      showToast('Please upload at least 1 reference photo (up to 3).', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const ref = `PORT_${Date.now()}_${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
      const expectedPayStatus = paymentOption === 'Deposit (50%)' ? 'Deposit Paid' : 'Paid in Full';

      if (paystackReady) {
        const opened = openPaystackPopup({
          email: customerEmail.trim(),
          amountNaira: amountDueNow,
          reference: ref,
          metadata: {
            type: 'custom_portrait',
            style,
            size: selectedSize.label,
          },
          onSuccess: async (verifiedRef) => {
            try {
              const verification = await verifyPaystackOnServer(verifiedRef, amountDueNow);
              if (!verification.verified) {
                showToast(verification.error || 'Payment verification failed.', 'error');
                setSubmitting(false);
                return;
              }
              await saveCommission(expectedPayStatus, amountDueNow, verifiedRef);
            } catch (err) {
              showToast(err instanceof Error ? err.message : 'Failed to save request.', 'error');
            } finally {
              setSubmitting(false);
            }
          },
          onCancel: () => {
            showToast('Payment cancelled. Your request was not submitted yet.', 'info');
            setSubmitting(false);
          },
        });

        if (!opened) {
          showToast('Paystack window could not open.', 'error');
          setSubmitting(false);
        }
        return;
      }

      // Preview Test Mode fallback when VITE_PAYSTACK_PUBLIC_KEY is unset
      const testRef = `ART_TEST_PORT_${Date.now()}`;
      await verifyPaystackOnServer(testRef, amountDueNow);
      await saveCommission(expectedPayStatus, amountDueNow, testRef);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Submission failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-16">
      {/* Header & Process */}
      <section className="max-w-3xl">
        <p className="text-xs uppercase tracking-[0.14em] text-[#B4532A] font-medium mb-2">
          Bespoke Commission Studio
        </p>
        <h1 className="font-serif text-4xl sm:text-5xl text-[#1C1917] leading-tight">
          Turn Your Photographs Into Heirloom Wall Art
        </h1>
        <p className="mt-4 text-base text-[#57534E] leading-relaxed">
          Whether it is a family portrait, wedding memory, or personal milestone, our artists hand-illustrate your photo in our signature African fine art or editorial cartoon style, print it on archival cotton paper, and frame it to order.
        </p>

        <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-6 pt-8 border-t border-[#E6DFD5]">
          <div>
            <p className="font-mono text-xs text-[#B4532A] mb-1">01. Upload & Brief</p>
            <p className="text-sm text-[#44403C]">Share 1–3 clear photos and select your preferred style & size.</p>
          </div>
          <div>
            <p className="font-mono text-xs text-[#B4532A] mb-1">02. Studio Craft</p>
            <p className="text-sm text-[#44403C]">Our artists illustrate and send a digital proof before printing.</p>
          </div>
          <div>
            <p className="font-mono text-xs text-[#B4532A] mb-1">03. Framed Delivery</p>
            <p className="text-sm text-[#44403C]">Museum-framed and dispatched across Nigeria in 7–10 business days.</p>
          </div>
        </div>
      </section>

      {/* Before & After Showcase */}
      <section className="bg-[#F2EDE6] border border-[#E6DFD5] rounded-2xl p-6 sm:p-10">
        <h2 className="font-serif text-3xl text-[#1C1917] mb-2">Before & After Studio Examples</h2>
        <p className="text-sm text-[#57534E] mb-8">
          See how everyday window-lit photographs transform into framed gallery editions.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {(settings.portraitExamples && settings.portraitExamples.length > 0
            ? settings.portraitExamples
            : DEFAULT_PORTRAIT_EXAMPLES
          ).map((ex) => (
            <div key={ex.id} className="bg-[var(--aa-surface)] border border-[#E6DFD5] rounded-2xl p-5">
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <button
                    type="button"
                    onClick={() => setZoomExampleState({ example: ex, initialIndex: 0 })}
                    aria-label={`Zoom before example for ${ex.title}`}
                    className="group relative block w-full aspect-[3/4] rounded-xl overflow-hidden bg-[var(--aa-surface-alt)] cursor-zoom-in text-left"
                  >
                    <SafeImage
                      src={ex.beforeImageUrl}
                      alt={ex.beforeCaption || `${ex.title} before`}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                    <span className="absolute bottom-2.5 right-2.5 w-10 h-10 rounded-full bg-white/90 backdrop-blur-sm border border-black/10 shadow-sm flex items-center justify-center text-[#1C1917] opacity-90 group-hover:opacity-100 transition-opacity">
                      <ZoomIn className="w-4 h-4" />
                    </span>
                  </button>
                  <p className="text-xs text-[var(--aa-muted)] mt-2">{ex.beforeCaption}</p>
                </div>
                <div>
                  <button
                    type="button"
                    onClick={() => setZoomExampleState({ example: ex, initialIndex: 1 })}
                    aria-label={`Zoom after example for ${ex.title}`}
                    className="group relative block w-full aspect-[3/4] rounded-xl overflow-hidden bg-[var(--aa-surface-alt)] cursor-zoom-in text-left"
                  >
                    <SafeImage
                      src={ex.afterImageUrl}
                      alt={ex.afterCaption || `${ex.title} after`}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                    <span className="absolute bottom-2.5 right-2.5 w-10 h-10 rounded-full bg-white/90 backdrop-blur-sm border border-black/10 shadow-sm flex items-center justify-center text-[#1C1917] opacity-90 group-hover:opacity-100 transition-opacity">
                      <ZoomIn className="w-4 h-4" />
                    </span>
                  </button>
                  <p className="text-xs font-medium text-[var(--aa-accent)] mt-2">{ex.afterCaption}</p>
                </div>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-serif text-xl text-[var(--aa-text)]">{ex.title}</h3>
                {ex.style && <span className="text-xs text-[var(--aa-accent)] shrink-0">{ex.style}</span>}
              </div>
              {ex.description && (
                <p className="text-xs text-[var(--aa-muted)] mt-1 leading-relaxed">{ex.description}</p>
              )}
            </div>
          ))}
        </div>

        <ImageZoomModal
          isOpen={zoomExampleState !== null}
          images={
            zoomExampleState
              ? [
                  {
                    src: zoomExampleState.example.beforeImageUrl,
                    alt: zoomExampleState.example.beforeCaption || `${zoomExampleState.example.title} — Before`,
                    caption: zoomExampleState.example.beforeCaption || 'Before',
                  },
                  {
                    src: zoomExampleState.example.afterImageUrl,
                    alt: zoomExampleState.example.afterCaption || `${zoomExampleState.example.title} — After`,
                    caption: zoomExampleState.example.afterCaption || 'After',
                  },
                ]
              : []
          }
          initialIndex={zoomExampleState?.initialIndex ?? 0}
          title={zoomExampleState?.example.title}
          subtitle={zoomExampleState?.example.style}
          onClose={() => setZoomExampleState(null)}
        />
      </section>

      {/* Request Form or Confirmation */}
      <section id="commission-form">
        {confirmedRequest ? (
          <div className="max-w-2xl mx-auto bg-white border border-[#E6DFD5] rounded-2xl p-8 sm:p-10 text-center">
            <CheckCircle2 className="w-10 h-10 text-[#2D6A4F] mx-auto mb-4" />
            <p className="text-xs uppercase tracking-[0.14em] text-[#B4532A] font-medium">
              Commission Received
            </p>
            <h2 className="font-serif text-3xl text-[#1C1917] mt-1">
              Request {confirmedRequest.requestNumber}
            </h2>
            <p className="mt-3 text-sm text-[#57534E] leading-relaxed">
              Thank you, {confirmedRequest.customerName}. Our studio team has received your {confirmedRequest.photoUrls.length} reference photo(s) for a{' '}
              <span className="font-medium text-[#1C1917]">{confirmedRequest.style}</span> portrait ({confirmedRequest.size}).
            </p>

            <div className="mt-6 bg-[#FAF8F5] border border-[#E6DFD5] rounded-xl p-4 text-sm font-mono tabular-nums space-y-1">
              <p>Payment Status: {confirmedRequest.paymentStatus}</p>
              <p>Amount Paid: {formatNaira(confirmedRequest.amountPaid)} of {formatNaira(confirmedRequest.price)}</p>
              <p>Status: {confirmedRequest.status}</p>
            </div>

            <button
              type="button"
              onClick={() => {
                setConfirmedRequest(null);
                setPhotoUrls([]);
                setNotes('');
              }}
              className="mt-8 px-6 py-3 rounded-lg bg-[#1C1917] text-white text-sm font-medium hover:bg-[#B4532A] transition-colors"
            >
              Submit Another Commission
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-7 bg-white border border-[#E6DFD5] rounded-2xl p-6 sm:p-8 space-y-7">
              <div>
                <h2 className="font-serif text-3xl text-[#1C1917]">Commission Request Form</h2>
                <p className="text-sm text-[#57534E] mt-1">
                  All fields below help our illustrators capture your likeness accurately.
                </p>
              </div>

              {/* Contact Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#44403C] mb-1.5">Full Name</label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm text-[#1C1917] focus:outline-none focus:border-[#B4532A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#44403C] mb-1.5">Email Address</label>
                  <input
                    type="email"
                    required
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm text-[#1C1917] focus:outline-none focus:border-[#B4532A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#44403C] mb-1.5">Phone / WhatsApp</label>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+234 800 000 0000"
                    className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm text-[#1C1917] focus:outline-none focus:border-[#B4532A]"
                  />
                </div>
              </div>

              {/* Style Options */}
              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-2.5">Portrait Style</label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {PORTRAIT_STYLES.map((st) => (
                    <button
                      key={st.value}
                      type="button"
                      onClick={() => setStyle(st.value)}
                      className={`text-left p-4 rounded-xl border transition-colors ${
                        style === st.value
                          ? 'border-[#1C1917] bg-[#FAF8F5] ring-1 ring-[#1C1917]'
                          : 'border-[#D6CFC5] bg-white hover:border-[#78716C]'
                      }`}
                    >
                      <p className="text-sm font-semibold text-[#1C1917]">{st.value}</p>
                      <p className="text-xs text-[#78716C] mt-1 leading-relaxed">{st.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Size Options */}
              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-2.5">
                  Print Size & Frame Format
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {PORTRAIT_SIZES.map((sz, idx) => (
                    <button
                      key={sz.label}
                      type="button"
                      onClick={() => setSelectedSizeIdx(idx)}
                      className={`text-left p-4 rounded-xl border transition-colors ${
                        selectedSizeIdx === idx
                          ? 'border-[#1C1917] bg-[#FAF8F5] ring-1 ring-[#1C1917]'
                          : 'border-[#D6CFC5] bg-white hover:border-[#78716C]'
                      }`}
                    >
                      <p className="text-xs font-medium text-[#1C1917]">{sz.label}</p>
                      <p className="text-sm font-mono tabular-nums font-semibold text-[#B4532A] mt-1">
                        {formatNaira(sz.price)}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Photo Upload (up to 3 images) */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-medium text-[#44403C]">
                    Reference Photos (Up to 3 images, JPG/PNG/WEBP)
                  </label>
                  <span className="text-xs font-mono text-[#78716C]">{photoUrls.length}/3 uploaded</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {photoUrls.map((url, idx) => (
                    <div key={`${url}-${idx}`} className="relative aspect-[3/4] rounded-xl overflow-hidden bg-[#F2EDE6] border border-[#E6DFD5]">
                      <SafeImage src={url} alt={`Reference photo ${idx + 1}`} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => removePhoto(idx)}
                        className="absolute top-2 right-2 p-1.5 rounded-full bg-black/70 text-white hover:bg-[#B43C2A]"
                        aria-label="Remove photo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}

                  {photoUrls.length < 3 && (
                    <label className="aspect-[3/4] rounded-xl border-2 border-dashed border-[#D6CFC5] bg-[#FAF8F5] hover:border-[#B4532A] flex flex-col items-center justify-center p-4 text-center cursor-pointer transition-colors">
                      <ImagePlus className="w-6 h-6 text-[#B4532A] mb-2" />
                      <span className="text-xs font-medium text-[#1C1917]">
                        {uploading ? 'Uploading...' : 'Upload Photo'}
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        multiple
                        disabled={uploading}
                        onChange={handlePhotoUpload}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1.5">
                  Artistic Notes & Background Preferences
                </label>
                <textarea
                  rows={4}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Tell us about colour preferences (e.g. terracotta & gold), attire details, or text you'd like included..."
                  className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm text-[#1C1917] focus:outline-none focus:border-[#B4532A]"
                />
              </div>
            </div>

            {/* Right: Payment & Turnaround Summary */}
            <aside className="lg:col-span-5 bg-white border border-[#E6DFD5] rounded-2xl p-6 sm:p-8 space-y-6 lg:sticky lg:top-24">
              <h3 className="font-serif text-2xl text-[#1C1917]">Commission Summary</h3>

              <div className="space-y-3 text-sm border-b border-[#F2EDE6] pb-5">
                <div className="flex justify-between">
                  <span className="text-[#57534E]">Selected Style</span>
                  <span className="font-medium text-[#1C1917]">{style}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#57534E]">Format</span>
                  <span className="font-medium text-[#1C1917] text-right max-w-[200px]">{selectedSize.label}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#57534E]">Full Commission Price</span>
                  <span className="font-mono tabular-nums font-medium">{formatNaira(selectedSize.price)}</span>
                </div>
              </div>

              <div className="space-y-2.5">
                <label className="block text-xs font-medium text-[#44403C]">Paystack Payment Option</label>
                {(['Deposit (50%)', 'Full Payment'] as const).map((opt) => (
                  <label
                    key={opt}
                    className={`flex items-center justify-between p-3.5 rounded-xl border cursor-pointer ${
                      paymentOption === opt
                        ? 'border-[#1C1917] bg-[#FAF8F5]'
                        : 'border-[#D6CFC5] bg-white'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 text-sm font-medium text-[#1C1917]">
                      <input
                        type="radio"
                        name="portraitPayment"
                        checked={paymentOption === opt}
                        onChange={() => setPaymentOption(opt)}
                        className="accent-[#B4532A]"
                      />
                      {opt}
                    </span>
                    <span className="font-mono tabular-nums text-sm font-semibold text-[#1C1917]">
                      {formatNaira(opt === 'Deposit (50%)' ? Math.round(selectedSize.price * 0.5) : selectedSize.price)}
                    </span>
                  </label>
                ))}
              </div>

              <div className="bg-[#FAF8F5] border border-[#E6DFD5] rounded-xl p-4 flex items-start gap-3 text-xs text-[#57534E]">
                <Clock className="w-4 h-4 text-[#B4532A] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-[#1C1917]">Turnaround Time:</strong> Digital proof ready in 4–5 business days; framed nationwide delivery completes within 7–10 business days.
                </span>
              </div>

              <button
                type="submit"
                disabled={submitting || uploading}
                className="w-full inline-flex items-center justify-center gap-2 py-4 px-6 rounded-lg bg-[#B4532A] text-white text-sm font-medium hover:bg-[#96421F] transition-colors disabled:opacity-60"
              >
                <Lock className="w-4 h-4" />
                <span>
                  {submitting
                    ? 'Submitting Request...'
                    : paystackReady
                    ? `Pay ${formatNaira(amountDueNow)} via Paystack`
                    : `Submit & Pay ${formatNaira(amountDueNow)} (Test Mode)`}
                </span>
              </button>
            </aside>
          </form>
        )}
      </section>
    </div>
  );
}
