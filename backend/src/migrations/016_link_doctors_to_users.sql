-- Collega in modo stabile il profilo medico al relativo account applicativo.
ALTER TABLE doctors
  ADD COLUMN user_id INT NULL AFTER id;

UPDATE doctors d
JOIN users u ON LOWER(u.email) = LOWER(d.email)
SET d.user_id = u.id
WHERE d.user_id IS NULL;

INSERT INTO doctors (user_id, name, email, specialization_id, is_available)
SELECT u.id, CONCAT(u.name, ' ', u.surname), u.email, NULL, 1
FROM users u
LEFT JOIN doctors d ON d.user_id = u.id OR LOWER(d.email) = LOWER(u.email)
WHERE u.role IN ('doctor', 'head_doctor')
  AND d.id IS NULL;

UPDATE users u
JOIN doctors d ON d.user_id = u.id
JOIN wards w ON w.head_doctor_id = d.id
SET u.role = 'head_doctor'
WHERE u.role = 'doctor';

ALTER TABLE doctors
  ADD CONSTRAINT fk_doctors_user
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  ADD UNIQUE KEY unique_doctor_user (user_id);
