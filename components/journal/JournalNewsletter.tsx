import NewsletterForm from '@/components/site/NewsletterForm';
import { Eyebrow, Section, SectionTitle } from '@/components/site/Section';

export default function JournalNewsletter() {
  return (
    <Section tone="dark" tight>
      <div className="grid items-end gap-6 md:grid-cols-2">
        <div>
          <Eyebrow className="text-white/70">Newsletter</Eyebrow>
          <SectionTitle size="sm">Get new stories and farm news by email</SectionTitle>
        </div>
        <NewsletterForm source="journal" />
      </div>
    </Section>
  );
}
