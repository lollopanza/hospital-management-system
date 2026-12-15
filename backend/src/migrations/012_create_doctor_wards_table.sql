-- Migration 012: Create doctor_wards association table (many-to-many)

CREATE TABLE IF NOT EXISTS doctor_wards (
  id INT PRIMARY KEY AUTO_INCREMENT,
  doctor_id INT NOT NULL,
  ward_id INT NOT NULL,
  hours_per_week INT DEFAULT 40,
  assigned_date DATETIME DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE CASCADE,
  FOREIGN KEY (ward_id) REFERENCES wards(id) ON DELETE CASCADE,
  
  UNIQUE KEY unique_doctor_ward (doctor_id, ward_id),
  INDEX idx_doctor_id (doctor_id),
  INDEX idx_ward_id (ward_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
