export function normalizeHeader(value: unknown): string {
  return String(value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .trim();
}

export const STUDENT_FIELDS = {
  nama: ["namasiswa", "nama"],
  nisn: ["nisn"],
  tempatLahir: ["tempatlahir"],
  tanggalLahir: ["tanggallahir"],
  noIjazah: ["noijazah"],
  tanggalKelulusan: ["tanggalkelulusan"],
};
