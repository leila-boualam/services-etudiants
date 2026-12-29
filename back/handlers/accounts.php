<?php

declare(strict_types=1);

const STAFF_DOCUMENT_TYPES = [
    'attestation_scolarite',
    'attestation_reussite',
    'releve_notes',
    'convention_stage',
];

function account_read_json(): array
{
    $input = json_decode(file_get_contents('php://input') ?: '', true);
    if (!is_array($input)) {
        send_error('Requête invalide', 400);
    }
    return $input;
}

function account_service(PDO $pdo, int $id): ?array
{
    $stmt = $pdo->prepare(
        'SELECT id_service, code, nom_service FROM service WHERE id_service = :id LIMIT 1'
    );
    $stmt->execute([':id' => $id]);
    $service = $stmt->fetch();
    return $service ?: null;
}

function handle_admin_get_accounts(PDO $pdo): void
{
    staff_require_account($pdo, ['ADMIN']);
    $stmt = $pdo->query(
        'SELECT c.id_compte, c.nom, c.prenom, c.email, c.login, c.role, c.id_service, c.actif,
                s.code AS service_code, s.nom_service
         FROM compte c
         LEFT JOIN service s ON s.id_service = c.id_service
         ORDER BY c.prenom, c.nom, c.id_compte'
    );
    send_json(array_map(static function (array $row) use ($pdo): array {
        return array_merge(staff_account_payload($pdo, $row), [
            'active' => (bool)$row['actif'],
        ]);
    }, $stmt->fetchAll()));
}

function handle_admin_create_account(PDO $pdo): void
{
    staff_require_account($pdo, ['ADMIN']);
    $input = account_read_json();
    $lastName = trim((string)($input['lastName'] ?? ''));
    $firstName = trim((string)($input['firstName'] ?? ''));
    $email = trim((string)($input['email'] ?? ''));
    $login = trim((string)($input['login'] ?? ''));
    $password = (string)($input['password'] ?? '');
    $serviceId = filter_var($input['serviceId'] ?? null, FILTER_VALIDATE_INT);

    if ($lastName === '' || $firstName === '' || $email === '' || $login === '' || !$serviceId) {
        send_error('Nom, prénom, e-mail, identifiant et service sont obligatoires.', 400);
    }
    if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 150) {
        send_error('Adresse e-mail invalide.', 400);
    }
    if (!preg_match('/^[A-Za-z0-9._-]{3,50}$/D', $login)) {
        send_error('L’identifiant doit contenir 3 à 50 caractères (lettres, chiffres, point, tiret ou souligné).', 400);
    }
    if (mb_strlen($password) < 12 || strlen($password) > 72) {
        send_error('Le mot de passe doit contenir au moins 12 caractères et au maximum 72 octets.', 400);
    }
    if (!account_service($pdo, (int)$serviceId)) {
        send_error('Service introuvable.', 400);
    }

    try {
        $stmt = $pdo->prepare(
            'INSERT INTO compte (nom, prenom, email, login, password, role, id_service, actif)
             VALUES (:nom, :prenom, :email, :login, :password, "AGENT", :service, 1)'
        );
        $stmt->execute([
            ':nom' => $lastName,
            ':prenom' => $firstName,
            ':email' => $email,
            ':login' => $login,
            ':password' => password_hash($password, PASSWORD_DEFAULT),
            ':service' => (int)$serviceId,
        ]);
    } catch (PDOException $e) {
        if ($e->getCode() === '23000') {
            send_error('Cet e-mail ou identifiant est déjà utilisé.', 409);
        }
        throw $e;
    }

    send_json(['ok' => true, 'id' => (string)$pdo->lastInsertId()], 201);
}

function handle_admin_update_account(PDO $pdo, string $id): void
{
    staff_require_account($pdo, ['ADMIN']);
    $input = account_read_json();
    $accountId = filter_var($id, FILTER_VALIDATE_INT);
    $serviceId = filter_var($input['serviceId'] ?? null, FILTER_VALIDATE_INT);
    $lastName = trim((string)($input['lastName'] ?? ''));
    $firstName = trim((string)($input['firstName'] ?? ''));
    $email = trim((string)($input['email'] ?? ''));
    $login = trim((string)($input['login'] ?? ''));
    $active = $input['active'] ?? null;
    $passwordHash = null;
    if (array_key_exists('password', $input)) {
        $password = $input['password'];
        if (!is_string($password) || mb_strlen($password) < 12 || strlen($password) > 72 || str_contains($password, chr(0))) {
            send_error('Le mot de passe doit contenir au moins 12 caractères et au maximum 72 octets.', 400);
        }
        if ($password !== ($input['confirmation'] ?? null)) {
            send_error('Les mots de passe ne correspondent pas.', 400);
        }
        $passwordHash = password_hash($password, PASSWORD_DEFAULT);
    }

    if (!$accountId || $lastName === '' || $firstName === '' || !$serviceId || !is_bool($active)) {
        send_error('Informations de compte incomplètes.', 400);
    }
    if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 150) {
        send_error('Adresse e-mail invalide.', 400);
    }
    if (!preg_match('/^[A-Za-z0-9._-]{3,50}$/D', $login)) {
        send_error('Identifiant invalide.', 400);
    }
    if (!account_service($pdo, (int)$serviceId)) {
        send_error('Service introuvable.', 400);
    }

    $target = $pdo->prepare('SELECT role FROM compte WHERE id_compte = :id');
    $target->execute([':id' => (int)$accountId]);
    if ($target->fetchColumn() !== 'AGENT') {
        send_error('Seuls les comptes Agent peuvent être modifiés ici.', 404);
    }

    try {
        $stmt = $pdo->prepare(
            'UPDATE compte
             SET nom = :nom, prenom = :prenom, email = :email, login = :login,
                 id_service = :service, actif = :active, password = COALESCE(:new_hash, password)
             WHERE id_compte = :id AND role = "AGENT"'
        );
        $stmt->execute([
            ':nom' => $lastName,
            ':prenom' => $firstName,
            ':email' => $email,
            ':login' => $login,
            ':service' => (int)$serviceId,
            ':active' => $active ? 1 : 0,
            ':new_hash' => $passwordHash,
            ':id' => (int)$accountId,
        ]);
    } catch (PDOException $e) {
        if ($e->getCode() === '23000') {
            send_error('Cet e-mail ou identifiant est déjà utilisé.', 409);
        }
        throw $e;
    }
    send_json(['ok' => true]);
}

function handle_admin_reset_account_password(PDO $pdo, string $id): void
{
    staff_require_account($pdo, ['ADMIN']);
    $accountId = filter_var($id, FILTER_VALIDATE_INT);
    $input = account_read_json();
    $password = (string)($input['password'] ?? '');
    if (!$accountId || mb_strlen($password) < 12 || strlen($password) > 72) {
        send_error('Mot de passe invalide : 12 caractères minimum et 72 octets maximum.', 400);
    }
    $stmt = $pdo->prepare(
        'UPDATE compte SET password = :password WHERE id_compte = :id AND role = "AGENT"'
    );
    $stmt->execute([
        ':password' => password_hash($password, PASSWORD_DEFAULT),
        ':id' => (int)$accountId,
    ]);
    if ($stmt->rowCount() === 0) {
        $check = $pdo->prepare('SELECT 1 FROM compte WHERE id_compte = :id AND role = "AGENT"');
        $check->execute([':id' => (int)$accountId]);
        if (!$check->fetchColumn()) {
            send_error('Compte Agent introuvable.', 404);
        }
    }
    send_json(['ok' => true]);
}

function handle_admin_create_service(PDO $pdo): void
{
    staff_require_account($pdo, ['ADMIN']);
    $input = account_read_json();
    $code = strtoupper(trim((string)($input['code'] ?? '')));
    $name = trim((string)($input['name'] ?? ''));
    $types = $input['documentTypes'] ?? [];
    $allowTransfer = ($input['transferDocumentTypes'] ?? false) === true;

    if (!preg_match('/^[A-Z][A-Z0-9_]{1,49}$/D', $code) || $name === '' || mb_strlen($name) > 100) {
        send_error('Code ou nom de service invalide.', 400);
    }
    if (!is_array($types) || count($types) === 0) {
        send_error('Associez au moins un type de demande au service.', 400);
    }
    $types = array_values(array_unique(array_map('strval', $types)));
    if (array_diff($types, STAFF_DOCUMENT_TYPES)) {
        send_error('Un ou plusieurs types de demande ne sont pas valides.', 400);
    }

    $pdo->beginTransaction();
    try {
        $insertService = $pdo->prepare('INSERT INTO service (code, nom_service) VALUES (:code, :name)');
        $insertService->execute([':code' => $code, ':name' => $name]);
        $serviceId = (int)$pdo->lastInsertId();
        $insertType = $pdo->prepare(
            'INSERT INTO service_document_type (id_service, type_document) VALUES (:service, :type)'
        );
        $findType = $pdo->prepare(
            'SELECT id_service FROM service_document_type WHERE type_document = :type'
        );
        $transferType = $pdo->prepare(
            'UPDATE service_document_type SET id_service = :service WHERE type_document = :type'
        );
        foreach ($types as $type) {
            $findType->execute([':type' => $type]);
            $existingService = $findType->fetchColumn();
            if ($existingService !== false) {
                if (!$allowTransfer) {
                    throw new DomainException('type déjà affecté');
                }
                $transferType->execute([':service' => $serviceId, ':type' => $type]);
            } else {
                $insertType->execute([':service' => $serviceId, ':type' => $type]);
            }
        }
        $pdo->commit();
    } catch (PDOException $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        if ($e->getCode() === '23000') {
            send_error('Ce code de service existe déjà.', 409);
        }
        throw $e;
    } catch (DomainException $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        send_error('Un type choisi est déjà affecté à un service. Confirmez son transfert avant de continuer.', 409);
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
    send_json(['ok' => true, 'id' => $serviceId], 201);
}
