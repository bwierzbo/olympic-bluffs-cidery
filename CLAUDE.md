# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Olympic Bluffs Cidery & Lavender Farm website - Next.js e-commerce site with Square Payments integration for selling lavender products (not cider). Features both pickup and shipping fulfillment options.

## Development Commands

```bash
npm run dev      # Start development server at http://localhost:3000
npm run build    # Production build
npm start        # Start production server
npm run lint     # Run ESLint
```

## Architecture

### Next.js 16 App Router Structure

- **File-based routing**: Pages are `.tsx` files in `/app` directories
- **Server Components by default**: Add `'use client'` directive for client components
- **Root layout** (`app/layout.tsx`): Wraps entire app with `CartProvider` for global cart state

### Square Payments Integration

Two-part architecture:

1. **Client-side** (`app/products/checkout/page.tsx`):
   - Dynamically loads Square Web Payments SDK from CDN: `https://sandbox.web.squarecdn.com/v1/square.js`
   - Tokenizes card details (never sends raw card data to server)
   - Sends token to server API

2. **Server-side** (`app/api/process-payment/route.ts`):
   - Uses Square Node.js SDK (v43.2.0)
   - Processes payment with tokenized source
   - Returns success/failure response

**Important**: BigInt serialization fix applied in `lib/square.ts` to handle Square SDK's BigInt values.

### Shopping Cart State Management

- **CartProvider** (`components/shop/CartProvider.tsx`): React Context provider
- **localStorage persistence**: Cart automatically persists across page refreshes
- **Access via hook**: `const { items, addToCart, removeFromCart, ... } = useCart()`
- **Global state**: Available throughout app via context (no prop drilling)

### Products Data Structure

- **Lavender products** come live from the Square catalog (`lib/lavender-products.ts`), limited to items in the "Online Sales | Lavender Shop" category. That category is a flag for what sells online and never shows as a shop category.
- **Ciders and packs** come live from VinoShipper's public feed (`lib/ciders.ts`). Descriptions, tasting notes (the "winemaker note", comma-separated), prices, ABV, stock and packs are edited in VinoShipper. `data/ciders.json` holds only presentation overrides (swatch, local bottle render, featured).
- Prices are stored in cents in the app.

### Social pipeline (Instagram → website, Facebook, TikTok)

- Instagram is the only place the farm posts. `app/api/cron/social` (every 30 min from `.github/workflows/social-sync.yml`, daily backstop in `vercel.json`) runs `lib/social/sync.ts`: refresh the IG token, mirror new posts into Blob + `social_posts`, then publish `social_deliveries` to Facebook (all posts) and TikTok (videos).
- Posts from before the watcher's first run (`watchSince`) are imported for the site but never cross-posted. `#igonly` in a caption skips cross-posting.
- Deliveries are claimed with a conditional update (`pending|failed → publishing`) before sending, so overlapping runs can't double-post. Auto-retry: 3 attempts, posts from the last 7 days. The admin Retry button ignores both limits.
- Instagram grid: `components/site/InstagramFeed.tsx` (homepage band, and `InstagramGrid` on /farm). Partner JSON feed: `/api/social/feed` (`docs/social-feed-for-partners.md`). Admin: `/admin/social`.

### Journal (both websites) and newsletter lists

- One editor for two journals: `/admin/journal` lists articles and links to the Keystatic editor at `/keystatic` (`keystatic.config.ts`). Articles are Markdoc files in `content/journal/`, photos in `public/images/journal/`. Each has "Show on": both sites, Olympic Bluffs, or Salt & Cedar.
- Olympic Bluffs renders `/journal`. The Salt & Cedar site (repo `salt-and-cedar`, `src/lib/journal.ts`) builds its journal from `/api/journal/feed/salt-and-cedar`, so keep that feed's fields stable. Articles on both sites use the Olympic Bluffs URL as canonical.
- The editor works in `npm run dev`; on the live site it is 404 until `NEXT_PUBLIC_KEYSTATIC_CLOUD_PROJECT` ("team/project" from keystatic.cloud) is set. Each save there is a commit to `main`. This repo is public, so drafts are readable on GitHub.
- Newsletter subscribers have a `list` (`olympic-bluffs` or `salt-and-cedar`). The Salt & Cedar site posts signups to `/api/newsletter` with its list. Campaigns only ever go to the `olympic-bluffs` list (`lib/newsletter/send.ts`).

## Critical Configuration

### Environment Variables (.env.local)

Required variables:
```bash
# Square: both credential sets live side by side; SQUARE_ENVIRONMENT picks one
# (lib/square.ts). Values are in Vercel and .env.local, never in this file.
SQUARE_ENVIRONMENT=production  # or 'sandbox'
SQUARE_PROD_APPLICATION_ID=sq0idp-...
SQUARE_PROD_ACCESS_TOKEN=...
SQUARE_PROD_LOCATION_ID=...
SQUARE_SANDBOX_APPLICATION_ID=sandbox-sq0idb-...
SQUARE_SANDBOX_ACCESS_TOKEN=...
SQUARE_SANDBOX_LOCATION_ID=...

# Optional
NEXT_PUBLIC_SHIPPING_RATE=1000  # Shipping cost in cents ($10.00)

# Newsletter (admin dashboard → Newsletter)
RESEND_API_KEY=re_...                 # sending; without it drafts/previews still work
NEWSLETTER_FROM="Olympic Bluffs <news@olympicbluffs.com>"   # optional override
NEWSLETTER_AI_MODEL=anthropic/claude-sonnet-5              # optional; via Vercel AI Gateway
NEWSLETTER_AI_FALLBACK_MODEL=openai/gpt-5.2                # used if the main model is refused
# AI Gateway auth is automatic on Vercel (OIDC). Locally, .env.development.local
# holds VERCEL_OIDC_TOKEN from `vercel env pull` (expires ~12h).

# Social pipeline (admin dashboard → Social; lib/social/*)
CRON_SECRET=...                       # (existing) Bearer secret for /api/cron/*; also a GitHub Actions secret for social-sync.yml
BLOB_READ_WRITE_TOKEN=...             # (existing) Vercel Blob; social media is mirrored to social/<igId>/
IG_USER_ID=...                        # Instagram account ID; set it to read Instagram through the linked Page with FB_PAGE_TOKEN (current setup)
IG_ACCESS_TOKEN=...                   # alternative to IG_USER_ID: long-lived Instagram Login token (instagram_business_basic); seeds the DB, refreshed weekly there
FB_PAGE_ID=...                        # Facebook Page to cross-post every Instagram post to
FB_PAGE_TOKEN=...                     # non-expiring Page token (pages_manage_posts, pages_read_engagement, instagram_basic)
META_GRAPH_VERSION=v26.0              # optional; Graph API version for Facebook calls
TIKTOK_CLIENT_KEY=...                 # TikTok developer app (Content Posting API); connect at /admin/social
TIKTOK_CLIENT_SECRET=...              # TikTok app secret, used for the OAuth code exchange and token refresh
TIKTOK_MODE=inbox                     # optional; inbox (default: video lands in the TikTok inbox, tap Post) | direct (after TikTok's audit)
TIKTOK_PRIVACY=SELF_ONLY              # optional; direct mode only. PUBLIC_TO_EVERYONE once audited
```

Rotating tokens (Instagram, TikTok) and watcher state live in the `social_settings` table, never in env vars or the browser. The TikTok OAuth redirect URI is `${NEXT_PUBLIC_SITE_URL or https://www.olympicbluffs.com}/api/social/tiktok/callback`.

**Current setup**: `SQUARE_ENVIRONMENT=production` on Vercel. Get local values with `vercel env pull .env.local`.

**TODO: rotate the Square sandbox access token.** An earlier version of this file committed it to the public repo (it's still in git history). Replace it in the Square Developer Dashboard (app → Sandbox → Credentials), then update `SQUARE_SANDBOX_ACCESS_TOKEN` in Vercel (all environments) and `.env.local`. Sandbox only, so no real money is exposed.

### Tailwind CSS v4 Configuration

Custom theme defined inline in `app/globals.css`:
- **Custom color palette**: `sage-50` through `sage-900` (brand colors)
- **Font**: Google Fonts Open Sans (weights: 300, 400, 500, 600, 700)
- **Path alias**: `@/*` maps to project root

## Key File Locations

**Type Definitions**: `lib/types.ts`
- Interfaces for Product, CartItem, Cart, Order, CustomerInfo, ShippingAddress

**Square Configuration**: `lib/square.ts`
- Square client initialization
- Environment detection (sandbox vs production)
- Config validation helper

**Payment API**: `app/api/process-payment/route.ts`
- POST endpoint for payment processing
- Handles Square API communication
- Returns orderId on success

**Product Catalog**: Square (lavender) and VinoShipper (cider), read live. See "Products Data Structure" above.

## Component Patterns

### Client vs Server Components

**Client components** (require `'use client'`):
- CartProvider, Cart, CartIcon
- ProductCard (has "Add to Cart" interaction)
- Header (has mobile menu state)
- Checkout page (Square SDK integration)

**Server components** (default):
- Page routes without interactivity
- API routes
- Static content pages

### Common Patterns

**Prices**: Always store in cents, format for display with `(cents / 100).toFixed(2)`

**Images**: Use Next.js `Image` component with proper width/height or `fill` prop

**Error States**: Display user-friendly messages in colored alert boxes (see checkout page)

**Loading States**: Disable buttons and show "Processing..." or spinner during async operations

## Shopping Flow

1. Browse `/products` page
2. Click "Add to Cart" on ProductCard → Updates CartProvider state
3. View cart via CartIcon in header (sliding sidebar panel)
4. Click "Proceed to Checkout" → Navigate to `/products/checkout`
5. Fill customer info (name, email, phone)
6. Select fulfillment: "Pickup" (free) or "Shipping" ($10)
7. If shipping: provide address fields (conditional rendering)
8. Verify age (21+) checkbox - required
9. Enter card details in Square payment form
10. Submit → Tokenize card → POST to `/api/process-payment` → Square processes
11. Redirect to `/products/success` or `/products/cancelled`

## Important Notes

### Cart Backdrop Opacity
The cart sidebar backdrop uses inline styles (`style={{ backgroundColor: 'rgba(0, 0, 0, 0.5)' }}`) instead of Tailwind classes for opacity. This was intentionally done to fix an opacity rendering issue.

### Navigation Active States
Header navigation links show gray borders (top/bottom) when the current page matches the link. Logic in `Header.tsx:23-26` handles this with `isActive()` helper.

### Image Overlays
Previous versions had black overlay divs causing images to appear black. These have been removed. If adding overlays for text readability, use `text-shadow` CSS instead of overlay divs.

### Test Card Numbers (Sandbox)
- **Successful payment**: `4111 1111 1111 1111`
- **Declined payment**: `4000 0000 0000 0002`
- CVV: any 3 digits, Expiration: any future date

## Deployment Considerations

Before deploying to production:
1. Update Square credentials to production values in `.env.local`
2. Change `SQUARE_ENVIRONMENT=production`
3. Update Square.js CDN URL in checkout page from `sandbox.web.squarecdn.com` to `web.squarecdn.com`
4. Test thoroughly with real payment methods
5. Ensure `.env.local` is in `.gitignore` (it is by default)
