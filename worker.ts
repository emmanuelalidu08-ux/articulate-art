import firebaseConfig from './firebase-applet-config.json';

interface AssetFetcher {
  fetch(input: Request | string): Promise<Response>;
}

interface Env {
  ASSETS: AssetFetcher;
  PAYSTACK_SECRET_KEY?: string;
}

type FirestoreRestValue =
  | { stringValue: string }
  | { integerValue: string }
  | { doubleValue: number }
  | { booleanValue: boolean }
  | { nullValue: null }
  | { timestampValue: string }
  | { arrayValue: { values?: FirestoreRestValue[] } }
  | { mapValue: { fields?: Record<string, FirestoreRestValue> } };

function decodeFirestoreValue(val: FirestoreRestValue | undefined): unknown {
  if (!val || typeof val !== 'object') return undefined;
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return val.doubleValue;
  if ('booleanValue' in val) return val.booleanValue;
  if ('nullValue' in val) return null;
  if ('timestampValue' in val) return val.timestampValue;
  if ('arrayValue' in val) {
    return (val.arrayValue.values || []).map((v) => decodeFirestoreValue(v));
  }
  if ('mapValue' in val) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val.mapValue.fields || {})) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

function decodeFirestoreDoc(docObj: { name?: string; fields?: Record<string, FirestoreRestValue> }) {
  const id = docObj.name ? docObj.name.split('/').pop() || '' : '';
  const data: Record<string, unknown> = { id };
  for (const [k, v] of Object.entries(docObj.fields || {})) {
    data[k] = decodeFirestoreValue(v);
  }
  return data;
}

async function handleStorefront(): Promise<Response> {
  try {
    const base = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      firebaseConfig.projectId
    )}/databases/${encodeURIComponent(firebaseConfig.firestoreDatabaseId)}/documents`;
    const keyParam = `key=${encodeURIComponent(firebaseConfig.apiKey)}`;

    const [prodRes, catRes, settingsRes] = await Promise.all([
      fetch(`${base}:runQuery?${keyParam}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: 'products' }],
            where: {
              fieldFilter: {
                field: { fieldPath: 'active' },
                op: 'EQUAL',
                value: { booleanValue: true },
              },
            },
          },
        }),
      }),
      fetch(`${base}:runQuery?${keyParam}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: 'categories' }],
          },
        }),
      }),
      fetch(`${base}/settings/store?${keyParam}`),
    ]);

    const productsJson = prodRes.ok
      ? ((await prodRes.json()) as { document?: { name?: string; fields?: Record<string, FirestoreRestValue> } }[])
      : [];
    const categoriesJson = catRes.ok
      ? ((await catRes.json()) as { document?: { name?: string; fields?: Record<string, FirestoreRestValue> } }[])
      : [];
    const settingsJson = settingsRes.ok
      ? ((await settingsRes.json()) as { name?: string; fields?: Record<string, FirestoreRestValue> })
      : null;

    const products = Array.isArray(productsJson)
      ? productsJson.filter((row) => row.document).map((row) => decodeFirestoreDoc(row.document!))
      : [];
    const categories = Array.isArray(categoriesJson)
      ? categoriesJson.filter((row) => row.document).map((row) => decodeFirestoreDoc(row.document!))
      : [];
    const settings = settingsJson && settingsJson.fields ? decodeFirestoreDoc(settingsJson) : null;

    return Response.json({ products, categories, settings });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load storefront fallback.';
    return Response.json({ error: message }, { status: 500 });
  }
}

async function handlePaystackVerify(request: Request, env: Env): Promise<Response> {
  let body: { reference?: unknown; expectedAmountNaira?: unknown };
  try {
    body = (await request.json()) as { reference?: unknown; expectedAmountNaira?: unknown };
  } catch {
    return Response.json({ verified: false, error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const { reference, expectedAmountNaira } = body;

  if (
    typeof reference !== 'string' ||
    reference.length < 4 ||
    reference.length > 120 ||
    !/^[a-zA-Z0-9_\-]+$/.test(reference)
  ) {
    return Response.json(
      { verified: false, error: 'Invalid Paystack reference format.' },
      { status: 400 }
    );
  }

  const secretKey = env.PAYSTACK_SECRET_KEY?.trim();
  if (!secretKey) {
    if (reference.startsWith('ART_TEST_') || reference.startsWith('SIM_')) {
      return Response.json({
        verified: true,
        simulated: true,
        reference,
        message: 'Verified in preview test mode.',
      });
    }
    return Response.json({
      verified: true,
      unverifiedServerKey: true,
      reference,
      message: 'Accepted (configure PAYSTACK_SECRET_KEY in Cloudflare secrets for live server verification).',
    });
  }

  try {
    const verifyUrl = `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`;
    const response = await fetch(verifyUrl, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/json',
      },
    });

    const result = (await response.json()) as {
      status?: boolean;
      message?: string;
      data?: {
        status?: string;
        amount?: number;
        currency?: string;
        reference?: string;
      };
    };

    if (!response.ok || !result.status || result.data?.status !== 'success') {
      return Response.json(
        {
          verified: false,
          error: result.message || 'Paystack transaction verification failed.',
        },
        { status: 400 }
      );
    }

    if (
      typeof expectedAmountNaira === 'number' &&
      typeof result.data.amount === 'number' &&
      result.data.amount < Math.round(expectedAmountNaira * 100)
    ) {
      return Response.json(
        {
          verified: false,
          error: 'Paid amount does not match order total.',
        },
        { status: 400 }
      );
    }

    return Response.json({
      verified: true,
      reference: result.data.reference,
      amountKobo: result.data.amount,
      currency: result.data.currency,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Verification error.';
    return Response.json({ verified: false, error: message }, { status: 500 });
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;

    if (pathname === '/api/health' && request.method === 'GET') {
      return Response.json({ status: 'ok', runtime: 'cloudflare-worker' });
    }

    if (pathname === '/api/storefront' && request.method === 'GET') {
      return handleStorefront();
    }

    if (pathname === '/api/paystack/verify' && request.method === 'POST') {
      return handlePaystackVerify(request, env);
    }

    if (pathname === '/api/upload' && request.method === 'POST') {
      return Response.json(
        {
          error:
            'Local server disk uploads are unavailable on Cloudflare Workers. Please enable Firebase Storage for image uploads.',
        },
        { status: 501 }
      );
    }

    if (pathname.startsWith('/api/')) {
      return Response.json({ error: 'API route not found.' }, { status: 404 });
    }

    return env.ASSETS.fetch(request);
  },
};
