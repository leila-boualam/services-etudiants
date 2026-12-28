
-- ============================================================================
-- NETTOYAGE DES TABLES SANS TRUNCATE
-- ============================================================================

USE plateforme_demandes;

-- Désactiver temporairement la vérification des clés étrangères
SET FOREIGN_KEY_CHECKS = 0;

-- Supprimer toutes les données
DELETE FROM historique_demande;
DELETE FROM reclamation;
DELETE FROM attestation_scolarite;
DELETE FROM attestation_reussite;
DELETE FROM releve_notes;
DELETE FROM convention_stage;
DELETE FROM demande;
DELETE FROM inscrit_module;
DELETE FROM module_prof;
DELETE FROM module_filiere;
DELETE FROM module;
DELETE FROM professeur;
DELETE FROM inscription_etudiant;
DELETE FROM etudiant;
DELETE FROM filiere;
DELETE FROM annee_universitaire;
DELETE FROM parametre_stage;
DELETE FROM parametre_delai;
DELETE FROM compte;
DELETE FROM service;

-- Réinitialiser les compteurs AUTO_INCREMENT
ALTER TABLE historique_demande AUTO_INCREMENT = 1;
ALTER TABLE reclamation AUTO_INCREMENT = 1;
ALTER TABLE attestation_scolarite AUTO_INCREMENT = 1;
ALTER TABLE attestation_reussite AUTO_INCREMENT = 1;
ALTER TABLE releve_notes AUTO_INCREMENT = 1;
ALTER TABLE convention_stage AUTO_INCREMENT = 1;
ALTER TABLE demande AUTO_INCREMENT = 1;
ALTER TABLE inscrit_module AUTO_INCREMENT = 1;
ALTER TABLE module_prof AUTO_INCREMENT = 1;
ALTER TABLE module_filiere AUTO_INCREMENT = 1;
ALTER TABLE module AUTO_INCREMENT = 1;
ALTER TABLE professeur AUTO_INCREMENT = 1;
ALTER TABLE inscription_etudiant AUTO_INCREMENT = 1;
ALTER TABLE etudiant AUTO_INCREMENT = 1;
ALTER TABLE filiere AUTO_INCREMENT = 1;
ALTER TABLE annee_universitaire AUTO_INCREMENT = 1;
ALTER TABLE parametre_stage AUTO_INCREMENT = 1;
ALTER TABLE parametre_delai AUTO_INCREMENT = 1;
ALTER TABLE compte AUTO_INCREMENT = 1;
ALTER TABLE service AUTO_INCREMENT = 1;

-- Réactiver les clés étrangères
SET FOREIGN_KEY_CHECKS = 1;

-- ============================================================================
-- LES INSERTIONS COMMENCENT ICI
-- ============================================================================


-- ============================================================================
-- 1. SERVICES (Colonnes : id_service, code, nom_service)
-- ============================================================================
INSERT INTO service (id_service, code, nom_service) VALUES
(1, 'SCOLARITE', 'Service Scolarité'),
(2, 'CONVENTION_STAGE', 'Service des Stages');

-- ============================================================================
-- 2. COMPTES — exactement 3 acteurs : 1 admin + 1 agent scolarité + 1 agent stages
-- Mot de passe par défaut pour tous les comptes : admin123
-- ============================================================================
INSERT INTO compte (id_compte, nom, prenom, email, login, password, role, id_service, actif) VALUES
(1, 'Administrateur', 'ENSA Tétouan', 'admin@ensatetouan.ac.ma', 'admin', '$2y$10$.ajLuUziAHbVRR8XxbOr3.BuHmSivZ8W7Ihkmsmoop4hHWSUOHrJm', 'ADMIN', NULL, TRUE),
(2, 'Agent', 'Service Scolarité', 'scolarite@ensatetouan.ac.ma', 'scolarite', '$2y$10$.ajLuUziAHbVRR8XxbOr3.BuHmSivZ8W7Ihkmsmoop4hHWSUOHrJm', 'AGENT', 1, TRUE),
(3, 'Agent', 'Service des Stages', 'stages@ensatetouan.ac.ma', 'stages', '$2y$10$.ajLuUziAHbVRR8XxbOr3.BuHmSivZ8W7Ihkmsmoop4hHWSUOHrJm', 'AGENT', 2, TRUE);

-- ============================================================================
-- 3. PARAMÈTRES DÉLAIS (Colonnes : type_document, delai_jours)
-- ============================================================================
INSERT INTO parametre_delai (type_document, delai_jours) VALUES
('attestation_scolarite', 5),
('attestation_reussite',  5),
('releve_notes',          5),
('convention_stage',     15);

-- ============================================================================
-- 4. PARAMÈTRES STAGE (Colonnes : type_stage, duree_min_jours, duree_max_jours)
-- ============================================================================
INSERT INTO parametre_stage (type_stage, duree_min_jours, duree_max_jours) VALUES
('Initiation', 14,  60),
('Technique',  30,  90),
('PFA',        30,  90),
('PFE',        90, 180);

-- ============================================================================
-- 5. ANNÉES UNIVERSITAIRES & FILIÈRES
-- ============================================================================
INSERT INTO annee_universitaire (id_annee, annee_debut, annee_fin) VALUES
(1, 2021, 2022),
(2, 2022, 2023),
(3, 2023, 2024),
(4, 2024, 2025),
(5, 2025, 2026);

INSERT INTO filiere (id_filiere, nom_filiere) VALUES
(1, '2AP1'),
(2, '2AP2'),
(3, 'Génie Informatique 1'),
(4, 'Génie Informatique 2'),
(5, 'Génie Informatique 3');

-- ============================================================================
-- 6. ÉTUDIANTES (Nassima, Maryam, Samira, Hanane, Leila)
-- Colonnes : id_etudiant, cin, numero_apogee, nom, prenom, date_naissance, lieu_naissance, email
-- ============================================================================
INSERT INTO etudiant (id_etudiant, cin, numero_apogee, nom, prenom, date_naissance, lieu_naissance, email) VALUES
(1, 'K123456', '20230001', 'El Amrani', 'Nassima', '2004-03-12', 'Tétouan', 'nassima.elamrani@etu.uae.ac.ma'),
(2, 'L234567', '20220001', 'Benali', 'Maryam', '2003-07-25', 'Tanger', 'maryam.benali@etu.uae.ac.ma'),
(3, 'M345678', '20210001', 'Alami', 'Samira', '2002-11-18', 'Chefchaouen', 'samira.alami@etu.uae.ac.ma'),
(4, 'N456789', '20200001', 'Idrissi', 'Hanane', '2001-05-08', 'Larache', 'hanane.idrissi@etu.uae.ac.ma'),
(5, 'P567890', '20190001', 'Mansouri', 'Leila', '2000-09-30', 'Al Hoceima', 'leila.mansouri@etu.uae.ac.ma');

-- ============================================================================
-- 7. INSCRIPTIONS DES ÉTUDIANTES (Niveau 1 à 5 & Contrôles Apogée)
-- Colonnes : id_etudiant, id_filiere, id_annee, niveau, assurance_payee, frais_payes, resultats_publies, deliberation_terminee
-- ============================================================================
INSERT INTO inscription_etudiant (id_etudiant, id_filiere, id_annee, niveau, assurance_payee, frais_payes, resultats_publies, deliberation_terminee) VALUES
-- Nassima (2AP1 - Niveau 1)
(1, 1, 4, 1, TRUE, TRUE, TRUE, TRUE),

-- Maryam (2AP1 puis 2AP2 - Niveau 2)
(2, 1, 3, 1, TRUE, TRUE, TRUE, TRUE),
(2, 2, 4, 2, TRUE, TRUE, TRUE, TRUE),

-- Samira (2AP1 -> 2AP2 -> GI1 - Niveau 3)
(3, 1, 2, 1, TRUE, TRUE, TRUE, TRUE),
(3, 2, 3, 2, TRUE, TRUE, TRUE, TRUE),
(3, 3, 4, 3, TRUE, TRUE, TRUE, TRUE),

-- Hanane (2AP1 -> 2AP2 -> GI1 -> GI2 - Niveau 4)
(4, 1, 1, 1, TRUE, TRUE, TRUE, TRUE),
(4, 2, 2, 2, TRUE, TRUE, TRUE, TRUE),
(4, 3, 3, 3, TRUE, TRUE, TRUE, TRUE),
(4, 4, 4, 4, TRUE, TRUE, TRUE, TRUE),

-- Leila (2AP1 -> 2AP2 -> GI1 -> GI2 -> GI3 - Niveau 5 / PFE)
(5, 1, 1, 1, TRUE, TRUE, TRUE, TRUE),
(5, 2, 2, 2, TRUE, TRUE, TRUE, TRUE),
(5, 3, 3, 3, TRUE, TRUE, TRUE, TRUE),
(5, 4, 4, 4, TRUE, TRUE, TRUE, TRUE),
(5, 5, 5, 5, TRUE, TRUE, TRUE, TRUE);

-- ============================================================================
-- 8. PROFESSEURS
-- ============================================================================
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

-- ============================================================================
-- 9. MODULES
-- ============================================================================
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

-- ============================================================================
-- 10. MODULE FILIÈRE
-- ============================================================================
INSERT INTO module_filiere (id_filiere, id_module, semestre) VALUES
(1, 1, 1), (1, 2, 1), (1, 3, 1), (1, 4, 1), (1, 5, 1), (1, 6, 1),
(1, 7, 2), (1, 8, 2), (1, 9, 2), (1, 10, 2), (1, 11, 2), (1, 12, 2),
(2, 13, 3), (2, 14, 3), (2, 15, 3), (2, 16, 3), (2, 17, 3), (2, 18, 3),
(2, 19, 4), (2, 20, 4), (2, 21, 4), (2, 22, 4), (2, 23, 4), (2, 24, 4),
(3, 25, 5), (3, 26, 5), (3, 27, 5), (3, 28, 5), (3, 29, 5), (3, 30, 5),
(3, 31, 5), (3, 32, 5), (3, 33, 6), (3, 34, 6), (3, 35, 6), (3, 36, 6),
(4, 37, 7), (4, 38, 7), (4, 39, 7), (4, 40, 7), (4, 41, 7), (4, 42, 7),
(5, 54, 9), (5, 55, 9), (5, 56, 9), (5, 57, 9), (5, 58, 9), (5, 61, 10);

-- ============================================================================
-- 11. MODULE PROF
-- ============================================================================
INSERT INTO module_prof (id_prof, id_module) VALUES
(1, 1), (1, 2), (1, 7), (1, 8), (2, 3), (2, 9), (6, 10), (7, 4),
(5, 5), (9, 6), (9, 12), (3, 13), (3, 14), (3, 20), (3, 23),
(4, 15), (4, 16), (4, 22), (2, 21), (7, 17), (5, 18), (9, 19), (9, 24),
(3, 26), (5, 27), (5, 30), (5, 32), (11, 28), (11, 40), (13, 29), (13, 42),
(10, 31), (10, 38), (10, 45), (10, 52), (8, 33), (8, 34), (8, 37), (8, 39),
(8, 48), (8, 50), (12, 35), (12, 36), (12, 41), (12, 46), (12, 54),
(11, 44), (11, 55), (11, 58), (11, 61), (13, 47), (13, 49), (13, 53),
(14, 43), (14, 56), (14, 60);

-- ============================================================================
-- 12. NOTES PÉDAGOGIQUES (Nassima, Maryam, Samira, Hanane, Leila)
-- ============================================================================
INSERT INTO inscrit_module (id_etudiant, id_module, session, note) VALUES
-- Nassima (2AP1 - Semestre 1)
(1, 1, 'Normale', 16.50), (1, 2, 'Normale', 15.00), (1, 3, 'Normale', 14.50),
(1, 4, 'Normale', 17.00), (1, 5, 'Normale', 16.00), (1, 6, 'Normale', 16.50),

-- Maryam (2AP2)
(2, 13, 'Normale', 15.50), (2, 14, 'Normale', 16.00), (2, 15, 'Normale', 14.75),
(2, 16, 'Normale', 17.25), (2, 17, 'Normale', 16.50), (2, 18, 'Normale', 17.00),

-- Samira (GI1)
(3, 25, 'Normale', 17.50), (3, 26, 'Normale', 16.75), (3, 27, 'Normale', 15.50),
(3, 28, 'Normale', 18.00), (3, 29, 'Normale', 16.25), (3, 30, 'Normale', 17.00),

-- Hanane (GI2)
(4, 37, 'Normale', 16.00), (4, 38, 'Normale', 16.50), (4, 39, 'Normale', 15.75),
(4, 40, 'Normale', 17.50), (4, 41, 'Normale', 18.00), (4, 42, 'Normale', 16.25),

-- Leila (GI3)
(5, 54, 'Normale', 17.25), (5, 55, 'Normale', 16.50), (5, 56, 'Normale', 15.75),
(5, 57, 'Normale', 16.00), (5, 58, 'Normale', 17.50), (5, 61, 'Normale', 18.50);

-- ============================================================================
-- 13. DEMANDES
-- Colonnes : id_demande, numero_reference, date_demande, type_document, statut, motif, id_etudiant
-- ============================================================================
INSERT INTO demande (id_demande, numero_reference, date_demande, type_document, statut, motif, id_etudiant, id_service) VALUES
-- Nassima
(1, 'REQ-2024-001', '2024-09-15 10:00:00', 'attestation_scolarite', 'Traitée', NULL, 1, 1),
(2, 'REQ-2024-002', '2024-09-16 11:30:00', 'releve_notes', 'Traitée', NULL, 1, 1),
(3, 'REQ-2024-003', '2024-10-02 10:25:00', 'convention_stage', 'En attente', NULL, 1, 2),

-- Maryam
(4, 'REQ-2024-004', '2024-09-18 09:15:00', 'attestation_scolarite', 'En attente', NULL, 2, 1),
(5, 'REQ-2024-005', '2024-09-20 14:00:00', 'releve_notes', 'Traitée', NULL, 2, 1),
(6, 'REQ-2024-006', '2024-09-22 16:45:00', 'attestation_reussite', 'Traitée', NULL, 2, 1),

-- Samira
(7, 'REQ-2024-007', '2024-09-14 08:30:00', 'releve_notes', 'Traitée', NULL, 3, 1),
(8, 'REQ-2024-008', '2024-09-10 12:00:00', 'convention_stage', 'Traitée', NULL, 3, 2),
(9, 'REQ-2024-009', '2024-09-12 15:20:00', 'attestation_reussite', 'Traitée', NULL, 3, 1),

-- Hanane
(10, 'REQ-2024-010', '2024-09-17 11:10:00', 'attestation_scolarite', 'Traitée', NULL, 4, 1),
(11, 'REQ-2024-011', '2024-09-19 13:40:00', 'releve_notes', 'Traitée', NULL, 4, 1),
(12, 'REQ-2024-012', '2024-10-05 14:30:00', 'convention_stage', 'En attente', NULL, 4, 2),

-- Leila
(13, 'REQ-2024-013', '2024-09-08 09:00:00', 'convention_stage', 'Traitée', NULL, 5, 2),
(14, 'REQ-2024-014', '2024-09-10 10:30:00', 'attestation_reussite', 'Traitée', NULL, 5, 1),
(15, 'REQ-2024-015', '2024-09-25 09:00:00', 'attestation_scolarite', 'Refusée', 'Frais d\'inscription impayés pour l\'année universitaire en cours.', 5, 1);

-- ============================================================================
-- 14. TABLES FILLES DES DEMANDES
-- ============================================================================
-- Attestations de scolarité
INSERT INTO attestation_scolarite (id_attestation, annee_universitaire, organisme_destinataire, nombre_exemplaires, id_demande) VALUES
(1, '2024-2025', 'Consulat Général de France', 2, 1),
(2, '2024-2025', 'Agence Urbaine de Tétouan', 1, 4),
(3, '2024-2025', 'Caisse Nationale de Sécurité Sociale (CNSS)', 1, 10),
(4, '2024-2025', 'Office National des Œuvres Universitaires', 1, 15);

-- Attestations de réussite
INSERT INTO attestation_reussite (id_attestation, annee_universitaire, id_demande) VALUES
(1, '2023-2024', 6),
(2, '2023-2024', 9),
(3, '2023-2024', 14);

-- Relevés de notes
INSERT INTO releve_notes (id_releve, annee_universitaire, semestre, id_demande) VALUES
(1, '2023-2024', 'S1', 2),
(2, '2023-2024', 'S3', 5),
(3, '2023-2024', 'S5', 7),
(4, '2023-2024', 'S7', 11);

-- Conventions de stage
INSERT INTO convention_stage (id_convention, sujet_stage, type_stage, date_debut_stage, date_fin_stage, lieu_stage, indemnite, nom_entreprise, secteur_entreprise, adresse_entreprise, ville_pays_entreprise, nom_responsable_entreprise, email_responsable_entreprise, telephone_responsable_entreprise, nom_tuteur, fonction_tuteur, accord_encadrant, id_demande, id_prof) VALUES
(1, 'Initiation au développement d\'applications mobiles avec Flutter', 'Initiation', '2024-11-01', '2024-12-20', 'Tétouan Shore', 1500.00, 'Digital Innovation Morocco', 'Conseil IT', '45 Boulevard Mohammed V, Tétouan', 'Tétouan, Maroc', 'Fatima Alami', 'rh@digitalinnovation.ma', '0539-987654', 'Imane Chraibi', 'Lead Developer Mobile', FALSE, 3, 8),
(2, 'Développement d\'une plateforme SaaS de gestion scolaire avec React et Node.js', 'PFA', '2025-02-01', '2025-05-31', 'Tétouan Shore', 2500.00, 'Tech Solutions Maroc', 'Technologies de l\'Information', '123 Avenue Hassan II, Tétouan', 'Tétouan, Maroc', 'Mohammed El Amrani', 'contact@techsolutions.ma', '0522-123456', 'Samir Kabbaj', 'Chef de Projet IT', TRUE, 8, 11),
(3, 'Conception et déploiement d\'un pipeline de Deep Learning pour la détection de fraudes', 'PFE', '2025-02-01', '2025-06-30', 'Casablanca Finance City', 4500.00, 'Orange Business Maroc', 'Télécommunications & IA', 'Tour CFC, Boulevard Main Street, Casablanca', 'Casablanca, Maroc', 'Nour-Eddine Fassi', 'stage.orange@orange.com', '0522-112233', 'Tariq Mansouri', 'Directeur Data & AI', TRUE, 13, 11);

-- ============================================================================
-- 15. HISTORIQUE DES ACTIONS (Traçabilité)
-- Colonnes : id_historique, id_demande, id_compte, action, commentaire, date_action
-- ============================================================================
INSERT INTO historique_demande (id_historique, id_demande, id_compte, action, commentaire, date_action) VALUES
(1, 1, NULL, 'DEPOT', 'Dépôt de la demande d\'attestation de scolarité par Nassima El Amrani', '2024-09-15 10:00:00'),
(2, 1, 2, 'VALIDATION', 'Vérification et validation par le service scolarité', '2024-09-15 14:00:00'),
(3, 1, 2, 'GENERATION', 'Attestation de scolarité officielle générée au format PDF', '2024-09-15 14:05:00'),
(4, 1, 2, 'ENVOI', 'Document officiel transmis par email à l\'étudiante', '2024-09-15 14:06:00'),

(5, 8, NULL, 'DEPOT', 'Dépôt de la convention de stage par Samira Alami', '2024-09-10 12:00:00'),
(6, 8, 3, 'CONTROLE', 'Vérification de l\'accord du tuteur et assurance stage', '2024-09-11 09:30:00'),
(7, 8, 3, 'VALIDATION', 'Convention de stage validée et signée par le Service des Stages', '2024-09-11 11:00:00'),

(8, 13, NULL, 'DEPOT', 'Dépôt de convention de stage PFE par Leila Mansouri', '2024-09-08 09:00:00'),
(9, 13, 3, 'VALIDATION', 'Validation du stage PFE avec Orange Business Maroc', '2024-09-09 10:00:00'),

(10, 15, NULL, 'DEPOT', 'Dépôt de demande d\'attestation de scolarité', '2024-09-25 09:00:00'),
(11, 15, 2, 'REFUS', 'Demande refusée : Frais d\'inscription impayés pour l\'année universitaire en cours', '2024-09-25 10:15:00');

-- ============================================================================
-- 16. RÉCLAMATIONS
-- Colonnes : id_reclamation, numero_reference, date_reclamation, nature, objet, description, statut, resultat, reponse, date_reponse, id_demande, id_etudiant, id_compte
-- ============================================================================
INSERT INTO reclamation (id_reclamation, numero_reference, date_reclamation, nature, objet, description, statut, resultat, reponse, date_reponse, id_demande, id_etudiant, id_compte) VALUES
(1, 'REC-2024-001', '2024-09-18 10:00:00', 'Retard', 'Retard dans la délivrance du relevé de notes', 'Bonjour, ma demande de relevé de notes S5 dépasse le délai de 5 jours ouvrés. J\'en ai un besoin urgent pour un dossier de bourse.', 'Clôturée', 'Fondée', 'Votre relevé de notes a été traité en priorité et envoyé par email. Veuillez vérifier votre boîte de réception.', '2024-09-20 10:30:00', 7, 3, 2),
(2, 'REC-2024-002', '2024-09-26 14:00:00', 'Refus contesté', 'Contestation du motif de refus de l\'attestation de scolarité', 'Bonjour, je souhaite contester le refus de mon attestation. Je pense que ma situation financière est en règle.', 'Clôturée', 'Non fondée', 'Après vérification auprès de la régie des recettes, votre quittance de paiement pour l\'année 2024-2025 n\'est pas encore enregistrée. Merci de présenter votre reçu à l\'accueil.', '2024-09-27 11:20:00', 15, 5, 2);

-- ============================================================================
-- FIN DU SCRIPT
-- ============================================================================
