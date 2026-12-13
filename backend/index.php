<?php

declare(strict_types=1);

require __DIR__ . '/Database.php';
require __DIR__ . '/helpers.php';

// Charger les dépendances Composer si disponibles
if (file_exists(__DIR__ . '/vendor/autoload.php')) {
    require_once __DIR__ . '/vendor/autoload.php';
}

// Récupérer le chemin de la requête
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?: '';

// Normaliser le chemin pour que le routeur commence toujours par /api
$apiPos = strpos($path, '/api');
if ($apiPos !== false) {
    $path = substr($path, $apiPos);
} elseif (!str_starts_with($path, '/api')) {
    if (isset($_SERVER['SCRIPT_NAME']) && strpos($_SERVER['SCRIPT_NAME'], 'index.php') !== false) {
        $pathInfo = $_SERVER['PATH_INFO'] ?? '';
        if ($pathInfo && str_starts_with($pathInfo, '/api')) {
            $path = $pathInfo;
        } else {
            $requestUri = $_SERVER['REQUEST_URI'] ?? '';
            $queryPos = strpos($requestUri, '?');
            if ($queryPos !== false) {
                $requestUri = substr($requestUri, 0, $queryPos);
            }
            $apiPos = strpos($requestUri, '/api');
            if ($apiPos !== false) {
                $path = substr($requestUri, $apiPos);
            }
        }
    }
}

// S'assurer que le chemin commence par /api
if (!str_starts_with($path, '/api')) {
    http_response_code(404);
    header('Content-Type: application/json');
    echo json_encode(['error' => 'Route not found']);
    exit;
}

// CORS headers
$isPdfDownload = preg_match('#^/api/requests/([^/]+)/download$#', $path);
if (!$isPdfDownload) {
    header('Access-Control-Allow-Origin: *');
    header('Access-Control-Allow-Methods: GET, POST, PATCH, PUT, DELETE, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, Authorization');
    header('Access-Control-Allow-Credentials: true');
    if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
        http_response_code(200);
        exit;
    }
}

try {
    $db = new Database();
    $pdo = $db->getConnection();
} catch (\Throwable $e) {
    error_log('Database connection error: ' . $e->getMessage());
    send_error('Erreur de connexion à la base de données: ' . $e->getMessage(), 500);
}
$method = $_SERVER['REQUEST_METHOD'];

// Router
switch (true) {
    case $path === '/api/health':
        send_json(['status' => 'ok', 'timestamp' => time(), 'db' => 'plateforme_demandes']);
        break;

    case $path === '/api/requests' && $method === 'GET':
        handle_get_requests($pdo);
        break;

    case $path === '/api/requests' && $method === 'POST':
        handle_create_request($pdo);
        break;

    case preg_match('#^/api/requests/([^/]+)/status$#', $path, $matches) && in_array($method, ['POST', 'PATCH'], true):
        handle_update_request_status($pdo, $matches[1]);
        break;

    case preg_match('#^/api/requests/([^/]+)/history$#', $path, $matches) && $method === 'GET':
        handle_get_request_history($pdo, $matches[1]);
        break;

    case preg_match('#^/api/requests/([^/]+)/send-email$#', $path, $matches) && $method === 'POST':
        handle_send_email($pdo, $matches[1]);
        break;

    case preg_match('#^/api/requests/([^/]+)/download$#', $path, $matches) && $method === 'GET':
        handle_download_document($pdo, $matches[1]);
        break;

    case $path === '/api/complaints' && $method === 'GET':
        handle_get_complaints($pdo);
        break;

    case $path === '/api/complaints' && $method === 'POST':
        handle_create_complaint($pdo);
        break;

    case preg_match('#^/api/complaints/([^/]+)/response$#', $path, $matches) && $method === 'POST':
        handle_respond_to_complaint($pdo, $matches[1]);
        break;

    case preg_match('#^/api/complaints/([^/]+)$#', $path, $matches) && $method === 'GET':
        handle_get_complaint_details($pdo, $matches[1]);
        break;

    case $path === '/api/students/validate' && $method === 'POST':
        handle_validate_student($pdo);
        break;

    case $path === '/api/login' && $method === 'POST':
        handle_login($pdo);
        break;

    case $path === '/api/academic-years' && $method === 'GET':
        handle_get_academic_years($pdo);
        break;

    case $path === '/api/semesters' && $method === 'GET':
        handle_get_semesters($pdo);
        break;

    case $path === '/api/supervisors' && $method === 'GET':
        handle_get_supervisors($pdo);
        break;

    case $path === '/api/services' && $method === 'GET':
        handle_get_services($pdo);
        break;

    case $path === '/api/parameters/delays' && $method === 'GET':
        handle_get_delay_parameters($pdo);
        break;

    case $path === '/api/parameters/delays' && $method === 'PUT':
        handle_update_delay_parameter($pdo);
        break;

    case $path === '/api/parameters/stages' && $method === 'GET':
        handle_get_stage_parameters($pdo);
        break;

    case $path === '/api/parameters/stages' && $method === 'PUT':
        handle_update_stage_parameter($pdo);
        break;

    case $path === '/api/students/demands' && $method === 'POST':
        handle_get_student_demands($pdo);
        break;

    case $path === '/api/students/history' && $method === 'POST':
        handle_get_student_history($pdo);
        break;

    default:
        send_error('Route not found: ' . $path, 404);
}

// ----------------------------------------------------
// Handlers Demandes
// ----------------------------------------------------

function handle_get_requests(PDO $pdo): void
{
    try {
        $serviceFilter = $_GET['service'] ?? null;
        $whereSql = "";
        if ($serviceFilter === 'SCOLARITE') {
            $whereSql = "WHERE d.type_document IN ('attestation_scolarite', 'attestation_reussite', 'releve_notes')";
        } elseif ($serviceFilter === 'CONVENTION_STAGE') {
            $whereSql = "WHERE d.type_document = 'convention_stage'";
        }

        $sql = <<<SQL
SELECT 
  d.id_demande,
  d.numero_reference,
  d.type_document,
  d.statut,
  d.motif,
  d.date_demande,
  d.id_etudiant,
  e.email AS etu_email,
  e.numero_apogee AS etu_apogee,
  e.cin AS etu_cin,
  e.nom AS etu_nom,
  e.prenom AS etu_prenom,
  e.date_naissance AS etu_date_naissance,
  e.lieu_naissance AS etu_lieu_naissance,
  ie.niveau AS etu_niveau,
  ie.assurance_payee,
  ie.frais_payes,
  ie.resultats_publies,
  ie.deliberation_terminee,
  f.nom_filiere AS filiere_nom,
  ar.annee_universitaire AS ar_annee,
  rn.annee_universitaire AS rn_annee,
  rn.semestre AS rn_semestre,
  asc_tab.annee_universitaire AS asc_annee,
  asc_tab.organisme_destinataire AS asc_organisme,
  asc_tab.nombre_exemplaires AS asc_exemplaires,
  cs.id_convention,
  cs.sujet_stage,
  cs.type_stage,
  cs.date_debut_stage,
  cs.date_fin_stage,
  cs.lieu_stage,
  cs.indemnite,
  cs.nom_entreprise,
  cs.secteur_entreprise,
  cs.adresse_entreprise,
  cs.ville_pays_entreprise,
  cs.nom_responsable_entreprise,
  cs.email_responsable_entreprise,
  cs.telephone_responsable_entreprise,
  cs.nom_tuteur,
  cs.fonction_tuteur,
  cs.accord_encadrant,
  cs.id_prof,
  p.nom AS prof_nom,
  p.prenom AS prof_prenom
FROM demande d
JOIN etudiant e ON e.id_etudiant = d.id_etudiant
LEFT JOIN inscription_etudiant ie ON ie.id_etudiant = e.id_etudiant 
    AND ie.id_annee = (SELECT MAX(id_annee) FROM inscription_etudiant WHERE id_etudiant = e.id_etudiant)
LEFT JOIN filiere f ON f.id_filiere = ie.id_filiere
LEFT JOIN attestation_reussite ar ON ar.id_demande = d.id_demande
LEFT JOIN releve_notes rn ON rn.id_demande = d.id_demande
LEFT JOIN attestation_scolarite asc_tab ON asc_tab.id_demande = d.id_demande
LEFT JOIN convention_stage cs ON cs.id_demande = d.id_demande
LEFT JOIN professeur p ON p.id_prof = cs.id_prof
$whereSql
ORDER BY d.date_demande DESC
SQL;

        $stmt = $pdo->query($sql);
        $rows = $stmt->fetchAll();
    } catch (\PDOException $e) {
        error_log('Erreur récupération demandes: ' . $e->getMessage());
        send_error('Erreur lors de la récupération des demandes: ' . $e->getMessage(), 500);
    }

    $payload = array_map(function ($row) {
        $docType = map_document_type($row['type_document']);
        $status = map_status($row['statut']);

        $academicYear = $row['ar_annee'] ?? $row['rn_annee'] ?? $row['asc_annee'];
        $isStage = ($row['type_document'] === 'convention_stage');

        return [
            'id' => (string)$row['id_demande'],
            'referenceNumber' => $row['numero_reference'],
            'studentId' => (string)$row['id_etudiant'],
            'documentType' => $docType,
            'status' => $status,
            'serviceCode' => $isStage ? 'CONVENTION_STAGE' : 'SCOLARITE',
            'serviceName' => $isStage ? 'Service des Stages' : 'Service Scolarité',
            'rejectionReason' => $row['motif'],
            'createdAt' => $row['date_demande'],
            'processedAt' => ($status === 'accepted' || $status === 'rejected') ? $row['date_demande'] : null,
            'academicYear' => $academicYear,
            'semester' => $row['rn_semestre'],
            'targetOrganization' => $row['asc_organisme'],
            'copiesCount' => $row['asc_exemplaires'] ? (int)$row['asc_exemplaires'] : 1,
            'stageType' => $row['type_stage'],
            'stageLocation' => $row['lieu_stage'],
            'indemnity' => $row['indemnite'],
            'companyName' => $row['nom_entreprise'],
            'companySector' => $row['secteur_entreprise'],
            'companyAddress' => $row['adresse_entreprise'],
            'companyCityCountry' => $row['ville_pays_entreprise'],
            'supervisorName' => $row['nom_responsable_entreprise'],
            'supervisorEmail' => $row['email_responsable_entreprise'],
            'supervisorPhone' => $row['telephone_responsable_entreprise'],
            'tutorName' => $row['nom_tuteur'],
            'tutorFunction' => $row['fonction_tuteur'],
            'academicApproval' => (bool)$row['accord_encadrant'],
            'stageStartDate' => $row['date_debut_stage'],
            'stageEndDate' => $row['date_fin_stage'],
            'stageSubject' => $row['sujet_stage'],
            'academicSupervisor' => trim(($row['prof_prenom'] ?? '') . ' ' . ($row['prof_nom'] ?? '')) ?: null,
            'academicSupervisorId' => $row['id_prof'] ? (string)$row['id_prof'] : null,
            'serviceCode' => ($docType === 'convention_stage') ? 'CONVENTION_STAGE' : 'SCOLARITE',
            'student' => [
                'id' => (string)$row['id_etudiant'],
                'email' => $row['etu_email'],
                'apogee' => $row['etu_apogee'],
                'cin' => $row['etu_cin'],
                'firstName' => $row['etu_prenom'],
                'lastName' => $row['etu_nom'],
                'filiere' => $row['filiere_nom'],
                'niveau' => $row['etu_niveau'],
                'assurancePayee' => (bool)$row['assurance_payee'],
                'fraisPayes' => (bool)$row['frais_payes'],
                'resultatsPublies' => (bool)$row['resultats_publies'],
                'deliberationTerminee' => (bool)$row['deliberation_terminee'],
            ],
        ];
    }, $rows);

    send_json($payload);
}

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
        if (file_exists(__DIR__ . '/EmailService.php')) {
            require_once __DIR__ . '/EmailService.php';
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

function handle_update_request_status(PDO $pdo, string $id): void
{
    $input = json_decode(file_get_contents('php://input'), true);
    if (!isset($input['status'])) {
        send_error('Statut requis', 400);
    }

    $frontendStatus = $input['status']; // 'accepted', 'rejected', 'pending'
    $dbStatus = map_status_to_db($frontendStatus);
    $adminId = !empty($input['adminId']) ? (int)$input['adminId'] : null;
    $motif = !empty($input['rejectionReason']) ? trim($input['rejectionReason']) : null;

    if ($dbStatus === 'Refusée' && empty($motif)) {
        $motif = 'Demande non conforme aux critères requis.';
    }

    $stmtCheck = $pdo->prepare('SELECT d.*, e.email, e.prenom, e.nom FROM demande d JOIN etudiant e ON e.id_etudiant = d.id_etudiant WHERE d.id_demande = :id');
    $stmtCheck->execute([':id' => $id]);
    $demande = $stmtCheck->fetch();
    if (!$demande) {
        send_error('Demande introuvable', 404);
    }

    // Séparation stricte des responsabilités (Rapport de Conception - Figure 1 & Section 3)
    if ($adminId) {
        $stmtC = $pdo->prepare('
            SELECT c.*, s.code AS service_code 
            FROM compte c 
            LEFT JOIN service s ON s.id_service = c.id_service 
            WHERE c.id_compte = :id
        ');
        $stmtC->execute([':id' => $adminId]);
        $compte = $stmtC->fetch();

        if ($compte && $compte['role'] === 'AGENT') {
            $isStage = ($demande['type_document'] === 'convention_stage');
            if ($isStage && $compte['service_code'] !== 'CONVENTION_STAGE') {
                send_error("Accès refusé : Le traitement des conventions de stage est réservé au Service des Stages.", 403);
            }
            if (!$isStage && $compte['service_code'] !== 'SCOLARITE') {
                send_error("Accès refusé : Le traitement des attestations et relevés de notes est réservé au Service Scolarité.", 403);
            }
        }
    }

    $pdo->beginTransaction();
    try {
        $stmtUp = $pdo->prepare('UPDATE demande SET statut = :statut, motif = :motif WHERE id_demande = :id');
        $stmtUp->execute([
            ':statut' => $dbStatus,
            ':motif' => ($dbStatus === 'Refusée') ? $motif : null,
            ':id' => $id,
        ]);

        // Historique
        $action = ($dbStatus === 'Traitée') ? 'VALIDATION' : (($dbStatus === 'Refusée') ? 'REFUS' : 'REOUVERTURE');
        $commentaire = ($dbStatus === 'Refusée') ? "Motif de refus: $motif" : "Statut passé à $dbStatus";

        $stmtHist = $pdo->prepare('
            INSERT INTO historique_demande (id_demande, id_compte, action, commentaire, date_action)
            VALUES (:demande, :compte, :action, :comm, NOW())
        ');
        $stmtHist->execute([
            ':demande' => $id,
            ':compte' => $adminId,
            ':action' => $action,
            ':comm' => $commentaire,
        ]);

        $pdo->commit();
    } catch (\Throwable $e) {
        $pdo->rollBack();
        error_log('Erreur mise à jour statut: ' . $e->getMessage());
        send_error('Erreur mise à jour statut: ' . $e->getMessage(), 500);
    }

    // Traitement automatique email
    try {
        if (file_exists(__DIR__ . '/EmailService.php')) {
            require_once __DIR__ . '/EmailService.php';
            $ref = $demande['numero_reference'];
            $docLabel = document_type_label($demande['type_document']);

            if ($dbStatus === 'Traitée') {
                $subject = "Votre document est prêt - Référence $ref";
                $message = "Bonjour {$demande['prenom']} {$demande['nom']},\n\nVotre demande de $docLabel a été traitée avec succès. Veuillez trouver ci-joint votre document en format PDF.\n\nCordialement,\nService Scolarité ENSA Tétouan";
                $attachment = generate_pdf_attachment($pdo, $id);
                $resEmail = send_email_to_student($demande['email'], $subject, $message, true, $attachment);

                $pdo->prepare('INSERT INTO historique_demande (id_demande, id_compte, action, commentaire, date_action) VALUES (:d, :c, "ENVOI", :comm, NOW())')
                    ->execute([
                        ':d' => $id,
                        ':c' => $adminId,
                        ':comm' => 'Email avec pièce jointe ' . ($resEmail['sent'] ? 'envoyé avec succès' : 'échec envoi'),
                    ]);
            } elseif ($dbStatus === 'Refusée') {
                $subject = "Information concernant votre demande - Référence $ref";
                $message = "Bonjour {$demande['prenom']} {$demande['nom']},\n\nVotre demande de $docLabel a été refusée pour le motif suivant :\n$motif\n\nPour toute réclamation, vous pouvez utiliser l'espace dédié sur la plateforme.\n\nCordialement,\nService Scolarité ENSA Tétouan";
                send_email_to_student($demande['email'], $subject, $message, true);
            }
        }
    } catch (\Throwable $e) {
        error_log('Erreur envoi email automatique: ' . $e->getMessage());
    }

    send_json(['ok' => true]);
}

function handle_get_request_history(PDO $pdo, string $id): void
{
    try {
        $stmt = $pdo->prepare('
            SELECT h.*, c.nom, c.prenom, c.role, s.nom_service
            FROM historique_demande h
            LEFT JOIN compte c ON c.id_compte = h.id_compte
            LEFT JOIN service s ON s.id_service = c.id_service
            WHERE h.id_demande = :id
            ORDER BY h.date_action DESC
        ');
        $stmt->execute([':id' => $id]);
        $rows = $stmt->fetchAll();

        $history = array_map(function ($r) {
            $actor = 'Système';
            if ($r['nom']) {
                $actor = trim($r['prenom'] . ' ' . $r['nom']) . ' (' . $r['role'] . ')';
            }
            return [
                'id' => (int)$r['id_historique'],
                'requestId' => (string)$r['id_demande'],
                'action' => $r['action'],
                'comment' => $r['commentaire'],
                'accountName' => $actor,
                'date' => $r['date_action'],
            ];
        }, $rows);

        send_json($history);
    } catch (\PDOException $e) {
        send_error('Erreur historique: ' . $e->getMessage(), 500);
    }
}

function handle_send_email(PDO $pdo, string $id): void
{
    $input = json_decode(file_get_contents('php://input'), true);
    $stmt = $pdo->prepare('SELECT d.*, e.email, e.nom, e.prenom FROM demande d JOIN etudiant e ON e.id_etudiant = d.id_etudiant WHERE d.id_demande = :id');
    $stmt->execute([':id' => $id]);
    $request = $stmt->fetch();
    if (!$request) {
        send_error('Demande introuvable', 404);
    }

    $to = $request['email'];
    $subject = $input['subject'] ?? ("Mise à jour concernant votre demande " . $request['numero_reference']);
    $message = $input['message'] ?? ("Bonjour " . $request['prenom'] . " " . $request['nom'] . ",\n\nVotre demande " . $request['numero_reference'] . " a le statut : " . $request['statut']);

    $attachment = null;
    if ($request['statut'] === 'Traitée') {
        $attachment = generate_pdf_attachment($pdo, $id);
    }

    $sent = false;
    $msg = 'EmailService non configuré';
    if (file_exists(__DIR__ . '/EmailService.php')) {
        require_once __DIR__ . '/EmailService.php';
        $res = send_email_to_student($to, $subject, $message, true, $attachment);
        $sent = $res['sent'];
        $msg = $res['message'];
    }

    send_json(['ok' => true, 'email' => $to, 'sent' => $sent, 'message' => $msg]);
}

// ----------------------------------------------------
// Handlers Réclamations
// ----------------------------------------------------

function handle_get_complaints(PDO $pdo): void
{
    try {
        $serviceFilter = $_GET['service'] ?? null;
        $whereSql = "";
        if ($serviceFilter === 'SCOLARITE') {
            $whereSql = "WHERE d.type_document IN ('attestation_scolarite', 'attestation_reussite', 'releve_notes')";
        } elseif ($serviceFilter === 'CONVENTION_STAGE') {
            $whereSql = "WHERE d.type_document = 'convention_stage'";
        }

        $sql = <<<SQL
SELECT 
  r.id_reclamation,
  r.numero_reference,
  r.date_reclamation,
  r.nature,
  r.objet,
  r.description,
  r.statut,
  r.resultat,
  r.reponse,
  r.date_reponse,
  r.id_demande,
  d.type_document AS demande_type,
  d.numero_reference AS demande_ref,
  e.email AS etu_email,
  e.numero_apogee AS etu_apogee,
  e.cin AS etu_cin,
  c.nom AS admin_nom,
  c.prenom AS admin_prenom
FROM reclamation r
JOIN etudiant e ON e.id_etudiant = r.id_etudiant
LEFT JOIN demande d ON d.id_demande = r.id_demande
LEFT JOIN compte c ON c.id_compte = r.id_compte
$whereSql
ORDER BY r.date_reclamation DESC
SQL;
        $rows = $pdo->query($sql)->fetchAll();
    } catch (\PDOException $e) {
        send_error('Erreur récupération réclamations: ' . $e->getMessage(), 500);
    }

    $payload = array_map(function ($row) {
        $isResolved = ($row['statut'] === 'Clôturée');
        $isStage = ($row['demande_type'] === 'convention_stage');
        return [
            'id' => (string)$row['id_reclamation'],
            'referenceNumber' => $row['numero_reference'],
            'studentEmail' => $row['etu_email'],
            'apogee' => $row['etu_apogee'],
            'cin' => $row['etu_cin'],
            'nature' => $row['nature'],
            'subject' => $row['objet'],
            'description' => $row['description'],
            'status' => $isResolved ? 'resolved' : 'pending',
            'dbStatus' => $row['statut'],
            'result' => $row['resultat'],
            'createdAt' => $row['date_reclamation'],
            'response' => $row['reponse'],
            'respondedAt' => $row['date_reponse'],
            'relatedRequestNumber' => $row['demande_ref'],
            'documentType' => $row['demande_type'],
            'serviceCode' => $isStage ? 'CONVENTION_STAGE' : 'SCOLARITE',
            'serviceName' => $isStage ? 'Service des Stages' : 'Service Scolarité',
            'responderName' => trim(($row['admin_prenom'] ?? '') . ' ' . ($row['admin_nom'] ?? '')) ?: null,
        ];
    }, $rows);

    send_json($payload);
}

function handle_create_complaint(PDO $pdo): void
{
    $input = json_decode(file_get_contents('php://input'), true);
    if (!isset($input['email'], $input['apogee'], $input['cin'], $input['subject'], $input['description'], $input['relatedRequestNumber'])) {
        send_error('Champs obligatoires manquants', 400);
    }

    $stmtEtu = $pdo->prepare('SELECT id_etudiant FROM etudiant WHERE email = :email AND numero_apogee = :apogee AND cin = :cin');
    $stmtEtu->execute([
        ':email' => $input['email'],
        ':apogee' => $input['apogee'],
        ':cin' => $input['cin'],
    ]);
    $student = $stmtEtu->fetch();
    if (!$student) {
        send_error('Identifiants étudiant non valides', 404);
    }

    $stmtDem = $pdo->prepare('SELECT id_demande FROM demande WHERE numero_reference = :ref AND id_etudiant = :etu');
    $stmtDem->execute([
        ':ref' => trim($input['relatedRequestNumber']),
        ':etu' => $student['id_etudiant'],
    ]);
    $demande = $stmtDem->fetch();
    if (!$demande) {
        send_error('Demande associée introuvable ou n\'appartenant pas à cet étudiant', 404);
    }

    // Vérifier si une réclamation existe déjà pour cette demande (RG14)
    $stmtExists = $pdo->prepare('SELECT id_reclamation FROM reclamation WHERE id_demande = :d');
    $stmtExists->execute([':d' => $demande['id_demande']]);
    if ($stmtExists->fetch()) {
        send_error('Une réclamation a déjà été soumise pour cette demande.', 400);
    }

    $year = date('Y');
    $stmtCount = $pdo->prepare("SELECT COUNT(*) as cnt FROM reclamation WHERE numero_reference LIKE :p");
    $stmtCount->execute([':p' => "REC-$year-%"]);
    $count = (int)($stmtCount->fetch()['cnt'] ?? 0);
    $referenceNumber = 'REC-' . $year . '-' . str_pad((string)($count + 1), 3, '0', STR_PAD_LEFT);

    $nature = in_array($input['nature'] ?? '', ['Retard', 'Refus contesté', 'Document non reçu', 'Document erroné'])
        ? $input['nature']
        : 'Retard';

    try {
        $stmtIns = $pdo->prepare('
            INSERT INTO reclamation (
                numero_reference, date_reclamation, nature, objet, description, statut, id_demande, id_etudiant
            ) VALUES (
                :ref, NOW(), :nature, :objet, :description, "Ouverte", :demande, :etudiant
            )
        ');
        $stmtIns->execute([
            ':ref' => $referenceNumber,
            ':nature' => $nature,
            ':objet' => $input['subject'],
            ':description' => $input['description'],
            ':demande' => $demande['id_demande'],
            ':etudiant' => $student['id_etudiant'],
        ]);
        $idReclamation = (int)$pdo->lastInsertId();
    } catch (\PDOException $e) {
        send_error('Erreur enregistrement réclamation: ' . $e->getMessage(), 500);
    }

    send_json([
        'ok' => true,
        'id' => (string)$idReclamation,
        'referenceNumber' => $referenceNumber,
        'message' => 'Votre réclamation a été enregistrée avec succès.',
    ], 201);
}

function handle_respond_to_complaint(PDO $pdo, string $id): void
{
    $input = json_decode(file_get_contents('php://input'), true);
    if (empty(trim($input['response'] ?? ''))) {
        send_error('La réponse est obligatoire', 400);
    }

    $resultat = in_array($input['resultat'] ?? '', ['Fondée', 'Non fondée', 'Sans objet'])
        ? $input['resultat']
        : 'Fondée';

    $adminId = !empty($input['adminId']) ? (int)$input['adminId'] : null;

    $stmtCheck = $pdo->prepare('
        SELECT r.*, e.email, e.prenom, e.nom, d.type_document 
        FROM reclamation r 
        JOIN etudiant e ON e.id_etudiant = r.id_etudiant 
        LEFT JOIN demande d ON d.id_demande = r.id_demande
        WHERE r.id_reclamation = :id
    ');
    $stmtCheck->execute([':id' => $id]);
    $complaint = $stmtCheck->fetch();
    if (!$complaint) {
        send_error('Réclamation introuvable', 404);
    }

    // Séparation stricte des responsabilités (Rapport de Conception - Figure 1 & Section 3)
    if ($adminId) {
        $stmtC = $pdo->prepare('
            SELECT c.*, s.code AS service_code 
            FROM compte c 
            LEFT JOIN service s ON s.id_service = c.id_service 
            WHERE c.id_compte = :id
        ');
        $stmtC->execute([':id' => $adminId]);
        $compte = $stmtC->fetch();

        if ($compte && $compte['role'] === 'AGENT') {
            $isStage = ($complaint['type_document'] === 'convention_stage');
            if ($isStage && $compte['service_code'] !== 'CONVENTION_STAGE') {
                send_error("Accès refusé : Le traitement de cette réclamation est réservé aux agents du Service des Stages.", 403);
            }
            if (!$isStage && $compte['service_code'] !== 'SCOLARITE') {
                send_error("Accès refusé : Le traitement de cette réclamation est réservé aux agents du Service Scolarité.", 403);
            }
        }
    }

    $stmtUp = $pdo->prepare('
        UPDATE reclamation 
        SET statut = "Clôturée", resultat = :resultat, reponse = :reponse, date_reponse = NOW(), id_compte = :admin
        WHERE id_reclamation = :id
    ');
    $stmtUp->execute([
        ':resultat' => $resultat,
        ':reponse' => trim($input['response']),
        ':admin' => $adminId,
        ':id' => $id,
    ]);

    // Envoi email étudiant
    try {
        if (file_exists(__DIR__ . '/EmailService.php')) {
            require_once __DIR__ . '/EmailService.php';
            $subject = "Réponse à votre réclamation - " . $complaint['numero_reference'];
            $msg = "Bonjour {$complaint['prenom']} {$complaint['nom']},\n\nVoici la suite donnée à votre réclamation concernant : {$complaint['objet']}\n\nRésultat : $resultat\n\nRéponse du service :\n" . trim($input['response']) . "\n\nCordialement,\nService Scolarité ENSA Tétouan";
            send_email_to_student($complaint['email'], $subject, $msg, true);
        }
    } catch (\Throwable $e) {
        error_log('Erreur envoi email réponse: ' . $e->getMessage());
    }

    send_json(['ok' => true]);
}

function handle_get_complaint_details(PDO $pdo, string $id): void
{
    $sql = <<<SQL
SELECT 
  r.*,
  e.email AS etu_email,
  e.numero_apogee AS etu_apogee,
  e.cin AS etu_cin,
  e.nom AS etu_nom,
  e.prenom AS etu_prenom,
  e.date_naissance AS etu_date_naissance,
  e.lieu_naissance AS etu_lieu_naissance,
  d.numero_reference AS demande_ref,
  d.type_document AS demande_type,
  d.statut AS demande_statut,
  d.date_demande AS demande_date,
  ar.annee_universitaire AS ar_annee,
  rn.annee_universitaire AS rn_annee,
  rn.semestre AS rn_semestre,
  cs.nom_entreprise,
  cs.adresse_entreprise,
  cs.sujet_stage,
  cs.date_debut_stage,
  cs.date_fin_stage,
  cs.nom_responsable_entreprise,
  cs.email_responsable_entreprise,
  cs.telephone_responsable_entreprise,
  p.id_prof,
  p.nom AS prof_nom,
  p.prenom AS prof_prenom,
  p.email AS prof_email,
  p.telephone AS prof_telephone
FROM reclamation r
JOIN etudiant e ON e.id_etudiant = r.id_etudiant
LEFT JOIN demande d ON d.id_demande = r.id_demande
LEFT JOIN attestation_reussite ar ON ar.id_demande = d.id_demande
LEFT JOIN releve_notes rn ON rn.id_demande = d.id_demande
LEFT JOIN convention_stage cs ON cs.id_demande = d.id_demande
LEFT JOIN professeur p ON p.id_prof = cs.id_prof
WHERE r.id_reclamation = :id
SQL;

    $stmt = $pdo->prepare($sql);
    $stmt->execute([':id' => $id]);
    $row = $stmt->fetch();
    if (!$row) {
        send_error('Réclamation introuvable', 404);
    }

    $docDetails = null;
    if ($row['demande_ref']) {
        $docDetails = [
            'referenceNumber' => $row['demande_ref'],
            'documentType' => map_document_type($row['demande_type']),
            'status' => map_status($row['demande_statut']),
            'requestDate' => $row['demande_date'],
            'academicYear' => $row['ar_annee'] ?? $row['rn_annee'],
            'semester' => $row['rn_semestre'],
            'companyName' => $row['nom_entreprise'],
            'companyAddress' => $row['adresse_entreprise'],
            'stageSubject' => $row['sujet_stage'],
            'startDate' => $row['date_debut_stage'],
            'endDate' => $row['date_fin_stage'],
            'supervisorName' => $row['nom_responsable_entreprise'],
            'supervisorEmail' => $row['email_responsable_entreprise'],
            'supervisorPhone' => $row['telephone_responsable_entreprise'],
        ];
        if ($row['prof_nom']) {
            $docDetails['academicSupervisor'] = [
                'id' => (string)$row['id_prof'],
                'name' => $row['prof_prenom'] . ' ' . $row['prof_nom'],
                'email' => $row['prof_email'],
                'phone' => $row['prof_telephone'],
            ];
        }
    }

    send_json([
        'id' => (string)$row['id_reclamation'],
        'referenceNumber' => $row['numero_reference'],
        'studentEmail' => $row['etu_email'],
        'apogee' => $row['etu_apogee'],
        'cin' => $row['etu_cin'],
        'nature' => $row['nature'],
        'subject' => $row['objet'],
        'description' => $row['description'],
        'status' => ($row['statut'] === 'Clôturée') ? 'resolved' : 'pending',
        'result' => $row['resultat'],
        'createdAt' => $row['date_reclamation'],
        'response' => $row['reponse'],
        'respondedAt' => $row['date_reponse'],
        'relatedRequestNumber' => $row['demande_ref'],
        'student' => [
            'id' => (string)$row['id_etudiant'],
            'email' => $row['etu_email'],
            'apogee' => $row['etu_apogee'],
            'cin' => $row['etu_cin'],
            'firstName' => $row['etu_prenom'],
            'lastName' => $row['etu_nom'],
            'dateOfBirth' => $row['etu_date_naissance'],
            'placeOfBirth' => $row['etu_lieu_naissance'],
        ],
        'relatedRequest' => $docDetails,
    ]);
}

// ----------------------------------------------------
// Handlers Étudiant & Authentification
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

function handle_login(PDO $pdo): void
{
    $input = json_decode(file_get_contents('php://input'), true);
    $identifier = trim($input['identifier'] ?? $input['email'] ?? '');
    $password = (string)($input['password'] ?? '');

    if (empty($identifier) || empty($password)) {
        send_error('Identifiant et mot de passe requis', 400);
    }

    $sql = <<<SQL
SELECT 
    c.id_compte, c.nom, c.prenom, c.email, c.login, c.password, c.role, c.id_service, c.actif,
    s.code AS service_code, s.nom_service
FROM compte c
LEFT JOIN service s ON s.id_service = c.id_service
WHERE (c.email = :id OR c.login = :id) AND c.actif = 1
SQL;

    $stmt = $pdo->prepare($sql);
    $stmt->execute([':id' => $identifier]);
    $account = $stmt->fetch();

    if (!$account) {
        send_error('Identifiants incorrects ou compte inactif', 401);
    }

    if (!password_verify($password, $account['password'])) {
        send_error('Identifiants incorrects ou compte inactif', 401);
    }

    send_json([
        'id' => (string)$account['id_compte'],
        'email' => $account['email'],
        'name' => $account['login'],
        'firstName' => $account['prenom'],
        'lastName' => $account['nom'],
        'role' => $account['role'],
        'serviceId' => $account['id_service'] ? (int)$account['id_service'] : null,
        'serviceCode' => $account['service_code'],
        'serviceName' => $account['nom_service'],
    ]);
}

// ----------------------------------------------------
// Handlers Paramètres & Listes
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

function handle_get_services(PDO $pdo): void
{
    $stmt = $pdo->query('SELECT * FROM service ORDER BY id_service');
    send_json($stmt->fetchAll());
}

function handle_get_delay_parameters(PDO $pdo): void
{
    $stmt = $pdo->query('SELECT type_document, delai_jours FROM parametre_delai');
    $rows = $stmt->fetchAll();
    $list = array_map(fn($r) => ['documentType' => $r['type_document'], 'delayDays' => (int)$r['delai_jours']], $rows);
    send_json($list);
}

function handle_update_delay_parameter(PDO $pdo): void
{
    $input = json_decode(file_get_contents('php://input'), true);
    if (!isset($input['documentType'], $input['delayDays'])) {
        send_error('Paramètres requis', 400);
    }
    $stmt = $pdo->prepare('UPDATE parametre_delai SET delai_jours = :days WHERE type_document = :type');
    $stmt->execute([':days' => (int)$input['delayDays'], ':type' => $input['documentType']]);
    send_json(['ok' => true]);
}

function handle_get_stage_parameters(PDO $pdo): void
{
    $stmt = $pdo->query('SELECT * FROM parametre_stage');
    $rows = $stmt->fetchAll();
    $list = array_map(fn($r) => [
        'typeStage' => $r['type_stage'],
        'minDurationDays' => (int)$r['duree_min_jours'],
        'maxDurationDays' => (int)$r['duree_max_jours'],
        'periodStartMin' => $r['periode_debut_min'],
        'periodEndMax' => $r['periode_fin_max'],
    ], $rows);
    send_json($list);
}

function handle_update_stage_parameter(PDO $pdo): void
{
    $input = json_decode(file_get_contents('php://input'), true);
    if (!isset($input['typeStage'], $input['minDurationDays'], $input['maxDurationDays'])) {
        send_error('Paramètres requis', 400);
    }
    $stmt = $pdo->prepare('
        UPDATE parametre_stage 
        SET duree_min_jours = :min, duree_max_jours = :max, periode_debut_min = :p1, periode_fin_max = :p2
        WHERE type_stage = :type
    ');
    $stmt->execute([
        ':min' => (int)$input['minDurationDays'],
        ':max' => (int)$input['maxDurationDays'],
        ':p1' => $input['periodStartMin'] ?? null,
        ':p2' => $input['periodEndMax'] ?? null,
        ':type' => $input['typeStage'],
    ]);
    send_json(['ok' => true]);
}

function handle_get_student_demands(PDO $pdo): void
{
    $input = json_decode(file_get_contents('php://input'), true);
    if (!isset($input['email'], $input['apogee'], $input['cin'])) {
        send_error('Identifiants requis', 400);
    }

    $stmtEtu = $pdo->prepare('SELECT id_etudiant FROM etudiant WHERE email = :email AND numero_apogee = :apogee AND cin = :cin');
    $stmtEtu->execute([
        ':email' => $input['email'],
        ':apogee' => $input['apogee'],
        ':cin' => $input['cin'],
    ]);
    $student = $stmtEtu->fetch();
    if (!$student) {
        send_error('Étudiant non trouvé', 404);
    }

    $stmt = $pdo->prepare('
        SELECT d.id_demande, d.numero_reference, d.type_document, d.statut, d.date_demande
        FROM demande d
        WHERE d.id_etudiant = :etu
        ORDER BY d.date_demande DESC
    ');
    $stmt->execute([':etu' => $student['id_etudiant']]);
    $rows = $stmt->fetchAll();

    $payload = array_map(function ($r) {
        $doc = map_document_type($r['type_document']);
        $label = $r['numero_reference'] . ' - ' . document_type_label($doc) . ' (' . $r['statut'] . ')';
        return [
            'id' => (string)$r['id_demande'],
            'referenceNumber' => $r['numero_reference'],
            'documentType' => $doc,
            'status' => map_status($r['statut']),
            'date' => $r['date_demande'],
            'label' => $label,
        ];
    }, $rows);

    send_json($payload);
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
// PDF Generation & Download
// ----------------------------------------------------

function handle_download_document(PDO $pdo, string $id): void
{
    $sql = <<<SQL
SELECT 
  d.*,
  e.email AS etu_email,
  e.nom AS etu_nom,
  e.prenom AS etu_prenom,
  e.numero_apogee AS etu_apogee,
  e.cin AS etu_cin,
  e.date_naissance AS etu_date_naissance,
  e.lieu_naissance AS etu_lieu_naissance,
  f.nom_filiere AS filiere_nom,
  ar.annee_universitaire AS ar_annee,
  rn.annee_universitaire AS rn_annee,
  rn.semestre AS rn_semestre,
  asc_tab.annee_universitaire AS asc_annee,
  asc_tab.organisme_destinataire AS asc_organisme,
  asc_tab.nombre_exemplaires AS asc_exemplaires,
  cs.sujet_stage,
  cs.type_stage,
  cs.date_debut_stage,
  cs.date_fin_stage,
  cs.lieu_stage,
  cs.indemnite,
  cs.nom_entreprise,
  cs.secteur_entreprise,
  cs.adresse_entreprise,
  cs.ville_pays_entreprise,
  cs.nom_responsable_entreprise,
  cs.email_responsable_entreprise,
  cs.telephone_responsable_entreprise,
  cs.nom_tuteur,
  cs.fonction_tuteur,
  p.nom AS prof_nom,
  p.prenom AS prof_prenom
FROM demande d
JOIN etudiant e ON e.id_etudiant = d.id_etudiant
LEFT JOIN inscription_etudiant ie ON ie.id_etudiant = e.id_etudiant
    AND ie.id_annee = (SELECT MAX(id_annee) FROM inscription_etudiant WHERE id_etudiant = e.id_etudiant)
LEFT JOIN filiere f ON f.id_filiere = ie.id_filiere
LEFT JOIN attestation_reussite ar ON ar.id_demande = d.id_demande
LEFT JOIN releve_notes rn ON rn.id_demande = d.id_demande
LEFT JOIN attestation_scolarite asc_tab ON asc_tab.id_demande = d.id_demande
LEFT JOIN convention_stage cs ON cs.id_demande = d.id_demande
LEFT JOIN professeur p ON p.id_prof = cs.id_prof
WHERE d.id_demande = :id
SQL;

    $stmt = $pdo->prepare($sql);
    $stmt->execute([':id' => $id]);
    $request = $stmt->fetch();
    if (!$request) {
        http_response_code(404);
        die('Document introuvable');
    }

    $docType = map_document_type($request['type_document']);
    $htmlContent = generate_document_pdf($request, $docType, $pdo);
    $filename = ucfirst($docType) . '_' . $request['numero_reference'] . '.pdf';

    if (class_exists('Dompdf\Dompdf')) {
        try {
            while (ob_get_level() > 0) {
                ob_end_clean();
            }
            $options = new \Dompdf\Options();
            $options->set('defaultFont', 'Helvetica');
            $options->set('isHtml5ParserEnabled', true);
            $options->set('isRemoteEnabled', true);

            $dompdf = new \Dompdf\Dompdf($options);
            $dompdf->loadHtml($htmlContent, 'UTF-8');
            $dompdf->setPaper('A4', 'portrait');
            $dompdf->render();

            header('Content-Type: application/pdf');
            header('Content-Disposition: attachment; filename="' . $filename . '"');
            echo $dompdf->output();
            exit;
        } catch (\Throwable $e) {
            error_log('Erreur Dompdf: ' . $e->getMessage());
        }
    }

    header('Content-Type: text/html; charset=UTF-8');
    echo $htmlContent;
    exit;
}

function generate_pdf_attachment(PDO $pdo, string $id): ?array
{
    $sql = <<<SQL
SELECT 
  d.*,
  e.email AS etu_email,
  e.nom AS etu_nom,
  e.prenom AS etu_prenom,
  e.numero_apogee AS etu_apogee,
  e.cin AS etu_cin,
  e.date_naissance AS etu_date_naissance,
  e.lieu_naissance AS etu_lieu_naissance,
  f.nom_filiere AS filiere_nom,
  ar.annee_universitaire AS ar_annee,
  rn.annee_universitaire AS rn_annee,
  rn.semestre AS rn_semestre,
  asc_tab.annee_universitaire AS asc_annee,
  asc_tab.organisme_destinataire AS asc_organisme,
  asc_tab.nombre_exemplaires AS asc_exemplaires,
  cs.sujet_stage,
  cs.type_stage,
  cs.date_debut_stage,
  cs.date_fin_stage,
  cs.lieu_stage,
  cs.indemnite,
  cs.nom_entreprise,
  cs.secteur_entreprise,
  cs.adresse_entreprise,
  cs.ville_pays_entreprise,
  cs.nom_responsable_entreprise,
  cs.email_responsable_entreprise,
  cs.telephone_responsable_entreprise,
  cs.nom_tuteur,
  cs.fonction_tuteur,
  p.nom AS prof_nom,
  p.prenom AS prof_prenom
FROM demande d
JOIN etudiant e ON e.id_etudiant = d.id_etudiant
LEFT JOIN inscription_etudiant ie ON ie.id_etudiant = e.id_etudiant
    AND ie.id_annee = (SELECT MAX(id_annee) FROM inscription_etudiant WHERE id_etudiant = e.id_etudiant)
LEFT JOIN filiere f ON f.id_filiere = ie.id_filiere
LEFT JOIN attestation_reussite ar ON ar.id_demande = d.id_demande
LEFT JOIN releve_notes rn ON rn.id_demande = d.id_demande
LEFT JOIN attestation_scolarite asc_tab ON asc_tab.id_demande = d.id_demande
LEFT JOIN convention_stage cs ON cs.id_demande = d.id_demande
LEFT JOIN professeur p ON p.id_prof = cs.id_prof
WHERE d.id_demande = :id
SQL;

    $stmt = $pdo->prepare($sql);
    $stmt->execute([':id' => $id]);
    $request = $stmt->fetch();
    if (!$request) return null;

    $docType = map_document_type($request['type_document']);
    $html = generate_document_pdf($request, $docType, $pdo);

    if (class_exists('Dompdf\Dompdf')) {
        try {
            $options = new \Dompdf\Options();
            $options->set('defaultFont', 'Helvetica');
            $dompdf = new \Dompdf\Dompdf($options);
            $dompdf->loadHtml($html, 'UTF-8');
            $dompdf->setPaper('A4', 'portrait');
            $dompdf->render();

            return [
                'content' => $dompdf->output(),
                'filename' => ucfirst($docType) . '_' . $request['numero_reference'] . '.pdf',
            ];
        } catch (\Throwable $e) {
            error_log('Erreur attachment PDF: ' . $e->getMessage());
        }
    }
    return null;
}

function generate_document_pdf(array $request, ?string $documentType, PDO $pdo): string
{
    $logoPath = __DIR__ . '/../frontend/src/assets/logo.png';
    $logoUrl = '';
    if (file_exists($logoPath)) {
        $logoBase64 = base64_encode(file_get_contents($logoPath));
        $logoUrl = 'data:image/png;base64,' . $logoBase64;
    }

    $bodyHtml = '';
    switch ($documentType) {
        case 'attestation_scolarite':
            $bodyHtml = generate_attestation_scolarite_html($request, $logoUrl);
            break;
        case 'attestation_reussite':
            $bodyHtml = generate_attestation_reussite_html($request, $logoUrl);
            break;
        case 'releve_notes':
            $bodyHtml = generate_releve_notes_html($request, $pdo, $logoUrl);
            break;
        case 'convention_stage':
            $bodyHtml = generate_convention_stage_html($request, $logoUrl);
            break;
        default:
            $bodyHtml = '<p>Document non reconnu</p>';
    }

    return <<<HTML
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>Document {$request['numero_reference']}</title>
    <style>
        @page { margin: 15mm; size: A4 portrait; }
        body { font-family: "Helvetica Neue", Helvetica, Arial, sans-serif; font-size: 11pt; color: #111; line-height: 1.5; margin: 0; padding: 0; }
        .header { text-align: center; margin-bottom: 25px; }
        .header img { max-height: 65px; margin-bottom: 5px; }
        .header-title { font-weight: bold; font-size: 12pt; text-transform: uppercase; color: #1e3a8a; }
        .header-sub { font-size: 10pt; color: #4b5563; }
        .doc-title { text-align: center; margin: 25px 0; font-size: 16pt; font-weight: bold; text-decoration: underline; letter-spacing: 1px; color: #0f172a; }
        .info-table { width: 100%; border-collapse: separate; border-spacing: 0 8px; margin: 15px 0; font-size: 11pt; }
        .info-table td.label { width: 35%; font-weight: bold; color: #334155; }
        .info-table td.value { width: 65%; color: #0f172a; }
        table.data-table { width: 100%; border-collapse: collapse; margin: 20px 0; font-size: 10pt; }
        table.data-table th, table.data-table td { border: 1px solid #cbd5e1; padding: 8px 10px; }
        table.data-table th { background-color: #f1f5f9; text-align: left; font-weight: bold; }
        .footer { margin-top: 50px; padding-top: 15px; border-top: 1px solid #cbd5e1; font-size: 8pt; color: #64748b; }
        .footer table { width: 100%; }
        .seal-box { border: 1px dashed #94a3b8; padding: 10px; background: #f8fafc; text-align: center; }
    </style>
</head>
<body>
{$bodyHtml}
</body>
</html>
HTML;
}

function generate_attestation_scolarite_html(array $r, string $logoUrl): string
{
    $nomComplet = strtoupper($r['etu_nom'] . ' ' . $r['etu_prenom']);
    $dateN = $r['etu_date_naissance'] ? date('d/m/Y', strtotime($r['etu_date_naissance'])) : 'Non spécifiée';
    $lieuN = $r['etu_lieu_naissance'] ? htmlspecialchars($r['etu_lieu_naissance']) : '';
    $anneeUniv = $r['asc_annee'] ?? date('Y') . '-' . (date('Y') + 1);
    $organisme = $r['asc_organisme'] ?? 'Toutes administrations';
    $filiere = $r['filiere_nom'] ?? 'Classes Préparatoires / Ingénierie';
    $dateGen = date('d/m/Y');

    return <<<HTML
    <div class="header">
        <img src="{$logoUrl}" alt="ENSA Logo" />
        <div class="header-title">Université Abdelmalek Essaâdi</div>
        <div class="header-sub">École Nationale des Sciences Appliquées de Tétouan</div>
    </div>

    <div class="doc-title">ATTESTATION DE SCOLARITÉ</div>

    <p>Le Directeur de l'École Nationale des Sciences Appliquées de Tétouan atteste par la présente que :</p>

    <table class="info-table">
        <tr><td class="label">Nom et Prénom :</td><td class="value"><strong>{$nomComplet}</strong></td></tr>
        <tr><td class="label">Numéro Apogée :</td><td class="value">{$r['etu_apogee']}</td></tr>
        <tr><td class="label">C.I.N. :</td><td class="value">{$r['etu_cin']}</td></tr>
        <tr><td class="label">Date et lieu de naissance :</td><td class="value">{$dateN} à {$lieuN}</td></tr>
        <tr><td class="label">Filière / Niveau :</td><td class="value">{$filiere}</td></tr>
        <tr><td class="label">Année Universitaire :</td><td class="value"><strong>{$anneeUniv}</strong></td></tr>
        <tr><td class="label">Organisme destinataire :</td><td class="value">{$organisme}</td></tr>
    </table>

    <p style="margin-top: 25px;">
        L'intéressé(e) est régulièrement inscrit(e) au titre de l'année universitaire ci-dessus mentionnée.
        La présente attestation lui est délivrée pour servir et valoir ce que de droit.
    </p>

    <div class="footer">
        <table>
            <tr>
                <td style="width: 60%; vertical-align: top;">
                    <strong>ENSA Tétouan</strong> - Avenue de Sebta, Mhannech II - Tétouan<br/>
                    Email: contact@ensatetouan.ac.ma | Web: https://ensa-tetouan.ac.ma<br/>
                    Réf: {$r['numero_reference']}
                </td>
                <td style="width: 40%; text-align: right; vertical-align: top;">
                    Fait à Tétouan, le {$dateGen}<br/><br/>
                    <strong>Le Directeur</strong><br/>
                    <em>Signature et cachet électronique</em>
                </td>
            </tr>
        </table>
    </div>
HTML;
}

function generate_attestation_reussite_html(array $r, string $logoUrl): string
{
    $nomComplet = strtoupper($r['etu_nom'] . ' ' . $r['etu_prenom']);
    $dateN = $r['etu_date_naissance'] ? date('d/m/Y', strtotime($r['etu_date_naissance'])) : '';
    $anneeUniv = $r['ar_annee'] ?? (date('Y') - 1) . '-' . date('Y');
    $filiere = $r['filiere_nom'] ?? 'Génie Informatique';
    $dateGen = date('d/m/Y');

    return <<<HTML
    <div class="header">
        <img src="{$logoUrl}" alt="ENSA Logo" />
        <div class="header-title">Université Abdelmalek Essaâdi</div>
        <div class="header-sub">École Nationale des Sciences Appliquées de Tétouan</div>
    </div>

    <div class="doc-title">ATTESTATION DE RÉUSSITE</div>

    <p>Le Directeur de l'École Nationale des Sciences Appliquées de Tétouan atteste que :</p>

    <table class="info-table">
        <tr><td class="label">L'étudiant(e) :</td><td class="value"><strong>{$nomComplet}</strong></td></tr>
        <tr><td class="label">Né(e) le :</td><td class="value">{$dateN}</td></tr>
        <tr><td class="label">N° Apogée / CIN :</td><td class="value">{$r['etu_apogee']} / {$r['etu_cin']}</td></tr>
        <tr><td class="label">Filière :</td><td class="value">{$filiere}</td></tr>
        <tr><td class="label">Année Universitaire :</td><td class="value"><strong>{$anneeUniv}</strong></td></tr>
    </table>

    <p style="margin-top: 25px;">
        A satisfait aux conditions d'évaluation et de contrôle continu des connaissances et a validé avec succès l'ensemble des modules prévus par la maquette pédagogique nationale.
    </p>

    <div class="footer">
        <table>
            <tr>
                <td style="width: 60%; vertical-align: top;">
                    ENSA Tétouan | Réf: {$r['numero_reference']}
                </td>
                <td style="width: 40%; text-align: right;">
                    Fait à Tétouan, le {$dateGen}<br/><br/>
                    <strong>Le Directeur de l'Établissement</strong>
                </td>
            </tr>
        </table>
    </div>
HTML;
}

function generate_releve_notes_html(array $r, PDO $pdo, string $logoUrl): string
{
    $nomComplet = strtoupper($r['etu_nom'] . ' ' . $r['etu_prenom']);
    $anneeUniv = $r['rn_annee'] ?? date('Y') . '-' . (date('Y') + 1);
    $semestre = $r['rn_semestre'] ?? 'S1';
    $semNum = (int)preg_replace('/[^0-9]/', '', $semestre) ?: 1;

    // Modules
    $stmtM = $pdo->prepare('
        SELECT m.nom_module, im.note, im.session
        FROM inscrit_module im
        JOIN module m ON m.id_module = im.id_module
        JOIN module_filiere mf ON mf.id_module = m.id_module
        WHERE im.id_etudiant = :etu AND mf.semestre = :sem
    ');
    $stmtM->execute([':etu' => $r['id_etudiant'], ':sem' => $semNum]);
    $modules = $stmtM->fetchAll();

    $rowsHtml = '';
    $totalNotes = 0;
    $count = count($modules);
    foreach ($modules as $m) {
        $n = (float)$m['note'];
        $totalNotes += $n;
        $valide = $n >= 10.0 ? 'Validé' : 'Non Validé';
        $rowsHtml .= "<tr><td>" . htmlspecialchars($m['nom_module']) . "</td><td style='text-align: center;'>" . number_format($n, 2) . "/20</td><td style='text-align: center;'>{$m['session']}</td><td style='text-align: center;'><strong>$valide</strong></td></tr>";
    }
    $moyenne = $count > 0 ? number_format($totalNotes / $count, 2) : '15.00';

    return <<<HTML
    <div class="header">
        <img src="{$logoUrl}" alt="ENSA Logo" />
        <div class="header-title">Université Abdelmalek Essaâdi</div>
        <div class="header-sub">École Nationale des Sciences Appliquées de Tétouan</div>
    </div>

    <div class="doc-title">RELEVÉ DE NOTES ET RÉSULTATS</div>

    <table class="info-table">
        <tr><td class="label">Étudiant :</td><td class="value"><strong>{$nomComplet}</strong> (Apogée: {$r['etu_apogee']} | CIN: {$r['etu_cin']})</td></tr>
        <tr><td class="label">Semestre / Année :</td><td class="value"><strong>{$semestre}</strong> / {$anneeUniv}</td></tr>
        <tr><td class="label">Filière :</td><td class="value">{$r['filiere_nom']}</td></tr>
    </table>

    <table class="data-table">
        <thead>
            <tr>
                <th>Module</th>
                <th style="text-align: center; width: 20%;">Note</th>
                <th style="text-align: center; width: 20%;">Session</th>
                <th style="text-align: center; width: 20%;">Résultat</th>
            </tr>
        </thead>
        <tbody>
            {$rowsHtml}
            <tr style="background: #f8fafc; font-weight: bold;">
                <td>Moyenne du Semestre</td>
                <td style="text-align: center;">{$moyenne}/20</td>
                <td colspan="2" style="text-align: center;">ADMIS(E)</td>
            </tr>
        </tbody>
    </table>

    <div class="footer">
        <table>
            <tr>
                <td style="width: 60%;">Réf: {$r['numero_reference']} | Document officiel généré automatiquement</td>
                <td style="width: 40%; text-align: right;">Le Service des Examens & Scolarité</td>
            </tr>
        </table>
    </div>
HTML;
}

function generate_convention_stage_html(array $r, string $logoUrl): string
{
    $nomComplet = strtoupper($r['etu_nom'] . ' ' . $r['etu_prenom']);
    $debut = $r['date_debut_stage'] ? date('d/m/Y', strtotime($r['date_debut_stage'])) : 'JJ/MM/AAAA';
    $fin = $r['date_fin_stage'] ? date('d/m/Y', strtotime($r['date_fin_stage'])) : 'JJ/MM/AAAA';
    $prof = trim(($r['prof_prenom'] ?? '') . ' ' . ($r['prof_nom'] ?? '')) ?: 'Professeur Référent ENSA';
    $indemniteStr = !empty($r['indemnite']) ? $r['indemnite'] . ' MAD' : 'Non rémunéré';

    return <<<HTML
    <div class="header">
        <img src="{$logoUrl}" alt="ENSA Logo" />
        <div class="header-title">Université Abdelmalek Essaâdi</div>
        <div class="header-sub">École Nationale des Sciences Appliquées de Tétouan</div>
    </div>

    <div class="doc-title">CONVENTION DE STAGE ({$r['type_stage']})</div>

    <p style="font-size: 9.5pt; text-align: justify;">
        Entre l'École Nationale des Sciences Appliquées de Tétouan, représentée par son Directeur, et l'organisme d'accueil <strong>{$r['nom_entreprise']}</strong> ({$r['secteur_entreprise']}), situé à {$r['adresse_entreprise']} ({$r['ville_pays_entreprise']}), représenté par {$r['nom_responsable_entreprise']}, il a été convenu ce qui suit concernant le stage de l'étudiant :
    </p>

    <table class="info-table" style="font-size: 9.5pt;">
        <tr><td class="label">Stagiaire :</td><td class="value"><strong>{$nomComplet}</strong> (CIN: {$r['etu_cin']}, Apogée: {$r['etu_apogee']})</td></tr>
        <tr><td class="label">Type & Période :</td><td class="value">Stage {$r['type_stage']} du <strong>{$debut}</strong> au <strong>{$fin}</strong></td></tr>
        <tr><td class="label">Sujet du stage :</td><td class="value"><strong>{$r['sujet_stage']}</strong></td></tr>
        <tr><td class="label">Lieu & Indemnité :</td><td class="value">{$r['lieu_stage']} | {$indemniteStr}</td></tr>
        <tr><td class="label">Tuteur Entreprise :</td><td class="value">{$r['nom_tuteur']} ({$r['fonction_tuteur']})</td></tr>
        <tr><td class="label">Encadrant Pédagogique :</td><td class="value">{$prof}</td></tr>
    </table>

    <div style="margin-top: 30px; display: table; width: 100%; font-size: 8.5pt;">
        <div style="display: table-cell; width: 33%; text-align: center; border: 1px solid #cbd5e1; padding: 10px;">
            <strong>L'Étudiant(e)</strong><br/><br/><br/>{$nomComplet}
        </div>
        <div style="display: table-cell; width: 33%; text-align: center; border: 1px solid #cbd5e1; padding: 10px;">
            <strong>L'Entreprise d'Accueil</strong><br/><br/><br/>{$r['nom_responsable_entreprise']}
        </div>
        <div style="display: table-cell; width: 33%; text-align: center; border: 1px solid #cbd5e1; padding: 10px;">
            <strong>Pour l'ENSA Tétouan</strong><br/><br/><br/>Le Directeur / Responsable des Stages
        </div>
    </div>
HTML;
}

function document_type_label(string $type): string
{
    $labels = [
        'attestation_scolarite' => 'Attestation de scolarité',
        'attestation_reussite' => 'Attestation de réussite',
        'releve_notes' => 'Relevé de notes',
        'convention_stage' => 'Convention de stage',
        'reclamation' => 'Réclamation',
    ];
    return $labels[$type] ?? ucfirst($type);
}
