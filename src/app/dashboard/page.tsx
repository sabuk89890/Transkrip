"use client";

import { useEffect, useMemo, useState } from "react";
import { getSupabaseClient } from "@/lib/supabaseClient";

type Student = {
  id: string;
  nama: string;
  tahun_ajaran?: string | null;
};

type AppSettings = {
  id: number;
  current_tahun_ajaran?: string | null;
  current_semester?: string | null;
};

export default function DashboardPage() {
  const supabase = getSupabaseClient();
  const [students, setStudents] = useState<Student[]>([]);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editTahunAjaran, setEditTahunAjaran] = useState("");

  const loadStudents = async () => {
    if (!supabase) return;
    const { data, error } = await supabase
      .from("students")
      .select("id, nama, tahun_ajaran")
      .order("nama");

    if (error) {
      setStatus("Gagal memuat data murid.");
      return;
    }

    setStudents((data ?? []) as Student[]);
  };

  const loadSettings = async () => {
    if (!supabase) return;
    const { data, error } = await supabase
      .from("app_settings")
      .select("id, current_tahun_ajaran, current_semester")
      .eq("id", 1)
      .maybeSingle();

    if (error) {
      setStatus("Gagal memuat pengaturan.");
      return;
    }

    setSettings((data ?? null) as AppSettings | null);
  };

  useEffect(() => {
    if (supabase) {
      loadStudents();
      loadSettings();
    }
  }, [supabase]);

  const parseStartYear = (value?: string | null) => {
    if (!value) return null;
    const match = value.match(/(\d{4})\s*\/\s*\d{4}/);
    if (!match) return null;
    const year = Number(match[1]);
    return Number.isFinite(year) ? year : null;
  };

  const getCurrentClass = (studentYear?: string | null) => {
    const currentStart = parseStartYear(settings?.current_tahun_ajaran);
    const studentStart = parseStartYear(studentYear);
    if (!currentStart || !studentStart) return null;
    const diff = currentStart - studentStart;
    if (diff <= 0) return 7;
    if (diff === 1) return 8;
    return 9;
  };

  const totalStudents = students.length;
  const classCounts = useMemo(() => {
    const counts = {
      total: students.length,
      kelas7: 0,
      kelas8: 0,
      kelas9: 0,
    };

    students.forEach((student) => {
      const kelas = getCurrentClass(student.tahun_ajaran);
      if (kelas === 7) counts.kelas7 += 1;
      if (kelas === 8) counts.kelas8 += 1;
      if (kelas === 9) counts.kelas9 += 1;
    });

    return counts;
  }, [students, settings]);

  const startEdit = (student: Student) => {
    setEditingId(student.id);
    setEditName(student.nama);
    setEditTahunAjaran(student.tahun_ajaran ?? "");
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditName("");
    setEditTahunAjaran("");
  };

  const handleUpdate = async (id: string) => {
    if (!supabase) return;
    if (!editName.trim()) {
      setStatus("Nama murid wajib diisi.");
      return;
    }

    setBusy(true);
    setStatus(null);

    const { error } = await supabase
      .from("students")
      .update({
        nama: editName.trim(),
        tahun_ajaran: editTahunAjaran.trim() || null,
      })
      .eq("id", id);

    if (error) {
      setStatus("Gagal memperbarui data murid.");
      setBusy(false);
      return;
    }

    await loadStudents();
    cancelEdit();
    setBusy(false);
  };

  const handleDelete = async (id: string) => {
    if (!supabase) return;
    const confirmed = window.confirm("Hapus data murid ini?");
    if (!confirmed) return;

    setBusy(true);
    setStatus(null);

    const { error } = await supabase.from("students").delete().eq("id", id);

    if (error) {
      setStatus("Gagal menghapus data murid.");
      setBusy(false);
      return;
    }

    await loadStudents();
    setBusy(false);
  };

  return (
    <div className="space-y-8">
      <header>
        <p className="text-xs uppercase tracking-[0.3em] text-slate-500">
          Dashboard
        </p>
        <h1 className="mt-2 text-3xl font-semibold text-white">
          Ringkasan Data
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Statistik singkat dan daftar murid aktif.
        </p>
      </header>

      <section className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-[26px] border border-white/10 bg-[#121a2a] p-6">
          <p className="text-xs uppercase tracking-[0.2em] text-slate-500">
            Jumlah Murid (Total)
          </p>
          <p className="mt-3 text-3xl font-semibold text-white">
            {classCounts.total}
          </p>
        </div>
        <div className="rounded-[26px] border border-white/10 bg-[#121a2a] p-6">
          <p className="text-xs uppercase tracking-[0.2em] text-slate-500">
            Jumlah Kelas 7
          </p>
          <p className="mt-3 text-3xl font-semibold text-white">
            {classCounts.kelas7}
          </p>
        </div>
        <div className="rounded-[26px] border border-white/10 bg-[#121a2a] p-6">
          <p className="text-xs uppercase tracking-[0.2em] text-slate-500">
            Jumlah Kelas 8
          </p>
          <p className="mt-3 text-3xl font-semibold text-white">
            {classCounts.kelas8}
          </p>
        </div>
        <div className="rounded-[26px] border border-white/10 bg-[#121a2a] p-6">
          <p className="text-xs uppercase tracking-[0.2em] text-slate-500">
            Jumlah Kelas 9
          </p>
          <p className="mt-3 text-3xl font-semibold text-white">
            {classCounts.kelas9}
          </p>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-[26px] border border-white/10 bg-[#121a2a] p-6">
          <p className="text-xs uppercase tracking-[0.2em] text-slate-500">
            Tahun Ajaran Saat Ini
          </p>
          <p className="mt-3 text-2xl font-semibold text-white">
            {settings?.current_tahun_ajaran ?? "-"}
          </p>
        </div>
        <div className="rounded-[26px] border border-white/10 bg-[#121a2a] p-6">
          <p className="text-xs uppercase tracking-[0.2em] text-slate-500">
            Semester Saat Ini
          </p>
          <p className="mt-3 text-2xl font-semibold text-white">
            {settings?.current_semester ?? "-"}
          </p>
        </div>
      </section>

      <section className="rounded-[28px] border border-white/10 bg-[#121a2a] p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-white">Data Murid</h2>
            <p className="mt-1 text-sm text-slate-400">
              Tampilkan nama, tahun ajaran kelas 7, dan aksi.
            </p>
          </div>
        </div>

        {status ? (
          <div className="mt-4 rounded-2xl border border-white/10 bg-[#0c1220] px-4 py-3 text-sm text-slate-300">
            {status}
          </div>
        ) : null}

        <div className="mt-6 space-y-3">
          {students.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/10 px-4 py-6 text-center text-sm text-slate-400">
              Belum ada data murid.
            </div>
          ) : (
            students.map((student) => (
              <div
                key={student.id}
                className="rounded-2xl border border-white/10 bg-[#0b1120] px-4 py-4"
              >
                {editingId === student.id ? (
                  <div className="grid gap-4 md:grid-cols-[1.4fr_1fr_auto]">
                    <div className="space-y-2">
                      <label className="text-xs uppercase tracking-[0.2em] text-slate-400">
                        Nama
                      </label>
                      <input
                        value={editName}
                        onChange={(event) => setEditName(event.target.value)}
                        className="w-full rounded-2xl border border-white/10 bg-[#0c1220] px-4 py-3 text-sm text-slate-100 focus:border-amber-400 focus:outline-none"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs uppercase tracking-[0.2em] text-slate-400">
                        Tahun Ajaran Kelas 7
                      </label>
                      <input
                        value={editTahunAjaran}
                        onChange={(event) =>
                          setEditTahunAjaran(event.target.value)
                        }
                        className="w-full rounded-2xl border border-white/10 bg-[#0c1220] px-4 py-3 text-sm text-slate-100 focus:border-amber-400 focus:outline-none"
                        placeholder="2024/2025"
                      />
                    </div>
                    <div className="flex items-end gap-2">
                      <button
                        onClick={() => handleUpdate(student.id)}
                        disabled={busy}
                        className="rounded-full bg-amber-400 px-4 py-2 text-xs font-semibold text-slate-900 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        Simpan
                      </button>
                      <button
                        onClick={cancelEdit}
                        disabled={busy}
                        className="rounded-full border border-white/20 px-4 py-2 text-xs font-semibold text-slate-300 transition hover:border-white/40"
                      >
                        Batal
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-slate-100">
                        {student.nama}
                      </p>
                      <p className="text-xs text-slate-400">
                        Tahun ajaran kelas 7: {student.tahun_ajaran ?? "-"}
                      </p>
                      {settings?.current_tahun_ajaran ? (
                        <p className="text-xs text-slate-500">
                          Kelas saat ini: {getCurrentClass(student.tahun_ajaran) ?? "-"}
                          {settings.current_semester
                            ? ` (${settings.current_semester})`
                            : ""}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => startEdit(student)}
                        disabled={busy}
                        className="rounded-full border border-white/15 px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-slate-200 transition hover:border-amber-400 hover:text-amber-200"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDelete(student.id)}
                        disabled={busy}
                        className="rounded-full border border-rose-500/40 px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-rose-200 transition hover:bg-rose-500/20"
                      >
                        Hapus
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
