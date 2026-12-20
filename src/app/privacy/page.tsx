import type { Metadata } from 'next';
import Link from 'next/link';
import BrandLogo from '@/components/BrandLogo';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description:
    'Read the comprehensive Privacy Policy for Pin2Meet (pin2meet.xpertbite.in), including how group contact numbers, 4-digit PINs, real-time messages, 30-day creator restore, and data deletion are handled.',
  alternates: {
    canonical: '/privacy',
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function PrivacyPolicyPage() {
  const effectiveDate = 'December 20, 2026';

  return (
    <div className="min-h-[100dvh] flex flex-col bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5">
            <BrandLogo size={36} />
            <div>
              <span className="text-base font-extrabold tracking-tight text-slate-900">
                Pin2Meet
              </span>
              <p className="text-[11px] text-slate-500">Privacy &amp; Safety</p>
            </div>
          </Link>

          <Link
            href="/"
            className="rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3.5 py-2 text-xs font-bold text-slate-700 transition"
          >
            ← Back to Pin2Meet
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <article className="rounded-3xl bg-white border border-slate-200 shadow-sm p-6 sm:p-10 space-y-8">
          <div className="border-b border-slate-200 pb-6 space-y-2">
            <span className="inline-flex items-center rounded-full bg-teal-50 border border-teal-200 px-3 py-1 text-xs font-bold text-teal-800">
              Legal &amp; Data Protection
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Privacy Policy for Pin2Meet
            </h1>
            <p className="text-xs sm:text-sm text-slate-500">
              Effective Date: <strong>{effectiveDate}</strong> • Domain:{' '}
              <a
                href="https://pin2meet.xpertbite.in"
                className="text-teal-700 font-semibold hover:underline"
              >
                https://pin2meet.xpertbite.in
              </a>{' '}
              • Support Email:{' '}
              <a
                href="mailto:anilarangi6@gmail.com"
                className="text-teal-700 font-semibold hover:underline"
              >
                anilarangi6@gmail.com
              </a>
            </p>
          </div>

          <section className="space-y-2.5 text-sm text-slate-700 leading-relaxed">
            <h2 className="text-lg font-bold text-slate-900">1. Introduction &amp; Purpose</h2>
            <p>
              Welcome to <strong>Pin2Meet</strong> (accessible via{' '}
              <strong>https://pin2meet.xpertbite.in</strong> and the Pin2Meet mobile application).
              Pin2Meet is built to help families, friends, travelers, event teams, and attendees stay
              connected in crowded places (such as melas, festivals, railway stations, trips, yatras,
              weddings, and functions) or phone-free zones without requiring public account creation
              or complex registration.
            </p>
            <p>
              This Privacy Policy explains in clear detail what information is collected when you
              create or join a Pin2Meet group record, how that information is used and protected, how
              group deletion and our 30-day creator recovery window operate, and how you can contact
              us regarding privacy or permanent deletion requests.
            </p>
          </section>

          <section className="space-y-3 text-sm text-slate-700 leading-relaxed">
            <h2 className="text-lg font-bold text-slate-900">2. Information We Collect</h2>
            <p>
              Pin2Meet collects only the minimal data voluntarily entered by users to make group
              reconnection and private chat work:
            </p>
            <ul className="list-disc pl-5 space-y-2">
              <li>
                <strong>Group Creator &amp; Member Contact Details:</strong> When someone creates a
                group record, they provide the creator&apos;s display name and phone number, along
                with the names and phone numbers of other members added to the group list, and an
                optional group title or meetup spot note.
              </li>
              <li>
                <strong>4-Digit Group PIN (Cryptographically Hashed):</strong> Each group is
                protected by a 4-digit numeric PIN chosen by the creator. We{' '}
                <strong>never store your raw PIN in plaintext</strong>; the PIN is hashed using
                salted <code>scrypt</code> cryptography before being stored in our database.
              </li>
              <li>
                <strong>Private Chat Messages &amp; Presence Status:</strong> Messages you send
                inside a private group chat (including quick status messages and system events) and
                online/last-active timestamps used solely to show how many members are currently
                active inside that specific group.
              </li>
              <li>
                <strong>Session &amp; Device Storage:</strong> A signed HMAC session token is stored
                in your browser&apos;s <code>sessionStorage</code> (or the mobile app&apos;s local{' '}
                <code>SharedPreferences</code>) so your active chat does not disconnect on reload.
                Authorized Super Administrators use an HTTP-only cookie (
                <code>findme_admin_token</code>) strictly for administrative moderation.
              </li>
              <li>
                <strong>Technical &amp; Abuse-Prevention Logs:</strong> Standard server request
                metadata (such as temporary IP-based sliding-window rate-limiting counters in memory
                to prevent PIN brute-force attempts) and group lifecycle audit events (group
                created, member joined, deleted, or restored).
              </li>
            </ul>
          </section>

          <section className="space-y-2.5 text-sm text-slate-700 leading-relaxed">
            <h2 className="text-lg font-bold text-slate-900">
              3. What We Do NOT Collect or Sell
            </h2>
            <ul className="list-disc pl-5 space-y-2">
              <li>
                <strong>No Mandatory User Accounts:</strong> Public visitors do not register with
                email addresses, passwords, or social logins.
              </li>
              <li>
                <strong>No Background GPS Tracking:</strong> Pin2Meet does not track, collect, or
                upload your continuous GPS location in the background. Any meetup spot note is typed
                manually by the group creator.
              </li>
              <li>
                <strong>No Contact Book Harvesting:</strong> The mobile app and website never read,
                upload, or scrape your device&apos;s address book. You type only the specific
                contacts you want in a group.
              </li>
              <li>
                <strong>No Data Selling or Third-Party Ad Networks:</strong> We do not sell, rent,
                or trade phone numbers, names, or chat messages to advertisers, data brokers, or
                marketing agencies.
              </li>
            </ul>
          </section>

          <section className="space-y-2.5 text-sm text-slate-700 leading-relaxed">
            <h2 className="text-lg font-bold text-slate-900">
              4. How Your Information Is Used &amp; Shared
            </h2>
            <p>Information entered into a Pin2Meet group is used strictly to:</p>
            <ul className="list-disc pl-5 space-y-2">
              <li>
                Verify group membership when a user enters a matching{' '}
                <strong>Phone Number + 4-digit PIN</strong> and automatically open that private
                group chat.
              </li>
              <li>
                Display the group&apos;s saved member names, phone numbers, and real-time active
                count exclusively to other authenticated members of that same group.
              </li>
              <li>
                Allow you to tap <strong>Call</strong> to open your phone&apos;s native dialer (
                <code>tel:</code> link) to call another group member—all voice calls occur directly
                over your carrier or device dialer, not through our servers.
              </li>
              <li>
                Deliver real-time chat messages via Socket.IO WebSockets or encrypted HTTPS REST
                Live Sync.
              </li>
              <li>
                Allow authorized administrators on the protected Super Admin dashboard to handle
                abuse reports, emergency helpdesk PIN resets, Bin restores, or permanent database
                purges.
              </li>
            </ul>
          </section>

          <section className="space-y-2.5 text-sm text-slate-700 leading-relaxed">
            <h2 className="text-lg font-bold text-slate-900">
              5. Deletion, 30-Day Creator Restore Window &amp; Data Retention
            </h2>
            <p>
              Pin2Meet puts group control in the hands of the group creator:
            </p>
            <ul className="list-disc pl-5 space-y-2">
              <li>
                <strong>Creator-Controlled Deletion:</strong> Only the group creator (logged in with
                the creator&apos;s phone number and PIN) can delete the chat. Upon deletion, all
                active sessions are closed immediately and the group moves to the administrative Bin.
              </li>
              <li>
                <strong>What Team Members See After Deletion:</strong> If a non-creator team member
                enters their registered phone number and matching PIN within 30 days of deletion,
                they cannot open the chat; instead, they see a notice showing the group name, the
                creator&apos;s name and phone number, and a prompt indicating only the creator can
                restore it (or they can start a new group). Incorrect PIN entries reveal no record
                details.
              </li>
              <li>
                <strong>30-Day Creator Recovery Limit:</strong> The creator may restore a
                creator-deleted chat within <strong>30 calendar days</strong> of deletion by
                entering the creator&apos;s phone number and PIN. After 30 days have elapsed, the
                creator self-restore option automatically expires and cannot be used.
              </li>
              <li>
                <strong>Permanent Purge:</strong> Deleted records can be permanently erased from our
                MongoDB database (all group metadata, members, and messages removed) through the
                Super Admin purge / Empty Bin action or upon verified user deletion request.
              </li>
            </ul>
          </section>

          <section className="space-y-2.5 text-sm text-slate-700 leading-relaxed">
            <h2 className="text-lg font-bold text-slate-900">6. Data Security</h2>
            <p>
              We apply industry-standard safeguards to protect your data in transit and at rest:
            </p>
            <ul className="list-disc pl-5 space-y-2">
              <li>HTTPS/TLS encryption for all web, mobile API, and real-time connections.</li>
              <li>
                Per-group salted <code>scrypt</code> cryptographic hashing for login verification, plus
                AES-256-GCM encrypted PIN storage so only the authenticated group creator can view
                assigned 4-digit PINs inside the group contacts list.
              </li>
              <li>
                HMAC-SHA256 signed session tokens and sliding-window rate limiting on login and
                restore endpoints.
              </li>
              <li>
                Please note that any system accessible via a 4-digit PIN relies on keeping your
                PIN private within your trusted group. Do not share sensitive financial details,
                government IDs, or private passwords inside temporary group chats.
              </li>
            </ul>
          </section>

          <section className="space-y-2.5 text-sm text-slate-700 leading-relaxed">
            <h2 className="text-lg font-bold text-slate-900">7. Mobile App Permissions</h2>
            <p>
              The Pin2Meet Android/mobile application requests only minimal permissions required for
              core functionality:
            </p>
            <ul className="list-disc pl-5 space-y-2">
              <li>
                <strong>Internet Access:</strong> Required to create records, verify Phone + PIN, and
                exchange real-time messages.
              </li>
              <li>
                <strong>Media Attachments:</strong> Photos you explicitly choose to send in a group
                chat are uploaded securely via Cloudinary as image-only media.
              </li>
              <li>
                <strong>Phone Dialer Intent (<code>tel:</code>):</strong> Used only when you
                explicitly tap a <em>Call</em> button to open your device&apos;s native dialer with
                that group member&apos;s or creator&apos;s number pre-filled.
              </li>
            </ul>
          </section>

          <section className="space-y-2.5 text-sm text-slate-700 leading-relaxed">
            <h2 className="text-lg font-bold text-slate-900">8. Children&apos;s Privacy</h2>
            <p>
              Pin2Meet is intended for general group coordination by families, adults, and event
              organizers. While parents or guardians may include a family member&apos;s emergency
              contact details during crowded melas or trips, children under 13 should only use the
              service under direct parental or guardian supervision. If you believe a minor&apos;s
              information was entered without consent, please email us immediately for permanent
              removal.
            </p>
          </section>

          <section className="space-y-2.5 text-sm text-slate-700 leading-relaxed">
            <h2 className="text-lg font-bold text-slate-900">
              9. Your Rights &amp; Data Deletion Requests
            </h2>
            <p>
              You may request immediate deletion or permanent purging of any group record, phone
              number, or chat history associated with your phone number—or ask questions about this
              Privacy Policy—at any time by contacting us directly. Please include your group code
              (for example, <code>001</code>) or registered phone number so we can verify and
              process your request promptly.
            </p>
          </section>

          <section className="space-y-2.5 text-sm text-slate-700 leading-relaxed">
            <h2 className="text-lg font-bold text-slate-900">
              10. Changes to This Privacy Policy
            </h2>
            <p>
              We may update this Privacy Policy periodically as Pin2Meet evolves. Any changes will
              be posted on this page with an updated Effective Date. Continued use of Pin2Meet after
              updates take effect constitutes acceptance of the revised policy.
            </p>
          </section>

          <section className="rounded-2xl border border-teal-200 bg-teal-50/70 p-5 space-y-2 text-sm text-slate-800">
            <h2 className="text-base font-bold text-teal-950">11. Contact Information</h2>
            <p>
              For privacy questions, support, abuse reports, or permanent data deletion requests,
              contact the Pin2Meet team:
            </p>
            <p className="font-semibold">
              Email:{' '}
              <a
                href="mailto:anilarangi6@gmail.com"
                className="text-teal-700 underline hover:text-teal-900"
              >
                anilarangi6@gmail.com
              </a>
            </p>
            <p className="font-semibold">
              Website:{' '}
              <a
                href="https://pin2meet.xpertbite.in"
                className="text-teal-700 underline hover:text-teal-900"
              >
                https://pin2meet.xpertbite.in
              </a>
            </p>
          </section>
        </article>
      </main>

      <footer className="border-t border-slate-200 bg-white py-5 px-4 sm:px-6 text-xs text-slate-500">
        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <p>© 2026 Pin2Meet • https://pin2meet.xpertbite.in</p>
          <a href="mailto:anilarangi6@gmail.com" className="font-semibold text-teal-700 hover:underline">
            anilarangi6@gmail.com
          </a>
        </div>
      </footer>
    </div>
  );
}
