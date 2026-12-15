-- Migration: Create admissions table
-- Purpose: Store patient admissions/ricoveri

CREATE TABLE IF NOT EXISTS admissions (
  id VARCHAR(100) PRIMARY KEY,
  patient_id VARCHAR(100) NOT NULL,
  doctor_id VARCHAR(100) NOT NULL,
  ward_id VARCHAR(100) NOT NULL,
  reason VARCHAR(500) NOT NULL,
  diagnosis VARCHAR(500),
  notes TEXT,
  status ENUM('active', 'transferred', 'discharged', 'deceased') NOT NULL DEFAULT 'active',
  admission_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  discharge_date TIMESTAMP NULL,
  discharge_outcome ENUM('discharged_home', 'transferred_facility', 'deceased') NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE,
  FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE RESTRICT,
  FOREIGN KEY (ward_id) REFERENCES wards(id) ON DELETE RESTRICT,
  INDEX idx_patient_status (patient_id, status),
  INDEX idx_ward_status (ward_id, status),
  INDEX idx_doctor (doctor_id),
  INDEX idx_admission_date (admission_date),
  INDEX idx_discharge_date (discharge_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
