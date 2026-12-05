// Seed real Supabase Auth + users rows for demo accounts (not self-registration).
// Run: node --env-file=.env ... scripts/seed-demo-users.ts  (never prints secrets)
import { supabase } from "../src/server/db/supabase";
import { dbStore } from "../src/server/db/store";

if (!supabase) {
  console.error("Supabase not configured");
  process.exit(1);
}

const demoPassword = process.env.DEMO_USER_PASSWORD || "password123";
const users = [
  { email: "admin.test@attendease.edu", name: "Test Admin", role: "ADMIN" as const },
  { email: "instructor.test@attendease.edu", name: "Test Instructor", role: "INSTRUCTOR" as const },
  { email: "student.test@attendease.edu", name: "Test Student", role: "STUDENT" as const, studentId: "ST-2026-0001" },
];

for (const u of users) {
  const { data, error } = await supabase.auth.admin.createUser({
    email: u.email,
    password: demoPassword,
    email_confirm: true,
    app_metadata: { role: u.role },
    user_metadata: { name: u.name, role: u.role },
  });
  if (error) {
    console.warn(u.email, "auth:", error.message); // no secrets
  } else {
    console.log(u.email, "auth created", data.user?.id ?? "");
  }
  // ensure profile row (id matches auth user id when available)
  await dbStore.addUser({
    id: data?.user?.id ?? u.email,
    name: u.name,
    email: u.email,
    role: u.role,
    studentId: u.studentId,
    createdAt: new Date().toISOString(),
  });
}
