<?php

declare(strict_types=1);

require_once __DIR__ . '/../handlers/demandes.php';
require_once __DIR__ . '/../helpers.php';

function expect(bool $condition, string $message): void
{
    if (!$condition) {
        throw new RuntimeException($message);
    }
}

$jan31 = new DateTimeImmutable('2025-01-31');
expect(
    stage_date_after_calendar_months($jan31, 1)->format('Y-m-d') === '2025-02-28',
    'A calendar month from January 31 should clamp to February 28.'
);
expect(
    stage_dates_match_duration('Technique', $jan31, new DateTimeImmutable('2025-02-28')),
    'A one-calendar-month stage should be accepted even when it is fewer than 30 days.'
);
expect(
    !stage_dates_match_duration('Technique', $jan31, new DateTimeImmutable('2025-02-27')),
    'A stage shorter than one calendar month should be rejected.'
);
expect(
    stage_dates_match_duration('PFA', $jan31, new DateTimeImmutable('2025-03-31')),
    'A PFA with two calendar months should be accepted.'
);
expect(
    !stage_dates_match_duration('PFA', $jan31, new DateTimeImmutable('2025-03-30')),
    'A PFA shorter than two calendar months should be rejected.'
);
expect(
    stage_dates_match_duration('PFA', $jan31, new DateTimeImmutable('2025-04-30')),
    'A PFA longer than two calendar months should be accepted.'
);
expect(
    stage_dates_match_duration('PFE', $jan31, new DateTimeImmutable('2025-07-31')),
    'A PFE with six calendar months should be accepted.'
);
expect(
    !stage_dates_match_duration('PFE', $jan31, new DateTimeImmutable('2025-06-30')),
    'A PFE shorter than six calendar months should be rejected.'
);
expect(
    stage_dates_match_duration('PFE', $jan31, new DateTimeImmutable('2025-08-01')),
    'A PFE longer than six calendar months should be accepted.'
);
expect(
    !stage_start_date_is_allowed(new DateTimeImmutable('2025-01-30'), new DateTimeImmutable('2025-01-31')),
    'A past start date should be rejected.'
);
expect(
    stage_start_date_is_allowed(new DateTimeImmutable('2025-01-31'), new DateTimeImmutable('2025-01-31')),
    'A start date of today should be accepted.'
);
expect(student_stage_type('2AP1', 1) === 'Initiation', '2AP1 should map to an initiation stage.');
expect(student_stage_type('2AP2', 2) === 'Initiation', '2AP2 should map to an initiation stage.');
expect(student_stage_type('Génie Informatique 1', 3) === 'Technique', 'Cycle 1 should map to a technical stage.');
expect(student_stage_type('Génie Informatique 2', 4) === 'PFA', 'Cycle 2 should map to a PFA.');
expect(student_stage_type('Génie Informatique 3', 5) === 'PFE', 'Cycle 3 should map to a PFE.');
expect(student_stage_type('Unknown', 6) === null, 'Unknown levels should not receive a default stage type.');

echo "Stage duration tests passed.\n";
