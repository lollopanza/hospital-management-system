CREATE OR REPLACE VIEW v_ward_occupancy AS
SELECT w.id, w.name,
       COUNT(b.id) AS total_beds,
       SUM(CASE WHEN b.operational_status = 'active' AND ba.id IS NOT NULL THEN 1 ELSE 0 END) AS occupied_beds,
       SUM(CASE WHEN b.operational_status = 'active' AND ba.id IS NULL THEN 1 ELSE 0 END) AS available_beds,
       CASE WHEN COUNT(b.id) = 0 THEN 0
            ELSE ROUND(SUM(CASE WHEN ba.id IS NOT NULL THEN 1 ELSE 0 END) / COUNT(b.id) * 100, 2)
       END AS occupancy_percentage
FROM wards w
LEFT JOIN beds b ON b.ward_id = w.id
LEFT JOIN bed_assignments ba ON ba.bed_id = b.id AND ba.check_out IS NULL
GROUP BY w.id, w.name;

CREATE OR REPLACE VIEW v_ward_bed_status AS
SELECT w.id AS ward_id, w.name AS ward_name,
       SUM(CASE WHEN b.operational_status = 'active' AND ba.id IS NULL THEN 1 ELSE 0 END) AS available_beds,
       SUM(CASE WHEN b.operational_status = 'active' AND ba.id IS NOT NULL THEN 1 ELSE 0 END) AS occupied_beds,
       SUM(CASE WHEN b.operational_status <> 'active' THEN 1 ELSE 0 END) AS maintenance_beds,
       COUNT(b.id) AS total_beds
FROM wards w
LEFT JOIN beds b ON b.ward_id = w.id
LEFT JOIN bed_assignments ba ON ba.bed_id = b.id AND ba.check_out IS NULL
GROUP BY w.id, w.name;
