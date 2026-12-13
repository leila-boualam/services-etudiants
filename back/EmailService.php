<?php

declare(strict_types=1);



use PHPMailer\PHPMailer\PHPMailer;
use PHPMailer\PHPMailer\Exception;

require_once __DIR__ . '/vendor/autoload.php';

/**
 * Charge la configuration e-mail depuis email_config.php.
 */
function load_email_config(): array
{
    $configFile = __DIR__ . '/email_config.php';
    if (!file_exists($configFile)) {
        return [];
    }
    $config = require $configFile;
    return is_array($config) ? $config : [];
}

/**
 * Envoie un e-mail à un étudiant via SMTP (PHPMailer) avec fallback mail().
 */
function send_email_to_student(
    string $to,
    string $subject,
    string $message,
    bool $isHtml = true,
    array|string|null $attachment = null,
    ?string $serviceLabel = null
): array {
    $config = load_email_config();
    $devMode = !empty($config['dev_mode']);
    $smtp = $config['smtp'] ?? [];
    $from = $config['from'] ?? ['email' => null, 'name' => 'Service Étudiants'];

    $fromEmail = $from['email'] ?? ($smtp['username'] ?? null);
    $fromName = $from['name'] ?? 'Service Étudiants';

    // ---- Mode développement : simulation, aucun e-mail réel n'est envoyé ----
    if ($devMode) {
        $logLabel = $serviceLabel ? " [$serviceLabel]" : '';
        $attachmentLabel = 'non';
        if (is_array($attachment) && isset($attachment['filename'])) {
            $attachmentLabel = 'oui (' . $attachment['filename'] . ')';
        } elseif ($attachment) {
            $attachmentLabel = 'oui';
        }
        error_log('[EMAIL SIMULÉ' . $logLabel . '] À: ' . $to
            . ' | Sujet: ' . $subject
            . ' | Pièce jointe: ' . $attachmentLabel);
        return [
            'sent' => false,
            'message' => 'Mode développement : e-mail simulé (non envoyé)' . ($serviceLabel ? ' — ' . $serviceLabel : ''),
        ];
    }

    // ---- Validation des adresses ----
    if (empty($to) || !filter_var($to, FILTER_VALIDATE_EMAIL)) {
        return ['sent' => false, 'message' => 'Adresse e-mail destinataire invalide : ' . $to];
    }
    if (empty($fromEmail) || !filter_var($fromEmail, FILTER_VALIDATE_EMAIL)) {
        return ['sent' => false, 'message' => 'Adresse e-mail expéditeur non configurée ou invalide dans email_config.php'];
    }

    // ---- Tentative d'envoi via PHPMailer (SMTP) ----
    try {
        $mail = new PHPMailer(true);
        $mail->isSMTP();
        $mail->Host = $smtp['host'] ?? 'smtp.gmail.com';
        $mail->Port = (int)($smtp['port'] ?? 587);
        $mail->SMTPAuth = true;
        $mail->Username = $smtp['username'] ?? $fromEmail;
        $mail->Password = $smtp['password'] ?? '';
        $mail->SMTPSecure = $smtp['encryption'] ?? 'tls';
        $mail->CharSet = 'UTF-8';

        $mail->setFrom($fromEmail, $fromName);
        $mail->addAddress($to);
        $mail->Subject = $subject;

        if ($isHtml) {
            $mail->isHTML(true);
            $mail->Body = $message;
            $mail->AltBody = strip_tags($message);
        } else {
            $mail->isHTML(false);
            $mail->Body = $message;
        }

        if ($attachment) {
            if (is_array($attachment) && isset($attachment['content'], $attachment['filename'])) {
                // Pièce jointe fournie en mémoire (tableau [content, filename]) — ex: generate_pdf_attachment()
                $mail->addStringAttachment($attachment['content'], $attachment['filename']);
            } elseif (is_string($attachment) && file_exists($attachment)) {
                // Pièce jointe fournie comme chemin de fichier physique
                $mail->addAttachment($attachment);
            }
        }

        $mail->send();

        return ['sent' => true, 'message' => 'E-mail envoyé avec succès'];
    } catch (Exception $phpMailerError) {
        // Fallback sur mail() natif si PHPMailer/SMTP échoue
        error_log('Erreur PHPMailer (' . ($serviceLabel ?? '') . '): ' . $phpMailerError->getMessage());

        try {
            $headers = "From: {$fromName} <{$fromEmail}>\r\n";

            // Fallback mail() natif avec support pièce jointe (MIME multipart)
            if ($attachment && is_array($attachment) && isset($attachment['content'], $attachment['filename'])) {
                $boundary = md5(uniqid(time(), true));
                $headers .= "MIME-Version: 1.0\r\n";
                $headers .= "Content-Type: multipart/mixed; boundary=\"{$boundary}\"\r\n";

                $body = "--{$boundary}\r\n";
                $body .= "Content-Type: text/" . ($isHtml ? 'html' : 'plain') . "; charset=UTF-8\r\n";
                $body .= "Content-Transfer-Encoding: 7bit\r\n\r\n";
                $body .= $message . "\r\n\r\n";

                $body .= "--{$boundary}\r\n";
                $body .= "Content-Type: application/octet-stream; name=\"{$attachment['filename']}\"\r\n";
                $body .= "Content-Transfer-Encoding: base64\r\n";
                $body .= "Content-Disposition: attachment; filename=\"{$attachment['filename']}\"\r\n\r\n";
                $body .= chunk_split(base64_encode($attachment['content'])) . "\r\n\r\n";
                $body .= "--{$boundary}--";

                $result = @mail($to, $subject, $body, $headers);
            } else {
                $headers .= "MIME-Version: 1.0\r\n";
                $headers .= "Content-Type: text/" . ($isHtml ? 'html' : 'plain') . "; charset=UTF-8\r\n";
                $result = @mail($to, $subject, $message, $headers);
            }

            if ($result) {
                return ['sent' => true, 'message' => 'E-mail envoyé (fallback mail())'];
            }
            return [
                'sent' => false,
                'message' => 'Échec envoi (PHPMailer et mail()) : ' . $phpMailerError->getMessage(),
            ];
        } catch (\Throwable $t) {
            return [
                'sent' => false,
                'message' => 'Échec envoi : ' . $t->getMessage(),
            ];
        }
    } catch (\Throwable $e) {
        return ['sent' => false, 'message' => 'Échec envoi : ' . $e->getMessage()];
    }
}
