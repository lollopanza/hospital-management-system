-- Script: drop_legacy_tables.sql
-- Uso: esegui solo dopo aver fatto un backup completo e verificato che il DB di prova funzioni.
-- Questo script elimina prima i riferimenti dipendenti, quindi droppa le tabelle legacy.

USE hospital_db;

-- 1) Rimuovi i vincoli di foreign key che bloccano i DROP delle tabelle legacy
ALTER TABLE `qualifica_medico` DROP FOREIGN KEY `qualifica_medico_ibfk_1`;
ALTER TABLE `reparto` DROP FOREIGN KEY `reparto_ibfk_1`;
ALTER TABLE `ricovero` DROP FOREIGN KEY `ricovero_ibfk_2`;
ALTER TABLE `turno_medico` DROP FOREIGN KEY `turno_medico_ibfk_1`;
ALTER TABLE `visita` DROP FOREIGN KEY `visita_ibfk_2`;
ALTER TABLE `anamnesi` DROP FOREIGN KEY `anamnesi_ibfk_1`;
ALTER TABLE `prenotazione` DROP FOREIGN KEY `prenotazione_ibfk_2`;
ALTER TABLE `ricovero` DROP FOREIGN KEY `ricovero_ibfk_1`;
ALTER TABLE `visita` DROP FOREIGN KEY `visita_ibfk_1`;
ALTER TABLE `assegnamento_letto` DROP FOREIGN KEY `assegnamento_letto_ibfk_2`;
ALTER TABLE `posto_letto` DROP FOREIGN KEY `posto_letto_ibfk_1`;
ALTER TABLE `ricovero` DROP FOREIGN KEY `ricovero_ibfk_3`;
ALTER TABLE `turno_medico` DROP FOREIGN KEY `turno_medico_ibfk_2`;
ALTER TABLE `assegnamento_letto` DROP FOREIGN KEY `assegnamento_letto_ibfk_1`;
ALTER TABLE `visita` DROP FOREIGN KEY `visita_ibfk_3`;
ALTER TABLE `medico` DROP FOREIGN KEY `medico_ibfk_1`;
ALTER TABLE `prenotazione` DROP FOREIGN KEY `prenotazione_ibfk_1`;

-- 2) Droppa le tabelle figlie per prime, quindi i genitori.
DROP TABLE IF EXISTS `qualifica_medico`;
DROP TABLE IF EXISTS `turno_medico`;
DROP TABLE IF EXISTS `anamnesi`;
DROP TABLE IF EXISTS `prenotazione`;
DROP TABLE IF EXISTS `assegnamento_letto`;
DROP TABLE IF EXISTS `visita`;
DROP TABLE IF EXISTS `posto_letto`;
DROP TABLE IF EXISTS `ricovero`;
DROP TABLE IF EXISTS `reparto`;
DROP TABLE IF EXISTS `medico`;
DROP TABLE IF EXISTS `paziente`;
DROP TABLE IF EXISTS `specializzazione`;
DROP TABLE IF EXISTS `exam_types_old`;

-- Nota: se alcune tabelle legacy esistono ma contengono dati utili, fermati e migra i dati prima di dropparle.
-- I trigger su queste tabelle vengono eliminati automaticamente quando la tabella viene droppata.
