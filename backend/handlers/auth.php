<?php

declare(strict_types=1);

/**
 * Handlers — Connexion
 * Tâche 5 : connexion des 3 rôles (admin, scolarité, stages)
 *
 * Routes (déclarées dans backend/index.php) :
 *   - POST /api/login (handle_login)
 */

function handle_login(PDO $pdo): void
{
    $input = json_decode(file_get_contents('php://input'), true);
    $identifier = trim($input['identifier'] ?? $input['email'] ?? '');
    $password = (string)($input['password'] ?? '');

    if (empty($identifier) || empty($password)) {
        send_error('Identifiant et mot de passe requis', 400);
    }

    $sql = <<<SQL
SELECT 
    c.id_compte, c.nom, c.prenom, c.email, c.login, c.password, c.role, c.id_service, c.actif,
    s.code AS service_code, s.nom_service
FROM compte c
LEFT JOIN service s ON s.id_service = c.id_service
WHERE (c.email = :id OR c.login = :id) AND c.actif = 1
SQL;

    $stmt = $pdo->prepare($sql);
    $stmt->execute([':id' => $identifier]);
    $account = $stmt->fetch();

    if (!$account) {
        send_error('Identifiants incorrects ou compte inactif', 401);
    }

    if (!password_verify($password, $account['password'])) {
        send_error('Identifiants incorrects ou compte inactif', 401);
    }

    send_json([
        'id' => (string)$account['id_compte'],
        'email' => $account['email'],
        'name' => $account['login'],
        'firstName' => $account['prenom'],
        'lastName' => $account['nom'],
        'role' => $account['role'],
        'serviceId' => $account['id_service'] ? (int)$account['id_service'] : null,
        'serviceCode' => $account['service_code'],
        'serviceName' => $account['nom_service'],
    ]);
}
