"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, ChevronLeft, ChevronRight, PlaneLanding, PlaneTakeoff, Plus } from "lucide-react";
import { addDays, byDue, canEdit, epmNames, isMine, nice, reEvents, viewReminder, type CalEp, type Reminder, type ReminderView, type Viewer } from "@/lib/calendar";
import ReminderCard from "./ReminderCard";
import ReminderForm from "./ReminderForm";
import { cn } from "./ui";

const ALL = "Everyone";
type Form = { ep?: string; due?: string; edit?: ReminderView };

export default function Calendar({ eps, reminders, me, today, errors, startEp }: { eps: CalEp[]; reminders: Reminder[]; me: Viewer; today: string; errors: string[]; startEp?: string }) {
  const router = useRouter();
  const [who, setWho] = useState(me.epm ?? ALL);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [day, setDay] = useState(today);
  const [form, setForm] = useState<Form | null>(startEp ? { ep: startEp } : null);
  const [showDone, setShowDone] = useState(false);

  const views = useMemo(() => reminders.map((r) => viewReminder(r, eps, today)).filter((r) => who === ALL || r.owner === who || (who === me.epm && isMine(r, me))).sort(byDue), [reminders, eps, today, who, me]);
  const shownEps = useMemo(() => eps.filter((e) => who === ALL || e.responsible === who), [eps, who]);
  const events = useMemo(() => reEvents(shownEps), [shownEps]);
  const open = views.filter((r) => !r.done), done = views.filter((r) => r.done).reverse();
  const noDate = shownEps.filter((e) => !e.onBreak && !e.start);

  const first = `${month}-01`;
  const lead = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7; // weeks start on Monday
  const from = addDays(first, -lead);
  const length = Number(addDays(shift(month, 1) + "-01", -1).slice(8));
  const cells = Array.from({ length: Math.ceil((lead + length) / 7) * 7 }, (_, i) => addDays(from, i));
  const dayEvents = events.filter((e) => e.date === day), dayRem = views.filter((r) => r.due === day);
  const go = (m: string) => { setMonth(m); setDay(m === today.slice(0, 7) ? today : `${m}-01`); };
  const card = (r: ReminderView) => <ReminderCard key={r.id} r={r} editable={canEdit(r, me)} showOwner={who === ALL} onEdit={() => setForm({ edit: r })} />;

  return (
    <div className="page">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-3xl font-black text-ink">Calendar</h1><p className="mt-1 text-sm text-muted">RE dates and your own reminders. Using it is optional.</p></div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-sm text-muted">EP manager
            <select value={who} onChange={(e) => setWho(e.target.value)} className="rounded-xl border border-line bg-surface px-3 py-2 text-sm"><option>{ALL}</option>{epmNames(eps).map((n) => <option key={n}>{n}</option>)}</select></label>
          <button onClick={() => setForm({})} className="btn-primary"><Plus size={16} />Add reminder</button>
        </div>
      </div>
      {errors.length > 0 && <div role="alert" className="mt-4 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900"><p className="flex items-center gap-2 font-bold"><AlertTriangle size={16} />Some information couldn't be loaded</p><ul className="mt-1 list-disc pl-6">{errors.map((e) => <li key={e}>{e}</li>)}</ul></div>}

      <div className="mt-6 grid items-start gap-5 xl:grid-cols-[1.7fr_1fr]">
        <section className="card overflow-hidden" aria-label="Month">
          <div className="flex items-center gap-2 px-4 py-4 sm:px-5">
            <h2 className="flex-1 text-xl font-black text-ink" aria-live="polite">{nice(first, { month: "long", year: "numeric" })}</h2>
            {month !== today.slice(0, 7) && <button onClick={() => go(today.slice(0, 7))} className="btn-plain btn-sm">Today</button>}
            <button onClick={() => go(shift(month, -1))} aria-label="Previous month" className="btn-plain btn-sm"><ChevronLeft size={16} /></button>
            <button onClick={() => go(shift(month, 1))} aria-label="Next month" className="btn-plain btn-sm"><ChevronRight size={16} /></button>
          </div>
          <div className="grid grid-cols-7 border-t border-line text-center text-xs font-bold text-muted">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <div key={d} className="py-2">{d}</div>)}</div>
          <div className="grid grid-cols-7 gap-px border-t border-line bg-line">
            {cells.map((d) => {
              const rs = views.filter((r) => r.due === d), es = events.filter((e) => e.date === d);
              const marks = [
                ...es.map((e) => ({ id: `${e.kind}${e.ep.product}${e.ep.key}`, text: `${e.kind === "start" ? "RE" : "End"}: ${e.ep.name}`, tone: "bg-brand-50 text-link", dot: "bg-brand-500" })),
                ...rs.map((r) => ({ id: r.id, text: r.epName, tone: r.done ? "bg-soft text-muted line-through" : r.days < 0 ? "bg-red-50 text-red-700" : "bg-soft text-ink", dot: r.done ? "bg-emerald-500" : r.days < 0 ? "bg-red-600" : "bg-muted" })),
              ];
              return (
                <button key={d} onClick={() => setDay(d)} aria-pressed={d === day} aria-label={`${nice(d, { weekday: "long", day: "numeric", month: "long" })}${marks.length ? `: ${marks.map((m) => m.text).join(", ")}` : ""}`}
                  className={cn("flex min-h-[58px] min-w-0 flex-col items-stretch gap-1 bg-surface p-1.5 text-left transition hover:bg-soft sm:min-h-[104px]", d === day && "relative z-10 ring-2 ring-inset ring-brand-500")}>
                  <span className={cn("grid h-6 w-6 place-items-center self-center rounded-full text-xs font-bold sm:self-start", d === today ? "bg-brand-600 text-white" : d.startsWith(month) ? "text-ink" : "text-muted opacity-60")}>{Number(d.slice(8))}</span>
                  <span className="flex flex-wrap justify-center gap-1 sm:hidden">{marks.slice(0, 4).map((m) => <span key={m.id} className={cn("h-1.5 w-1.5 rounded-full", m.dot)} />)}</span>
                  <span className="hidden min-w-0 space-y-1 sm:block">
                    {marks.slice(0, marks.length > 3 ? 2 : 3).map((m) => <span key={m.id} className={cn("block truncate rounded-md px-1.5 py-0.5 text-xs font-bold", m.tone)}>{m.text}</span>)}
                    {marks.length > 3 && <span className="block px-1.5 text-xs font-bold text-muted">{marks.length - 2} more</span>}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-line px-5 py-3 text-xs text-ink2">
            {[["bg-brand-500", "RE date"], ["bg-muted", "Reminder"], ["bg-red-600", "Overdue"], ["bg-emerald-500", "Done"]].map(([c, l]) => <span key={l} className="flex items-center gap-1.5"><span className={cn("h-2 w-2 rounded-full", c)} />{l}</span>)}
          </div>
        </section>

        <section className="card p-5" aria-label="Selected day">
          <h2 className="font-black text-ink">{nice(day, { weekday: "long", day: "numeric", month: "long" })}{day === today && <span className="font-normal text-muted"> (today)</span>}</h2>
          <div className="mt-3 space-y-3">
            {dayEvents.map((e) => { const Icon = e.kind === "start" ? PlaneTakeoff : PlaneLanding; return (
              <Link key={e.kind + e.ep.product + e.ep.key} href={`/ep/${e.ep.key}?p=${e.ep.product}`} className="flex items-center gap-3 rounded-2xl bg-soft p-4 text-sm text-ink2 hover:underline">
                <Icon size={18} className="shrink-0 text-link" /><span><b className="text-ink">{e.ep.name}</b> {e.kind === "start" ? "starts exchange (RE)" : "finishes exchange"}</span></Link>); })}
            {dayRem.map(card)}
            {!dayEvents.length && !dayRem.length && <p className="text-sm text-muted">Nothing on this day.</p>}
          </div>
          {day >= today && <button onClick={() => setForm({ due: day })} className="btn-plain btn-sm mt-4"><Plus size={14} />Add reminder on this day</button>}
        </section>
      </div>

      <section className="mt-8">
        <h2 className="text-xl font-black text-ink">Open reminders{open.length > 0 && <span className="font-normal text-muted"> {open.length}</span>}</h2>
        {open.length ? <div className="mt-3 grid items-start gap-4 lg:grid-cols-2">{open.map(card)}</div> : <p className="mt-2 text-sm text-muted">No open reminders. They tick themselves off once the documents are uploaded.</p>}
        {done.length > 0 && <><button onClick={() => setShowDone((x) => !x)} aria-expanded={showDone} className="btn-plain btn-sm mt-4">{showDone ? "Hide" : "Show"} {done.length} finished</button>
          {showDone && <div className="mt-3 grid items-start gap-4 lg:grid-cols-2">{done.map(card)}</div>}</>}
      </section>
      {noDate.length > 0 && (
        <details className="card mt-6 px-5 py-3 text-sm text-ink2">
          <summary className="cursor-pointer font-bold">{noDate.length} EP{noDate.length > 1 ? "s have" : " has"} no RE date yet</summary>
          <p className="mt-2">In the tracker sheet, open the Preparation tab and fill in the Timeline row like this: <b>1 August 2026 - 7 September 2026</b></p>
          <ul className="mt-2 list-disc pl-5">{noDate.map((e) => <li key={e.product + e.key}>{e.name}{e.timeline ? `: couldn't read "${e.timeline}"` : ""}</li>)}</ul>
        </details>
      )}
      {form && <ReminderForm eps={eps} mine={me.epm} today={today} start={form} edit={form.edit} onClose={() => { setForm(null); if (startEp) router.replace("/calendar"); }} />}
    </div>
  );
}

const shift = (month: string, by: number) => { const [y, m] = month.split("-").map(Number); return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7); };
