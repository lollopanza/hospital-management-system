-- Migration 013: Add head doctor relationship to wards

ALTER TABLE wards
  ADD COLUMN IF NOT EXISTS capacity INT NOT NULL DEFAULT 5;

ALTER TABLE wards
  ADD COLUMN IF NOT EXISTS head_doctor_id INT NULL;

ALTER TABLE wards
  ADD CONSTRAINT fk_wards_head_doctor
  FOREIGN KEY (head_doctor_id) REFERENCES doctors(id) ON DELETE SET NULL;
