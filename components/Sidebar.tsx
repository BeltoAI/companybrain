"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

const items = [
  { href: "/brain", label: "Brain" },
  { href: "/brain/apps", label: "Apps" },
  { href: "/brain/docs", label: "Docs" },
  { href: "/brain/audit", label: "Audit" },
];

export default function Sidebar({ userName, companyName }: { userName: string; companyName: string }) {
  const pathname = usePathname();
  const router = useRouter();

  async function onLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  return (
    <aside className="w-52 shrink-0 p-4 hidden md:flex flex-col gap-1 border-r border-ink/5 sticky top-0 h-screen self-start">
      <div className="px-3 py-4">
        <div className="flex items-center gap-2">
          <div className="w-2.5 h-2.5 rounded-full bg-electric" />
          <span className="text-sm tracking-wide text-ink/70 truncate">{companyName}</span>
        </div>
      </div>

      <nav className="flex flex-col gap-1 mt-1">
        {items.map((it) => {
          const active = pathname === it.href;
          return (
            <Link
              key={it.href}
              href={it.href}
              className={`px-3 py-2 rounded-xl text-sm transition ${
                active ? "bg-ink text-cream" : "text-ink/70 hover:bg-white"
              }`}
            >
              {it.label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto px-3 py-3 text-xs text-ink/50">
        <div className="truncate mb-2">{userName}</div>
        <button onClick={onLogout} className="text-ink/60 hover:text-ink underline">
          Log out
        </button>
      </div>
    </aside>
  );
}
