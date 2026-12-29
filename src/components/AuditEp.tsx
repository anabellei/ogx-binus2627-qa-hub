"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle, ArrowLeft, Ban, CalendarClock, CheckCircle2, ChevronDown, Circle, CopyCheck, ExternalLink, FolderOpen,
  Link2, Loader2, Lock, MinusCircle, Plus, X, FileText, Folder, ChevronRight, UploadCloud,
} from "lucide-react";
import type { AuditEpDetail, BrowseResult } from "@/lib/audit-service";
import type { MDateView, MSlotView, SlotView } from "@/lib/audit";
import { sendFile } from "@/lib/upload-client";
import { MAX_FILE_BYTES } from "@/lib/types";
import { Bar, Chip, cn } from "./ui";

type Slot = SlotView | MSlotView;
const fmtDate = (iso?: string) => (iso ? new Date(iso + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "no date");
const DATE_LABEL = { approved: "Approved", realized: "Realized", finished: "Finished" } as const;

export default function AuditEp({ initial, product }: { initial: AuditEpDetail; product: string }) {
  const [d, setD] = useState(initial);
  const [tab, setTab] = useState<"q" | "m">(initial.q ? "q" : "m");
  const [open, setOpen] = useState<string | null>(null);
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);
  const [deferring, setDeferring] = useState(false);
  const locked = d.submitted;
  const router = useRouter();
  // Someone may have been typing in the sheet: read it again when the person comes back to this tab.
  useEffect(() => { setD(initial); }, [initial]);
  useEffect(() => {
    let last = Date.now();
    const back = () => { if (document.visibilityState === "visible" && Date.now() - last > 5000) { last = Date.now(); router.refresh(); } };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [router]);
  const [who, tag] = [d.name.replace(/\[[^\]]*\]/g, "").trim(), d.brk && (d.brk === "apd" ? "Break APD" : d.brk === "re" ? "Break RE" : "On break")];

  const flash = (ok: boolean, text: string) => { setToast({ ok, text }); setTimeout(() => setToast(null), ok ? 4000 : 8000); };
  const defer = async () => {
    setDeferring(true);
    try {
      const r = await fetch("/api/audit/defer", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ audit: d.audit.id, product, ep: d.key }) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error);
      setD(j.detail); flash(true, "Wrote “Next Quarter” into the empty cells of blocks this EP hasn't reached.");
    } catch (e) { flash(false, (e as Error).message); } finally { setDeferring(false); }
  };

  const qTotals = d.q ? { f: d.q.filled, t: d.q.total } : null;
  return (
    <div className="page max-w-5xl pb-24">
      <Link href={`/audit/${d.audit.id}?p=${product}`} className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft size={15} />{d.audit.label}</Link>
      <div className="mt-3 rounded-2xl border border-line bg-surface p-5 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-bold text-ink sm:text-2xl">{who}</h1>{tag && <Chip tone="slate">{tag}</Chip>}
          <Chip tone="blue">{d.window.label}</Chip>{locked && <Chip tone="green"><Lock size={11} />Locked</Chip>}
          {!d.trackerMatched && <Chip tone="amber" title="No EP with this name in the tracker, so there are no suggested files. You can still paste links.">Not found in tracker</Chip>}
        </div>
        {d.q && (
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink2">
            {(["approved", "realized", "finished"] as const).map((k) => <span key={k}><span className="text-muted">{DATE_LABEL[k]}</span> {fmtDate(d.q!.dates[k])}</span>)}
          </div>
        )}
        {qTotals && qTotals.t > 0 && <div className="mt-3 flex items-center gap-3"><Bar done={qTotals.f} total={qTotals.t} /><span className="whitespace-nowrap text-xs text-muted">{qTotals.f} of {qTotals.t} ready</span></div>}
      </div>
      {d.brk && <p className="mt-3 rounded-2xl bg-soft px-4 py-3 text-sm text-ink2">{d.brk === "apd" ? "This account went on break before realization, so only documents up to approval are needed." : "This account went on break around realization, so finish documents are not needed."} Fill what you have. Gaps are fine.</p>}
      {locked && <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">This audit is submitted, so changes are disabled. Unlock it from the audit page to edit.</p>}
      {(d.errors.q || d.errors.m) && <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{d.errors.q ?? d.errors.m}</p>}

      <div className="mt-5 flex gap-1.5" role="group" aria-label="Report">
        {([["q", "Quarterly audit", d.q], ["m", "Monthly / APD report", d.m]] as const).map(([k, label, v]) => (
          <button key={k} aria-pressed={tab === k} disabled={!v} onClick={() => setTab(k)}
            className={cn("rounded-full border px-4 py-1.5 text-sm font-bold transition disabled:opacity-40", tab === k ? "border-brand-600 bg-brand-600 text-white" : "border-line bg-surface text-ink2 hover:bg-soft")}>{label}</button>
        ))}
      </div>

      {tab === "q" && d.q && (
        <div className="mt-4 space-y-5">
          {!d.q.inAudit && <p className="rounded-lg bg-soft px-3 py-2 text-sm text-ink2">This EP has no approval, realization or finish date inside {d.window.label}, so it isn't part of this audit.</p>}
          {d.q.blocks.map((b) => (
            <BlockCard key={b.code} b={b} d={d} product={product} locked={locked} open={open} setOpen={setOpen} onDetail={(x, m) => { setD(x); flash(true, m); }} onError={(m) => flash(false, m)}
              onDefer={b.phase === "later" ? defer : undefined} deferring={deferring} />
          ))}
        </div>
      )}

      {tab === "m" && d.m && (
        <div className="mt-4">
          {d.m.dates.length > 0 && <DatesCard dates={d.m.dates} d={d} product={product} locked={locked} onDetail={(x, m) => { setD(x); flash(true, m); }} onError={(m) => flash(false, m)} />}
          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
            {d.m.slots.map((s) => <SlotRow key={s.id} s={s} d={d} product={product} locked={locked} open={open === s.id} setOpen={(o) => setOpen(o ? s.id : null)} onDetail={(x, m) => { setD(x); flash(true, m); }} onError={(m) => flash(false, m)} />)}
          </ul>
        </div>
      )}

      {toast && <div role="status" className={cn("fixed bottom-4 right-4 z-40 flex w-[min(92vw,380px)] animate-pop items-start gap-2 rounded-xl border px-3 py-2.5 text-sm shadow-lg", toast.ok ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-red-200 bg-red-50 text-red-900")}>
        {toast.ok ? <CheckCircle2 size={16} className="mt-0.5 shrink-0" /> : <Ban size={16} className="mt-0.5 shrink-0" />}<span className="flex-1">{toast.text}</span></div>}
    </div>
  );
}

const seen = (x: MDateView) => x.value ?? x.text ?? "";

function DatesCard({ dates, d, product, locked, onDetail, onError }: {
  dates: MDateView[]; d: AuditEpDetail; product: string; locked: boolean; onDetail: (d: AuditEpDetail, m: string) => void; onError: (m: string) => void;
}) {
  // Only what was typed and not saved yet. "was" is what the sheet said when typing started.
  const [draft, setDraft] = useState<Record<string, { value: string; was: string }>>({});
  const [busy, setBusy] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const changed = Object.entries(draft).map(([label, x]) => ({ label, ...x }));
  const type = (x: MDateView, value: string) => setDraft((s) => {
    const { [x.label]: old, ...rest } = s;
    return value === (x.value ?? "") ? rest : { ...rest, [x.label]: { value, was: old?.was ?? seen(x) } };
  });
  const save = async () => {
    setBusy(true);
    try {
      const r = await fetch("/api/audit/dates", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ audit: d.audit.id, product, ep: d.key, dates: changed }) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error);
      setDraft({}); onDetail(j.detail, changed.length === 1 ? "Date saved to the sheet." : "Dates saved to the sheet.");
    } catch (e) { onError((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <form ref={form} onSubmit={(e) => { e.preventDefault(); if (changed.length && !busy) save(); }} className="mb-4 rounded-2xl border border-line bg-surface p-4 shadow-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-bold text-ink">Dates</h2><span className="text-xs text-muted">{dates.filter((x) => x.filled).length} of {dates.length} filled</span>
      </div>
      <p className="mt-0.5 text-xs text-muted">Saved to the monthly report sheet. Dates typed in the sheet show up here too.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {dates.map((x) => (
          <label key={x.label} className="block text-sm font-bold text-ink2">
            <span className="flex items-center gap-1.5">{x.filled ? <CheckCircle2 size={14} className="text-emerald-600" /> : <Circle size={14} className="text-muted" />}{x.label}</span>
            <input type="date" min="2000-01-01" max="2099-12-31" disabled={locked || busy || x.formula} value={draft[x.label]?.value ?? x.value ?? ""} onChange={(e) => type(x, e.target.value)} className="field mt-1 font-normal disabled:opacity-60" />
            {x.formula && <span className="mt-1 block text-xs font-normal text-muted">Worked out by a formula in the sheet.</span>}
            {!x.formula && x.text && <span className="mt-1 block text-xs font-normal text-amber-800">The sheet says “{x.text}”, which isn't a date. Pick the date here to replace it.</span>}
          </label>
        ))}
      </div>
      {changed.length > 0 && !locked && (
        <div className="mt-4 flex items-center gap-2">
          <button type="submit" disabled={busy} className="btn-primary btn-sm">{busy && <Loader2 size={13} className="animate-spin" />}{changed.length === 1 ? "Save date" : `Save ${changed.length} dates`}</button>
          <button type="button" disabled={busy} onClick={() => { setDraft({}); form.current?.reset(); }} className="btn-plain btn-sm">Cancel</button>
        </div>
      )}
    </form>
  );
}

function BlockCard({ b, d, product, locked, open, setOpen, onDetail, onError, onDefer, deferring }: {
  b: NonNullable<AuditEpDetail["q"]>["blocks"][number]; d: AuditEpDetail; product: string; locked: boolean; open: string | null; setOpen: (v: string | null) => void;
  onDetail: (d: AuditEpDetail, m: string) => void; onError: (m: string) => void; onDefer?: () => void; deferring: boolean;
}) {
  const [show, setShow] = useState(b.phase === "due");
  const hasEmpty = b.slots.some((s) => s.status === "missing");
  return (
    <section className={cn("overflow-hidden rounded-2xl border bg-surface", b.phase === "due" ? "border-line shadow-sm" : "border-line")}>
      <div className="flex flex-wrap items-center gap-2 px-4 py-3">
        <button onClick={() => setShow((x) => !x)} className="flex min-w-0 flex-1 items-center gap-2 text-left" aria-expanded={show}>
          <ChevronDown size={16} className={cn("shrink-0 text-muted transition", show && "rotate-180")} />
          <span className="truncate font-bold text-ink">{b.code}</span>
          {b.phase === "due" && <Chip tone="blue">Due now</Chip>}
          {b.phase === "notneeded" && <Chip tone="slate">Not needed</Chip>}
          {b.phase === "later" && <Chip>Next quarter</Chip>}
          {b.phase === "earlier" && <Chip>Covered earlier</Chip>}
          <span className="text-xs text-muted">{DATE_LABEL[b.dateType]} {fmtDate(b.date)}</span>
        </button>
        <span className="text-xs text-muted">{b.filled}/{b.total}</span>
        {onDefer && hasEmpty && !locked && (
          <button onClick={onDefer} disabled={deferring} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1 text-xs font-bold text-ink2 hover:bg-soft disabled:opacity-50">
            {deferring ? <Loader2 size={12} className="animate-spin" /> : <CalendarClock size={12} />}Write “Next Quarter”
          </button>
        )}
      </div>
      {show && (
        <>
          {b.phase !== "due" && <p className="border-t border-line bg-soft px-4 py-2 text-xs text-muted">{b.phase === "notneeded" ? "The EP went on break before this phase, so nothing is needed here." : b.phase === "later" ? "This phase hasn't happened in the window yet, so nothing is due. The sheet expects “Next Quarter”." : "This phase was dated before the window, so it belongs to an earlier audit. You can still fill it if ECB asks."}</p>}
          <ul className="divide-y divide-line border-t border-line">
            {b.slots.map((s) => <SlotRow key={s.id} s={s} d={d} product={product} locked={locked} open={open === s.id} setOpen={(o) => setOpen(o ? s.id : null)} onDetail={onDetail} onError={onError} />)}
          </ul>
        </>
      )}
    </section>
  );
}

function SlotRow({ s, d, product, locked, open, setOpen, onDetail, onError }: {
  s: Slot; d: AuditEpDetail; product: string; locked: boolean; open: boolean; setOpen: (o: boolean) => void;
  onDetail: (d: AuditEpDetail, m: string) => void; onError: (m: string) => void;
}) {
  const crit = "criteria" in s ? s.criteria : [];
  const fmt = "format" in s ? s.format : "";
  const Icon = s.status === "filled" ? CheckCircle2 : s.status === "partial" ? AlertTriangle : s.status === "deferred" || s.status === "na" ? MinusCircle : Circle;
  const cls = s.status === "filled" ? "text-emerald-500" : s.status === "partial" ? "text-amber-500" : s.status === "deferred" || s.status === "na" ? "text-muted" : "text-muted";
  return (
    <li className="px-4 py-3">
      <div className="flex flex-wrap items-start gap-3">
        <Icon size={20} className={cn("mt-0.5 shrink-0", cls)} aria-label={s.status} />
        <div className="min-w-0 flex-1 basis-60">
          <div className="text-sm font-bold text-ink">{s.label}</div>
          {"requirement" in s && s.requirement && s.requirement !== s.label && <div className="mt-0.5 text-xs text-muted">{s.requirement}</div>}
          {crit.length > 0 && <div className="mt-1 text-xs text-muted">{crit.length === 1 ? "Covers: " : `Covers ${crit.length} criteria: `}{crit.join(" · ")}</div>}
          {fmt && <div className="mt-1"><Chip tone="slate"><FileText size={11} />{fmt}</Chip></div>}
          {s.status === "partial" && <div className="mt-1 text-xs text-amber-700">Only some of the covered rows have a link. Filling again will complete them.</div>}
          {s.status === "deferred" && <div className="mt-1 text-xs text-muted">Marked “{s.text}” in the sheet.</div>}
          {s.status === "na" && <div className="mt-1 text-xs text-muted">The auditor marked this N/A, so it is not counted.</div>}
          {"auditor" in s && s.auditor && <div className="mt-1 text-xs text-muted">Auditor: {s.auditor}</div>}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {s.link && <a href={s.link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold text-ink2 hover:bg-soft">Open <ExternalLink size={12} /></a>}
          {!locked && <button onClick={() => setOpen(!open)} className={cn("inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition", s.status === "filled" || s.status === "na" ? "border border-line bg-surface text-ink2 hover:bg-soft" : "bg-brand-600 text-white hover:bg-brand-700")} aria-expanded={open}>
            <CopyCheck size={13} />{s.status === "filled" ? "Replace" : "Add files"}</button>}
        </div>
      </div>
      {open && <FillPanel s={s} d={d} product={product} onClose={() => setOpen(false)} onDetail={onDetail} onError={onError} />}
    </li>
  );
}

interface NewFile { file: File; id?: string } // id = already in Drive, so a retry doesn't send it twice
const fileSize = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);

function FillPanel({ s, d, product, onClose, onDetail, onError }: {
  s: Slot; d: AuditEpDetail; product: string; onClose: () => void; onDetail: (d: AuditEpDetail, m: string) => void; onError: (m: string) => void;
}) {
  const suggested = new Set(s.suggest);
  const [sel, setSel] = useState<Set<string>>(new Set(s.suggest));
  const [urls, setUrls] = useState<string[]>(s.mode === "link" && s.sharedLink ? [s.sharedLink] : []);
  const [paste, setPaste] = useState("");
  const [browsing, setBrowsing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [showAll, setShowAll] = useState(s.suggest.length === 0);

  const list = [...d.sources].sort((a, b) => Number(suggested.has(b.key)) - Number(suggested.has(a.key)));
  const shown = showAll ? list : list.filter((x) => suggested.has(x.key));
  const [files, setFiles] = useState<NewFile[]>([]);
  const [progress, setProgress] = useState("");
  const [over, setOver] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const canUpload = s.mode === "copy", oneFile = "format" in s && /direct link/i.test(s.format);
  const picked = sel.size + urls.length, count = picked + files.length;
  const addFiles = (list: File[]) => {
    const bad = list.find((f) => !f.size || f.size > MAX_FILE_BYTES);
    setErr(bad ? `${bad.name} ${bad.size ? "is too large (max 250 MB)" : "is empty or a folder"}, so it wasn't added.` : "");
    setFiles((x) => [...x, ...list.filter((f) => f.size && f.size <= MAX_FILE_BYTES && !x.some((y) => y.file.name === f.name && y.file.size === f.size)).map((file) => ({ file }))]);
  };
  const upload = async (): Promise<string[]> => {
    const todo = files.filter((x) => !x.id);
    if (!todo.length) return files.map((x) => x.id!);
    setProgress("Uploading…");
    const r = await fetch("/api/audit/upload", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ audit: d.audit.id, product, ep: d.key, slot: s.id, files: todo.map(({ file: f }) => ({ name: f.name, type: f.type, size: f.size })) }) });
    const j = await r.json(); if (!r.ok) throw new Error(j.error);
    const ids = new Map<File, string>();
    for (const [i, { file }] of todo.entries()) {
      const id = await sendFile(j.sessions[i], file, (f) => setProgress(`Uploading ${todo.length > 1 ? `${i + 1} of ${todo.length}, ` : ""}${Math.round(f * 100)}%`));
      ids.set(file, id);
      setFiles((x) => x.map((y) => (y.file === file ? { ...y, id } : y)));
    }
    return files.map((x) => x.id ?? ids.get(x.file)!);
  };
  const addUrl = (u: string) => { const t = u.trim(); if (t && !urls.includes(t)) setUrls((x) => [...x, t]); setPaste(""); };

  const go = async () => {
    if (oneFile && files.length && count > 1) { setErr("This requirement needs one direct file link, so choose a single file. If you have several, merge them into one PDF first."); return; }
    setBusy(true); setErr("");
    try {
      const uploads = await upload();
      setProgress(picked ? "Copying…" : "Updating the sheet…");
      const r = await fetch("/api/audit/fill", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ audit: d.audit.id, product, ep: d.key, slot: s.id, items: [...sel], urls, uploads }) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error);
      onDetail(j.detail, s.mode === "link" ? "Linked in the sheet." : files.length ? "Saved in the audit folder and linked in the sheet." : "Copied into the audit folder and linked in the sheet."); onClose();
    } catch (e) { setErr((e as Error).message); onError((e as Error).message); } finally { setBusy(false); setProgress(""); }
  };

  return (
    <div className={cn("mt-3 animate-pop rounded-xl border bg-brand-50/40 p-4", over ? "border-brand-600 ring-2 ring-brand-200" : "border-brand-200")}
      onDragOver={(e) => { if (canUpload && !busy && e.dataTransfer.types.includes("Files")) { e.preventDefault(); setOver(true); } }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false); }}
      onDrop={(e) => { if (!canUpload || !e.dataTransfer.types.includes("Files")) return; e.preventDefault(); setOver(false); if (!busy) addFiles(Array.from(e.dataTransfer.files)); }}>
      <p className="flex items-start gap-1.5 text-xs text-ink2"><Link2 size={13} className="mt-0.5 shrink-0" />
        {s.mode === "link" ? "This one is linked as-is (nothing is copied), because it is a shared document." : "Files are saved in the audit folder first, so later changes to the originals can't affect what you submit. The sheet then links to those copies."}</p>

      {d.sources.length > 0 && (
        <div className="mt-3">
          <div className="mb-1 flex items-center justify-between"><span className="text-xs font-bold text-ink2">From the QA Hub {suggested.size > 0 && <span className="font-normal text-muted">(suggested are pre-ticked)</span>}</span>
            {suggested.size > 0 && <button onClick={() => setShowAll((x) => !x)} className="text-xs font-bold text-link hover:underline">{showAll ? "Show suggested only" : `Show all ${d.sources.length}`}</button>}</div>
          {shown.length === 0 ? <p className="text-xs text-muted">No suggested files have a link yet.</p> : (
            <ul className="max-h-52 space-y-0.5 overflow-auto rounded-lg border border-line bg-surface p-1">
              {shown.map((x) => (
                <li key={x.key}><label className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-soft">
                  <input type="checkbox" checked={sel.has(x.key)} onChange={() => setSel((p) => { const n = new Set(p); n.has(x.key) ? n.delete(x.key) : n.add(x.key); return n; })} className="h-4 w-4 rounded border-line" />
                  <span className="flex-1 truncate">{x.label}</span>{suggested.has(x.key) && <Chip tone="blue">suggested</Chip>}<span className="hidden text-xs text-muted sm:inline">{x.stage.replace(/^\d+ /, "")}</span></label></li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        {canUpload && <>
          <input ref={picker} type="file" multiple={!oneFile} hidden onChange={(e) => { addFiles(Array.from(e.target.files ?? [])); e.target.value = ""; }} />
          <button onClick={() => picker.current?.click()} disabled={busy} title="You can also drop files here" className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-bold text-ink2 hover:bg-soft disabled:opacity-40"><UploadCloud size={13} />{oneFile ? "Upload a new file" : "Upload new files"}</button>
        </>}
        <button onClick={() => setBrowsing(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-bold text-ink2 hover:bg-soft"><FolderOpen size={13} />Browse this EP's Drive folder</button>
        <form className="flex min-w-[220px] flex-1 gap-2" onSubmit={(e) => { e.preventDefault(); addUrl(paste); }}>
          <input value={paste} onChange={(e) => setPaste(e.target.value)} placeholder="…or paste a Drive link" className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs placeholder:text-muted" />
          <button type="submit" disabled={!paste.trim()} className="rounded-lg border border-line bg-surface px-2.5 text-xs font-bold text-ink2 hover:bg-soft disabled:opacity-40"><Plus size={14} /></button>
        </form>
      </div>
      {urls.length > 0 && (
        <ul className="mt-2 space-y-1">{urls.map((u) => (
          <li key={u} className="flex items-center gap-2 rounded-lg bg-surface px-2.5 py-1.5 text-xs text-ink2 ring-1 ring-line"><Link2 size={12} className="shrink-0 text-muted" /><span className="min-w-0 flex-1 truncate">{u}</span>
            <button onClick={() => setUrls((x) => x.filter((y) => y !== u))} aria-label="Remove" className="text-muted hover:text-red-600"><X size={13} /></button></li>))}</ul>
      )}
      {files.length > 0 && (
        <ul className="mt-2 space-y-1" aria-label="New files to upload">{files.map((x) => (
          <li key={`${x.file.name}:${x.file.size}`} className="flex items-center gap-2 rounded-lg bg-surface px-2.5 py-1.5 text-xs text-ink2 ring-1 ring-line"><FileText size={12} className="shrink-0 text-muted" /><span className="min-w-0 flex-1 truncate">{x.file.name}</span><span className="shrink-0 text-muted">{x.id ? "Uploaded" : fileSize(x.file.size)}</span>
            <button onClick={() => setFiles((l) => l.filter((y) => y !== x))} disabled={busy} aria-label={`Remove ${x.file.name}`} className="text-muted hover:text-red-600 disabled:opacity-40"><X size={13} /></button></li>))}</ul>
      )}
      {err && <p className="mt-3 flex items-start gap-1.5 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700"><Ban size={13} className="mt-0.5 shrink-0" />{err}</p>}
      <div className="mt-4 flex items-center justify-end gap-2">
        <button onClick={onClose} disabled={busy} className="rounded-lg px-3 py-1.5 text-xs text-ink2 hover:bg-soft disabled:opacity-40">Cancel</button>
        <button onClick={go} disabled={busy || count === 0} className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-50">
          {busy ? <Loader2 size={13} className="animate-spin" /> : <CopyCheck size={13} />}{busy ? progress || "Copying…" : s.mode === "link" ? "Link it" : `${!files.length ? "Copy" : picked ? "Add" : "Upload"} ${count || ""} & link`}</button>
      </div>
      {browsing && <Browser name={d.name} product={product} onClose={() => setBrowsing(false)} onPick={(u) => { addUrl(u); }} />}
    </div>
  );
}

function Browser({ name, product, onClose, onPick }: { name: string; product: string; onClose: () => void; onPick: (url: string) => void }) {
  const [r, setR] = useState<BrowseResult | null>(null);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const load = async (folder?: string) => {
    setLoading(true); setErr("");
    try {
      const res = await fetch(`/api/audit/browse?p=${product}&name=${encodeURIComponent(name)}${folder ? `&folder=${folder}` : ""}`);
      const j = await res.json(); if (!res.ok) throw new Error(j.error); setR(j);
    } catch (e) { setErr((e as Error).message); } finally { setLoading(false); }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void load(); }, []);
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Browse Drive folder">
      <div className="flex max-h-[80vh] w-full max-w-lg animate-pop flex-col rounded-2xl bg-surface shadow-xl">
        <div className="flex items-center justify-between border-b border-line px-5 py-3"><h3 className="font-bold text-ink">{name}'s Drive folder</h3><button onClick={onClose} aria-label="Close" className="text-muted hover:text-ink"><X size={18} /></button></div>
        {r && <div className="flex flex-wrap items-center gap-1 px-5 pt-3 text-xs text-muted">{r.crumbs.map((c, i) => <span key={c.id} className="flex items-center gap-1">{i > 0 && <ChevronRight size={12} />}<button onClick={() => load(c.id)} className="hover:text-link hover:underline">{c.name}</button></span>)}</div>}
        <div className="min-h-[160px] flex-1 overflow-auto p-3">
          {loading && <div className="grid h-32 place-items-center text-muted"><Loader2 className="animate-spin" /></div>}
          {err && <p className="m-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</p>}
          {!loading && r && (r.items.length === 0 ? <p className="p-6 text-center text-sm text-muted">This folder is empty.</p> : (
            <ul>{r.items.map((it) => (
              <li key={it.id} className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-soft">
                {it.folder ? <Folder size={16} className="shrink-0 text-amber-500" /> : <FileText size={16} className="shrink-0 text-muted" />}
                {it.folder ? <button onClick={() => load(it.id)} className="min-w-0 flex-1 truncate text-left text-sm font-bold text-ink hover:text-link">{it.name}</button> : <span className="min-w-0 flex-1 truncate text-sm text-ink2">{it.name}</span>}
                <button onClick={() => { onPick(it.link); setPicked((p) => new Set(p).add(it.id)); }} disabled={picked.has(it.id)}
                  className={cn("shrink-0 rounded-md px-2.5 py-1 text-xs font-bold", picked.has(it.id) ? "bg-emerald-50 text-emerald-700" : "border border-line text-ink2 hover:bg-soft")}>{picked.has(it.id) ? "Added" : it.folder ? "Use folder" : "Add"}</button>
              </li>))}</ul>
          ))}
        </div>
        <div className="border-t border-line px-5 py-3 text-right"><button onClick={onClose} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-bold text-white hover:opacity-90">Done</button></div>
      </div>
    </div>
  );
}
