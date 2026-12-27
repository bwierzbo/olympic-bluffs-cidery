import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import { getAllArticles } from '@/lib/journal';
import { keystaticCloudProject } from '@/keystatic.config';
import type { AdminJournal } from '@/lib/journal/admin-types';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const denied = requireAdmin(request);
  if (denied) return denied;
  const articles = await getAllArticles();
  const body: AdminJournal = {
    editorReady: Boolean(keystaticCloudProject) || process.env.NODE_ENV !== 'production',
    editorBase: keystaticCloudProject ? '/keystatic/branch/main' : '/keystatic',
    articles: articles.map((a) => ({
      slug: a.slug,
      title: a.title,
      site: a.site,
      draft: a.draft,
      categoryLabel: a.categoryLabel,
      publishedDate: a.publishedDate,
    })),
  };
  return NextResponse.json(body);
}
