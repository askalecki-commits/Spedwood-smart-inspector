import { requireContext } from "@/lib/auth";
import { getDict } from "@/lib/i18n";
import { ScanClient } from "./scan-client";

export const metadata = { title: "Skanuj" };

export default async function Scan() {
  const ctx = await requireContext("walks.execute");
  const t = getDict(ctx.lang);
  return <ScanClient hint={t.field.scanInstrHint} errorText={t.field.cameraError} closeText={t.common.cancel} unknown={t.field.unknownCode} />;
}
