-- La specializzazione può essere assegnata dopo la registrazione del medico.
ALTER TABLE doctors
  MODIFY COLUMN specialization_id INT NULL;
