<?php

declare(strict_types=1);

/**
 * Handlers — E-mails
 * Tâche 3 : envoi des e-mails aux étudiants (utilise backend/EmailService.php)
 *
 * Routes (déclarées dans backend/index.php) :
 *   - POST /api/requests/{id}/send-email (handle_send_email)
 */

function handle_send_email(PDO $pdo, string $id): void
{
    $input = json_decode(file_get_contents('php://input'), true);
    if (!is_array($input)) {
        $input = [];
    }

    // Sélection explicite sans e.cin (RG17 : aucune donnée CIN dans les e-mails)
    $stmt = $pdo->prepare('
        SELECT d.id_demande, d.numero_reference, d.type_document, d.statut, e.email, e.nom, e.prenom
        FROM demande d
        JOIN etudiant e ON e.id_etudiant = d.id_etudiant
        WHERE d.id_demande = :id
    ');
    $stmt->execute([':id' => $id]);
    $request = $stmt->fetch();
    if (!$request) {
        send_error('Demande introuvable', 404);
    }

    $adminId = !empty($input['adminId']) ? (int)$input['adminId'] : null;
    $ref = $request['numero_reference'];
    $docLabel = document_type_label($request['type_document']);
    $serviceLabel = ($request['type_document'] === 'convention_stage')
        ? 'Service des Stages'
        : 'Service Scolarité';

    $to = $request['email'];
    $subject = !empty($input['subject'])
        ? trim((string)$input['subject'])
        : "Mise à jour concernant votre demande - Référence $ref";
    $message = !empty($input['message'])
        ? trim((string)$input['message'])
        : "Bonjour {$request['prenom']} {$request['nom']},\n\nVotre demande de $docLabel (référence $ref) a actuellement le statut : {$request['statut']}.\n\nCordialement,\n{$serviceLabel} — ENSA Tétouan";

    $attachment = null;
    if ($request['statut'] === 'Traitée') {
        $attachment = generate_pdf_attachment($pdo, $id);
    }

    $sent = false;
    $msg = 'EmailService non configuré';
    if (file_exists(BACKEND_DIR . '/EmailService.php')) {
        require_once BACKEND_DIR . '/EmailService.php';
        if ($request['statut'] === 'Traitée' && $attachment === null) {
            $msg = "Le PDF n'a pas pu être généré. L'e-mail n'a pas été envoyé.";
            error_log("Échec génération PDF pour la demande $id : relance e-mail annulée.");
        } else {
            $res = send_email_to_student($to, $subject, $message, true, $attachment, $serviceLabel);
            $sent = (bool)($res['sent'] ?? false);
            $msg = (string)($res['message'] ?? '');
        }
    }

    // Traçabilité RG10/RG18 : enregistrer chaque relance e-mail dans historique_demande
    try {
        $statusLabel = $sent ? 'OK' : 'Échec';
        $stmtHist = $pdo->prepare('
            INSERT INTO historique_demande (id_demande, id_compte, action, commentaire, date_action)
            VALUES (:d, :c, "ENVOI", :comm, NOW())
        ');
        $stmtHist->execute([
            ':d' => $id,
            ':c' => $adminId,
            ':comm' => "Relance e-mail N2 effectuée ($statusLabel)",
        ]);
    } catch (\Throwable $e) {
        error_log('Erreur journalisation relance email: ' . $e->getMessage());
    }

    send_json(['ok' => true, 'email' => $to, 'sent' => $sent, 'message' => $msg]);
}
