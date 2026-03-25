# ✂ Snip — URL Shortener

A full-featured URL shortener built with **Next.js 14 (App Router)** and **MongoDB** via Mongoose. Inspired by TinyURL.

---

## Features

- 🔗 Shorten any HTTP/HTTPS URL instantly
- ✏️ Custom aliases (e.g. `yourdomain.com/my-brand`)
- ⏱ Optional link expiration (1 / 7 / 30 / 90 days)
- 📊 Click tracking & stats lookup
- 🔁 Auto-redirect with click counter
- 🗑 MongoDB TTL index auto-deletes expired links
- 🚀 Zero auth required

---

## Tech Stack

| Layer     | Technology            |
|-----------|-----------------------|
| Framework | Next.js 14 (App Router) |
| Database  | MongoDB via Mongoose  |
| ID gen    | nanoid (6-char slugs) |
| Language  | TypeScript            |
| Styling   | CSS-in-JS (inline `<style>`) |

---

## Project Structure

```
url_shortner/
├── app/
│   ├── layout.tsx           # Root layout + fonts
│   ├── page.tsx             # Homepage (Shortener UI)
│   ├── globals.css          # Global CSS variables
│   ├── not-found.tsx        # 404 page
│   ├── [slug]/
│   │   └── route.ts         # GET → 302 redirect (HTTP, not RSC)
│   └── api/
│       ├── shorten/
│       │   └── route.ts     # POST /api/shorten
│       └── stats/
│           └── [slug]/
│               └── route.ts # GET /api/stats/:slug
├── lib/
│   └── mongodb.ts           # Mongoose connection singleton
├── models/
│   └── Url.ts               # Url schema + model
├── .env.local.example
├── next.config.js
├── tsconfig.json
└── package.json
```

---

## Getting Started

### 1. Clone & Install

```bash
git clone <your-repo>
cd url_shortner
npm install
```

### 2. Configure Environment

```bash
cp .env.local.example .env.local
```

Edit `.env.local`:

```env
# Local MongoDB
MONGODB_URI=mongodb://localhost:27017/urlshortener

# OR MongoDB Atlas
MONGODB_URI=mongodb+srv://<user>:<password>@cluster.mongodb.net/urlshortener

# Your app's base URL (no trailing slash)
NEXT_PUBLIC_BASE_URL=http://localhost:3000
```

### 3. Run Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 4. Build for Production

```bash
npm run build
npm start
```

---

## API Reference

### `POST /api/shorten`

**Request body:**
```json
{
  "url": "https://example.com/very/long/path",
  "customCode": "my-link",    // optional short path; omit for random code
  "customAlias": "my-link",   // optional, same as customCode (either works)
  "expiresIn": 7              // optional, days
}
```

**Response:**
```json
{
  "shortUrl": "http://localhost:3000/my-link",
  "slug": "my-link",
  "originalUrl": "https://example.com/very/long/path",
  "clicks": 0,
  "createdAt": "2024-01-01T00:00:00.000Z",
  "expiresAt": "2024-01-08T00:00:00.000Z"
}
```

### `GET /api/stats/:slug`

Returns stats for a given slug.

```json
{
  "shortUrl": "http://localhost:3000/abc123",
  "slug": "abc123",
  "originalUrl": "https://example.com",
  "clicks": 42,
  "createdAt": "2024-01-01T00:00:00.000Z",
  "expiresAt": null
}
```

### `GET /:slug`

Redirects to the original URL and increments the click counter.
Returns 404 if slug doesn't exist or is expired.

---

## MongoDB Schema

```ts
{
  originalUrl: String,   // required
  slug: String,          // unique, indexed
  clicks: Number,        // default: 0
  customAlias: String,   // optional
  expiresAt: Date,       // optional, TTL-indexed
  createdAt: Date,       // auto
  updatedAt: Date,       // auto
}
```

The `expiresAt` field has a MongoDB TTL index — expired documents are auto-deleted by MongoDB natively.

---

## Deploying to Production

**Vercel + MongoDB Atlas (recommended):**

1. Push to GitHub
2. Import project in [vercel.com](https://vercel.com)
3. Set environment variables:
   - `MONGODB_URI` → your Atlas connection string
   - `NEXT_PUBLIC_BASE_URL` → your Vercel deployment URL
4. Deploy!

---

## Troubleshooting

**`E11000 duplicate key ... shortCode: null`**

Your `urls` collection has a unique index on `shortCode`, but older rows only had `slug`, so many documents had `shortCode: null` and MongoDB rejected new inserts. This app now sets `shortCode` equal to `slug` on every create.

If errors persist, backfill then restart:

```js
// mongosh — use your DB name instead of urlshortener
use urlshortener
db.urls.updateMany(
  { $or: [{ shortCode: null }, { shortCode: { $exists: false } }] },
  [{ $set: { shortCode: "$slug" } }]
)
```

**`__webpack_modules__[moduleId] is not a function` or missing `vendor-chunks/@swc.js`**

Stop the dev server, delete the build output, and start again:

```bash
rm -rf .next && npm run dev
```

## License

MIT
