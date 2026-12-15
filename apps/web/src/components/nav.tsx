"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";

export function Nav({ items }: { items: { href: string; label: string }[] }) {
  const path = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto px-2 pb-2 md:flex-col md:overflow-visible">
      {items.map((i) => {
        const active = path === i.href || path.startsWith(i.href + "/");
        return (
          <Link key={i.href} href={i.href}
            className={clsx("whitespace-nowrap rounded-md px-3 py-2.5 font-medium", active ? "bg-amber-500 text-black" : "hover:bg-white/10")}>
            {i.label}
          </Link>
        );
      })}
    </nav>
  );
}
