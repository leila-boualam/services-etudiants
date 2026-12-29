<?php

declare(strict_types=1);

/**
 * Handlers — Connexion
 * Tâche 5 : connexion des 3 rôles (admin, scolarité, stages)
 *
 * Routes (déclarées dans backend/index.php) :
 *   - POST /api/login (handle_login)
 *
 * Règles du cahier des charges (§3.3, EF18) :
 *   - identifiant + mot de passe ;
 *   - message commun en cas d’identifiants incorrects ;
 *   - un compte désactivé ne peut pas se connecter ;
 *   - un compte appartient à un service (AGENT) ou est ADMIN.
 */

// Hash bcrypt factice : sert à faire le même travail quand le compte n'existe pas,
// pour que le temps de réponse ne révèle pas si l'identifiant existe.
const LOGIN_DUMMY_HASH = '$2y$10$.ajLuUziAHbVRR8XxbOr3.BuHmSivZ8W7Ihkmsmoop4hHWSUOHrJm';
const LOGIN_ERROR_MESSAGE = 'Identifiants incorrects';

function handle_login(PDO $pdo): void
{
    $input = json_decode(file_get_contents('php://input') ?: '', true);
    if (!is_array($input)) {
        send_error('Requête invalide', 400);
    }

    $identifier = trim((string)($input['identifier'] ?? $input['email'] ?? ''));
    $password = (string)($input['password'] ?? '');

    if ($identifier === '' || $password === '') {
        send_error('Identifiant et mot de passe requis', 400);
    }
    if (strlen($identifier) > 150 || strlen($password) > 200) {
        send_error(LOGIN_ERROR_MESSAGE, 401);
    }

    $sql = <<<SQL
SELECT
    c.id_compte, c.nom, c.prenom, c.email, c.login, c.password, c.role, c.id_service, c.actif,
    s.code AS service_code, s.nom_service
FROM compte c
LEFT JOIN service s ON s.id_service = c.id_service
WHERE (LOWER(c.email) = LOWER(:id_email) OR LOWER(c.login) = LOWER(:id_login))
LIMIT 1
SQL;

    $stmt = $pdo->prepare($sql);
    $stmt->execute([':id_email' => $identifier, ':id_login' => $identifier]);
    $account = $stmt->fetch();

    // Toujours exécuter password_verify (même si le compte n'existe pas)
    $hash = $account ? (string)$account['password'] : LOGIN_DUMMY_HASH;
    $passwordOk = password_verify($password, $hash);

    if (!$account || !$passwordOk) {
        send_error(LOGIN_ERROR_MESSAGE, 401);
    }

    if ((int)$account['actif'] !== 1) {
        send_json([
            'code' => 'ACCOUNT_INACTIVE',
            'error' => 'Votre compte est désactivé. Contactez l’administrateur pour le réactiver.',
        ], 403);
        return;
    }

    // Incohérence de données : un AGENT doit être rattaché à un service
    if ($account['role'] === 'AGENT' && empty($account['id_service'])) {
        send_error(LOGIN_ERROR_MESSAGE, 401);
    }

    // Met à jour le hash si l'algorithme par défaut de PHP a évolué
    if (password_needs_rehash($hash, PASSWORD_DEFAULT)) {
        try {
            $upd = $pdo->prepare('UPDATE compte SET password = :p WHERE id_compte = :id');
            $upd->execute([
                ':p' => password_hash($password, PASSWORD_DEFAULT),
                ':id' => $account['id_compte'],
            ]);
        } catch (\Throwable $e) {
            error_log('Rehash mot de passe impossible : ' . $e->getMessage());
        }
    }

    if (!in_array($account['role'], ['ADMIN', 'AGENT'], true)) {
        send_error(LOGIN_ERROR_MESSAGE, 401);
    }
    if ($account['role'] === 'AGENT' && empty($account['id_service'])) {
        send_error(LOGIN_ERROR_MESSAGE, 401);
    }

    session_regenerate_id(true);
    $_SESSION['staff_id'] = (int)$account['id_compte'];
    send_json(staff_account_payload($pdo, $account));
}

function handle_current_staff(PDO $pdo): void
{
    send_json(staff_account_payload($pdo, staff_require_account($pdo)));
}

function handle_logout(): void
{
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(session_name(), '', [
            'expires' => time() - 42000,
            'path' => $params['path'],
            'domain' => $params['domain'],
            'secure' => $params['secure'],
            'httponly' => $params['httponly'],
            'samesite' => $params['samesite'] ?? 'Lax',
        ]);
    }
    session_destroy();
    send_json(['ok' => true]);
}
