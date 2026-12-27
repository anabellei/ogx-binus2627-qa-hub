"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { signOut } from "next-auth/react";
import { BookOpen, CalendarDays, ClipboardCheck, LayoutDashboard, ListTodo, LogOut, Menu, SlidersHorizontal, Users, X, type LucideIcon } from "lucide-react";
import { cn } from "./ui";

type Item = { href: string; label: string; icon: LucideIcon; match: (p: string) => boolean };
const GROUPS: { title?: string; items: Item[] }[] = [
  { items: [{ href: "/", label: "Overview", icon: LayoutDashboard, match: (p) => p === "/" || p.startsWith("/ep") }] },
  { title: "Documents", items: [
    { href: "/todo", label: "To-do list", icon: ListTodo, match: (p) => p.startsWith("/todo") },
    { href: "/calendar", label: "Calendar", icon: CalendarDays, match: (p) => p.startsWith("/calendar") },
    { href: "/audit", label: "Audit", icon: ClipboardCheck, match: (p) => p.startsWith("/audit") },
  ] },
  { title: "Manage", items: [
    { href: "/team", label: "Team", icon: Users, match: (p) => p.startsWith("/team") },
    { href: "/settings", label: "Setup", icon: SlidersHorizontal, match: (p) => p.startsWith("/settings") },
    { href: "/help", label: "Guide & handover", icon: BookOpen, match: (p) => p.startsWith("/help") },
  ] },
];
const ROLE = { owner: "Owner", admin: "Admin", member: "Member" } as const;
type Theme = "light" | "dark" | "auto";

function ThemeSwitch() {
  const [t, setT] = useState<Theme>("auto");
  useEffect(() => { const s = localStorage.getItem("theme"); if (s === "light" || s === "dark") setT(s); }, []);
  useEffect(() => {
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const on = () => { if (!localStorage.getItem("theme")) document.documentElement.classList.toggle("dark", mq.matches); };
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  const pick = (x: Theme) => {
    setT(x);
    if (x === "auto") localStorage.removeItem("theme"); else localStorage.setItem("theme", x);
    document.documentElement.classList.toggle("dark", x === "dark" || (x === "auto" && matchMedia("(prefers-color-scheme: dark)").matches));
  };
  return (
    <div className="grid grid-cols-3 rounded-xl bg-white/15 p-1" role="group" aria-label="Colours">
      {(["light", "dark", "auto"] as const).map((x) => (
        <button key={x} onClick={() => pick(x)} aria-pressed={t === x} className={cn("rounded-lg py-1.5 text-sm font-bold capitalize transition", t === x ? "bg-white text-[#0857c4]" : "text-white hover:bg-white/10")}>{x}</button>
      ))}
    </div>
  );
}

export default function Sidebar({ user, role, demo }: { user: { name: string; email: string }; role: keyof typeof ROLE; demo: boolean }) {
  const path = usePathname() ?? "/";
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, [open]);
  const brand = (
    <Link href="/" className="flex items-center gap-2.5 text-white">
      <span className="h-9 w-2.5 rounded-sm bg-white" aria-hidden />
      <span className="leading-tight"><span className="block text-lg font-black">QA hub</span><span className="block text-sm text-white/80">oGX, AIESEC in BINUS</span></span>
    </Link>
  );
  return (
    <>
      <div className="flex h-16 items-center justify-between px-4 lg:hidden">
        {brand}
        <button onClick={() => setOpen(true)} aria-label="Open menu" aria-expanded={open} className="rounded-xl bg-white/15 p-2.5 text-white"><Menu size={20} /></button>
      </div>
      {open && <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={() => setOpen(false)} aria-hidden />}
      <aside className={cn("fixed inset-y-0 left-0 z-50 flex w-64 flex-col overflow-y-auto bg-gradient-to-b from-[#0d4f95] to-[#0a3a78] px-4 py-5 lg:visible lg:translate-x-0 lg:bg-none", open ? "translate-x-0 transition-transform" : "invisible -translate-x-full")}>
        <div className="mb-4 flex items-center justify-between px-2">{brand}
          <button onClick={() => setOpen(false)} aria-label="Close menu" className="rounded-lg p-1.5 text-white lg:hidden"><X size={18} /></button></div>
        <nav aria-label="Main" className="flex-1">
          {GROUPS.map((g, i) => (
            <div key={i} className="mb-4">
              {g.title && <div className="mb-1 px-3 text-sm text-white/75">{g.title}</div>}
              {g.items.map((n) => {
                const on = n.match(path);
                return (
                  <Link key={n.href} href={n.href} aria-current={on ? "page" : undefined}
                    className={cn("mb-1 flex items-center gap-3 rounded-2xl px-3 py-2.5 text-[15px] font-bold transition", on ? "bg-white text-[#0857c4] shadow-lg shadow-black/10" : "text-white hover:bg-white/10")}>
                    <n.icon size={19} strokeWidth={2.2} />{n.label}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="space-y-3 px-1">
          {demo && <div className="rounded-xl bg-white/15 px-3 py-2 text-xs text-white">Demo mode: made-up data, nothing is saved.</div>}
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1 px-1"><div className="truncate text-sm font-bold text-white">{user.name || user.email}</div><div className="text-xs text-white/75">{ROLE[role]}</div></div>
            {!demo && <button onClick={() => signOut({ callbackUrl: "/login" })} aria-label="Sign out" title="Sign out" className="rounded-lg p-2 text-white hover:bg-white/10"><LogOut size={17} /></button>}
          </div>
          <ThemeSwitch />
        </div>
      </aside>
    </>
  );
}
