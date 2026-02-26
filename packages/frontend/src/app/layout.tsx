import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { Providers } from './providers';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'TipJar — Arbitrum One',
  description: 'Send ETH tips, earn tier status, unlock the VIP Lounge.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="night">
      <body className={inter.className}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
