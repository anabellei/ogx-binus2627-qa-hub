"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

export const cn = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(" ");

export function Bar({ done, total, className, tone = "brand" }: { done: number; total: number; className?: string; tone?: "brand" | "green" }) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <div className={cn("h-2 w-full overflow-hidden rounded-full bg-line", className)} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn("h-full rounded-full transition-all duration-500", pct === 100 ? "bg-emerald-500" : tone === "green" ? "bg-emerald-500" : "bg-brand-600")} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Chip({ children, tone = "slate", title }: { children: ReactNode; tone?: "slate" | "blue" | "amber" | "green" | "red"; title?: string }) {
  const tones = {
    slate: "bg-soft text-ink2", blue: "bg-brand-50 text-link", amber: "bg-amber-50 text-amber-700",
    green: "bg-emerald-50 text-emerald-700", red: "bg-red-50 text-red-700",
  };
  return <span title={title} className={cn("inline-flex items-center gap-1 rounded-full ring-1 ring-inset ring-black/5 dark:ring-white/10 px-2.5 py-0.5 text-xs font-bold", tones[tone])}>{children}</span>;
}

export function Avatar({ name, size = 24 }: { name: string; size?: number }) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");
  const hue = [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 0);
  return (
    <span aria-hidden className="inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white"
      style={{ width: size, height: size, fontSize: size * 0.42, background: `hsl(${hue} 55% 46%)` }}>{initials}</span>
  );
}

export function Ring({ pct, size = 84, stroke = 8 }: { pct: number; size?: number; stroke?: number }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${pct}% complete`}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(var(--line))" strokeWidth={stroke} />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round"
        stroke={pct === 100 ? "#10b981" : "#0a6cf0"} strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)}
        transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ transition: "stroke-dashoffset .6s ease" }} />
      <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" className="fill-ink text-[20px] font-bold">{pct}%</text>
    </svg>
  );
}

export const pctOf = (d: number, t: number) => (t ? Math.round((d / t) * 100) : 0);

/** Decorative globe with a paper plane. */
export function Globe({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 280 280" className={className} aria-hidden>
      <circle cx="150" cy="160" r="112" fill="#fff" opacity=".1" />
      <circle cx="150" cy="160" r="92" fill="#2f9bff" stroke="#fff" strokeOpacity=".7" strokeWidth="1.5" />
      <g fill="none" stroke="#fff" strokeOpacity=".4" strokeWidth="1.3"><ellipse cx="150" cy="160" rx="38" ry="92" /><ellipse cx="150" cy="160" rx="72" ry="92" /><path d="M58 160h184M70 116h160M70 204h160" /></g>
      <path d="M104 112c10-16 42-14 44 4 1 14-12 16-14 30-2 12-18 10-22-2-4-11-15-19-8-32z" fill="#d3e8ff" /><path d="M172 158c12-9 34-4 36 14 1 15-10 22-13 36-2 10-14 9-17-2-3-14-18-36-6-48z" fill="#d3e8ff" />
      <circle cx="124" cy="124" r="4.5" fill="#1c74d8" /><circle cx="190" cy="178" r="4.5" fill="#1c74d8" />
      <path d="M18 178C30 92 84 40 168 44" fill="none" stroke="#fff" strokeWidth="1.8" strokeDasharray="4 6" /><path d="M164 32l34 14-34 10 6-11z" fill="#fff" />
    </svg>
  );
}

/** Pop-up window. Closes with Escape; focus starts inside it. */
export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; d?.showModal(); return () => d?.close(); }, []);
  return (
    <dialog ref={ref} onCancel={(e) => { e.preventDefault(); onClose(); }} aria-label={title} className="m-auto w-[min(92vw,460px)] rounded-3xl border border-line bg-surface p-6 text-ink2 shadow-xl backdrop:bg-black/50">
      <div className="mb-2 flex items-start justify-between gap-3"><h2 className="text-lg font-black text-ink">{title}</h2><button onClick={onClose} aria-label="Close" className="rounded-lg p-1 text-muted hover:bg-soft"><X size={18} /></button></div>
      {children}
    </dialog>
  );
}
