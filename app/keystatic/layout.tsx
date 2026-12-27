import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { keystaticCloudProject } from '@/keystatic.config';
import KeystaticApp from './KeystaticApp';

export const metadata: Metadata = {
  title: 'Journal editor',
  robots: { index: false, follow: false },
};

/** Local mode writes to this machine's files, so outside dev the editor needs Keystatic Cloud. */
export default function KeystaticLayout() {
  if (process.env.NODE_ENV === 'production' && !keystaticCloudProject) notFound();
  return <KeystaticApp />;
}
