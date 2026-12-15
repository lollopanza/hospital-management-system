CREATE TABLE IF NOT EXISTS exam_types (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL UNIQUE,
  description VARCHAR(500),
  cost DECIMAL(10, 2) NOT NULL,
  execution_time_minutes INT NOT NULL DEFAULT 30,
  reference_values_min DECIMAL(10, 2),
  reference_values_max DECIMAL(10, 2),
  unit VARCHAR(50),
  normal_range VARCHAR(100),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  INDEX idx_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Align installations created by older versions of migration 003.
ALTER TABLE exam_types
  ADD COLUMN IF NOT EXISTS reference_values_min DECIMAL(10, 2) NULL AFTER execution_time_minutes,
  ADD COLUMN IF NOT EXISTS reference_values_max DECIMAL(10, 2) NULL AFTER reference_values_min,
  ADD COLUMN IF NOT EXISTS normal_range VARCHAR(100) NULL AFTER unit;

CREATE TABLE IF NOT EXISTS exam_requests (
  id INT AUTO_INCREMENT PRIMARY KEY,
  patient_id INT NOT NULL,
  exam_type_id INT NOT NULL,
  requested_by INT NOT NULL,
  request_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  linked_visit_id INT,
  linked_admission_id INT,
  status ENUM('pending', 'in_progress', 'completed', 'cancelled') DEFAULT 'pending',
  notes VARCHAR(500),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE RESTRICT,
  FOREIGN KEY (exam_type_id) REFERENCES exam_types(id) ON DELETE RESTRICT,
  FOREIGN KEY (requested_by) REFERENCES doctors(id) ON DELETE RESTRICT,
  FOREIGN KEY (linked_visit_id) REFERENCES visits(id) ON DELETE SET NULL,
  FOREIGN KEY (linked_admission_id) REFERENCES admissions(id) ON DELETE SET NULL,
  
  INDEX idx_patient_id (patient_id),
  INDEX idx_exam_type_id (exam_type_id),
  INDEX idx_status (status),
  INDEX idx_request_date (request_date),
  INDEX idx_linked_visit (linked_visit_id),
  INDEX idx_linked_admission (linked_admission_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS exam_results (
  id INT AUTO_INCREMENT PRIMARY KEY,
  request_id INT NOT NULL UNIQUE,
  executed_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  value VARCHAR(100) NOT NULL,
  interpretation ENUM('normal', 'abnormal_high', 'abnormal_low', 'critical') DEFAULT 'normal',
  notes VARCHAR(500),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  FOREIGN KEY (request_id) REFERENCES exam_requests(id) ON DELETE CASCADE,
  
  INDEX idx_request_id (request_id),
  INDEX idx_executed_date (executed_date),
  INDEX idx_interpretation (interpretation)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
