<?php

declare(strict_types=1);

return [
    'dev_mode' => false,

    'smtp' => [
        'host' => 'smtp.gmail.com',
        'port' => 587,
        'username' => 'tonadresse@gmail.com',
        'password' => 'mot-de-passe-application',
        'encryption' => 'tls',
    ],

    'from' => [
        'email' => 'tonadresse@gmail.com',
        'name' => 'Service Étudiants',
    ],
];
