import Image from 'next/image';
import Link from 'next/link';
import type { ArticleSummary } from '@/lib/journal';

export default function ArticleCard({ article, as: Heading = 'h2' }: { article: ArticleSummary; as?: 'h2' | 'h3' }) {
  return (
    <article className="group flex h-full w-full flex-col border border-line bg-paper">
      <Link href={article.href} tabIndex={-1} aria-hidden className="relative block aspect-[3/2] overflow-hidden bg-ground-2">
        <Image
          src={article.heroImage}
          alt=""
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          className="object-cover"
        />
      </Link>
      <div className="flex flex-1 flex-col p-5">
        <p className="text-[13px] text-ink-2">
          {article.categoryLabel} · {article.displayDate}
        </p>
        <Heading className="mt-2 font-serif text-[22px] leading-tight">
          <Link href={article.href} className="underline-offset-4 hover:underline">
            {article.title}
          </Link>
        </Heading>
        <p className="mt-3 line-clamp-3 text-[14.5px] leading-relaxed text-ink-2">{article.excerpt}</p>
      </div>
    </article>
  );
}
