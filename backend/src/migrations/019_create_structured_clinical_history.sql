CREATE TABLE IF NOT EXISTS clinical_notes (
  id INT PRIMARY KEY AUTO_INCREMENT,
  patient_id INT NOT NULL,
  note_type ENUM('anamnesis', 'progress', 'discharge', 'general') NOT NULL DEFAULT 'anamnesis',
  content TEXT NOT NULL,
  recorded_by_user_id INT NULL,
  recorded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE RESTRICT,
  FOREIGN KEY (recorded_by_user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_clinical_notes_patient_date (patient_id, recorded_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS patient_conditions (
  id INT PRIMARY KEY AUTO_INCREMENT,
  patient_id INT NOT NULL,
  condition_name VARCHAR(255) NOT NULL,
  condition_code VARCHAR(50) NULL,
  diagnosed_at DATE NULL,
  resolved_at DATE NULL,
  status ENUM('active', 'resolved', 'inactive') NOT NULL DEFAULT 'active',
  notes TEXT NULL,
  recorded_by_user_id INT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE RESTRICT,
  FOREIGN KEY (recorded_by_user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_patient_conditions_patient_status (patient_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS patient_allergies (
  id INT PRIMARY KEY AUTO_INCREMENT,
  patient_id INT NOT NULL,
  substance VARCHAR(255) NOT NULL,
  reaction VARCHAR(500) NULL,
  severity ENUM('mild', 'moderate', 'severe', 'critical', 'unknown') NOT NULL DEFAULT 'unknown',
  status ENUM('active', 'resolved', 'entered_in_error') NOT NULL DEFAULT 'active',
  recorded_by_user_id INT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE RESTRICT,
  FOREIGN KEY (recorded_by_user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_patient_allergies_patient_status (patient_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS patient_medications (
  id INT PRIMARY KEY AUTO_INCREMENT,
  patient_id INT NOT NULL,
  medication_name VARCHAR(255) NOT NULL,
  dosage VARCHAR(100) NULL,
  frequency VARCHAR(100) NULL,
  started_at DATE NULL,
  ended_at DATE NULL,
  status ENUM('active', 'completed', 'suspended') NOT NULL DEFAULT 'active',
  recorded_by_user_id INT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE RESTRICT,
  FOREIGN KEY (recorded_by_user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_patient_medications_patient_status (patient_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS patient_procedures (
  id INT PRIMARY KEY AUTO_INCREMENT,
  patient_id INT NOT NULL,
  procedure_name VARCHAR(255) NOT NULL,
  performed_at DATETIME NULL,
  doctor_id INT NULL,
  outcome VARCHAR(500) NULL,
  notes TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE RESTRICT,
  FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE SET NULL,
  INDEX idx_patient_procedures_patient_date (patient_id, performed_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO patient_conditions (patient_id, condition_name, notes)
SELECT patient_id, chronic_conditions, 'Migrated from anamnesises'
FROM anamnesises
WHERE NULLIF(TRIM(chronic_conditions), '') IS NOT NULL;

INSERT INTO patient_medications (patient_id, medication_name)
SELECT patient_id, medications
FROM anamnesises
WHERE NULLIF(TRIM(medications), '') IS NOT NULL;

INSERT INTO patient_procedures (patient_id, procedure_name, notes)
SELECT patient_id, surgeries, 'Migrated from anamnesises'
FROM anamnesises
WHERE NULLIF(TRIM(surgeries), '') IS NOT NULL;

INSERT INTO patient_allergies (patient_id, substance)
SELECT id, allergies
FROM patients
WHERE NULLIF(TRIM(allergies), '') IS NOT NULL;

INSERT INTO clinical_notes (patient_id, note_type, content, recorded_at)
SELECT patient_id, 'anamnesis', notes, COALESCE(updated_at, created_at)
FROM anamnesises
WHERE NULLIF(TRIM(notes), '') IS NOT NULL;
