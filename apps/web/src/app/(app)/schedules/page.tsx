import { requireContext } from "@/lib/auth";
import { getDict } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { lookups } from "@/lib/lookups";
import { Badge, Button, Card, DemoBadge, Field, Input, PageHeader, Select, Table, Td } from "@/components/ui";
import { FormMessage } from "@/components/form-message";
import { RECURRENCES, ROLES } from "@/lib/types";
import { createSchedule, toggleSchedule } from "./actions";

export default async function Schedules({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const ctx = await requireContext("walks.manage");
  const t = getDict(ctx.lang);
  const s = t.schedules;
  const supabase = await createClient();
  const [{ data: rows }, { data: tpls }, lk] = await Promise.all([
    supabase.from("walk_schedules").select("*, walk_templates(name), profiles!walk_schedules_assignee_user_id_fkey(full_name), teams(name), departments(name), shifts!walk_schedules_shift_id_fkey(name)")
      .eq("org_id", ctx.org.org_id).order("name"),
    supabase.from("walk_templates").select("id, name").eq("org_id", ctx.org.org_id).eq("active", true).order("name"),
    lookups(ctx.org.org_id),
  ]);
  const describe = (r: NonNullable<typeof rows>[number]) => {
    const days = r.days_of_week.map((d: number) => s.dayNames[d - 1]).join(" ");
    switch (r.recurrence) {
      case "hourly": return `${r.window_start?.slice(0, 5)}–${r.window_end?.slice(0, 5)} / ${r.interval_hours}h · ${days}`;
      case "monthly": return `${r.day_of_month}. ${r.time_of_day?.slice(0, 5)}`;
      case "per_shift": case "before_production": case "after_production":
        return `${(r.shifts as unknown as { name: string } | null)?.name ?? t.common.all} · ${r.offset_minutes >= 0 ? "+" : ""}${r.offset_minutes} min · ${days}`;
      default: return `${r.time_of_day?.slice(0, 5)} · ${days}`;
    }
  };
  const who = (r: NonNullable<typeof rows>[number]) => [
    (r.profiles as unknown as { full_name: string } | null)?.full_name,
    (r.teams as unknown as { name: string } | null)?.name,
    r.assignee_role ? t.roles[r.assignee_role as keyof typeof t.roles] : null,
    (r.departments as unknown as { name: string } | null)?.name,
  ].filter(Boolean).join(" · ");
  return (
    <>
      <PageHeader title={s.title} />
      <div className="mb-4"><FormMessage sp={await searchParams} okText={t.common.saved} /></div>
      <Table head={[t.common.name, s.template, s.recurrence, "", t.walk.assignee, s.dueWindow, t.common.status, ""]}>
        {(rows ?? []).map((r) => (
          <tr key={r.id}>
            <Td className="font-semibold">{r.name} {r.is_demo && <DemoBadge />}</Td>
            <Td>{(r.walk_templates as unknown as { name: string } | null)?.name}</Td>
            <Td>{s.recurrences[r.recurrence as keyof typeof s.recurrences]}</Td>
            <Td className="text-sm">{describe(r)}</Td>
            <Td>{who(r)}</Td>
            <Td>{r.due_window_minutes} min</Td>
            <Td>{r.active ? <Badge tone="ok">{t.common.active}</Badge> : <Badge>{t.common.inactive}</Badge>}</Td>
            <Td><form action={toggleSchedule}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="active" value={String(!r.active)} />
              <button className="underline">{r.active ? t.common.deactivate : t.common.activate}</button></form></Td>
          </tr>
        ))}
      </Table>
      <Card title={s.new} className="mt-6">
        <form action={createSchedule} className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <Field label={t.common.name}><Input name="name" required /></Field>
            <Field label={s.template}><Select name="walk_template_id" required>{(tpls ?? []).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select></Field>
            <Field label={s.recurrence}><Select name="recurrence" defaultValue="daily">{RECURRENCES.filter((r) => r !== "ad_hoc").map((r) => <option key={r} value={r}>{s.recurrences[r]}</option>)}</Select></Field>
            <Field label={s.timeOfDay} hint={`${s.recurrences.daily}, ${s.recurrences.weekly}, ${s.recurrences.monthly}`}><Input type="time" name="time_of_day" defaultValue="07:00" /></Field>
            <Field label={s.interval} hint={s.recurrences.hourly}><Input type="number" name="interval_hours" min={1} max={24} /></Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label={s.windowStart} hint={s.recurrences.hourly}><Input type="time" name="window_start" /></Field>
              <Field label={s.windowEnd}><Input type="time" name="window_end" /></Field>
            </div>
            <Field label={s.dayOfMonth} hint={s.recurrences.monthly}><Input type="number" name="day_of_month" min={1} max={31} /></Field>
            <Field label={s.shift} hint={`${s.recurrences.per_shift}, ${s.recurrences.before_production}, ${s.recurrences.after_production}`}><Select name="shift_id"><option value="">{t.common.all}</option>{lk.shifts.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select></Field>
            <Field label={s.offset}><Input type="number" name="offset_minutes" defaultValue={0} /></Field>
            <Field label={s.dueWindow}><Input type="number" name="due_window_minutes" defaultValue={120} min={5} /></Field>
            <Field label={s.grace}><Input type="number" name="grace_minutes" defaultValue={60} min={0} /></Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label={s.validFrom}><Input type="date" name="valid_from" defaultValue={new Date().toISOString().slice(0, 10)} required /></Field>
              <Field label={s.validTo}><Input type="date" name="valid_to" /></Field>
            </div>
          </div>
          <fieldset>
            <legend className="mb-1 text-sm font-semibold text-muted">{s.days}</legend>
            <div className="flex flex-wrap gap-3">{s.dayNames.map((d, i) => (
              <label key={d} className="flex min-h-11 items-center gap-2 rounded-lg border border-border px-3"><input type="checkbox" name="days_of_week" value={i + 1} defaultChecked={i < 5} className="h-5 w-5" />{d}</label>
            ))}</div>
          </fieldset>
          <div className="grid gap-4 md:grid-cols-3">
            <Field label={s.assignUser}><Select name="assignee_user_id"><option value="">—</option>{lk.members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</Select></Field>
            <Field label={s.assignTeam}><Select name="assignee_team_id"><option value="">—</option>{lk.teams.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select></Field>
            <Field label={s.assignRole}><Select name="assignee_role"><option value="">—</option>{ROLES.map((r) => <option key={r} value={r}>{t.roles[r]}</option>)}</Select></Field>
            <Field label={s.assignDepartment}><Select name="assignee_department_id"><option value="">—</option>{lk.departments.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select></Field>
            <Field label={s.assignShift}><Select name="assignee_shift_id"><option value="">—</option>{lk.shifts.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select></Field>
            <Field label={s.escalateTo}><Select name="escalate_to_user_id"><option value="">—</option>{lk.members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</Select></Field>
          </div>
          <Button type="submit">{t.common.save}</Button>
        </form>
      </Card>
    </>
  );
}
