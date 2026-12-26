'use client';
import { useEffect, useState } from 'react';

type Mode = 'light' | 'dark';

export function ThemeToggle() {
  const [mode, setMode] = useState<Mode>('light');
  useEffect(() => {
    setMode((document.documentElement.dataset.theme as Mode) || 'light');
  }, []);
  const toggle = () => {
    const next: Mode = mode === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem('theme', next);
    } catch {
      /* private mode */
    }
    setMode(next);
  };
  return (
    <button className="icon-btn" onClick={toggle} aria-label={`Switch to ${mode === 'dark' ? 'light' : 'dark'} theme`} title="Toggle theme">
      {mode === 'dark' ? '☀' : '☾'}
    </button>
  );
}
