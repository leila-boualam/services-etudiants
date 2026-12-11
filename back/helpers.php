<?php

declare(strict_types=1);

function send_json($data, int $status = 200): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=UTF-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function send_error(string $message, int $status = 400): void
{
    send_json(['error' => $message], $status);
}

/**
 * Normalise le type de document
 */
function map_document_type(?string $dbType): ?string
{
    if (!$dbType) {
        return null;
    }

    $map = [
        'attestation_scolarite' => 'attestation_scolarite',
        'attestations_scolarite' => 'attestation_scolarite',
        'attestation_reussite' => 'attestation_reussite',
        'attestations_reussite' => 'attestation_reussite',
        'releve_notes' => 'releve_notes',
        'releves_notes' => 'releve_notes',
        'convention_stage' => 'convention_stage',
        'conventions_stage' => 'convention_stage',
    ];

    return $map[strtolower(trim($dbType))] ?? $dbType;
}

/**
 * Convertit le statut DB ('En attente', 'Traitée', 'Refusée', etc.)
 * vers le format frontend ('pending', 'accepted', 'rejected', 'open', 'closed')
 */
function map_status(?string $dbStatus): string
{
    if (!$dbStatus) {
        return 'pending';
    }

    $normalized = function_exists('mb_strtolower')
        ? mb_strtolower(trim($dbStatus), 'UTF-8')
        : strtolower(trim($dbStatus));

    $statusMap = [
        'en attente' => 'pending',
        'attente' => 'pending',
        'traitee' => 'accepted',
        'traitée' => 'accepted',
        'traite' => 'accepted',
        'refusee' => 'rejected',
        'refusée' => 'rejected',
        'refuse' => 'rejected',
        'refus' => 'rejected',
        'rejetee' => 'rejected',
        'ouverte' => 'pending',
        'cloturee' => 'resolved',
        'clôturée' => 'resolved',
        'resolu' => 'resolved',
        'résolu' => 'resolved',
    ];

    return $statusMap[$normalized] ?? 'pending';
}

/**
 * Convertit le statut frontend vers le statut enum de la base de données
 */
function map_status_to_db(string $frontendStatus): string
{
    $statusMap = [
        'pending' => 'En attente',
        'accepted' => 'Traitée',
        'rejected' => 'Refusée',
        'open' => 'Ouverte',
        'closed' => 'Clôturée',
        'resolved' => 'Clôturée',
    ];

    return $statusMap[strtolower(trim($frontendStatus))] ?? 'En attente';
}

/**
 * Convertit le statut réclamation
 */
function map_reclamation_status(?string $dbStatus): string
{
    if (!$dbStatus) {
        return 'open';
    }
    $norm = function_exists('mb_strtolower')
        ? mb_strtolower(trim($dbStatus), 'UTF-8')
        : strtolower(trim($dbStatus));

    if (str_contains($norm, 'clôt') || str_contains($norm, 'clot') || $norm === 'resolu' || $norm === 'résolu') {
        return 'resolved';
    }
    return 'pending';
}
