-- Final consolidation after the additive migrations 018-023.
-- A full backup is required before applying this migration.

-- Preserve clinical values that may have been written to legacy patient columns
-- after migration 019 was initially applied.
INSERT INTO clinical_notes (patient_id, note_type, content, recorded_at)
SELECT p.id, 'anamnesis', p.medical_history, p.updated_at
FROM patients p
WHERE NULLIF(TRIM(p.medical_history), '') IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM clinical_notes n
    WHERE n.patient_id = p.id AND n.content = p.medical_history
  );

INSERT INTO patient_allergies (patient_id, substance)
SELECT p.id, p.allergies
FROM patients p
WHERE NULLIF(TRIM(p.allergies), '') IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM patient_allergies a
    WHERE a.patient_id = p.id AND a.substance = p.allergies AND a.status = 'active'
  );

UPDATE exam_requests
SET appointment_id = linked_visit_id
WHERE appointment_id IS NULL AND linked_visit_id IS NOT NULL;

ALTER TABLE exam_requests
  DROP FOREIGN KEY exam_requests_ibfk_4,
  DROP INDEX idx_linked_visit,
  DROP COLUMN linked_visit_id;

ALTER TABLE bed_assignments
  DROP FOREIGN KEY bed_assignments_ibfk_2,
  DROP FOREIGN KEY bed_assignments_ibfk_3,
  DROP INDEX ux_bed_assignments_current_patient,
  DROP INDEX idx_bed_assignments_patient_checkout,
  DROP INDEX idx_patient_id,
  DROP INDEX idx_assigned_date,
  DROP COLUMN current_patient_id;

ALTER TABLE bed_assignments
  MODIFY COLUMN admission_id INT NOT NULL,
  ADD CONSTRAINT fk_bed_assignments_admission
    FOREIGN KEY (admission_id) REFERENCES admissions(id) ON DELETE RESTRICT;

ALTER TABLE bed_assignments
  DROP COLUMN patient_id,
  DROP COLUMN assigned_date,
  DROP COLUMN released_date;

ALTER TABLE beds DROP COLUMN status;

ALTER TABLE wards DROP COLUMN capacity;

ALTER TABLE admissions
  DROP COLUMN length_of_stay_days,
  DROP COLUMN transfer_without_bed,
  DROP COLUMN operational_exception;

ALTER TABLE patients
  DROP COLUMN medical_history,
  DROP COLUMN allergies;

ALTER TABLE doctor_wards
  DROP PRIMARY KEY,
  DROP COLUMN id,
  ADD PRIMARY KEY (doctor_id, ward_id);

ALTER TABLE doctor_wards DROP INDEX ux_doctor_ward;

DROP TABLE exam_results;
DROP TABLE anamnesises;
DROP TABLE visits;
