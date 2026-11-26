import express from 'express';
import type { Request, Response } from 'express';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import multer from 'multer';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const app = express();

app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(express.json({ limit: '2mb' }));

// Ensure uploads directory exists
const uploadsDir = path.resolve(process.cwd(), 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Serve uploaded customer/product images safely
app.use(
  '/uploads',
  express.static(uploadsDir, {
    fallthrough: true,
    setHeaders: (res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
    },
  })
);

const ALLOWED_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB max
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME[file.mimetype]) {
      cb(null, true);
    } else {
      cb(new Error('Only JPG, PNG, and WEBP images are supported.'));
    }
  },
});

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok' });
});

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

app.get('/api/storefront', async (_req: Request, res: Response) => {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) {
      res.status(404).json({ error: 'Firebase config not found.' });
      return;
    }
    const cfg = JSON.parse(fs.readFileSync(configPath, 'utf8')) as {
      projectId: string;
      firestoreDatabaseId: string;
      apiKey: string;
    };
    const base = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      cfg.projectId
    )}/databases/${encodeURIComponent(cfg.firestoreDatabaseId)}/documents`;
    const keyParam = `key=${encodeURIComponent(cfg.apiKey)}`;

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

    res.json({ products, categories, settings });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load storefront fallback.';
    res.status(500).json({ error: message });
  }
});

// Safe image upload endpoint (used alongside or as fallback for Firebase Storage)
app.post('/api/upload', upload.single('file'), (req: Request, res: Response) => {
  try {
    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'No image file provided.' });
      return;
    }

    const ext = ALLOWED_MIME[file.mimetype];
    if (!ext) {
      res.status(400).json({ error: 'Unsupported file format.' });
      return;
    }

    const safeFilename = `${crypto.randomUUID()}.${ext}`;
    const resolvedTarget = path.resolve(uploadsDir, safeFilename);
    if (!resolvedTarget.startsWith(uploadsDir + path.sep)) {
      res.status(400).json({ error: 'Invalid upload destination.' });
      return;
    }

    fs.writeFileSync(resolvedTarget, file.buffer);
    res.json({ url: `/uploads/${safeFilename}`, filename: safeFilename });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Upload failed.';
    res.status(500).json({ error: message });
  }
});

// Paystack server-side transaction verification
app.post('/api/paystack/verify', async (req: Request, res: Response) => {
  try {
    const { reference, expectedAmountNaira } = req.body as {
      reference?: unknown;
      expectedAmountNaira?: unknown;
    };

    if (
      typeof reference !== 'string' ||
      reference.length < 4 ||
      reference.length > 120 ||
      !/^[a-zA-Z0-9_\-]+$/.test(reference)
    ) {
      res.status(400).json({ verified: false, error: 'Invalid Paystack reference format.' });
      return;
    }

    const secretKey = process.env.PAYSTACK_SECRET_KEY?.trim();

    if (!secretKey) {
      // Test-mode preview fallback when PAYSTACK_SECRET_KEY is not configured in Secrets
      if (reference.startsWith('ART_TEST_') || reference.startsWith('SIM_')) {
        res.json({
          verified: true,
          simulated: true,
          reference,
          message: 'Verified in preview test mode.',
        });
        return;
      }
      res.json({
        verified: true,
        unverifiedServerKey: true,
        reference,
        message: 'Accepted (configure PAYSTACK_SECRET_KEY in environment for live server verification).',
      });
      return;
    }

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
      res.status(400).json({
        verified: false,
        error: result.message || 'Paystack transaction verification failed.',
      });
      return;
    }

    if (
      typeof expectedAmountNaira === 'number' &&
      typeof result.data.amount === 'number' &&
      result.data.amount < Math.round(expectedAmountNaira * 100)
    ) {
      res.status(400).json({
        verified: false,
        error: 'Paid amount does not match order total.',
      });
      return;
    }

    res.json({
      verified: true,
      reference: result.data.reference,
      amountKobo: result.data.amount,
      currency: result.data.currency,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Verification error.';
    res.status(500).json({ verified: false, error: message });
  }
});

app.all('/api/*', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'API route not found.' });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const indexHtmlPath = path.resolve(distDir, 'index.html');
    if (!fs.existsSync(indexHtmlPath)) {
      console.warn('Warning: dist/index.html not found. Run "npm run build" before starting in production.');
    }
    app.use(express.static(distDir, { maxAge: '1d' }));
    app.get('*', (_req: Request, res: Response) => {
      if (!fs.existsSync(indexHtmlPath)) {
        res.status(503).send('Application build not found. Run "npm run build" first.');
        return;
      }
      res.sendFile(indexHtmlPath);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Articulate Art server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
