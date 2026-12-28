<?php

declare(strict_types=1);

require __DIR__ . '/Database.php';
require __DIR__ . '/helpers.php';
require_once __DIR__ . '/staff_auth.php';
if (!defined('BACKEND_DIR')) {
    define('BACKEND_DIR', __DIR__);
}
require_once __DIR__ . '/handlers/pdf.php';
require_once __DIR__ . '/handlers/demandes.php';
require_once __DIR__ . '/handlers/emails.php';
require_once __DIR__ . '/handlers/reclamations.php';
require_once __DIR__ . '/handlers/auth.php';
require_once __DIR__ . '/handlers/accounts.php';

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

// Cookies d'authentification : autoriser uniquement les origines configurées.
$allowedOrigins = array_filter(array_map(
    'trim',
    explode(',', getenv('APP_ALLOWED_ORIGINS') ?: 'http://localhost:5173,http://127.0.0.1:5173,http://localhost,http://127.0.0.1')
));
$requestOrigin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($requestOrigin !== '' && in_array($requestOrigin, $allowedOrigins, true)) {
    header('Access-Control-Allow-Origin: ' . $requestOrigin);
    header('Access-Control-Allow-Credentials: true');
    header('Vary: Origin');
}
header('Access-Control-Allow-Methods: GET, POST, PATCH, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

staff_start_session();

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

    case $path === '/api/login' && $method === 'POST':
        handle_login($pdo);
        break;

    case $path === '/api/session' && $method === 'GET':
        handle_current_staff($pdo);
        break;

    case $path === '/api/logout' && $method === 'POST':
        handle_logout();
        break;

    case $path === '/api/admin/accounts' && $method === 'GET':
        handle_admin_get_accounts($pdo);
        break;

    case $path === '/api/admin/accounts' && $method === 'POST':
        handle_admin_create_account($pdo);
        break;

    case preg_match('#^/api/admin/accounts/([0-9]+)$#', $path, $matches) && $method === 'PUT':
        handle_admin_update_account($pdo, $matches[1]);
        break;

    case preg_match('#^/api/admin/accounts/([0-9]+)/password$#', $path, $matches) && $method === 'POST':
        handle_admin_reset_account_password($pdo, $matches[1]);
        break;

    case $path === '/api/admin/services' && $method === 'POST':
        handle_admin_create_service($pdo);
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

// Lecture, statut et historique des demandes : back/handlers/demandes.php
// (chargé plus haut). La création reste ici.

function handle_create_request(PDO $pdo): void
{
    $input = json_decode(file_get_contents('php://input'), true);
    if (json_last_error() !== JSON_ERROR_NONE || !is_array($input)) {
        send_error('Invalid JSON', 400);
    }

    if (!isset($input['studentId']) || !isset($input['documentType'])) {
        send_error('Champs obligatoires manquants: studentId, documentType', 400);
    }

    // Vérifier l'étudiant
    $stmt = $pdo->prepare('
        SELECT e.id_etudiant, e.email, e.prenom, e.nom, e.numero_apogee, ie.niveau
        FROM etudiant e
        LEFT JOIN inscription_etudiant ie
            ON ie.id_etudiant = e.id_etudiant
            AND ie.id_annee = (
                SELECT MAX(id_annee)
                FROM inscription_etudiant
                WHERE id_etudiant = e.id_etudiant
            )
        WHERE e.id_etudiant = :id
    ');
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

    $requiredFieldsByType = [
        'attestation_reussite' => [
            'academicYear' => ['Année universitaire', 9],
        ],
        'releve_notes' => [
            'academicYear' => ['Année universitaire', 9],
        ],
        'convention_stage' => [
            'stageType' => ['Type de stage', 20],
            'stageSubject' => ['Sujet du stage', 255],
            'companyName' => ['Nom de l’entreprise', 150],
            'companyAddress' => ['Adresse de l’entreprise', 255],
            'companyCityCountry' => ['Ville et pays de l’entreprise', 100],
            'supervisorName' => ['Nom du représentant légal', 150],
            'supervisorEmail' => ['E-mail du représentant légal', 150],
            'supervisorPhone' => ['Téléphone du représentant légal', 20],
            'tutorName' => ['Nom du tuteur', 150],
        ],
    ];
    foreach ($requiredFieldsByType[$docType] ?? [] as $field => [$label, $maxLength]) {
        $value = $input[$field] ?? null;
        if (!is_string($value) || trim($value) === '') {
            send_error($label . ' est obligatoire.', 400);
        }
        $input[$field] = trim($value);
        if (mb_strlen($input[$field]) > $maxLength) {
            send_error($label . ' ne doit pas dépasser ' . $maxLength . ' caractères.', 400);
        }
    }

    if (in_array($docType, ['attestation_reussite', 'releve_notes'], true)) {
        $yearMatch = [];
        if (
            !preg_match('/^(\d{4})-(\d{4})$/D', $input['academicYear'], $yearMatch)
            || (int)$yearMatch[2] !== (int)$yearMatch[1] + 1
        ) {
            send_error('Veuillez renseigner une année universitaire valide.', 400);
        }
    }

    if ($docType === 'attestation_scolarite') {
        $copies = $input['copiesCount'] ?? 1;
        if ($copies === '' || $copies === null) {
            $copies = 1;
        }
        if (!is_string($copies) && !is_int($copies)) {
            send_error('Le nombre d’exemplaires doit être un entier entre 1 et 10.', 400);
        }
        $copies = filter_var($copies, FILTER_VALIDATE_INT);
        if ($copies === false || $copies < 1 || $copies > 10) {
            send_error('Le nombre d’exemplaires doit être un entier entre 1 et 10.', 400);
        }
        $input['copiesCount'] = $copies;

        if (isset($input['targetOrganization'])) {
            if (!is_string($input['targetOrganization'])) {
                send_error('L’organisme destinataire n’est pas valide.', 400);
            }
            if (mb_strlen(trim($input['targetOrganization'])) > 150) {
                send_error('L’organisme destinataire ne doit pas dépasser 150 caractères.', 400);
            }
        }
    }

    $stageStartDate = null;
    $stageEndDate = null;
    if ($docType === 'convention_stage') {
        if (!in_array($input['stageType'], ['Initiation', 'Technique', 'PFA', 'PFE'], true)) {
            send_error('Veuillez sélectionner un type de stage valide.', 400);
        }
        if (!filter_var($input['supervisorEmail'], FILTER_VALIDATE_EMAIL)) {
            send_error('L’e-mail du représentant légal n’est pas valide.', 400);
        }
        foreach ([
            'companySector' => ['Secteur d’activité', 100],
            'tutorFunction' => ['Fonction du tuteur', 100],
        ] as $field => [$label, $maxLength]) {
            if (isset($input[$field])) {
                if (!is_string($input[$field])) {
                    send_error($label . ' n’est pas valide.', 400);
                }
                if (mb_strlen(trim($input[$field])) > $maxLength) {
                    send_error($label . ' ne doit pas dépasser ' . $maxLength . ' caractères.', 400);
                }
            }
        }
        $phoneDigits = preg_replace('/\D+/', '', $input['supervisorPhone']);
        if (
            !preg_match('/^[+0-9().\s-]+$/D', $input['supervisorPhone'])
            || strlen($phoneDigits) < 9
            || strlen($phoneDigits) > 15
        ) {
            send_error('Veuillez saisir un numéro de téléphone valide.', 400);
        }
        if (isset($input['indemnity']) && $input['indemnity'] !== '') {
            if (
                !is_numeric($input['indemnity'])
                || !is_finite((float)$input['indemnity'])
                || (float)$input['indemnity'] < 0
                || (float)$input['indemnity'] > 99999999.99
            ) {
                send_error('L’indemnité doit être un montant positif valide.', 400);
            }
        }

        $stageStartDate = $input['stageStartDate'] ?? null;
        $stageEndDate = $input['stageEndDate'] ?? null;
        $datePattern = '/^\d{4}-\d{2}-\d{2}$/D';

        if (
            !is_string($stageStartDate)
            || !preg_match($datePattern, $stageStartDate)
            || !is_string($stageEndDate)
            || !preg_match($datePattern, $stageEndDate)
        ) {
            send_error('Veuillez renseigner des dates de stage valides.', 400);
        }

        $startDate = DateTimeImmutable::createFromFormat('!Y-m-d', $stageStartDate);
        $endDate = DateTimeImmutable::createFromFormat('!Y-m-d', $stageEndDate);
        if (
            !$startDate
            || !$endDate
            || $startDate->format('Y-m-d') !== $stageStartDate
            || $endDate->format('Y-m-d') !== $stageEndDate
        ) {
            send_error('Veuillez renseigner des dates de stage valides.', 400);
        }
        if ($endDate <= $startDate) {
            send_error('La date de fin doit être après la date de début.', 400);
        }
        if ($startDate < new DateTimeImmutable('today')) {
            send_error('La date de début du stage ne peut pas être dans le passé.', 400);
        }

        $monthDuration =
            ((int)$endDate->format('Y') - (int)$startDate->format('Y')) * 12
            + ((int)$endDate->format('n') - (int)$startDate->format('n'));
        $targetMonthIndex = (int)$startDate->format('n') - 1 + $monthDuration;
        $targetYear = (int)$startDate->format('Y') + intdiv($targetMonthIndex, 12);
        $targetMonth = ($targetMonthIndex % 12) + 1;
        $targetMonthStart = new DateTimeImmutable(
            sprintf('%04d-%02d-01', $targetYear, $targetMonth)
        );
        $expectedEndDate = sprintf(
            '%04d-%02d-%02d',
            $targetYear,
            $targetMonth,
            min((int)$startDate->format('j'), (int)$targetMonthStart->format('t'))
        );
        if ($monthDuration < 1 || $endDate->format('Y-m-d') !== $expectedEndDate) {
            send_error('La durée doit correspondre à un nombre entier de mois.', 400);
        }

        $stmtDurationRules = $pdo->prepare(
            'SELECT duree_min_jours, duree_max_jours FROM parametre_stage WHERE type_stage = :type'
        );
        $stmtDurationRules->execute([':type' => $input['stageType']]);
        $durationRules = $stmtDurationRules->fetch();
        if (!$durationRules) {
            send_error('Les règles de durée de ce type de stage sont indisponibles.', 500);
        }
        $minDurationMonths = max(1, (int)ceil((int)$durationRules['duree_min_jours'] / 30));
        $maxDurationMonths = (int)floor((int)$durationRules['duree_max_jours'] / 30);
        if ($minDurationMonths > $maxDurationMonths) {
            send_error('Les paramètres de durée ne permettent aucun nombre entier de mois.', 500);
        }
        if ($monthDuration < $minDurationMonths || $monthDuration > $maxDurationMonths) {
            send_error(
                'La durée doit être comprise entre '
                . $minDurationMonths
                . ' et '
                . $maxDurationMonths
                . ' mois pour ce type de stage.',
                400
            );
        }
    }

    if ($docType === 'releve_notes') {
        $semesterLimits = [1 => 2, 2 => 4, 3 => 6, 4 => 8, 5 => 9];
        $level = (int)($student['niveau'] ?? 0);
        $semester = $input['semester'] ?? null;

        if (
            !isset($semesterLimits[$level])
            || !is_string($semester)
            || !preg_match('/^S([1-9][0-9]*)$/D', $semester, $matches)
            || (int)$matches[1] > $semesterLimits[$level]
        ) {
            send_error("Semestre non autorise pour le niveau de l'etudiant", 400);
        }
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
        if ($docType === 'convention_stage') {
            $stmtLockStudent = $pdo->prepare(
                'SELECT id_etudiant FROM etudiant WHERE id_etudiant = :studentId FOR UPDATE'
            );
            $stmtLockStudent->execute([':studentId' => $input['studentId']]);

            $stmtOverlap = $pdo->prepare('
                SELECT COUNT(*)
                FROM convention_stage cs
                INNER JOIN demande d ON d.id_demande = cs.id_demande
                WHERE d.id_etudiant = :studentId
                  AND d.type_document = \'convention_stage\'
                  AND cs.date_debut_stage <= :endDate
                  AND cs.date_fin_stage >= :startDate
            ');
            $stmtOverlap->execute([
                ':studentId' => $input['studentId'],
                ':endDate' => $stageEndDate,
                ':startDate' => $stageStartDate,
            ]);
            if ((int)$stmtOverlap->fetchColumn() > 0) {
                $pdo->rollBack();
                send_error(
                    'Ces dates chevauchent une demande de convention de stage déjà enregistrée. Veuillez choisir une autre période.',
                    409
                );
            }
        }

        // Insérer dans demande
        $service = staff_service_for_document($pdo, $docType);
        if (!$service) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            send_error('Aucun service associé à ce type de demande.', 409);
        }
        $stmtIns = $pdo->prepare('
            INSERT INTO demande (numero_reference, type_document, statut, date_demande, id_etudiant, id_service)
            VALUES (:ref, :type, "En attente", NOW(), :studentId, :service)
        ');
        $stmtIns->execute([
            ':service' => $service['id_service'],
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
            $semestre = $input['semester'];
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
            $debut = $stageStartDate;
            $fin = $stageEndDate;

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
            $serviceLabel = htmlspecialchars($service['nom_service'], ENT_QUOTES, 'UTF-8');
            $msgHtml = "<p>Bonjour " . htmlspecialchars($student['prenom'] . ' ' . $student['nom']) . ",</p>"
                     . "<p>Votre demande a été enregistrée avec succès sous la référence <strong>$referenceNumber</strong>.</p>"
                     . $tableHtml
                     . "<p>Le {$serviceLabel} traitera votre dossier dans les meilleurs délais.</p>";
            send_email_to_student($student['email'], $subject, $msgHtml, true, null, $serviceLabel);
        }
    } catch (\Throwable $e) {
        error_log('Erreur envoi email confirmation: ' . $e->getMessage());
    }

    send_json(['ok' => true, 'id' => (string)$idDemande, 'referenceNumber' => $referenceNumber], 201);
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
    $stmt = $pdo->query(
        'SELECT s.id_service, s.code, s.nom_service, dt.type_document
         FROM service s
         LEFT JOIN service_document_type dt ON dt.id_service = s.id_service
         ORDER BY s.nom_service, dt.type_document'
    );
    $services = [];
    foreach ($stmt->fetchAll() as $row) {
        $id = (int)$row['id_service'];
        if (!isset($services[$id])) {
            $services[$id] = [
                'id_service' => $id,
                'code' => $row['code'],
                'nom_service' => $row['nom_service'],
                'documentTypes' => [],
            ];
        }
        if ($row['type_document'] !== null) {
            $services[$id]['documentTypes'][] = $row['type_document'];
        }
    }
    send_json(array_values($services));
}

function handle_get_delay_parameters(PDO $pdo): void
{
    staff_require_account($pdo);
    $stmt = $pdo->query('SELECT type_document, delai_jours FROM parametre_delai');
    $rows = $stmt->fetchAll();
    $list = array_map(fn($r) => ['documentType' => $r['type_document'], 'delayDays' => (int)$r['delai_jours']], $rows);
    send_json($list);
}

function handle_update_delay_parameter(PDO $pdo): void
{
    staff_require_account($pdo, ['ADMIN']);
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
    staff_require_account($pdo);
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
    staff_require_account($pdo, ['ADMIN']);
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
    CASE WHEN im.id_module IS NOT NULL THEN mf.semestre END AS semestre
FROM inscription_etudiant ie
JOIN annee_universitaire au ON au.id_annee = ie.id_annee
LEFT JOIN module_filiere mf ON mf.id_filiere = ie.id_filiere
LEFT JOIN inscrit_module im
    ON im.id_etudiant = ie.id_etudiant
    AND im.id_module = mf.id_module
    AND im.note IS NOT NULL
WHERE ie.id_etudiant = :studentId
ORDER BY au.annee_debut DESC, mf.semestre ASC
SQL;
        $stmt = $pdo->prepare($sql);
        $stmt->execute([':studentId' => $input['studentId']]);
        $rows = $stmt->fetchAll();

        $history = [];
        foreach ($rows as $r) {
            $year = $r['annee_universitaire'];
            if (!isset($history[$year])) {
                $history[$year] = ['year' => $year, 'semesters' => []];
            }
            if ($r['semestre'] !== null) {
                $sem = 'S' . $r['semestre'];
                if (!in_array($sem, $history[$year]['semesters'], true)) {
                    $history[$year]['semesters'][] = $sem;
                }
            }
        }
        send_json(array_values($history));
    } catch (\PDOException $e) {
        send_error('Erreur historique étudiant: ' . $e->getMessage(), 500);
    }
}
