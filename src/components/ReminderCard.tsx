"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { BellRing, CalendarPlus, Check, CheckCircle2, Circle, Copy, Loader2, Pencil, Trash2, Undo2 } from "lucide-react";
import { askText, googleCalendarUrl, inDays, nice, type ReminderView } from "@/lib/calendar";
import { Chip, cn } from "./ui";

export async function sendReminder(body: unknown) {
  const r = await fetch("/api/reminders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json(); if (!r.ok) throw new Error(j.error);
}
const list = (a: string[]) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`);

export default function ReminderCard({ r, editable, onEdit, showOwner }: { r: ReminderView; editable: boolean; onEdit?: () => void; showOwner?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(""), [err, setErr] = useState(""), [copied, setCopied] = useState(false), [sure, setSure] = useState(false);
  const run = async (action: string) => {
    setBusy(action); setErr("");
    try { await sendReminder({ action, id: r.id }); router.refresh(); } catch (e) { setErr((e as Error).message); } finally { setBusy(""); setSure(false); }
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(askText(r)); setCopied(true); setTimeout(() => setCopied(false), 3000); } catch { window.prompt("Copy this message:", askText(r)); }
  };
  const names = r.left.map((d) => d.label);
  const late = !r.done && r.days < 0;
  return (
    <article className={cn("rounded-3xl border p-5", r.done ? "border-line bg-soft" : "border-line bg-surface")}>
      <div className="flex items-start gap-3">
        {r.done ? <CheckCircle2 size={20} className="mt-0.5 shrink-0 text-emerald-600" /> : <BellRing size={20} className={cn("mt-0.5 shrink-0", late ? "text-red-600" : "text-muted")} />}
        <div className="min-w-0 flex-1">
          <h3 className="font-bold text-ink">
            {r.done ? (r.items.length && !r.left.length ? `${r.epName} sent everything` : `Reminder for ${r.epName} is closed`)
              : !r.docs.length ? r.epName
              : r.asked ? `Waiting for ${names.length} document${names.length > 1 ? "s" : ""} from ${r.epName}`
              : names.length <= 4 ? `Did you ask ${r.epName} for ${list(names)} yet?` : `Did you ask ${r.epName} for ${names.length} documents yet?`}
          </h3>
          {r.note && <p className="mt-1 whitespace-pre-line text-sm text-ink2">{r.note}</p>}
          <p className={cn("mt-1 text-sm", late ? "font-bold text-red-700" : "text-ink2")}>
            Due {nice(r.due)}{!r.done && ` (${inDays(r.days)})`}{r.asked && !r.done && `. You asked on ${nice(r.asked, { day: "numeric", month: "short" })}`}
          </p>
          {showOwner && <p className="mt-0.5 text-sm text-muted">EP manager: {r.owner}</p>}
          {!r.found && !r.done && <p className="mt-1 text-sm text-ink2">This EP is no longer in the tracker sheet, so it can't check itself. Close it when it's done.</p>}
          {r.items.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Documents">
              {r.items.map((d) => <li key={d.key}><Chip tone={d.done ? "green" : "slate"}>{d.done ? <Check size={12} aria-label="Uploaded" /> : <Circle size={10} aria-label="Not uploaded" />}{d.label}</Chip></li>)}
            </ul>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {editable && !r.done && r.docs.length > 0 && !r.asked && <button onClick={() => run("asked")} disabled={!!busy} className="btn-primary btn-sm">{busy === "asked" ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}Yes, I asked</button>}
            {!r.done && r.left.length > 0 && <button onClick={copy} className="btn-plain btn-sm" title="Copies a message to paste into WhatsApp"><Copy size={13} />{copied ? "Copied" : "Copy message"}</button>}
            {!r.done && r.found && <Link href={`/ep/${r.ep}?p=${r.product}&show=missing`} className="btn-plain btn-sm">Open EP</Link>}
            {editable && !r.done && <button onClick={() => run("close")} disabled={!!busy} className="btn-plain btn-sm">{busy === "close" && <Loader2 size={13} className="animate-spin" />}{r.docs.length ? "Close" : "Done"}</button>}
            {editable && r.closed && <button onClick={() => run("reopen")} disabled={!!busy} className="btn-plain btn-sm"><Undo2 size={13} />Reopen</button>}
            {onEdit && !r.done && <a href={googleCalendarUrl(r)} target="_blank" rel="noreferrer" className="btn-plain btn-sm" title="Adds it to your own Google Calendar, so your phone can remind you"><CalendarPlus size={13} />Google Calendar</a>}
            {editable && onEdit && !r.done && r.found && <button onClick={onEdit} aria-label={`Edit reminder for ${r.epName}`} title="Edit" className="btn-plain btn-sm"><Pencil size={13} /></button>}
            {editable && onEdit && (sure
              ? <button onClick={() => run("delete")} disabled={!!busy} className="btn-danger btn-sm">{busy === "delete" && <Loader2 size={13} className="animate-spin" />}Delete it?</button>
              : <button onClick={() => setSure(true)} aria-label={`Delete reminder for ${r.epName}`} title="Delete" className="btn-plain btn-sm"><Trash2 size={13} /></button>)}
          </div>
          {err && <p role="alert" className="mt-2 text-sm text-red-700">{err}</p>}
        </div>
      </div>
    </article>
  );
}
