"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Check, ChevronDown, ExternalLink, Info, PauseCircle, Search } from "lucide-react";
import type { EpView } from "@/lib/types";
import { STAGE_LABEL } from "@/lib/types";
import { epmNames, stageOfEp, type ReminderView, type Stage } from "@/lib/calendar";
import ReminderCard from "./ReminderCard";
import { Avatar, Bar, Chip, Globe, cn, pctOf } from "./ui";

type Sort = "attention" | "progress" | "name";
const leftOf = (e: EpView) => e.total - e.done;
const ALL = "Everyone";
/** Totals of a group of EPs. EPs on break don't count. */
function totals(eps: EpView[]) {
  const active = eps.filter((e) => !e.onBreak), sum = (f: (e: EpView) => number) => active.reduce((a, e) => a + f(e), 0);
  const done = sum((e) => e.done), total = sum((e) => e.total), check = sum((e) => e.attention);
  return { done, total, left: total - done, check, missing: total - done - check, active: active.length, onBreak: eps.length - active.length };
}

function Greeting({ name }: { name: string }) {
  const [part, setPart] = useState("Hello"); // set after load, because only the browser knows the local time
  useEffect(() => { const h = new Date().getHours(); setPart(h < 11 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"); }, []);
  return <h1 className="text-3xl font-black text-ink">{part}{name ? `, ${name.split(" ")[0]}` : ""}</h1>;
}

export default function Dashboard({ eps, warnings, sheetUrl, product, productLabel, userName, myEpm, canPickEpm, reminders, today, tabs }: {
  eps: EpView[]; warnings: string[]; sheetUrl: string; product: string; productLabel: string; userName: string;
  myEpm?: string; canPickEpm: boolean; reminders: ReminderView[]; today: string; tabs: React.ReactNode;
}) {
  const [q, setQ] = useState("");
  const [resp, setResp] = useState("All");
  const [sort, setSort] = useState<Sort>("attention");
  const [showWarn, setShowWarn] = useState(false);
  const [hideBreak, setHideBreak] = useState(false);
  const [who, setWho] = useState(myEpm ?? ALL); // whose completion the gauge shows
  const [saving, setSaving] = useState(false), [pickErr, setPickErr] = useState("");
  const router = useRouter();
  const saveMe = async () => {
    setSaving(true); setPickErr("");
    try {
      const r = await fetch("/api/team", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "epm", epm: who }) });
      if (!r.ok) throw new Error((await r.json()).error);
      router.refresh();
    } catch (e) { setPickErr((e as Error).message); } finally { setSaving(false); }
  };

  const managers = useMemo(() => epmNames(eps), [eps]);
  const responsibles = ["All", ...managers];
  const t = useMemo(() => totals(eps), [eps]);
  const perManager = useMemo(() => managers.map((name) => ({ name, left: totals(eps.filter((e) => e.responsible === name)).left })).filter((m) => m.left > 0).sort((a, b) => b.left - a.left), [eps, managers]);
  const mine = useMemo(() => {
    const list = eps.filter((e) => who === ALL || e.responsible === who);
    return { ...totals(list), list: [...list].sort((a, b) => Number(a.onBreak) - Number(b.onBreak) || pctOf(a.done, a.total) - pctOf(b.done, b.total) || a.name.localeCompare(b.name)) };
  }, [eps, who]);
  const count = useMemo(() => {
    const n: Record<Stage, number> = { break: 0, complete: 0, finished: 0, active: 0 };
    for (const e of eps) n[stageOfEp(e, today)]++;
    return { ...n, active: n.active + n.finished }; // finished EPs are still active
  }, [eps, today]);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return eps.filter((e) => (resp === "All" || e.responsible === resp) && !(hideBreak && e.onBreak) && (!s || `${e.name} ${e.hostLC} ${e.program}`.toLowerCase().includes(s)))
      .sort((a, b) =>
        a.onBreak !== b.onBreak ? Number(a.onBreak) - Number(b.onBreak) // EPs on break always last
        : sort === "name" ? a.name.localeCompare(b.name)
        : sort === "progress" ? pctOf(a.done, a.total) - pctOf(b.done, b.total)
        : leftOf(b) - leftOf(a));
  }, [eps, q, resp, sort, hideBreak]);

  return (
    <div className="page">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><Greeting name={userName} /><p className="mt-1 text-sm text-muted">Exchange documents and what still needs work</p></div>
        <div className="flex flex-wrap items-center gap-2">{tabs}<a href={sheetUrl} target="_blank" rel="noreferrer" className="btn-plain">Open tracker sheet <ExternalLink size={14} /></a></div>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-[1.5fr_1.4fr_0.95fr]">
        <section className="relative min-h-[270px] overflow-hidden rounded-[28px] bg-gradient-to-br from-[#1283f5] to-[#0a4fae] p-7 text-white md:col-span-2 lg:col-span-1">
          <Globe className="pointer-events-none absolute -bottom-16 -right-10 hidden w-72 sm:block" />
          <div className="relative">
            <h2 className="text-sm font-bold">Documents still to do, {productLabel}</h2>
            <p className="text-sm text-white/85">All EP managers together</p>
            <div className="mt-1 text-7xl font-black tracking-tight">{t.left}</div>
            <div className="mt-3 flex gap-7">
              <div><div className="text-xl font-black">{t.missing}</div><div className="text-sm">missing</div></div>
              <div title="Ticked without a file, or a file without a tick"><div className="text-xl font-black">{t.check}</div><div className="text-sm">to check</div></div>
            </div>
            {perManager.length > 1 && <ul className="mt-4 flex flex-wrap gap-1.5 sm:max-w-[62%]" aria-label="Left per EP manager">{perManager.map((m) => <li key={m.name} className="rounded-full bg-[#073a80]/70 px-2.5 py-0.5 text-xs">{m.name} <b>{m.left}</b></li>)}</ul>}
            <Link href={`/todo?p=${product}`} className="btn mt-5 bg-white text-[#0857c4] hover:bg-white/90">See the to-do list</Link>
          </div>
        </section>
        <section className="card flex flex-col p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-black text-ink">{who === myEpm ? "Your documents complete" : "Documents complete"}</h2>
            <select aria-label="Show completion for" value={who} onChange={(e) => { setWho(e.target.value); setPickErr(""); }} className="max-w-full rounded-lg border border-line bg-surface px-2 py-1 text-xs"><option>{ALL}</option>{managers.map((m) => <option key={m} value={m}>{m}{m === myEpm ? " (you)" : ""}</option>)}</select>
          </div>
          {mine.list.length === 0 ? <p className="mt-3 text-sm text-muted">No EPs yet.</p> : (
            <ul className="-mx-2 mt-2 max-h-[290px] overflow-y-auto" aria-label="Documents complete per EP">
              {mine.list.map((e) => <li key={e.key}><EpLine ep={e} product={product} /></li>)}
            </ul>
          )}
          {canPickEpm && who !== ALL && who !== myEpm && <button onClick={saveMe} disabled={saving} className="btn-plain btn-sm mt-3">{myEpm ? "This is me instead" : "This is me"}</button>}
          {canPickEpm && !myEpm && who === ALL && managers.length > 0 && <p className="mt-2 text-xs text-ink2">Are you an EP manager? Pick your name above to see your own number.</p>}
          {pickErr && <p role="alert" className="mt-2 text-xs text-red-700">{pickErr}</p>}
        </section>
        <section className="card p-6 md:col-span-2 lg:col-span-1">
          <h2 className="font-black text-ink">EPs in {productLabel}</h2>
          <dl className="mt-2 divide-y divide-line">
            <Count label="Total" n={eps.length} />
            <Count label="Active" hint="Documents not complete yet" n={count.active} />
            <Count label="Finished" hint="RE done, documents still missing. Also counted in Active" n={count.finished} sub />
            <Count label="Complete" hint="All documents are in" n={count.complete} />
            {count.break > 0 && <Count label="On break" hint="Not counted" n={count.break} muted />}
          </dl>
        </section>
      </div>

      {reminders.length > 0 && (
        <section className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-black text-ink">Your reminders</h2><Link href="/calendar" className="text-sm font-bold text-link hover:underline">Open calendar</Link></div>
          <div className="mt-3 grid items-start gap-4 lg:grid-cols-2">{reminders.slice(0, 4).map((r) => <ReminderCard key={r.id} r={r} editable />)}</div>
          {reminders.length > 4 && <Link href="/calendar" className="mt-3 inline-block text-sm font-bold text-link hover:underline">See {reminders.length - 4} more</Link>}
        </section>
      )}

      {warnings.length > 0 && (
        <div className="mt-4 rounded-2xl border border-line bg-surface">
          <button onClick={() => setShowWarn((s) => !s)} className="flex w-full items-center gap-2 px-5 py-3 text-left text-sm font-bold text-ink2" aria-expanded={showWarn}>
            <Info size={16} /> {warnings.length} note{warnings.length > 1 ? "s" : ""} about the tracker sheet
            <ChevronDown size={16} className={cn("ml-auto transition", showWarn && "rotate-180")} />
          </button>
          {showWarn && <ul className="list-disc space-y-1 px-10 pb-4 text-sm text-ink2">{warnings.map((w, i) => <li key={i}>{w}</li>)}</ul>}
        </div>
      )}

      <section className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-black text-ink">EPs</h2><p className="text-sm text-muted">Select one to see and upload documents</p></div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <label className="relative min-w-[220px] flex-1 sm:max-w-xs">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <span className="sr-only">Search EPs</span>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, host LC, program" className="field pl-9" />
          </label>
          <label className="flex items-center gap-2 text-sm text-muted">EP manager
            <select value={resp} onChange={(e) => setResp(e.target.value)} className="rounded-xl border border-line bg-surface px-3 py-2 text-sm">{responsibles.map((r) => <option key={r}>{r}</option>)}</select>
          </label>
          <label className="flex items-center gap-2 text-sm text-muted">Sort
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="rounded-xl border border-line bg-surface px-3 py-2 text-sm">
              <option value="attention">Most to do first</option><option value="progress">Lowest progress first</option><option value="name">Name A–Z</option>
            </select>
          </label>
          {t.onBreak > 0 && (
            <label className="flex cursor-pointer select-none items-center gap-2 text-sm text-ink2">
              <input type="checkbox" checked={hideBreak} onChange={(e) => setHideBreak(e.target.checked)} className="h-4 w-4" /> Hide EPs on break
            </label>
          )}
        </div>
        {list.length === 0
          ? <p className="mt-10 text-center text-sm text-muted">{eps.length ? "No EPs match that search." : "No EPs yet. Type a real name in the tracker sheet and it will show up here."}</p>
          : <ul className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{list.map((e) => <li key={e.key}><EpCard ep={e} product={product} stage={stageOfEp(e, today)} /></li>)}</ul>}
      </section>
    </div>
  );
}

function Count({ label, hint, n, sub, muted }: { label: string; hint?: string; n: number; sub?: boolean; muted?: boolean }) {
  return (
    <div className={cn("flex items-center justify-between gap-3 py-2.5", sub && "pl-4")}>
      <dt className={cn("text-sm font-bold", muted ? "text-muted" : "text-ink")}>{label}{hint && <span className="block text-xs font-normal text-muted">{hint}</span>}</dt>
      <dd className={cn("font-black", sub ? "text-xl" : "text-2xl", muted ? "text-muted" : "text-ink")}>{n}</dd>
    </div>
  );
}

/** One EP in the "documents complete" list. */
function EpLine({ ep, product }: { ep: EpView; product: string }) {
  const complete = ep.total > 0 && ep.done === ep.total;
  return (
    <Link href={`/ep/${ep.key}?p=${product}`} className={cn("block rounded-xl px-2 py-2 hover:bg-soft", ep.onBreak && "text-muted")}>
      <span className="flex items-center justify-between gap-3 text-sm">
        <span className={cn("truncate font-bold", !ep.onBreak && "text-ink")}>{ep.name}</span>
        {ep.onBreak ? <span className="shrink-0 text-xs">{ep.breakTag ? ep.breakTag[0].toUpperCase() + ep.breakTag.slice(1).toLowerCase().replace(/\b(re|apd)\b/g, (x) => x.toUpperCase()) : "On break"}</span>
          : complete ? <span className="flex shrink-0 items-center gap-1 font-bold text-emerald-700"><Check size={14} />{ep.done}/{ep.total} done</span>
          : <span className="shrink-0 font-black text-ink">{pctOf(ep.done, ep.total)}%</span>}
      </span>
      {!ep.onBreak && !complete && <Bar done={ep.done} total={ep.total} className="mt-1.5 !h-1.5" />}
    </Link>
  );
}

function EpCard({ ep, product, stage }: { ep: EpView; product: string; stage: Stage }) {
  const pct = pctOf(ep.done, ep.total), missing = leftOf(ep) - ep.attention, complete = stage === "complete";
  return (
    <Link href={`/ep/${ep.key}?p=${product}`} className={cn("group flex h-full flex-col rounded-3xl border border-line p-5 transition hover:border-brand-500", ep.onBreak ? "bg-soft" : "bg-surface")}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className={cn("truncate font-black", ep.onBreak ? "text-muted" : "text-ink")}>{ep.name}</div>
          <div className="mt-0.5 truncate text-sm text-muted">{[ep.hostLC, ep.program].filter(Boolean).join(", ")}</div>
        </div>
        {ep.onBreak ? <PauseCircle className="shrink-0 text-muted" size={24} aria-label="On break" /> : <div className="text-2xl font-black leading-none text-ink">{pct}%</div>}
      </div>
      {ep.onBreak ? <p className="mt-3 text-sm text-muted">On break, so nothing is counted. {ep.done} of {ep.total} documents are uploaded.</p> : <>
        <Bar done={ep.done} total={ep.total} className="mt-3" />
        <div className="mt-3 grid grid-cols-3 gap-2">
          {(["preparation", "experience", "post"] as const).map((s) => (
            <div key={s}><div className="truncate text-xs text-ink2">{STAGE_LABEL[s].replace("-experience", "")}</div><div className="text-sm font-bold text-ink">{ep.stages[s].done}/{ep.stages[s].total}</div></div>
          ))}
        </div></>}
      <div className="mt-auto flex items-center justify-between gap-2 pt-4">
        <span className="flex min-w-0 items-center gap-1.5 text-sm text-ink2"><Avatar name={ep.responsible} size={22} /><span className="truncate">{ep.responsible}</span></span>
        <span className="flex shrink-0 items-center gap-1.5">
          {ep.breakTag && <Chip>{ep.breakTag}</Chip>}
          {stage === "finished" && <Chip title="The exchange is over, but documents are still missing">RE done</Chip>}
          {!ep.onBreak && ep.attention > 0 && <Chip tone="amber"><AlertTriangle size={12} />{ep.attention} to check</Chip>}
          {!ep.onBreak && (complete ? <Chip tone="green">Complete</Chip> : missing > 0 && <Chip>{missing} missing</Chip>)}
        </span>
      </div>
    </Link>
  );
}
