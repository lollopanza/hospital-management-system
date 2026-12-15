-- Demo data for the university project.
-- Only user-editable fields that are currently empty are populated. Technical
-- identifiers, generated columns and meaningful existing values are preserved.

UPDATE patients
SET email = CASE WHEN email IS NULL OR email = '' THEN CONCAT('paziente', id, '@hospital-demo.test') ELSE email END,
    phone = CASE WHEN phone IS NULL OR phone = '' THEN CONCAT('32055', LPAD(id, 5, '0')) ELSE phone END,
    blood_type = CASE WHEN blood_type IS NULL OR blood_type = '' THEN ELT(MOD(id, 8) + 1, 'O+', 'A+', 'B+', 'AB+', 'O-', 'A-', 'B-', 'AB-') ELSE blood_type END,
    emergency_contact_name = CASE WHEN emergency_contact_name IS NULL OR emergency_contact_name = '' THEN CONCAT('Contatto demo paziente ', id) ELSE emergency_contact_name END,
    emergency_contact_phone = CASE WHEN emergency_contact_phone IS NULL THEN 320000000 + id ELSE emergency_contact_phone END
WHERE deleted_at IS NULL;

UPDATE doctors
SET phone = CASE WHEN phone IS NULL OR phone = '' THEN CONCAT('33144', LPAD(id, 5, '0')) ELSE phone END,
    license_number = CASE WHEN license_number IS NULL OR license_number = '' THEN CONCAT('MED-DEMO-', LPAD(id, 5, '0')) ELSE license_number END,
    office_location = CASE WHEN office_location IS NULL OR office_location = '' THEN CONCAT('Ambulatorio ', MOD(id, 12) + 1) ELSE office_location END;

UPDATE wards
SET description = CASE
      WHEN description IS NULL OR description = '' THEN CONCAT('Reparto di ', name, ' - descrizione dimostrativa.')
      ELSE description
    END,
    floor = CASE WHEN floor IS NULL THEN MOD(id, 4) + 1 ELSE floor END;

UPDATE exam_types
SET normal_range = CASE
      WHEN normal_range IS NOT NULL AND normal_range <> '' THEN normal_range
      WHEN LOWER(name) LIKE '%blood%' THEN 'Valori dipendenti dall’analita'
      WHEN LOWER(name) LIKE '%ega%' THEN 'pH 7.35-7.45, PaO2 80-100 mmHg'
      ELSE 'Nessuna alterazione significativa'
    END,
    reference_values_min = CASE
      WHEN reference_values_min IS NOT NULL THEN reference_values_min
      WHEN LOWER(name) LIKE '%ega%' THEN 7.35
      ELSE reference_values_min
    END,
    reference_values_max = CASE
      WHEN reference_values_max IS NOT NULL THEN reference_values_max
      WHEN LOWER(name) LIKE '%ega%' THEN 7.45
      ELSE reference_values_max
    END;

UPDATE patient_allergies
SET reaction = CASE
      WHEN reaction IS NOT NULL AND reaction <> '' THEN reaction
      WHEN LOWER(substance) LIKE '%penicill%' THEN 'Orticaria e prurito'
      WHEN LOWER(substance) = 'nessuna' OR LOWER(substance) = 'no' THEN 'Nessuna reazione documentata'
      ELSE 'Reazione cutanea riferita dal paziente'
    END,
    severity = CASE
      WHEN severity <> 'unknown' THEN severity
      WHEN LOWER(substance) LIKE '%penicill%' THEN 'moderate'
      ELSE 'mild'
    END,
    recorded_by_user_id = COALESCE(recorded_by_user_id, (SELECT id FROM users ORDER BY id LIMIT 1));

UPDATE patient_conditions
SET condition_code = CASE
      WHEN condition_code IS NOT NULL AND condition_code <> '' THEN condition_code
      WHEN LOWER(condition_name) LIKE '%ipertrofia%' THEN 'I51.7'
      WHEN LOWER(condition_name) LIKE '%colesterolo%' THEN 'E78.0'
      ELSE CONCAT('DEMO-', LPAD(id, 3, '0'))
    END,
    diagnosed_at = COALESCE(diagnosed_at, DATE_ADD('2018-01-01', INTERVAL id YEAR)),
    notes = CASE WHEN notes IS NULL OR notes = '' THEN 'Condizione clinica monitorata durante i controlli periodici.' ELSE notes END,
    recorded_by_user_id = COALESCE(recorded_by_user_id, (SELECT id FROM users ORDER BY id LIMIT 1));

UPDATE patient_medications
SET dosage = CASE
      WHEN dosage IS NOT NULL AND dosage <> '' THEN dosage
      WHEN LOWER(medication_name) LIKE '%statin%' THEN '20 mg'
      WHEN LOWER(medication_name) LIKE '%vasopress%' THEN '5 UI'
      ELSE '1 compressa'
    END,
    frequency = CASE WHEN frequency IS NULL OR frequency = '' THEN 'Una volta al giorno' ELSE frequency END,
    started_at = COALESCE(started_at, DATE_ADD('2023-01-15', INTERVAL id MONTH)),
    recorded_by_user_id = COALESCE(recorded_by_user_id, (SELECT id FROM users ORDER BY id LIMIT 1));

UPDATE patient_procedures
SET performed_at = COALESCE(performed_at, DATE_ADD('2022-02-10 09:00:00', INTERVAL id MONTH)),
    doctor_id = COALESCE(doctor_id, (SELECT id FROM doctors ORDER BY id LIMIT 1)),
    outcome = CASE WHEN outcome IS NULL OR outcome = '' THEN 'Procedura completata senza complicazioni' ELSE outcome END,
    notes = CASE WHEN notes IS NULL OR notes = '' THEN 'Decorso post-procedura regolare.' ELSE notes END;

UPDATE clinical_notes
SET recorded_by_user_id = COALESCE(recorded_by_user_id, (SELECT id FROM users ORDER BY id LIMIT 1));

UPDATE clinical_encounters
SET diagnosis = CASE WHEN diagnosis IS NULL OR diagnosis = '' THEN 'Valutazione clinica generale' ELSE diagnosis END,
    treatment = CASE WHEN treatment IS NULL OR treatment = '' THEN 'Controllo e follow-up programmato' ELSE treatment END,
    notes = CASE WHEN notes IS NULL OR notes = '' THEN 'Visita dimostrativa completata.' ELSE notes END,
    outcome = COALESCE(outcome, 'improved');

UPDATE ward_head_assignments
SET appointed_by_user_id = COALESCE(appointed_by_user_id, (SELECT id FROM users ORDER BY id LIMIT 1));

UPDATE admission_transfers
SET reason = CASE WHEN reason IS NULL OR reason = '' THEN 'Trasferimento per continuità assistenziale' ELSE reason END,
    authorized_by_user_id = COALESCE(authorized_by_user_id, (SELECT id FROM users ORDER BY id LIMIT 1));

UPDATE exam_reports r
JOIN exam_requests er ON er.id = r.exam_request_id
LEFT JOIN doctors d ON d.id = er.requested_by
SET r.performed_by_user_id = COALESCE(r.performed_by_user_id, d.user_id, (SELECT id FROM users ORDER BY id LIMIT 1)),
    r.validated_by_doctor_id = COALESCE(r.validated_by_doctor_id, er.requested_by),
    r.conclusion = CASE WHEN r.conclusion IS NULL OR r.conclusion = '' THEN 'Referto dimostrativo completato.' ELSE r.conclusion END,
    r.validated_at = COALESCE(r.validated_at, r.performed_at);

UPDATE exam_result_items i
JOIN exam_reports r ON r.id = i.exam_report_id
JOIN exam_requests er ON er.id = r.exam_request_id
JOIN exam_types et ON et.id = er.exam_type_id
SET i.analyte_code = CASE WHEN i.analyte_code IS NULL OR i.analyte_code = '' THEN CONCAT('AN-', LPAD(i.exam_report_id, 4, '0')) ELSE i.analyte_code END,
    i.numeric_value = CASE
      WHEN i.numeric_value IS NOT NULL THEN i.numeric_value
      WHEN LOWER(et.name) LIKE '%blood%' THEN 2000 + i.exam_report_id * 10
      WHEN LOWER(et.name) LIKE '%ega%' THEN 7.40
      WHEN LOWER(et.name) LIKE '%ecg%' THEN 72
      ELSE i.numeric_value
    END,
    i.unit = CASE
      WHEN i.unit IS NOT NULL AND i.unit <> '' THEN i.unit
      WHEN LOWER(et.name) LIKE '%blood%' THEN 'cellule/µL'
      WHEN LOWER(et.name) LIKE '%ega%' THEN 'pH'
      WHEN LOWER(et.name) LIKE '%ecg%' THEN 'bpm'
      ELSE 'N/A'
    END,
    i.reference_min = CASE
      WHEN i.reference_min IS NOT NULL THEN i.reference_min
      WHEN LOWER(et.name) LIKE '%blood%' THEN 1000
      WHEN LOWER(et.name) LIKE '%ega%' THEN 7.35
      WHEN LOWER(et.name) LIKE '%ecg%' THEN 60
      ELSE i.reference_min
    END,
    i.reference_max = CASE
      WHEN i.reference_max IS NOT NULL THEN i.reference_max
      WHEN LOWER(et.name) LIKE '%blood%' THEN 4800
      WHEN LOWER(et.name) LIKE '%ega%' THEN 7.45
      WHEN LOWER(et.name) LIKE '%ecg%' THEN 100
      ELSE i.reference_max
    END,
    i.reference_text = CASE
      WHEN i.reference_text IS NOT NULL AND i.reference_text <> '' THEN i.reference_text
      WHEN LOWER(et.name) LIKE '%blood%' THEN 'Intervallo indicativo per il parametro demo'
      WHEN LOWER(et.name) LIKE '%ega%' THEN 'pH arterioso 7.35-7.45'
      WHEN LOWER(et.name) LIKE '%ecg%' THEN 'Ritmo a riposo 60-100 bpm'
      ELSE 'Nessuna alterazione significativa'
    END,
    i.notes = CASE WHEN i.notes IS NULL OR i.notes = '' THEN 'Valore dimostrativo modificabile dall’utente.' ELSE i.notes END;
