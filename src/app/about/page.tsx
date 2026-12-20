import type { Metadata } from 'next';
import AboutPageClient from '@/components/AboutPageClient';

export const metadata: Metadata = {
  title: 'About Pin2Meet',
  description:
    'Complete guide to Pin2Meet in English and Hindi — learn how to create and open 4-digit PIN group chats without login for trips, melas, events, and phone-free zones.',
  alternates: {
    canonical: '/about',
  },
};

export default function AboutPage() {
  return <AboutPageClient />;
}
