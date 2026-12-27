'use client';

import { useState, type ReactNode } from 'react';
import type { ArticleSummary } from '@/lib/journal';
import ArticleGrid from './ArticleGrid';

const normalize = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

/** Filters the published article summaries in the browser; shows `children` until something is typed. */
export default function JournalSearch({ articles, children }: { articles: ArticleSummary[]; children: ReactNode }) {
  const [query, setQuery] = useState('');
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  const results = articles.filter((a) => {
    const text = normalize(`${a.title} ${a.excerpt} ${a.categoryLabel}`);
    return terms.every((t) => text.includes(t));
  });

  return (
    <>
      <form role="search" onSubmit={(e) => e.preventDefault()} className="mt-4 max-w-sm">
        <label htmlFor="journal-search" className="sr-only">
          Search the journal
        </label>
        <input
          id="journal-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search the journal"
          className="min-h-11 w-full rounded-full border border-line bg-paper px-5 text-sm placeholder:text-ink-2 focus:border-ink focus:outline-none"
        />
      </form>
      <div className="mt-10">
        {terms.length === 0 ? (
          children
        ) : (
          <>
            <p role="status" className="mb-6 text-sm text-ink-2">
              {results.length === 0
                ? `No stories match “${query.trim()}”.`
                : `${results.length} ${results.length === 1 ? 'story matches' : 'stories match'} “${query.trim()}”.`}
            </p>
            <ArticleGrid articles={results} />
          </>
        )}
      </div>
    </>
  );
}
