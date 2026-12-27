import Calendar from "@/components/Calendar";
import ErrorPanel from "@/components/ErrorPanel";
import { getCtx } from "@/lib/auth";
import { todayWib } from "@/lib/calendar";
import { calendarEps, listReminders, viewerOf } from "@/lib/reminders";

export const dynamic = "force-dynamic";

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ p?: string; ep?: string }> }) {
  const sp = await searchParams;
  try {
    const c = await getCtx();
    const [{ eps, errors }, reminders] = await Promise.all([calendarEps(c.token), listReminders(c.token)]);
    const startEp = eps.some((e) => e.product === sp.p && e.key === sp.ep) ? `${sp.p}/${sp.ep}` : undefined;
    return <Calendar eps={eps} reminders={reminders} me={await viewerOf(c, eps)} today={todayWib()} errors={errors} startEp={startEp} />;
  } catch (e) { return <ErrorPanel message={(e as Error).message} title="Couldn't load the calendar" />; }
}
