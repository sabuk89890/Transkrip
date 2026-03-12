"use client";

import { useEffect, useState } from "react";
import { getSupabaseClient } from "@/lib/supabaseClient";

type AppSettings = {
  id: number;
  current_tahun_ajaran?: string | null;
  current_semester?: string | null;
  headmaster_name?: string | null;
  headmaster_nip?: string | null;
};

const semesterOptions = ["Ganjil", "Genap"] as const;

export default function SettingsPage() {
  const supabase = getSupabaseClient();
  const [tahunAjaran, setTahunAjaran] = useState("");
  const [semester, setSemester] = useState<(typeof semesterOptions)[number]>(
    "Ganjil"
  );
  const [headmasterName, setHeadmasterName] = useState("");
  const [headmasterNip, setHeadmasterNip] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadSettings = async () => {
    if (!supabase) return;
    const { data, error } = await supabase
      .from("app_settings")
      .select(
        "id, current_tahun_ajaran, current_semester, headmaster_name, headmaster_nip"
      )
      .eq("id", 1)
      .maybeSingle();

    if (error) {
      setStatus("Gagal memuat pengaturan.");
      return;
    }

    const settings = (data ?? null) as AppSettings | null;
    if (settings?.current_tahun_ajaran) {
      setTahunAjaran(settings.current_tahun_ajaran);
    }
    if (settings?.current_semester === "Genap") {
      setSemester("Genap");
    }
    if (settings?.headmaster_name) {
      setHeadmasterName(settings.headmaster_name);
    }
    if (settings?.headmaster_nip) {
      setHeadmasterNip(settings.headmaster_nip);
    }
  };

  useEffect(() => {
    if (supabase) {
      loadSettings();
    }
  }, [supabase]);

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!supabase) return;
    if (!tahunAjaran.trim()) {
      setStatus("Tahun ajaran saat ini wajib diisi.");
      return;
    }

    setBusy(true);
    setStatus("Menyimpan pengaturan...");

    const { error } = await supabase.from("app_settings").upsert(
      {
        id: 1,
        current_tahun_ajaran: tahunAjaran.trim(),
        current_semester: semester,
        headmaster_name: headmasterName.trim() || null,
        headmaster_nip: headmasterNip.trim() || null,
      },
      { onConflict: "id" }
    );

    if (error) {
      setStatus(`Gagal menyimpan pengaturan. ${error.message}`);
      setBusy(false);
      return;
    }

    setStatus("Pengaturan tersimpan.");
    setBusy(false);
  };

  return (
    <div className="space-y-8">
      <header>
        <p className="text-xs uppercase tracking-[0.3em] text-slate-500">
          Pengaturan
        </p>
        <h1 className="mt-2 text-3xl font-semibold text-white">
          Tahun Ajaran Saat Ini
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Tentukan tahun ajaran dan semester berjalan untuk menghitung kelas
          siswa.
        </p>
      </header>

      <form
        onSubmit={handleSave}
        className="rounded-[28px] border border-white/10 bg-[#121a2a] p-6"
      >
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-[0.2em] text-slate-400">
              Tahun Ajaran Saat Ini
            </label>
            <input
              value={tahunAjaran}
              onChange={(event) => setTahunAjaran(event.target.value)}
              className="w-full rounded-2xl border border-white/10 bg-[#0c1220] px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              placeholder="2025/2026"
              required
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-[0.2em] text-slate-400">
              Semester Saat Ini
            </label>
            <select
              value={semester}
              onChange={(event) =>
                setSemester(event.target.value as "Ganjil" | "Genap")
              }
              className="w-full rounded-2xl border border-white/10 bg-[#0c1220] px-4 py-3 text-sm text-slate-100 focus:border-amber-400 focus:outline-none"
            >
              {semesterOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-[0.2em] text-slate-400">
              Nama Kepala Sekolah
            </label>
            <input
              value={headmasterName}
              onChange={(event) => setHeadmasterName(event.target.value)}
              className="w-full rounded-2xl border border-white/10 bg-[#0c1220] px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              placeholder="Nama kepala sekolah"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-[0.2em] text-slate-400">
              NIP Kepala Sekolah
            </label>
            <input
              value={headmasterNip}
              onChange={(event) => setHeadmasterNip(event.target.value)}
              className="w-full rounded-2xl border border-white/10 bg-[#0c1220] px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              placeholder="1980xxxxxxxxxxxx"
            />
          </div>
        </div>

        {status ? (
          <div className="mt-4 rounded-2xl border border-white/10 bg-[#0c1220] px-4 py-3 text-sm text-slate-300">
            {status}
          </div>
        ) : null}

        <button
          type="submit"
          disabled={busy}
          className="mt-6 w-full rounded-2xl bg-amber-400 px-4 py-3 text-sm font-semibold text-slate-900 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busy ? "Menyimpan..." : "Simpan Pengaturan"}
        </button>
      </form>
    </div>
  );
}
