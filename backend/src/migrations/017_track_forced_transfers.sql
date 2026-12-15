-- Evidenzia i trasferimenti operativi completati senza un nuovo posto letto.
ALTER TABLE admissions
  ADD COLUMN IF NOT EXISTS transfer_without_bed BOOLEAN NOT NULL DEFAULT FALSE AFTER notes;

ALTER TABLE admissions
  ADD COLUMN IF NOT EXISTS operational_exception VARCHAR(500) NULL AFTER transfer_without_bed;
