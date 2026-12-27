'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

/** Header and footer everywhere except the full-screen journal editor at /keystatic. */
export default function SiteChrome({
  header,
  footer,
  children,
}: {
  header: ReactNode;
  footer: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePathname();
  if (pathname === '/keystatic' || pathname.startsWith('/keystatic/')) return <>{children}</>;
  return (
    <>
      {header}
      <main className="min-h-screen">{children}</main>
      {footer}
    </>
  );
}
