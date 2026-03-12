# Transkrip Nilai SMP

Dashboard admin untuk impor nilai dari file XLS per tahun ajaran/semester, serta unduh transkrip PDF per siswa. Backend menggunakan Supabase.

## Menjalankan Lokal

1. Salin env file:
	 - Buat file `.env.local` lalu isi:

```bash
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
```

2. Install dan jalankan:

```bash
npm install
npm run dev
```

## Supabase Auth

Login menggunakan username dan password. Aplikasi akan mengubah username menjadi email `username@local`.
Contoh akun admin:

- Email: `salman@local`
- Password: `salman`

## Supabase Schema

Buat tabel berikut di Supabase:

```sql
create table if not exists students (
	id uuid primary key default gen_random_uuid(),
	nama text not null,
	nisn text not null unique,
	tempat_lahir text,
	tanggal_lahir text,
	no_ijazah text,
	tanggal_kelulusan text,
	tahun_ajaran text,
	created_at timestamp with time zone default now()
);

create table if not exists app_settings (
  id integer primary key,
  current_tahun_ajaran text,
  current_semester text,
	headmaster_name text,
	headmaster_nip text,
  created_at timestamp with time zone default now()
);

create table if not exists scores (
	id uuid primary key default gen_random_uuid(),
	student_id uuid references students(id) on delete cascade,
	tahun_ajaran text not null,
	semester integer not null,
	pai numeric,
	pkn numeric,
	b_indo numeric,
	b_ing numeric,
	mm numeric,
	ipa numeric,
	ips numeric,
	pjok numeric,
	inf numeric,
	sbp numeric,
	mk numeric,
	created_at timestamp with time zone default now(),
	unique (student_id, tahun_ajaran, semester)
);

create table if not exists transkrip_documents (
  id uuid primary key default gen_random_uuid(),
  student_id uuid references students(id) on delete cascade unique,
  year text not null,
  surat_no integer not null,
  no_ijazah text,
  tanggal_kelulusan text,
  generated_at timestamp with time zone default now()
);
```

Jika memakai RLS, tambahkan policy sesuai kebutuhan (mis. admin-only).

Jika tabel sudah terlanjur dibuat tanpa kolom `tahun_ajaran`, jalankan:

```sql
alter table students add column if not exists tahun_ajaran text;
```

Jika tabel `app_settings` sudah ada, tambahkan kolom kepala sekolah:

```sql
alter table app_settings add column if not exists headmaster_name text;
alter table app_settings add column if not exists headmaster_nip text;
```

Gunakan `students.tahun_ajaran` untuk menyimpan tahun ajaran ketika siswa masuk kelas 7.

## Format XLS

File XLS harus berisi kolom dasar siswa (Nama Siswa, NISN, Tempat Lahir, Tanggal Lahir, No. Ijazah, Tanggal Kelulusan) dan kolom nilai mapel (PAI, PKN, B. Indo, B. Ing, MM, IPA, IPS, PJOK, INF, SBP, MK).
