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
    if (file_exists(BACKEND_DIR . '/EmailService.php')) {
        require_once BACKEND_DIR . '/EmailService.php';
        $res = send_email_to_student($to, $subject, $message, true, $attachment);
        $sent = $res['sent'];
        $msg = $res['message'];
    }

    send_json(['ok' => true, 'email' => $to, 'sent' => $sent, 'message' => $msg]);
}
