"use client";
"use client";

import { useEffect, useState } from "react";
import * as XLSX from "xlsx";
import { getSupabaseClient } from "@/lib/supabaseClient";
import { normalizeHeader, STUDENT_FIELDS } from "@/lib/subjects";

type Student = {
  id: string;
  nama: string;
  nisn: string;
  tempat_lahir?: string | null;
  tanggal_lahir?: string | null;
  no_ijazah?: string | null;
  tanggal_kelulusan?: string | null;
  tahun_ajaran?: string | null;
};

type StudentImportRow = Omit<Student, "id">;

export default function StudentsPage() {
  const supabase = getSupabaseClient();
  const [students, setStudents] = useState<Student[]>([]);
  const [tahunAjaran, setTahunAjaran] = useState("");
  const [formState, setFormState] = useState<StudentImportRow>({
    nama: "",
    nisn: "",
    tempat_lahir: "",
    tanggal_lahir: "",
    no_ijazah: "",
    tanggal_kelulusan: "",
    tahun_ajaran: "",
  });
  const [importFile, setImportFile] = useState<File | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [downloadYearFilter, setDownloadYearFilter] = useState("");
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [editForm, setEditForm] = useState<StudentImportRow>({
    nama: "",
    nisn: "",
    tempat_lahir: "",
    tanggal_lahir: "",
    no_ijazah: "",
    tanggal_kelulusan: "",
    tahun_ajaran: "",
  });
  const [savingEdit, setSavingEdit] = useState(false);

  const loadStudents = async () => {
    if (!supabase) return;
    const { data, error } = await supabase
      .from("students")
      .select(
        "id, nama, nisn, tempat_lahir, tanggal_lahir, no_ijazah, tanggal_kelulusan, tahun_ajaran"
      )
      .order("nama");

    if (error) {
      setStatus(`Gagal memuat data siswa. ${error.message}`);
      return;
    }

    setStudents((data ?? []) as Student[]);
  };

  useEffect(() => {
    if (supabase) {
      loadStudents();
    }
  }, [supabase]);

  const parseStudentImport = async (file: File): Promise<StudentImportRow[]> => {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: "array" });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(sheet, {
      header: 1,
      raw: false,
      blankrows: false,
    }) as Array<Array<string | number | null>>;

    const headerRowIndex = rows.findIndex((row) =>
      row.some((cell) => {
        const normalized = normalizeHeader(cell);
        return normalized === "namasiswa" || normalized === "nama";
      })
    );

    if (headerRowIndex === -1) {
      throw new Error("Header kolom tidak ditemukan di file.");
    }

    const headerRow = rows[headerRowIndex].map(normalizeHeader);
    const headerMap = new Map<string, number>();

    headerRow.forEach((header, index) => {
      if (header) headerMap.set(header, index);
    });

    const resolveIndex = (aliases: string[]) => {
      for (const alias of aliases) {
        const index = headerMap.get(alias);
        if (index !== undefined) return index;
      }
      return -1;
    };

    const studentIndexes = {
      nama: resolveIndex(STUDENT_FIELDS.nama),
      nisn: resolveIndex(STUDENT_FIELDS.nisn),
      tempat_lahir: resolveIndex(STUDENT_FIELDS.tempatLahir),
      tanggal_lahir: resolveIndex(STUDENT_FIELDS.tanggalLahir),
      no_ijazah: resolveIndex(STUDENT_FIELDS.noIjazah),
      tanggal_kelulusan: resolveIndex(STUDENT_FIELDS.tanggalKelulusan),
    };

    if (studentIndexes.nama === -1 || studentIndexes.nisn === -1) {
      throw new Error("Kolom Nama Siswa atau NISN tidak ditemukan.");
    }

    const result: StudentImportRow[] = [];

    rows.slice(headerRowIndex + 1).forEach((row) => {
      const nama = String(row[studentIndexes.nama] ?? "").trim();
      const nisn = String(row[studentIndexes.nisn] ?? "").trim();
      if (!nama || !nisn) return;

      result.push({
        nama,
        nisn,
        tempat_lahir: String(row[studentIndexes.tempat_lahir] ?? "").trim(),
        tanggal_lahir: String(row[studentIndexes.tanggal_lahir] ?? "").trim(),
        no_ijazah: String(row[studentIndexes.no_ijazah] ?? "").trim(),
        tanggal_kelulusan: String(
          row[studentIndexes.tanggal_kelulusan] ?? ""
        ).trim(),
        tahun_ajaran: "",
      });
    });

    return result;
  };

  const handleManualSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!supabase) return;

    if (!formState.tahun_ajaran?.trim()) {
      setStatus("Tahun ajaran kelas 7 wajib diisi.");
      return;
    }

    setBusy(true);
    setStatus("Menyimpan data siswa...");

    const { error } = await supabase
      .from("students")
      .upsert(
        {
          nama: formState.nama.trim(),
          nisn: formState.nisn.trim(),
          tempat_lahir: formState.tempat_lahir?.trim() || null,
          tanggal_lahir: formState.tanggal_lahir?.trim() || null,
          no_ijazah: formState.no_ijazah?.trim() || null,
          tanggal_kelulusan: formState.tanggal_kelulusan?.trim() || null,
          tahun_ajaran: formState.tahun_ajaran?.trim() || null,
        },
        { onConflict: "nisn" }
      );

    if (error) {
      setStatus(`Gagal menyimpan data siswa. ${error.message}`);
      setBusy(false);
      return;
    }

    setStatus("Data siswa tersimpan.");
    setFormState({
      nama: "",
      nisn: "",
      tempat_lahir: "",
      tanggal_lahir: "",
      no_ijazah: "",
      tanggal_kelulusan: "",
      tahun_ajaran: "",
    });
    await loadStudents();
    setBusy(false);
  };

  const handleImport = async () => {
    if (!supabase) return;
    if (!importFile) {
      setStatus("Silakan pilih file XLS untuk diimpor.");
      return;
    }
    if (!tahunAjaran.trim()) {
      setStatus("Tahun ajaran kelas 7 wajib diisi.");
      return;
    }

    setBusy(true);
    setStatus("Memproses file...");

    try {
      const rows = await parseStudentImport(importFile);
      if (!rows.length) {
        setStatus("Tidak ada data siswa yang bisa diimpor.");
        return;
      }

      const uniqueByNisn = new Map<string, StudentImportRow>();
      rows.forEach((row) => {
        const key = row.nisn.trim();
        if (key) {
          uniqueByNisn.set(key, row);
        }
      });
      const uniqueRows = Array.from(uniqueByNisn.values());

      const { error } = await supabase.from("students").upsert(
        uniqueRows.map((row) => ({
          nama: row.nama,
          nisn: row.nisn,
          tempat_lahir: row.tempat_lahir,
          tanggal_lahir: row.tanggal_lahir,
          no_ijazah: row.no_ijazah,
          tanggal_kelulusan: row.tanggal_kelulusan,
          tahun_ajaran: tahunAjaran.trim(),
        })),
        { onConflict: "nisn" }
      );

      if (error) {
        setStatus(`Gagal menyimpan data siswa ke Supabase. ${error.message}`);
        return;
      }

      setStatus("Import data siswa berhasil.");
      setImportFile(null);
      await loadStudents();
    } catch (err) {
      setStatus("Gagal membaca file XLS. Pastikan formatnya sesuai.");
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadTemplate = () => {
    const headers = [
      "No",
      "Nama Siswa",
      "NISN",
      "Tempat Lahir",
      "Tanggal Lahir",
      "No. Ijazah",
      "Tanggal Kelulusan",
    ];

    const worksheet = XLSX.utils.aoa_to_sheet([headers]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Template");
    XLSX.writeFile(workbook, "template-import-murid.xlsx");
  };

  const handleDownloadStudents = () => {
    const yearFilter = downloadYearFilter.trim();
    const rows = students
      .filter((student) =>
        yearFilter
          ? (student.tahun_ajaran ?? "").includes(yearFilter)
          : true
      )
      .map((student, index) => [
        index + 1,
        student.nama,
        student.nisn,
        student.tempat_lahir ?? "",
        student.tanggal_lahir ?? "",
        student.no_ijazah ?? "",
        student.tanggal_kelulusan ?? "",
        student.tahun_ajaran ?? "",
      ]);

    const headers = [
      "No",
      "Nama Siswa",
      "NISN",
      "Tempat Lahir",
      "Tanggal Lahir",
      "No. Ijazah",
      "Tanggal Kelulusan",
      "Tahun Ajaran Kelas 7",
    ];

    const worksheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Murid");
    const suffix = yearFilter ? `-${yearFilter.replace(/\//g, "-")}` : "";
    XLSX.writeFile(workbook, `data-murid${suffix}.xlsx`);
  };

  const handleOpenEdit = (student: Student) => {
    setEditingStudent(student);
    setEditForm({
      nama: student.nama,
      nisn: student.nisn,
      tempat_lahir: student.tempat_lahir ?? "",
      tanggal_lahir: student.tanggal_lahir ?? "",
      no_ijazah: student.no_ijazah ?? "",
      tanggal_kelulusan: student.tanggal_kelulusan ?? "",
      tahun_ajaran: student.tahun_ajaran ?? "",
    });
  };

  const handleCloseEdit = () => {
    setEditingStudent(null);
  };

  const handleSaveEdit = async () => {
    if (!supabase || !editingStudent) return;
    if (!editForm.nama.trim() || !editForm.nisn.trim()) {
      setStatus("Nama siswa dan NISN wajib diisi.");
      return;
    }

    setSavingEdit(true);
    setStatus(null);

    const { error } = await supabase
      .from("students")
      .update({
        nama: editForm.nama.trim(),
        nisn: editForm.nisn.trim(),
        tempat_lahir: editForm.tempat_lahir?.trim() || null,
        tanggal_lahir: editForm.tanggal_lahir?.trim() || null,
        no_ijazah: editForm.no_ijazah?.trim() || null,
        tanggal_kelulusan: editForm.tanggal_kelulusan?.trim() || null,
        tahun_ajaran: editForm.tahun_ajaran?.trim() || null,
      })
      .eq("id", editingStudent.id);

    if (error) {
      setStatus(`Gagal memperbarui data siswa. ${error.message}`);
      setSavingEdit(false);
      return;
    }

    await loadStudents();
    setSavingEdit(false);
    handleCloseEdit();
  };

  const handleDeleteStudent = async (student: Student) => {
    if (!supabase) return;
    const confirmed = window.confirm(
      `Hapus data siswa ${student.nama}? Semua nilai juga terhapus.`
    );
    if (!confirmed) return;

    setBusy(true);
    setStatus(null);

    const { error } = await supabase
      .from("students")
      .delete()
      .eq("id", student.id);

    if (error) {
      setStatus(`Gagal menghapus data siswa. ${error.message}`);
      setBusy(false);
      return;
    }

    await loadStudents();
    setBusy(false);
  };

  const handleBulkDeleteByYear = async () => {
    if (!supabase) return;
    const yearFilter = downloadYearFilter.trim();
    if (!yearFilter) {
      setStatus("Isi filter tahun ajaran terlebih dahulu.");
      return;
    }

    const affectedCount = students.filter(
      (student) => (student.tahun_ajaran ?? "") === yearFilter
    ).length;

    if (affectedCount === 0) {
      setStatus("Tidak ada data murid untuk tahun ajaran tersebut.");
      return;
    }

    const confirmed = window.confirm(
      `Hapus ${affectedCount} data murid untuk tahun ajaran ${yearFilter}? Semua nilai juga terhapus.`
    );
    if (!confirmed) return;

    setBusy(true);
    setStatus(null);

    const { error } = await supabase
      .from("students")
      .delete()
      .eq("tahun_ajaran", yearFilter);

    if (error) {
      setStatus(`Gagal menghapus data murid. ${error.message}`);
      setBusy(false);
      return;
    }

    await loadStudents();
    setBusy(false);
  };

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-slate-500">
            Data Murid
          </p>
          <h1 className="mt-2 text-3xl font-semibold text-white">
            Kelola Data Murid
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Input data murid secara manual atau import dari file XLS per tahun
            ajaran.
          </p>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-[28px] border border-white/10 bg-[#121a2a] p-6">
          <h2 className="text-lg font-semibold text-white">Input Manual</h2>
          <p className="mt-2 text-sm text-slate-400">
            Wajib mengisi tahun ajaran kelas 7 sebelum menyimpan.
          </p>

          <form onSubmit={handleManualSubmit} className="mt-6 space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <label className="text-xs uppercase tracking-[0.2em] text-slate-400">
                  Tahun Ajaran Kelas 7
                </label>
                <input
                  value={formState.tahun_ajaran ?? ""}
                  onChange={(event) =>
                    setFormState((prev) => ({
                      ...prev,
                      tahun_ajaran: event.target.value,
                    }))
                  }
                  className="w-full rounded-2xl border border-white/10 bg-[#0c1220] px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                  placeholder="2024/2025"
                  required
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs uppercase tracking-[0.2em] text-slate-400">
                  NISN
                </label>
                <input
                  value={formState.nisn}
                  onChange={(event) =>
                    setFormState((prev) => ({
                      ...prev,
                      nisn: event.target.value,
                    }))
                  }
                  className="w-full rounded-2xl border border-white/10 bg-[#0c1220] px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                  placeholder="1234567890"
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs uppercase tracking-[0.2em] text-slate-400">
                Nama Siswa
              </label>
              <input
                value={formState.nama}
                onChange={(event) =>
                  setFormState((prev) => ({
                    ...prev,
                    nama: event.target.value,
                  }))
                }
                className="w-full rounded-2xl border border-white/10 bg-[#0c1220] px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                placeholder="Nama lengkap"
                required
              />
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <label className="text-xs uppercase tracking-[0.2em] text-slate-400">
                  Tempat Lahir
                </label>
                <input
                  value={formState.tempat_lahir ?? ""}
                  onChange={(event) =>
                    setFormState((prev) => ({
                      ...prev,
                      tempat_lahir: event.target.value,
                    }))
                  }
                  className="w-full rounded-2xl border border-white/10 bg-[#0c1220] px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                  placeholder="Bener Meriah"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs uppercase tracking-[0.2em] text-slate-400">
                  Tanggal Lahir
                </label>
                <input
                  value={formState.tanggal_lahir ?? ""}
                  onChange={(event) =>
                    setFormState((prev) => ({
                      ...prev,
                      tanggal_lahir: event.target.value,
                    }))
                  }
                  className="w-full rounded-2xl border border-white/10 bg-[#0c1220] px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                  placeholder="17/02/2012"
                />
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <label className="text-xs uppercase tracking-[0.2em] text-slate-400">
                  No. Ijazah
                </label>
                <input
                  value={formState.no_ijazah ?? ""}
                  onChange={(event) =>
                    setFormState((prev) => ({
                      ...prev,
                      no_ijazah: event.target.value,
                    }))
                  }
                  className="w-full rounded-2xl border border-white/10 bg-[#0c1220] px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                  placeholder="Nomor ijazah"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs uppercase tracking-[0.2em] text-slate-400">
                  Tanggal Kelulusan
                </label>
                <input
                  value={formState.tanggal_kelulusan ?? ""}
                  onChange={(event) =>
                    setFormState((prev) => ({
                      ...prev,
                      tanggal_kelulusan: event.target.value,
                    }))
                  }
                  className="w-full rounded-2xl border border-white/10 bg-[#0c1220] px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                  placeholder="20/06/2025"
                />
              </div>
            </div>

            {status ? (
              <div className="rounded-2xl border border-white/10 bg-[#0c1220] px-4 py-3 text-sm text-slate-300">
                {status}
              </div>
            ) : null}

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-2xl bg-amber-400 px-4 py-3 text-sm font-semibold text-slate-900 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy ? "Menyimpan..." : "Simpan Data Murid"}
            </button>
          </form>
        </section>

        <section className="space-y-6 rounded-[28px] border border-white/10 bg-[#121a2a] p-6">
          <div>
            <h2 className="text-lg font-semibold text-white">Import XLS</h2>
            <p className="mt-2 text-sm text-slate-400">
              Gunakan format kolom: No, Nama Siswa, NISN, Tempat Lahir, Tanggal
              Lahir, No. Ijazah, Tanggal Kelulusan.
            </p>
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="mt-4 inline-flex items-center rounded-full border border-white/15 px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-slate-200 transition hover:border-amber-400 hover:text-amber-200"
            >
              Download Template XLS
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <label className="text-xs uppercase tracking-[0.2em] text-slate-400">
                Tahun Ajaran Kelas 7
              </label>
              <input
                value={tahunAjaran}
                onChange={(event) => setTahunAjaran(event.target.value)}
                className="w-full rounded-2xl border border-white/10 bg-[#0c1220] px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                placeholder="2024/2025"
              />
            </div>
            <div className="space-y-2">
              <label className="text-xs uppercase tracking-[0.2em] text-slate-400">
                File XLS
              </label>
              <input
                type="file"
                accept=".xls,.xlsx"
                onChange={(event) =>
                  setImportFile(event.target.files?.[0] ?? null)
                }
                className="w-full rounded-2xl border border-dashed border-white/20 bg-[#0c1220] px-4 py-3 text-sm text-slate-300 file:mr-4 file:rounded-full file:border-0 file:bg-amber-400 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-slate-900"
              />
            </div>
          </div>

          <button
            onClick={handleImport}
            disabled={busy}
            className="w-full rounded-2xl bg-amber-400 px-4 py-3 text-sm font-semibold text-slate-900 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? "Memproses..." : "Import Data Murid"}
          </button>

          {status ? (
            <div className="rounded-2xl border border-white/10 bg-[#0c1220] px-4 py-3 text-sm text-slate-300">
              {status}
            </div>
          ) : null}
        </section>
      </div>

      <section className="rounded-[28px] border border-white/10 bg-[#121a2a] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-semibold text-white">Daftar Murid</h3>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleDownloadStudents}
              className="rounded-full border border-white/15 px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-slate-200 transition hover:border-amber-400 hover:text-amber-200"
            >
              Download Murid
            </button>
            <button
              type="button"
              onClick={handleBulkDeleteByYear}
              disabled={busy}
              className="rounded-full border border-rose-500/40 px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-rose-200 transition hover:bg-rose-500/20 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Hapus Massal
            </button>
          </div>
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-[0.2em] text-slate-400">
              Filter Tahun Ajaran Kelas 7
            </label>
            <input
              value={downloadYearFilter}
              onChange={(event) => setDownloadYearFilter(event.target.value)}
              className="w-full rounded-2xl border border-white/10 bg-[#0b1120] px-4 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              placeholder="2023/2024"
            />
          </div>
        </div>
        <div className="mt-4 space-y-3">
          {students.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/10 px-4 py-6 text-center text-sm text-slate-400">
              Belum ada data murid.
            </div>
          ) : (
            students.map((student) => (
              <div
                key={student.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#0b1120] px-4 py-3"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-100">
                    {student.nama}
                  </p>
                  <p className="text-xs text-slate-400">NISN: {student.nisn}</p>
                  {student.tahun_ajaran ? (
                    <p className="text-xs text-slate-500">
                      Tahun ajaran kelas 7: {student.tahun_ajaran}
                    </p>
                  ) : null}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(student)}
                    disabled={busy}
                    className="rounded-full border border-white/15 px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-slate-200 transition hover:border-amber-400 hover:text-amber-200"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteStudent(student)}
                    disabled={busy}
                    className="rounded-full border border-rose-500/40 px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-rose-200 transition hover:bg-rose-500/20"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {editingStudent ? (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 px-6 py-10">
          <div className="w-full max-w-3xl rounded-[28px] border border-white/10 bg-[#121a2a] p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.3em] text-slate-500">
                  Edit Data Murid
                </p>
                <h3 className="mt-2 text-2xl font-semibold text-white">
                  {editingStudent.nama}
                </h3>
              </div>
              <button
                onClick={handleCloseEdit}
                className="rounded-full border border-white/20 px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-slate-300 transition hover:border-white/40"
              >
                Tutup
              </button>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <label className="text-xs uppercase tracking-[0.2em] text-slate-400">
                  Tahun Ajaran Kelas 7
                </label>
                <input
                  value={editForm.tahun_ajaran ?? ""}
                  onChange={(event) =>
                    setEditForm((prev) => ({
                      ...prev,
                      tahun_ajaran: event.target.value,
                    }))
                  }
                  className="w-full rounded-2xl border border-white/10 bg-[#0c1220] px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                  placeholder="2024/2025"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs uppercase tracking-[0.2em] text-slate-400">
                  NISN
                </label>
                <input
                  value={editForm.nisn}
                  onChange={(event) =>
                    setEditForm((prev) => ({
                      ...prev,
                      nisn: event.target.value,
                    }))
                  }
                  className="w-full rounded-2xl border border-white/10 bg-[#0c1220] px-4 py-3 text-sm text-slate-100 focus:border-amber-400 focus:outline-none"
                  placeholder="1234567890"
                />
              </div>
            </div>

            <div className="mt-4 space-y-2">
              <label className="text-xs uppercase tracking-[0.2em] text-slate-400">
                Nama Siswa
              </label>
              <input
                value={editForm.nama}
                onChange={(event) =>
                  setEditForm((prev) => ({
                    ...prev,
                    nama: event.target.value,
                  }))
                }
                className="w-full rounded-2xl border border-white/10 bg-[#0c1220] px-4 py-3 text-sm text-slate-100 focus:border-amber-400 focus:outline-none"
                placeholder="Nama lengkap"
              />
            </div>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <label className="text-xs uppercase tracking-[0.2em] text-slate-400">
                  Tempat Lahir
                </label>
                <input
                  value={editForm.tempat_lahir ?? ""}
                  onChange={(event) =>
                    setEditForm((prev) => ({
                      ...prev,
                      tempat_lahir: event.target.value,
                    }))
                  }
                  className="w-full rounded-2xl border border-white/10 bg-[#0c1220] px-4 py-3 text-sm text-slate-100 focus:border-amber-400 focus:outline-none"
                  placeholder="Bener Meriah"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs uppercase tracking-[0.2em] text-slate-400">
                  Tanggal Lahir
                </label>
                <input
                  value={editForm.tanggal_lahir ?? ""}
                  onChange={(event) =>
                    setEditForm((prev) => ({
                      ...prev,
                      tanggal_lahir: event.target.value,
                    }))
                  }
                  className="w-full rounded-2xl border border-white/10 bg-[#0c1220] px-4 py-3 text-sm text-slate-100 focus:border-amber-400 focus:outline-none"
                  placeholder="17/02/2012"
                />
              </div>
            </div>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <label className="text-xs uppercase tracking-[0.2em] text-slate-400">
                  No. Ijazah
                </label>
                <input
                  value={editForm.no_ijazah ?? ""}
                  onChange={(event) =>
                    setEditForm((prev) => ({
                      ...prev,
                      no_ijazah: event.target.value,
                    }))
                  }
                  className="w-full rounded-2xl border border-white/10 bg-[#0c1220] px-4 py-3 text-sm text-slate-100 focus:border-amber-400 focus:outline-none"
                  placeholder="Nomor ijazah"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs uppercase tracking-[0.2em] text-slate-400">
                  Tanggal Kelulusan
                </label>
                <input
                  value={editForm.tanggal_kelulusan ?? ""}
                  onChange={(event) =>
                    setEditForm((prev) => ({
                      ...prev,
                      tanggal_kelulusan: event.target.value,
                    }))
                  }
                  className="w-full rounded-2xl border border-white/10 bg-[#0c1220] px-4 py-3 text-sm text-slate-100 focus:border-amber-400 focus:outline-none"
                  placeholder="20/06/2025"
                />
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                onClick={handleSaveEdit}
                disabled={savingEdit}
                className="rounded-full bg-amber-400 px-5 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-slate-900 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {savingEdit ? "Menyimpan..." : "Simpan Perubahan"}
              </button>
              <button
                onClick={handleCloseEdit}
                className="rounded-full border border-white/20 px-5 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-slate-300 transition hover:border-white/40"
              >
                Batal
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
