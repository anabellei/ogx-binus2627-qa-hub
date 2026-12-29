import Link from "next/link";
import ErrorPanel from "@/components/ErrorPanel";
import Handover from "@/components/Handover";
import { getCtx } from "@/lib/auth";
import { getConfig } from "@/lib/appconfig";

export const dynamic = "force-dynamic";

const GUIDES: { title: string; steps: React.ReactNode[] }[] = [
  { title: "Upload a document", steps: [
    <>Open <Link href="/">Overview</Link> and select the EP.</>, "Find the document and press Upload, or drop the file on its row.", "Done. The file is renamed, saved in Drive and linked in the tracker sheet for you."] },
  { title: "Fix a yellow “to check” document", steps: [
    "“Ticked but no file is linked”: upload the file.", "“Linked but the box isn't ticked”: open the file, and if it's right press Tick the box."] },
  { title: "Remind an EP manager", steps: [
    <>Open the <Link href="/todo">To-do list</Link>.</>, "Press Copy reminder next to their name.", "Paste it into WhatsApp. It lists every document with a link to upload it."] },
  { title: "Use the calendar (optional)", steps: [
    "RE dates appear on their own. They come from the Timeline row on the Preparation tab.", <>Open the <Link href="/calendar">Calendar</Link>, press Add reminder, then choose the EP, the documents and a deadline.</>,
    "Your Overview shows the reminder from 7 days before the deadline.", "It ticks itself off when the documents are uploaded. The app sends no notifications, so press Google Calendar on a reminder if you want one on your phone."] },
  { title: "Prepare an audit", steps: [
    <>An admin adds the audit in <Link href="/settings">Setup</Link>: name, quarter, and links to your copies of the ECB sheets.</>, <>Open <Link href="/audit">Audit</Link>, pick the EP and press Add files on each row that is due.</>,
    "Tick files from the hub, browse the EP's Drive folder, paste a link, or upload new files from your computer. The app saves them in a separate audit folder and links them in the ECB sheet.", "Under Monthly / APD report, fill in the dates and press Save. They go into the sheet, and dates typed in the sheet show up here.", "When everything is final, an admin presses Share with ECB and then Mark as submitted."] },
  { title: "EPs on break", steps: [
    "In the sheets, write [BREAK APD] or [BREAK RE] in front of the name.", "Break APD: the audit only asks for documents up to approval.", "Break RE: it also asks for realization documents. Finish documents are never needed.",
    "Gaps are fine for EPs on break. If the person comes back with a new account, that account is separate and has to be complete."] },
  { title: "Start a new term", steps: [
    "Make a copy of the tracker sheet and a new Drive folder for the EPs.", <>In <Link href="/settings">Setup</Link>, replace the old tracker and folder links with the new ones and press Save.</>, "Blank “EP Name” columns are ignored until you type a real name.", "Old files and sheets stay where they are."] },
];
const PROBLEMS: [string, string][] = [
  ["Someone can't sign in", "Check that their exact Google email is on the Team page. If Google itself blocks them (“app is being tested”), open the Google Cloud project, go to Audience and press Publish app, or add them as a test user."],
  ["Google shows “unverified app”", "This is normal for a small team app. Choose Advanced, then continue."],
  ["“Google says you don't have permission”", "Ask an admin to press Fix Drive access next to your name on the Team page."],
  ["The numbers look old", "Refresh the page. The app reads the sheet each time a page opens."],
  ["“Couldn't find the row” or “no tab starting with”", "Someone renamed a tab or header in the sheet. Undo it with File, Version history, or change the tab name in Setup under Advanced."],
];

export default async function HelpPage() {
  let isAdmin = false, done: string[] = [];
  try { const c = await getCtx(); isAdmin = c.isAdmin; done = (await getConfig(c.token, true)).handover; } catch (e) { return <ErrorPanel message={(e as Error).message} />; }
  return (
    <div className="page max-w-5xl">
      <h1 className="text-3xl font-black text-ink">Guide & handover</h1>
      <p className="mt-1 text-sm text-muted">How to use the app, and how to pass it to the next term</p>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {GUIDES.map((g) => (
          <section key={g.title} className="card p-6"><h2 className="font-black text-ink">{g.title}</h2>
            <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm text-ink2 [&_a]:font-bold [&_a]:text-link [&_a]:underline">{g.steps.map((s, i) => <li key={i}>{s}</li>)}</ol></section>
        ))}
      </div>
      <Handover initial={done} canEdit={isAdmin} />
      <section className="mt-10"><h2 className="text-xl font-black text-ink">When something goes wrong</h2>
        <div className="card mt-3 divide-y divide-line">{PROBLEMS.map(([q, a]) => <details key={q} className="px-5 py-3"><summary className="cursor-pointer text-sm font-bold text-ink">{q}</summary><p className="mt-2 text-sm text-ink2">{a}</p></details>)}</div></section>
    </div>
  );
}
