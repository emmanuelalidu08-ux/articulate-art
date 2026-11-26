# Articulate Art — E-Commerce Storefront & Curator Admin

A full-stack e-commerce platform for **Articulate Art**, featuring printed African art, contemporary cartoon art, interactive colour-variant switching, image zoom inspection, customer wishlist (**My Favorites**), Nigerian Naira (₦) pricing, Paystack & Pay on Delivery checkout, bespoke custom portrait commissions, and a protected Curator Admin panel.

## Tech Stack
- **Frontend**: React 19, TypeScript, Tailwind CSS v4, React Router
- **Backend**: Node.js (`>=22.18.0`), Express (`server.ts`)
- **Database, Auth & Storage**: Firebase Firestore, Firebase Authentication, Firebase Storage (with local `/uploads` fallback and server Firestore REST fallback)
- **Payments**: Paystack Inline (NGN) with server-side transaction verification

## Prerequisites
- **Node.js `22.18+`** (required so `node server.ts` runs natively in production)
- A **Firebase** project configured in `firebase-applet-config.json`
- (Optional for live/test Paystack popup) **Paystack** Public & Secret keys

## Local Development

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   Copy `.env.example` to `.env` and set your values:
   ```bash
   cp .env.example .env
   ```
   - `VITE_PAYSTACK_PUBLIC_KEY`: Your Paystack Public Key (`pk_test_...` or `pk_live_...`)
   - `PAYSTACK_SECRET_KEY`: Your Paystack Secret Key (`sk_test_...` or `sk_live_...`) for server-side verification (`POST /api/paystack/verify`)
   - `PORT`: Server port (defaults to `3000`)

3. **Run the development server**:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.

## Deploying to Cloudflare Workers (GitHub Integration)

The repository includes `wrangler.jsonc` and `worker.ts` so Cloudflare Workers Builds can deploy both the Vite SPA (`dist/`) and the `/api/*` endpoints (`/api/health`, `/api/storefront`, `/api/paystack/verify`).

1. **In Cloudflare Workers & Pages → Settings → Build**:
   - **Build command**: `npm install && npm run build` *(even if left blank, `wrangler.jsonc` runs `npm run cf:build` automatically before deploying)*
   - **Deploy command**: `npx wrangler deploy`
2. **Environment Variables & Secrets**:
   - Add `VITE_PAYSTACK_PUBLIC_KEY` under **Build variables and secrets** (needed during `vite build`).
   - Add `PAYSTACK_SECRET_KEY` under **Runtime variables and secrets** (used by `worker.ts`).
3. **Firebase Settings**:
   - Add your `*.workers.dev` (and any custom domain) under **Firebase Console → Authentication → Settings → Authorized domains** so **Staff Login** works.
   - Ensure **Firebase Storage** is enabled in Firebase Console if customers upload custom portrait photos in production.

## Deploying to Node.js Hosts (Render, Railway, Fly.io, Cloud Run, VPS)

This app also runs as a single Node.js Express service serving both the compiled React SPA (`dist/`) and the Express API (`/api/*`).

1. **Push to GitHub**:
   Ensure `.env` is excluded (`.gitignore` already ignores `.env*` and `uploads/*`, while keeping `.env.example` and `uploads/.gitkeep`).
   ```bash
   git init
   git add .
   git commit -m "Initial commit: Articulate Art storefront"
   git branch -M main
   git remote add origin <YOUR_GITHUB_REPO_URL>
   git push -u origin main
   ```

2. **Hosting Provider Build & Start Commands**:
   - **Node version**: `22.18+` (declared in `package.json` `"engines.node"`)
   - **Build Command**: `npm install && npm run build`
   - **Start Command**: `npm start` (runs `NODE_ENV=production node server.ts` and listens on `process.env.PORT || 3000`)
   - **Health Check Path**: `/api/health`

3. **Environment Variables on Your Host**:
   Add these variables in your hosting dashboard before running the build:
   - `VITE_PAYSTACK_PUBLIC_KEY` (must be set at **build time** so Vite embeds it into the frontend bundle)
   - `PAYSTACK_SECRET_KEY` (server-side only, never expose publicly)

4. **Firebase Authorized Domains & Rules**:
   - In **Firebase Console → Authentication → Settings → Authorized domains**, add your deployed domain (e.g. `your-app.onrender.com` or custom domain) so **Staff Login** (Google Sign-In) works in production.
   - Deploy `firestore.rules` to your Firebase project (`firebase deploy --only firestore:rules`) if making changes outside AI Studio.

## Verification Scripts
```bash
npm run lint        # TypeScript check
npm run lint:rules  # ESLint check on firestore.rules
npm run build       # Production Vite bundle + static assets
npm run verify      # Runs lint, lint:rules, and build together
```
