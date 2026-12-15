-- Structured history entries are identified by the patient and the instant
-- at which the entry was recorded. Microsecond precision permits rapid
-- consecutive entries for the same patient.
ALTER TABLE patient_allergies
  DROP PRIMARY KEY,
  DROP COLUMN id,
  MODIFY COLUMN created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  ADD PRIMARY KEY (patient_id, created_at);

ALTER TABLE patient_conditions
  DROP PRIMARY KEY,
  DROP COLUMN id,
  MODIFY COLUMN created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  ADD PRIMARY KEY (patient_id, created_at);

ALTER TABLE patient_medications
  DROP PRIMARY KEY,
  DROP COLUMN id,
  MODIFY COLUMN created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  ADD PRIMARY KEY (patient_id, created_at);

ALTER TABLE patient_procedures
  DROP PRIMARY KEY,
  DROP COLUMN id,
  MODIFY COLUMN created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  ADD PRIMARY KEY (patient_id, created_at);
