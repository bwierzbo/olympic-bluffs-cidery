import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import ArticleGrid from '@/components/journal/ArticleGrid';
import CategoryNav from '@/components/journal/CategoryNav';
import JournalNewsletter from '@/components/journal/JournalNewsletter';
import JournalSearch from '@/components/journal/JournalSearch';
import { Eyebrow, Section, SectionTitle } from '@/components/site/Section';
import { getArticles } from '@/lib/journal';

const description =
  'Stories from Olympic Bluffs: farm life, recipes, nature, travel on the Olympic Peninsula and things to do near Port Angeles, Washington.';

export async function generateMetadata(): Promise<Metadata> {
  const articles = await getArticles();
  return {
    title: 'Journal · Olympic Bluffs Cidery & Lavender Farm',
    description,
    alternates: { canonical: '/journal' },
    robots: articles.length === 0 ? { index: false, follow: true } : undefined,
    openGraph: { title: 'The Olympic Bluffs Journal', description, url: '/journal', images: ['/images/farm/lavender-banner.jpg'] },
  };
}

export default async function JournalPage() {
  const articles = await getArticles();
  const featured = articles.find((a) => a.featured) ?? articles[0];
  const rest = articles.filter((a) => a !== featured);

  return (
    <>
      <Section>
        <Eyebrow>Journal</Eyebrow>
        <SectionTitle as="h1" size="lg" className="max-w-[20ch]">
          Stories from the farm and the Peninsula
        </SectionTitle>

        {featured ? (
          <article className="mt-10 grid items-center gap-8 lg:grid-cols-[1.5fr_1fr]">
            <Link href={featured.href} tabIndex={-1} aria-hidden className="relative block aspect-[3/2] overflow-hidden bg-ground-2">
              <Image src={featured.heroImage} alt="" fill priority sizes="(max-width: 1024px) 100vw, 60vw" className="object-cover" />
            </Link>
            <div>
              <p className="text-[13px] text-ink-2">
                {featured.categoryLabel} · {featured.displayDate} · {featured.readingMinutes} min read
              </p>
              <SectionTitle size="sm">
                <Link href={featured.href} className="underline-offset-4 hover:underline">
                  {featured.title}
                </Link>
              </SectionTitle>
              <p className="mt-4 leading-relaxed text-ink-2">{featured.excerpt}</p>
              <Link href={featured.href} className="btn btn-primary mt-6">
                Read the story
              </Link>
            </div>
          </article>
        ) : (
          <p className="mt-10 max-w-[56ch] border-t border-line pt-6 font-serif text-xl italic text-ink-2">
            The first stories are on their way.
          </p>
        )}
      </Section>

      {featured && (
        <Section tone="alt" tight>
          <CategoryNav />
          <JournalSearch articles={articles}>
            {rest.length > 0 ? <ArticleGrid articles={rest} /> : <p className="text-ink-2">More stories are on their way.</p>}
          </JournalSearch>
        </Section>
      )}
      <JournalNewsletter />
    </>
  );
}
