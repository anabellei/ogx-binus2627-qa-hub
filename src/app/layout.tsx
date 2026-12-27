import "@fontsource/lato/400.css";
import "@fontsource/lato/700.css";
import "@fontsource/lato/900.css";
import "./globals.css";
import type { Metadata } from "next";
import Sidebar from "@/components/Sidebar";
import { getCtx } from "@/lib/auth";
import { DEMO } from "@/lib/config";

export const metadata: Metadata = { title: "oGX QA Hub", description: "Upload exchange documents, see what is missing, and prepare audits." };
export const dynamic = "force-dynamic";

// Sets light or dark before the page is drawn, so it never flashes the wrong colours.
const THEME = `try{var t=localStorage.getItem("theme");if(t==="dark"||(t!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const c = await getCtx().catch(() => null); // no menu when signed out or not on the team
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME }} /></head>
      <body>
        {c && <Sidebar user={{ name: c.user.name, email: c.user.email }} role={c.role} demo={DEMO} />}
        <main className={c ? "min-h-[calc(100vh-4rem)] rounded-t-3xl bg-page lg:ml-64 lg:mt-3 lg:min-h-[calc(100vh-0.75rem)] lg:rounded-tr-none lg:rounded-tl-[36px]" : "grid min-h-screen place-items-center p-4"}>{children}</main>
      </body>
    </html>
  );
}
