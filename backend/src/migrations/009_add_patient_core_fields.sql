-- Migration 009: Add missing patient core fields
ALTER TABLE patients
  ADD COLUMN IF NOT EXISTS surname VARCHAR(255) NOT NULL AFTER name,
  ADD COLUMN IF NOT EXISTS fiscal_code VARCHAR(16) NOT NULL AFTER gender,
  ADD COLUMN IF NOT EXISTS nationality VARCHAR(100) NOT NULL DEFAULT 'IT' AFTER fiscal_code,
  ADD COLUMN IF NOT EXISTS status ENUM('Attivo', 'Inattivo', 'Deceduto') NOT NULL DEFAULT 'Attivo' AFTER nationality;
