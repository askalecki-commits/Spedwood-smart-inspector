import { requireContext } from "@/lib/auth";
import { getDict } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { lookups } from "@/lib/lookups";
import { Badge, Card, Notice, PageHeader, Select, Table, Td } from "@/components/ui";
import { FormMessage } from "@/components/form-message";
import { fmtDateTime } from "@/lib/format";
import { ROLES } from "@/lib/types";
import { InviteForm } from "./invite-form";
import { AddUserForm } from "./add-user-form";
import { displayLogin } from "@/lib/login";
import { revokeInvitation, setMemberPassword, updateMember } from "./actions";

export default async function Users({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const ctx = await requireContext("users.manage");
  const t = getDict(ctx.lang);
  const supabase = await createClient();
  const [{ data: ms }, { data: invs }, lk] = await Promise.all([
    supabase.from("memberships").select("user_id, role, active, employee_no, job_title, department_id, deactivated_at, profiles!memberships_user_id_fkey(full_name, email)").eq("org_id", ctx.org.org_id),
    supabase.from("invitations").select("id, email, full_name, role, expires_at, created_at").eq("org_id", ctx.org.org_id).is("accepted_at", null).is("revoked_at", null).gt("expires_at", new Date().toISOString()),
    lookups(ctx.org.org_id),
  ]);
  const rows = (ms ?? []).map((m) => ({ ...m, p: m.profiles as unknown as { full_name: string; email: string } })).sort((a, b) => Number(b.active) - Number(a.active) || a.p.full_name.localeCompare(b.p.full_name));
  const roleOpts = ROLES.filter((r) => r !== "super_admin" || ctx.org.role === "super_admin");
  return (
    <>
      <PageHeader title={t.users.title} />
      <div className="mb-4 space-y-2"><FormMessage sp={await searchParams} okText={t.common.saved} /><Notice>{t.users.deactivateHelp}</Notice></div>
      <Table head={[t.auth.fullName, t.auth.loginOrEmail, t.common.role, t.common.department, t.users.employeeNo, t.users.jobTitle, t.common.status, ""]}>
        {rows.map((m) => {
          const self = m.user_id === ctx.userId;
          return (
            <tr key={m.user_id} className={m.active ? "" : "opacity-60"}>
              <Td className="font-semibold">{m.p.full_name || "—"}</Td>
              <Td>{displayLogin(m.p.email)}</Td>
              <Td>
                <form id={`f-${m.user_id}`} action={updateMember}>
                  <input type="hidden" name="user_id" value={m.user_id} /><input type="hidden" name="active" value={String(m.active)} />
                  {self && <input type="hidden" name="role" value={m.role} />}
                  <Select name={self ? "_role" : "role"} defaultValue={m.role} disabled={self} className="min-w-48">{roleOpts.map((r) => <option key={r} value={r}>{t.roles[r]}</option>)}</Select>
                </form>
              </Td>
              <Td><Select form={`f-${m.user_id}`} name="department_id" defaultValue={m.department_id ?? ""} className="min-w-36"><option value="">—</option>{lk.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</Select></Td>
              <Td><input form={`f-${m.user_id}`} name="employee_no" defaultValue={m.employee_no ?? ""} className="w-24 rounded border border-border bg-surface p-2" /></Td>
              <Td><input form={`f-${m.user_id}`} name="job_title" defaultValue={m.job_title ?? ""} className="w-36 rounded border border-border bg-surface p-2" /></Td>
              <Td>{m.active ? <Badge tone="ok">{t.common.active}</Badge> : <Badge>{t.common.inactive} {fmtDateTime(m.deactivated_at, ctx.lang)}</Badge>}</Td>
              <Td className="space-y-1 whitespace-nowrap">
                <button form={`f-${m.user_id}`} className="block font-semibold text-brand underline">{t.common.save}</button>
                {!self && (
                  <form action={updateMember}>
                    <input type="hidden" name="user_id" value={m.user_id} /><input type="hidden" name="role" value={m.role} />
                    <input type="hidden" name="department_id" value={m.department_id ?? ""} /><input type="hidden" name="employee_no" value={m.employee_no ?? ""} />
                    <input type="hidden" name="job_title" value={m.job_title ?? ""} /><input type="hidden" name="active" value={String(!m.active)} />
                    <button className="underline">{m.active ? t.common.deactivate : t.common.activate}</button>
                  </form>
                )}
                {!self && (
                  <details>
                    <summary className="cursor-pointer underline">{t.users.setPassword}</summary>
                    <form action={setMemberPassword} className="mt-1 flex flex-col gap-1">
                      <input type="hidden" name="user_id" value={m.user_id} />
                      <input name="password" type="text" required minLength={10} maxLength={72} placeholder={t.users.setPasswordHelp} autoComplete="new-password"
                        className="w-36 rounded border border-border bg-surface p-2" />
                      <button className="rounded bg-brand px-2 font-semibold text-brand-contrast">{t.common.save}</button>
                    </form>
                  </details>
                )}
              </Td>
            </tr>
          );
        })}
      </Table>
      <Card title={t.users.addManual} className="mt-6">
        <AddUserForm roles={roleOpts.map((r) => ({ id: r, label: t.roles[r] }))} departments={lk.departments.map((d) => ({ id: d.id, label: d.name }))}
          l={{ help: t.users.addManualHelp, name: t.auth.fullName, login: t.users.login, loginHint: t.users.loginHint, password: t.users.newPassword,
            role: t.common.role, department: t.common.department, add: t.users.add, added: t.users.added, addedExisting: t.users.addedExisting,
            noAdminKey: t.users.noAdminKey, loginInvalid: t.auth.loginInvalid }} />
      </Card>
      <Card title={t.users.invite} className="mt-6">
        <InviteForm roles={roleOpts.map((r) => ({ id: r, label: t.roles[r] }))} departments={lk.departments.map((d) => ({ id: d.id, label: d.name }))}
          l={{ help: t.users.inviteHelp, name: t.auth.fullName, email: t.auth.email, role: t.common.role, department: t.common.department, validDays: t.users.validDays,
            invite: t.users.invite, linkHelp: t.users.linkHelp, link: t.users.link, code: t.users.code }} />
      </Card>
      {(invs ?? []).length > 0 && (
        <Card title={t.users.pendingInvites} className="mt-6">
          <Table head={[t.auth.fullName, t.auth.loginOrEmail, t.common.role, t.users.expires, ""]}>
            {(invs ?? []).map((i) => (
              <tr key={i.id}><Td>{i.full_name}</Td><Td>{i.email ?? "—"}</Td><Td>{t.roles[i.role as keyof typeof t.roles]}</Td><Td>{fmtDateTime(i.expires_at, ctx.lang)}</Td>
                <Td><form action={revokeInvitation}><input type="hidden" name="id" value={i.id} /><button className="text-nok underline">{t.common.remove}</button></form></Td></tr>
            ))}
          </Table>
        </Card>
      )}
    </>
  );
}
