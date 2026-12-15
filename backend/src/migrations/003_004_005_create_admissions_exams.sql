-- Migration 004: Create admissions table
CREATE TABLE IF NOT EXISTS admissions (
  id INT PRIMARY KEY AUTO_INCREMENT,
  patient_id INT NOT NULL,
  doctor_id INT NOT NULL,
  ward_id INT NOT NULL,
  admission_date DATETIME NOT NULL,
  discharge_date DATETIME,
  reason TEXT NOT NULL,
  diagnosis VARCHAR(500),
  treatment_plan TEXT,
  status ENUM('active', 'discharged', 'transferred', 'cancelled') DEFAULT 'active',
  length_of_stay_days INT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE RESTRICT,
  FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE RESTRICT,
  FOREIGN KEY (ward_id) REFERENCES wards(id) ON DELETE RESTRICT,
  
  INDEX idx_patient_id (patient_id),
  INDEX idx_doctor_id (doctor_id),
  INDEX idx_ward_id (ward_id),
  INDEX idx_admission_date (admission_date),
  INDEX idx_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Migration 003: Create bed_assignments table
CREATE TABLE IF NOT EXISTS bed_assignments (
  id INT PRIMARY KEY AUTO_INCREMENT,
  bed_id INT NOT NULL,
  patient_id INT NOT NULL,
  admission_id INT,
  assigned_date DATETIME DEFAULT CURRENT_TIMESTAMP,
  released_date DATETIME,
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  FOREIGN KEY (bed_id) REFERENCES beds(id) ON DELETE RESTRICT,
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE RESTRICT,
  FOREIGN KEY (admission_id) REFERENCES admissions(id) ON DELETE SET NULL,
  
  INDEX idx_bed_id (bed_id),
  INDEX idx_patient_id (patient_id),
  INDEX idx_admission_id (admission_id),
  INDEX idx_assigned_date (assigned_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Migration 005: Create exam_types table
CREATE TABLE IF NOT EXISTS exam_types (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(255) NOT NULL UNIQUE,
  description VARCHAR(500),
  cost DECIMAL(10, 2) NOT NULL,
  execution_time_minutes INT NOT NULL DEFAULT 30,
  unit VARCHAR(50),
  reference_values_min DECIMAL(10, 2),
  reference_values_max DECIMAL(10, 2),
  normal_range VARCHAR(100),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  INDEX idx_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
