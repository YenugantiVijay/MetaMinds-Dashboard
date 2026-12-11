import { resolve } from "node:path";

if (process.env.NODE_ENV === "production") {
  throw new Error("Demo accounts cannot be created when NODE_ENV=production.");
}

const demoDataDir = resolve(process.cwd(), ".meta-minds-demo");
process.env.DATA_DIR = demoDataDir;
process.env.NODE_ENV = "development";

const [{ db }, { evaluateAttendanceDayPolicy, hashPassword, makeCompanyEmployeeId, localDateTimeToUtc, workedMinutes }] = await Promise.all([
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
  { role: "team_lead", label: "Team Lead", name: "Demo Team Lead", email: "lead@demo.local", password: "LeadDemo@1234", employeeId: makeCompanyEmployeeId(year, "9001"), position: "Engineering Team Lead", photoUrl: "https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=160&q=80" },
  { role: "team_lead", label: "Team Lead 2", name: "Demo Product Lead", email: "lead2@demo.local", password: "LeadTwoDemo@1234", employeeId: makeCompanyEmployeeId(year, "9003"), position: "Product Team Lead", photoUrl: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=160&q=80" },
  { role: "employee", label: "Employee", name: "Demo Employee", email: "employee@demo.local", password: "EmployeeDemo@1234", employeeId: makeCompanyEmployeeId(year, "9002"), position: "Software Engineer", employmentType: "employee", photoUrl: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=160&q=80" },
  { role: "employee", label: "Intern", name: "Demo Intern", email: "intern@demo.local", password: "InternDemo@1234", employeeId: makeCompanyEmployeeId(year, "9004"), position: "Frontend Intern", employmentType: "intern", photoUrl: "https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=160&q=80" },
];

const demoMembers = [
  { name: "Demo Employee", email: "employee@demo.local", phone: "+91 98765 41000", position: "Software Engineer", employeeId: makeCompanyEmployeeId(year, "9002"), active: 1, checkIn: "09:45", checkOut: "18:15", breakMinutes: 30, photoUrl: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=160&q=80" },
  { name: "Aarav Mehta", email: "aarav.demo@demo.local", phone: "+91 98765 41001", position: "Frontend Engineer", employeeId: makeCompanyEmployeeId(year, "9101"), active: 1, checkIn: "09:10", checkOut: "18:20", breakMinutes: 30, photoUrl: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=160&q=80" },
  { name: "Maya Rao", email: "maya.demo@demo.local", phone: "+91 98765 41002", position: "Backend Engineer", employeeId: makeCompanyEmployeeId(year, "9102"), active: 1, checkIn: "10:20", checkOut: "18:05", breakMinutes: 25, photoUrl: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=160&q=80" },
  { name: "Ravi Kumar", email: "ravi.demo@demo.local", phone: "+91 98765 41003", position: "QA Engineer", employeeId: makeCompanyEmployeeId(year, "9103"), active: 1, leaveType: "Sick leave", leaveStatus: "pending", leaveOffsetStart: -1, leaveOffsetEnd: 2, photoUrl: "https://images.unsplash.com/photo-1527980965255-d3b416303d12?auto=format&fit=crop&w=160&q=80" },
  { name: "Sneha Patel", email: "sneha.demo@demo.local", phone: "+91 98765 41004", position: "UX Designer", employeeId: makeCompanyEmployeeId(year, "9104"), active: 1, leaveType: "Casual leave", leaveStatus: "approved", leaveOffsetStart: -6, leaveOffsetEnd: -3, photoUrl: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=160&q=80" },
  { name: "Kiran Reddy", email: "kiran.demo@demo.local", phone: "+91 98765 41005", position: "Support Engineer", employeeId: makeCompanyEmployeeId(year, "9105"), active: 0, photoUrl: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=160&q=80" },
  { name: "Nisha Sharma", email: "nisha.demo@demo.local", phone: "+91 98765 41006", position: "Product Analyst", employeeId: makeCompanyEmployeeId(year, "9106"), active: 1, checkIn: "09:35", checkOut: "17:50", breakMinutes: 40, photoUrl: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=160&q=80" },
  { name: "Rahul Verma", email: "rahul.demo@demo.local", phone: "+91 98765 41007", position: "DevOps Engineer", employeeId: makeCompanyEmployeeId(year, "9107"), active: 1, leaveType: "Annual leave", leaveStatus: "approved", leaveOffsetStart: -7, leaveOffsetEnd: -4, photoUrl: "https://images.unsplash.com/photo-1507591064344-4c6ce51588c9?auto=format&fit=crop&w=160&q=80" },
  { name: "Priya Nair", email: "priya.demo@demo.local", phone: "+91 98765 41008", position: "Business Analyst", employeeId: makeCompanyEmployeeId(year, "9108"), active: 1, checkIn: "10:05", checkOut: "18:25", breakMinutes: 20, photoUrl: "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&w=160&q=80" },
  { name: "Arjun Singh", email: "arjun.demo@demo.local", phone: "+91 98765 41009", position: "Content Strategist", employeeId: makeCompanyEmployeeId(year, "9109"), active: 1, leaveType: "Annual leave", leaveStatus: "approved", leaveOffsetStart: 4, leaveOffsetEnd: 7, photoUrl: "https://images.unsplash.com/photo-1552058544-f2b08422138a?auto=format&fit=crop&w=160&q=80" },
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
        INSERT INTO employees(user_id, employee_id, full_name, employment_type, position, department_id, team_id, proposed_joining_date, photo_url)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(user_id) DO UPDATE SET employee_id = excluded.employee_id, full_name = excluded.full_name,
          employment_type = excluded.employment_type, position = excluded.position, department_id = excluded.department_id,
          team_id = excluded.team_id, photo_url = excluded.photo_url
        RETURNING id
      `).get(account.userId, account.employeeId, account.name, account.employmentType || "employee", account.position, departmentId, teamId, `${year}-01-01`, account.photoUrl ?? null).id);
      db.prepare(`
        INSERT INTO team_members(team_id, employee_id) VALUES (?, ?)
        ON CONFLICT(employee_id) DO UPDATE SET team_id = excluded.team_id
      `).run(teamId, account.employeeRowId);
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

    const leaveTypeIds = Object.fromEntries(
      db.prepare("SELECT name, id FROM leave_types").all().map((row) => [row.name, row.id]),
    );
    const holidaysMap = new Map(
      db.prepare("SELECT holiday_date, name FROM company_holidays").all().map((row) => [row.holiday_date, row.name]),
    );
    const today = new Date().toISOString().slice(0, 10);
    const todayDay = Number(today.slice(8, 10));
    const currentMonth = today.slice(0, 7);
    const insertAttendance = db.prepare(`
      INSERT INTO attendance_records(
        employee_id, attendance_date, check_in, check_out, worked_minutes,
        break_minutes, status, checkout_reason
      ) VALUES (?, ?, ?, ?, ?, ?, 'completed', 'workday_complete')
    `);
    const insertOpenAttendance = db.prepare(`
      INSERT INTO attendance_records(
        employee_id, attendance_date, check_in, check_out, worked_minutes,
        break_minutes, status
      ) VALUES (?, ?, ?, NULL, NULL, ?, 'active')
    `);

    for (const member of demoMembers) {
      member.userId = Number(db.prepare(`
        INSERT INTO users(email, password_hash, role, active)
        VALUES (?, NULL, 'employee', ?)
        ON CONFLICT(email) DO UPDATE SET role = 'employee', active = excluded.active
        RETURNING id
      `).get(member.email, member.active).id);
      member.employeeRowId = Number(db.prepare(`
        INSERT INTO employees(
          user_id, employee_id, full_name, employment_type, position,
          department_id, team_id, proposed_joining_date, photo_url
        )
        VALUES (?, ?, ?, 'employee', ?, ?, ?, ?, ?)
        ON CONFLICT(user_id) DO UPDATE SET
          employee_id = excluded.employee_id,
          full_name = excluded.full_name,
          position = excluded.position,
          department_id = excluded.department_id,
          team_id = excluded.team_id,
          photo_url = excluded.photo_url
        RETURNING id
      `).get(
        member.userId,
        member.employeeId,
        member.name,
        member.position,
        departmentId,
        teamId,
        `${year}-01-01`,
        member.photoUrl,
      ).id);
      db.prepare(`
        INSERT INTO team_members(team_id, employee_id) VALUES (?, ?)
        ON CONFLICT(employee_id) DO UPDATE SET team_id = excluded.team_id
      `).run(teamId, member.employeeRowId);
      db.prepare(`
        INSERT INTO employee_self_profiles(employee_id, phone, address, emergency_name, emergency_relationship, emergency_phone, updated_at)
        VALUES (?, ?, '', '', '', '', ?)
        ON CONFLICT(employee_id) DO UPDATE SET phone = excluded.phone, updated_at = excluded.updated_at
      `).run(member.employeeRowId, member.phone, new Date().toISOString());

      if (member.leaveType) {
        const shiftIso = (iso, delta) => {
          const [yy, mm, dd] = iso.split("-").map(Number);
          return new Date(Date.UTC(yy, mm - 1, dd + delta)).toISOString().slice(0, 10);
        };
        const startOffset = member.leaveOffsetStart ?? 0;
        const endOffset = member.leaveOffsetEnd ?? 0;
        const startDate = shiftIso(today, startOffset);
        const endDate = shiftIso(today, endOffset);
        const daysCount = Math.max(1, endOffset - startOffset + 1);
        db.prepare(`
          INSERT INTO leave_requests(
            employee_id, leave_type_id, start_date, end_date, reason,
            working_days_count, pay_treatment, requires_ceo_approval,
            policy_mode, reason_category, exemption_day, status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'legacy', 'demo', 0, ?)
        `).run(
          member.employeeRowId,
          leaveTypeIds[member.leaveType],
          startDate,
          endDate,
          `${member.leaveType} demo request`,
          daysCount,
          member.leaveType === "Unpaid leave" ? "unpaid" : "full_paid",
          member.leaveType === "Unpaid leave" ? 1 : 0,
          member.leaveStatus,
        );
      }

      if (!member.checkIn) continue;
      for (let day = 1; day <= todayDay; day += 1) {
        const date = `${currentMonth}-${String(day).padStart(2, "0")}`;
        if (!evaluateAttendanceDayPolicy(date, holidaysMap).isWorkingDay) continue;
        const isNoClockOut = member.employeeId.endsWith("9102") && day === todayDay
          || member.employeeId.endsWith("9106") && day === 5;
        const checkIn = localDateTimeToUtc(date, member.checkIn, "Asia/Kolkata").toISOString();
        const checkOut = isNoClockOut
          ? null
          : localDateTimeToUtc(date, member.checkOut, "Asia/Kolkata").toISOString();
        if (checkOut) {
          const minutes = workedMinutes(checkIn, checkOut, member.breakMinutes);
          insertAttendance.run(
            member.employeeRowId,
            date,
            checkIn,
            checkOut,
            minutes,
            member.breakMinutes,
          );
        } else {
          insertOpenAttendance.run(
            member.employeeRowId,
            date,
            checkIn,
            member.breakMinutes,
          );
        }
      }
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
  console.log(`10 demo people profiles ready in the isolated database: ${demoMembers.length}`);
  console.log("These demo credentials are local-only. Never use or deploy them in production.");
} finally {
  db.close();
}
