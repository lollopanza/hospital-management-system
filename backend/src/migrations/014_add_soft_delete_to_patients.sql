-- Migration 014: Add soft delete support to patients table
-- Allows marking patients as deleted without cascading deletes to related data

ALTER TABLE patients ADD COLUMN deleted_at TIMESTAMP NULL DEFAULT NULL;
CREATE INDEX idx_deleted_at ON patients(deleted_at);
