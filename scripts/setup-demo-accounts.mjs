import { resolve } from "node:path";

if (process.env.NODE_ENV === "production") {
  throw new Error("Demo accounts cannot be created when NODE_ENV=production.");
}

const demoDataDir = resolve(process.cwd(), ".meta-minds-demo");
process.env.DATA_DIR = demoDataDir;
process.env.NODE_ENV = "development";

const [{ db }, { hashPassword }] = await Promise.all([
  import("../src/database.mjs"),
  import("../src/domain.mjs"),
]);

const preservedTables = new Set([
  "schema_migrations",
  "company_settings",
  "company_holidays",
  "calendar_observances",
  "attendance_automation_policy",
]);

db.exec("PRAGMA foreign_keys=OFF");
try {
  db.exec("BEGIN IMMEDIATE");
  try {
    const tables = db.prepare(`
      SELECT name FROM sqlite_master
      WHERE type='table' AND name NOT LIKE 'sqlite_%'
      ORDER BY name
    `).all();
    for (const { name } of tables) {
      if (!preservedTables.has(name)) db.prepare(`DELETE FROM "${name}"`).run();
    }
    if (db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='sqlite_sequence'").get()) {
      db.exec("DELETE FROM sqlite_sequence");
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
} finally {
  db.exec("PRAGMA foreign_keys=ON");
}

const accounts = [
  { role: "ceo", label: "CEO", email: "ceo@demo.local", password: "CeoDemo@1234" },
  { role: "team_lead", label: "Team Lead", email: "lead@demo.local", password: "LeadDemo@1234" },
  { role: "team_lead", label: "Team Lead 2", email: "lead2@demo.local", password: "LeadTwoDemo@1234" },
];

try {
  db.exec("BEGIN IMMEDIATE");
  try {
    for (const [key, value] of [
      ["timezone", "Asia/Kolkata"],
      ["scheduled_start", "10:00"],
      ["scheduled_end", "18:00"],
      ["expected_working_minutes", "480"],
      ["attendance_policy_confirmed", "true"],
    ]) {
      db.prepare("INSERT OR REPLACE INTO company_settings(key, value) VALUES (?, ?)").run(key, value);
    }

    for (const account of accounts) {
      db.prepare(`
        INSERT INTO users(email, password_hash, role, active) VALUES (?, ?, ?, 1)
        ON CONFLICT(email) DO UPDATE SET password_hash = excluded.password_hash, role = excluded.role, active = 1
      `).run(account.email, hashPassword(account.password), account.role);
    }

    for (const leaveType of [
      ["Sick leave", 0],
      ["Casual leave", 1],
      ["Personal leave request", 0],
      ["Annual leave", 1],
      ["Unpaid leave", 0],
    ]) {
      db.prepare("INSERT OR IGNORE INTO leave_types(name, paid, active) VALUES (?, ?, 1)")
        .run(leaveType[0], leaveType[1]);
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }

  console.log(`Demo accounts ready in the isolated database: ${demoDataDir}`);
  for (const account of accounts) {
    console.log(`${account.label}: ${account.email} | ${account.password}`);
  }
  console.log("All demo employee rows, fake teams, and employee logins removed; only leadership accounts remain.");
  console.log("These demo credentials are local-only. Never use or deploy them in production.");
} finally {
  db.close();
}
