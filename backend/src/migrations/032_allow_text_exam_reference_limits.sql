ALTER TABLE exam_types
  MODIFY COLUMN reference_values_min VARCHAR(100) NULL,
  MODIFY COLUMN reference_values_max VARCHAR(100) NULL;

ALTER TABLE exam_result_items
  MODIFY COLUMN reference_min VARCHAR(100) NULL,
  MODIFY COLUMN reference_max VARCHAR(100) NULL;
