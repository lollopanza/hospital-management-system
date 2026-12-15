import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import mysql from 'mysql2/promise';
import * as bcrypt from 'bcryptjs';

/**
 * Migration Runner - Run from backend directory
 * Usage: npx ts-node src/migrations/run-migrations.ts
 */

const DB_CONFIG = {
  host: process.env.DB_HOST || '127.0.0.1',
  port: parseInt(process.env.DB_PORT || '3306', 10),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'hospital_db'
};

async function runMigrations() {
  let connection: mysql.Connection | null = null;

  try {
    // Connect to database
    connection = await mysql.createConnection(DB_CONFIG);
    console.log('✅ Connected to database');

    await connection.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        filename VARCHAR(255) PRIMARY KEY,
        checksum CHAR(64) NOT NULL,
        applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    const migrationsDir = path.join(__dirname);
    const files = fs.readdirSync(migrationsDir)
      .filter(file => file.match(/^\d+_.*\.sql$/))
      .sort();

    console.log(`\n📋 Found ${files.length} migration files\n`);

    // Run migrations
    for (const file of files) {
      const filePath = path.join(migrationsDir, file);
      const sql = fs.readFileSync(filePath, 'utf-8');
      const checksum = crypto.createHash('sha256').update(sql).digest('hex');

      const [appliedRows] = await connection.query<any[]>(
        'SELECT checksum FROM schema_migrations WHERE filename = ? LIMIT 1',
        [file]
      );

      if (appliedRows.length > 0) {
        if (appliedRows[0].checksum !== checksum) {
          throw new Error(
            `Migration ${file} was modified after it was applied. Create a new migration instead.`
          );
        }
        continue;
      }

      console.log(`▶ Running: ${file}`);

      const statements = sql.split(';')
        .map(stmt => stmt.trim())
        .filter(stmt => stmt.length > 0);

      for (const statement of statements) {
        try {
          await connection.query(statement);
        } catch (error: any) {
          if (
            error.code === 'ER_TABLE_EXISTS_ERROR' ||
            error.code === 'ER_DUP_FIELDNAME' ||
            error.code === 'ER_DUP_KEYNAME' ||
            (error.code === 'ER_CANT_CREATE_TABLE' && String(error.message).includes('errno: 121'))
          ) {
            // Table/column/index already exists, skip
            console.warn(`⚠️ Skipped existing schema object: ${error.message}`);
          } else {
            console.error(`Error executing statement:`, error.message);
            throw error;
          }
        }
      }

      await connection.query(
        'INSERT INTO schema_migrations (filename, checksum) VALUES (?, ?)',
        [file, checksum]
      );

      console.log(`✅ ${file}\n`);
    }

    if (process.env.SEED_DEMO_DATA === 'true') {
    // Insert demo users
    console.log('📝 Inserting demo users...\n');
      await insertDemoUsers(connection);

    console.log('📝 Inserting essential seed data...\n');
      await insertEssentialSeedData(connection);
    }

    console.log('\n✅ All migrations completed successfully!\n');
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  } finally {
    if (connection) {
      await connection.end();
    }
  }
}

async function insertDemoUsers(connection: mysql.Connection) {
  const demoUsers = [
    { email: 'admin@hospital.com', name: 'Admin', surname: 'Hospital', password: 'admin123', role: 'admin' },
    { email: 'director@hospital.com', name: 'Director', surname: 'Hospital', password: 'director123', role: 'director' },
    { email: 'head.doctor@hospital.com', name: 'Head', surname: 'Doctor', password: 'doctor123', role: 'head_doctor' },
    { email: 'doctor@hospital.com', name: 'Doctor', surname: 'Test', password: 'password123', role: 'doctor' },
    { email: 'nurse@hospital.com', name: 'Nurse', surname: 'Test', password: 'nurse123', role: 'nurse' },
    { email: 'receptionist@hospital.com', name: 'Receptionist', surname: 'Test', password: 'receptionist123', role: 'receptionist' }
  ];

  for (const user of demoUsers) {
    const passwordHash = await bcrypt.hash(user.password, 10);

    try {
      await connection.query(
        'INSERT IGNORE INTO users (email, name, surname, password_hash, role, status) VALUES (?, ?, ?, ?, ?, ?)',
        [user.email, user.name, user.surname, passwordHash, user.role, 'active']
      );
      console.log(`  ✅ ${user.email}`);
    } catch (error) {
      console.error(`  ❌ Failed to insert ${user.email}:`, error);
    }
  }
}

async function insertEssentialSeedData(connection: mysql.Connection) {
  const insertOrGetId = async (query: string, values: any[]) => {
    const [result] = await connection.query(query, values);
    return (result as any).insertId as number;
  };

  const specializations = [
    { name: 'General Practice', description: 'Primary care and family medicine.' },
    { name: 'Cardiology', description: 'Heart and cardiovascular system specialist.' },
    { name: 'Pediatrics', description: 'Children and adolescent healthcare specialist.' },
    { name: 'Radiology', description: 'Diagnostic imaging specialist.' }
  ];

  const specializationIds: Record<string, number> = {};
  for (const spec of specializations) {
    const id = await insertOrGetId(
      'INSERT INTO specializations (name, description) VALUES (?, ?) ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)',
      [spec.name, spec.description]
    );
    specializationIds[spec.name] = id;
    console.log(`  ✅ Specialization: ${spec.name}`);
  }

  const wards = [
    { name: 'Emergency', description: 'Emergency and urgent care ward.', floor: 1 },
    { name: 'Cardiology', description: 'Cardiology ward for cardiac patients.', floor: 2 },
    { name: 'Pediatrics', description: 'Pediatric ward for children.', floor: 3 }
  ];

  const wardIds: Record<string, number> = {};
  for (const ward of wards) {
    const id = await insertOrGetId(
      'INSERT INTO wards (name, description, floor) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)',
      [ward.name, ward.description, ward.floor]
    );
    wardIds[ward.name] = id;
    console.log(`  ✅ Ward: ${ward.name}`);
  }

  const beds = [
    { ward: 'Emergency', bed_number: 'E-01' },
    { ward: 'Emergency', bed_number: 'E-02' },
    { ward: 'Cardiology', bed_number: 'C-01' },
    { ward: 'Pediatrics', bed_number: 'P-01' }
  ];

  for (const bed of beds) {
    await connection.query(
      'INSERT IGNORE INTO beds (ward_id, bed_number) VALUES (?, ?)',
      [wardIds[bed.ward], bed.bed_number]
    );
    console.log(`  ✅ Bed: ${bed.bed_number} in ${bed.ward}`);
  }

  const doctors = [
    { name: 'Luca', email: 'luca.cardiology@hospital.com', phone: '3331000100', specialization: 'Cardiology', license_number: 'CARD-1234', office_location: 'Wing B, Room 210', is_available: true },
    { name: 'Anna', email: 'anna.pediatrics@hospital.com', phone: '3331000200', specialization: 'Pediatrics', license_number: 'PED-2345', office_location: 'Wing C, Room 310', is_available: true },
    { name: 'Marco', email: 'marco.general@hospital.com', phone: '3331000300', specialization: 'General Practice', license_number: 'GEN-3456', office_location: 'Wing A, Room 110', is_available: true },
    { name: 'Sara', email: 'sara.radiology@hospital.com', phone: '3331000400', specialization: 'Radiology', license_number: 'RAD-4567', office_location: 'Imaging Center, Room 5', is_available: true }
  ];

  const doctorIds: Record<string, number> = {};
  for (const doctor of doctors) {
    const id = await insertOrGetId(
      'INSERT INTO doctors (name, email, phone, specialization_id, license_number, office_location, is_available) VALUES (?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)',
      [doctor.name, doctor.email, doctor.phone, specializationIds[doctor.specialization], doctor.license_number, doctor.office_location, doctor.is_available ? 1 : 0]
    );
    doctorIds[doctor.name] = id;
    console.log(`  ✅ Doctor: ${doctor.name}`);
  }

  const patients = [
    { name: 'Giulia', surname: 'Rossi', email: 'giulia.rossi@example.com', phone: '3332000100', date_of_birth: '1990-04-12', gender: 'F', fiscal_code: 'RSSGLI90D52F205A', nationality: 'IT', status: 'Attivo', blood_type: 'A+', medical_history: 'Nessuna patologia significativa.', allergies: 'Penicillina', emergency_contact_name: 'Marco Rossi', emergency_contact_phone: '3332000111' },
    { name: 'Matteo', surname: 'Bianchi', email: 'matteo.bianchi@example.com', phone: '3332000200', date_of_birth: '1985-09-30', gender: 'M', fiscal_code: 'BNCHMT85P30F205B', nationality: 'IT', status: 'Attivo', blood_type: 'O-', medical_history: 'Ipertensione.', allergies: 'Nessuna', emergency_contact_name: 'Elena Bianchi', emergency_contact_phone: '3332000222' }
  ];

  const patientIds: Record<string, number> = {};
  for (const patient of patients) {
    const id = await insertOrGetId(
      'INSERT INTO patients (name, surname, email, phone, date_of_birth, gender, fiscal_code, nationality, status, blood_type, emergency_contact_name, emergency_contact_phone) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)',
      [patient.name, patient.surname, patient.email, patient.phone, patient.date_of_birth, patient.gender, patient.fiscal_code, patient.nationality, patient.status, patient.blood_type, patient.emergency_contact_name, patient.emergency_contact_phone]
    );
    patientIds[`${patient.name} ${patient.surname}`] = id;

    if (patient.medical_history) {
      await connection.query(
        `INSERT INTO clinical_notes (patient_id, note_type, content)
         SELECT ?, 'anamnesis', ?
         WHERE NOT EXISTS (
           SELECT 1 FROM clinical_notes WHERE patient_id = ? AND content = ?
         )`,
        [id, patient.medical_history, id, patient.medical_history]
      );
    }
    if (patient.allergies && patient.allergies.toLowerCase() !== 'nessuna') {
      await connection.query(
        `INSERT INTO patient_allergies (patient_id, substance)
         SELECT ?, ?
         WHERE NOT EXISTS (
           SELECT 1 FROM patient_allergies
           WHERE patient_id = ? AND substance = ? AND status = 'active'
         )`,
        [id, patient.allergies, id, patient.allergies]
      );
    }
    console.log(`  ✅ Patient: ${patient.name} ${patient.surname}`);
  }

  const examTypes = [
    { name: 'Blood Test', description: 'General blood panel for routine checks.', cost: 50.00, execution_time_minutes: 15, unit: 'ml', normal_range_min: '4.0', normal_range_max: '10.0' },
    { name: 'Chest X-ray', description: 'Radiological imaging of the thorax.', cost: 120.00, execution_time_minutes: 25, unit: 'image', normal_range_min: '', normal_range_max: '' },
    { name: 'ECG', description: 'Electrocardiogram for heart rhythm analysis.', cost: 80.00, execution_time_minutes: 20, unit: 'trace', normal_range_min: '', normal_range_max: '' },
    { name: 'Abdominal Ultrasound', description: 'Ultrasound imaging of abdominal organs.', cost: 140.00, execution_time_minutes: 30, unit: 'image', normal_range_min: '', normal_range_max: '' }
  ];

  for (const examType of examTypes) {
    await insertOrGetId(
      'INSERT INTO exam_types (name, description, cost, execution_time_minutes, unit, reference_values_min, reference_values_max) VALUES (?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)',
      [examType.name, examType.description, examType.cost, examType.execution_time_minutes, examType.unit, examType.normal_range_min || null, examType.normal_range_max || null]
    );
    console.log(`  ✅ Exam type: ${examType.name}`);
  }

  // Create one sample admission to provide initial active data.
  const [existingAdmission] = await connection.query(
    'SELECT id FROM admissions WHERE patient_id = ? AND doctor_id = ? AND ward_id = ? AND reason = ? LIMIT 1',
    [patientIds['Giulia Rossi'], doctorIds['Luca'], wardIds['Cardiology'], 'Chest pain']
  ) as any;

  if (!existingAdmission.length) {
    await connection.query(
      'INSERT INTO admissions (patient_id, doctor_id, ward_id, admission_date, reason, diagnosis, treatment_plan, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [patientIds['Giulia Rossi'], doctorIds['Luca'], wardIds['Cardiology'], '2026-06-01 09:00:00', 'Chest pain', 'Suspected angina', 'Cardiac monitoring and medication', 'active']
    );
    console.log('  ✅ Admission for Giulia Rossi');
  }

  const [existingVisit] = await connection.query(
    'SELECT id FROM appointments WHERE patient_id = ? AND doctor_id = ? AND starts_at = ? LIMIT 1',
    [patientIds['Matteo Bianchi'], doctorIds['Anna'], '2026-06-02 10:30:00']
  ) as any;

  if (!existingVisit.length) {
    await connection.query(
      `INSERT INTO appointments
         (patient_id, doctor_id, starts_at, ends_at, reason, status)
       VALUES (?, ?, ?, DATE_ADD(?, INTERVAL 30 MINUTE), ?, ?)`,
      [patientIds['Matteo Bianchi'], doctorIds['Anna'], '2026-06-02 10:30:00', '2026-06-02 10:30:00', 'Routine pediatric follow-up', 'scheduled']
    );
    console.log('  ✅ Visit for Matteo Bianchi');
  }
}

// Run migrations
runMigrations().then(() => process.exit(0)).catch(err => {
  console.error(err);
  process.exit(1);
});
