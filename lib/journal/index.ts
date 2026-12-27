import 'server-only';
import { cache } from 'react';
import { createReader } from '@keystatic/core/reader';
import Markdoc, { type Node } from '@markdoc/markdoc';
import keystaticConfig, { journalCategories } from '@/keystatic.config';
import { SITE_URL } from '@/lib/site-url';
import type { SiteKey } from './sites';

/** Journal articles from content/journal/ (see keystatic.config.ts). */

export type CategorySlug = (typeof journalCategories)[number]['value'];

export interface ArticleSummary {
  slug: string;
  href: string;
  title: string;
  excerpt: string;
  category: CategorySlug;
  categoryLabel: string;
  publishedDate: string; // YYYY-MM-DD
  displayDate: string;
  heroImage: string;
  heroAlt: string;
  featured: boolean;
  readingMinutes: number;
}

export interface Article extends ArticleSummary {
  site: SiteKey | 'both';
  draft: boolean;
  body: Node;
  seo: { title: string; description: string; image: string; noindex: boolean };
}

/** Drafts show in `npm run dev` for previewing; never on a deployed site. */
const showDrafts = process.env.NODE_ENV !== 'production';

export const categories = journalCategories.map((c) => ({
  slug: c.value as CategorySlug,
  label: c.label,
  href: `/journal/category/${c.value}`,
}));

// Dates are calendar dates, not instants: format in UTC so the day never shifts.
const monthYear = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });

function countWords(node: Node): number {
  let words = 0;
  for (const child of node.walk()) {
    if (child.type === 'text' && typeof child.attributes.content === 'string') {
      words += child.attributes.content.split(/\s+/).filter(Boolean).length;
    }
  }
  return words;
}

/** Every article for both sites, drafts included, newest first. */
export const getAllArticles = cache(async (): Promise<Article[]> => {
  const reader = createReader(process.cwd(), keystaticConfig);
  const entries = await reader.collections.articles.all({ resolveLinkedFiles: true });
  return entries
    .map(({ slug, entry }) => ({
      slug,
      href: `/journal/${slug}`,
      title: entry.title,
      excerpt: entry.excerpt,
      category: entry.category,
      categoryLabel: journalCategories.find((c) => c.value === entry.category)?.label ?? entry.category,
      publishedDate: entry.publishedDate,
      displayDate: monthYear.format(new Date(`${entry.publishedDate}T00:00:00Z`)),
      heroImage: entry.heroImage,
      heroAlt: entry.heroAlt || entry.title,
      featured: entry.featured,
      readingMinutes: Math.max(1, Math.round(countWords(entry.body.node) / 225)),
      site: entry.site,
      draft: entry.draft,
      body: entry.body.node,
      seo: {
        title: entry.seo.metaTitle || entry.title,
        description: entry.seo.metaDescription || entry.excerpt,
        image: entry.seo.shareImage || entry.heroImage,
        noindex: entry.seo.noindex,
      },
    }))
    .sort((a, b) => b.publishedDate.localeCompare(a.publishedDate) || a.title.localeCompare(b.title));
});

/** Published articles for one site, bodies included. */
export async function getSiteArticles(site: SiteKey): Promise<Article[]> {
  return (await getAllArticles()).filter((a) => (a.site === 'both' || a.site === site) && (showDrafts || !a.draft));
}

function summarize(a: Article): ArticleSummary {
  return {
    slug: a.slug,
    href: a.href,
    title: a.title,
    excerpt: a.excerpt,
    category: a.category,
    categoryLabel: a.categoryLabel,
    publishedDate: a.publishedDate,
    displayDate: a.displayDate,
    heroImage: a.heroImage,
    heroAlt: a.heroAlt,
    featured: a.featured,
    readingMinutes: a.readingMinutes,
  };
}

/** Olympic Bluffs' own journal. */
export async function getArticles(category?: CategorySlug): Promise<ArticleSummary[]> {
  const all = await getSiteArticles('olympic-bluffs');
  return all.filter((a) => !category || a.category === category).map(summarize);
}

export async function getArticle(slug: string): Promise<Article | null> {
  return (await getSiteArticles('olympic-bluffs')).find((a) => a.slug === slug) ?? null;
}

/** Up to `limit` other articles: same category first, then the newest of the rest. */
export async function getRelated(article: ArticleSummary, limit = 3): Promise<ArticleSummary[]> {
  const others = (await getArticles()).filter((a) => a.slug !== article.slug);
  return [
    ...others.filter((a) => a.category === article.category),
    ...others.filter((a) => a.category !== article.category),
  ].slice(0, limit);
}

export const absoluteUrl = (path: string) => new URL(path, SITE_URL).toString();

/** Article body as HTML. `absoluteImages` is for the feed, where our image paths need our domain. */
export function renderBody(body: Node, { absoluteImages = false } = {}): string {
  const tree = Markdoc.transform(body, {
    nodes: {
      // Markdoc wraps documents in <article>; the page already has one.
      document: {
        transform: (node, config) => new Markdoc.Tag('div', { class: 'journal-prose' }, node.transformChildren(config)),
      },
      heading: {
        children: ['inline'],
        attributes: { level: { type: Number, required: true } },
        transform(node, config) {
          const children = node.transformChildren(config);
          const id = children
            .filter((c) => typeof c === 'string')
            .join(' ')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '');
          return new Markdoc.Tag(`h${node.attributes.level}`, { id }, children);
        },
      },
      image: {
        attributes: { src: { type: String, required: true }, alt: { type: String }, title: { type: String } },
        transform(node) {
          const { src, alt, title } = node.attributes;
          return new Markdoc.Tag('img', {
            src: absoluteImages ? absoluteUrl(src) : src,
            alt: alt ?? '',
            loading: 'lazy',
            ...(title ? { title } : {}),
          });
        },
      },
    },
  });
  return Markdoc.renderers.html(tree);
}
