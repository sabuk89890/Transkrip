"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getSupabaseClient } from "@/lib/supabaseClient";

const LOGO_LEFT =
  "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQdKc5ykXL2jHgrOcF0THeXnavy84OezuMSxw&s";
const LOGO_RIGHT = "https://iili.io/q72MXsf.png";

export default function LoginPage() {
  const router = useRouter();
  const supabase = getSupabaseClient();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;

    if (supabase) {
      supabase.auth.getSession().then(({ data }) => {
        if (!active) return;
        if (data.session) {
          router.replace("/dashboard");
        }
      });
    }

    return () => {
      active = false;
    };
  }, [router, supabase]);

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (!supabase) {
        setError("Supabase env belum diisi.");
        return;
      }
      const email = `${username.trim()}@local`;
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (signInError) {
        setError("Login gagal. Periksa username dan password.");
        return;
      }

      router.replace("/dashboard");
    } catch (err) {
      setError("Terjadi kesalahan saat login.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#0e1118] text-slate-100">
      <div className="pointer-events-none absolute -left-32 top-0 h-96 w-96 rounded-full bg-[#f3b34c]/20 blur-[140px]" />
      <div className="pointer-events-none absolute -right-32 bottom-0 h-[26rem] w-[26rem] rounded-full bg-[#4c7cf3]/20 blur-[160px]" />

      <div className="relative mx-auto flex min-h-screen w-full max-w-6xl flex-col items-center justify-center px-6 py-12">
        <div className="flex w-full items-center justify-between text-xs uppercase tracking-[0.3em] text-slate-400">
          <Image src={LOGO_LEFT} alt="Logo sekolah" width={56} height={56} />
          <span className="font-medium">SMP Negeri 1 Bukit</span>
          <Image src={LOGO_RIGHT} alt="Logo dinas" width={56} height={56} />
        </div>

        <div className="mt-10 w-full max-w-xl rounded-[32px] border border-white/10 bg-[#141925]/90 p-10 shadow-[0_30px_80px_rgba(7,9,15,0.6)]">
          <p className="font-serif text-sm italic text-amber-200">
            Transkrip Nilai SMP
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight">
            Masuk ke Dashboard Admin
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Gunakan akun admin Supabase Auth. Username akan otomatis disimpan
            sebagai email dengan domain lokal.
          </p>

          <form onSubmit={onSubmit} className="mt-8 space-y-5">
            <div className="space-y-2">
              <label className="text-xs uppercase tracking-[0.2em] text-slate-400">
                Username
              </label>
              <input
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                className="w-full rounded-2xl border border-white/10 bg-[#0f141f] px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                placeholder="salman"
                required
              />
            </div>

            <div className="space-y-2">
              <label className="text-xs uppercase tracking-[0.2em] text-slate-400">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="w-full rounded-2xl border border-white/10 bg-[#0f141f] px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                placeholder="salman"
                required
              />
            </div>

            {error ? (
              <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
                {error}
              </div>
            ) : null}

            <button
              type="submit"
              disabled={loading || !supabase}
              className="flex w-full items-center justify-center rounded-2xl bg-amber-400 px-4 py-3 text-sm font-semibold text-slate-900 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Memproses..." : "Masuk"}
            </button>

            <div className="text-xs text-slate-500">
              Hint: username <span className="text-slate-300">salman</span> &amp;
              password <span className="text-slate-300">salman</span>.
            </div>
            {!supabase ? (
              <div className="rounded-2xl border border-amber-400/40 bg-amber-400/10 px-4 py-3 text-sm text-amber-100">
                Supabase env belum diisi. Tambahkan
                NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY.
              </div>
            ) : null}
          </form>
        </div>
      </div>
    </div>
  );
}
