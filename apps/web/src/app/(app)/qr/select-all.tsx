"use client";
export function SelectAll() {
  return (
    <button type="button" className="min-h-11 rounded-lg border border-border px-4 font-semibold"
      onClick={(e) => {
        const boxes = Array.from((e.currentTarget.form as HTMLFormElement).querySelectorAll<HTMLInputElement>('input[name="ids"]'));
        const all = boxes.every((b) => b.checked);
        boxes.forEach((b) => (b.checked = !all));
      }}>☑ / ☐</button>
  );
}
