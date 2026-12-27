"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowLeft, Lock, LockOpen, Search, Share2, Loader2, CheckCircle2 } from "lucide-react";
import type { AuditOverview as Data } from "@/lib/audit-service";
import { Bar, Chip, Dialog, cn } from "./ui";

const BLOCK: Record<string, string> = { due: "Due in this audit", later: "Not reached yet, so the sheet says Next Quarter", earlier: "Covered in an earlier audit", notneeded: "Not needed, because the EP went on break before this phase" };
const nice = (code: string) => {
  const t = code.replace(/^(OGX|ELD)\d+\s*-?\s*/i, "").trim() || code;
  return `${/^ELD/i.test(code) ? "ELD " : ""}${t[0].toUpperCase()}${t.slice(1)}`;
};
type RowT = Data["rows"][number];
const isIn = (r: RowT) => !!r.q?.inAudit || (!r.q && !!r.m);
const left = (r: RowT) => (r.q?.inAudit ? r.q.total - r.q.filled : 0);

export default function AuditOverview({ data, product, isAdmin, tabs }: { data: Data; product: string; isAdmin: boolean; tabs: React.ReactNode }) {
  const router = useRouter();
  const [onlyIn, setOnlyIn] = useState(true);
  const [q, setQ] = useState("");
  const [dlg, setDlg] = useState<null | "share" | "lock">(null);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<{ ok: boolean; text: string; list?: string[] } | null>(null);
  const a = data.audit;

  const rows = useMemo(() => data.rows.filter((r) => (!onlyIn || isIn(r)) && (!q.trim() || r.name.toLowerCase().includes(q.trim().toLowerCase())))
    .sort((x, y) => Number(!!x.brk) - Number(!!y.brk) || left(y) - left(x) || x.name.localeCompare(y.name)), [data.rows, onlyIn, q]);
  const hiddenCount = data.rows.length - data.rows.filter(isIn).length;
  const active = data.rows.filter((r) => !r.brk && r.q?.inAudit);
  const sum = { left: active.reduce((n, r) => n + left(r), 0), total: active.reduce((n, r) => n + (r.q?.total ?? 0), 0), ready: active.filter((r) => left(r) === 0).length };

  const call = async (url: string, body: object) => {
    setBusy(true); setRes(null);
    try { const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); const j = await r.json(); if (!r.ok) throw new Error(j.error); return j; }
    catch (e) { setRes({ ok: false, text: (e as Error).message }); return null; } finally { setBusy(false); }
  };
  const share = async () => {
    const j = await call("/api/audit/share", { audit: a.id });
    if (j) setRes({ ok: !j.failed.length, text: j.failed.length ? "Some people couldn't be added:" : "Shared. They can now view everything in the audit folder.", list: j.failed.length ? j.failed : j.emails });
  };
  const lock = async () => { if (await call("/api/audit/submit", { audit: a.id, submitted: !a.submitted })) { setDlg(null); router.refresh(); } };

  return (
    <div className="page max-w-5xl pb-16">
      <Link href="/audit" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft size={15} />All audits</Link>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-ink">{a.label}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted">
            <span>{data.window.label}</span>
            
            {a.submitted && <Chip tone="green"><Lock size={11} />Submitted · locked</Chip>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">{tabs}{isAdmin && <>
          <button onClick={() => { setRes(null); setDlg("share"); }} className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-sm font-bold text-ink2 hover:bg-soft"><Share2 size={14} />Share with ECB</button>
          <button onClick={() => { setRes(null); setDlg("lock"); }} className={cn("inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-bold", a.submitted ? "border border-line bg-surface text-ink2 hover:bg-soft" : "bg-brand-600 text-white hover:opacity-90")}>
            {a.submitted ? <><LockOpen size={14} />Unlock</> : <><Lock size={14} />Mark as submitted</>}
          </button></>}
        </div>
      </div>

      {(data.errors.q || data.errors.m) && (
        <div className="mt-4 space-y-2">
          {data.errors.q && <Problem title="Quarterly audit sheet" text={data.errors.q} />}
          {data.errors.m && <Problem title="Monthly report sheet" text={data.errors.m} />}
        </div>
      )}

      {active.length > 0 && (
        <div className="mt-5 grid gap-4 sm:grid-cols-[1.6fr_1fr]">
          <div className="rounded-[28px] bg-gradient-to-br from-[#1283f5] to-[#0a4fae] p-6 text-white"><div className="text-sm font-bold">Documents still needed, active EPs</div><div className="mt-1 text-6xl font-black">{sum.left}</div><div className="mt-1 text-sm">{sum.total - sum.left} of {sum.total} are ready</div></div>
          <div className="flex flex-col justify-center rounded-[28px] border border-line bg-surface p-6"><div className="text-4xl font-black text-ink">{sum.ready} of {active.length}</div><div className="text-sm text-ink2">active EPs are fully ready</div></div>
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <label className="relative min-w-[200px] flex-1 sm:max-w-xs">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><span className="sr-only">Search EPs</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find an EP…" className="w-full rounded-lg border border-line bg-surface py-2 pl-9 pr-3 text-sm placeholder:text-muted" />
        </label>
        <label className="flex cursor-pointer select-none items-center gap-2 text-sm text-ink2">
          <input type="checkbox" checked={onlyIn} onChange={(e) => setOnlyIn(e.target.checked)} className="h-4 w-4 rounded border-line" />
          Only EPs in this audit{hiddenCount > 0 && onlyIn && <span className="text-muted">({hiddenCount} hidden)</span>}
        </label>
      </div>

      <ul className="mt-4 space-y-3">
        {rows.map((r) => (
          <li key={r.key}>
            <Link href={`/audit/${a.id}/${r.key}?p=${product}`} className="group block rounded-2xl border border-line bg-surface p-4 shadow-sm transition hover:border-brand-200 hover:shadow-md">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 font-black text-ink group-hover:text-link">{r.name}{r.brk && <Chip tone="slate">{r.brk === "apd" ? "Break APD" : r.brk === "re" ? "Break RE" : "On break"}</Chip>}</div>
                <Status r={r} />
              </div>
              <div className="mt-3 grid gap-4 md:grid-cols-2">
                {r.q ? (
                  <div>
                    <div className="mb-1 flex items-center justify-between text-xs text-muted"><span>Quarterly audit</span><span>{r.q.total ? `${r.q.filled} of ${r.q.total} documents` : "nothing due"}</span></div>
                    <Bar done={r.q.filled} total={r.q.total} className="h-1.5" />
                    <div className="mt-2 flex flex-wrap gap-1">
                      {r.q.blocks.map((b) => (
                        <Chip key={b.code} tone={b.phase !== "due" ? "slate" : b.filled >= b.total ? "green" : "slate"} title={BLOCK[b.phase]}>
                          {nice(b.code)}: {b.phase === "due" ? `${b.filled}/${b.total}` : b.phase === "later" ? "next quarter" : b.phase === "notneeded" ? "not needed" : "done earlier"}
                        </Chip>
                      ))}
                    </div>
                  </div>
                ) : <div className="text-xs text-muted">This account isn't in the quarterly sheet.</div>}
                {r.m ? (
                  <div>
                    <div className="mb-1 flex items-center justify-between text-xs text-muted"><span>Monthly / APD report</span><span>{r.m.filled} of {r.m.total} documents, {r.m.datesFilled} of {r.m.datesTotal} dates</span></div>
                    <Bar done={r.m.filled} total={r.m.total} className="h-1.5" />
                  </div>
                ) : <div className="text-xs text-muted">This account isn't in the monthly report.</div>}
              </div>
            </Link>
          </li>
        ))}
        {rows.length === 0 && !data.errors.q && !data.errors.m && <li className="py-10 text-center text-sm text-muted">No EPs to show.</li>}
      </ul>

      {dlg && (
        <Dialog title={dlg === "share" ? "Share the audit folder?" : a.submitted ? "Unlock this audit?" : "Mark as submitted?"} onClose={() => setDlg(null)}>
            {dlg === "share" ? (
              <>
                <p className="mt-2 text-sm text-ink2">This gives <b>view access</b> to the whole folder <span className="font-mono text-xs">Audit / {a.label}</span> (every file copied for this audit) to:</p>
                <ul className="mt-2 rounded-lg bg-soft p-3 text-sm text-ink2">{a.ecbEmails.length ? a.ecbEmails.map((e) => <li key={e}>{e}</li>) : <li className="text-red-600">No ECB emails set. Add them in Setup.</li>}</ul>
                <p className="mt-2 text-xs text-muted">No notification email is sent. Only do this once the documents are final.</p>
              </>
            ) : (
              <p className="mt-2 text-sm text-ink2">{a.submitted ? "Editing will be possible again." : "Filling, copying and writing to the sheet will be disabled in this app for this audit. This is a safety lock inside the app; it doesn't change Drive or the sheet permissions."}</p>
            )}
            {res && <div className={cn("mt-3 rounded-lg p-3 text-sm", res.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800")}><p className="flex items-start gap-1.5">{res.ok && <CheckCircle2 size={15} className="mt-0.5 shrink-0" />}{res.text}</p>{res.list && <ul className="mt-1 list-disc pl-6 text-xs">{res.list.map((x) => <li key={x}>{x}</li>)}</ul>}</div>}
            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => setDlg(null)} className="rounded-lg px-3 py-2 text-sm text-ink2 hover:bg-soft">{res?.ok ? "Close" : "Cancel"}</button>
              {!res?.ok && <button onClick={dlg === "share" ? share : lock} disabled={busy || (dlg === "share" && !a.ecbEmails.length)} className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-bold text-white hover:bg-brand-700 disabled:opacity-50">
                {busy && <Loader2 size={14} className="animate-spin" />}{dlg === "share" ? "Share" : a.submitted ? "Unlock" : "Lock it"}</button>}
            </div>
        </Dialog>
      )}
    </div>
  );
}

function Status({ r }: { r: RowT }) {
  if (!r.q) return null;
  if (!r.q.inAudit) return <Chip>Not part of this audit</Chip>;
  if (r.q.total === 0) return <Chip tone="green">Nothing needed</Chip>;
  const n = left(r);
  if (n === 0) return <Chip tone="green">Ready</Chip>;
  return r.brk ? <Chip tone="slate" title="Fill what you have. Gaps are fine for EPs on break.">{n} open, gaps are OK</Chip> : <Chip>{n} still needed</Chip>;
}

function Problem({ title, text }: { title: string; text: string }) {
  return <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"><AlertTriangle size={16} className="mt-0.5 shrink-0" /><div><b>{title}:</b> {text} <Link href="/settings" className="font-bold underline">Open Setup</Link></div></div>;
}
