"use client";
import { useEffect, useRef, useState } from "react";
import { Select } from "@/components/ui";

/** Route picker that follows the chosen point type (e.g. forklifts → forklift daily route) until the user picks one. */
export function RouteSelect({ routes, byTemplate, initial, noRoute }: {
  routes: { id: string; name: string }[]; byTemplate: Record<string, string>; initial: string; noRoute: string;
}) {
  const ref = useRef<HTMLSelectElement>(null);
  const [value, setValue] = useState(initial);
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    const form = ref.current?.form;
    if (!form || touched) return;
    const onChange = (e: Event) => {
      const el = e.target as HTMLSelectElement;
      if (el.name === "template_id" && byTemplate[el.value] !== undefined) setValue(byTemplate[el.value]);
    };
    form.addEventListener("change", onChange);
    return () => form.removeEventListener("change", onChange);
  }, [byTemplate, touched]);
  return (
    <Select ref={ref} name="walk_template_id" value={value} onChange={(e) => { setTouched(true); setValue(e.target.value); }}>
      <option value="">{noRoute}</option>
      {routes.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
    </Select>
  );
}
