-- University-project simplification: reuse appointment IDs for clinical encounters
-- and remove columns that duplicate authoritative historical timestamps/state.

-- clinical_encounter_id used to reference clinical_encounters.id. Preserve the
-- relationship while changing it to the corresponding appointment identifier.
ALTER TABLE exam_requests
  DROP FOREIGN KEY fk_exam_requests_encounter,
  DROP INDEX idx_exam_requests_encounter;

UPDATE exam_requests er
JOIN clinical_encounters ce ON ce.id = er.clinical_encounter_id
SET er.clinical_encounter_id = ce.appointment_id
WHERE er.clinical_encounter_id IS NOT NULL;

ALTER TABLE clinical_encounters
  DROP FOREIGN KEY clinical_encounters_ibfk_1,
  DROP FOREIGN KEY clinical_encounters_ibfk_2,
  DROP FOREIGN KEY clinical_encounters_ibfk_3,
  DROP INDEX appointment_id,
  DROP PRIMARY KEY,
  MODIFY appointment_id INT NOT NULL,
  DROP COLUMN id,
  DROP COLUMN patient_id,
  DROP COLUMN doctor_id,
  DROP COLUMN occurred_at,
  ADD PRIMARY KEY (appointment_id),
  ADD CONSTRAINT fk_clinical_encounters_appointment
    FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE CASCADE;

ALTER TABLE exam_requests
  ADD INDEX idx_exam_requests_encounter (clinical_encounter_id),
  ADD CONSTRAINT fk_exam_requests_encounter
    FOREIGN KEY (clinical_encounter_id) REFERENCES appointments(id) ON DELETE SET NULL;

-- Each report already has at most one row for a given analyte name.
ALTER TABLE exam_result_items
  DROP INDEX ux_exam_result_item_analyte,
  DROP PRIMARY KEY,
  DROP COLUMN id,
  ADD PRIMARY KEY (exam_report_id, analyte_name);

-- These timestamps represented the insertion time rather than a distinct
-- domain event and duplicated the authoritative timestamp beside them.
ALTER TABLE clinical_notes DROP COLUMN created_at;
ALTER TABLE admission_transfers DROP COLUMN created_at;
ALTER TABLE ward_head_assignments DROP COLUMN created_at;

-- The current head is derived from the open historical assignment.
ALTER TABLE wards
  DROP FOREIGN KEY FK_doctor_id,
  DROP FOREIGN KEY fk_wards_head_doctor,
  DROP INDEX fk_wards_head_doctor,
  DROP COLUMN head_doctor_id;
