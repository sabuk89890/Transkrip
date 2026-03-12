import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";

const loadEnvFile = (filePath) => {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, "utf8");
  content.split("\n").forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) return;
    const [key, ...rest] = trimmed.split("=");
    if (!key) return;
    const value = rest.join("=").trim();
    if (!process.env[key]) {
      process.env[key] = value;
    }
  });
};

const args = process.argv.slice(2);
const getArg = (name, fallback) => {
  const index = args.findIndex((arg) => arg === name);
  if (index !== -1 && args[index + 1]) return args[index + 1];
  return fallback;
};

const envPath = path.resolve(process.cwd(), ".env.local");
loadEnvFile(envPath);

const supabaseUrl =
  process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const email = getArg("--email", "salman@local");
const password = getArg("--password", "salman");

if (!supabaseUrl || !serviceRoleKey) {
  console.error(
    "Missing SUPABASE_URL/NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY env vars."
  );
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const run = async () => {
  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });

  if (error) {
    console.error(`Failed to create user: ${error.message}`);
    process.exit(1);
  }

  console.log(`User created: ${data.user?.email ?? email}`);
};

run();
