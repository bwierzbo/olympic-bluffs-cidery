import { NextResponse } from 'next/server';
import { absoluteUrl, getSiteArticles, renderBody } from '@/lib/journal';
import { isSiteKey, SITE_KEYS } from '@/lib/journal/sites';

/**
 * One site's published articles as JSON. The Salt & Cedar website builds its
 * journal from /api/journal/feed/salt-and-cedar (src/lib/journal.ts there), so
 * keep these field names stable. Baked at build: every save in the editor deploys.
 */
export const dynamic = 'force-static';
export const dynamicParams = false;

export function generateStaticParams() {
  return SITE_KEYS.map((site) => ({ site }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ site: string }> }) {
  const { site } = await params;
  if (!isSiteKey(site)) return NextResponse.json({ error: 'Unknown site' }, { status: 404 });
  const articles = await getSiteArticles(site);
  return NextResponse.json({
    site,
    articles: articles.map((a) => ({
      slug: a.slug,
      title: a.title,
      excerpt: a.excerpt,
      category: a.category,
      publishedDate: a.publishedDate,
      heroImage: absoluteUrl(a.heroImage),
      heroAlt: a.heroAlt,
      featured: a.featured,
      readingMinutes: a.readingMinutes,
      seo: { ...a.seo, image: absoluteUrl(a.seo.image) },
      // Shared articles name the Olympic Bluffs copy as the original, so the
      // two sites don't compete in search results.
      canonicalUrl: a.site === 'both' && site !== 'olympic-bluffs' ? absoluteUrl(a.href) : null,
      html: renderBody(a.body, { absoluteImages: true }),
    })),
  });
}
