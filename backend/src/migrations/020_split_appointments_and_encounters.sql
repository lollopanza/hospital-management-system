CREATE TABLE IF NOT EXISTS appointments (
  id INT PRIMARY KEY AUTO_INCREMENT,
  patient_id INT NOT NULL,
  doctor_id INT NOT NULL,
  starts_at DATETIME NOT NULL,
  ends_at DATETIME NOT NULL,
  reason VARCHAR(500) NOT NULL,
  status ENUM('scheduled', 'confirmed', 'completed', 'cancelled', 'no_show', 'rescheduled') NOT NULL DEFAULT 'scheduled',
  cancellation_reason VARCHAR(500) NULL,
  cancelled_at DATETIME NULL,
  active_slot_start DATETIME
    GENERATED ALWAYS AS (CASE WHEN status IN ('scheduled', 'confirmed') THEN starts_at ELSE NULL END) STORED,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE RESTRICT,
  FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE RESTRICT,
  UNIQUE KEY ux_appointments_active_doctor_slot (doctor_id, active_slot_start),
  INDEX idx_appointments_patient_start (patient_id, starts_at),
  INDEX idx_appointments_doctor_start (doctor_id, starts_at),
  CONSTRAINT chk_appointment_dates CHECK (ends_at > starts_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS clinical_encounters (
  id INT PRIMARY KEY AUTO_INCREMENT,
  appointment_id INT NULL UNIQUE,
  patient_id INT NOT NULL,
  doctor_id INT NOT NULL,
  occurred_at DATETIME NOT NULL,
  diagnosis VARCHAR(500) NULL,
  treatment VARCHAR(500) NULL,
  notes TEXT NULL,
  outcome ENUM('recovered', 'improved', 'unchanged', 'deteriorated', 'referred') NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE SET NULL,
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE RESTRICT,
  FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE RESTRICT,
  INDEX idx_encounters_patient_date (patient_id, occurred_at),
  INDEX idx_encounters_doctor_date (doctor_id, occurred_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO appointments (id, patient_id, doctor_id, starts_at, ends_at, reason, status, cancellation_reason, cancelled_at, created_at, updated_at)
SELECT id, patient_id, doctor_id,
       TIMESTAMP(visit_date, visit_time),
       DATE_ADD(TIMESTAMP(visit_date, visit_time), INTERVAL 30 MINUTE),
       reason, status,
       CASE WHEN status = 'cancelled' THEN notes ELSE NULL END,
       CASE WHEN status = 'cancelled' THEN updated_at ELSE NULL END,
       created_at, updated_at
FROM visits;

INSERT INTO clinical_encounters (appointment_id, patient_id, doctor_id, occurred_at, diagnosis, treatment, notes, outcome, created_at, updated_at)
SELECT id, patient_id, doctor_id, TIMESTAMP(visit_date, visit_time), diagnosis, treatment, notes, outcome, created_at, updated_at
FROM visits
WHERE status = 'completed' OR diagnosis IS NOT NULL OR treatment IS NOT NULL OR outcome IS NOT NULL;
