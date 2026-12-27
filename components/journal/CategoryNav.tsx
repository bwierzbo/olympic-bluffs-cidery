import Link from 'next/link';
import { categories } from '@/lib/journal';

export default function CategoryNav({ active }: { active?: string }) {
  return (
    <nav aria-label="Journal categories">
      <ul className="flex flex-wrap gap-2">
        {[{ slug: undefined, label: 'All', href: '/journal' }, ...categories].map((c) => (
          <li key={c.href}>
            <Link
              href={c.href}
              aria-current={c.slug === active ? 'page' : undefined}
              className={`inline-flex min-h-11 items-center rounded-full border px-4 text-[13px] leading-none transition-colors ${
                c.slug === active ? 'border-ink bg-ink text-white' : 'border-line text-ink-2 hover:border-ink hover:text-ink'
              }`}
            >
              {c.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
