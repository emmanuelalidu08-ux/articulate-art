declare global {
  interface Window {
    PaystackPop?: {
      setup: (options: {
        key: string;
        email: string;
        amount: number;
        currency?: string;
        ref: string;
        metadata?: Record<string, unknown>;
        callback: (response: { reference: string }) => void;
        onClose: () => void;
      }) => { openIframe: () => void };
    };
  }
}

export function getPaystackPublicKey(): string {
  return (import.meta.env.VITE_PAYSTACK_PUBLIC_KEY || '').trim();
}

export function hasPaystackPublicKey(): boolean {
  const key = getPaystackPublicKey();
  return key.startsWith('pk_');
}

export function openPaystackPopup(options: {
  email: string;
  amountNaira: number;
  reference: string;
  metadata?: Record<string, unknown>;
  onSuccess: (reference: string) => void;
  onCancel: () => void;
}): boolean {
  const key = getPaystackPublicKey();
  if (!key || !window.PaystackPop) {
    return false;
  }

  const handler = window.PaystackPop.setup({
    key,
    email: options.email,
    amount: Math.round(options.amountNaira * 100),
    currency: 'NGN',
    ref: options.reference,
    metadata: options.metadata,
    callback: (response) => {
      options.onSuccess(response.reference);
    },
    onClose: () => {
      options.onCancel();
    },
  });

  handler.openIframe();
  return true;
}

export async function verifyPaystackOnServer(
  reference: string,
  expectedAmountNaira: number
): Promise<{ verified: boolean; error?: string }> {
  const res = await fetch('/api/paystack/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reference, expectedAmountNaira }),
  });
  const data = (await res.json()) as { verified?: boolean; error?: string };
  if (!res.ok || !data.verified) {
    return { verified: false, error: data.error || 'Payment verification failed.' };
  }
  return { verified: true };
}
