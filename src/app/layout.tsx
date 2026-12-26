import type { Metadata, Viewport } from 'next';
import 'highlight.js/styles/atom-one-dark.css';
import './globals.css';
import { getNav } from '@/lib/content';
import { NavProvider } from '@/components/NavContext';
import { AppShell } from '@/components/AppShell';

export const metadata: Metadata = {
  title: {
    default: 'raylib game dev docs',
    template: '%s · raylib game dev docs',
  },
  description:
    'Documentation for the raylib 2D game engine: scaffold.sh, the physics and enemy engines, the 2D editor and every scripting helper.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#2f7fa8',
};

// runs before paint so the saved / preferred theme never flashes
const themeScript = `(function(){try{var t=localStorage.getItem('theme');if(!t){t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme='light'}})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const nav = getNav();
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <NavProvider nav={nav}>
          <AppShell>{children}</AppShell>
        </NavProvider>
      </body>
    </html>
  );
}
