<?php

declare(strict_types=1);

/**
 * Handlers — Réclamations
 * Tâche 5 : dépôt, instruction, escalade et réponse aux réclamations
 *
 * Routes (déclarées dans backend/index.php) :
 *   - GET  /api/complaints                      liste (filtre ?service=SCOLARITE|CONVENTION_STAGE)
 *   - POST /api/complaints                      dépôt par l'étudiant
 *   - GET  /api/complaints/{id}                 détail
 *   - POST /api/complaints/{id}/response        réponse + clôture (agent du service ou admin)
 *   - POST /api/complaints/{id}/reassign        réaffectation au service avec instruction (admin)
 *   - POST /api/students/demands                demandes de l'étudiant + droit de réclamer
 *
 * Règles du cahier des charges :
 *   RG13 / EF28 : réclamation pour retard seulement après le délai du type (compté depuis le dépôt)
 *   EF29        : un refus peut être contesté dès sa notification
 *   RG14 / EF30 : une seule réclamation par demande
 *   RG15 / EF33 : réclamation non traitée sous 5 jours => escaladée à l'administrateur
 *   RG17        : CNE / CNIE masqués dans l'application, jamais dans les e-mails
 *
 * L'escalade est CALCULÉE à la lecture (aucune tâche planifiée nécessaire) :
 *   Ouverte + âge >= 5 jours => « Escaladée ».
 *   Après une réaffectation, le compteur repart de la date de réaffectation.
 */

const RECLAMATION_ESCALATION_DAYS = 5;

// ----------------------------------------------------
// Utilitaires
// ----------------------------------------------------

function rec_read_body(): array
{
    $data = json_decode(file_get_contents('php://input') ?: '', true);
    return is_array($data) ? $data : [];
}

/** Masque un identifiant (CIN / CNIE / CNE) : AB****56 */
function rec_mask_identifier(?string $value): string
{
    $value = trim((string)$value);
    $len = strlen($value);
    if ($len === 0) {
        return '';
    }
    if ($len <= 4) {
        return str_repeat('*', $len);
    }
    return substr($value, 0, 2) . str_repeat('*', $len - 4) . substr($value, -2);
}

/** Ouverte | Escaladée | Clôturée */
function rec_state(string $statut, int $ageDays): string
{
    if ($statut === 'Clôturée') {
        return 'Clôturée';
    }
    return $ageDays >= RECLAMATION_ESCALATION_DAYS ? 'Escaladée' : 'Ouverte';
}

function rec_is_stage(?string $documentType): bool
{
    return $documentType === 'convention_stage';
}

function rec_find_student(PDO $pdo, array $input): ?array
{
    if (!isset($input['email'], $input['apogee'], $input['cin'])) {
        return null;
    }
    $stmt = $pdo->prepare(
        'SELECT id_etudiant, nom, prenom, email FROM etudiant
         WHERE email = :email AND numero_apogee = :apogee AND cin = :cin'
    );
    $stmt->execute([
        ':email' => trim((string)$input['email']),
        ':apogee' => trim((string)$input['apogee']),
        ':cin' => trim((string)$input['cin']),
    ]);
    $row = $stmt->fetch();
    return $row ?: null;
}

function rec_delay_days(PDO $pdo, string $documentType): int
{
    $stmt = $pdo->prepare('SELECT delai_jours FROM parametre_delai WHERE type_document = :t');
    $stmt->execute([':t' => $documentType]);
    $days = $stmt->fetchColumn();
    if ($days !== false && (int)$days > 0) {
        return (int)$days;
    }
    return rec_is_stage($documentType) ? 15 : 5;
}

/**
 * Qu'est-ce que l'étudiant a le droit de faire pour cette demande ?
 * $d : id_demande, type_document, statut, age_jours (jours depuis le dépôt)
 */
function rec_claim_rules(PDO $pdo, array $d, bool $hasComplaint): array
{
    if ($hasComplaint) {
        return [
            'allowed' => false, 'natures' => [], 'reason' => 'already', 'daysLeft' => null,
            'message' => 'Une réclamation a déjà été déposée pour cette demande.',
        ];
    }

    switch ($d['statut']) {
        case 'Refusée':
            return ['allowed' => true, 'natures' => ['Refus contesté'], 'reason' => null, 'daysLeft' => null, 'message' => null];

        case 'Traitée':
            return [
                'allowed' => true, 'natures' => ['Document non reçu', 'Document erroné'],
                'reason' => null, 'daysLeft' => null, 'message' => null,
            ];

        default: // En attente
            $delay = rec_delay_days($pdo, (string)$d['type_document']);
            $age = (int)$d['age_jours'];
            if ($age >= $delay) {
                return ['allowed' => true, 'natures' => ['Retard'], 'reason' => null, 'daysLeft' => 0, 'message' => null];
            }
            $left = $delay - $age;
            return [
                'allowed' => false, 'natures' => [], 'reason' => 'delay', 'daysLeft' => $left,
                'message' => "Réclamation pour retard possible après $delay jours (encore $left j).",
            ];
    }
}

function rec_next_reference(PDO $pdo): string
{
    $year = date('Y');
    $stmt = $pdo->prepare(
        "SELECT MAX(CAST(SUBSTRING_INDEX(numero_reference, '-', -1) AS UNSIGNED))
         FROM reclamation WHERE numero_reference LIKE :p"
    );
    $stmt->execute([':p' => "REC-$year-%"]);
    $max = (int)($stmt->fetchColumn() ?: 0);
    return 'REC-' . $year . '-' . str_pad((string)($max + 1), 3, '0', STR_PAD_LEFT);
}

function rec_send_email(string $to, string $subject, string $message): void
{
    try {
        if (file_exists(BACKEND_DIR . '/EmailService.php')) {
            require_once BACKEND_DIR . '/EmailService.php';
            send_email_to_student($to, $subject, $message, false);
        }
    } catch (\Throwable $e) {
        error_log('Erreur envoi e-mail réclamation: ' . $e->getMessage());
    }
}

/** Compte actif + son code service. Retourne null si introuvable ou désactivé. */
function rec_find_account(PDO $pdo, int $id): ?array
{
    $stmt = $pdo->prepare(
        'SELECT c.id_compte, c.role, c.actif, s.code AS service_code
         FROM compte c LEFT JOIN service s ON s.id_service = c.id_service
         WHERE c.id_compte = :id'
    );
    $stmt->execute([':id' => $id]);
    $row = $stmt->fetch();
    return ($row && (int)$row['actif'] === 1) ? $row : null;
}

// ----------------------------------------------------
// GET /api/complaints
// ----------------------------------------------------

function handle_get_complaints(PDO $pdo): void
{
    try {
        $serviceFilter = $_GET['service'] ?? null;
        $whereSql = '';
        if ($serviceFilter === 'SCOLARITE') {
            $whereSql = "WHERE d.type_document IN ('attestation_scolarite', 'attestation_reussite', 'releve_notes')";
        } elseif ($serviceFilter === 'CONVENTION_STAGE') {
            $whereSql = "WHERE d.type_document = 'convention_stage'";
        }

        $sql = <<<SQL
SELECT
  r.id_reclamation, r.numero_reference, r.date_reclamation, r.nature, r.objet, r.description,
  r.statut, r.resultat, r.reponse, r.date_reponse, r.id_demande,
  r.instruction_admin, r.date_reaffectation,
  TIMESTAMPDIFF(DAY, COALESCE(r.date_reaffectation, r.date_reclamation), NOW()) AS age_jours,
  d.type_document AS demande_type,
  d.numero_reference AS demande_ref,
  e.email AS etu_email, e.numero_apogee AS etu_apogee, e.cin AS etu_cin,
  c.nom AS admin_nom, c.prenom AS admin_prenom
FROM reclamation r
JOIN etudiant e ON e.id_etudiant = r.id_etudiant
LEFT JOIN demande d ON d.id_demande = r.id_demande
LEFT JOIN compte c ON c.id_compte = r.id_compte
$whereSql
ORDER BY r.date_reclamation DESC
SQL;
        $rows = $pdo->query($sql)->fetchAll();
    } catch (\PDOException $e) {
        error_log('Erreur récupération réclamations: ' . $e->getMessage());
        send_error('Erreur lors de la récupération des réclamations', 500);
    }

    $payload = array_map(function ($row) {
        $state = rec_state((string)$row['statut'], (int)$row['age_jours']);
        $isStage = rec_is_stage($row['demande_type']);
        return [
            'id' => (string)$row['id_reclamation'],
            'referenceNumber' => $row['numero_reference'],
            'studentEmail' => $row['etu_email'],
            'apogee' => $row['etu_apogee'],
            'cin' => rec_mask_identifier($row['etu_cin']),
            'nature' => $row['nature'],
            'subject' => $row['objet'],
            'description' => $row['description'],
            'status' => $state === 'Clôturée' ? 'resolved' : 'pending',
            'dbStatus' => $state,
            'escalated' => $state === 'Escaladée',
            'reassigned' => $row['date_reaffectation'] !== null,
            'adminInstruction' => $row['instruction_admin'],
            'ageDays' => (int)$row['age_jours'],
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

// ----------------------------------------------------
// POST /api/complaints  (dépôt par l'étudiant)
// ----------------------------------------------------

function handle_create_complaint(PDO $pdo): void
{
    $input = rec_read_body();
    foreach (['email', 'apogee', 'cin', 'subject', 'description', 'relatedRequestNumber'] as $field) {
        if (!isset($input[$field]) || trim((string)$input[$field]) === '') {
            send_error('Champs obligatoires manquants', 400);
        }
    }

    $subject = trim((string)$input['subject']);
    $description = trim((string)$input['description']);
    if (mb_strlen($subject) > 100) {
        send_error("L'objet ne doit pas dépasser 100 caractères", 400);
    }
    if (mb_strlen($description) < 10 || mb_strlen($description) > 1000) {
        send_error('La description doit contenir entre 10 et 1000 caractères', 400);
    }

    // Identification (message unique : on ne dit pas quelle donnée est fausse)
    $student = rec_find_student($pdo, $input);
    if (!$student) {
        send_error('Identifiants étudiant non valides', 404);
    }

    $stmtDem = $pdo->prepare(
        'SELECT id_demande, numero_reference, type_document, statut, date_demande,
                DATEDIFF(CURDATE(), DATE(date_demande)) AS age_jours
         FROM demande WHERE numero_reference = :ref AND id_etudiant = :etu'
    );
    $stmtDem->execute([':ref' => trim((string)$input['relatedRequestNumber']), ':etu' => $student['id_etudiant']]);
    $demande = $stmtDem->fetch();
    if (!$demande) {
        send_error("Demande associée introuvable ou n'appartenant pas à cet étudiant", 404);
    }

    // RG14 : une seule réclamation par demande
    $stmtExists = $pdo->prepare('SELECT 1 FROM reclamation WHERE id_demande = :d');
    $stmtExists->execute([':d' => $demande['id_demande']]);
    $hasComplaint = (bool)$stmtExists->fetchColumn();

    // RG13 / EF28 / EF29 : droit de réclamer + natures autorisées
    $rules = rec_claim_rules($pdo, $demande, $hasComplaint);
    if (!$rules['allowed']) {
        send_error((string)$rules['message'], 400);
    }

    $nature = trim((string)($input['nature'] ?? ''));
    if ($nature === '') {
        $nature = $rules['natures'][0];
    }
    if (!in_array($nature, $rules['natures'], true)) {
        send_error(
            'Nature non autorisée pour cette demande. Natures possibles : ' . implode(', ', $rules['natures']) . '.',
            400
        );
    }

    $referenceNumber = '';
    $idReclamation = 0;
    for ($attempt = 0; $attempt < 3; $attempt++) {
        $referenceNumber = rec_next_reference($pdo);
        try {
            $stmtIns = $pdo->prepare(
                'INSERT INTO reclamation (numero_reference, date_reclamation, nature, objet, description, statut, id_demande, id_etudiant)
                 VALUES (:ref, NOW(), :nature, :objet, :description, "Ouverte", :demande, :etudiant)'
            );
            $stmtIns->execute([
                ':ref' => $referenceNumber,
                ':nature' => $nature,
                ':objet' => $subject,
                ':description' => $description,
                ':demande' => $demande['id_demande'],
                ':etudiant' => $student['id_etudiant'],
            ]);
            $idReclamation = (int)$pdo->lastInsertId();
            break;
        } catch (\PDOException $e) {
            if ($e->getCode() === '23000') {
                // Doublon sur id_demande : deux envois simultanés (RG14)
                if (stripos($e->getMessage(), 'id_demande') !== false) {
                    send_error('Une réclamation a déjà été déposée pour cette demande.', 400);
                }
                continue; // doublon de référence : on retente avec le numéro suivant
            }
            error_log('Erreur enregistrement réclamation: ' . $e->getMessage());
            send_error("Erreur lors de l'enregistrement de la réclamation", 500);
        }
    }
    if ($idReclamation === 0) {
        send_error("Erreur lors de l'enregistrement de la réclamation", 500);
    }

    // N4 : confirmation de dépôt (référence de la réclamation ; jamais de CNE / CIN)
    rec_send_email(
        $student['email'],
        "Réclamation enregistrée - $referenceNumber",
        "Bonjour {$student['prenom']} {$student['nom']},\n\n"
        . "Votre réclamation a bien été enregistrée.\n\n"
        . "Référence de la réclamation : $referenceNumber\n"
        . "Demande concernée : {$demande['numero_reference']}\n"
        . "Nature : $nature\n\n"
        . "Vous recevrez la réponse du service par e-mail.\n\nCordialement,\nENSA Tétouan"
    );

    send_json([
        'ok' => true,
        'id' => (string)$idReclamation,
        'referenceNumber' => $referenceNumber,
        'message' => 'Votre réclamation a été enregistrée avec succès.',
    ], 201);
}

// ----------------------------------------------------
// POST /api/complaints/{id}/response  (réponse + clôture)
// ----------------------------------------------------

function handle_respond_to_complaint(PDO $pdo, string $id): void
{
    $input = rec_read_body();
    $response = trim((string)($input['response'] ?? ''));
    if ($response === '') {
        send_error('La réponse est obligatoire', 400);
    }

    $resultat = (string)($input['resultat'] ?? '');
    if (!in_array($resultat, ['Fondée', 'Non fondée', 'Sans objet'], true)) {
        send_error('Le résultat (Fondée, Non fondée, Sans objet) est obligatoire', 400);
    }

    $adminId = (int)($input['adminId'] ?? 0);
    if ($adminId <= 0) {
        send_error("Agent non identifié : la réponse doit être tracée au nom d'un compte", 400);
    }
    $compte = rec_find_account($pdo, $adminId);
    if (!$compte) {
        send_error('Compte inconnu ou désactivé', 403);
    }

    $stmt = $pdo->prepare(
        'SELECT r.id_reclamation, r.numero_reference, r.objet, r.statut,
                e.email, e.prenom, e.nom, d.type_document
         FROM reclamation r
         JOIN etudiant e ON e.id_etudiant = r.id_etudiant
         LEFT JOIN demande d ON d.id_demande = r.id_demande
         WHERE r.id_reclamation = :id'
    );
    $stmt->execute([':id' => $id]);
    $complaint = $stmt->fetch();
    if (!$complaint) {
        send_error('Réclamation introuvable', 404);
    }
    if ($complaint['statut'] === 'Clôturée') {
        send_error('Cette réclamation est déjà clôturée.', 409);
    }

    // RG16 : un agent ne traite que le périmètre de son service
    $isStage = rec_is_stage($complaint['type_document']);
    if ($compte['role'] === 'AGENT') {
        if ($isStage && $compte['service_code'] !== 'CONVENTION_STAGE') {
            send_error('Accès refusé : réclamation réservée aux agents du Service des Stages.', 403);
        }
        if (!$isStage && $compte['service_code'] !== 'SCOLARITE') {
            send_error('Accès refusé : réclamation réservée aux agents du Service Scolarité.', 403);
        }
    }

    $up = $pdo->prepare(
        'UPDATE reclamation
         SET statut = "Clôturée", resultat = :resultat, reponse = :reponse, date_reponse = NOW(), id_compte = :admin
         WHERE id_reclamation = :id AND statut <> "Clôturée"'
    );
    $up->execute([':resultat' => $resultat, ':reponse' => $response, ':admin' => $adminId, ':id' => $id]);
    if ($up->rowCount() === 0) {
        send_error('Cette réclamation est déjà clôturée.', 409);
    }

    // N5 : réponse à l'étudiant (résultat + explication ; jamais de CNE / CIN)
    $serviceName = $isStage ? 'Service des Stages' : 'Service Scolarité';
    rec_send_email(
        $complaint['email'],
        'Réponse à votre réclamation - ' . $complaint['numero_reference'],
        "Bonjour {$complaint['prenom']} {$complaint['nom']},\n\n"
        . "Voici la suite donnée à votre réclamation {$complaint['numero_reference']} concernant : {$complaint['objet']}\n\n"
        . "Résultat : $resultat\n\nRéponse du service :\n$response\n\nCordialement,\n$serviceName - ENSA Tétouan"
    );

    send_json(['ok' => true]);
}

// ----------------------------------------------------
// POST /api/complaints/{id}/reassign  (administrateur : réaffecter avec instruction)
// ----------------------------------------------------

function handle_reassign_complaint(PDO $pdo, string $id): void
{
    $input = rec_read_body();
    $instruction = trim((string)($input['instruction'] ?? ''));
    if ($instruction === '') {
        send_error("L'instruction pour le service est obligatoire", 400);
    }

    $adminId = (int)($input['adminId'] ?? 0);
    $compte = $adminId > 0 ? rec_find_account($pdo, $adminId) : null;
    if (!$compte || $compte['role'] !== 'ADMIN') {
        send_error("Action réservée à l'administrateur de la plateforme", 403);
    }

    $stmt = $pdo->prepare('SELECT statut FROM reclamation WHERE id_reclamation = :id');
    $stmt->execute([':id' => $id]);
    $statut = $stmt->fetchColumn();
    if ($statut === false) {
        send_error('Réclamation introuvable', 404);
    }
    if ($statut === 'Clôturée') {
        send_error('Cette réclamation est déjà clôturée.', 409);
    }

    $up = $pdo->prepare(
        'UPDATE reclamation SET instruction_admin = :i, date_reaffectation = NOW() WHERE id_reclamation = :id'
    );
    $up->execute([':i' => $instruction, ':id' => $id]);

    send_json(['ok' => true]);
}

// ----------------------------------------------------
// GET /api/complaints/{id}
// ----------------------------------------------------

function handle_get_complaint_details(PDO $pdo, string $id): void
{
    $sql = <<<SQL
SELECT
  r.*,
  TIMESTAMPDIFF(DAY, COALESCE(r.date_reaffectation, r.date_reclamation), NOW()) AS age_jours,
  e.email AS etu_email, e.numero_apogee AS etu_apogee, e.cin AS etu_cin,
  e.nom AS etu_nom, e.prenom AS etu_prenom,
  e.date_naissance AS etu_date_naissance, e.lieu_naissance AS etu_lieu_naissance,
  d.numero_reference AS demande_ref, d.type_document AS demande_type,
  d.statut AS demande_statut, d.date_demande AS demande_date,
  ar.annee_universitaire AS ar_annee,
  rn.annee_universitaire AS rn_annee, rn.semestre AS rn_semestre,
  cs.nom_entreprise, cs.adresse_entreprise, cs.sujet_stage, cs.date_debut_stage, cs.date_fin_stage,
  cs.nom_responsable_entreprise, cs.email_responsable_entreprise, cs.telephone_responsable_entreprise,
  p.id_prof, p.nom AS prof_nom, p.prenom AS prof_prenom, p.email AS prof_email, p.telephone AS prof_telephone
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

    $state = rec_state((string)$row['statut'], (int)$row['age_jours']);
    $maskedCin = rec_mask_identifier($row['etu_cin']);
    $isStage = rec_is_stage($row['demande_type']);

    send_json([
        'id' => (string)$row['id_reclamation'],
        'referenceNumber' => $row['numero_reference'],
        'studentEmail' => $row['etu_email'],
        'apogee' => $row['etu_apogee'],
        'cin' => $maskedCin,
        'nature' => $row['nature'],
        'subject' => $row['objet'],
        'description' => $row['description'],
        'status' => $state === 'Clôturée' ? 'resolved' : 'pending',
        'dbStatus' => $state,
        'escalated' => $state === 'Escaladée',
        'reassigned' => $row['date_reaffectation'] !== null,
        'adminInstruction' => $row['instruction_admin'],
        'ageDays' => (int)$row['age_jours'],
        'result' => $row['resultat'],
        'createdAt' => $row['date_reclamation'],
        'response' => $row['reponse'],
        'respondedAt' => $row['date_reponse'],
        'relatedRequestNumber' => $row['demande_ref'],
        'documentType' => $row['demande_type'],
        'serviceCode' => $isStage ? 'CONVENTION_STAGE' : 'SCOLARITE',
        'student' => [
            'id' => (string)$row['id_etudiant'],
            'email' => $row['etu_email'],
            'apogee' => $row['etu_apogee'],
            'cin' => $maskedCin,
            'firstName' => $row['etu_prenom'],
            'lastName' => $row['etu_nom'],
            'dateOfBirth' => $row['etu_date_naissance'],
            'placeOfBirth' => $row['etu_lieu_naissance'],
        ],
        'relatedRequest' => $docDetails,
    ]);
}

// ----------------------------------------------------
// POST /api/students/demands
// Demandes de l'étudiant + droit de réclamer + état de sa réclamation (suivi)
// ----------------------------------------------------

function handle_get_student_demands(PDO $pdo): void
{
    $input = rec_read_body();
    if (!isset($input['email'], $input['apogee'], $input['cin'])) {
        send_error('Identifiants requis', 400);
    }

    $student = rec_find_student($pdo, $input);
    if (!$student) {
        send_error('Étudiant non trouvé', 404);
    }

    $stmt = $pdo->prepare(<<<SQL
SELECT d.id_demande, d.numero_reference, d.type_document, d.statut, d.date_demande,
       DATEDIFF(CURDATE(), DATE(d.date_demande)) AS age_jours,
       r.numero_reference AS rec_ref, r.nature AS rec_nature, r.statut AS rec_statut,
       r.resultat AS rec_resultat, r.reponse AS rec_reponse, r.date_reclamation AS rec_date,
       TIMESTAMPDIFF(DAY, COALESCE(r.date_reaffectation, r.date_reclamation), NOW()) AS rec_age
FROM demande d
LEFT JOIN reclamation r ON r.id_demande = d.id_demande
WHERE d.id_etudiant = :etu
ORDER BY d.date_demande DESC
SQL);
    $stmt->execute([':etu' => $student['id_etudiant']]);
    $rows = $stmt->fetchAll();

    $payload = array_map(function ($r) use ($pdo) {
        $doc = map_document_type($r['type_document']);
        $hasComplaint = $r['rec_ref'] !== null;
        $claim = rec_claim_rules($pdo, $r, $hasComplaint);

        return [
            'id' => (string)$r['id_demande'],
            'referenceNumber' => $r['numero_reference'],
            'documentType' => $doc,
            'status' => map_status($r['statut']),
            'date' => $r['date_demande'],
            'label' => $r['numero_reference'] . ' - ' . document_type_label($doc) . ' (' . $r['statut'] . ')',
            'claim' => $claim,
            'complaint' => $hasComplaint ? [
                'referenceNumber' => $r['rec_ref'],
                'nature' => $r['rec_nature'],
                'state' => rec_state((string)$r['rec_statut'], (int)$r['rec_age']),
                'result' => $r['rec_resultat'],
                'response' => $r['rec_reponse'],
                'createdAt' => $r['rec_date'],
            ] : null,
        ];
    }, $rows);

    send_json($payload);
}