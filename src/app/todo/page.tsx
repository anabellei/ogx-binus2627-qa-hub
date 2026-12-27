import ErrorPanel from "@/components/ErrorPanel";
import ProductTabs from "@/components/ProductTabs";
import Todo from "@/components/Todo";
import { getCtx } from "@/lib/auth";
import { productCtx, snapshot } from "@/lib/service";

export const dynamic = "force-dynamic";

export default async function TodoPage({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const sp = await searchParams;
  try {
    const { token } = await getCtx();
    const pc = await productCtx(token, sp.p);
    const s = await snapshot(token, pc);
    return <Todo key={pc.cfg.key} eps={s.eps} items={s.items} product={pc.cfg.key} tabs={<ProductTabs key="tabs" products={s.products} current={pc.cfg.key} base="/todo" />} />;
  } catch (e) { return <ErrorPanel message={(e as Error).message} title="Couldn't load the to-do list" />; }
}
