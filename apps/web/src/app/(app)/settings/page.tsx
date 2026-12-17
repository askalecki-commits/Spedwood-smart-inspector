import { requireContext, can } from "@/lib/auth";
import { getDict, LANGUAGES, LANGUAGE_NAMES } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { signUrls } from "@/lib/media";
import { Button, Card, Checkbox, Field, Input, PageHeader, Select } from "@/components/ui";
import { FormMessage } from "@/components/form-message";
import { PhotoUpload } from "@/components/photo-upload";
import { savePreferences } from "../actions";
import { createRealOrganization, saveOrganization, saveOrgSettings } from "./actions";
import Link from "next/link";
import { aiAvailable, aiDailyLimit, aiModel, aiUsageToday } from "@/lib/ai";
import { Notice } from "@/components/ui";

export default async function Settings({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const ctx = await requireContext();
  const t = getDict(ctx.lang);
  const s = t.settings;
  const supabase = await createClient();
  const org = ctx.org.org_id;
  const [{ data: o }, { data: st }] = await Promise.all([
    supabase.from("organizations").select("name, timezone, default_language, logo_path").eq("id", org).single(),
    supabase.from("org_settings").select("*").eq("org_id", org).maybeSingle(),
  ]);
  const urls = await signUrls([o?.logo_path]);
  const manageOrg = can(ctx, "org.manage");
  const manageSettings = can(ctx, "settings.manage");

  return (
    <>
      <PageHeader title={s.title} />
      <div className="mb-4"><FormMessage sp={await searchParams} okText={t.common.saved} /></div>
      <div className="grid gap-4 xl:grid-cols-2">
        <Card title={s.profile}>
          <form action={savePreferences} className="grid gap-3">
            <Field label={t.common.name}><Input name="full_name" defaultValue={ctx.fullName} required /></Field>
            <Field label={t.common.language}>
              <Select name="language" defaultValue={ctx.lang}>{LANGUAGES.map((l) => <option key={l} value={l}>{LANGUAGE_NAMES[l]}</option>)}</Select>
            </Field>
            <Field label={t.common.theme}>
              <Select name="theme" defaultValue={ctx.theme}>
                <option value="system">{t.common.system}</option><option value="light">{t.common.light}</option><option value="dark">{t.common.dark}</option>
              </Select>
            </Field>
            <div><Button type="submit">{t.common.save}</Button></div>
          </form>
        </Card>

        {manageOrg && o && (
          <Card title={s.org}>
            <form action={saveOrganization} className="grid gap-3">
              <Field label={s.orgName}><Input name="name" defaultValue={o.name} required /></Field>
              <Field label={s.timezone}><Input name="timezone" defaultValue={o.timezone} required /></Field>
              <Field label={s.defaultLanguage}>
                <Select name="default_language" defaultValue={o.default_language}>{LANGUAGES.map((l) => <option key={l} value={l}>{LANGUAGE_NAMES[l]}</option>)}</Select>
              </Field>
              <Field label={s.logo}>
                <PhotoUpload orgId={org} folder="branding" name="logo_path" accept="image/png,image/jpeg" initial={o.logo_path} initialUrl={urls} label={t.common.upload} />
              </Field>
              <div><Button type="submit">{t.common.save}</Button></div>
            </form>
          </Card>
        )}

        {ctx.memberships.some((m) => m.role === "super_admin") && (
          <Card title={t.starter.title}>
            <p className="mb-3 text-sm">{t.starter.createHelp}</p>
            <form action={createRealOrganization} className="grid gap-3">
              <Field label={t.starter.orgName}><Input name="name" required minLength={2} maxLength={200} /></Field>
              <Checkbox name="with_pack" defaultChecked label={t.starter.withPack} />
              <div><Button type="submit">{t.starter.create}</Button></div>
            </form>
            {can(ctx, "control_points.manage") && (
              <p className="mt-3 text-sm"><Link className="font-semibold text-brand underline" href="/control-points/quick">⚡ {t.starter.quick} →</Link></p>
            )}
          </Card>
        )}

        {manageSettings && (
          <Card title={t.ai.status}>
            {aiAvailable() ? (
              <dl className="grid grid-cols-2 gap-2 text-sm">
                <dt className="text-muted">{t.ai.model}</dt><dd className="font-mono">{aiModel()}</dd>
                <dt className="text-muted">{t.ai.usageToday}</dt><dd>{await aiUsageToday(supabase, org)} / {aiDailyLimit()}</dd>
              </dl>
            ) : <Notice tone="warn">{t.ai.notConfigured}</Notice>}
            <p className="mt-2 text-xs text-muted">{t.ai.humanReview}</p>
          </Card>
        )}
        {manageSettings && st && (
          <Card title={s.antifraud} className="xl:col-span-2">
            <form action={saveOrgSettings} className="grid gap-3 md:grid-cols-2">
              <Field label={s.minRatio}><Input name="min_walk_duration_ratio" type="number" min={0} max={100} step={1} defaultValue={Math.round(Number(st.min_walk_duration_ratio) * 100)} required /></Field>
              <Field label={s.minPoint}><Input name="min_point_seconds" type="number" min={0} max={3600} defaultValue={st.min_point_seconds} required /></Field>
              <Field label={s.minBetween}><Input name="min_seconds_between_points" type="number" min={0} max={3600} defaultValue={st.min_seconds_between_points} required /></Field>
              <div className="flex items-end"><Checkbox name="location_check_enabled" defaultChecked={st.location_check_enabled} label={s.locationCheck} /></div>
              <h3 className="mt-2 font-semibold md:col-span-2">{s.notifications}</h3>
              <Field label={s.upcoming}><Input name="upcoming_walk_notice_minutes" type="number" min={0} max={1440} defaultValue={st.upcoming_walk_notice_minutes} required /></Field>
              <Field label={s.escalation}><Input name="issue_escalation_hours" type="number" min={1} max={8760} defaultValue={st.issue_escalation_hours} required /></Field>
              <h3 className="mt-2 font-semibold md:col-span-2">{s.retention}</h3>
              <Field label={s.retentionMedia}><Input name="retention_months_media" type="number" min={1} defaultValue={st.retention_months_media ?? ""} /></Field>
              <Field label={s.retentionAudit}><Input name="retention_months_audit" type="number" min={12} defaultValue={st.retention_months_audit ?? ""} /></Field>
              <div className="md:col-span-2"><Button type="submit">{t.common.save}</Button></div>
            </form>
          </Card>
        )}
      </div>
    </>
  );
}
