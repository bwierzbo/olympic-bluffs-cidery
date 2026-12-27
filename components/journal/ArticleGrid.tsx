import type { ArticleSummary } from '@/lib/journal';
import ArticleCard from './ArticleCard';

export default function ArticleGrid({ articles, as }: { articles: ArticleSummary[]; as?: 'h2' | 'h3' }) {
  return (
    <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {articles.map((a) => (
        <li key={a.slug} className="flex">
          <ArticleCard article={a} as={as} />
        </li>
      ))}
    </ul>
  );
}
