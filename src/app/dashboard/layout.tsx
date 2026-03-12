"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getSupabaseClient } from "@/lib/supabaseClient";

const LOGO_LEFT = "https://iili.io/q72MXsf.png";

const menu = [
  { label: "Dashboard", href: "/dashboard" },
  { label: "Data Murid", href: "/dashboard/students" },
  { label: "Transkrip Nilai", href: "/dashboard/transkrip" },
  { label: "Pengaturan", href: "/dashboard/settings" },
];

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const supabase = getSupabaseClient();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;

    if (!supabase) {
      return () => {
        active = false;
      };
    }

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      if (!data.session) {
        router.replace("/login");
        return;
      }
      setReady(true);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (!session) {
          router.replace("/login");
        }
      }
    );

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [router, supabase]);

  const handleLogout = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    router.replace("/login");
  };

  if (!supabase) {
    return (
      <div className="min-h-screen bg-[#0e1118] px-6 py-20 text-slate-100">
        <div className="mx-auto max-w-2xl rounded-[28px] border border-amber-400/40 bg-amber-400/10 p-8">
          <h1 className="text-2xl font-semibold">Supabase belum terkonfigurasi</h1>
          <p className="mt-3 text-sm text-amber-100">
            Tambahkan NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY
            ke file .env.local agar dashboard bisa berjalan.
          </p>
        </div>
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="min-h-screen bg-[#0e1118] px-6 py-20 text-slate-100">
        <div className="mx-auto max-w-2xl rounded-[28px] border border-white/10 bg-[#141925] p-8">
          <p className="text-sm text-slate-400">Memuat dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0e1118] text-slate-100">
      <div className="mx-auto flex min-h-screen max-w-6xl items-start gap-6 px-4 py-6">
        <aside className="sticky top-6 flex h-[calc(100vh-3rem)] w-60 flex-col gap-6 rounded-[36px] bg-gradient-to-b from-[#37b0ff] via-[#2f91ff] to-[#2b6dff] p-5 text-slate-900 shadow-[0_30px_70px_rgba(18,27,55,0.45)]">
          <div className="flex items-center gap-3 rounded-[26px] bg-white/85 px-4 py-3">
            <Image src={LOGO_LEFT} alt="Logo sekolah" width={36} height={36} />
            <div>
              <p className="text-xs uppercase tracking-[0.24em] text-slate-500">
                Admin
              </p>
              <p className="text-sm font-semibold text-slate-900">
                SMP Negeri 1 Bukit
              </p>
            </div>
          </div>

          <nav className="flex flex-col gap-3">
            {menu.map((item) => {
              const active = pathname === item.href;
              const base =
                "rounded-full px-5 py-3 text-sm font-semibold transition";
              const activeClass =
                "bg-slate-900 text-white shadow-[0_12px_30px_rgba(9,14,26,0.35)]";
              const idleClass =
                "bg-white/80 text-slate-700 hover:bg-white";

              return (
                <Link
                  key={item.label}
                  href={item.href}
                  className={`${base} ${active ? activeClass : idleClass}`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <button
            onClick={handleLogout}
            className="mt-auto rounded-full border border-white/60 px-5 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-white/90 transition hover:bg-white/15"
          >
            Logout
          </button>
        </aside>

        <div className="flex-1 rounded-[36px] border border-white/10 bg-[#111827] p-8 shadow-[0_30px_80px_rgba(5,8,16,0.45)]">
          {children}
        </div>
      </div>
    </div>
  );
}
