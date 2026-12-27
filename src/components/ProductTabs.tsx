"use client";
import Link from "next/link";
import { cn } from "./ui";

export default function ProductTabs({ products, current, base }: { products: { key: string; label: string }[]; current: string; base: string }) {
  if (products.length < 2) return null;
  return (
    <nav className="flex gap-1 rounded-2xl border border-line bg-surface p-1" aria-label="Product">
      {products.map((p) => (
        <Link key={p.key} href={`${base}?p=${p.key}`} aria-current={p.key === current ? "page" : undefined}
          className={cn("rounded-xl px-4 py-1.5 text-sm font-bold transition", p.key === current ? "bg-brand-600 text-white" : "text-ink2 hover:bg-soft")}>{p.label}</Link>
      ))}
    </nav>
  );
}
