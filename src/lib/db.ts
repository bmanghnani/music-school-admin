import "server-only";
import mysql, { type Pool, type ResultSetHeader, type RowDataPacket } from "mysql2/promise";
import bcrypt from "bcryptjs";

declare global {
  var __msPool: Pool | undefined;
  var __msSchemaReady: Promise<void> | undefined;
}

function getPool(): Pool {
  if (!global.__msPool) {
    global.__msPool = mysql.createPool({
      host: process.env.DB_HOST || "127.0.0.1",
      port: Number(process.env.DB_PORT || 3306),
      user: process.env.DB_USER || "root",
      password: process.env.DB_PASSWORD || "",
      database: process.env.DB_NAME || "musicschool",
      connectionLimit: 5,
      dateStrings: true,
      timezone: "+05:30",
      charset: "utf8mb4",
    });
  }
  return global.__msPool;
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(190) NOT NULL UNIQUE,
    password_hash VARCHAR(100) NOT NULL,
    role ENUM('admin','staff') NOT NULL DEFAULT 'staff',
    active TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS instruments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(80) NOT NULL UNIQUE,
    default_fee INT NULL,
    active TINYINT(1) NOT NULL DEFAULT 1
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS teachers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    phone VARCHAR(30) NULL,
    email VARCHAR(190) NULL,
    instruments VARCHAR(255) NULL,
    notes TEXT NULL,
    active TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS students (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    phone VARCHAR(30) NULL,
    guardian_name VARCHAR(120) NULL,
    email VARCHAR(190) NULL,
    joined_on DATE NULL,
    monthly_fee INT NULL,
    notes TEXT NULL,
    active TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_students_name (name)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS schedules (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    teacher_id INT NOT NULL,
    instrument_id INT NOT NULL,
    weekday TINYINT NOT NULL,
    start_time TIME NOT NULL,
    duration_min SMALLINT NOT NULL DEFAULT 60,
    start_date DATE NOT NULL,
    end_date DATE NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES students(id),
    FOREIGN KEY (teacher_id) REFERENCES teachers(id),
    FOREIGN KEY (instrument_id) REFERENCES instruments(id),
    INDEX idx_sched_weekday (weekday)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS classes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    schedule_id INT NULL,
    student_id INT NOT NULL,
    instrument_id INT NOT NULL,
    scheduled_teacher_id INT NOT NULL,
    actual_teacher_id INT NULL,
    class_date DATE NOT NULL,
    start_time TIME NOT NULL,
    duration_min SMALLINT NOT NULL DEFAULT 60,
    status ENUM('scheduled','taken','student_absent','cancelled') NOT NULL DEFAULT 'scheduled',
    notes VARCHAR(255) NULL,
    marked_by INT NULL,
    marked_at DATETIME NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_sched_date (schedule_id, class_date),
    INDEX idx_classes_date (class_date),
    INDEX idx_classes_actual (actual_teacher_id, class_date),
    FOREIGN KEY (schedule_id) REFERENCES schedules(id) ON DELETE SET NULL,
    FOREIGN KEY (student_id) REFERENCES students(id),
    FOREIGN KEY (instrument_id) REFERENCES instruments(id),
    FOREIGN KEY (scheduled_teacher_id) REFERENCES teachers(id),
    FOREIGN KEY (actual_teacher_id) REFERENCES teachers(id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS fee_payments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    month CHAR(7) NOT NULL,
    amount INT NOT NULL,
    paid_on DATE NOT NULL,
    mode ENUM('cash','upi','card','bank','other') NOT NULL DEFAULT 'cash',
    reference VARCHAR(120) NULL,
    notes VARCHAR(255) NULL,
    recorded_by INT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_fee_month (month, student_id),
    FOREIGN KEY (student_id) REFERENCES students(id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS teacher_attendance (
    id INT AUTO_INCREMENT PRIMARY KEY,
    teacher_id INT NOT NULL,
    att_date DATE NOT NULL,
    status ENUM('present','half_day','absent','leave') NOT NULL,
    check_in TIME NULL,
    check_out TIME NULL,
    notes VARCHAR(255) NULL,
    marked_by INT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_teacher_day (teacher_id, att_date),
    INDEX idx_att_date (att_date),
    FOREIGN KEY (teacher_id) REFERENCES teachers(id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS leads (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    phone VARCHAR(30) NULL,
    email VARCHAR(190) NULL,
    guardian_name VARCHAR(120) NULL,
    age VARCHAR(20) NULL,
    instruments VARCHAR(255) NULL,
    source ENUM('walk_in','phone','website','instagram','facebook','google','referral','other') NOT NULL DEFAULT 'walk_in',
    preferred_time VARCHAR(120) NULL,
    status ENUM('new','contacted','demo_scheduled','demo_done','enrolled','lost') NOT NULL DEFAULT 'new',
    lost_reason VARCHAR(255) NULL,
    demo_at DATETIME NULL,
    follow_up_on DATE NULL,
    owner_id INT NULL,
    created_by INT NULL,
    student_id INT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_leads_status (status),
    INDEX idx_leads_follow (follow_up_on),
    INDEX idx_leads_phone (phone),
    FOREIGN KEY (owner_id) REFERENCES users(id),
    FOREIGN KEY (created_by) REFERENCES users(id),
    FOREIGN KEY (student_id) REFERENCES students(id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS lead_notes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    lead_id INT NOT NULL,
    user_id INT NULL,
    body TEXT NOT NULL,
    is_system TINYINT(1) NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_notes_lead (lead_id),
    FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
];

const DEFAULT_INSTRUMENTS = ["Guitar", "Keyboard", "Piano", "Drums", "Vocals", "Violin", "Tabla", "Flute", "Ukulele"];

// Columns added after the first release. Works on both MySQL and MariaDB.
const ADDED_COLUMNS: [table: string, column: string, ddl: string][] = [
  ["students", "fee_type", "ENUM('monthly','per_class') NOT NULL DEFAULT 'monthly' AFTER joined_on"],
  ["students", "class_fee", "INT NULL AFTER monthly_fee"],
  ["instruments", "class_fee", "INT NULL AFTER default_fee"],
  ["leads", "demo_teacher_id", "INT NULL AFTER demo_at"],
  ["leads", "demo_outcome", "ENUM('attended','no_show') NULL AFTER demo_teacher_id"],
  ["leads", "demo_level", "ENUM('beginner','intermediate','advanced') NULL AFTER demo_outcome"],
  ["leads", "demo_interest", "ENUM('hot','warm','cold') NULL AFTER demo_level"],
  ["leads", "demo_feedback", "TEXT NULL AFTER demo_interest"],
  ["teachers", "employment", "ENUM('full_time','part_time') NOT NULL DEFAULT 'part_time' AFTER instruments"],
];

async function setupSchema() {
  const pool = getPool();
  for (const stmt of SCHEMA) await pool.query(stmt);
  for (const [table, column, ddl] of ADDED_COLUMNS) {
    const [rows] = await pool.query<RowDataPacket[]>(
      "SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?",
      [table, column],
    );
    if (rows.length === 0) await pool.query(`ALTER TABLE ${table} ADD COLUMN ${column} ${ddl}`);
  }
  // One-off data changes, each applied once (tracked in app_meta).
  await pool.query("CREATE TABLE IF NOT EXISTS app_meta (k VARCHAR(64) PRIMARY KEY, v VARCHAR(255) NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
  const [done] = await pool.query<RowDataPacket[]>("SELECT k FROM app_meta");
  const applied = new Set(done.map((r) => r.k as string));
  if (!applied.has("add_diploma_subjects")) {
    await pool.query("INSERT IGNORE INTO instruments (name) VALUES ('Diploma'), ('Part Time Diploma')");
    await pool.query("INSERT INTO app_meta (k) VALUES ('add_diploma_subjects')");
  }
  const [inst] = await pool.query<RowDataPacket[]>("SELECT COUNT(*) AS n FROM instruments");
  if (Number(inst[0].n) === 0) {
    await pool.query("INSERT INTO instruments (name, default_fee) VALUES ?", [DEFAULT_INSTRUMENTS.map((n) => [n, 3500])]);
  }
  const [users] = await pool.query<RowDataPacket[]>("SELECT COUNT(*) AS n FROM users");
  if (Number(users[0].n) === 0) {
    const email = (process.env.ADMIN_EMAIL || "admin@school.local").toLowerCase();
    const password = process.env.ADMIN_PASSWORD || "changeme123";
    const hash = await bcrypt.hash(password, 10);
    await pool.query("INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'admin')", [
      process.env.ADMIN_NAME || "Admin",
      email,
      hash,
    ]);
  }
}

async function ready() {
  if (!global.__msSchemaReady) {
    global.__msSchemaReady = setupSchema().catch((e) => {
      global.__msSchemaReady = undefined;
      throw e;
    });
  }
  return global.__msSchemaReady;
}

type Param = string | number | boolean | null | Date | Param[] | Param[][];

export async function query<T = RowDataPacket>(sql: string, params: Param[] = []): Promise<T[]> {
  await ready();
  const [rows] = await getPool().query<RowDataPacket[]>(sql, params);
  return rows as unknown as T[];
}

export async function queryOne<T = RowDataPacket>(sql: string, params: Param[] = []): Promise<T | null> {
  const rows = await query<T>(sql, params);
  return rows[0] ?? null;
}

export async function execute(sql: string, params: Param[] = []): Promise<ResultSetHeader> {
  await ready();
  const [res] = await getPool().query<ResultSetHeader>(sql, params);
  return res;
}
