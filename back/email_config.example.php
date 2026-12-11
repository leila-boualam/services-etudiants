<?php

declare(strict_types=1);

return [
    'dev_mode' => true,
    'smtp' => [
        'host' => 'smtp.example.com',
        'port' => 587,
        'username' => 'your-email@example.com',
        'password' => 'your-smtp-password',
        'encryption' => 'tls',
    ],
    'from' => [
        'email' => 'your-email@example.com',
        'name' => 'Service Étudiants',
    ],
];
