-- Migration: Create bed_assignments table
-- Purpose: Store history of bed assignments to patients

CREATE TABLE IF NOT EXISTS bed_assignments (
  id VARCHAR(100) PRIMARY KEY,
  bed_id VARCHAR(100) NOT NULL,
  patient_id VARCHAR(100) NOT NULL,
  admission_id VARCHAR(100) NOT NULL,
  check_in TIMESTAMP NOT NULL,
  check_out TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  FOREIGN KEY (bed_id) REFERENCES beds(id) ON DELETE CASCADE,
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE,
  INDEX idx_bed_active (bed_id, check_out),
  INDEX idx_patient_assignments (patient_id),
  INDEX idx_check_in (check_in),
  INDEX idx_check_out (check_out)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
