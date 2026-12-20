import type { Metadata } from 'next';
import CreatePageClient from '@/components/CreatePageClient';

export const metadata: Metadata = {
  title: 'Create Group',
  description:
    'Create a private 4-digit PIN group on Pin2Meet and add up to 500 phone numbers without signup.',
  alternates: {
    canonical: '/create',
  },
};

export default function CreateGroupPage() {
  return <CreatePageClient />;
}
