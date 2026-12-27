import { collection, config, fields } from '@keystatic/core';

/**
 * Journal editor (Keystatic) for BOTH sites. Articles are Markdoc files in
 * content/journal/. "Show on" decides which site lists an article:
 *   - Olympic Bluffs renders its own at /journal.
 *   - Salt & Cedar (separate repo) reads /api/journal/feed/salt-and-cedar.
 *
 * Storage: local files in `npm run dev`. With NEXT_PUBLIC_KEYSTATIC_CLOUD_PROJECT
 * ("team/project" from keystatic.cloud) the owners edit on the live site: each
 * save is a commit to main, which Vercel deploys. This repo is public on
 * GitHub, so "Draft" hides an article from the websites, not from GitHub.
 */
export const keystaticCloudProject = process.env.NEXT_PUBLIC_KEYSTATIC_CLOUD_PROJECT;

export const journalCategories = [
  { label: 'Travel', value: 'travel' },
  { label: 'Food & Recipes', value: 'food-and-recipes' },
  { label: 'Farm Life', value: 'farm-life' },
  { label: 'Nature', value: 'nature' },
  { label: 'Local Experiences', value: 'local-experiences' },
] as const;

export default config({
  storage: keystaticCloudProject ? { kind: 'cloud' } : { kind: 'local' },
  ...(keystaticCloudProject ? { cloud: { project: keystaticCloudProject } } : {}),
  ui: { brand: { name: 'Olympic Bluffs + Salt & Cedar' } },
  collections: {
    articles: collection({
      label: 'Journal articles',
      slugField: 'title',
      path: 'content/journal/*',
      format: { contentField: 'body' },
      entryLayout: 'content',
      columns: ['title', 'site', 'publishedDate', 'draft'],
      schema: {
        title: fields.slug({
          name: { label: 'Title', validation: { length: { min: 3, max: 120 } } },
          slug: { label: 'Web address', description: 'The end of the article’s link: …/journal/this-part' },
        }),
        site: fields.select({
          label: 'Show on',
          description: 'Which journal this article appears in.',
          options: [
            { label: 'Both websites', value: 'both' },
            { label: 'Olympic Bluffs only', value: 'olympic-bluffs' },
            { label: 'Salt & Cedar only', value: 'salt-and-cedar' },
          ],
          defaultValue: 'both',
        }),
        publishedDate: fields.date({
          label: 'Publish date',
          defaultValue: { kind: 'today' },
          validation: { isRequired: true },
        }),
        category: fields.select({ label: 'Category', options: [...journalCategories], defaultValue: 'farm-life' }),
        excerpt: fields.text({
          label: 'Short summary',
          description: 'One or two sentences shown on the Journal page and in search results.',
          multiline: true,
          validation: { length: { min: 20, max: 300 } },
        }),
        heroImage: fields.image({
          label: 'Main photo',
          directory: 'public/images/journal',
          publicPath: '/images/journal/',
          validation: { isRequired: true },
        }),
        heroAlt: fields.text({
          label: 'Main photo description',
          description: 'Describe the photo for people using screen readers.',
          validation: { length: { min: 3, max: 160 } },
        }),
        featured: fields.checkbox({ label: 'Feature at the top of the Journal page', defaultValue: false }),
        draft: fields.checkbox({ label: 'Draft (hidden from the websites)', defaultValue: false }),
        seo: fields.object(
          {
            metaTitle: fields.text({
              label: 'Search title',
              description: 'Optional. Defaults to the article title. Aim for under 60 characters.',
              validation: { length: { max: 70 } },
            }),
            metaDescription: fields.text({
              label: 'Search description',
              description: 'Optional. Defaults to the short summary. Aim for 120–155 characters.',
              multiline: true,
              validation: { length: { max: 170 } },
            }),
            shareImage: fields.image({
              label: 'Social sharing photo',
              description: 'Optional. Defaults to the main photo.',
              directory: 'public/images/journal',
              publicPath: '/images/journal/',
            }),
            noindex: fields.checkbox({ label: 'Hide from search engines', defaultValue: false }),
          },
          { label: 'Search engines & sharing' }
        ),
        body: fields.markdoc({
          label: 'Article',
          options: {
            heading: [2, 3],
            image: { directory: 'public/images/journal', publicPath: '/images/journal/' },
          },
        }),
      },
    }),
  },
});
