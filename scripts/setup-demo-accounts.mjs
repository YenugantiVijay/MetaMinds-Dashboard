import { resolve } from "node:path";

if (process.env.NODE_ENV === "production") {
  throw new Error("Demo accounts cannot be created when NODE_ENV=production.");
}

const demoDataDir = resolve(process.cwd(), ".meta-minds-demo");
process.env.DATA_DIR = demoDataDir;
process.env.NODE_ENV = "development";

const [{ db }, { hashPassword, makeCompanyEmployeeId }] = await Promise.all([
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

const year = new Date().getFullYear();
const accounts = [
  { role: "ceo", label: "CEO", name: "Demo CEO", email: "ceo@demo.local", password: "CeoDemo@1234" },
  { role: "team_lead", label: "Team Lead", name: "Demo Team Lead", email: "lead@demo.local", password: "LeadDemo@1234", employeeId: makeCompanyEmployeeId(year, "9001"), position: "Engineering Team Lead" },
  { role: "employee", label: "Employee", name: "Demo Employee", email: "employee@demo.local", password: "EmployeeDemo@1234", employeeId: makeCompanyEmployeeId(year, "9002"), position: "Software Engineer" },
];

try {
  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare("INSERT INTO departments(name) VALUES ('Demo Engineering') ON CONFLICT(name) DO NOTHING").run();
    const departmentId = Number(db.prepare("SELECT id FROM departments WHERE name = 'Demo Engineering'").get().id);
    const teamId = Number(db.prepare(`
      INSERT INTO teams(name, department_id) VALUES ('Demo Product Team', ?)
      ON CONFLICT(name) DO UPDATE SET department_id = excluded.department_id
      RETURNING id
    `).get(departmentId).id);

    for (const account of accounts) {
      account.userId = Number(db.prepare(`
        INSERT INTO users(email, password_hash, role, active) VALUES (?, ?, ?, 1)
        ON CONFLICT(email) DO UPDATE SET password_hash = excluded.password_hash, role = excluded.role, active = 1
        RETURNING id
      `).get(account.email, hashPassword(account.password), account.role).id);
      if (!account.employeeId) continue;
      account.employeeRowId = Number(db.prepare(`
        INSERT INTO employees(user_id, employee_id, full_name, employment_type, position, department_id, team_id, proposed_joining_date)
        VALUES (?, ?, ?, 'employee', ?, ?, ?, ?)
        ON CONFLICT(user_id) DO UPDATE SET employee_id = excluded.employee_id, full_name = excluded.full_name,
          employment_type = excluded.employment_type, position = excluded.position, department_id = excluded.department_id,
          team_id = excluded.team_id
        RETURNING id
      `).get(account.userId, account.employeeId, account.name, account.position, departmentId, teamId, `${year}-01-01`).id);
      db.prepare(`
        INSERT INTO team_members(team_id, employee_id) VALUES (?, ?)
        ON CONFLICT(employee_id) DO UPDATE SET team_id = excluded.team_id
      `).run(teamId, account.employeeRowId);
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }

  console.log(`Demo accounts ready in the isolated database: ${demoDataDir}`);
  for (const account of accounts) {
    console.log(`${account.label}: ${account.email}${account.employeeId ? ` / ${account.employeeId}` : ""} | ${account.password}`);
  }
  console.log("These demo credentials are local-only. Never use or deploy them in production.");
} finally {
  db.close();
}
