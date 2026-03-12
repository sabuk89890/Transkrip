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

create table if not exists subjects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  order_index integer not null default 0,
  active boolean not null default true,
  grades integer[] not null default '{7,8,9}',
  created_at timestamp with time zone default now()
);

create unique index if not exists subjects_name_unique on subjects (lower(name));

create table if not exists score_entries (
  id uuid primary key default gen_random_uuid(),
  student_id uuid references students(id) on delete cascade,
  subject_id uuid references subjects(id) on delete cascade,
  tahun_ajaran text not null,
  semester integer not null,
  score numeric,
  created_at timestamp with time zone default now(),
  unique (student_id, subject_id, tahun_ajaran, semester)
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

Seed awal mata pelajaran (contoh):

```sql
insert into subjects (name, order_index, grades) values
	('Pendidikan Agama dan Budi Pekerti', 1, '{7,8,9}'),
	('Pendidikan Pancasila', 2, '{7,8,9}'),
	('Bahasa Indonesia', 3, '{7,8,9}'),
	('Bahasa Inggris', 4, '{7,8,9}'),
	('Matematika', 5, '{7,8,9}'),
	('Ilmu Pengetahuan Alam', 6, '{7,8,9}'),
	('Ilmu Pengetahuan Sosial', 7, '{7,8,9}'),
	('Pendidikan Jasmani, Olahraga, dan Kesehatan', 8, '{7,8,9}'),
	('Informatika', 9, '{7,8,9}'),
	('Seni, Budaya, dan Prakarya', 10, '{7,8,9}'),
	('Muatan Lokal', 11, '{7,8,9}');
```

Contoh mapel khusus kelas 7 saja:

```sql
insert into subjects (name, order_index, grades)
values ('Koding', 12, '{7}');
```

## Format XLS

File XLS harus berisi kolom dasar siswa (Nama Siswa, NISN, Tempat Lahir, Tanggal Lahir, No. Ijazah, Tanggal Kelulusan) dan kolom nilai mapel sesuai daftar di menu Pengaturan.
