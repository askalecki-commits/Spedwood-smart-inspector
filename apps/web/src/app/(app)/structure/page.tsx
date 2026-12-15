import Link from "next/link";
import { requireContext, can } from "@/lib/auth";
import { getDict } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { lookups } from "@/lib/lookups";
import { Badge, Button, Card, Checkbox, DemoBadge, Field, Input, PageHeader, Select, Table, Td } from "@/components/ui";
import { FormMessage } from "@/components/form-message";
import { addDepartment, addLocation, addShift, addTeam, saveAsset, setTeamMember } from "./actions";

const TABS = ["departments", "locations", "assets", "shifts", "teams"] as const;

export default async function Structure({ searchParams }: { searchParams: Promise<{ tab?: string; error?: string; ok?: string }> }) {
  const ctx = await requireContext();
  const t = getDict(ctx.lang);
  const s = t.structure;
  const sp = await searchParams;
  const tab = (TABS as readonly string[]).includes(sp.tab ?? "") ? sp.tab! : "assets";
  const supabase = await createClient();
  const org = ctx.org.org_id;
  const lk = await lookups(org);
  const manage = can(ctx, "structure.manage");
  return (
    <>
      <PageHeader title={s.title} />
      <div className="mb-4 flex flex-wrap gap-2">
        {TABS.map((k) => <Link key={k} href={`/structure?tab=${k}`} className={`rounded-lg border px-4 py-2 font-semibold ${k === tab ? "border-brand bg-brand text-brand-contrast" : "border-border bg-surface"}`}>{s[k]}</Link>)}
      </div>
      <div className="mb-4"><FormMessage sp={sp} okText={t.common.saved} /></div>
      {tab === "departments" && (async () => {
        const { data } = await supabase.from("departments").select("id, code, name, is_demo").eq("org_id", org).order("code");
        return (<>
          <Table head={[t.common.code, t.common.name]}>{(data ?? []).map((d) => <tr key={d.id}><Td className="font-mono">{d.code}</Td><Td>{d.name} {d.is_demo && <DemoBadge />}</Td></tr>)}</Table>
          {manage && <Card className="mt-4"><form action={addDepartment} className="flex flex-wrap gap-2"><Input name="code" placeholder={t.common.code} required className="max-w-32" /><Input name="name" placeholder={t.common.name} required className="max-w-md" /><Button type="submit">{t.common.add}</Button></form></Card>}
        </>);
      })()}
      {tab === "locations" && (async () => {
        const { data } = await supabase.from("locations").select("id, code, name, kind, is_demo, departments(name)").eq("org_id", org).order("code");
        return (<>
          <Table head={[t.common.code, t.common.name, s.kind, t.common.department]}>{(data ?? []).map((d) => <tr key={d.id}><Td className="font-mono">{d.code}</Td><Td>{d.name} {d.is_demo && <DemoBadge />}</Td><Td>{d.kind}</Td><Td>{(d.departments as unknown as { name: string } | null)?.name}</Td></tr>)}</Table>
          {manage && <Card className="mt-4"><form action={addLocation} className="grid gap-2 md:grid-cols-5">
            <Input name="code" placeholder={t.common.code} required /><Input name="name" placeholder={t.common.name} required />
            <Select name="kind" defaultValue="area">{["site", "building", "hall", "zone", "area", "warehouse", "outdoor", "office", "other"].map((k) => <option key={k} value={k}>{k}</option>)}</Select>
            <Select name="department_id"><option value="">{t.common.department}</option>{lk.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</Select>
            <Select name="parent_id"><option value="">↑ —</option>{lk.locations.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</Select>
            <Button type="submit">{t.common.add}</Button></form></Card>}
        </>);
      })()}
      {tab === "assets" && (async () => {
        const { data } = await supabase.from("assets").select("id, inventory_no, name, manufacturer, model, status, is_demo, locations(name)").eq("org_id", org).order("inventory_no");
        return (<>
          <Table head={[s.inventoryNo, t.common.name, s.manufacturer, s.model, t.common.location, t.common.status]}>
            {(data ?? []).map((a) => <tr key={a.id}><Td className="font-mono">{a.inventory_no}</Td><Td><Link className="font-semibold text-brand underline" href={`/structure/assets/${a.id}`}>{a.name}</Link> {a.is_demo && <DemoBadge />}</Td>
              <Td>{a.manufacturer}</Td><Td>{a.model}</Td><Td>{(a.locations as unknown as { name: string } | null)?.name}</Td><Td><Badge tone={a.status === "in_service" ? "ok" : "warn"}>{a.status}</Badge></Td></tr>)}
          </Table>
          {manage && <Card className="mt-4" title={`+ ${s.assets}`}><form action={saveAsset} className="grid gap-2 md:grid-cols-4">
            <Input name="inventory_no" placeholder={s.inventoryNo} required /><Input name="name" placeholder={t.common.name} required />
            <Input name="asset_type" defaultValue="machine" required /><Input name="manufacturer" placeholder={s.manufacturer} />
            <Input name="model" placeholder={s.model} /><Input name="serial_no" placeholder={s.serial} />
            <Select name="location_id"><option value="">{t.common.location}</option>{lk.locations.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</Select>
            <Select name="department_id"><option value="">{t.common.department}</option>{lk.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</Select>
            <Button type="submit">{t.common.add}</Button></form></Card>}
        </>);
      })()}
      {tab === "shifts" && (async () => {
        const { data } = await supabase.from("shifts").select("*").eq("org_id", org).order("start_time");
        return (<>
          <Table head={[t.common.name, s.start, s.end, t.schedules.days, s.production]}>
            {(data ?? []).map((x) => <tr key={x.id}><Td>{x.name}</Td><Td>{x.start_time.slice(0, 5)}</Td><Td>{x.end_time.slice(0, 5)}</Td><Td>{x.days_of_week.map((d: number) => t.schedules.dayNames[d - 1]).join(" ")}</Td><Td>{x.is_production ? t.common.yes : t.common.no}</Td></tr>)}
          </Table>
          {can(ctx, "walks.manage") && <Card className="mt-4"><form action={addShift} className="space-y-2">
            <div className="flex flex-wrap gap-2"><Input name="name" placeholder={t.common.name} required className="max-w-xs" />
              <Field label={s.start}><Input type="time" name="start_time" required /></Field><Field label={s.end}><Input type="time" name="end_time" required /></Field></div>
            <div className="flex flex-wrap gap-3">{t.schedules.dayNames.map((d, i) => <label key={d} className="flex items-center gap-1"><input type="checkbox" name="days_of_week" value={i + 1} defaultChecked={i < 5} className="h-5 w-5" />{d}</label>)}</div>
            <Checkbox name="is_production" label={s.production} defaultChecked />
            <Button type="submit">{t.common.add}</Button></form></Card>}
        </>);
      })()}
      {tab === "teams" && (async () => {
        const { data } = await supabase.from("teams").select("id, name, departments(name), shifts(name), team_members(user_id)").eq("org_id", org).order("name");
        const names = new Map(lk.members.map((m) => [m.id, m.name]));
        const canUsers = can(ctx, "users.manage");
        return (<>
          {(data ?? []).map((tm) => (
            <Card key={tm.id} className="mb-3" title={<>{tm.name} <span className="text-sm font-normal text-muted">{(tm.departments as unknown as { name: string } | null)?.name} · {(tm.shifts as unknown as { name: string } | null)?.name}</span></>}>
              <ul className="mb-2 flex flex-wrap gap-2">{(tm.team_members as { user_id: string }[]).map((m) => (
                <li key={m.user_id} className="flex items-center gap-1 rounded-full border border-border px-3 py-1">{names.get(m.user_id) ?? "?"}
                  {canUsers && <form action={setTeamMember}><input type="hidden" name="team_id" value={tm.id} /><input type="hidden" name="user_id" value={m.user_id} /><input type="hidden" name="op" value="remove" /><button className="text-nok" aria-label="remove">×</button></form>}</li>))}</ul>
              {canUsers && <form action={setTeamMember} className="flex gap-2"><input type="hidden" name="team_id" value={tm.id} /><input type="hidden" name="op" value="add" />
                <Select name="user_id" className="max-w-xs">{lk.members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</Select><Button variant="secondary" type="submit">{t.common.add}</Button></form>}
            </Card>
          ))}
          {canUsers && <Card><form action={addTeam} className="flex flex-wrap gap-2"><Input name="name" placeholder={t.common.name} required className="max-w-xs" />
            <Select name="department_id" className="max-w-xs"><option value="">{t.common.department}</option>{lk.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</Select>
            <Select name="shift_id" className="max-w-xs"><option value="">{t.schedules.shift}</option>{lk.shifts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</Select>
            <Button type="submit">{t.common.add}</Button></form></Card>}
        </>);
      })()}
    </>
  );
}
