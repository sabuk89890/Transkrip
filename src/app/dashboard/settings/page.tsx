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

type Subject = {
  id: string;
  name: string;
  order_index: number;
  active: boolean;
  grades: number[];
};

const semesterOptions = ["Ganjil", "Genap"] as const;
const gradeOptions = [7, 8, 9] as const;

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
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [subjectName, setSubjectName] = useState("");
  const [subjectOrder, setSubjectOrder] = useState("0");
  const [subjectGrades, setSubjectGrades] = useState<number[]>([7, 8, 9]);
  const [subjectActive, setSubjectActive] = useState(true);
  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);
  const [subjectStatus, setSubjectStatus] = useState<string | null>(null);
  const [subjectBusy, setSubjectBusy] = useState(false);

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

  const loadSubjects = async () => {
    if (!supabase) return;
    const { data, error } = await supabase
      .from("subjects")
      .select("id, name, order_index, active, grades")
      .order("order_index", { ascending: true })
      .order("name", { ascending: true });

    if (error) {
      setSubjectStatus(`Gagal memuat mata pelajaran. ${error.message}`);
      return;
    }

    setSubjects((data ?? []) as Subject[]);
  };

  useEffect(() => {
    if (supabase) {
      loadSettings();
      loadSubjects();
    }
  }, [supabase]);

  const resetSubjectForm = () => {
    setEditingSubjectId(null);
    setSubjectName("");
    setSubjectOrder("0");
    setSubjectGrades([7, 8, 9]);
    setSubjectActive(true);
  };

  const startEditSubject = (subject: Subject) => {
    setEditingSubjectId(subject.id);
    setSubjectName(subject.name);
    setSubjectOrder(String(subject.order_index ?? 0));
    setSubjectGrades(subject.grades?.length ? subject.grades : [7, 8, 9]);
    setSubjectActive(subject.active ?? true);
  };

  const toggleGrade = (grade: number) => {
    setSubjectGrades((prev) =>
      prev.includes(grade)
        ? prev.filter((value) => value !== grade)
        : [...prev, grade]
    );
  };

  const handleSaveSubject = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!supabase) return;
    if (!subjectName.trim()) {
      setSubjectStatus("Nama mata pelajaran wajib diisi.");
      return;
    }
    if (!subjectGrades.length) {
      setSubjectStatus("Pilih minimal satu kelas.");
      return;
    }

    setSubjectBusy(true);
    setSubjectStatus("Menyimpan mata pelajaran...");

    const payload = {
      id: editingSubjectId ?? undefined,
      name: subjectName.trim(),
      order_index: Number(subjectOrder) || 0,
      active: subjectActive,
      grades: subjectGrades,
    };

    const { error } = await supabase.from("subjects").upsert(payload, {
      onConflict: "id",
    });

    if (error) {
      setSubjectStatus(`Gagal menyimpan mata pelajaran. ${error.message}`);
      setSubjectBusy(false);
      return;
    }

    setSubjectStatus("Mata pelajaran tersimpan.");
    await loadSubjects();
    resetSubjectForm();
    setSubjectBusy(false);
  };

  const handleDeleteSubject = async (subject: Subject) => {
    if (!supabase) return;
    const confirmed = window.confirm(
      `Hapus mata pelajaran ${subject.name}? Semua nilai mapel ini ikut terhapus.`
    );
    if (!confirmed) return;

    setSubjectBusy(true);
    setSubjectStatus(null);

    const { error: deleteScoresError } = await supabase
      .from("score_entries")
      .delete()
      .eq("subject_id", subject.id);

    if (deleteScoresError) {
      setSubjectStatus(
        `Gagal menghapus nilai mapel. ${deleteScoresError.message}`
      );
      setSubjectBusy(false);
      return;
    }

    const { error } = await supabase
      .from("subjects")
      .delete()
      .eq("id", subject.id);

    if (error) {
      setSubjectStatus(`Gagal menghapus mata pelajaran. ${error.message}`);
      setSubjectBusy(false);
      return;
    }

    await loadSubjects();
    setSubjectBusy(false);
  };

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

      <section className="rounded-[28px] border border-white/10 bg-[#121a2a] p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-white">
              Mata Pelajaran
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Kelola nama, urutan, dan kelas yang memakai mapel.
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveSubject} className="mt-6 space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <label className="text-xs uppercase tracking-[0.2em] text-slate-400">
                Nama Mata Pelajaran
              </label>
              <input
                value={subjectName}
                onChange={(event) => setSubjectName(event.target.value)}
                className="w-full rounded-2xl border border-white/10 bg-[#0c1220] px-4 py-3 text-sm text-slate-100 focus:border-amber-400 focus:outline-none"
                placeholder="Bahasa Inggris"
                required
              />
            </div>
            <div className="space-y-2">
              <label className="text-xs uppercase tracking-[0.2em] text-slate-400">
                Urutan
              </label>
              <input
                type="number"
                value={subjectOrder}
                onChange={(event) => setSubjectOrder(event.target.value)}
                className="w-full rounded-2xl border border-white/10 bg-[#0c1220] px-4 py-3 text-sm text-slate-100 focus:border-amber-400 focus:outline-none"
                min={0}
              />
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <label className="text-xs uppercase tracking-[0.2em] text-slate-400">
                Kelas
              </label>
              <div className="flex flex-wrap gap-3">
                {gradeOptions.map((grade) => (
                  <label
                    key={grade}
                    className="flex items-center gap-2 rounded-full border border-white/10 bg-[#0c1220] px-4 py-2 text-xs text-slate-200"
                  >
                    <input
                      type="checkbox"
                      checked={subjectGrades.includes(grade)}
                      onChange={() => toggleGrade(grade)}
                      className="h-4 w-4 rounded border-white/30 bg-transparent text-amber-400"
                    />
                    Kelas {grade}
                  </label>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-xs uppercase tracking-[0.2em] text-slate-400">
                Status
              </label>
              <label className="flex items-center gap-2 rounded-full border border-white/10 bg-[#0c1220] px-4 py-2 text-xs text-slate-200">
                <input
                  type="checkbox"
                  checked={subjectActive}
                  onChange={(event) => setSubjectActive(event.target.checked)}
                  className="h-4 w-4 rounded border-white/30 bg-transparent text-amber-400"
                />
                Aktif
              </label>
            </div>
          </div>

          {subjectStatus ? (
            <div className="rounded-2xl border border-white/10 bg-[#0c1220] px-4 py-3 text-sm text-slate-300">
              {subjectStatus}
            </div>
          ) : null}

          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={subjectBusy}
              className="rounded-full bg-amber-400 px-5 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-slate-900 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {subjectBusy ? "Menyimpan..." : "Simpan Mapel"}
            </button>
            {editingSubjectId ? (
              <button
                type="button"
                onClick={resetSubjectForm}
                className="rounded-full border border-white/20 px-5 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-slate-300 transition hover:border-white/40"
              >
                Batal
              </button>
            ) : null}
          </div>
        </form>

        <div className="mt-6 space-y-3">
          {subjects.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/10 px-4 py-6 text-center text-sm text-slate-400">
              Belum ada mata pelajaran.
            </div>
          ) : (
            subjects.map((subject) => (
              <div
                key={subject.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#0b1120] px-4 py-3"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-100">
                    {subject.name}
                  </p>
                  <p className="text-xs text-slate-400">
                    Kelas: {(subject.grades ?? []).sort().join(", ") || "-"}
                    {subject.active ? "" : " · Nonaktif"}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => startEditSubject(subject)}
                    className="rounded-full border border-white/15 px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-slate-200 transition hover:border-amber-400 hover:text-amber-200"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteSubject(subject)}
                    disabled={subjectBusy}
                    className="rounded-full border border-rose-500/40 px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-rose-200 transition hover:bg-rose-500/20 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
