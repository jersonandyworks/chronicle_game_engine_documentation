'use client';
import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { SearchPanel } from '@/components/Search';

function SearchBody() {
  const params = useSearchParams();
  const q = params.get('q') ?? '';
  return <SearchPanel initialQuery={q} autoFocus />;
}

export default function SearchPage() {
  return (
    <div className="topic" style={{ ['--brand' as string]: '#2f7fa8', ['--brand-dk' as string]: '#1d5675' } as React.CSSProperties}>
      <header className="hero hero-compact">
        <div className="hero-inner">
          <h1>Search</h1>
          <p className="hero-lead">Full-text search across every topic, filterable by category and page type.</p>
        </div>
      </header>
      <div className="content-row">
        <div className="prose wide">
          <Suspense fallback={null}>
            <SearchBody />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
