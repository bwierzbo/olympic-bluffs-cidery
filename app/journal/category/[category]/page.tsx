import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import ArticleGrid from '@/components/journal/ArticleGrid';
import CategoryNav from '@/components/journal/CategoryNav';
import JournalNewsletter from '@/components/journal/JournalNewsletter';
import { Eyebrow, Section, SectionTitle } from '@/components/site/Section';
import { categories, getArticles, type CategorySlug } from '@/lib/journal';

export const dynamicParams = false;

export function generateStaticParams() {
  return categories.map((c) => ({ category: c.slug }));
}

const BLURBS: Record<CategorySlug, string> = {
  travel: 'Planning a trip to the Olympic Peninsula, from ferries to day trips.',
  'food-and-recipes': 'Recipes with cider, lavender and what the farm grows.',
  'farm-life': 'Seasons in the lavender fields, the orchard and the cidery.',
  nature: 'Wildlife, weather and wild places around the bluffs.',
  'local-experiences': 'Things to do nearby, from Port Angeles to Sequim and beyond.',
};

type Props = { params: Promise<{ category: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category } = await params;
  const c = categories.find((x) => x.slug === category);
  if (!c) return {};
  const articles = await getArticles(c.slug);
  return {
    title: `${c.label} · Journal · Olympic Bluffs`,
    description: BLURBS[c.slug],
    alternates: { canonical: c.href },
    robots: articles.length === 0 ? { index: false, follow: true } : undefined,
  };
}

export default async function JournalCategoryPage({ params }: Props) {
  const { category } = await params;
  const c = categories.find((x) => x.slug === category);
  if (!c) notFound();
  const articles = await getArticles(c.slug);

  return (
    <>
      <Section>
        <Eyebrow>Journal</Eyebrow>
        <SectionTitle as="h1" size="lg">
          {c.label}
        </SectionTitle>
        <p className="mt-4 max-w-[56ch] leading-relaxed text-ink-2">{BLURBS[c.slug]}</p>
        <div className="mt-8">
          <CategoryNav active={c.slug} />
        </div>
        <div className="mt-10">
          {articles.length > 0 ? (
            <ArticleGrid articles={articles} />
          ) : (
            <p className="text-ink-2">No {c.label.toLowerCase()} stories yet. New ones are on their way.</p>
          )}
        </div>
      </Section>
      <JournalNewsletter />
    </>
  );
}
