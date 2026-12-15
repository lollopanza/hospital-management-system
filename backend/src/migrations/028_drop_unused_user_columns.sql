ALTER TABLE appointments
  DROP COLUMN cancellation_reason,
  DROP COLUMN cancelled_at;

ALTER TABLE audit_events
  DROP INDEX idx_audit_correlation,
  DROP COLUMN ip_address,
  DROP COLUMN correlation_id;

ALTER TABLE beds
  DROP COLUMN floor,
  DROP COLUMN room;

ALTER TABLE bed_assignments
  DROP COLUMN notes;

ALTER TABLE exam_requests
  DROP FOREIGN KEY exam_requests_ibfk_5,
  DROP FOREIGN KEY fk_exam_requests_appointment,
  DROP FOREIGN KEY fk_exam_requests_encounter,
  DROP INDEX idx_linked_admission,
  DROP INDEX idx_exam_requests_appointment,
  DROP INDEX idx_exam_requests_encounter,
  DROP COLUMN appointment_id,
  DROP COLUMN clinical_encounter_id,
  DROP COLUMN linked_admission_id,
  DROP COLUMN clinical_question;

ALTER TABLE patient_conditions
  DROP COLUMN resolved_at;
