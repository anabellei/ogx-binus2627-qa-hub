"use client";
import Link from "next/link";
import { signOut } from "next-auth/react";
import { AlertTriangle } from "lucide-react";

export default function ErrorPanel({ message, title = "This page couldn't load" }: { message: string; title?: string }) {
  const other = /team list|isn't allowed|can't open the main Drive folder/i.test(message);
  const auth = other || /sign in|session expired/i.test(message);
  const settings = !auth && /settings|setup/i.test(message);
  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="card p-6 text-center">
        <AlertTriangle className="mx-auto text-red-500" />
        <h1 className="mt-2 text-lg font-black text-ink">{other ? "You don't have access yet" : title}</h1>
        <p className="mt-1 break-words text-sm text-ink2">{message}</p>
        {auth
          ? <button onClick={() => signOut({ callbackUrl: "/login" })} className="btn-primary mt-4">{other ? "Use another account" : "Sign in again"}</button>
          : <Link href={settings ? "/settings" : "/"} className="btn-primary mt-4">{settings ? "Open Setup" : "Back to Overview"}</Link>}
      </div>
    </div>
  );
}
