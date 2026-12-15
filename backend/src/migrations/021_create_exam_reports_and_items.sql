ALTER TABLE exam_requests
  ADD COLUMN appointment_id INT NULL AFTER linked_visit_id,
  ADD COLUMN clinical_encounter_id INT NULL AFTER appointment_id,
  ADD COLUMN priority ENUM('routine', 'urgent', 'stat') NOT NULL DEFAULT 'routine' AFTER status,
  ADD COLUMN clinical_question VARCHAR(1000) NULL AFTER priority,
  ADD CONSTRAINT fk_exam_requests_appointment FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE SET NULL,
  ADD CONSTRAINT fk_exam_requests_encounter FOREIGN KEY (clinical_encounter_id) REFERENCES clinical_encounters(id) ON DELETE SET NULL,
  ADD INDEX idx_exam_requests_appointment (appointment_id),
  ADD INDEX idx_exam_requests_encounter (clinical_encounter_id);

UPDATE exam_requests SET appointment_id = linked_visit_id WHERE appointment_id IS NULL;

CREATE TABLE IF NOT EXISTS exam_reports (
  id INT PRIMARY KEY AUTO_INCREMENT,
  exam_request_id INT NOT NULL UNIQUE,
  performed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  validated_at DATETIME NULL,
  performed_by_user_id INT NULL,
  validated_by_doctor_id INT NULL,
  conclusion TEXT NULL,
  status ENUM('draft', 'final', 'corrected') NOT NULL DEFAULT 'draft',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (exam_request_id) REFERENCES exam_requests(id) ON DELETE CASCADE,
  FOREIGN KEY (performed_by_user_id) REFERENCES users(id) ON DELETE SET NULL,
  FOREIGN KEY (validated_by_doctor_id) REFERENCES doctors(id) ON DELETE SET NULL,
  INDEX idx_exam_reports_performed_at (performed_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS exam_result_items (
  id INT PRIMARY KEY AUTO_INCREMENT,
  exam_report_id INT NOT NULL,
  analyte_code VARCHAR(100) NULL,
  analyte_name VARCHAR(255) NOT NULL,
  numeric_value DECIMAL(18,6) NULL,
  text_value VARCHAR(1000) NULL,
  unit VARCHAR(50) NULL,
  reference_min DECIMAL(18,6) NULL,
  reference_max DECIMAL(18,6) NULL,
  reference_text VARCHAR(255) NULL,
  abnormal_flag ENUM('normal', 'high', 'low', 'critical', 'unknown') NOT NULL DEFAULT 'unknown',
  notes VARCHAR(1000) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (exam_report_id) REFERENCES exam_reports(id) ON DELETE CASCADE,
  UNIQUE KEY ux_exam_result_item_analyte (exam_report_id, analyte_name),
  INDEX idx_exam_result_items_flag (abnormal_flag)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO exam_reports (id, exam_request_id, performed_at, conclusion, status, created_at, updated_at)
SELECT id, request_id, executed_date, notes, 'final', created_at, updated_at
FROM exam_results;

INSERT INTO exam_result_items (exam_report_id, analyte_name, text_value, abnormal_flag, notes, created_at, updated_at)
SELECT id, 'Result', value,
       CASE interpretation
         WHEN 'abnormal_high' THEN 'high'
         WHEN 'abnormal_low' THEN 'low'
         WHEN 'critical' THEN 'critical'
         ELSE 'normal'
       END,
       notes, created_at, updated_at
FROM exam_results;
