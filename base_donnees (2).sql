-- =====================================================
-- Plateforme « Services pour les étudiants » - ENSA Tétouan
-- SGBD : MySQL 8 (InnoDB)
-- =====================================================
DROP DATABASE IF EXISTS plateforme_demandes;
CREATE DATABASE plateforme_demandes CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE plateforme_demandes;

-- ---------- 1. SERVICES ET COMPTES ----------
CREATE TABLE service (
    id_service  INT AUTO_INCREMENT PRIMARY KEY,
    code        ENUM('SCOLARITE','CONVENTION_STAGE') NOT NULL UNIQUE,
    nom_service VARCHAR(100) NOT NULL
);

INSERT INTO service (code, nom_service) VALUES
    ('SCOLARITE', 'Service Scolarité'),
    ('CONVENTION_STAGE', 'Service des Stages');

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

-- Le niveau de l'étudiant est déduit de cette table (année en cours).
-- Les indicateurs (assurance, frais, résultats, délibération) sont importés depuis
-- la base de référence (Apogée) et servent au contrôle automatique des critères.
CREATE TABLE inscription_etudiant (
    id_etudiant     INT NOT NULL,
    id_filiere      INT NOT NULL,
    id_annee        INT NOT NULL,
    niveau          TINYINT NOT NULL,                -- 1 à 5 (1re à 5e année)
    assurance_payee BOOLEAN NOT NULL DEFAULT FALSE,  -- convention : assurance validée
    frais_payes     BOOLEAN NOT NULL DEFAULT FALSE,  -- attestation de scolarité : frais réglés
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
    FOREIGN KEY (id_etudiant) REFERENCES etudiant(id_etudiant) ON DELETE CASCADE,
    CHECK (statut <> 'Refusée' OR (motif IS NOT NULL AND CHAR_LENGTH(TRIM(motif)) > 0))
);

CREATE TABLE attestation_scolarite (
    id_attestation       INT AUTO_INCREMENT PRIMARY KEY,
    annee_universitaire  VARCHAR(9)   NOT NULL,       -- ex : 2025-2026
    organisme_destinataire VARCHAR(150) NOT NULL,
    nombre_exemplaires   TINYINT NOT NULL DEFAULT 1,
    id_demande           INT NOT NULL UNIQUE,
    FOREIGN KEY (id_demande) REFERENCES demande(id_demande) ON DELETE CASCADE,
    CHECK (nombre_exemplaires BETWEEN 1 AND 10)
);

-- Niveau, session, périmètre, type, notes de rattrapage : extraits des tables
-- inscription_etudiant, inscrit_module, module_filiere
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
    -- RG12 (anti-chevauchement) : contrôlée dans le code de l'application
);

-- ---------- 5. HISTORIQUE (traçabilité RG10, EF27) ----------
CREATE TABLE historique_demande (
    id_historique INT AUTO_INCREMENT PRIMARY KEY,
    id_demande    INT NOT NULL,
    id_compte     INT NULL,                            -- NULL si action du système
    action        ENUM('DEPOT','CONTROLE','VALIDATION','REFUS',
                       'GENERATION','ENVOI','REOUVERTURE') NOT NULL,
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
-- Valeurs données à titre d'exemple : à adapter au règlement de l'établissement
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
-- Service responsable selon le type de demande (EF16)
CREATE VIEW v_demande_service AS
SELECT d.*,
       CASE d.type_document WHEN 'convention_stage' THEN 'CONVENTION_STAGE'
                            ELSE 'SCOLARITE' END AS code_service
FROM demande d;

CREATE VIEW v_reclamation_service AS
SELECT r.*, v.code_service, v.type_document
FROM reclamation r
JOIN v_demande_service v ON v.id_demande = r.id_demande;

-- Réclamation pour retard possible ? (demande en attente et délai dépassé)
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
