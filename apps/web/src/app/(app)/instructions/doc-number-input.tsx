"use client";
import { useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui";
import { nextDocNumber } from "@/lib/doc-number";

/** Document number field that suggests the next number for the chosen category until the user types their own. */
export function DocNumberInput({ existing, initialCategory }: { existing: string[]; initialCategory: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(() => nextDocNumber(initialCategory, existing));
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    const form = ref.current?.form;
    if (!form || touched) return;
    const onChange = (e: Event) => {
      const el = e.target as HTMLSelectElement;
      if (el.name === "category") setValue(nextDocNumber(el.value, existing));
    };
    form.addEventListener("change", onChange);
    return () => form.removeEventListener("change", onChange);
  }, [existing, touched]);
  return <Input ref={ref} name="doc_number" required value={value} onChange={(e) => { setTouched(true); setValue(e.target.value); }} className="font-mono" />;
}
