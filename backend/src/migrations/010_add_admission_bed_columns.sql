-- Migration 010: Add missing columns needed by current backend code

ALTER TABLE admissions
  ADD COLUMN IF NOT EXISTS notes TEXT NULL AFTER diagnosis,
  ADD COLUMN IF NOT EXISTS discharge_outcome ENUM('discharged_home', 'transferred_facility', 'deceased') NULL AFTER discharge_date;

ALTER TABLE beds
  ADD COLUMN IF NOT EXISTS floor INT DEFAULT NULL AFTER ward_id,
  ADD COLUMN IF NOT EXISTS room VARCHAR(50) DEFAULT NULL AFTER floor;

ALTER TABLE bed_assignments
  ADD COLUMN IF NOT EXISTS check_in DATETIME DEFAULT CURRENT_TIMESTAMP AFTER admission_id,
  ADD COLUMN IF NOT EXISTS check_out DATETIME DEFAULT NULL AFTER assigned_date;
