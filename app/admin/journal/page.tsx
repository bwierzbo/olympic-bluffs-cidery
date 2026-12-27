'use client';

import { useEffect, useState } from 'react';
import AdminLoginGate from '@/components/admin/AdminLoginGate';
import { apiFetch, cardClass, ErrorAlert, primaryButton, useApiError } from '../events/_shared';
import type { AdminJournal } from '@/lib/journal/admin-types';
import { SITE_KEYS, SITES, type SiteKey } from '@/lib/journal/sites';

export default function AdminJournalPage() {
  return (
    <AdminLoginGate probeUrl="/api/admin/journal" title="Journal">
      <JournalDashboard />
    </AdminLoginGate>
  );
}

type Filter = 'all' | SiteKey;

function JournalDashboard() {
  const handleError = useApiError();
  const [data, setData] = useState<AdminJournal | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('all');

  useEffect(() => {
    let cancelled = false;
    apiFetch<AdminJournal>('/api/admin/journal')
      .then((d) => {
        if (!cancelled) setData(d);
      })
      .catch((err) => {
        if (!cancelled) setLoadError(handleError(err));
      });
    return () => {
      cancelled = true;
    };
  }, [handleError]);

  const shown = data?.articles.filter((a) => filter === 'all' || a.site === 'both' || a.site === filter) ?? [];

  return (
    <div className="min-h-screen bg-gray-50 py-6">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Journal</h1>
            <p className="mt-1 text-sm text-gray-600">
              Articles for Olympic Bluffs and Salt &amp; Cedar. In the editor, “Show on” picks both websites or just one.
            </p>
          </div>
          {data?.editorReady && (
            <a href={`${data.editorBase}/collection/articles/create`} className={primaryButton}>
              New article
            </a>
          )}
        </div>

        {loadError && <ErrorAlert>{loadError}</ErrorAlert>}
        {data && !data.editorReady && (
          <div className="mb-4 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            The editor isn’t connected yet. It needs a Keystatic Cloud project, set in Vercel as
            NEXT_PUBLIC_KEYSTATIC_CLOUD_PROJECT.
          </div>
        )}
        {data?.editorReady && (
          <p className="mb-4 text-sm text-gray-600">Saved changes reach the websites, and this list, in about 5 to 10 minutes.</p>
        )}

        <div role="group" aria-label="Filter by website" className="mb-4 flex flex-wrap gap-2">
          {(['all', ...SITE_KEYS] as Filter[]).map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
              className={`rounded-md border px-3 py-2 text-sm font-medium ${
                filter === f ? 'border-sage-600 bg-sage-600 text-white' : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
              }`}
            >
              {f === 'all' ? 'All articles' : SITES[f].label}
            </button>
          ))}
        </div>

        <div className={cardClass}>
          {!data && !loadError && <p className="px-4 py-6 text-sm text-gray-500">Loading articles...</p>}
          {data && shown.length === 0 && <p className="px-4 py-8 text-center text-sm text-gray-500">No articles here yet.</p>}
          <ul className="divide-y divide-gray-100">
            {shown.map((a) => {
              const sites = a.site === 'both' ? SITE_KEYS : [a.site];
              return (
                <li key={a.slug} className="flex flex-col gap-2 px-4 py-3 md:flex-row md:items-center md:justify-between md:gap-6">
                  <div className="min-w-0">
                    <p className="font-medium text-gray-900">
                      {a.title}
                      {a.draft && (
                        <span className="ml-2 rounded-full border border-gray-200 bg-gray-100 px-2 py-0.5 text-xs text-gray-700">Draft</span>
                      )}
                    </p>
                    <p className="text-sm text-gray-500">
                      {a.categoryLabel} · {a.publishedDate} · {a.site === 'both' ? 'Both websites' : `${SITES[a.site].label} only`}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-x-4 gap-y-1 text-sm">
                    {!a.draft &&
                      sites.map((s) => (
                        <a
                          key={s}
                          href={`${SITES[s].url}/journal/${a.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="py-1.5 text-gray-600 underline underline-offset-4 hover:text-gray-900"
                        >
                          View on {SITES[s].label}
                        </a>
                      ))}
                    {data?.editorReady && (
                      <a
                        href={`${data.editorBase}/collection/articles/item/${encodeURIComponent(a.slug)}`}
                        className="py-1.5 font-medium text-sage-700 underline underline-offset-4"
                      >
                        Edit
                      </a>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}
