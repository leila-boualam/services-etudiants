<?php

declare(strict_types=1);

function staff_start_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }

    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');
    session_name('services_staff_session');
    $secureCookie = (
        (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (string)getenv('APP_SECURE_COOKIES') === 'true'
    );
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'secure' => $secureCookie,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    session_start();
}

function staff_service_document_types(PDO $pdo, ?int $serviceId): array
{
    if (!$serviceId) {
        return [];
    }
    $stmt = $pdo->prepare(
        'SELECT type_document FROM service_document_type WHERE id_service = :id ORDER BY type_document'
    );
    $stmt->execute([':id' => $serviceId]);
    return array_map('strval', $stmt->fetchAll(PDO::FETCH_COLUMN));
}

function staff_account_payload(PDO $pdo, array $account): array
{
    $serviceId = $account['id_service'] !== null ? (int)$account['id_service'] : null;
    return [
        'id' => (string)$account['id_compte'],
        'email' => (string)$account['email'],
        'name' => (string)$account['login'],
        'firstName' => (string)$account['prenom'],
        'lastName' => (string)$account['nom'],
        'role' => (string)$account['role'],
        'serviceId' => $serviceId,
        'serviceCode' => $account['service_code'] !== null ? (string)$account['service_code'] : null,
        'serviceName' => $account['nom_service'] !== null ? (string)$account['nom_service'] : null,
        'documentTypes' => staff_service_document_types($pdo, $serviceId),
    ];
}

function staff_current_account(PDO $pdo): ?array
{
    $id = $_SESSION['staff_id'] ?? null;
    if (!is_scalar($id) || (int)$id <= 0) {
        return null;
    }

    $stmt = $pdo->prepare(
        'SELECT c.id_compte, c.nom, c.prenom, c.email, c.login, c.role, c.id_service, c.actif,
                s.code AS service_code, s.nom_service
         FROM compte c
         LEFT JOIN service s ON s.id_service = c.id_service
         WHERE c.id_compte = :id AND c.actif = 1
         LIMIT 1'
    );
    $stmt->execute([':id' => (int)$id]);
    $account = $stmt->fetch();
    if (!$account || !in_array($account['role'], ['ADMIN', 'AGENT'], true)) {
        unset($_SESSION['staff_id']);
        return null;
    }
    if ($account['role'] === 'AGENT' && empty($account['id_service'])) {
        unset($_SESSION['staff_id']);
        return null;
    }
    return $account;
}

function staff_require_account(PDO $pdo, ?array $roles = null): array
{
    $account = staff_current_account($pdo);
    if (!$account) {
        send_error('Connexion requise', 401);
    }
    if ($roles !== null && !in_array($account['role'], $roles, true)) {
        send_error('Accès refusé', 403);
    }
    return $account;
}

function staff_service_for_document(PDO $pdo, string $documentType): ?array
{
    $stmt = $pdo->prepare(
        'SELECT s.id_service, s.code, s.nom_service
         FROM service_document_type dt
         INNER JOIN service s ON s.id_service = dt.id_service
         WHERE dt.type_document = :type
         LIMIT 1'
    );
    $stmt->execute([':type' => $documentType]);
    $service = $stmt->fetch();
    return $service ?: null;
}

function staff_request_document_type(PDO $pdo, string $requestId): ?string
{
    $stmt = $pdo->prepare('SELECT type_document FROM demande WHERE id_demande = :id');
    $stmt->execute([':id' => $requestId]);
    $type = $stmt->fetchColumn();
    return $type === false ? null : (string)$type;
}

function staff_service_for_request(PDO $pdo, string $requestId): ?array
{
    $stmt = $pdo->prepare(
        'SELECT s.id_service, s.code, s.nom_service
         FROM demande d
         INNER JOIN service s ON s.id_service = d.id_service
         WHERE d.id_demande = :id
         LIMIT 1'
    );
    $stmt->execute([':id' => $requestId]);
    $service = $stmt->fetch();
    return $service ?: null;
}

function staff_can_access_service(array $account, int $serviceId): bool
{
    return $account['role'] === 'ADMIN'
        || ($account['role'] === 'AGENT'
            && !empty($account['id_service'])
            && (int)$account['id_service'] === $serviceId);
}

function staff_require_request_access(
    PDO $pdo,
    string $requestId,
    int $status = 404,
    ?array $account = null,
): array {
    $account ??= staff_require_account($pdo);
    $service = staff_service_for_request($pdo, $requestId);
    if (!$service || !staff_can_access_service($account, (int)$service['id_service'])) {
        send_error($status === 404 ? 'Élément introuvable' : 'Accès refusé', $status);
    }
    return $account;
}

function staff_require_complaint_access(
    PDO $pdo,
    string $complaintId,
    int $status = 404,
    ?array $account = null,
): array {
    $account ??= staff_require_account($pdo);
    $stmt = $pdo->prepare(
        'SELECT d.id_service
         FROM reclamation r
         INNER JOIN demande d ON d.id_demande = r.id_demande
         WHERE r.id_reclamation = :id'
    );
    $stmt->execute([':id' => $complaintId]);
    $serviceId = $stmt->fetchColumn();
    if ($serviceId === false || !staff_can_access_service($account, (int)$serviceId)) {
        send_error($status === 404 ? 'Élément introuvable' : 'Accès refusé', $status);
    }
    return $account;
}

function staff_complaint_document_type(PDO $pdo, string $complaintId): ?string
{
    $stmt = $pdo->prepare(
        'SELECT d.type_document
         FROM reclamation r
         INNER JOIN demande d ON d.id_demande = r.id_demande
         WHERE r.id_reclamation = :id'
    );
    $stmt->execute([':id' => $complaintId]);
    $type = $stmt->fetchColumn();
    return $type === false ? null : (string)$type;
}

function staff_can_access_document(PDO $pdo, array $account, string $documentType): bool
{
    if ($account['role'] === 'ADMIN') {
        return true;
    }
    if ($account['role'] !== 'AGENT' || empty($account['id_service'])) {
        return false;
    }
    $service = staff_service_for_document($pdo, $documentType);
    return $service !== null && (int)$service['id_service'] === (int)$account['id_service'];
}

function staff_require_document_access(
    PDO $pdo,
    string $documentType,
    int $status = 404,
    ?array $account = null,
): array {
    $account ??= staff_require_account($pdo);
    if (!staff_can_access_document($pdo, $account, $documentType)) {
        send_error($status === 404 ? 'Élément introuvable' : 'Accès refusé', $status);
    }
    return $account;
}
