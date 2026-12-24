import Image from "next/image";
import Link from "next/link";
import { requireUser } from "@/lib/session";

const links = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/repositories", label: "Repositories" },
  { href: "/reviews", label: "Reviews" },
];

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <>
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center gap-8 px-6 py-3">
          <Link href="/dashboard" className="font-semibold tracking-tight">CodeHorse</Link>
          <nav className="flex gap-5 text-sm text-stone-600">
            {links.map((l) => (
              <Link key={l.href} href={l.href} className="hover:text-stone-900">{l.label}</Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3 text-sm">
            {user.avatarUrl && <Image src={user.avatarUrl} alt="" width={28} height={28} className="rounded-full" />}
            <span>{user.login}</span>
            <form action="/api/auth/logout" method="post">
              <button className="text-stone-500 hover:text-stone-900">Sign out</button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-6 py-8">{children}</main>
    </>
  );
}
