"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, CheckCircle2, Copy } from "lucide-react";
import type { EpView, ItemDef } from "@/lib/types";
import { reminderText, todosOf } from "@/lib/reminder";
import { Avatar, Chip } from "./ui";

export default function Todo({ eps, items, product, tabs }: { eps: EpView[]; items: ItemDef[]; product: string; tabs: React.ReactNode }) {
  const [who, setWho] = useState("Everyone");
  const [copied, setCopied] = useState("");
  const groups = useMemo(() => {
    const m = new Map<string, { ep: EpView; todos: ReturnType<typeof todosOf> }[]>();
    for (const ep of eps) { const todos = todosOf(ep, items); if (todos.length) m.set(ep.responsible, [...(m.get(ep.responsible) ?? []), { ep, todos }]); }
    return [...m].map(([name, list]) => ({ name, list, n: list.reduce((a, x) => a + x.todos.length, 0) })).sort((a, b) => b.n - a.n);
  }, [eps, items]);
  const shown = groups.filter((g) => who === "Everyone" || g.name === who);
  const copy = async (g: (typeof groups)[number]) => {
    const text = reminderText(g.name, g.list, product, location.origin);
    try { await navigator.clipboard.writeText(text); setCopied(g.name); setTimeout(() => setCopied(""), 3000); }
    catch { window.prompt("Copy this message:", text); }
  };
  return (
    <div className="page">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-3xl font-black text-ink">To-do list</h1><p className="mt-1 text-sm text-muted">Every document that still needs work, grouped by EP manager</p></div>
        {tabs}
      </div>
      {groups.length > 0 && (
        <label className="mt-5 flex items-center gap-2 text-sm text-muted">Show
          <select value={who} onChange={(e) => setWho(e.target.value)} className="rounded-xl border border-line bg-surface px-3 py-2 text-sm"><option>Everyone</option>{groups.map((g) => <option key={g.name}>{g.name}</option>)}</select>
        </label>
      )}
      {groups.length === 0 && <div className="card mt-6 p-12 text-center"><CheckCircle2 className="mx-auto text-emerald-500" size={32} /><p className="mt-2 font-black text-ink">Nothing left to do</p><p className="text-sm text-muted">Every active EP is complete.</p></div>}
      <div className="mt-4 space-y-5">
        {shown.map((g) => (
          <section key={g.name} className="card overflow-hidden">
            <div className="flex flex-wrap items-center gap-3 px-5 py-4">
              <Avatar name={g.name} size={36} />
              <div className="min-w-0 flex-1"><h2 className="font-black text-ink">{g.name}</h2><p className="text-sm text-muted">{g.n} documents, {g.list.length} EP{g.list.length > 1 ? "s" : ""}</p></div>
              <button onClick={() => copy(g)} className="btn-plain" title="Copies a message you can paste into WhatsApp"><Copy size={15} />{copied === g.name ? "Copied. Now paste it in WhatsApp" : "Copy reminder"}</button>
            </div>
            <ul className="divide-y divide-line border-t border-line">
              {g.list.map(({ ep, todos }) => (
                <li key={ep.key} className="px-5 py-4">
                  <div className="flex items-center justify-between gap-3"><h3 className="font-bold text-ink">{ep.name} <span className="font-normal text-muted">{todos.length} left</span></h3>
                    <Link href={`/ep/${ep.key}?p=${product}&show=missing`} className="flex shrink-0 items-center gap-1 text-sm font-bold text-link hover:underline">Work on it <ArrowRight size={14} /></Link></div>
                  <ul className="mt-2 flex flex-wrap gap-1.5">{todos.map((t) => <li key={t.key}><Chip tone={t.why === "missing" ? "slate" : "amber"} title={t.note}>{t.label}{t.why === "check" ? ": check" : ""}</Chip></li>)}</ul>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
