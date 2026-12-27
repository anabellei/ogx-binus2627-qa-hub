"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { addDays, daysBetween, inDays, nice, type CalEp, type ReminderView } from "@/lib/calendar";
import { Dialog } from "./ui";
import { sendReminder } from "./ReminderCard";

const idOf = (e: { product: string; key: string }) => `${e.product}/${e.key}`;

export default function ReminderForm({ eps, mine, today, start, edit, onClose }: {
  eps: CalEp[]; mine?: string; today: string; start: { ep?: string; due?: string }; edit?: ReminderView; onClose: () => void;
}) {
  const router = useRouter();
  const [epId, setEpId] = useState(edit ? `${edit.product}/${edit.ep}` : start.ep ?? "");
  const [due, setDue] = useState(edit?.due ?? start.due ?? "");
  const [docs, setDocs] = useState<string[]>(edit?.docs.map((d) => d.key) ?? []);
  const [note, setNote] = useState(edit?.note ?? "");
  const [q, setQ] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const ep = eps.find((e) => idOf(e) === epId);
  const many = new Set(eps.map((e) => e.product)).size > 1;
  const groups = useMemo(() => {
    const m = new Map<string, CalEp[]>();
    for (const e of eps) m.set(e.responsible, [...(m.get(e.responsible) ?? []), e]);
    return [...m].sort(([a], [b]) => Number(b === mine) - Number(a === mine) || a.localeCompare(b));
  }, [eps, mine]);
  const options = ep?.docs.filter((d) => (!d.done || docs.includes(d.key)) && d.label.toLowerCase().includes(q.trim().toLowerCase())) ?? [];
  const quick = ep?.start ? [14, 7, 3].map((n) => ({ n, d: addDays(ep.start!, -n) })).filter((x) => x.d >= today) : [];
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr("");
    try { await sendReminder({ action: "save", id: edit?.id, product: ep?.product, ep: ep?.key, docs, due, note }); router.refresh(); onClose(); }
    catch (x) { setErr((x as Error).message); setBusy(false); }
  };
  return (
    <Dialog title={edit ? "Edit reminder" : "Add reminder"} onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <label className="block text-sm font-bold text-ink2">EP
          <select required value={epId} disabled={!!edit} onChange={(e) => { setEpId(e.target.value); setDocs([]); }} className="field mt-1 font-normal">
            <option value="">Choose an EP</option>
            {groups.map(([name, l]) => <optgroup key={name} label={name}>{l.map((e) => <option key={idOf(e)} value={idOf(e)}>{e.name}{e.breakTag ? ` (${e.breakTag})` : ""}{many ? `, ${e.productLabel}` : ""}</option>)}</optgroup>)}
          </select>
        </label>
        {ep && (
          <fieldset>
            <legend className="text-sm font-bold text-ink2">Documents to collect <span className="font-normal text-muted">{docs.length ? `${docs.length} chosen` : "only missing ones are shown"}</span></legend>
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a document" aria-label="Find a document" className="field mt-1" onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} />
            <div className="mt-2 max-h-48 overflow-y-auto rounded-xl border border-line p-1">
              {options.map((d) => (
                <label key={d.key} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm hover:bg-soft">
                  <input type="checkbox" checked={docs.includes(d.key)} onChange={(e) => setDocs((x) => (e.target.checked ? [...x, d.key] : x.filter((k) => k !== d.key)))} className="h-4 w-4 shrink-0" />{d.label}
                </label>
              ))}
              {!options.length && <p className="px-2.5 py-2 text-sm text-muted">{q ? "No missing document with that name." : "Nothing is missing for this EP."}</p>}
            </div>
          </fieldset>
        )}
        <div>
          <label className="block text-sm font-bold text-ink2">Deadline<input type="date" required value={due} min={edit ? undefined : today} onChange={(e) => setDue(e.target.value)} className="field mt-1 font-normal" /></label>
          {ep?.start && <p className="mt-1.5 text-sm text-muted">RE date: {nice(ep.start)} ({inDays(daysBetween(today, ep.start))})</p>}
          {quick.length > 0 && <div className="mt-2 flex flex-wrap gap-2">{quick.map((x) => <button key={x.n} type="button" onClick={() => setDue(x.d)} className="btn-plain btn-sm">{x.n === 14 ? "2 weeks" : x.n === 7 ? "1 week" : "3 days"} before RE</button>)}</div>}
        </div>
        <label className="block text-sm font-bold text-ink2">Note <span className="font-normal text-muted">(optional)</span><textarea value={note} maxLength={300} rows={2} onChange={(e) => setNote(e.target.value)} className="field mt-1 font-normal" /></label>
        {err && <p role="alert" className="text-sm text-red-700">{err}</p>}
        <div className="flex items-center justify-end gap-2">
          <button type="button" onClick={onClose} className="btn-plain">Cancel</button>
          <button disabled={busy || !ep || !due || (!docs.length && !note.trim())} className="btn-primary">{busy && <Loader2 size={15} className="animate-spin" />}Save reminder</button>
        </div>
      </form>
    </Dialog>
  );
}
