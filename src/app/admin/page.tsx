import type { Metadata } from 'next';
import AdminDashboard from '@/components/AdminDashboard';

export const metadata: Metadata = {
  title: 'Super Admin Dashboard — Pin2Meet',
  description: 'Pin2Meet Super Admin portal for live group monitoring, Bin management, and audit logs.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminPage() {
  return <AdminDashboard />;
}
