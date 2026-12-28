-- Migration non destructive : services configurables et périmètre des demandes.
-- Sauvegarder la base avant exécution. Cette migration ne supprime aucune table.
ALTER TABLE service MODIFY code VARCHAR(50) NOT NULL;

CREATE TABLE IF NOT EXISTS service_document_type (
    type_document ENUM('convention_stage','attestation_reussite',
                       'releve_notes','attestation_scolarite') PRIMARY KEY,
    id_service INT NOT NULL,
    FOREIGN KEY (id_service) REFERENCES service(id_service) ON DELETE RESTRICT
) ENGINE=InnoDB;

INSERT IGNORE INTO service_document_type (type_document, id_service)
SELECT 'attestation_scolarite', id_service FROM service WHERE code = 'SCOLARITE';
INSERT IGNORE INTO service_document_type (type_document, id_service)
SELECT 'attestation_reussite', id_service FROM service WHERE code = 'SCOLARITE';
INSERT IGNORE INTO service_document_type (type_document, id_service)
SELECT 'releve_notes', id_service FROM service WHERE code = 'SCOLARITE';
INSERT IGNORE INTO service_document_type (type_document, id_service)
SELECT 'convention_stage', id_service FROM service WHERE code = 'CONVENTION_STAGE';

ALTER TABLE demande ADD COLUMN id_service INT NULL AFTER id_etudiant;
UPDATE demande d
INNER JOIN service_document_type dt ON dt.type_document = d.type_document
SET d.id_service = dt.id_service
WHERE d.id_service IS NULL;
ALTER TABLE demande MODIFY id_service INT NOT NULL;
ALTER TABLE demande
    ADD CONSTRAINT fk_demande_service
    FOREIGN KEY (id_service) REFERENCES service(id_service) ON DELETE RESTRICT;

CREATE OR REPLACE VIEW v_demande_service AS
SELECT d.*, s.code AS code_service
FROM demande d JOIN service s ON s.id_service = d.id_service;
