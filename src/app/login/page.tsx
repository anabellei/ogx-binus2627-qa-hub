"use client";
import { signIn } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

const ERR: Record<string, string> = {
  NotOnTeam: "This account isn't on the team list. Ask the app owner or an admin to add your email on the Team page.",
  NoDriveAccess: "This account can't open the team's Drive folder. Ask the app owner or an admin to add you, or use another account.",
  MissingPermission: "Google Drive or Sheets access was not ticked. Try again and tick every box Google shows.",
  AccessDenied: "This account isn't allowed. Ask the app owner to add you.",
};

function Card() {
  const sp = useSearchParams();
  const err = sp.get("error");
  return (
    <div className="w-full max-w-sm rounded-[28px] bg-surface p-8 text-center shadow-xl">
      <span className="mx-auto block h-12 w-3.5 rounded bg-brand-600" aria-hidden />
      <h1 className="mt-4 text-xl font-bold text-ink">oGX QA Hub</h1>
      <p className="mt-1 text-sm text-muted">Upload exchange documents, see what is missing, and prepare audits.</p>
      {err && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{ERR[err] ?? "Sign-in failed. Please try again."}</p>}
      <button onClick={() => signIn("google", { callbackUrl: sp.get("callbackUrl") ?? "/" })}
        className="mt-6 btn-primary w-full">Continue with Google</button>
      <p className="mt-4 text-xs text-muted">When Google asks, tick every box. The app needs Drive and Sheets to file your documents. If you see “unverified app”, choose Advanced, then continue.</p>
      <a href="/privacy" className="mt-3 inline-block text-xs font-bold text-link hover:underline">Privacy policy</a>
    </div>
  );
}
export default function Login() { return <Suspense><Card /></Suspense>; }
