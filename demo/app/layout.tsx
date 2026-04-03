import './globals.css';
import type { ReactNode } from 'react';

export const metadata = {
  title: 'snuggly-nudger demo',
  description: 'Demo app for snuggly-nudger package',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
