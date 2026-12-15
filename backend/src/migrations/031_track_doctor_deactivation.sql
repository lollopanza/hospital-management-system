ALTER TABLE doctors
  ADD COLUMN deactivated_at DATETIME NULL AFTER is_available,
  ADD INDEX idx_doctors_deactivated_at (deactivated_at);

UPDATE doctors
SET deactivated_at = COALESCE(updated_at, created_at)
WHERE is_available = 0 AND deactivated_at IS NULL;
