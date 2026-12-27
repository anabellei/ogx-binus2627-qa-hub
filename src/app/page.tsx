import Dashboard from "@/components/Dashboard";
import ErrorPanel from "@/components/ErrorPanel";
import ProductTabs from "@/components/ProductTabs";
import { getCtx } from "@/lib/auth";
import { byDue, isMine, todayWib, toCalEps, viewReminder } from "@/lib/calendar";
import { calendarEps, listReminders, savedEpm, viewerOf } from "@/lib/reminders";
import { productCtx, snapshot } from "@/lib/service";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const sp = await searchParams;
  try {
    const c = await getCtx();
    const pc = await productCtx(c.token, sp.p);
    // The calendar is optional, so a problem with it must never block this page.
    const [s, saved] = await Promise.all([snapshot(c.token, pc), listReminders(c.token).catch(() => [])]);
    const open = saved.filter((r) => !r.closed);
    const others = [...new Set(open.map((r) => r.product))].filter((k) => k !== pc.cfg.key);
    const calEps = [...toCalEps(s.eps, s.items, pc.cfg), ...(others.length ? (await calendarEps(c.token, others)).eps : [])];
    const me = await viewerOf(c, calEps), today = todayWib();
    const due = open.map((r) => viewReminder(r, calEps, today)).filter((r) => !r.done && r.days <= 7 && isMine(r, me)).sort(byDue);
    // Someone can have EPs in GV but none in GTa: then this tab shows everyone, without asking who they are again.
    const here = s.eps.some((e) => e.responsible === me.epm), self = await savedEpm(c);
    return <Dashboard key={pc.cfg.key} eps={s.eps} warnings={s.warnings} sheetUrl={s.sheetUrl} product={pc.cfg.key} productLabel={pc.cfg.label} userName={c.user.name}
      myEpm={here ? me.epm : undefined} canPickEpm={self.onList && (here || !self.epm)} reminders={due} today={today}
      tabs={<ProductTabs key="tabs" products={s.products} current={pc.cfg.key} base="/" />} />;
  } catch (e) { return <ErrorPanel message={(e as Error).message} title="Couldn't load the tracker" />; }
}
