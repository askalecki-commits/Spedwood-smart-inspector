import Link from "next/link";
import { requireContext } from "@/lib/auth";
import { getDict } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { Button, Card, Notice, PageHeader, Select, Table, Td } from "@/components/ui";
import { fmtDateTime } from "@/lib/format";
import { QR_ENTITY_TYPES } from "@/lib/types";
import { SelectAll } from "./select-all";

const hrefFor: Record<string, (id: string) => string> = {
  control_point: (id) => `/control-points/${id}`, instruction: (id) => `/instructions/${id}`,
  asset: (id) => `/structure/assets/${id}`, location: () => `/structure`,
};

export default async function QrPage({ searchParams }: { searchParams: Promise<{ type?: string; unprinted?: string }> }) {
  const ctx = await requireContext("qr.manage");
  const t = getDict(ctx.lang);
  const sp = await searchParams;
  const type = (QR_ENTITY_TYPES as readonly string[]).includes(sp.type ?? "") ? sp.type! : "control_point";
  const supabase = await createClient();
  const { data: codes } = await supabase.from("qr_codes").select("id, token, entity_type, entity_id, print_count, last_printed_at")
    .eq("org_id", ctx.org.org_id).eq("status", "active").eq("entity_type", type as "control_point");
  const titles = new Map<string, string>();
  const table = { control_point: ["control_points", "code", "name"], asset: ["assets", "inventory_no", "name"], location: ["locations", "code", "name"], instruction: ["instructions", "doc_number", "title"] }[type]!;
  const { data: ents } = await supabase.from(table[0] as "control_points").select(`id, ${table[1]}, ${table[2]}`).eq("org_id", ctx.org.org_id);
  (ents as unknown as Record<string, string>[] | null)?.forEach((e) => titles.set(e.id, `${e[table[1]]} – ${e[table[2]]}`));
  const rows = (codes ?? []).map((c) => ({ ...c, title: titles.get(c.entity_id) ?? "?" })).sort((a, b) => a.title.localeCompare(b.title));
  return (
    <>
      <PageHeader title={t.qr.title} />
      <Notice>{t.qr.help}</Notice>
      <div className="my-4 flex flex-wrap gap-2">
        {QR_ENTITY_TYPES.map((k) => (
          <Link key={k} href={`/qr?type=${k}`} className={`rounded-lg border px-4 py-2 font-semibold ${k === type ? "border-brand bg-brand text-brand-contrast" : "border-border bg-surface"}`}>{t.qr.entityTypes[k]}</Link>
        ))}
      </div>
      <form action="/api/qr/sheet" method="post" target="_blank" className="space-y-4">
        <Card>
          <div className="flex flex-wrap items-end gap-3">
            <label className="block"><span className="text-sm font-semibold text-muted">{t.qr.labelSize}</span>
              <Select name="size" defaultValue="m">{(["s", "m", "l"] as const).map((s) => <option key={s} value={s}>{t.qr.sizes[s]}</option>)}</Select>
            </label>
            <Button type="submit">{t.qr.sheet}</Button>
            <SelectAll />
          </div>
        </Card>
        <Table head={["", t.qr.entity, t.qr.printCount, t.qr.lastPrinted, t.common.download]}>
          {rows.map((r) => (
            <tr key={r.id}>
              <Td><input type="checkbox" name="ids" value={r.id} defaultChecked={sp.unprinted === "1" && r.print_count === 0} className="h-6 w-6" aria-label={r.title} /></Td>
              <Td><Link className="text-brand underline" href={hrefFor[type](r.entity_id)}>{r.title}</Link></Td>
              <Td>{r.print_count}</Td>
              <Td>{fmtDateTime(r.last_printed_at, ctx.lang)}</Td>
              <Td className="space-x-3"><a className="underline" href={`/api/qr/${r.token}/png`}>PNG</a><a className="underline" href={`/api/qr/${r.token}/svg`} download>SVG</a></Td>
            </tr>
          ))}
        </Table>
      </form>
    </>
  );
}
