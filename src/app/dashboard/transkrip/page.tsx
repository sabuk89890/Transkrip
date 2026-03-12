"use client";

import { useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import QRCode from "qrcode";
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

type ImportRow = {
  nama: string;
  nisn: string;
  scores: Record<string, number | null | undefined>;
};

type ImportError = {
  name: string;
  reason: string;
};

type Subject = {
  id: string;
  name: string;
  order_index: number;
  active: boolean;
  grades: number[];
};

type ScoreEntry = {
  student_id: string;
  subject_id: string;
  tahun_ajaran: string;
  semester: number;
  score: number | null;
};

type TranskripDoc = {
  student_id: string;
  year: string;
  surat_no: number;
  no_ijazah?: string | null;
  tanggal_kelulusan?: string | null;
  generated_at?: string | null;
};

type AppSettings = {
  id: number;
  current_tahun_ajaran?: string | null;
  current_semester?: string | null;
  headmaster_name?: string | null;
  headmaster_nip?: string | null;
};

const LOGO_LEFT =
  "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQdKc5ykXL2jHgrOcF0THeXnavy84OezuMSxw&s";
const LOGO_RIGHT = "https://iili.io/q72MXsf.png";
const PACIFICO_FONT_PATH = "/fonts/Pacifico-Regular.ttf";
const PACIFICO_FONT_NAME = "Pacifico";
let pacificoLoaded = false;

const semesterOptions = ["Ganjil", "Genap"] as const;

export default function TranskripPage() {
  const supabase = getSupabaseClient();
  const [tahunAjaran, setTahunAjaran] = useState("");
  const [semester, setSemester] = useState<(typeof semesterOptions)[number]>(
    "Ganjil"
  );
  const [importFile, setImportFile] = useState<File | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [transkripDocs, setTranskripDocs] = useState<Map<string, TranskripDoc>>(
    () => new Map()
  );
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [filterName, setFilterName] = useState("");
  const [filterYear, setFilterYear] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [errors, setErrors] = useState<ImportError[]>([]);
  const [busy, setBusy] = useState(false);
  const [generatingStudent, setGeneratingStudent] = useState<Student | null>(
    null
  );
  const [generateYear, setGenerateYear] = useState("");
  const [generateNoIjazah, setGenerateNoIjazah] = useState("");
  const [generateTanggalKelulusan, setGenerateTanggalKelulusan] =
    useState("");
  const [generating, setGenerating] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [editingSemester, setEditingSemester] = useState(1);
  const [editingScores, setEditingScores] = useState<Record<string, string>>(
    {}
  );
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

  const loadSubjects = async () => {
    if (!supabase) return;
    const { data, error } = await supabase
      .from("subjects")
      .select("id, name, order_index, active, grades")
      .order("order_index", { ascending: true })
      .order("name", { ascending: true });

    if (error) {
      setStatus(`Gagal memuat mata pelajaran. ${error.message}`);
      return;
    }

    setSubjects((data ?? []) as Subject[]);
  };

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
      setStatus(`Gagal memuat pengaturan. ${error.message}`);
      return;
    }

    setSettings((data ?? null) as AppSettings | null);
  };

  const loadTranskripDocs = async () => {
    if (!supabase) return;
    const { data, error } = await supabase
      .from("transkrip_documents")
      .select(
        "student_id, year, surat_no, no_ijazah, tanggal_kelulusan, generated_at"
      );

    if (error) {
      setStatus(`Gagal memuat transkrip. ${error.message}`);
      return;
    }

    const map = new Map<string, TranskripDoc>();
    (data ?? []).forEach((row) => {
      map.set(row.student_id, row as TranskripDoc);
    });
    setTranskripDocs(map);
  };

  useEffect(() => {
    if (supabase) {
      loadStudents();
      loadSubjects();
      loadSettings();
      loadTranskripDocs();
    }
  }, [supabase]);

  const normalizeName = (value: string) =>
    value.toLowerCase().replace(/\s+/g, "").trim();

  const studentByNisn = useMemo(() => {
    const map = new Map<string, Student>();
    students.forEach((student) => {
      if (student.nisn) map.set(student.nisn.trim(), student);
    });
    return map;
  }, [students]);

  const studentByName = useMemo(() => {
    const map = new Map<string, Student>();
    students.forEach((student) => {
      const key = normalizeName(student.nama);
      if (key) map.set(key, student);
    });
    return map;
  }, [students]);

  const parseYearStart = (value: string) => {
    const match = value.match(/(\d{4})\s*\/\s*\d{4}/);
    if (!match) return null;
    const year = Number(match[1]);
    return Number.isFinite(year) ? year : null;
  };

  const yearLabelForSemester = (
    studentYear?: string | null,
    semesterNumber = 1
  ) => {
    const start = studentYear ? parseYearStart(studentYear) : null;
    if (!start) return studentYear ?? "";
    const offset = Math.floor((semesterNumber - 1) / 2);
    const yearStart = start + offset;
    return `${yearStart}/${yearStart + 1}`;
  };

  const resolveSemester = (studentYear?: string | null) => {
    const studentStart = studentYear ? parseYearStart(studentYear) : null;
    const selectedStart = parseYearStart(tahunAjaran);
    if (!studentStart || !selectedStart) return null;
    const diff = selectedStart - studentStart;
    if (diff < 0 || diff > 2) return null;
    return diff * 2 + (semester === "Ganjil" ? 1 : 2);
  };

  const normalizeSubjectName = (value: string) =>
    normalizeHeader(value).replace(/[^a-z0-9]/g, "");

  const semesterToGrade = (semesterNumber: number) => {
    if (semesterNumber <= 2) return 7;
    if (semesterNumber <= 4) return 8;
    return 9;
  };

  const subjectsForSemester = (semesterNumber: number) => {
    const grade = semesterToGrade(semesterNumber);
    return subjects.filter((subject) => {
      if (!subject.active) return false;
      const grades = subject.grades ?? [];
      return grades.length ? grades.includes(grade) : true;
    });
  };

  const loadImageAsDataUrl = async (url: string) => {
    const response = await fetch(url);
    const blob = await response.blob();
    const mimeType = blob.type || "image/png";
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("Gagal membaca gambar"));
      reader.readAsDataURL(blob);
    });
    return { dataUrl, mimeType };
  };

  const loadFontAsBase64 = async (url: string) => {
    const response = await fetch(url);
    const buffer = await response.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    let binary = "";
    bytes.forEach((b) => {
      binary += String.fromCharCode(b);
    });
    return btoa(binary);
  };

  const ensurePacificoFont = async (doc: jsPDF) => {
    if (pacificoLoaded) return;
    const base64 = await loadFontAsBase64(PACIFICO_FONT_PATH);
    doc.addFileToVFS("Pacifico-Regular.ttf", base64);
    doc.addFont("Pacifico-Regular.ttf", PACIFICO_FONT_NAME, "normal");
    pacificoLoaded = true;
  };

  const formatDate = (date: Date) => {
    const day = String(date.getDate()).padStart(2, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const year = date.getFullYear();
    return `${day}/${month}/${year}`;
  };

  const filteredStudents = useMemo(() => {
    const nameQuery = normalizeName(filterName);
    const yearQuery = filterYear.trim();
    return students.filter((student) => {
      const nameMatch = nameQuery
        ? normalizeName(student.nama).includes(nameQuery)
        : true;
      const yearMatch = yearQuery
        ? (student.tahun_ajaran ?? "").includes(yearQuery)
        : true;
      return nameMatch && yearMatch;
    });
  }, [students, filterName, filterYear]);

  const parseImportFile = async (file: File): Promise<ImportRow[]> => {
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
    };

    if (studentIndexes.nama === -1 && studentIndexes.nisn === -1) {
      throw new Error("Kolom Nama Siswa atau NISN tidak ditemukan.");
    }

    const activeSubjects = subjects.filter((subject) => subject.active);
    const subjectIndexes = new Map<string, number>();
    activeSubjects.forEach((subject) => {
      const normalizedName = normalizeSubjectName(subject.name);
      const index = headerMap.get(normalizedName);
      subjectIndexes.set(subject.id, index ?? -1);
    });

    const result: ImportRow[] = [];

    rows.slice(headerRowIndex + 1).forEach((row) => {
      const nama = String(row[studentIndexes.nama] ?? "").trim();
      const nisn = String(row[studentIndexes.nisn] ?? "").trim();
      if (!nama && !nisn) return;

      const scores: Record<string, number | null> = {};
      subjectIndexes.forEach((index, key) => {
        if (index === -1) {
          scores[key] = null;
          return;
        }
        const rawValue = row[index];
        const numeric = Number(String(rawValue ?? "").replace(/,/g, "."));
        scores[key] = Number.isFinite(numeric) ? numeric : null;
      });

      result.push({
        nama,
        nisn,
        scores,
      });
    });

    return result;
  };

  const handleDownloadTemplate = () => {
    const activeSubjects = subjects.filter((subject) => subject.active);
    const headers = [
      "No",
      "Nama Siswa",
      "NISN",
      ...activeSubjects.map((subject) => subject.name),
    ];

    const worksheet = XLSX.utils.aoa_to_sheet([headers]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Template");
    XLSX.writeFile(workbook, "template-import-transkrip.xlsx");
  };

  const handleImport = async () => {
    if (!supabase) return;
    if (!importFile) {
      setStatus("Silakan pilih file XLS untuk diimpor.");
      return;
    }
    if (!tahunAjaran.trim()) {
      setStatus("Tahun ajaran wajib diisi.");
      return;
    }
    if (!subjects.length) {
      setStatus("Mata pelajaran belum diatur di Pengaturan.");
      return;
    }

    setBusy(true);
    setStatus("Memproses file...");
    setErrors([]);

    try {
      const rows = await parseImportFile(importFile);
      if (!rows.length) {
        setStatus("Tidak ada data nilai yang bisa diimpor.");
        return;
      }

      const failures: ImportError[] = [];
      const scoreEntries: ScoreEntry[] = [];

      rows.forEach((row) => {
          const student = row.nisn
            ? studentByNisn.get(row.nisn.trim())
            : studentByName.get(normalizeName(row.nama));

          if (!student) {
            failures.push({
              name: row.nama || row.nisn,
              reason: "Siswa tidak ditemukan. Tambahkan data siswa dulu.",
            });
            return;
          }

          const semesterNumber = resolveSemester(student.tahun_ajaran);
          if (!semesterNumber) {
            failures.push({
              name: student.nama,
              reason:
                "Tahun ajaran siswa tidak cocok dengan tahun ajaran import.",
            });
            return;
          }

          const subjectsForGrade = subjectsForSemester(semesterNumber);
          subjectsForGrade.forEach((subject) => {
            scoreEntries.push({
              student_id: student.id,
              subject_id: subject.id,
              tahun_ajaran: tahunAjaran.trim(),
              semester: semesterNumber,
              score:
                row.scores[subject.id] === undefined
                  ? null
                  : (row.scores[subject.id] as number | null),
            });
          });
        });

      if (scoreEntries.length > 0) {
        const { error } = await supabase.from("score_entries").upsert(
          scoreEntries,
          {
            onConflict: "student_id,subject_id,tahun_ajaran,semester",
          }
        );

        if (error) {
          setStatus(`Gagal menyimpan nilai ke Supabase. ${error.message}`);
          return;
        }
      }

      setErrors(failures);
      setStatus(
        failures.length
          ? "Import selesai dengan beberapa data gagal."
          : "Import nilai berhasil."
      );
      setImportFile(null);
    } catch (err) {
      setStatus("Gagal membaca file XLS. Pastikan formatnya sesuai.");
    } finally {
      setBusy(false);
    }
  };

  const handleOpenGenerate = (student: Student) => {
    setGeneratingStudent(student);
    setGenerateYear("");
    setGenerateNoIjazah("");
    setGenerateTanggalKelulusan("");
  };

  const handleCloseGenerate = () => {
    setGeneratingStudent(null);
  };

  const handleGenerate = async () => {
    if (!supabase || !generatingStudent) return;
    if (!generateYear.trim()) {
      setStatus("Tahun wajib diisi.");
      return;
    }

    setGenerating(true);
    setStatus(null);

    const { data: lastDoc, error: lastError } = await supabase
      .from("transkrip_documents")
      .select("surat_no")
      .eq("year", generateYear.trim())
      .order("surat_no", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (lastError) {
      setStatus(`Gagal memuat nomor surat. ${lastError.message}`);
      setGenerating(false);
      return;
    }

    const nextNumber = (lastDoc?.surat_no ?? 0) + 1;

    const { error } = await supabase.from("transkrip_documents").upsert(
      {
        student_id: generatingStudent.id,
        year: generateYear.trim(),
        surat_no: nextNumber,
        no_ijazah: generateNoIjazah.trim() || null,
        tanggal_kelulusan: generateTanggalKelulusan.trim() || null,
        generated_at: new Date().toISOString(),
      },
      { onConflict: "student_id" }
    );

    if (error) {
      setStatus(`Gagal generate transkrip. ${error.message}`);
      setGenerating(false);
      return;
    }

    await loadTranskripDocs();
    setStatus("Transkrip berhasil digenerate.");
    setGenerating(false);
    handleCloseGenerate();
  };

  const handleOpenEdit = async (student: Student) => {
    setEditingStudent(student);
    setEditingSemester(1);
    const initialSubjects = subjectsForSemester(1);
    setEditingScores(
      Object.fromEntries(initialSubjects.map((subject) => [subject.id, ""]))
    );

    if (!supabase) return;
    const { data, error } = await supabase
      .from("score_entries")
      .select("subject_id, score")
      .eq("student_id", student.id)
      .eq("semester", 1)
      .order("subject_id", { ascending: true });

    if (!error && data) {
      const scoreMap = new Map(
        (data as Array<{ subject_id: string; score: number | null }>).map(
          (row) => [row.subject_id, row.score]
        )
      );
      const subjectsForEdit = subjectsForSemester(1);
      setEditingScores(
        Object.fromEntries(
          subjectsForEdit.map((subject) => [
            subject.id,
            scoreMap.get(subject.id) === null ||
            scoreMap.get(subject.id) === undefined
              ? ""
              : String(scoreMap.get(subject.id)),
          ])
        )
      );
    }
  };

  const loadScoresForSemester = async (semesterNumber: number) => {
    if (!supabase || !editingStudent) return;
    const { data, error } = await supabase
      .from("score_entries")
      .select("subject_id, score")
      .eq("student_id", editingStudent.id)
      .eq("semester", semesterNumber);

    const subjectsForEdit = subjectsForSemester(semesterNumber);
    if (error) {
      setEditingScores(
        Object.fromEntries(subjectsForEdit.map((subject) => [subject.id, ""]))
      );
      return;
    }

    const scoreMap = new Map(
      (data as Array<{ subject_id: string; score: number | null }>).map(
        (row) => [row.subject_id, row.score]
      )
    );
    setEditingScores(
      Object.fromEntries(
        subjectsForEdit.map((subject) => [
          subject.id,
          scoreMap.get(subject.id) === null ||
          scoreMap.get(subject.id) === undefined
            ? ""
            : String(scoreMap.get(subject.id)),
        ])
      )
    );
  };

  const handleSaveEdit = async () => {
    if (!supabase || !editingStudent) return;
    setSavingEdit(true);

    const subjectsForEdit = subjectsForSemester(editingSemester);
    const payload = subjectsForEdit.map((subject) => {
      const raw = editingScores[subject.id];
      if (raw === "") {
        return {
          subject_id: subject.id,
          score: null,
        };
      }
      const numeric = Number(String(raw).replace(/,/g, "."));
      return {
        subject_id: subject.id,
        score: Number.isFinite(numeric) ? numeric : null,
      };
    });

    const tahunAjaranForSemester = yearLabelForSemester(
      editingStudent.tahun_ajaran,
      editingSemester
    );

    const entries: ScoreEntry[] = payload.map((entry) => ({
      student_id: editingStudent.id,
      subject_id: entry.subject_id,
      tahun_ajaran: tahunAjaranForSemester,
      semester: editingSemester,
      score: entry.score,
    }));

    const { error } = await supabase.from("score_entries").upsert(entries, {
      onConflict: "student_id,subject_id,tahun_ajaran,semester",
    });

    if (error) {
      setStatus(`Gagal menyimpan nilai. ${error.message}`);
      setSavingEdit(false);
      return;
    }

    setStatus("Nilai berhasil disimpan.");
    setSavingEdit(false);
  };

  const handleCloseEdit = () => {
    setEditingStudent(null);
  };

  const handleDownloadPdf = async (student: Student) => {
    if (!supabase) return;
    const docMeta = transkripDocs.get(student.id);
    if (!docMeta) {
      setStatus("Transkrip belum digenerate.");
      return;
    }
    setBusy(true);
    setStatus(null);

    const { data: scores, error } = await supabase
      .from("score_entries")
      .select("semester, subject_id, score")
      .eq("student_id", student.id)
      .order("semester", { ascending: true });

    if (error) {
      setStatus(`Gagal mengambil nilai. ${error.message}`);
      setBusy(false);
      return;
    }

    const doc = new jsPDF({ unit: "pt", format: "a4" });

    try {
      const [left, right] = await Promise.all([
        loadImageAsDataUrl(LOGO_LEFT),
        loadImageAsDataUrl(LOGO_RIGHT),
      ]);

      doc.addImage(
        left.dataUrl,
        left.mimeType.includes("png") ? "PNG" : "JPEG",
        40,
        30,
        50,
        50
      );
      doc.addImage(
        right.dataUrl,
        right.mimeType.includes("png") ? "PNG" : "JPEG",
        505,
        30,
        50,
        50
      );
    } catch (err) {
      // Ignore image failures to keep PDF downloadable.
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text("PEMERINTAH KABUPATEN BENER MERIAH", 297, 32, {
      align: "center",
    });
    doc.text("DINAS PENDIDIKAN", 297, 48, { align: "center" });
    doc.text("SMP NEGERI 1 BUKIT", 297, 64, { align: "center" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(
      "Jl. Masjid Babussalam Simpang Tiga Redelong · E-mail: smpn1bukitbenermeriah@gmail.com",
      297,
      78,
      { align: "center" }
    );
    doc.setLineWidth(1);
    doc.line(40, 92, 555, 92);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text("TRANSKRIP NILAI", 297, 110, { align: "center" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    const suratNo = String(docMeta.surat_no).padStart(3, "0");
    const leftText = "Nomor: 421.3/Trskp/";
    const rightText = `/SMP.1/${docMeta.year}`;
    const gap = 4;

    await ensurePacificoFont(doc);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    const leftWidth = doc.getTextWidth(leftText);

    doc.setFont(PACIFICO_FONT_NAME, "normal");
    doc.setFontSize(10);
    const numberWidth = doc.getTextWidth(suratNo);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    const rightWidth = doc.getTextWidth(rightText);

    const totalWidth = leftWidth + numberWidth + rightWidth + gap;
    const startX = 297 - totalWidth / 2;

    doc.setTextColor(0, 0, 0);
    doc.text(leftText, startX, 126);

    doc.setTextColor(0, 78, 190);
    doc.setFont(PACIFICO_FONT_NAME, "normal");
    doc.setFontSize(10);
    doc.text(suratNo, startX + leftWidth, 126);

    doc.setTextColor(0, 0, 0);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(rightText, startX + leftWidth + numberWidth + gap, 126);

    const scoreMap = new Map<number, Map<string, number | null>>();
    (scores ?? []).forEach((score) => {
      const entry = score as {
        semester: number;
        subject_id: string;
        score: number | null;
      };
      if (!scoreMap.has(entry.semester)) {
        scoreMap.set(entry.semester, new Map());
      }
      scoreMap.get(entry.semester)!.set(entry.subject_id, entry.score);
    });
    const semesters = Array.from(scoreMap.keys()).sort((a, b) => a - b);
    const startSemester = semesters[0] ?? 1;
    const endSemester = semesters[semesters.length - 1] ?? 6;
    doc.text(
      `Nilai Semester ${startSemester} sampai dengan Semester ${endSemester}`,
      297,
      142,
      { align: "center" }
    );

    const tempatLahir = student.tempat_lahir ?? "";
    const tanggalLahir = student.tanggal_lahir ?? "";
    const tempatTanggalLahir = [tempatLahir, tanggalLahir]
      .filter(Boolean)
      .join(", ");

    const infoRows = [
      ["Satuan Pendidikan", "SMP Negeri 1 Bukit"],
      ["Nomor Pokok Satuan Pendidikan", "10105158"],
      ["Nama Lengkap", student.nama],
      ["Tempat, Tanggal Lahir", tempatTanggalLahir || "-"],
      ["Nomor Induk Siswa Nasional", student.nisn],
      ["Nomor Ijazah", docMeta.no_ijazah ?? student.no_ijazah ?? "-"],
      [
        "Tanggal Kelulusan",
        docMeta.tanggal_kelulusan ?? student.tanggal_kelulusan ?? "-",
      ],
    ];

    autoTable(doc, {
      startY: 160,
      head: [["Data Siswa", "Keterangan"]],
      body: infoRows,
      theme: "grid",
      styles: { fontSize: 9 },
      headStyles: { fillColor: [20, 25, 37] },
    });

    const activeSubjects = subjects.filter((subject) => subject.active);
    const subjectRows = activeSubjects.map((subject, index) => {
      const values: number[] = [];
      scoreMap.forEach((scoreBySubject) => {
        const value = Number(scoreBySubject.get(subject.id) ?? NaN);
        if (Number.isFinite(value)) values.push(value);
      });
      const average = values.length
        ? (values.reduce((a, b) => a + b, 0) / values.length).toFixed(2)
        : "-";

      return [String(index + 1), subject.name, average];
    });

    const overallValues = subjectRows
      .map((row) => Number(row[2]))
      .filter((value) => Number.isFinite(value));
    const overallAverage = overallValues.length
      ? (overallValues.reduce((a, b) => a + b, 0) / overallValues.length).toFixed(2)
      : "-";

    subjectRows.push(["", "Rata rata", overallAverage]);

    autoTable(doc, {
      startY: (doc as unknown as { lastAutoTable?: { finalY: number } })
        .lastAutoTable?.finalY
        ? (doc as unknown as { lastAutoTable?: { finalY: number } })
            .lastAutoTable!.finalY + 18
        : 360,
      head: [["No.", "Mata Pelajaran", "Nilai"]],
      body: subjectRows,
      theme: "grid",
      styles: { fontSize: 9 },
      headStyles: { fillColor: [243, 179, 76], textColor: [17, 24, 39] },
      columnStyles: {
        0: { cellWidth: 30 },
        2: { cellWidth: 80, halign: "center" },
      },
    });

    const finalY =
      (doc as unknown as { lastAutoTable?: { finalY: number } })
        .lastAutoTable?.finalY ?? 560;

    const footerY = Math.min(finalY + 28, 690);
    const headmasterName = settings?.headmaster_name ?? "<<nama kepala sekolah>>";
    const headmasterNip = settings?.headmaster_nip ?? "<<NIP kepala sekolah>>";

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.text(`Redelong, ${formatDate(new Date())}`, 380, footerY);
    doc.text("Kepala Sekolah,", 380, footerY + 16);

    try {
      const fullNomor = `Nomor: 421.3/Trskp/${suratNo} /SMP.1/${docMeta.year}`;
      const qrText = `${fullNomor}\nNama: ${student.nama}\nNISN: ${student.nisn}`;
      const qrDataUrl = await QRCode.toDataURL(qrText, {
        margin: 1,
        width: 90,
      });
      doc.addImage(qrDataUrl, "PNG", 380, footerY + 26, 90, 90);

      try {
        const logo = await loadImageAsDataUrl(LOGO_RIGHT);
        doc.addImage(
          logo.dataUrl,
          logo.mimeType.includes("png") ? "PNG" : "JPEG",
          415,
          footerY + 61,
          20,
          20
        );
      } catch (err) {
        // Ignore logo failures in signature block.
      }
    } catch (err) {
      // Ignore QR failures.
    }

    doc.text(headmasterName, 380, footerY + 128);
    doc.text(headmasterNip, 380, footerY + 144);

    doc.save(`transkrip-${student.nama}.pdf`);
    setBusy(false);
  };

  const handleDeleteScores = async (student: Student) => {
    if (!supabase) return;
    const confirmed = window.confirm(
      `Hapus semua nilai untuk ${student.nama}?`
    );
    if (!confirmed) return;

    setBusy(true);
    setStatus(null);

    const { error } = await supabase
      .from("score_entries")
      .delete()
      .eq("student_id", student.id);

    if (error) {
      setStatus(`Gagal menghapus nilai. ${error.message}`);
      setBusy(false);
      return;
    }

    setStatus("Nilai berhasil dihapus.");
    setBusy(false);
  };

  return (
    <div className="space-y-8">
      <header>
        <p className="text-xs uppercase tracking-[0.3em] text-slate-500">
          Transkrip Nilai
        </p>
        <h1 className="mt-2 text-3xl font-semibold text-white">
          Import Leger Nilai
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Isi tahun ajaran dan semester untuk menentukan semester ke-1 s.d. 6
          secara otomatis.
        </p>
      </header>

      <section className="rounded-[28px] border border-white/10 bg-[#121a2a] p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-white">Import XLS</h2>
            <p className="mt-2 text-sm text-slate-400">
              Format kolom: No, Nama Siswa, NISN, dan nilai mapel lengkap.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="rounded-full border border-white/15 px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-slate-200 transition hover:border-amber-400 hover:text-amber-200"
          >
            Download Template XLS
          </button>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-3">
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-[0.2em] text-slate-400">
              Tahun Ajaran
            </label>
            <input
              value={tahunAjaran}
              onChange={(event) => setTahunAjaran(event.target.value)}
              className="w-full rounded-2xl border border-white/10 bg-[#0c1220] px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              placeholder="2023/2024"
              required
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-[0.2em] text-slate-400">
              Semester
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
          className="mt-6 w-full rounded-2xl bg-amber-400 px-4 py-3 text-sm font-semibold text-slate-900 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busy ? "Memproses..." : "Import Nilai"}
        </button>

        {status ? (
          <div className="mt-4 rounded-2xl border border-white/10 bg-[#0c1220] px-4 py-3 text-sm text-slate-300">
            {status}
          </div>
        ) : null}

        {errors.length > 0 ? (
          <div className="mt-4 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-100">
            <p className="font-semibold">Data gagal diimport:</p>
            <ul className="mt-2 list-disc pl-5 text-xs text-rose-100">
              {errors.map((item, index) => (
                <li key={`${item.name}-${index}`}>
                  {item.name}: {item.reason}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      <section className="rounded-[28px] border border-white/10 bg-[#121a2a] p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-white">Daftar Siswa</h2>
            <p className="mt-1 text-sm text-slate-400">
              Filter berdasarkan nama atau tahun ajaran kelas 7.
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-[0.2em] text-slate-400">
              Filter Nama
            </label>
            <input
              value={filterName}
              onChange={(event) => setFilterName(event.target.value)}
              className="w-full rounded-2xl border border-white/10 bg-[#0c1220] px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              placeholder="Cari nama..."
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-[0.2em] text-slate-400">
              Filter Tahun Ajaran Kelas 7
            </label>
            <input
              value={filterYear}
              onChange={(event) => setFilterYear(event.target.value)}
              className="w-full rounded-2xl border border-white/10 bg-[#0c1220] px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              placeholder="2023/2024"
            />
          </div>
        </div>

        <div className="mt-6 space-y-3">
          {filteredStudents.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/10 px-4 py-6 text-center text-sm text-slate-400">
              Belum ada data siswa.
            </div>
          ) : (
            filteredStudents.map((student) => (
              <div
                key={student.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#0b1120] px-4 py-3"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-100">
                    {student.nama}
                  </p>
                  <p className="text-xs text-slate-400">
                    Tahun ajaran kelas 7: {student.tahun_ajaran ?? "-"}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => handleOpenEdit(student)}
                    disabled={busy}
                    className="rounded-full border border-white/15 px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-slate-200 transition hover:border-amber-400 hover:text-amber-200"
                  >
                    Edit Transkrip
                  </button>
                  <button
                    onClick={() => handleOpenGenerate(student)}
                    disabled={busy}
                    className="rounded-full border border-white/15 px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-slate-200 transition hover:border-amber-400 hover:text-amber-200"
                  >
                    Generate PDF
                  </button>
                  {transkripDocs.has(student.id) ? (
                    <button
                      onClick={() => handleDownloadPdf(student)}
                      disabled={busy}
                      className="rounded-full border border-white/15 px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-slate-200 transition hover:border-amber-400 hover:text-amber-200"
                    >
                      Download
                    </button>
                  ) : null}
                  <button
                    onClick={() => handleDeleteScores(student)}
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

      {generatingStudent ? (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 px-6 py-10">
          <div className="w-full max-w-2xl rounded-[28px] border border-white/10 bg-[#121a2a] p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.3em] text-slate-500">
                  Generate PDF
                </p>
                <h3 className="mt-2 text-2xl font-semibold text-white">
                  {generatingStudent.nama}
                </h3>
              </div>
              <button
                onClick={handleCloseGenerate}
                className="rounded-full border border-white/20 px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-slate-300 transition hover:border-white/40"
              >
                Tutup
              </button>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <label className="text-xs uppercase tracking-[0.2em] text-slate-400">
                  Tahun
                </label>
                <input
                  value={generateYear}
                  onChange={(event) => setGenerateYear(event.target.value)}
                  className="w-full rounded-2xl border border-white/10 bg-[#0c1220] px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                  placeholder="2026"
                  required
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs uppercase tracking-[0.2em] text-slate-400">
                  Nomor Ijazah (opsional)
                </label>
                <input
                  value={generateNoIjazah}
                  onChange={(event) => setGenerateNoIjazah(event.target.value)}
                  className="w-full rounded-2xl border border-white/10 bg-[#0c1220] px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                  placeholder="Nomor ijazah"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs uppercase tracking-[0.2em] text-slate-400">
                  Tanggal Kelulusan (opsional)
                </label>
                <input
                  value={generateTanggalKelulusan}
                  onChange={(event) => setGenerateTanggalKelulusan(event.target.value)}
                  className="w-full rounded-2xl border border-white/10 bg-[#0c1220] px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                  placeholder="17/06/2026"
                />
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                onClick={handleGenerate}
                disabled={generating}
                className="rounded-full bg-amber-400 px-5 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-slate-900 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {generating ? "Memproses..." : "Generate"}
              </button>
              <button
                onClick={handleCloseGenerate}
                className="rounded-full border border-white/20 px-5 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-slate-300 transition hover:border-white/40"
              >
                Batal
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {editingStudent ? (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 px-6 py-10">
          <div className="w-full max-w-3xl rounded-[28px] border border-white/10 bg-[#121a2a] p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.3em] text-slate-500">
                  Edit Transkrip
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
                  Semester
                </label>
                <select
                  value={editingSemester}
                  onChange={(event) => {
                    const value = Number(event.target.value);
                    setEditingSemester(value);
                    loadScoresForSemester(value);
                  }}
                  className="w-full rounded-2xl border border-white/10 bg-[#0c1220] px-4 py-3 text-sm text-slate-100 focus:border-amber-400 focus:outline-none"
                >
                  {[1, 2, 3, 4, 5, 6].map((value) => (
                    <option key={value} value={value}>
                      Semester {value}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-slate-500">
                  Tahun ajaran: {yearLabelForSemester(editingStudent.tahun_ajaran, editingSemester)}
                </p>
              </div>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-3">
              {subjectsForSemester(editingSemester).map((subject) => (
                <div key={subject.id} className="space-y-2">
                  <label className="text-xs uppercase tracking-[0.2em] text-slate-400">
                    {subject.name}
                  </label>
                  <input
                    value={editingScores[subject.id] ?? ""}
                    onChange={(event) =>
                      setEditingScores((prev) => ({
                        ...prev,
                        [subject.id]: event.target.value,
                      }))
                    }
                    className="w-full rounded-2xl border border-white/10 bg-[#0c1220] px-4 py-3 text-sm text-slate-100 focus:border-amber-400 focus:outline-none"
                    placeholder="0-100"
                  />
                </div>
              ))}
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                onClick={handleSaveEdit}
                disabled={savingEdit}
                className="rounded-full bg-amber-400 px-5 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-slate-900 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {savingEdit ? "Menyimpan..." : "Simpan Nilai"}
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
