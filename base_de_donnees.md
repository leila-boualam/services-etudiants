# Base de données de la plateforme des demandes

Ce script MySQL 8 regroupe la création de la base et des tables, les contraintes, les vues, les index et toutes les insertions du fichier `back/plateforme_demandes.sql`.

> **Attention** — Exécuter le script complet supprime puis recrée la base `plateforme_demandes`. Sauvegardez les données existantes avant toute exécution. Les comptes fournis sont destinés à la démonstration locale.

```sql
-- =====================================================
-- Migration Script: ecole_db -> plateforme_demandes
-- Base de données « Services pour les étudiants » - ENSA Tétouan
-- SGBD : MySQL 8 (InnoDB)
-- =====================================================

DROP DATABASE IF EXISTS plateforme_demandes;
CREATE DATABASE plateforme_demandes CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE plateforme_demandes;

-- ---------- 1. SERVICES ET COMPTES ----------
CREATE TABLE service (
    id_service  INT AUTO_INCREMENT PRIMARY KEY,
    code        VARCHAR(50) NOT NULL UNIQUE,
    nom_service VARCHAR(100) NOT NULL
);

INSERT INTO service (id_service, code, nom_service) VALUES
    (1, 'SCOLARITE', 'Service Scolarité'),
    (2, 'CONVENTION_STAGE', 'Service des Stages');

CREATE TABLE service_document_type (
    type_document ENUM('convention_stage','attestation_reussite',
                       'releve_notes','attestation_scolarite') PRIMARY KEY,
    id_service INT NOT NULL,
    FOREIGN KEY (id_service) REFERENCES service(id_service) ON DELETE RESTRICT
);

INSERT INTO service_document_type (type_document, id_service)
SELECT 'attestation_scolarite', id_service FROM service WHERE code = 'SCOLARITE';
INSERT INTO service_document_type (type_document, id_service)
SELECT 'attestation_reussite', id_service FROM service WHERE code = 'SCOLARITE';
INSERT INTO service_document_type (type_document, id_service)
SELECT 'releve_notes', id_service FROM service WHERE code = 'SCOLARITE';
INSERT INTO service_document_type (type_document, id_service)
SELECT 'convention_stage', id_service FROM service WHERE code = 'CONVENTION_STAGE';

-- Comptes du personnel : agents des services + administrateur (superviseur)
CREATE TABLE compte (
    id_compte  INT AUTO_INCREMENT PRIMARY KEY,
    nom        VARCHAR(100) NOT NULL,
    prenom     VARCHAR(100) NOT NULL,
    email      VARCHAR(150) NOT NULL UNIQUE,
    login      VARCHAR(50)  NOT NULL UNIQUE,
    password   VARCHAR(255) NOT NULL,                -- mot de passe haché
    role       ENUM('AGENT','ADMIN') NOT NULL,
    id_service INT NULL,                             -- NULL pour l'administrateur
    actif      BOOLEAN NOT NULL DEFAULT TRUE,
    FOREIGN KEY (id_service) REFERENCES service(id_service) ON DELETE RESTRICT,
    CHECK ((role = 'AGENT' AND id_service IS NOT NULL)
        OR (role = 'ADMIN' AND id_service IS NULL))
);

-- Seed des comptes — exactement 3 acteurs : 1 admin + 1 agent scolarité + 1 agent stages
-- Mot de passe par défaut pour tous les comptes : admin123
INSERT INTO compte (id_compte, nom, prenom, email, login, password, role, id_service, actif) VALUES
    (1, 'Administrateur', 'ENSA Tétouan', 'admin@ensatetouan.ac.ma', 'admin', '$2y$10$.ajLuUziAHbVRR8XxbOr3.BuHmSivZ8W7Ihkmsmoop4hHWSUOHrJm', 'ADMIN', NULL, TRUE),
    (2, 'Agent', 'Service Scolarité', 'scolarite@ensatetouan.ac.ma', 'scolarite', '$2y$10$.ajLuUziAHbVRR8XxbOr3.BuHmSivZ8W7Ihkmsmoop4hHWSUOHrJm', 'AGENT', 1, TRUE),
    (3, 'Agent', 'Service des Stages', 'stages@ensatetouan.ac.ma', 'stages', '$2y$10$.ajLuUziAHbVRR8XxbOr3.BuHmSivZ8W7Ihkmsmoop4hHWSUOHrJm', 'AGENT', 2, TRUE);

-- ---------- 2. ÉTUDIANTS ET INSCRIPTIONS ----------
CREATE TABLE etudiant (
    id_etudiant    INT AUTO_INCREMENT PRIMARY KEY,
    cin            VARCHAR(20)  NOT NULL UNIQUE,
    numero_apogee  VARCHAR(20)  NOT NULL UNIQUE,
    nom            VARCHAR(100) NOT NULL,
    prenom         VARCHAR(100) NOT NULL,
    date_naissance DATE         NOT NULL,
    lieu_naissance VARCHAR(100) NOT NULL,
    email          VARCHAR(150) NOT NULL UNIQUE      -- email institutionnel
);

CREATE TABLE annee_universitaire (
    id_annee    INT AUTO_INCREMENT PRIMARY KEY,
    annee_debut INT NOT NULL,
    annee_fin   INT NOT NULL,
    UNIQUE (annee_debut, annee_fin),
    CHECK (annee_fin = annee_debut + 1)
);

CREATE TABLE filiere (
    id_filiere  INT AUTO_INCREMENT PRIMARY KEY,
    nom_filiere VARCHAR(100) NOT NULL UNIQUE
);

CREATE TABLE inscription_etudiant (
    id_etudiant          INT NOT NULL,
    id_filiere           INT NOT NULL,
    id_annee             INT NOT NULL,
    niveau               TINYINT NOT NULL,                -- 1 à 5 (1re à 5e année)
    assurance_payee      BOOLEAN NOT NULL DEFAULT FALSE,  -- convention : assurance validée
    frais_payes          BOOLEAN NOT NULL DEFAULT FALSE,  -- attestation de scolarité : frais réglés
    resultats_publies    BOOLEAN NOT NULL DEFAULT FALSE,  -- résultats définitifs publiés par le jury
    deliberation_terminee BOOLEAN NOT NULL DEFAULT FALSE, -- relevé de notes : délibération terminée
    PRIMARY KEY (id_etudiant, id_filiere, id_annee),
    FOREIGN KEY (id_etudiant) REFERENCES etudiant(id_etudiant)         ON DELETE CASCADE,
    FOREIGN KEY (id_filiere)  REFERENCES filiere(id_filiere)           ON DELETE RESTRICT,
    FOREIGN KEY (id_annee)    REFERENCES annee_universitaire(id_annee) ON DELETE RESTRICT,
    CHECK (niveau BETWEEN 1 AND 5)
);

-- ---------- 3. GESTION PÉDAGOGIQUE ----------
CREATE TABLE module (
    id_module  INT AUTO_INCREMENT PRIMARY KEY,
    nom_module VARCHAR(150) NOT NULL
);

CREATE TABLE professeur (
    id_prof       INT AUTO_INCREMENT PRIMARY KEY,
    nom           VARCHAR(100) NOT NULL,
    prenom        VARCHAR(100) NOT NULL,
    email         VARCHAR(150) NOT NULL UNIQUE,
    telephone     VARCHAR(20),
    departement   VARCHAR(100),
    est_encadrant BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE module_filiere (
    id_filiere INT NOT NULL,
    id_module  INT NOT NULL,
    semestre   INT NOT NULL,
    PRIMARY KEY (id_filiere, id_module),
    FOREIGN KEY (id_filiere) REFERENCES filiere(id_filiere) ON DELETE CASCADE,
    FOREIGN KEY (id_module)  REFERENCES module(id_module)   ON DELETE CASCADE,
    CHECK (semestre BETWEEN 1 AND 10)
);

CREATE TABLE module_prof (
    id_prof   INT NOT NULL,
    id_module INT NOT NULL,
    PRIMARY KEY (id_prof, id_module),
    FOREIGN KEY (id_prof)   REFERENCES professeur(id_prof) ON DELETE CASCADE,
    FOREIGN KEY (id_module) REFERENCES module(id_module)   ON DELETE CASCADE
);

CREATE TABLE inscrit_module (
    id_etudiant INT NOT NULL,
    id_module   INT NOT NULL,
    session     ENUM('Normale','Rattrapage') NOT NULL,
    note        DECIMAL(4,2),
    PRIMARY KEY (id_etudiant, id_module, session),
    FOREIGN KEY (id_etudiant) REFERENCES etudiant(id_etudiant) ON DELETE CASCADE,
    FOREIGN KEY (id_module)   REFERENCES module(id_module)     ON DELETE CASCADE,
    CHECK (note IS NULL OR note BETWEEN 0 AND 20)
);

-- ---------- 4. DEMANDES ----------
CREATE TABLE demande (
    id_demande       INT AUTO_INCREMENT PRIMARY KEY,
    numero_reference VARCHAR(30) NOT NULL UNIQUE,
    type_document    ENUM('convention_stage','attestation_reussite',
                          'releve_notes','attestation_scolarite') NOT NULL,
    statut           ENUM('En attente','Traitée','Refusée') NOT NULL DEFAULT 'En attente',
    motif            TEXT NULL,                       -- obligatoire en cas de refus (RG07)
    date_demande     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    id_etudiant      INT NOT NULL,
    id_service       INT NOT NULL,
    FOREIGN KEY (id_etudiant) REFERENCES etudiant(id_etudiant) ON DELETE CASCADE,
    FOREIGN KEY (id_service) REFERENCES service(id_service) ON DELETE RESTRICT,
    CHECK (statut <> 'Refusée' OR (motif IS NOT NULL AND CHAR_LENGTH(TRIM(motif)) > 0))
);

CREATE TABLE attestation_scolarite (
    id_attestation         INT AUTO_INCREMENT PRIMARY KEY,
    annee_universitaire    VARCHAR(9)   NOT NULL,       -- ex : 2025-2026
    organisme_destinataire VARCHAR(150) NOT NULL,
    nombre_exemplaires     TINYINT NOT NULL DEFAULT 1,
    id_demande             INT NOT NULL UNIQUE,
    FOREIGN KEY (id_demande) REFERENCES demande(id_demande) ON DELETE CASCADE,
    CHECK (nombre_exemplaires BETWEEN 1 AND 10)
);

CREATE TABLE attestation_reussite (
    id_attestation      INT AUTO_INCREMENT PRIMARY KEY,
    annee_universitaire VARCHAR(9) NOT NULL,
    id_demande          INT NOT NULL UNIQUE,
    FOREIGN KEY (id_demande) REFERENCES demande(id_demande) ON DELETE CASCADE
);

CREATE TABLE releve_notes (
    id_releve           INT AUTO_INCREMENT PRIMARY KEY,
    annee_universitaire VARCHAR(9)  NOT NULL,
    semestre            VARCHAR(10) NOT NULL,
    id_demande          INT NOT NULL UNIQUE,
    FOREIGN KEY (id_demande) REFERENCES demande(id_demande) ON DELETE CASCADE
);

CREATE TABLE convention_stage (
    id_convention                    INT AUTO_INCREMENT PRIMARY KEY,
    sujet_stage                      VARCHAR(255) NOT NULL,
    type_stage                       ENUM('Initiation','Technique','PFA','PFE') NOT NULL,
    date_debut_stage                 DATE NOT NULL,
    date_fin_stage                   DATE NOT NULL,
    lieu_stage                       VARCHAR(150) NOT NULL,
    indemnite                        DECIMAL(10,2),
    nom_entreprise                   VARCHAR(150) NOT NULL,
    secteur_entreprise               VARCHAR(100),
    adresse_entreprise               VARCHAR(255) NOT NULL,
    ville_pays_entreprise            VARCHAR(100) NOT NULL,
    nom_responsable_entreprise       VARCHAR(150) NOT NULL,   -- représentant légal
    email_responsable_entreprise     VARCHAR(150) NOT NULL,
    telephone_responsable_entreprise VARCHAR(20),
    nom_tuteur                       VARCHAR(150) NOT NULL,
    fonction_tuteur                  VARCHAR(100) NOT NULL,
    accord_encadrant                 BOOLEAN NOT NULL DEFAULT FALSE,  -- coché par l'agent après accord du professeur
    id_demande                       INT NOT NULL UNIQUE,
    id_prof                          INT NULL,                -- encadrant pédagogique
    FOREIGN KEY (id_demande) REFERENCES demande(id_demande) ON DELETE CASCADE,
    FOREIGN KEY (id_prof)    REFERENCES professeur(id_prof) ON DELETE SET NULL,
    CHECK (date_fin_stage > date_debut_stage)
);

-- ---------- 5. HISTORIQUE (traçabilité RG10, EF27) ----------
CREATE TABLE historique_demande (
    id_historique INT AUTO_INCREMENT PRIMARY KEY,
    id_demande    INT NOT NULL,
    id_compte     INT NULL,                            -- NULL si action du système
    action        ENUM('DEPOT','CONTROLE','VALIDATION','REFUS',
                       'GENERATION','ENVOI') NOT NULL,
    commentaire   TEXT,                                -- ex. résultat de l'envoi d'e-mail (RG18)
    date_action   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (id_demande) REFERENCES demande(id_demande) ON DELETE CASCADE,
    FOREIGN KEY (id_compte)  REFERENCES compte(id_compte)   ON DELETE SET NULL
);

-- ---------- 6. RÉCLAMATIONS ----------
CREATE TABLE reclamation (
    id_reclamation   INT AUTO_INCREMENT PRIMARY KEY,
    numero_reference VARCHAR(30) NOT NULL UNIQUE,
    date_reclamation DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    nature           ENUM('Retard','Refus contesté','Document non reçu','Document erroné') NOT NULL,
    objet            VARCHAR(200) NOT NULL,
    description      TEXT NOT NULL,
    statut           ENUM('Ouverte','Clôturée') NOT NULL DEFAULT 'Ouverte',
    resultat         ENUM('Fondée','Non fondée','Sans objet') NULL,
    reponse          TEXT NULL,
    date_reponse     DATETIME NULL,
    id_demande       INT NOT NULL UNIQUE,              -- une seule réclamation par demande (RG14)
    id_etudiant      INT NOT NULL,
    id_compte        INT NULL,                         -- agent ayant répondu
    FOREIGN KEY (id_demande)  REFERENCES demande(id_demande)   ON DELETE CASCADE,
    FOREIGN KEY (id_etudiant) REFERENCES etudiant(id_etudiant) ON DELETE CASCADE,
    FOREIGN KEY (id_compte)   REFERENCES compte(id_compte)     ON DELETE SET NULL,
    CHECK ((statut = 'Ouverte'  AND resultat IS NULL)
        OR (statut = 'Clôturée' AND resultat IS NOT NULL AND reponse IS NOT NULL))
);

-- Délais avant réclamation pour retard, paramétrables par l'administrateur
CREATE TABLE parametre_delai (
    type_document ENUM('convention_stage','attestation_reussite',
                       'releve_notes','attestation_scolarite') PRIMARY KEY,
    delai_jours   INT NOT NULL,
    CHECK (delai_jours > 0)
);

INSERT INTO parametre_delai (type_document, delai_jours) VALUES
    ('attestation_scolarite', 5),
    ('attestation_reussite',  5),
    ('releve_notes',          5),
    ('convention_stage',     15);

-- Règles de durée et période de stage par type (contrôle automatique des conventions)
CREATE TABLE parametre_stage (
    type_stage         ENUM('Initiation','Technique','PFA','PFE') PRIMARY KEY,
    duree_min_jours    INT NOT NULL,
    duree_max_jours    INT NOT NULL,
    periode_debut_min  DATE NULL,                      -- période autorisée (optionnelle)
    periode_fin_max    DATE NULL,
    CHECK (duree_min_jours > 0 AND duree_max_jours >= duree_min_jours)
);

INSERT INTO parametre_stage (type_stage, duree_min_jours, duree_max_jours) VALUES
    ('Initiation', 14,  60),
    ('Technique',  30,  90),
    ('PFA',        30,  90),
    ('PFE',        90, 180);

-- ---------- VUES ----------
CREATE VIEW v_demande_service AS
SELECT d.*, s.code AS code_service
FROM demande d JOIN service s ON s.id_service = d.id_service;

CREATE VIEW v_reclamation_service AS
SELECT r.*, v.code_service, v.type_document
FROM reclamation r
JOIN v_demande_service v ON v.id_demande = r.id_demande;

CREATE VIEW v_demande_reclamable_retard AS
SELECT d.id_demande, d.numero_reference, d.type_document, d.date_demande, p.delai_jours
FROM demande d
JOIN parametre_delai p ON p.type_document = d.type_document
WHERE d.statut = 'En attente'
  AND DATEDIFF(CURRENT_DATE, DATE(d.date_demande)) > p.delai_jours;

-- ---------- INDEX ----------
CREATE INDEX idx_demande_etudiant ON demande(id_etudiant);
CREATE INDEX idx_demande_type     ON demande(type_document, statut);
CREATE INDEX idx_hist_demande     ON historique_demande(id_demande, date_action);


-- =====================================================
-- SEED DATA (Données initiales complètes)
-- =====================================================

-- 1. Années Universitaires
INSERT INTO annee_universitaire (id_annee, annee_debut, annee_fin) VALUES
    (1, 2021, 2022),
    (2, 2022, 2023),
    (3, 2023, 2024),
    (4, 2024, 2025),
    (5, 2025, 2026);

-- 2. Filières
INSERT INTO filiere (id_filiere, nom_filiere) VALUES
    (1, '2AP1'),
    (2, '2AP2'),
    (3, 'Génie Informatique 1'),
    (4, 'Génie Informatique 2'),
    (5, 'Génie Informatique 3');

-- 3. Étudiants (Nassima, Maryam, Samira, Hanane, Leila)
INSERT INTO etudiant (id_etudiant, cin, numero_apogee, nom, prenom, date_naissance, lieu_naissance, email) VALUES
    (1, 'K123456', '20230001', 'El Amrani', 'Nassima', '2004-03-12', 'Tétouan', 'nassima.elamrani@etu.uae.ac.ma'),
    (2, 'L234567', '20220001', 'Benali', 'Maryam', '2003-07-25', 'Tanger', 'maryam.benali@etu.uae.ac.ma'),
    (3, 'M345678', '20210001', 'Alami', 'Samira', '2002-11-18', 'Chefchaouen', 'samira.alami@etu.uae.ac.ma'),
    (4, 'N456789', '20200001', 'Idrissi', 'Hanane', '2001-05-08', 'Larache', 'hanane.idrissi@etu.uae.ac.ma'),
    (5, 'P567890', '20190001', 'Mansouri', 'Leila', '2000-09-30', 'Al Hoceima', 'leila.mansouri@etu.uae.ac.ma');

-- 4. Inscription Étudiants (avec niveau 1-5 et indicateurs booléens)
INSERT INTO inscription_etudiant (id_etudiant, id_filiere, id_annee, niveau, assurance_payee, frais_payes, resultats_publies, deliberation_terminee) VALUES
    (1, 1, 4, 1, TRUE, TRUE, TRUE, TRUE),
    (2, 1, 3, 1, TRUE, TRUE, TRUE, TRUE),
    (2, 2, 4, 2, TRUE, TRUE, TRUE, TRUE),
    (3, 1, 2, 1, TRUE, TRUE, TRUE, TRUE),
    (3, 2, 3, 2, TRUE, TRUE, TRUE, TRUE),
    (3, 3, 4, 3, TRUE, TRUE, TRUE, TRUE),
    (4, 1, 1, 1, TRUE, TRUE, TRUE, TRUE),
    (4, 2, 2, 2, TRUE, TRUE, TRUE, TRUE),
    (4, 3, 3, 3, TRUE, TRUE, TRUE, TRUE),
    (4, 4, 4, 4, TRUE, TRUE, TRUE, TRUE),
    (5, 1, 1, 1, TRUE, TRUE, TRUE, TRUE),
    (5, 2, 2, 2, TRUE, TRUE, TRUE, TRUE),
    (5, 3, 3, 3, TRUE, TRUE, TRUE, TRUE),
    (5, 4, 4, 4, TRUE, TRUE, TRUE, TRUE),
    (5, 5, 5, 5, TRUE, TRUE, TRUE, TRUE);

-- 5. Professeurs
INSERT INTO professeur (id_prof, nom, prenom, email, telephone, departement, est_encadrant) VALUES
    (1, 'Alami', 'Hassan', 'h.alami@uae.ac.ma', '0612345678', 'Mathématiques', TRUE),
    (2, 'Benkirane', 'Leila', 'l.benkirane@uae.ac.ma', '0612345679', 'Physique', TRUE),
    (3, 'Tazi', 'Mohammed', 'm.tazi@uae.ac.ma', '0612345680', 'Mathématiques', TRUE),
    (4, 'El Ouafi', 'Amina', 'a.elouafi@uae.ac.ma', '0612345681', 'Physique', TRUE),
    (5, 'Bennani', 'Rachid', 'r.bennani@uae.ac.ma', '0612345682', 'Informatique', TRUE),
    (6, 'Moussaoui', 'Fatima', 'f.moussaoui@uae.ac.ma', '0612345683', 'Chimie', TRUE),
    (7, 'Idrissi', 'Ahmed', 'a.idrissi@uae.ac.ma', '0612345684', 'Mécanique', TRUE),
    (8, 'El Fassi', 'Karim', 'k.elfassi@uae.ac.ma', '0612345685', 'Informatique', TRUE),
    (9, 'Bouazza', 'Said', 's.bouazza@uae.ac.ma', '0612345686', 'Langues', FALSE),
    (10, 'Ouazzani', 'Nadia', 'n.ouazzani@uae.ac.ma', '0612345687', 'Langues', FALSE),
    (11, 'Cherkaoui', 'Youssef', 'y.cherkaoui@uae.ac.ma', '0612345688', 'Informatique', TRUE),
    (12, 'Hamidi', 'Samira', 's.hamidi@uae.ac.ma', '0612345689', 'Informatique', TRUE),
    (13, 'Rhouli', 'Mehdi', 'm.rhouli@uae.ac.ma', '0612345690', 'Réseaux', TRUE),
    (14, 'Bouzidi', 'Kawtar', 'k.bouzidi@uae.ac.ma', '0612345691', 'Base de Données', TRUE);

-- 6. Modules
INSERT INTO module (id_module, nom_module) VALUES
    (1, 'Algèbre 1'), (2, 'Analyse 1'), (3, 'Physique 1'), (4, 'Mécanique du point'),
    (5, 'Informatique 1'), (6, 'Langues 1 (Français / MTU)'), (7, 'Algèbre 2'), (8, 'Analyse 2'),
    (9, 'Physique 2'), (10, 'Chimie'), (11, 'Maple/Matlab'), (12, 'Langues 2 (Français / Anglais)'),
    (13, 'Algèbre 3'), (14, 'Analyse 3'), (15, 'Mécanique du solide'), (16, 'Thermodynamique'),
    (17, 'Électronique'), (18, 'Informatique 2'), (19, 'Langues 3 (Français / Anglais)'), (20, 'Analyse 4'),
    (21, 'Physique 3'), (22, 'Physique 4'), (23, 'Math appliquées'), (24, 'Langues 4'),
    (25, 'Probabilités et statistiques avancées'), (26, 'Théorie des Graphes et Recherche Opérationnelle'),
    (27, 'Architecture des Ordinateurs & Assembleur'), (28, 'Bases de Données Relationnelles'),
    (29, 'Réseaux Informatiques'), (30, 'Structure de Données en C'), (31, 'Langues étrangères 1'),
    (32, 'Digital Skills'), (33, 'Systèmes d\'Exploitation et Linux'), (34, 'Modélisation Orientée Objet'),
    (35, 'Technologie Enregistrement et Compilation'), (36, 'Développement Web'),
    (37, 'Programmation Orientée Objet Java'), (38, 'Langues étrangères 2'),
    (39, 'Culture & Arts & Sport Skills'), (40, 'Administration des Bases de Données Relationnelles'),
    (41, 'Développement Web Avancé'), (42, 'Réseaux Informatiques Avancés'),
    (43, 'Méthodologies et Génie Logiciel'), (44, 'Technologie DotNet'), (45, 'Langues étrangères 3'),
    (46, 'Power Skills : IA et éthique'), (47, 'Sécurité Informatique'), (48, 'Machine Learning'),
    (49, 'Administration Systèmes, Services et Sécurité Réseaux'), (50, 'Java Entreprise Edition'),
    (51, 'Microservices et Développement Mobile'), (52, 'Langues étrangères 4'),
    (53, 'Gestion de projet et entreprise'), (54, 'Frameworks Technologies Web'),
    (55, 'Big Data & Analytics'), (56, 'Systèmes de Planification des Ressources d\'Entreprise (ERP)'),
    (57, 'Urbanisme des Systèmes d\'Information'), (58, 'Deep Learning'), (59, 'Langues étrangères 5'),
    (60, 'Employment Skills'), (61, 'Stage PFE - Projet de Fin d\'Études');

-- 7. Module Filière
INSERT INTO module_filiere (id_filiere, id_module, semestre) VALUES
    (1, 1, 1), (1, 2, 1), (1, 3, 1), (1, 4, 1), (1, 5, 1), (1, 6, 1),
    (1, 7, 2), (1, 8, 2), (1, 9, 2), (1, 10, 2), (1, 11, 2), (1, 12, 2),
    (2, 13, 3), (2, 14, 3), (2, 15, 3), (2, 16, 3), (2, 17, 3), (2, 18, 3), (2, 19, 3),
    (2, 20, 4), (2, 21, 4), (2, 22, 4), (2, 23, 4), (2, 24, 4), (2, 25, 4),
    (3, 26, 5), (3, 27, 5), (3, 28, 5), (3, 29, 5), (3, 30, 5), (3, 31, 5), (3, 32, 5),
    (3, 33, 6), (3, 34, 6), (3, 35, 6), (3, 36, 6), (3, 37, 6), (3, 38, 6), (3, 39, 6),
    (4, 40, 7), (4, 41, 7), (4, 42, 7), (4, 43, 7), (4, 44, 7), (4, 45, 7), (4, 46, 7),
    (4, 47, 8), (4, 48, 8), (4, 49, 8), (4, 50, 8), (4, 51, 8), (4, 52, 8), (4, 53, 8),
    (5, 54, 9), (5, 55, 9), (5, 56, 9), (5, 57, 9), (5, 58, 9), (5, 59, 9), (5, 60, 9),
    (5, 61, 10);

-- 8. Module Prof
INSERT INTO module_prof (id_prof, id_module) VALUES
    (1, 1), (1, 2), (1, 7), (1, 8), (2, 3), (2, 9), (6, 10), (7, 4),
    (5, 5), (9, 6), (9, 12), (3, 13), (3, 14), (3, 20), (3, 23),
    (4, 15), (4, 16), (4, 22), (2, 21), (7, 17), (5, 18), (9, 19), (9, 24),
    (3, 26), (5, 27), (5, 30), (5, 32), (11, 28), (11, 40), (13, 29), (13, 42),
    (10, 31), (10, 38), (10, 45), (10, 52), (8, 33), (8, 34), (8, 37), (8, 39),
    (8, 48), (8, 50), (12, 35), (12, 36), (12, 41), (12, 46), (12, 54),
    (11, 44), (11, 55), (11, 58), (11, 61), (13, 47), (13, 49), (13, 53),
    (14, 43), (14, 56), (14, 60);

-- 9. Notes dans inscrit_module
INSERT INTO inscrit_module (id_etudiant, id_module, session, note) VALUES
    (1, 1, 'Normale', 16.00), (1, 2, 'Normale', 15.00), (1, 3, 'Normale', 14.50), (1, 4, 'Normale', 17.00),
    (1, 5, 'Normale', 15.50), (1, 6, 'Normale', 16.00), (1, 7, 'Normale', 16.50), (1, 8, 'Normale', 15.75),
    (1, 9, 'Normale', 17.00), (1, 10, 'Normale', 14.50), (1, 11, 'Normale', 16.00), (1, 12, 'Normale', 15.25),
    (2, 26, 'Normale', 16.50), (2, 27, 'Normale', 11.00), (2, 28, 'Normale', 16.75), (2, 29, 'Normale', 17.25),
    (2, 30, 'Normale', 16.00), (2, 31, 'Normale', 17.50), (2, 32, 'Normale', 16.25), (2, 33, 'Normale', 17.00),
    (2, 34, 'Normale', 16.75), (2, 35, 'Normale', 17.25), (2, 36, 'Rattrapage', 12.00), (2, 37, 'Normale', 17.00),
    (2, 38, 'Normale', 16.75), (2, 39, 'Normale', 17.50),
    (3, 54, 'Normale', 15.00), (3, 55, 'Normale', 14.25), (3, 56, 'Normale', 13.77), (3, 57, 'Normale', 12.00),
    (3, 58, 'Normale', 11.75), (3, 59, 'Normale', 12.25), (3, 60, 'Normale', 16.75), (3, 61, 'Normale', 17.25);

-- 10. Demandes
INSERT INTO demande (id_demande, numero_reference, type_document, statut, motif, date_demande, id_etudiant, id_service) VALUES
    (1, 'REQ-2024-001', 'attestation_scolarite', 'Traitée', NULL, '2024-09-15 10:00:00', 1, 1),
    (2, 'REQ-2024-002', 'releve_notes', 'Traitée', NULL, '2024-09-16 11:30:00', 1, 1),
    (3, 'REQ-2024-003', 'attestation_scolarite', 'En attente', NULL, '2024-09-18 09:15:00', 2, 1),
    (4, 'REQ-2024-004', 'releve_notes', 'Traitée', NULL, '2024-09-20 14:00:00', 2, 1),
    (5, 'REQ-2024-005', 'attestation_reussite', 'Traitée', NULL, '2024-09-22 16:45:00', 2, 1),
    (6, 'REQ-2024-006', 'releve_notes', 'Traitée', NULL, '2024-09-14 08:30:00', 3, 1),
    (7, 'REQ-2024-007', 'convention_stage', 'Traitée', NULL, '2024-09-10 12:00:00', 3, 2),
    (8, 'REQ-2024-008', 'attestation_reussite', 'Traitée', NULL, '2024-09-12 15:20:00', 3, 1),
    (9, 'REQ-2024-009', 'attestation_scolarite', 'Traitée', NULL, '2024-09-17 11:10:00', 4, 1),
    (10, 'REQ-2024-010', 'releve_notes', 'Traitée', NULL, '2024-09-19 13:40:00', 4, 1),
    (11, 'REQ-2024-011', 'convention_stage', 'En attente', NULL, '2024-10-02 10:25:00', 1, 2),
    (12, 'REQ-2024-012', 'attestation_scolarite', 'Refusée', 'Frais d\'inscription impayés pour l\'année en cours.', '2024-09-25 09:00:00', 1, 1);

-- 11. Tables filles des demandes
INSERT INTO attestation_scolarite (id_attestation, annee_universitaire, organisme_destinataire, nombre_exemplaires, id_demande) VALUES
    (1, '2024-2025', 'Consulat Général de France', 2, 1),
    (2, '2024-2025', 'Agence Urbaine de Tétouan', 1, 3),
    (3, '2024-2025', 'Caisse Nationale de Sécurité Sociale', 1, 9),
    (4, '2024-2025', 'Office National des Œuvres Universitaires', 1, 12);

INSERT INTO attestation_reussite (id_attestation, annee_universitaire, id_demande) VALUES
    (1, '2023-2024', 5),
    (2, '2023-2024', 8);

INSERT INTO releve_notes (id_releve, annee_universitaire, semestre, id_demande) VALUES
    (1, '2023-2024', 'S1', 2),
    (2, '2023-2024', 'S3', 4),
    (3, '2023-2024', 'S5', 6),
    (4, '2023-2024', 'S5', 10);

INSERT INTO convention_stage (id_convention, sujet_stage, type_stage, date_debut_stage, date_fin_stage, lieu_stage, indemnite, nom_entreprise, secteur_entreprise, adresse_entreprise, ville_pays_entreprise, nom_responsable_entreprise, email_responsable_entreprise, telephone_responsable_entreprise, nom_tuteur, fonction_tuteur, accord_encadrant, id_demande, id_prof) VALUES
    (1, 'Développement d\'une plateforme de gestion scolaire avec React et Node.js', 'PFA', '2025-02-01', '2025-05-31', 'Tétouan Shore', 2500.00, 'Tech Solutions Maroc', 'Technologies de l\'Information', '123 Avenue Hassan II, Tétouan', 'Tétouan, Maroc', 'Mohammed El Amrani', 'contact@techsolutions.ma', '0522-123456', 'Samir Kabbaj', 'Chef de Projet', TRUE, 7, 11),
    (2, 'Analyse et développement d\'une application mobile de gestion des ressources humaines', 'Initiation', '2024-11-01', '2024-12-20', 'Casablanca Finance City', 1500.00, 'Digital Innovation Morocco', 'Conseil IT', '45 Boulevard Mohammed V, Casablanca', 'Casablanca, Maroc', 'Fatima Alami', 'rh@digitalinnovation.ma', '0539-987654', 'Imane Chraibi', 'Lead Developer', FALSE, 11, 8);

-- 12. Historique des demandes (Traçabilité)
INSERT INTO historique_demande (id_demande, id_compte, action, commentaire, date_action) VALUES
    (1, NULL, 'DEPOT', 'Dépôt initial de la demande par l\'étudiant', '2024-09-15 10:00:00'),
    (1, 2, 'VALIDATION', 'Demande vérifiée et validée par le service scolarité', '2024-09-15 14:00:00'),
    (1, 2, 'GENERATION', 'Document PDF généré', '2024-09-15 14:05:00'),
    (1, 2, 'ENVOI', 'Email de confirmation avec pièce jointe envoyé à l\'étudiant', '2024-09-15 14:06:00'),
    (7, NULL, 'DEPOT', 'Dépôt initial de la demande de convention', '2024-09-10 12:00:00'),
    (7, 3, 'CONTROLE', 'Vérification de l\'accord du tuteur et de l\'assurance', '2024-09-11 09:30:00'),
    (7, 3, 'VALIDATION', 'Convention approuvée', '2024-09-11 11:00:00'),
    (12, NULL, 'DEPOT', 'Dépôt initial de la demande', '2024-09-25 09:00:00'),
    (12, 2, 'REFUS', 'Demande refusée : frais impayés', '2024-09-25 10:15:00');

-- 13. Réclamations
INSERT INTO reclamation (id_reclamation, numero_reference, date_reclamation, nature, objet, description, statut, resultat, reponse, date_reponse, id_demande, id_etudiant, id_compte) VALUES
    (1, 'REC-2024-001', '2024-09-18 10:00:00', 'Retard', 'Retard traitement relevé de notes', 'Ma demande de relevé de notes n\'a pas été traitée depuis plus de 10 jours. J\'en ai besoin pour une bourse.', 'Clôturée', 'Fondée', 'Votre relevé de notes a été traité et envoyé par email. Veuillez vérifier votre boîte de réception.', '2024-09-20 10:30:00', 6, 3, 2),
    (2, 'REC-2024-002', '2024-09-26 14:00:00', 'Refus contesté', 'Demande d\'attestation refusée', 'Pourquoi mon attestation a été refusée ? Je pense être en règle.', 'Clôturée', 'Non fondée', 'Votre demande a été refusée car vous avez des frais de scolarité non réglés. Veuillez régulariser votre situation auprès de la caisse.', '2024-09-27 11:20:00', 12, 1, 2);

```
