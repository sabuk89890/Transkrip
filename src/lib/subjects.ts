export type Subject = {
  key: string;
  label: string;
  aliases: string[];
};

export const SUBJECTS: Subject[] = [
  { key: "pai", label: "PAI", aliases: ["pai", "pendidikanagamadanbudipekerti"] },
  { key: "pkn", label: "PKN", aliases: ["pkn", "ppkn", "pendidikanpancasila"] },
  { key: "b_indo", label: "B. Indo", aliases: ["bindo", "bindonesia", "bahasaindonesia"] },
  { key: "b_ing", label: "B. Ing", aliases: ["bing", "binggris", "bahasainggris"] },
  { key: "mm", label: "MM", aliases: ["mm", "matematika"] },
  { key: "ipa", label: "IPA", aliases: ["ipa", "ilmupengetahuanalam"] },
  { key: "ips", label: "IPS", aliases: ["ips", "ilmupengetahuansosial"] },
  {
    key: "pjok",
    label: "PJOK",
    aliases: ["pjok", "pendidikanjasmaniolahragandankesehatan", "penjaskes"],
  },
  { key: "inf", label: "INF", aliases: ["inf", "informatika"] },
  { key: "sbp", label: "SBP", aliases: ["sbp", "senibudayadanprakarya"] },
  {
    key: "mk",
    label: "MK",
    aliases: ["mk", "muatanlokal", "bahasadaerah", "abahasadaerah"],
  },
];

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
