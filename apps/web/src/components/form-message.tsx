import { Notice } from "@/components/ui";

export function FormMessage({ sp, okText }: { sp: { error?: string; ok?: string }; okText: string }) {
  if (sp.error) return <Notice tone="nok">{sp.error}</Notice>;
  if (sp.ok) return <Notice tone="ok">{okText}</Notice>;
  return null;
}
