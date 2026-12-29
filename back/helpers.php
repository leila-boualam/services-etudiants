<?php

declare(strict_types=1);

function send_json(mixed $data, int $status = 200): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function send_error(string $message, int $status = 400): void
{
    send_json(['error' => $message], $status);
}

function map_document_type(?string $type): string
{
    $value = strtolower(trim((string)$type));
    $map = [
        'attestation_scolarite' => 'attestation_scolarite',
        'attestation de scolarite' => 'attestation_scolarite',
        'attestation de scolarité' => 'attestation_scolarite',
        'attestation_reussite' => 'attestation_reussite',
        'attestation de reussite' => 'attestation_reussite',
        'attestation de réussite' => 'attestation_reussite',
        'releve_notes' => 'releve_notes',
        'releve de notes' => 'releve_notes',
        'relevé de notes' => 'releve_notes',
        'convention_stage' => 'convention_stage',
        'convention de stage' => 'convention_stage',
    ];

    return $map[$value] ?? $value;
}

function student_stage_type(?string $program, mixed $level): ?string
{
    $normalizedProgram = strtolower(preg_replace('/\s+/', '', trim((string)$program)));

    if (preg_match('/2ap[12]/', $normalizedProgram)) {
        return 'Initiation';
    }
    if (preg_match('/cycle1|informatique1/', $normalizedProgram)) {
        return 'Technique';
    }
    if (preg_match('/cycle2|informatique2/', $normalizedProgram)) {
        return 'PFA';
    }
    if (preg_match('/cycle3|informatique3/', $normalizedProgram)) {
        return 'PFE';
    }

    return match ((int)$level) {
        1, 2 => 'Initiation',
        3 => 'Technique',
        4 => 'PFA',
        5 => 'PFE',
        default => null,
    };
}

function map_status(?string $status): string
{
    return match ($status) {
        'En attente', 'pending' => 'pending',
        'Traitée', 'Traitee', 'accepted' => 'accepted',
        'Refusée', 'Refusee', 'rejected' => 'rejected',
        default => 'pending',
    };
}

function map_status_to_db(?string $status): string
{
    return match ($status) {
        'pending', 'En attente' => 'En attente',
        'accepted', 'Traitée', 'Traitee' => 'Traitée',
        'rejected', 'Refusée', 'Refusee' => 'Refusée',
        default => 'En attente',
    };
}
