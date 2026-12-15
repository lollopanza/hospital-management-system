-- Script: generate_drop_fk_statements.sql
-- Scopo: individuare vincoli FK che impediscono DROP e generare le ALTER/DROP statements
-- USO (in MySQL client):
-- 1) Fare backup completo prima di eseguire qualsiasi DROP
--    mysqldump -u root -p --routines --triggers --events hospital_db > hospital_db_backup.sql
-- 2) Eseguire questo script in una sessione di prova (mostra le ALTER; non esegue modifiche):
--    mysql -u root -p hospital_db < scripts/generate_drop_fk_statements.sql

USE hospital_db;

-- Lista delle tabelle candidate (aggiorna se necessario)
SET @candidates = 'paziente,medico,reparto,posto_letto,ricovero,visita,prenotazione,medico_reparto,qualifica_medico,assegnamento_letto,specializzazione,turno_medico,exam_types_old';

-- 1) Elenca i vincoli FK che referenziano le tabelle candidate
SELECT TABLE_SCHEMA, TABLE_NAME, CONSTRAINT_NAME, REFERENCED_TABLE_NAME, COLUMN_NAME, REFERENCED_COLUMN_NAME
FROM information_schema.KEY_COLUMN_USAGE
WHERE REFERENCED_TABLE_NAME IN ("paziente","medico","reparto","posto_letto","ricovero","visita","prenotazione","medico_reparto","qualifica_medico","assegnamento_letto","specializzazione","turno_medico","exam_types_old")
  AND TABLE_SCHEMA = 'hospital_db'
ORDER BY REFERENCED_TABLE_NAME, TABLE_NAME;

-- 2) Genera istruzioni ALTER TABLE per rimuovere i vincoli FK (copiale ed esegui su DB di prova)
SELECT CONCAT('ALTER TABLE `', TABLE_NAME, '` DROP FOREIGN KEY `', CONSTRAINT_NAME, '`;') AS alter_stmt
FROM information_schema.KEY_COLUMN_USAGE
WHERE REFERENCED_TABLE_NAME IN ("paziente","medico","reparto","posto_letto","ricovero","visita","prenotazione","medico_reparto","qualifica_medico","assegnamento_letto","specializzazione","turno_medico","exam_types_old")
  AND TABLE_SCHEMA = 'hospital_db'
GROUP BY TABLE_NAME, CONSTRAINT_NAME
ORDER BY REFERENCED_TABLE_NAME, TABLE_NAME;

-- 3) Elenca triggers che fanno riferimento alle tabelle candidate
SELECT TRIGGER_SCHEMA, TRIGGER_NAME, EVENT_MANIPULATION, EVENT_OBJECT_TABLE, ACTION_STATEMENT
FROM information_schema.TRIGGERS
WHERE EVENT_OBJECT_TABLE IN ("paziente","medico","reparto","posto_letto","ricovero","visita","prenotazione","medico_reparto","qualifica_medico","assegnamento_letto","specializzazione","turno_medico","exam_types_old")
  AND TRIGGER_SCHEMA = 'hospital_db';

-- 4) Cerca nelle routines (procedure/funzioni) eventuali riferimenti testuali (ATTENZIONE: può restituire molte righe)
SELECT ROUTINE_TYPE, ROUTINE_NAME, ROUTINE_DEFINITION
FROM information_schema.ROUTINES
WHERE ROUTINE_SCHEMA = 'hospital_db'
  AND (ROUTINE_DEFINITION LIKE '%paziente%' OR ROUTINE_DEFINITION LIKE '%medico%' OR ROUTINE_DEFINITION LIKE '%reparto%' OR ROUTINE_DEFINITION LIKE '%ricovero%')
LIMIT 200;

-- 5) Genera DROP TABLE condizionali (esegui SOLO dopo aver verificato che vuoi eliminare e dopo aver rimosso i FK)
SELECT CONCAT('DROP TABLE IF EXISTS `', TABLE_NAME, '`;') AS drop_stmt
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = 'hospital_db'
  AND TABLE_NAME IN ("paziente","medico","reparto","posto_letto","ricovero","visita","prenotazione","medico_reparto","qualifica_medico","assegnamento_letto","specializzazione","turno_medico","exam_types_old")
ORDER BY TABLE_NAME;

-- Nota finale:
-- Questo script produce le istruzioni da eseguire manualmente. NON eseguire ALTER/DROP automaticamente prima di aver controllato il backup e verificato che non ci siano procedure/triggers che devono essere aggiornati.
