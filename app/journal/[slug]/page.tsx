import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import ArticleGrid from '@/components/journal/ArticleGrid';
import JournalNewsletter from '@/components/journal/JournalNewsletter';
import ShareLinks from '@/components/journal/ShareLinks';
import { Eyebrow, Section, SectionTitle } from '@/components/site/Section';
import { absoluteUrl, getArticle, getArticles, getRelated, renderBody } from '@/lib/journal';

export async function generateStaticParams() {
  return (await getArticles()).map((a) => ({ slug: a.slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const article = await getArticle((await params).slug);
  if (!article) return {};
  const { seo } = article;
  return {
    title: `${seo.title} · Olympic Bluffs`,
    description: seo.description,
    alternates: { canonical: article.href },
    robots: seo.noindex ? { index: false, follow: true } : undefined,
    openGraph: {
      type: 'article',
      title: seo.title,
      description: seo.description,
      url: article.href,
      publishedTime: article.publishedDate,
      section: article.categoryLabel,
      images: [{ url: seo.image, alt: article.heroAlt }],
    },
    twitter: { card: 'summary_large_image', title: seo.title, description: seo.description, images: [seo.image] },
  };
}

export default async function JournalArticlePage({ params }: Props) {
  const article = await getArticle((await params).slug);
  if (!article) notFound();
  const related = await getRelated(article);
  const url = absoluteUrl(article.href);
  const org = { '@type': 'Organization', name: 'Olympic Bluffs Cidery & Lavender Farm', url: absoluteUrl('/') };
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: article.title,
    description: article.seo.description,
    image: [absoluteUrl(article.seo.image)],
    datePublished: article.publishedDate,
    articleSection: article.categoryLabel,
    mainEntityOfPage: url,
    author: org,
    publisher: org,
  };

  return (
    <>
      <article>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
        />
        <header className="container-x pt-14 sm:pt-16">
          <div className="mx-auto max-w-3xl">
            <nav aria-label="Breadcrumb" className="text-[13px] text-ink-2">
              <Link href="/journal" className="underline underline-offset-4">
                Journal
              </Link>
              <span aria-hidden> / </span>
              <Link href={`/journal/category/${article.category}`} className="underline underline-offset-4">
                {article.categoryLabel}
              </Link>
            </nav>
            <SectionTitle as="h1" size="lg" className="mt-4">
              {article.title}
            </SectionTitle>
            <p className="mt-5 text-lg leading-relaxed text-ink-2">{article.excerpt}</p>
            <p className="mt-4 text-[13px] text-ink-2">
              <time dateTime={article.publishedDate}>{article.displayDate}</time> · {article.readingMinutes} min read
            </p>
          </div>
        </header>
        <div className="container-x mt-10">
          <div className="relative mx-auto aspect-[3/2] max-w-5xl overflow-hidden bg-ground-2 sm:aspect-[16/9]">
            <Image src={article.heroImage} alt={article.heroAlt} fill priority sizes="(max-width: 1024px) 100vw, 1024px" className="object-cover" />
          </div>
        </div>
        <div className="container-x py-14">
          <div className="mx-auto max-w-2xl">
            <div dangerouslySetInnerHTML={{ __html: renderBody(article.body) }} />
            <div className="mt-14 border-t border-line pt-8">
              <ShareLinks url={url} title={article.title} image={absoluteUrl(article.seo.image)} />
            </div>
          </div>
        </div>
      </article>

      <Section tone="strait" tight>
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <Eyebrow>Come see it for yourself</Eyebrow>
            <SectionTitle size="sm" className="max-w-[28ch]">
              Spend an afternoon on the farm, or stay the night next door
            </SectionTitle>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/visit" className="btn btn-primary">
              Plan a visit
            </Link>
            <Link href="/stay" className="btn btn-secondary">
              Stay at Salt &amp; Cedar
            </Link>
          </div>
        </div>
      </Section>

      {related.length > 0 && (
        <Section>
          <SectionTitle size="sm" className="mb-8">
            More from the journal
          </SectionTitle>
          <ArticleGrid articles={related} as="h3" />
        </Section>
      )}
      <JournalNewsletter />
    </>
  );
}
