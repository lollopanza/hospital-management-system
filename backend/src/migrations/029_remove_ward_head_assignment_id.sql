-- A head assignment is identified by the ward and the instant at which its
-- validity begins. Microsecond precision avoids collisions between rapid
-- consecutive assignments for the same ward.
ALTER TABLE ward_head_assignments
  DROP PRIMARY KEY,
  DROP COLUMN id,
  MODIFY COLUMN starts_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  DROP INDEX idx_ward_head_history,
  ADD PRIMARY KEY (ward_id, starts_at);
