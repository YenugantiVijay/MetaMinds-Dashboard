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

const year = new Date().getFullYear();
const accounts = [
  { role: "ceo", label: "CEO", name: "Demo CEO", email: "ceo@demo.local", password: "CeoDemo@1234" },
  { role: "team_lead", label: "Team Lead", name: "Demo Team Lead", email: "lead@demo.local", password: "LeadDemo@1234", employeeId: makeCompanyEmployeeId(year, "9001"), position: "Engineering Team Lead" },
  { role: "employee", label: "Employee", name: "Demo Employee", email: "employee@demo.local", password: "EmployeeDemo@1234", employeeId: makeCompanyEmployeeId(year, "9002"), position: "Software Engineer" },
];

try {
  if (db.prepare("SELECT 1 FROM users LIMIT 1").get()) {
    throw new Error("Demo accounts already exist in the isolated .meta-minds-demo database.");
  }

  db.exec("BEGIN IMMEDIATE");
  try {
    const departmentId = Number(db.prepare("INSERT INTO departments(name) VALUES ('Demo Engineering') RETURNING id").get().id);
    const teamId = Number(db.prepare("INSERT INTO teams(name, department_id) VALUES ('Demo Product Team', ?) RETURNING id").get(departmentId).id);
    for (const account of accounts) {
      account.userId = Number(db.prepare("INSERT INTO users(email, password_hash, role, active) VALUES (?, ?, ?, 1) RETURNING id")
        .get(account.email, hashPassword(account.password), account.role).id);
      if (!account.employeeId) continue;
      account.employeeRowId = Number(db.prepare(`
        INSERT INTO employees(user_id, employee_id, full_name, employment_type, position, department_id, team_id, proposed_joining_date)
        VALUES (?, ?, ?, 'employee', ?, ?, ?, ?) RETURNING id
      `).get(account.userId, account.employeeId, account.name, account.position, departmentId, teamId, `${year}-01-01`).id);
      db.prepare("INSERT INTO team_members(team_id, employee_id) VALUES (?, ?)").run(teamId, account.employeeRowId);
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }

  console.log(`Demo accounts created in the isolated database: ${demoDataDir}`);
  for (const account of accounts) {
    console.log(`${account.label}: ${account.email}${account.employeeId ? ` / ${account.employeeId}` : ""} | ${account.password}`);
  }
  console.log("These simple demo credentials work only with `npm run demo`; never use or deploy them in production.");
} finally {
  db.close();
}
