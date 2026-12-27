'use client';

import { useState } from 'react';

/** Plain share links: no third-party scripts or trackers load on the page. */
export default function ShareLinks({ url, title, image }: { url: string; title: string; image: string }) {
  const [copied, setCopied] = useState<'idle' | 'done' | 'failed'>('idle');
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(title);
  const links = [
    { label: 'Facebook', href: `https://www.facebook.com/sharer/sharer.php?u=${u}` },
    { label: 'Pinterest', href: `https://pinterest.com/pin/create/button/?url=${u}&media=${encodeURIComponent(image)}&description=${t}` },
    { label: 'X', href: `https://x.com/intent/post?url=${u}&text=${t}` },
  ];

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied('done');
    } catch {
      setCopied('failed');
    }
    setTimeout(() => setCopied('idle'), 2500);
  }

  const item =
    'inline-flex min-h-11 items-center rounded-full border border-line px-4 text-[13px] text-ink-2 transition-colors hover:border-ink hover:text-ink';

  return (
    <div className="flex flex-wrap items-center gap-2">
      <p className="mr-2 font-serif text-lg italic text-ink-2">Share this story</p>
      {links.map((l) => (
        <a key={l.label} href={l.href} target="_blank" rel="noopener noreferrer" className={item}>
          {l.label}
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      ))}
      <a href={`mailto:?subject=${t}&body=${encodeURIComponent(`${title}\n\n${url}`)}`} className={item}>
        Email
      </a>
      <button type="button" onClick={copy} className={item}>
        <span aria-live="polite">
          {copied === 'done' ? 'Link copied' : copied === 'failed' ? 'Copy failed' : 'Copy link'}
        </span>
      </button>
    </div>
  );
}
