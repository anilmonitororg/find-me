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

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim() || 'https://pin2meet.xpertbite.in';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'Pin2Meet (Pin Two Meet) — Make a Team for Trips, Melas, Functions & Phone-Free Zones',
    template: '%s | Pin2Meet',
  },
  description:
    'Pin2Meet (PIN2meet / pin two meet) lets you make a team for a trip, mela, wedding, concert, or any function without login. Save group phone numbers with a 4–6 digit PIN and reconnect, call, or chat live from any phone.',
  keywords: [
    'Pin2Meet',
    'PIN2meet',
    'pin two meet',
    'pin 2 meet',
    'pin to meet',
    'pintomeet',
    'make team for trip',
    'make group for trip without login',
    'mela crowd group finder',
    'kumbh mela family reconnect app',
    'function team coordination app',
    'wedding event group chat without app',
    'festival squad finder',
    'yatra pilgrimage family contact list',
    'no phone zone group chat',
    'lost phone emergency contact PIN',
    'private PIN group chat',
    'temporary group chat no signup',
    '4 digit PIN team chat',
    'find lost friend in crowd',
    'borrow friend phone reconnect',
    'instant crowd safety chat',
  ],
  applicationName: 'Pin2Meet',
  category: 'Communication',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    url: '/',
    siteName: 'Pin2Meet',
    title: 'Pin2Meet (Pin Two Meet) — Make a Team for Trips, Melas, Functions & Phone-Free Zones',
    description:
      'No signup needed. Add your trip, mela, or function group numbers with a 4–6 digit PIN and reconnect from any phone instantly.',
    images: [{ url: '/icon-512.png', width: 512, height: 512, alt: 'Pin2Meet logo' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Pin2Meet (Pin Two Meet) — Private PIN Group Chat for Trips, Melas & Events',
    description:
      'Make a team for trips, melas, or functions in seconds. Enter any registered phone number + 4–6 digit PIN from any device to call and chat live.',
    images: ['/icon-512.png'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-snippet': -1,
      'max-image-preview': 'large',
    },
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

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebApplication',
      name: 'Pin2Meet',
      alternateName: ['PIN2meet', 'Pin Two Meet', 'Pin 2 Meet'],
      url: siteUrl,
      applicationCategory: 'CommunicationApplication',
      operatingSystem: 'Web, Android, iOS',
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'INR',
      },
      description:
        'No-login group reconnect and private PIN chat for trips, melas, festivals, weddings, functions, and phone-free zones.',
    },
    {
      '@type': 'FAQPage',
      mainEntity: [
        {
          '@type': 'Question',
          name: 'How does Pin2Meet (Pin Two Meet) work for trips, melas, or functions?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Create a group record with your name, phone number, and your team or family members’ numbers along with a 4–6 digit numeric PIN. Anyone in the group can later open Pin2Meet from any phone, enter their number and PIN, see everyone’s contact details, call directly, and chat live.',
          },
        },
        {
          '@type': 'Question',
          name: 'Do users need to create an account or sign up on Pin2Meet?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'No. Public users do not need to register or create an account. Just enter any saved phone number and your 4–6 digit group PIN to unlock the private chat immediately.',
          },
        },
        {
          '@type': 'Question',
          name: 'Who can delete or restore a Pin2Meet group chat?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Only the group creator can delete the chat. Once deleted, team members see the creator’s name and phone number, while the creator can restore the deleted record within 30 days using their phone number and PIN.',
          },
        },
      ],
    },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body className="min-h-[100dvh] bg-slate-50 text-slate-900 font-sans antialiased selection:bg-teal-100 selection:text-teal-900">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        {children}
      </body>
    </html>
  );
}
