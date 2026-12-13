<?php

declare(strict_types=1);

/**
 * Handlers — Paramètres de l'application
 * Tâche 2 : espace admin (socle) — services, délais, paramètres de stage
 *
 * Routes (déclarées dans backend/index.php) :
 *   - GET  /api/services
 *   - GET  /api/parameters/delays, PUT /api/parameters/delays
 *   - GET  /api/parameters/stages, PUT /api/parameters/stages
 */

function handle_get_services(PDO $pdo): void
{
    $stmt = $pdo->query('SELECT * FROM service ORDER BY id_service');
    send_json($stmt->fetchAll());
}

function handle_get_delay_parameters(PDO $pdo): void
{
    $stmt = $pdo->query('SELECT type_document, delai_jours FROM parametre_delai');
    $rows = $stmt->fetchAll();
    $list = array_map(fn($r) => ['documentType' => $r['type_document'], 'delayDays' => (int)$r['delai_jours']], $rows);
    send_json($list);
}

function handle_update_delay_parameter(PDO $pdo): void
{
    $input = json_decode(file_get_contents('php://input'), true);
    if (!isset($input['documentType'], $input['delayDays'])) {
        send_error('Paramètres requis', 400);
    }
    $stmt = $pdo->prepare('UPDATE parametre_delai SET delai_jours = :days WHERE type_document = :type');
    $stmt->execute([':days' => (int)$input['delayDays'], ':type' => $input['documentType']]);
    send_json(['ok' => true]);
}

function handle_get_stage_parameters(PDO $pdo): void
{
    $stmt = $pdo->query('SELECT * FROM parametre_stage');
    $rows = $stmt->fetchAll();
    $list = array_map(fn($r) => [
        'typeStage' => $r['type_stage'],
        'minDurationDays' => (int)$r['duree_min_jours'],
        'maxDurationDays' => (int)$r['duree_max_jours'],
        'periodStartMin' => $r['periode_debut_min'],
        'periodEndMax' => $r['periode_fin_max'],
    ], $rows);
    send_json($list);
}

function handle_update_stage_parameter(PDO $pdo): void
{
    $input = json_decode(file_get_contents('php://input'), true);
    if (!isset($input['typeStage'], $input['minDurationDays'], $input['maxDurationDays'])) {
        send_error('Paramètres requis', 400);
    }
    $stmt = $pdo->prepare('
        UPDATE parametre_stage 
        SET duree_min_jours = :min, duree_max_jours = :max, periode_debut_min = :p1, periode_fin_max = :p2
        WHERE type_stage = :type
    ');
    $stmt->execute([
        ':min' => (int)$input['minDurationDays'],
        ':max' => (int)$input['maxDurationDays'],
        ':p1' => $input['periodStartMin'] ?? null,
        ':p2' => $input['periodEndMax'] ?? null,
        ':type' => $input['typeStage'],
    ]);
    send_json(['ok' => true]);
}
