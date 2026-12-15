CREATE TABLE IF NOT EXISTS admission_transfers (
  id INT PRIMARY KEY AUTO_INCREMENT,
  admission_id INT NOT NULL,
  from_ward_id INT NOT NULL,
  to_ward_id INT NOT NULL,
  from_bed_id INT NULL,
  to_bed_id INT NULL,
  transferred_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reason VARCHAR(500) NULL,
  authorized_by_user_id INT NULL,
  forced_without_bed BOOLEAN NOT NULL DEFAULT FALSE,
  operational_exception VARCHAR(500) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (admission_id) REFERENCES admissions(id) ON DELETE RESTRICT,
  FOREIGN KEY (from_ward_id) REFERENCES wards(id) ON DELETE RESTRICT,
  FOREIGN KEY (to_ward_id) REFERENCES wards(id) ON DELETE RESTRICT,
  FOREIGN KEY (from_bed_id) REFERENCES beds(id) ON DELETE SET NULL,
  FOREIGN KEY (to_bed_id) REFERENCES beds(id) ON DELETE SET NULL,
  FOREIGN KEY (authorized_by_user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_admission_transfers_admission_date (admission_id, transferred_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ward_head_assignments (
  id INT PRIMARY KEY AUTO_INCREMENT,
  ward_id INT NOT NULL,
  doctor_id INT NOT NULL,
  starts_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ends_at DATETIME NULL,
  appointed_by_user_id INT NULL,
  current_ward_id INT GENERATED ALWAYS AS (CASE WHEN ends_at IS NULL THEN ward_id ELSE NULL END) STORED,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (ward_id) REFERENCES wards(id) ON DELETE RESTRICT,
  FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE RESTRICT,
  FOREIGN KEY (appointed_by_user_id) REFERENCES users(id) ON DELETE SET NULL,
  UNIQUE KEY ux_ward_head_current (current_ward_id),
  INDEX idx_ward_head_history (ward_id, starts_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO ward_head_assignments (ward_id, doctor_id, starts_at)
SELECT id, head_doctor_id, created_at
FROM wards
WHERE head_doctor_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS audit_events (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  user_id INT NULL,
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(100) NOT NULL,
  entity_id VARCHAR(100) NOT NULL,
  occurred_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  old_values JSON NULL,
  new_values JSON NULL,
  ip_address VARCHAR(45) NULL,
  correlation_id VARCHAR(100) NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_audit_entity (entity_type, entity_id, occurred_at),
  INDEX idx_audit_user_date (user_id, occurred_at),
  INDEX idx_audit_correlation (correlation_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
