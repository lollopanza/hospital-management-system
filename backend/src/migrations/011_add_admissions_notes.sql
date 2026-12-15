-- Migration 011: Ensure admissions notes column exists

ALTER TABLE admissions
  ADD COLUMN IF NOT EXISTS notes TEXT NULL AFTER diagnosis;
