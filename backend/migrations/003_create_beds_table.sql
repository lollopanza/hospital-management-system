-- Migration: Create beds table
-- Purpose: Store bed configuration for each ward

CREATE TABLE IF NOT EXISTS beds (
  id VARCHAR(100) PRIMARY KEY,
  ward_id VARCHAR(100) NOT NULL,
  floor INT NOT NULL DEFAULT 0,
  room VARCHAR(50) NOT NULL,
  bed_number VARCHAR(20) NOT NULL,
  status ENUM('available', 'occupied', 'maintenance') NOT NULL DEFAULT 'available',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  FOREIGN KEY (ward_id) REFERENCES wards(id) ON DELETE CASCADE,
  UNIQUE KEY unique_bed_per_ward (ward_id, room, bed_number),
  INDEX idx_ward_status (ward_id, status),
  INDEX idx_floor (floor),
  INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
