-- Bed creation is handled transactionally by ward.service.ts.
-- The legacy trigger referenced the removed wards.capacity and beds.status columns.
DROP TRIGGER IF EXISTS after_ward_insert;
