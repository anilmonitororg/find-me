import type { Metadata, Viewport } from 'next';
import { JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';

const sans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

const mono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim() || 'https://finddmenew.vercel.app';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'Pin2Meet — Private PIN Group Chat for Crowds & Phone-Free Zones',
    template: '%s | Pin2Meet',
  },
  description:
    'Pin2Meet lets your squad or family save phone numbers with a 4–6 digit PIN—no signup needed. Reconnect, call, and chat live from any phone in crowds or phone-free zones.',
  keywords: [
    'Pin2Meet',
    'pin to meet',
    'PIN group chat',
    'crowd finder app',
    'no phone zone reconnect',
    'emergency group chat',
    'lost in crowd reconnect',
  ],
  applicationName: 'Pin2Meet',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    url: '/',
    siteName: 'Pin2Meet',
    title: 'Pin2Meet — Private PIN Group Chat for Crowds & Phone-Free Zones',
    description:
      'Add your group phone numbers, set a 4–6 digit PIN, and open your private chat from any phone instantly.',
    images: [{ url: '/icon-512.png', width: 512, height: 512, alt: 'Pin2Meet logo' }],
  },
  twitter: {
    card: 'summary',
    title: 'Pin2Meet — Private PIN Group Chat',
    description:
      'No signup needed. Save your group numbers with a 4–6 digit PIN and reconnect from any phone.',
    images: ['/icon-512.png'],
  },
  robots: {
    index: true,
    follow: true,
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Pin2Meet',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
  themeColor: '#0d9488',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body className="min-h-[100dvh] bg-slate-50 text-slate-900 font-sans antialiased selection:bg-teal-100 selection:text-teal-900">
        {children}
      </body>
    </html>
  );
}
