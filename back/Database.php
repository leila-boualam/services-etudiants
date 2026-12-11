<?php

declare(strict_types=1);

class Database
{
    private PDO $pdo;

    public function __construct()
    {
        $dsn = 'mysql:host=127.0.0.1;dbname=plateforme_demandes;charset=utf8mb4';
        $this->pdo = new PDO($dsn, 'root', '', [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ]);
    }

    public function getConnection(): PDO
    {
        return $this->pdo;
    }
}
