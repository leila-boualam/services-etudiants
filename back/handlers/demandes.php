<?php

declare(strict_types=1);

/**
 * Handlers — Gestion des demandes et historique
 * Tâche 3 : traitement des demandes (admin / agents)
 *
 * Routes (déclarées dans backend/index.php) :
 *   - GET  /api/requests (handle_get_requests)
 *   - POST|PATCH /api/requests/{id}/status (handle_update_request_status)
 *   - GET  /api/requests/{id}/history (handle_get_request_history)
 */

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
  p.prenom AS prof_prenom,
  ps.duree_min_jours,
  ps.duree_max_jours,
  ps.periode_debut_min,
  ps.periode_fin_max,
  (
    SELECT COUNT(*)
    FROM convention_stage other_cs
    INNER JOIN demande other_d ON other_d.id_demande = other_cs.id_demande
    WHERE other_d.id_etudiant = d.id_etudiant
      AND other_d.id_demande <> d.id_demande
      AND other_d.type_document = 'convention_stage'
      AND other_d.statut <> 'Refusée'
      AND cs.date_debut_stage IS NOT NULL
      AND cs.date_fin_stage IS NOT NULL
      AND other_cs.date_debut_stage <= cs.date_fin_stage
      AND other_cs.date_fin_stage >= cs.date_debut_stage
  ) AS overlap_count,
  (
    SELECT COUNT(*)
    FROM inscrit_module im_r
    WHERE im_r.id_etudiant = d.id_etudiant
      AND im_r.session = 'Rattrapage'
      AND im_r.note IS NULL
  ) AS rattrapage_count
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
LEFT JOIN parametre_stage ps ON ps.type_stage = cs.type_stage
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
            'hasOverlap' => $isStage && (int)($row['overlap_count'] ?? 0) > 0,
            'stageDurationValid' => demande_stage_duration_valid($row),
            'rattrapageEnCours' => (int)($row['rattrapage_count'] ?? 0) > 0,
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


function handle_update_request_status(PDO $pdo, string $id): void
{
    $input = json_decode(file_get_contents('php://input'), true);
    if (!isset($input['status'])) {
        send_error('Statut requis', 400);
    }

    $frontendStatus = $input['status']; // 'accepted' ou 'rejected'
    if (!in_array($frontendStatus, ['accepted', 'rejected'], true)) {
        send_error('Seuls les statuts accepté ou refusé peuvent être enregistrés.', 400);
    }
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

        if ($compte && $compte['role'] === 'ADMIN') {
            send_error("Accès refusé : le traitement des demandes est réservé aux agents de service (RG16).", 403);
        }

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
        $action = ($dbStatus === 'Traitée') ? 'VALIDATION' : 'REFUS';
        if ($dbStatus === 'Refusée') {
            $commentaire = "Motif de refus: $motif";
        } else {
            $commentaire = "Statut passé à $dbStatus";
        }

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
    $emailSent = null;
    $emailMessage = null;
    try {
        if (file_exists(BACKEND_DIR . '/EmailService.php')) {
            require_once BACKEND_DIR . '/EmailService.php';
            $ref = $demande['numero_reference'];
            $docLabel = document_type_label($demande['type_document']);
            $serviceLabel = ($demande['type_document'] === 'convention_stage')
                ? 'Service des Stages'
                : 'Service Scolarité';

            if ($dbStatus === 'Traitée') {
                $subject = "Votre document est prêt - Référence $ref";
                $message = "Bonjour {$demande['prenom']} {$demande['nom']},\n\nVotre demande de $docLabel (référence $ref) a été traitée avec succès. Veuillez trouver ci-joint votre document en format PDF.\n\nCordialement,\n{$serviceLabel} — ENSA Tétouan";
                $attachment = generate_pdf_attachment($pdo, $id);
                if ($attachment === null) {
                    error_log("Échec génération PDF pour la demande $id : aucun e-mail de validation envoyé.");
                    $emailSent = false;
                    $emailMessage = "Le PDF n'a pas pu être généré. L'e-mail avec la pièce jointe n'a pas été envoyé.";
                } else {
                    $resEmail = send_email_to_student($demande['email'], $subject, $message, true, $attachment, $serviceLabel);
                    $emailSent = (bool)$resEmail['sent'];
                    $emailMessage = (string)($resEmail['message'] ?? '');
                }

                $pdo->prepare('INSERT INTO historique_demande (id_demande, id_compte, action, commentaire, date_action) VALUES (:d, :c, "ENVOI", :comm, NOW())')
                    ->execute([
                        ':d' => $id,
                        ':c' => $adminId,
                        ':comm' => 'Email avec pièce jointe ' . ($resEmail['sent'] ? 'envoyé avec succès' : 'échec envoi'),
                    ]);
            } elseif ($dbStatus === 'Refusée') {
                $subject = "Information concernant votre demande - Référence $ref";
                $message = "Bonjour {$demande['prenom']} {$demande['nom']},\n\nVotre demande de $docLabel (référence $ref) a été refusée pour le motif suivant :\n$motif\n\nPour toute réclamation, vous pouvez utiliser l'espace dédié sur la plateforme.\n\nCordialement,\n{$serviceLabel} — ENSA Tétouan";
                $resEmail = send_email_to_student($demande['email'], $subject, $message, true, null, $serviceLabel);
                $emailSent = (bool)$resEmail['sent'];
                $emailMessage = (string)($resEmail['message'] ?? '');

                $pdo->prepare('INSERT INTO historique_demande (id_demande, id_compte, action, commentaire, date_action) VALUES (:d, :c, "ENVOI", :comm, NOW())')
                    ->execute([
                        ':d' => $id,
                        ':c' => $adminId,
                        ':comm' => 'Email de refus ' . ($resEmail['sent'] ? 'envoyé avec succès' : 'échec envoi'),
                    ]);
            }
        }
    } catch (\Throwable $e) {
        error_log('Erreur envoi email automatique: ' . $e->getMessage());
        $emailSent = false;
        $emailMessage = 'Erreur lors de l’envoi de l’e-mail.';
    }

    send_json([
        'ok' => true,
        'emailSent' => $emailSent,
        'emailMessage' => $emailMessage,
    ]);
}


/**
 * Durée = écart en jours entre début et fin (équivalent DATEDIFF).
 * Valide si elle respecte min/max et la période autorisée de parametre_stage.
 * null si la demande n'est pas une convention de stage.
 */
function demande_stage_duration_valid(array $row): ?bool
{
    if (($row['type_document'] ?? '') !== 'convention_stage') {
        return null;
    }
    if (
        empty($row['date_debut_stage'])
        || empty($row['date_fin_stage'])
        || $row['duree_min_jours'] === null
        || $row['duree_max_jours'] === null
    ) {
        return false;
    }

    try {
        $start = new DateTimeImmutable((string)$row['date_debut_stage']);
        $end = new DateTimeImmutable((string)$row['date_fin_stage']);
    } catch (\Throwable $e) {
        return false;
    }

    if ($end <= $start) {
        return false;
    }

    $days = (int)$start->diff($end)->days;
    $valid = $days >= (int)$row['duree_min_jours'] && $days <= (int)$row['duree_max_jours'];

    if ($valid && !empty($row['periode_debut_min'])) {
        $periodStart = new DateTimeImmutable((string)$row['periode_debut_min']);
        if ($start < $periodStart) {
            $valid = false;
        }
    }
    if ($valid && !empty($row['periode_fin_max'])) {
        $periodEnd = new DateTimeImmutable((string)$row['periode_fin_max']);
        if ($end > $periodEnd) {
            $valid = false;
        }
    }

    return $valid;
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
