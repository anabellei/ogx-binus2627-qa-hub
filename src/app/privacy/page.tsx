import type { Metadata } from "next";
import Link from "next/link";

/** Public page (see middleware.ts). Google asks for this link on the Branding page of the sign-in project. */
export const metadata: Metadata = { title: "Privacy policy | oGX QA Hub" };

const SECTIONS: { title: string; body: React.ReactNode }[] = [
  { title: "What this app is", body: <p>oGX QA Hub is an internal tool for the outgoing exchange (oGX) team of AIESEC in BINUS. The team uses it to file exchange documents in Google Drive, track them in Google Sheets and prepare audits. Only people on the team list can use it.</p> },
  { title: "What it uses from your Google account", body: <ul>
    <li><b>Name, email address and profile picture:</b> to sign you in, check that you are on the team and show who did what.</li>
    <li><b>Google Drive:</b> to upload, rename, move, copy, link and share documents in the team&apos;s folders, and to manage which teammates can open those folders.</li>
    <li><b>Google Sheets:</b> to read and update the team&apos;s tracker and audit sheets.</li>
  </ul> },
  { title: "Which files it opens", body: <p>Google&apos;s permission covers all of your Drive and Sheets, because Google offers no smaller option that fits folders shared by a team. The app itself only works with the folders and sheets the team connected in Setup, and files you upload or link yourself. It does not look through your other files.</p> },
  { title: "What is stored, and where", body: <ul>
    <li>Documents, sheets, the team list (names, emails and roles), settings and reminders are stored in the team&apos;s own Google Drive. The app has no separate database.</li>
    <li>An encrypted cookie in your browser keeps you signed in for up to 30 days. Your browser also remembers whether you chose light or dark mode.</li>
    <li>The website runs on Vercel, which passes this data along while the app works and may keep technical logs, such as the time of a visit and an IP address.</li>
  </ul> },
  { title: "Who can see it", body: <p>People on the team, and anyone the team gives access to its Drive folders. When an audit is ready, an admin can share the audit files with AIESEC&apos;s auditors. Data is never sold and never used for advertising, and it is not used to train AI models.</p> },
  { title: "Google user data", body: <p>oGX QA Hub&apos;s use and transfer of information received from Google APIs follows the <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noreferrer">Google API Services User Data Policy</a>, including the Limited Use requirements.</p> },
  { title: "How to stop or delete", body: <ul>
    <li>Remove the app&apos;s access at any time in your <a href="https://myaccount.google.com/connections" target="_blank" rel="noreferrer">Google Account</a>.</li>
    <li>Ask the app owner or an admin to take you off the team list, or to correct or delete information about you, including documents.</li>
  </ul> },
  { title: "Contact", body: <p>Ask the oGX team of AIESEC in BINUS, or write to the support email shown when you sign in with Google.</p> },
];

export default function PrivacyPage() {
  return (
    <div className="my-6 w-full max-w-2xl rounded-[28px] bg-surface p-7 sm:p-10">
      <h1 className="text-3xl font-black text-ink">Privacy policy</h1>
      <p className="mt-1 text-sm text-muted">oGX QA Hub, AIESEC in BINUS. Last updated 27 December 2026.</p>
      {SECTIONS.map((s) => (
        <section key={s.title} className="mt-6 text-sm leading-relaxed text-ink2 [&_a]:font-bold [&_a]:text-link [&_a]:underline [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5">
          <h2 className="mb-1.5 text-lg font-black text-ink">{s.title}</h2>{s.body}
        </section>
      ))}
      <p className="mt-8 text-sm"><Link href="/" className="font-bold text-link underline">Go to oGX QA Hub</Link></p>
    </div>
  );
}
