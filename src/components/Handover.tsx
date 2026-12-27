"use client";
import { useState } from "react";
import { Bar } from "./ui";

/** Ids are saved in the settings file. Keep an id when you only change its text. */
type Step = { id: string; title: string; text: string; link?: [string, string] };
const STEPS: Step[] = [
  { id: "add-successor", title: "Add your successor as Admin", text: "Let them sign in once and open an EP while you can still help.", link: ["/team", "Open Team"] },
  { id: "new-links", title: "Connect the new term's sheets", text: "Replace the tracker and folder links, and add the first audit when it starts.", link: ["/settings", "Open Setup"] },
  { id: "test-upload", title: "Have your successor upload one real document", text: "Check that it appears in Drive and in the tracker sheet." },
  { id: "google-cloud", title: "Add a backup person for Google sign-in", text: "In Google Cloud, open IAM, press Grant access, and give your successor the Owner role. Then someone else can fix sign-in if you're away.", link: ["https://console.cloud.google.com/iam-admin/iam", "Open Google Cloud"] },
  { id: "make-owner", title: "Make your successor the owner", text: "Press Make owner next to their name. You become an admin.", link: ["/team", "Open Team"] },
  { id: "remove-old", title: "Remove old members", text: "The new owner removes everyone who left, including their Drive access. Ask them not to delete the files they uploaded, because those files belong to their Google account.", link: ["/team", "Open Team"] },
];
/** Nice to have. The site keeps working without these, as long as the current accounts exist. */
const LATER: Step[] = [
  { id: "drive-owner", title: "Transfer the Drive files", text: "In Google Drive, open Share on the main folder and on each sheet, and transfer ownership. The new person has to accept. Files inside a folder keep their own owner. Whoever owns the main folder can always enter this app as owner.", link: ["https://drive.google.com", "Open Drive"] },
  { id: "vercel", title: "Transfer the website", text: "The site runs on Vercel. Open the project, then Settings, and transfer it. Keep the same address and environment variables.", link: ["https://vercel.com/dashboard", "Open Vercel"] },
  { id: "github", title: "Transfer the code", text: "On GitHub, open the repository's Settings, scroll to Danger Zone and choose Transfer ownership. Then check in Vercel that the project is still connected to it.", link: ["https://github.com", "Open GitHub"] },
];

export default function Handover({ initial, canEdit }: { initial: string[]; canEdit: boolean }) {
  const [done, setDone] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const send = async (body: object) => {
    setBusy(true); setErr("");
    try {
      const r = await fetch("/api/handover", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error); setDone(j.done);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const n = STEPS.filter((s) => done.includes(s.id)).length;
  const row = (s: Step) => (
      <li key={s.id} className="flex items-start gap-3 px-5 py-4">
        <input id={`step-${s.id}`} type="checkbox" disabled={!canEdit || busy} checked={done.includes(s.id)} onChange={(e) => send({ id: s.id, done: e.target.checked })} className="mt-1 h-5 w-5 shrink-0" />
        <div className="min-w-0 flex-1"><label htmlFor={`step-${s.id}`} className="cursor-pointer font-bold text-ink">{s.title}</label><p className="mt-0.5 text-sm text-ink2">{s.text}</p>
          {s.link && <a href={s.link[0]} {...(s.link[0].startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})} className="mt-1 inline-block text-sm font-bold text-link hover:underline">{s.link[1]}</a>}</div>
      </li>
  );
  return (
    <section className="mt-10" id="handover">
      <h2 className="text-xl font-black text-ink">Handover to the next term</h2>
      <p className="text-sm text-muted">Do these in order. Ticks are saved for the whole team.</p>
      <div className="mt-3 flex items-center gap-3"><Bar done={n} total={STEPS.length} /><span className="whitespace-nowrap text-sm text-ink2">{n} of {STEPS.length}</span></div>
      {err && <p role="alert" className="mt-2 text-sm text-red-700">{err}</p>}
      <ol className="card mt-4 divide-y divide-line">{STEPS.map(row)}</ol>
      <details className="card mt-4 overflow-hidden">
        <summary className="cursor-pointer px-5 py-4 font-bold text-ink">Optional, for later: move the accounts<span className="block text-sm font-normal text-muted">Only needed if the current owner wants to stop being responsible. The site keeps working as long as their accounts, the Google Cloud project and the main Drive folder exist.</span></summary>
        <ol className="divide-y divide-line border-t border-line">{LATER.map(row)}</ol>
      </details>
      {canEdit && done.length > 0 && <button disabled={busy} onClick={() => confirm("Clear all ticks for the next handover?") && send({ reset: true })} className="btn-plain mt-3">Clear ticks for next term</button>}
    </section>
  );
}
