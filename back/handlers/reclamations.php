<?php

declare(strict_types=1);

/**
 * Handlers — Réclamations
 * Tâche 5 : dépôt, instruction et réponse aux réclamations
 *
 * Routes (déclarées dans backend/index.php) :
 *   - GET  /api/complaints, POST /api/complaints
 *   - POST /api/complaints/{id}/response
 *   - GET  /api/complaints/{id}
 *   - POST /api/students/demands (handle_get_student_demands : demandes de l'étudiant pour le formulaire de réclamation)
 */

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
        if (file_exists(BACKEND_DIR . '/EmailService.php')) {
            require_once BACKEND_DIR . '/EmailService.php';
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
