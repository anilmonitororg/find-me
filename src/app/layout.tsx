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
    default:
      'Pin2Meet (Pin 2 Meet / Pin Two Meet) — Crowd Group Finder, Kumbh Mela Family Reconnect & Temporary PIN Chat',
    template: '%s | Pin2Meet',
  },
  description:
    'Pin2Meet (PIN2meet, Pin 2 Meet, Pin Two Meet, Pin 2 Met) is a no-login crowd group finder, Kumbh Mela family reconnect, yatra group tracker, wedding & function team app, and no phone zone group chat. Save up to 500 10-digit phone numbers with a 4-digit PIN to call or chat from any phone.',
  keywords: [
    // Brand spellings, spacing & common typos
    'Pin2Meet',
    'PIN2meet',
    'pin two meet',
    'pin 2 meet',
    'pin to meet',
    'pintomeet',
    'pin2met',
    'pin 2 met',
    'pin to met',
    'pinto meet',
    'pin2 meet',
    'pin 2meet',
    'pin2meeet',
    'pin-2-meet',
    'पिनटूमीट',
    'पिन 2 मीट',
    'पिन टू मीट',
    // English core & event keywords
    'crowd group finder',
    'kumbh mela family reconnect',
    'wedding and all function team app',
    'wedding & all function team app',
    'yatra group tracker',
    'no phone zone group chat',
    'lost phone reconnect',
    'temporary group chat no signup',
    '4 digit PIN team chat',
    '6 digit PIN private group chat',
    'make team for trip',
    'make team for mela',
    'group contact list without login',
    'find lost friends in crowd',
    'festival squad reconnect',
    'borrow friend phone emergency chat',
    'temple locker no phone reconnect',
    'exam center phone free zone chat',
    'college tour squad chat',
    'concert meetup pin chat',
    // Hinglish search terms
    'bheed me kho jaye to kaise dhundhe',
    'mela me parivar se kaise mile',
    'kumbh mela me family reconnect kaise kare',
    'bina phone ke dost ya family se baat kaise kare',
    'bina login private group chat app',
    'trip ke liye team group kaise banaye',
    'shadi function team contact list app',
    'yatra me group kaise track kare',
    'pin dalkar chat kaise khole',
    'kisi ke bhi phone se chat open kare',
    'no login emergency group chat india',
    // Hindi (Devanagari) search terms
    'भीड़ में खो जाने पर परिवार को कैसे ढूंढें',
    'कुंभ मेला परिवार रीकनेक्ट ऐप',
    'बिना लॉगिन प्राइवेट ग्रुप चैट',
    'ट्रिप और यात्रा ग्रुप नंबर लिस्ट',
    'शादी फंक्शन टीम कॉन्टैक्ट ऐप',
    'बिना फोन के परिवार से संपर्क कैसे करें',
    '4 अंक का पिन ग्रुप चैट',
  ],
  applicationName: 'Pin2Meet',
  category: 'Communication',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    url: '/',
    siteName: 'Pin2Meet',
    title:
      'Pin2Meet (Pin 2 Meet) — Crowd Group Finder, Mela Family Reconnect & Temporary PIN Chat',
    description:
      'Make a team for trips, Kumbh Mela, yatras, weddings, or phone-free zones with zero signup. Enter any registered 10-digit phone number + 4-digit PIN from any device to call and chat live.',
    images: [{ url: '/icon-512.png', width: 512, height: 512, alt: 'Pin2Meet logo' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Pin2Meet (Pin Two Meet) — No-Signup 4-Digit PIN Group Chat',
    description:
      'Crowd group finder, yatra group tracker & lost phone reconnect. Add numbers + PIN and open chat from any phone.',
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
      '@type': 'WebSite',
      name: 'Pin2Meet',
      alternateName: [
        'PIN2meet',
        'Pin 2 Meet',
        'Pin Two Meet',
        'Pin To Meet',
        'Pintomeet',
        'Pin2Met',
        'Pin 2 Met',
        'पिनटूमीट',
      ],
      url: siteUrl,
      inLanguage: ['en-IN', 'hi-IN'],
    },
    {
      '@type': 'WebApplication',
      name: 'Pin2Meet',
      alternateName: [
        'PIN2meet',
        'Pin Two Meet',
        'Pin 2 Meet',
        'Pin To Meet',
        'Pintomeet',
        'Pin2Met',
        'Pin 2 Met',
      ],
      url: siteUrl,
      applicationCategory: 'CommunicationApplication',
      operatingSystem: 'Web, Android, iOS',
      inLanguage: ['en', 'hi'],
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'INR',
      },
      featureList: [
        'No login or signup temporary group chat',
        '4-digit numeric PIN protection (up to 500 people per group)',
        'Crowd group finder & Kumbh Mela family reconnect',
        'Yatra, trip, wedding & function team contact list with one-tap calling',
        'No phone zone & lost phone reconnect from any borrowed device',
        'Creator-only delete with 30-day restore window',
      ],
      description:
        'Crowd group finder, Kumbh Mela family reconnect, yatra group tracker, wedding & function team app, and temporary PIN group chat without signup.',
    },
    {
      '@type': 'FAQPage',
      mainEntity: [
        {
          '@type': 'Question',
          name: 'How does Pin2Meet (Pin 2 Meet / Pin Two Meet) work as a crowd group finder or Kumbh Mela family reconnect tool?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Create a group record with your name, 10-digit phone number, and up to 500 family or team numbers along with a 4-digit PIN. In a crowded mela, festival, or yatra, anyone in the group can open Pin2Meet on any phone, enter their phone number and PIN, see all saved contacts, call in one tap, and chat live.',
          },
        },
        {
          '@type': 'Question',
          name: 'Can I use Pin2Meet for a no phone zone group chat, lost phone reconnect, or temporary group chat without signup?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Yes. Pin2Meet requires no account or app login. If your phone is in a temple/exam locker or battery dies during a trip, borrow someone else’s phone, enter any saved 10-digit number and the 4-digit PIN, and your private group chat opens automatically.',
          },
        },
        {
          '@type': 'Question',
          name: 'Bheed, mela, trip ya shadi function me kho jaye to Pin2Meet kaise madad karta hai?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Trip, yatra, Kumbh Mela ya shadi function se pehle creator sabhi members ke naam aur 10-digit phone number ek 4-digit PIN ke sath save kar deta hai. Baad me kisi bhi phone se apna number aur PIN dalkar bina login kiye sabke number dekh sakte hain, call kar sakte hain aur live chat kar sakte hain.',
          },
        },
        {
          '@type': 'Question',
          name: 'Is Pin2Meet the same as PIN2meet, Pin 2 Meet, Pin Two Meet, or Pin 2 Met?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Yes. All variations such as Pin2Meet, PIN2meet, Pin 2 Meet, Pin Two Meet, Pintomeet, and Pin 2 Met refer to this platform at pin2meet.xpertbite.in.',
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
