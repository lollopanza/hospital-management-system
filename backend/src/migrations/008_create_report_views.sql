-- Ward Occupancy Real-time View
-- Shows current occupancy status per ward
CREATE VIEW IF NOT EXISTS v_ward_occupancy AS
SELECT 
  w.id,
  w.name,
  COUNT(b.id) as total_beds,
  SUM(CASE WHEN b.status = 'occupied' THEN 1 ELSE 0 END) as occupied_beds,
  COUNT(b.id) - SUM(CASE WHEN b.status = 'occupied' THEN 1 ELSE 0 END) as available_beds,
  ROUND((SUM(CASE WHEN b.status = 'occupied' THEN 1 ELSE 0 END) / COUNT(b.id)) * 100, 2) as occupancy_percentage
FROM wards w
LEFT JOIN beds b ON w.id = b.ward_id
GROUP BY w.id, w.name;

-- Active Admissions by Ward
-- Shows current active admissions per ward
CREATE VIEW IF NOT EXISTS v_active_admissions_by_ward AS
SELECT 
  w.id as ward_id,
  w.name as ward_name,
  COUNT(a.id) as active_admissions,
  GROUP_CONCAT(p.name SEPARATOR ', ') as patient_names
FROM wards w
LEFT JOIN admissions a ON w.id = a.ward_id AND a.status = 'active'
LEFT JOIN patients p ON a.patient_id = p.id
GROUP BY w.id, w.name;

-- Admission Statistics by Doctor
-- Shows admission count, average length of stay, and patient count per doctor
CREATE VIEW IF NOT EXISTS v_doctor_admission_stats AS
SELECT 
  d.id as doctor_id,
  d.name as doctor_name,
  COUNT(DISTINCT a.id) as total_admissions,
  COUNT(DISTINCT a.patient_id) as unique_patients,
  ROUND(AVG(DATEDIFF(COALESCE(a.discharge_date, NOW()), a.admission_date)), 2) as avg_length_of_stay_days,
  SUM(CASE WHEN a.status = 'active' THEN 1 ELSE 0 END) as active_admissions
FROM doctors d
LEFT JOIN admissions a ON d.id = a.doctor_id
GROUP BY d.id, d.name;

-- Exam Request Statistics
-- Shows exam metrics with completion rates and common types
CREATE VIEW IF NOT EXISTS v_exam_request_stats AS
SELECT 
  et.id as exam_type_id,
  et.name as exam_type_name,
  COUNT(er.id) as total_requests,
  SUM(CASE WHEN er.status = 'completed' THEN 1 ELSE 0 END) as completed_requests,
  SUM(CASE WHEN er.status = 'pending' THEN 1 ELSE 0 END) as pending_requests,
  ROUND((SUM(CASE WHEN er.status = 'completed' THEN 1 ELSE 0 END) / COUNT(er.id)) * 100, 2) as completion_rate,
  ROUND(AVG(et.execution_time_minutes), 2) as avg_execution_time
FROM exam_types et
LEFT JOIN exam_requests er ON et.id = er.exam_type_id
GROUP BY et.id, et.name;

-- Patient Demographics Summary
-- Shows age groups, gender, and condition distribution
CREATE VIEW IF NOT EXISTS v_patient_demographics AS
SELECT 
  CASE 
    WHEN YEAR(NOW()) - YEAR(p.date_of_birth) < 18 THEN '0-17'
    WHEN YEAR(NOW()) - YEAR(p.date_of_birth) < 30 THEN '18-29'
    WHEN YEAR(NOW()) - YEAR(p.date_of_birth) < 45 THEN '30-44'
    WHEN YEAR(NOW()) - YEAR(p.date_of_birth) < 60 THEN '45-59'
    WHEN YEAR(NOW()) - YEAR(p.date_of_birth) < 75 THEN '60-74'
    ELSE '75+'
  END as age_range,
  p.gender,
  COUNT(DISTINCT p.id) as count
FROM patients p
GROUP BY age_range, p.gender;

-- Active vs Discharged Summary
-- Shows admission status summary
CREATE VIEW IF NOT EXISTS v_admission_status_summary AS
SELECT 
  status,
  COUNT(*) as count,
  ROUND(COUNT(*) / (SELECT COUNT(*) FROM admissions) * 100, 2) as percentage
FROM admissions
GROUP BY status;

-- Ward Bed Status Summary
-- Shows bed availability status per ward
CREATE VIEW IF NOT EXISTS v_ward_bed_status AS
SELECT 
  w.id as ward_id,
  w.name as ward_name,
  SUM(CASE WHEN b.status = 'available' THEN 1 ELSE 0 END) as available_beds,
  SUM(CASE WHEN b.status = 'occupied' THEN 1 ELSE 0 END) as occupied_beds,
  SUM(CASE WHEN b.status = 'maintenance' THEN 1 ELSE 0 END) as maintenance_beds,
  COUNT(b.id) as total_beds
FROM wards w
LEFT JOIN beds b ON w.id = b.ward_id
GROUP BY w.id, w.name;
