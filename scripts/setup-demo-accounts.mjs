import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { randomBytes } from "node:crypto";
import { resolve } from "node:path";

if (process.env.NODE_ENV === "production") {
  throw new Error("Demo accounts cannot be created when NODE_ENV=production.");
}

const demoDataDir = resolve(process.cwd(), ".meta-minds-demo");
process.env.DATA_DIR = demoDataDir;
process.env.NODE_ENV = "development";

if (!stdin.isTTY) throw new Error("Run `npm run demo:setup` in a terminal so credentials can be displayed safely.");

const [{ db }, { hashPassword, makeAvailableCompanyEmployeeId }] = await Promise.all([
  import("../src/database.mjs"),
  import("../src/domain.mjs"),
]);

const rl = createInterface({ input: stdin, output: stdout });
try {
  if (db.prepare("SELECT 1 FROM users LIMIT 1").get()) {
    throw new Error("Demo accounts already exist in the isolated .meta-minds-demo database.");
  }

  const emailFor = async (roleLabel) => {
    const email = (await rl.question(`${roleLabel} demo account email (must receive email codes): `)).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error(`Enter a valid ${roleLabel.toLowerCase()} email address.`);
    return email;
  };
  const accounts = [
    { role: "ceo", label: "CEO", name: "Demo CEO", email: await emailFor("CEO"), employeeId: null, position: null },
    { role: "team_lead", label: "Team Lead", name: "Demo Team Lead", email: await emailFor("Team Lead"), employeeId: null, position: "Engineering Team Lead" },
    { role: "employee", label: "Employee", name: "Demo Employee", email: await emailFor("Employee"), employeeId: null, position: "Software Engineer" },
  ];
  if (new Set(accounts.map((account) => account.email)).size !== accounts.length) {
    throw new Error("Each demo account needs a distinct email address.");
  }
  for (const account of accounts) account.password = randomBytes(24).toString("base64url");

  const year = new Date().getFullYear();
  const existingIds = new Set(db.prepare("SELECT employee_id FROM employees").all().map((row) => row.employee_id));
  for (const account of accounts.filter((row) => row.role !== "ceo")) {
    account.employeeId = makeAvailableCompanyEmployeeId(year, existingIds);
    existingIds.add(account.employeeId);
  }

  db.exec("BEGIN IMMEDIATE");
  try {
    const departmentId = Number(db.prepare("INSERT INTO departments(name) VALUES ('Demo Engineering') RETURNING id").get().id);
    const teamId = Number(db.prepare("INSERT INTO teams(name, department_id) VALUES ('Demo Product Team', ?) RETURNING id").get(departmentId).id);
    for (const account of accounts) {
      account.userId = Number(db.prepare("INSERT INTO users(email, password_hash, role, active) VALUES (?, ?, ?, 1) RETURNING id")
        .get(account.email, hashPassword(account.password), account.role).id);
      if (account.role === "ceo") continue;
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

  console.log(`\nDemo accounts created in the isolated database: ${demoDataDir}`);
  console.log("These passwords are shown only now. Save them before closing this terminal. Each account's email must receive its sign-in code.\n");
  for (const account of accounts) {
    console.log(`${account.label}`);
    console.log(`  Email: ${account.email}`);
    if (account.employeeId) console.log(`  Employee ID: ${account.employeeId}`);
    console.log(`  Password: ${account.password}`);
  }
  console.log("\nStart the isolated demo portal with: npm run demo");
  console.log("Open http://localhost:5173. These demo accounts are never added to the normal or production database.");
} finally {
  rl.close();
  stdin.pause();
  db.close();
}
