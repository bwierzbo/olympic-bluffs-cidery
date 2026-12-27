import type { SiteKey } from './sites';

/** Shape of GET /api/admin/journal, shared with app/admin/journal. */
export interface AdminJournal {
  /** False on the live site until Keystatic Cloud is connected. */
  editorReady: boolean;
  editorBase: string;
  articles: Array<{
    slug: string;
    title: string;
    site: SiteKey | 'both';
    draft: boolean;
    categoryLabel: string;
    publishedDate: string;
  }>;
}
