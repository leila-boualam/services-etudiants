<?php

declare(strict_types=1);

/**
 * Handlers — Espace étudiant
 * Tâche 1 : formulaire de demande, vérification de l'étudiant, suivi
 *
 * Routes (déclarées dans backend/index.php) :
 *   - POST /api/requests (handle_create_request)
 *   - POST /api/students/validate (handle_validate_student)
 *   - POST /api/students/history (handle_get_student_history)
 *   - GET  /api/academic-years, /api/semesters, /api/supervisors
 */

// ----------------------------------------------------
// Création de la demande
// ----------------------------------------------------

function handle_create_request(PDO $pdo): void
{
    $input = json_decode(file_get_contents('php://input'), true);
    if (json_last_error() !== JSON_ERROR_NONE) {
        send_error('Invalid JSON', 400);
    }

    if (!isset($input['studentId']) || !isset($input['documentType'])) {
        send_error('Champs obligatoires manquants: studentId, documentType', 400);
    }

    // Vérifier l'étudiant
    $stmt = $pdo->prepare('SELECT id_etudiant, email, prenom, nom, numero_apogee FROM etudiant WHERE id_etudiant = :id');
    $stmt->execute([':id' => $input['studentId']]);
    $student = $stmt->fetch();
    if (!$student) {
        send_error('Étudiant introuvable', 404);
    }

    $docType = map_document_type($input['documentType']);
    $allowedTypes = ['attestation_scolarite', 'attestation_reussite', 'releve_notes', 'convention_stage'];
    if (!in_array($docType, $allowedTypes, true)) {
        send_error('Type de document non valide: ' . $input['documentType'], 400);
    }

    // Référence
    $referenceNumber = $input['referenceNumber'] ?? null;
    if (!$referenceNumber) {
        $year = date('Y');
        $stmtCount = $pdo->prepare("SELECT COUNT(*) as cnt FROM demande WHERE numero_reference LIKE :pattern");
        $stmtCount->execute([':pattern' => "REQ-$year-%"]);
        $count = (int)($stmtCount->fetch()['cnt'] ?? 0);
        $referenceNumber = 'REQ-' . $year . '-' . str_pad((string)($count + 1), 3, '0', STR_PAD_LEFT);
    }

    $pdo->beginTransaction();
    try {
        // Insérer dans demande
        $stmtIns = $pdo->prepare('
            INSERT INTO demande (numero_reference, type_document, statut, date_demande, id_etudiant)
            VALUES (:ref, :type, "En attente", NOW(), :studentId)
        ');
        $stmtIns->execute([
            ':ref' => $referenceNumber,
            ':type' => $docType,
            ':studentId' => $input['studentId'],
        ]);
        $idDemande = (int)$pdo->lastInsertId();

        // Insérer dans table spécialisée
        if ($docType === 'attestation_scolarite') {
            $annee = $input['academicYear'] ?? date('Y') . '-' . (date('Y') + 1);
            $organisme = !empty($input['targetOrganization']) ? trim($input['targetOrganization']) : 'Toutes administrations';
            $nbExemplaires = !empty($input['copiesCount']) ? max(1, min(10, (int)$input['copiesCount'])) : 1;

            $stmtAsc = $pdo->prepare('
                INSERT INTO attestation_scolarite (annee_universitaire, organisme_destinataire, nombre_exemplaires, id_demande)
                VALUES (:annee, :organisme, :nb, :demande)
            ');
            $stmtAsc->execute([
                ':annee' => $annee,
                ':organisme' => $organisme,
                ':nb' => $nbExemplaires,
                ':demande' => $idDemande,
            ]);
        } elseif ($docType === 'attestation_reussite') {
            $annee = $input['academicYear'] ?? date('Y') - 1 . '-' . date('Y');
            $stmtAr = $pdo->prepare('
                INSERT INTO attestation_reussite (annee_universitaire, id_demande)
                VALUES (:annee, :demande)
            ');
            $stmtAr->execute([':annee' => $annee, ':demande' => $idDemande]);
        } elseif ($docType === 'releve_notes') {
            $annee = $input['academicYear'] ?? date('Y') - 1 . '-' . date('Y');
            $semestre = $input['semester'] ?? 'S1';
            $stmtRn = $pdo->prepare('
                INSERT INTO releve_notes (annee_universitaire, semestre, id_demande)
                VALUES (:annee, :semestre, :demande)
            ');
            $stmtRn->execute([':annee' => $annee, ':semestre' => $semestre, ':demande' => $idDemande]);
        } elseif ($docType === 'convention_stage') {
            // Identifier le professeur encadrant
            $idProf = null;
            if (!empty($input['academicSupervisorId'])) {
                $idProf = (int)$input['academicSupervisorId'];
            } elseif (!empty($input['academicSupervisor'])) {
                $supName = trim(preg_replace('/^(Dr\.?|Pr\.?|Prof\.?)\s+/i', '', $input['academicSupervisor']));
                $stmtProf = $pdo->prepare('SELECT id_prof FROM professeur WHERE est_encadrant = 1 AND (CONCAT(prenom, " ", nom) LIKE :n OR CONCAT(nom, " ", prenom) LIKE :n) LIMIT 1');
                $stmtProf->execute([':n' => '%' . $supName . '%']);
                $idProf = $stmtProf->fetchColumn() ?: null;
            }
            if (!$idProf) {
                $idProf = (int)$pdo->query('SELECT id_prof FROM professeur WHERE est_encadrant = 1 LIMIT 1')->fetchColumn() ?: 1;
            }

            $stageType = in_array($input['stageType'] ?? '', ['Initiation', 'Technique', 'PFA', 'PFE']) ? $input['stageType'] : 'Technique';
            $debut = !empty($input['stageStartDate']) ? date('Y-m-d', strtotime($input['stageStartDate'])) : date('Y-m-d');
            $fin = !empty($input['stageEndDate']) ? date('Y-m-d', strtotime($input['stageEndDate'])) : date('Y-m-d', strtotime('+30 days'));

            $stmtCs = $pdo->prepare('
                INSERT INTO convention_stage (
                    sujet_stage, type_stage, date_debut_stage, date_fin_stage, lieu_stage, indemnite,
                    nom_entreprise, secteur_entreprise, adresse_entreprise, ville_pays_entreprise,
                    nom_responsable_entreprise, email_responsable_entreprise, telephone_responsable_entreprise,
                    nom_tuteur, fonction_tuteur, accord_encadrant, id_demande, id_prof
                ) VALUES (
                    :sujet, :type_stage, :debut, :fin, :lieu, :indemnite,
                    :nom_ent, :secteur, :adr, :ville,
                    :resp_nom, :resp_email, :resp_tel,
                    :tuteur_nom, :tuteur_fonc, 0, :demande, :prof
                )
            ');
            $stmtCs->execute([
                ':sujet' => $input['stageSubject'] ?? 'Stage d\'application en entreprise',
                ':type_stage' => $stageType,
                ':debut' => $debut,
                ':fin' => $fin,
                ':lieu' => $input['stageLocation'] ?? ($input['companyCityCountry'] ?? 'Maroc'),
                ':indemnite' => !empty($input['indemnity']) ? (float)$input['indemnity'] : null,
                ':nom_ent' => $input['companyName'] ?? 'Entreprise Partenaire',
                ':secteur' => $input['companySector'] ?? 'Informatique / Ingénierie',
                ':adr' => $input['companyAddress'] ?? 'Non spécifiée',
                ':ville' => $input['companyCityCountry'] ?? 'Tétouan, Maroc',
                ':resp_nom' => $input['supervisorName'] ?? 'Direction RH',
                ':resp_email' => $input['supervisorEmail'] ?? 'contact@entreprise.ma',
                ':resp_tel' => $input['supervisorPhone'] ?? '0500000000',
                ':tuteur_nom' => $input['tutorName'] ?? ($input['supervisorName'] ?? 'Tuteur Entreprise'),
                ':tuteur_fonc' => $input['tutorFunction'] ?? 'Responsable de stage',
                ':demande' => $idDemande,
                ':prof' => $idProf,
            ]);
        }

        // Enregistrer la traçabilité dans historique_demande
        $stmtHist = $pdo->prepare('
            INSERT INTO historique_demande (id_demande, id_compte, action, commentaire, date_action)
            VALUES (:demande, NULL, "DEPOT", :comm, NOW())
        ');
        $stmtHist->execute([
            ':demande' => $idDemande,
            ':comm' => 'Dépôt initial de la demande ' . $referenceNumber . ' par l\'étudiant',
        ]);

        $pdo->commit();
    } catch (\Throwable $e) {
        $pdo->rollBack();
        error_log('Erreur création demande: ' . $e->getMessage());
        send_error('Erreur lors de la création de la demande: ' . $e->getMessage(), 500);
    }

    // Email de confirmation (asynchrone / non bloquant)
    try {
        if (file_exists(BACKEND_DIR . '/EmailService.php')) {
            require_once BACKEND_DIR . '/EmailService.php';
            $subject = "Confirmation de votre demande - " . $referenceNumber;
            $details = [
                'Référence' => $referenceNumber,
                'Type de document' => document_type_label($docType),
                'Date' => date('d/m/Y H:i'),
            ];
            $tableHtml = format_request_details_table($details);
            $msgHtml = "<p>Bonjour " . htmlspecialchars($student['prenom'] . ' ' . $student['nom']) . ",</p>"
                     . "<p>Votre demande a été enregistrée avec succès sous la référence <strong>$referenceNumber</strong>.</p>"
                     . $tableHtml
                     . "<p>Le service traitera votre dossier dans les meilleurs délais.</p>";
            send_email_to_student($student['email'], $subject, $msgHtml, true);
        }
    } catch (\Throwable $e) {
        error_log('Erreur envoi email confirmation: ' . $e->getMessage());
    }

    send_json(['ok' => true, 'id' => (string)$idDemande, 'referenceNumber' => $referenceNumber], 201);
}


// ----------------------------------------------------
// Vérification de l'étudiant et historique académique
// ----------------------------------------------------

function handle_validate_student(PDO $pdo): void
{
    $input = json_decode(file_get_contents('php://input'), true);
    if (!isset($input['email'], $input['apogee'], $input['cin'])) {
        send_error('Champs requis: email, apogee, cin', 400);
    }

    $sql = <<<SQL
SELECT 
    e.id_etudiant, e.email, e.numero_apogee, e.cin, e.nom, e.prenom, e.date_naissance, e.lieu_naissance,
    ie.niveau, ie.assurance_payee, ie.frais_payes, ie.resultats_publies, ie.deliberation_terminee,
    f.nom_filiere
FROM etudiant e
LEFT JOIN inscription_etudiant ie ON ie.id_etudiant = e.id_etudiant
    AND ie.id_annee = (SELECT MAX(id_annee) FROM inscription_etudiant WHERE id_etudiant = e.id_etudiant)
LEFT JOIN filiere f ON f.id_filiere = ie.id_filiere
WHERE e.email = :email AND e.numero_apogee = :apogee AND e.cin = :cin
SQL;

    $stmt = $pdo->prepare($sql);
    $stmt->execute([
        ':email' => trim($input['email']),
        ':apogee' => trim($input['apogee']),
        ':cin' => trim($input['cin']),
    ]);
    $student = $stmt->fetch();

    if (!$student) {
        send_json(['valid' => false, 'student' => null]);
    }

    send_json([
        'valid' => true,
        'student' => [
            'id' => (string)$student['id_etudiant'],
            'email' => $student['email'],
            'apogee' => $student['numero_apogee'],
            'cin' => $student['cin'],
            'firstName' => $student['prenom'],
            'lastName' => $student['nom'],
            'filiere' => $student['nom_filiere'],
            'niveau' => $student['niveau'],
            'dateNaissance' => $student['date_naissance'],
            'lieuNaissance' => $student['lieu_naissance'],
            'assurancePayee' => (bool)$student['assurance_payee'],
            'fraisPayes' => (bool)$student['frais_payes'],
            'resultatsPublies' => (bool)$student['resultats_publies'],
            'deliberationTerminee' => (bool)$student['deliberation_terminee'],
        ],
    ]);
}


function handle_get_student_history(PDO $pdo): void
{
    $input = json_decode(file_get_contents('php://input'), true);
    if (!isset($input['studentId'])) {
        send_error('studentId requis', 400);
    }

    try {
        $sql = <<<SQL
SELECT DISTINCT 
    CONCAT(au.annee_debut, '-', au.annee_fin) as annee_universitaire,
    mf.semestre
FROM inscrit_module im
JOIN module_filiere mf ON mf.id_module = im.id_module
JOIN inscription_etudiant ie ON ie.id_etudiant = im.id_etudiant AND ie.id_filiere = mf.id_filiere
JOIN annee_universitaire au ON au.id_annee = ie.id_annee
WHERE im.id_etudiant = :studentId
ORDER BY au.annee_debut DESC, mf.semestre ASC
SQL;
        $stmt = $pdo->prepare($sql);
        $stmt->execute([':studentId' => $input['studentId']]);
        $rows = $stmt->fetchAll();

        $history = [];
        foreach ($rows as $r) {
            $year = $r['annee_universitaire'];
            $sem = 'S' . $r['semestre'];
            if (!isset($history[$year])) {
                $history[$year] = ['year' => $year, 'semesters' => []];
            }
            if (!in_array($sem, $history[$year]['semesters'], true)) {
                $history[$year]['semesters'][] = $sem;
            }
        }
        send_json(array_values($history));
    } catch (\PDOException $e) {
        send_error('Erreur historique étudiant: ' . $e->getMessage(), 500);
    }
}


// ----------------------------------------------------
// Listes du formulaire (années, semestres, encadrants)
// ----------------------------------------------------

function handle_get_academic_years(PDO $pdo): void
{
    $stmt = $pdo->query('SELECT annee_debut, annee_fin FROM annee_universitaire ORDER BY annee_debut DESC');
    $years = $stmt->fetchAll();
    $formatted = array_map(fn($y) => $y['annee_debut'] . '-' . $y['annee_fin'], $years);
    if (empty($formatted)) {
        $formatted = ['2024-2025', '2023-2024', '2022-2023', '2021-2022'];
    }
    send_json($formatted);
}

function handle_get_semesters(PDO $pdo): void
{
    $stmt = $pdo->query('SELECT DISTINCT semestre FROM module_filiere ORDER BY semestre');
    $rows = $stmt->fetchAll();
    $sems = array_map(fn($r) => 'S' . $r['semestre'], $rows);
    if (empty($sems)) {
        $sems = ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8', 'S9', 'S10'];
    }
    send_json($sems);
}

function handle_get_supervisors(PDO $pdo): void
{
    $stmt = $pdo->query('SELECT id_prof, nom, prenom FROM professeur WHERE est_encadrant = 1 ORDER BY nom, prenom');
    $rows = $stmt->fetchAll();
    $list = array_map(fn($p) => 'Dr. ' . $p['prenom'] . ' ' . $p['nom'], $rows);
    send_json($list);
}
