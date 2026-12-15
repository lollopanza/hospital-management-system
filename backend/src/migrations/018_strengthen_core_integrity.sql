-- Core invariants and removal of duplicated occupancy semantics.

UPDATE patients SET fiscal_code = UPPER(TRIM(fiscal_code));

-- Legacy data sometimes kept multiple open assignments after a transfer.
-- Keep the newest one open and close each older row when the next assignment began.
UPDATE bed_assignments ba
JOIN (
  SELECT id,
         LEAD(check_in) OVER (PARTITION BY patient_id ORDER BY check_in, id) AS inferred_check_out
  FROM bed_assignments
  WHERE check_out IS NULL
) repair ON repair.id = ba.id
SET ba.check_out = repair.inferred_check_out,
    ba.released_date = COALESCE(ba.released_date, repair.inferred_check_out),
    ba.updated_at = CURRENT_TIMESTAMP
WHERE repair.inferred_check_out IS NOT NULL;

-- Old date-only discharges were stored at midnight. Preserve the known date
-- while preventing a negative stay duration.
UPDATE admissions
SET discharge_date = admission_date
WHERE discharge_date < admission_date
  AND DATE(discharge_date) = DATE(admission_date);

ALTER TABLE patients
  ADD UNIQUE KEY ux_patients_fiscal_code (fiscal_code);

ALTER TABLE admissions
  ADD COLUMN active_patient_id INT
    GENERATED ALWAYS AS (CASE WHEN status = 'active' THEN patient_id ELSE NULL END) STORED,
  ADD UNIQUE KEY ux_admissions_one_active_per_patient (active_patient_id),
  ADD INDEX idx_admissions_ward_status_date (ward_id, status, admission_date),
  ADD INDEX idx_admissions_patient_status_date (patient_id, status, admission_date),
  ADD CONSTRAINT chk_admissions_dates
    CHECK (discharge_date IS NULL OR discharge_date >= admission_date);

ALTER TABLE bed_assignments
  ADD COLUMN current_bed_id INT
    GENERATED ALWAYS AS (CASE WHEN check_out IS NULL THEN bed_id ELSE NULL END) STORED,
  ADD COLUMN current_patient_id INT
    GENERATED ALWAYS AS (CASE WHEN check_out IS NULL THEN patient_id ELSE NULL END) STORED,
  ADD COLUMN current_admission_id INT
    GENERATED ALWAYS AS (CASE WHEN check_out IS NULL THEN admission_id ELSE NULL END) STORED,
  ADD UNIQUE KEY ux_bed_assignments_current_bed (current_bed_id),
  ADD UNIQUE KEY ux_bed_assignments_current_patient (current_patient_id),
  ADD UNIQUE KEY ux_bed_assignments_current_admission (current_admission_id),
  ADD INDEX idx_bed_assignments_bed_checkout (bed_id, check_out),
  ADD INDEX idx_bed_assignments_patient_checkout (patient_id, check_out),
  ADD CONSTRAINT chk_bed_assignment_dates
    CHECK (check_out IS NULL OR check_out >= check_in);

ALTER TABLE beds
  ADD COLUMN operational_status ENUM('active', 'maintenance', 'out_of_service', 'sanitizing')
    NOT NULL DEFAULT 'active' AFTER status;

UPDATE beds
SET operational_status = CASE WHEN status = 'maintenance' THEN 'maintenance' ELSE 'active' END;

ALTER TABLE wards
  ADD COLUMN authorized_capacity INT NULL AFTER capacity;

UPDATE wards SET authorized_capacity = capacity WHERE authorized_capacity IS NULL;

ALTER TABLE wards
  MODIFY COLUMN authorized_capacity INT NOT NULL DEFAULT 5;
