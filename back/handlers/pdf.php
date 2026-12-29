<?php

declare(strict_types=1);

/**
 * Handlers — Génération et téléchargement des PDF (Dompdf)
 * Tâche 3 : attestations, relevé de notes, convention de stage
 *
 * Routes (déclarées dans backend/index.php) :
 *   - GET  /api/requests/{id}/download (handle_download_document)
 *   - Fonctions utilisées aussi par les autres handlers : generate_pdf_attachment(), generate_document_pdf(), document_type_label()
 */

// ----------------------------------------------------
// PDF Generation & Download
// ----------------------------------------------------

function handle_download_document(PDO $pdo, string $id): void
{
    $account = staff_require_account($pdo);
    $sql = <<<SQL
SELECT 
  d.*,
  e.email AS etu_email,
  e.nom AS etu_nom,
  e.prenom AS etu_prenom,
  e.numero_apogee AS etu_apogee,
  e.cin AS etu_cin,
  e.date_naissance AS etu_date_naissance,
  e.lieu_naissance AS etu_lieu_naissance,
  f.nom_filiere AS filiere_nom,
  ie.niveau AS niveau_etudiant,
  ie.assurance_payee AS assurance_verifiee,
  ar.annee_universitaire AS ar_annee,
  rn.annee_universitaire AS rn_annee,
  rn.semestre AS rn_semestre,
  asc_tab.annee_universitaire AS asc_annee,
  asc_tab.organisme_destinataire AS asc_organisme,
  asc_tab.nombre_exemplaires AS asc_exemplaires,
  cs.sujet_stage,
  cs.type_stage,
  cs.date_debut_stage,
  cs.date_fin_stage,
  cs.lieu_stage,
  cs.indemnite,
  cs.nom_entreprise,
  cs.secteur_entreprise,
  cs.adresse_entreprise,
  cs.ville_pays_entreprise,
  cs.nom_responsable_entreprise,
  cs.email_responsable_entreprise,
  cs.telephone_responsable_entreprise,
  cs.nom_tuteur,
  cs.fonction_tuteur,
  p.nom AS prof_nom,
  p.prenom AS prof_prenom
FROM demande d
JOIN etudiant e ON e.id_etudiant = d.id_etudiant
LEFT JOIN inscription_etudiant ie ON ie.id_etudiant = e.id_etudiant
    AND ie.id_annee = (SELECT MAX(id_annee) FROM inscription_etudiant WHERE id_etudiant = e.id_etudiant)
LEFT JOIN filiere f ON f.id_filiere = ie.id_filiere
LEFT JOIN attestation_reussite ar ON ar.id_demande = d.id_demande
LEFT JOIN releve_notes rn ON rn.id_demande = d.id_demande
LEFT JOIN attestation_scolarite asc_tab ON asc_tab.id_demande = d.id_demande
LEFT JOIN convention_stage cs ON cs.id_demande = d.id_demande
LEFT JOIN professeur p ON p.id_prof = cs.id_prof
WHERE d.id_demande = :id
SQL;

    $stmt = $pdo->prepare($sql);
    $stmt->execute([':id' => $id]);
    $request = $stmt->fetch();
    if (!$request) {
        http_response_code(404);
        die('Document introuvable');
    }
    staff_require_request_access($pdo, $id, 404, $account);

    $docType = map_document_type($request['type_document']);
    $pdfContent = pdf_cached_content($request, $pdo, $docType);
    if ($pdfContent === null) {
        send_error("Le document PDF n'a pas pu être généré.", 500);
    }

    while (ob_get_level() > 0) {
        ob_end_clean();
    }
    $reference = preg_replace('/[^A-Za-z0-9._-]/', '_', (string)$request['numero_reference']);
    $filename = ucfirst($docType) . '_' . $reference . '.pdf';
    $disposition = ($_GET['preview'] ?? '') === '1' ? 'inline' : 'attachment';
    header('Content-Type: application/pdf');
    header('Content-Disposition: ' . $disposition . '; filename="' . $filename . '"');
    header('Content-Length: ' . strlen($pdfContent));
    header('Cache-Control: private, no-store');
    header('X-Content-Type-Options: nosniff');
    echo $pdfContent;
    exit;
}

function pdf_cache_path(array $request): ?string
{
    $requestId = (string)($request['id_demande'] ?? '');
    if ($requestId === '') {
        return null;
    }

    $directory = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'services-etudiants-pdf-cache';
    if (!is_dir($directory) && !mkdir($directory, 0700, true) && !is_dir($directory)) {
        error_log('Impossible de créer le cache PDF.');
        return null;
    }

    $requestKey = hash('sha256', $requestId);
    $contentKey = hash('sha256', serialize($request));
    return $directory . DIRECTORY_SEPARATOR . $requestKey . '-' . $contentKey . '.pdf';
}

function pdf_cached_content(array $request, PDO $pdo, string $docType): ?string
{
    $cachePath = pdf_cache_path($request);
    $lockHandle = null;

    if ($cachePath !== null) {
        $lockPath = dirname($cachePath) . DIRECTORY_SEPARATOR
            . hash('sha256', (string)$request['id_demande']) . '.lock';
        $lockHandle = fopen($lockPath, 'c');
        if ($lockHandle !== false) {
            if (!flock($lockHandle, LOCK_EX)) {
                fclose($lockHandle);
                $lockHandle = null;
            } else {
                $cached = is_file($cachePath) ? file_get_contents($cachePath) : false;
                if (is_string($cached) && str_starts_with($cached, '%PDF-')) {
                    flock($lockHandle, LOCK_UN);
                    fclose($lockHandle);
                    return $cached;
                }
                if (is_file($cachePath) && !unlink($cachePath)) {
                    error_log('Impossible de supprimer un cache PDF invalide.');
                }
            }
        } else {
            error_log('Impossible de verrouiller le cache PDF.');
        }
    }

    try {
        if (!class_exists('Dompdf\Dompdf')) {
            error_log('Dompdf indisponible pour la génération du document.');
            return null;
        }

        $html = generate_document_pdf($request, $docType, $pdo);
        $options = new \Dompdf\Options();
        $options->set('defaultFont', 'Arial');
        $options->set('isHtml5ParserEnabled', true);
        $options->set('isRemoteEnabled', false);
        $options->setChroot([$options->getRootDir(), __DIR__ . '/../fonts']);

        $dompdf = new \Dompdf\Dompdf($options);
        register_arial_fonts($dompdf);
        $dompdf->loadHtml($html, 'UTF-8');
        $dompdf->setPaper('A4', 'portrait');
        $dompdf->render();
        $content = $dompdf->output();

        if (!str_starts_with($content, '%PDF-')) {
            error_log('Dompdf a retourné un contenu PDF invalide.');
            return null;
        }

        if ($cachePath !== null) {
            $temporaryPath = tempnam(dirname($cachePath), 'pdf-');
            if ($temporaryPath !== false) {
                $written = file_put_contents($temporaryPath, $content, LOCK_EX);
                if ($written === false) {
                    error_log('Impossible d’écrire le PDF temporaire en cache.');
                    unlink($temporaryPath);
                } elseif (is_file($cachePath)) {
                    unlink($temporaryPath);
                } elseif (!rename($temporaryPath, $cachePath)) {
                    error_log('Impossible de finaliser le cache PDF.');
                    unlink($temporaryPath);
                }
            } else {
                error_log('Impossible de créer le fichier temporaire du cache PDF.');
            }
        }

        return $content;
    } catch (\Throwable $e) {
        error_log('Erreur génération PDF: ' . $e->getMessage());
        return null;
    } finally {
        if (is_resource($lockHandle)) {
            flock($lockHandle, LOCK_UN);
            fclose($lockHandle);
        }
    }
}

function generate_pdf_attachment(PDO $pdo, string $id): ?array
{
    $sql = <<<SQL
SELECT 
  d.*,
  e.email AS etu_email,
  e.nom AS etu_nom,
  e.prenom AS etu_prenom,
  e.numero_apogee AS etu_apogee,
  e.cin AS etu_cin,
  e.date_naissance AS etu_date_naissance,
  e.lieu_naissance AS etu_lieu_naissance,
  f.nom_filiere AS filiere_nom,
  ie.niveau AS niveau_etudiant,
  ie.assurance_payee AS assurance_verifiee,
  ar.annee_universitaire AS ar_annee,
  rn.annee_universitaire AS rn_annee,
  rn.semestre AS rn_semestre,
  asc_tab.annee_universitaire AS asc_annee,
  asc_tab.organisme_destinataire AS asc_organisme,
  asc_tab.nombre_exemplaires AS asc_exemplaires,
  cs.sujet_stage,
  cs.type_stage,
  cs.date_debut_stage,
  cs.date_fin_stage,
  cs.lieu_stage,
  cs.indemnite,
  cs.nom_entreprise,
  cs.secteur_entreprise,
  cs.adresse_entreprise,
  cs.ville_pays_entreprise,
  cs.nom_responsable_entreprise,
  cs.email_responsable_entreprise,
  cs.telephone_responsable_entreprise,
  cs.nom_tuteur,
  cs.fonction_tuteur,
  p.nom AS prof_nom,
  p.prenom AS prof_prenom
FROM demande d
JOIN etudiant e ON e.id_etudiant = d.id_etudiant
LEFT JOIN inscription_etudiant ie ON ie.id_etudiant = e.id_etudiant
    AND ie.id_annee = (SELECT MAX(id_annee) FROM inscription_etudiant WHERE id_etudiant = e.id_etudiant)
LEFT JOIN filiere f ON f.id_filiere = ie.id_filiere
LEFT JOIN attestation_reussite ar ON ar.id_demande = d.id_demande
LEFT JOIN releve_notes rn ON rn.id_demande = d.id_demande
LEFT JOIN attestation_scolarite asc_tab ON asc_tab.id_demande = d.id_demande
LEFT JOIN convention_stage cs ON cs.id_demande = d.id_demande
LEFT JOIN professeur p ON p.id_prof = cs.id_prof
WHERE d.id_demande = :id
SQL;

    $stmt = $pdo->prepare($sql);
    $stmt->execute([':id' => $id]);
    $request = $stmt->fetch();
    if (!$request) return null;

    $docType = map_document_type($request['type_document']);
    $content = pdf_cached_content($request, $pdo, $docType);
    if ($content !== null) {
        return [
            'content' => $content,
            'filename' => ucfirst($docType) . '_' . $request['numero_reference'] . '.pdf',
        ];
    }

    return null;
}

function pdf_e(?string $value): string
{
    return htmlspecialchars((string)($value ?? ''), ENT_QUOTES, 'UTF-8');
}

function register_arial_fonts(\Dompdf\Dompdf $dompdf): void
{
    $fontDirectory = realpath(__DIR__ . '/../fonts');
    if (!$fontDirectory) {
        return;
    }

    $fontBaseUrl = 'file://' . str_replace('\\', '/', $fontDirectory);
    $fontMetrics = $dompdf->getFontMetrics();
    $styles = [
        ['weight' => 'normal', 'style' => 'normal', 'file' => 'arial.ttf'],
        ['weight' => 'bold', 'style' => 'normal', 'file' => 'arialbd.ttf'],
        ['weight' => 'normal', 'style' => 'italic', 'file' => 'ariali.ttf'],
        ['weight' => 'bold', 'style' => 'italic', 'file' => 'arialbi.ttf'],
    ];

    foreach ($styles as $style) {
        $fontMetrics->registerFont(
            ['family' => 'Arial', 'weight' => $style['weight'], 'style' => $style['style']],
            $fontBaseUrl . '/' . $style['file']
        );
    }
}

function pdf_arabic(string $value): string
{
    if (!class_exists('ArPHP\I18N\Arabic')) {
        return pdf_e($value);
    }

    $arabic = new \ArPHP\I18N\Arabic();
    return pdf_e($arabic->utf8Glyphs($value, 100));
}

function generate_document_pdf(array $request, ?string $documentType, PDO $pdo): string
{
    $logoPath = __DIR__ . '/../../frontend/src/assets/logo.png';
    $logoUrl = '';
    if (file_exists($logoPath)) {
        $logoBase64 = base64_encode(file_get_contents($logoPath));
        $logoUrl = 'data:image/png;base64,' . $logoBase64;
    }

    $stageSealPath = __DIR__ . '/../../frontend/src/assets/cachet-stage.png';
    $stageSealUrl = '';
    if (file_exists($stageSealPath)) {
        $stageSealUrl = 'data:image/png;base64,' . base64_encode(file_get_contents($stageSealPath));
    }

    $scolariteSealPath = __DIR__ . '/../../frontend/src/assets/cachet-scolarite.png';
    $scolariteSealUrl = '';
    if (file_exists($scolariteSealPath)) {
        $scolariteSealUrl = 'data:image/png;base64,' . base64_encode(file_get_contents($scolariteSealPath));
    }

    $bodyHtml = '';
    switch ($documentType) {
        case 'attestation_scolarite':
            $bodyHtml = generate_attestation_scolarite_html($request, $logoUrl, $scolariteSealUrl);
            break;
        case 'attestation_reussite':
            $bodyHtml = generate_attestation_reussite_html($request, $logoUrl, $scolariteSealUrl);
            break;
        case 'releve_notes':
            $bodyHtml = generate_releve_notes_html($request, $pdo, $logoUrl, $scolariteSealUrl);
            break;
        case 'convention_stage':
            $bodyHtml = generate_convention_stage_html($request, $logoUrl, $stageSealUrl);
            break;
        default:
            $bodyHtml = '<p>Document non reconnu</p>';
    }

    $titleRef = pdf_e((string)($request['numero_reference'] ?? ''));
    $bodyClass = $documentType === 'convention_stage'
        ? 'stage-document'
        : ($documentType === 'releve_notes' ? 'releve-document' : '');
    $fontDirectory = realpath(__DIR__ . '/../fonts');
    $fontUrl = $fontDirectory
        ? 'file://' . str_replace('\\', '/', $fontDirectory)
        : '';

    return <<<HTML
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>Document {$titleRef}</title>
    <style>
        @font-face {
            font-family: "Arial";
            src: url("{$fontUrl}/arial.ttf") format("truetype");
            font-weight: 400;
            font-style: normal;
        }
        @font-face {
            font-family: "Arial";
            src: url("{$fontUrl}/arialbd.ttf") format("truetype");
            font-weight: 700;
            font-style: normal;
        }
        @font-face {
            font-family: "Arial";
            src: url("{$fontUrl}/ariali.ttf") format("truetype");
            font-weight: 400;
            font-style: italic;
        }
        @font-face {
            font-family: "Arial";
            src: url("{$fontUrl}/arialbi.ttf") format("truetype");
            font-weight: 700;
            font-style: italic;
        }
        @page { margin: 15mm; size: A4 portrait; }
        body { font-family: "Arial", sans-serif; font-size: 11pt; color: #111; line-height: 1.5; margin: 0; padding: 0; }
        .header { text-align: center; margin-bottom: 25px; }
        .official-header { margin-bottom: 22px; padding-bottom: 12px; border-bottom: 2px solid #1e3a8a; }
        .official-header table { width: 100%; border-collapse: collapse; }
        .official-header-logo { width: 18%; text-align: center; vertical-align: middle; }
        .official-header-logo img { max-width: 68px; max-height: 64px; }
        .official-header-text { width: 37%; text-align: left; vertical-align: middle; }
        .official-header-ar { width: 45%; text-align: right; vertical-align: middle; direction: rtl; }
        .header-title { font-weight: bold; font-size: 12pt; text-transform: uppercase; color: #1e3a8a; letter-spacing: 0.4px; }
        .header-sub { font-size: 9.5pt; color: #334155; font-weight: bold; margin-top: 2px; }
        .header-ar { font-family: "Arial", sans-serif; font-size: 9.5pt; color: #334155; font-weight: bold; line-height: 1.35; direction: ltr; unicode-bidi: normal; }
        .header-kingdom { text-align: center; font-size: 10pt; font-weight: bold; margin-bottom: 8px; }
        .reference-row { margin-top: 8px; text-align: right; }
        .reference-badge { display: inline-block; padding: 3px 10px; border: 1px solid #1e3a8a; border-radius: 12px; background-color: #eff6ff; color: #1e3a8a; font-size: 9pt; font-weight: bold; }
        .doc-title { text-align: center; margin: 22px 0; font-size: 15.5pt; font-weight: bold; text-decoration: underline; letter-spacing: 0.8px; color: #0f172a; }
        .info-table { width: 100%; border-collapse: separate; border-spacing: 0 7px; margin: 14px 0; font-size: 11pt; }
        .info-table td.label { width: 48%; font-weight: bold; color: #334155; padding-right: 12px; vertical-align: top; white-space: nowrap; }
        .info-table td.value { width: 52%; color: #0f172a; font-weight: bold; vertical-align: top; }
        table.data-table { width: 100%; border-collapse: collapse; margin: 18px 0; font-size: 10pt; }
        table.data-table th, table.data-table td { border: 1px solid #cbd5e1; padding: 7px 10px; }
        table.data-table th { background-color: #f1f5f9; text-align: left; font-weight: bold; color: #0f172a; }
        table.data-table tbody td { font-weight: bold; }
        .stage-article strong { font-weight: bold; }
        em, .document-note { font-style: italic; }
        .footer { margin-top: 38px; padding-top: 14px; border-top: 1px solid #cbd5e1; font-size: 8pt; color: #64748b; }
        .footer table { width: 100%; border-collapse: collapse; }
        .signature-block { width: 100%; text-align: center; color: #1e293b; font-size: 9pt; margin: 0 auto; }
        .signature-block .signatory { display: block; white-space: nowrap; text-align: center; }
        .official-seal { width: 88px; height: 88px; margin: 6px auto; border: 2px solid #1e3a8a; border-radius: 50%; display: table; text-align: center; color: #1e3a8a; background-color: #f8fafc; }
        .official-seal-inner { display: table-cell; vertical-align: middle; padding: 4px; }
        .official-seal-top { display: block; font-size: 5.5pt; font-weight: bold; letter-spacing: 0.5px; text-transform: uppercase; }
        .official-seal img { display: block; max-width: 26px; max-height: 26px; margin: 2px auto; }
        .official-seal-bottom { display: block; font-size: 5pt; font-weight: bold; line-height: 1.2; text-transform: uppercase; }
        .scolarite-seal-image { display: block; width: 190px; max-width: 100%; margin: 8px auto 4px; text-align: center; }
        .signature-grid { width: 100%; margin-top: 22px; border-collapse: collapse; font-size: 8.5pt; page-break-inside: avoid; }
        .signature-grid td { width: 33.33%; padding: 10px; border: 1px solid #cbd5e1; text-align: center; vertical-align: top; }
        .stage-signature-grid td { width: 25%; }
        .stage-articles { margin-top: 14px; font-size: 9.5pt; }
        .stage-article { margin: 0 0 10px; text-align: justify; page-break-inside: avoid; }
        .stage-article-title { color: #1e3a8a; font-weight: bold; }
        .stage-page-break { page-break-before: always; }
        .stage-seal-image { display: block; width: 230px; max-width: 100%; margin: 8px auto 4px; }
        .stage-watermark {
            position: fixed;
            top: 43%;
            left: 16%;
            width: 68%;
            text-align: center;
            transform: rotate(-35deg);
            color: rgba(30, 58, 138, 0.08);
            font-size: 42pt;
            font-weight: bold;
            letter-spacing: 8px;
            z-index: -1;
        }
        body.stage-document { font-size: 12pt; line-height: 1.35; }
        body.stage-document .official-header { margin-bottom: 14px; padding-bottom: 9px; }
        body.stage-document .official-header-logo img { max-width: 58px; max-height: 56px; }
        body.stage-document .header-title { font-size: 10.5pt; }
        body.stage-document .header-sub,
        body.stage-document .header-ar { font-size: 8.5pt; line-height: 1.25; }
        body.stage-document .reference-row { margin-top: 5px; }
        body.stage-document .reference-badge { font-size: 8pt; padding: 2px 8px; }
        body.stage-document .doc-title { margin: 14px 0; font-size: 14pt; }
        body.stage-document .stage-articles { margin-top: 10px; font-size: 9pt; line-height: 1.35; }
        body.stage-document .stage-article { margin-bottom: 8px; }
        body.stage-document .signature-grid { margin-top: 14px; font-size: 7.5pt; }
        body.stage-document .signature-grid td { padding: 8px; }
        body.stage-document .stage-seal-image { width: 160px; margin: 5px auto 3px; }
        body.stage-document .stage-watermark { font-size: 30pt; }

        body.releve-document { font-size: 10pt; line-height: 1.35; }
        body.releve-document .official-header { margin-bottom: 14px; padding-bottom: 9px; }
        body.releve-document .official-header-logo img { max-width: 58px; max-height: 56px; }
        body.releve-document .header-title { font-size: 10.5pt; }
        body.releve-document .header-sub,
        body.releve-document .header-ar { font-size: 8.5pt; line-height: 1.25; }
        body.releve-document .reference-row { margin-top: 5px; }
        body.releve-document .reference-badge { font-size: 8pt; padding: 2px 8px; }
        body.releve-document .doc-title { margin: 14px 0; font-size: 14pt; }
        body.releve-document .info-table { margin: 8px 0; font-size: 9.5pt; border-spacing: 0 4px; }
        body.releve-document table.data-table { margin: 12px 0; font-size: 8.5pt; }
        body.releve-document table.data-table th,
        body.releve-document table.data-table td { padding: 5px 7px; }
        body.releve-document .footer { margin-top: 14px; padding-top: 9px; font-size: 7.5pt; }
        body.releve-document .scolarite-seal-image { width: 150px; margin: 5px auto 3px; }
    </style>
</head>
<body class="{$bodyClass}">
{$bodyHtml}
</body>
</html>
HTML;
}

function generate_official_header(array $r, string $logoUrl, bool $showKingdom = false): string
{
    $reference = pdf_e((string)($r['numero_reference'] ?? ''));
    $logoHtml = $logoUrl !== ''
        ? '<img src="' . $logoUrl . '" alt="Logo ENSA Tétouan" />'
        : '<strong>ENSA<br/>TÉTOUAN</strong>';

    $arabicHeader = pdf_arabic('جامعة عبد المالك السعدي - المدرسة الوطنية للعلوم التطبيقية - تطوان');
    $kingdomHtml = $showKingdom ? '<div class="header-kingdom">ROYAUME DU MAROC</div>' : '';

    return <<<HTML
    {$kingdomHtml}
    <div class="official-header">
        <table>
            <tr>
                <td class="official-header-text">
                    <div class="header-title">Université Abdelmalek Essaâdi</div>
                    <div class="header-sub">École Nationale des Sciences Appliquées<br/>de Tétouan</div>
                    <div class="header-sub">Service des Affaires Estudiantines</div>
                </td>
                <td class="official-header-logo">{$logoHtml}</td>
                <td class="official-header-ar">
                    <div class="header-ar">{$arabicHeader}</div>
                </td>
            </tr>
        </table>
        <div class="reference-row"><span class="reference-badge">Réf. {$reference}</span></div>
    </div>
HTML;
}

function generate_official_seal_html(string $logoUrl, string $serviceLabel = 'SERVICE SCOLARITÉ'): string
{
    $serviceEscaped = pdf_e($serviceLabel);
    $logoImg = $logoUrl !== ''
        ? '<img src="' . $logoUrl . '" alt="Cachet ENSA Tétouan" />'
        : '';

    return <<<HTML
    <div class="official-seal">
        <div class="official-seal-inner">
            <span class="official-seal-top">ENSA TÉTOUAN</span>
            {$logoImg}
            <span class="official-seal-bottom">{$serviceEscaped}<br/>U.A.E.</span>
        </div>
    </div>
HTML;
}

function generate_official_footer(
    string $logoUrl,
    string $signatoryTitle = 'Le Responsable du Service Scolarité',
    string $sealServiceLabel = 'SERVICE SCOLARITÉ',
    string $sealUrl = ''
): string {
    $dateGen = date('d/m/Y');
    $sealHtml = $sealUrl !== ''
        ? '<img class="scolarite-seal-image" src="' . $sealUrl . '" alt="Cachet et signature du service des affaires estudiantines" />'
        : generate_official_seal_html($logoUrl, $sealServiceLabel);
    $signatoryEscaped = pdf_e($signatoryTitle);

    return <<<HTML
    <div class="footer">
        <table>
            <tr>
                <td style="width: 58%; vertical-align: top;">
                    <span class="document-note">Adresse : Avenue de Sebta, Mhannech II — 93002 Tétouan<br/>
                    Tél : +212 5 39 68 80 27 — Fax : +212 39 99 46 24<br/>
                    Site : https://ensa-tetouan.ac.ma</span>
                </td>
                <td style="width: 42%; vertical-align: top; text-align: center;">
                    <div class="signature-block">
                        Fait à Tétouan, le {$dateGen}
                        {$sealHtml}
                        <strong class="signatory">{$signatoryEscaped}</strong>
                    </div>
                </td>
            </tr>
        </table>
    </div>
HTML;
}

function generate_attestation_scolarite_html(array $r, string $logoUrl, string $scolariteSealUrl): string
{
    $nomComplet = pdf_e(strtoupper(($r['etu_nom'] ?? '') . ' ' . ($r['etu_prenom'] ?? '')));
    $dateN = !empty($r['etu_date_naissance']) ? date('d/m/Y', strtotime((string)$r['etu_date_naissance'])) : 'Non spécifiée';
    $lieuN = pdf_e((string)($r['etu_lieu_naissance'] ?? ''));
    $apogee = pdf_e((string)($r['etu_apogee'] ?? ''));
    $cin = pdf_e((string)($r['etu_cin'] ?? ''));
    $anneeUniv = pdf_e((string)($r['asc_annee'] ?? date('Y') . '-' . (date('Y') + 1)));
    $organisme = pdf_e((string)($r['asc_organisme'] ?? 'Toutes administrations'));
    $filiere = pdf_e((string)($r['filiere_nom'] ?? 'Classes Préparatoires / Ingénierie'));
    $niveau = pdf_e((string)($r['niveau_etudiant'] ?? ''));
    $headerHtml = generate_official_header($r, $logoUrl);
    $footerHtml = generate_official_footer($logoUrl, 'Le Responsable du Service Scolarité', 'SERVICE SCOLARITÉ', $scolariteSealUrl);

    return <<<HTML
    {$headerHtml}

    <div class="doc-title">ATTESTATION DE SCOLARITÉ</div>

    <p>Le Responsable de la scolarité de l'École Nationale des Sciences Appliquées de Tétouan atteste que l'étudiant(e) :</p>

    <table class="info-table">
        <tr><td class="label">Nom et Prénom :</td><td class="value"><strong>{$nomComplet}</strong></td></tr>
        <tr><td class="label">Numéro de la carte nationale :</td><td class="value">{$cin}</td></tr>
        <tr><td class="label">Code national de l'étudiant (CNE) :</td><td class="value">{$apogee}</td></tr>
        <tr><td class="label">Numéro d'inscription :</td><td class="value">{$apogee}</td></tr>
        <tr><td class="label">Né(e) le :</td><td class="value">{$dateN} à {$lieuN}</td></tr>
        <tr><td class="label">Inscription :</td><td class="value">{$niveau} année du cycle d'ingénieur — {$filiere}</td></tr>
        <tr><td class="label">Année universitaire :</td><td class="value"><strong>{$anneeUniv}</strong></td></tr>
    </table>

    <p style="margin-top: 25px;">
        est régulièrement inscrit(e) en {$niveau} année du cycle d'ingénieur,
        filière {$filiere}, à l'École Nationale des Sciences Appliquées de Tétouan,
        pour l'année universitaire {$anneeUniv}.
    </p>

    {$footerHtml}
HTML;
}

function generate_attestation_reussite_html(array $r, string $logoUrl, string $scolariteSealUrl): string
{
    $nomComplet = pdf_e(strtoupper(($r['etu_nom'] ?? '') . ' ' . ($r['etu_prenom'] ?? '')));
    $dateN = !empty($r['etu_date_naissance']) ? date('d/m/Y', strtotime((string)$r['etu_date_naissance'])) : 'Non spécifiée';
    $lieuN = pdf_e((string)($r['etu_lieu_naissance'] ?? ''));
    $apogee = pdf_e((string)($r['etu_apogee'] ?? ''));
    $cin = pdf_e((string)($r['etu_cin'] ?? ''));
    $anneeUniv = pdf_e((string)($r['ar_annee'] ?? (date('Y') - 1) . '-' . date('Y')));
    $filiere = pdf_e((string)($r['filiere_nom'] ?? 'Génie Informatique'));
    $headerHtml = generate_official_header($r, $logoUrl, true);
    $footerHtml = generate_official_footer($logoUrl, 'Le Responsable du Service Scolarité', 'SERVICE SCOLARITÉ', $scolariteSealUrl);

    return <<<HTML
    {$headerHtml}

    <div class="doc-title">ATTESTATION DE RÉUSSITE</div>

    <p>Le Responsable de la scolarité de l'École Nationale des Sciences Appliquées de Tétouan atteste par la présente que :</p>

    <table class="info-table">
        <tr><td class="label">Mr (Mlle) :</td><td class="value"><strong>{$nomComplet}</strong></td></tr>
        <tr><td class="label">Né(e) le :</td><td class="value">{$dateN} à {$lieuN}</td></tr>
        <tr><td class="label">Portant le CNE :</td><td class="value">{$apogee}</td></tr>
        <tr><td class="label">N° étudiant :</td><td class="value">{$apogee}</td></tr>
        <tr><td class="label">Filière :</td><td class="value">{$filiere}, cycle d'ingénieur</td></tr>
        <tr><td class="label">Année universitaire :</td><td class="value"><strong>{$anneeUniv}</strong></td></tr>
    </table>

    <p style="margin-top: 25px;">
        a validé le Semestre S1 durant l'année universitaire : {$anneeUniv}<br/>
        a validé le Semestre S2 durant l'année universitaire : {$anneeUniv}<br/>
        de la filière : {$filiere}, cycle d'ingénieur.
    </p>

    <p class="document-note" style="margin-top: 25px; font-size: 9.5pt;">
        Ce document est délivré à la demande de l'intéressé(e) pour servir et valoir ce que de droit.
    </p>

    {$footerHtml}
HTML;
}

function generate_releve_notes_html(array $r, PDO $pdo, string $logoUrl, string $scolariteSealUrl): string
{
    $nomComplet = pdf_e(strtoupper(($r['etu_nom'] ?? '') . ' ' . ($r['etu_prenom'] ?? '')));
    $apogee = pdf_e((string)($r['etu_apogee'] ?? ''));
    $cin = pdf_e((string)($r['etu_cin'] ?? ''));
    $dateN = !empty($r['etu_date_naissance']) ? date('d/m/Y', strtotime((string)$r['etu_date_naissance'])) : 'Non spécifiée';
    $lieuN = pdf_e((string)($r['etu_lieu_naissance'] ?? ''));
    $filiere = pdf_e((string)($r['filiere_nom'] ?? ''));
    $niveau = pdf_e((string)($r['niveau_etudiant'] ?? ''));
    $anneeUnivRaw = (string)($r['rn_annee'] ?? date('Y') . '-' . (date('Y') + 1));
    $anneeUniv = pdf_e($anneeUnivRaw);
    $semestreRaw = (string)($r['rn_semestre'] ?? 'S1');
    $semestre = pdf_e($semestreRaw);
    $semNum = (int)preg_replace('/[^0-9]/', '', $semestreRaw) ?: 1;
    preg_match('/^(\d{4})/', $anneeUnivRaw, $anneeMatch);
    $anneeDebut = isset($anneeMatch[1]) ? (int)$anneeMatch[1] : 0;
    $headerHtml = generate_official_header($r, $logoUrl);
    $footerHtml = generate_official_footer($logoUrl, 'Le Responsable du Service Scolarité', 'SERVICE SCOLARITÉ', $scolariteSealUrl);

    // Modules de la filière et de l'année du relevé.
    $stmtM = $pdo->prepare('
        SELECT m.nom_module, im.note, im.session
        FROM inscrit_module im
        JOIN module m ON m.id_module = im.id_module
        JOIN module_filiere mf ON mf.id_module = m.id_module
        JOIN inscription_etudiant ie
            ON ie.id_etudiant = im.id_etudiant
            AND ie.id_filiere = mf.id_filiere
        JOIN annee_universitaire au ON au.id_annee = ie.id_annee
        WHERE im.id_etudiant = :etu
            AND mf.semestre = :sem
            AND au.annee_debut = :annee_debut
            AND im.note IS NOT NULL
    ');
    $stmtM->execute([
        ':etu' => $r['id_etudiant'],
        ':sem' => $semNum,
        ':annee_debut' => $anneeDebut,
    ]);
    $modules = $stmtM->fetchAll();

    $rowsHtml = '';
    foreach ($modules as $m) {
        $n = (float)$m['note'];
        $valide = $n >= 10.0 ? 'Validé' : 'Non Validé';
        $nomModule = pdf_e((string)$m['nom_module']);
        $session = pdf_e((string)$m['session']);
        $rowsHtml .= "<tr><td>{$nomModule}</td><td style='text-align: center;'>" . number_format($n, 2) . "/20</td><td style='text-align: center;'><strong>{$valide}</strong></td><td style='text-align: center;'>{$semestre} {$anneeUniv}</td><td style='text-align: center;'>—</td></tr>";
    }
    if ($rowsHtml === '') {
        $rowsHtml = '<tr><td colspan="5" style="text-align: center;">Aucune note enregistrée pour ce semestre.</td></tr>';
    }

    $stmtResult = $pdo->prepare('
        SELECT
            AVG(im.note) AS moyenne,
            CASE
                WHEN AVG(im.note) >= 16.0 THEN \'Très Bien\'
                WHEN AVG(im.note) >= 14.0 THEN \'Bien\'
                WHEN AVG(im.note) >= 12.0 THEN \'Assez Bien\'
                WHEN AVG(im.note) >= 10.0 THEN \'Passable\'
                ELSE \'Insuffisant\'
            END AS mention,
            CASE
                WHEN AVG(im.note) >= 10.0 THEN \'Semestre Validé\'
                ELSE \'Non Validé\'
            END AS decision_jury,
            COUNT(im.id_module) AS nombre_modules
        FROM inscrit_module im
        JOIN module_filiere mf ON mf.id_module = im.id_module
        JOIN inscription_etudiant ie
            ON ie.id_etudiant = im.id_etudiant
            AND ie.id_filiere = mf.id_filiere
        JOIN annee_universitaire au ON au.id_annee = ie.id_annee
        WHERE im.id_etudiant = :etu
            AND mf.semestre = :sem
            AND au.annee_debut = :annee_debut
            AND im.note IS NOT NULL
    ');
    $stmtResult->execute([
        ':etu' => $r['id_etudiant'],
        ':sem' => $semNum,
        ':annee_debut' => $anneeDebut,
    ]);
    $resultat = $stmtResult->fetch();
    $moyenne = $resultat && $resultat['moyenne'] !== null
        ? number_format((float)$resultat['moyenne'], 2)
        : 'Non calculée';
    $decisionJury = pdf_e((string)($resultat['decision_jury'] ?? 'Non Validé'));

    return <<<HTML
    {$headerHtml}

    <div class="doc-title">RELEVÉ DE NOTES ET RÉSULTATS</div>
    <p style="text-align:center; margin-top:-14px;">
        Année universitaire {$anneeUniv}<br/>
        Session {$semNum}
    </p>

    <table class="info-table">
        <tr><td class="label">Étudiant(e) :</td><td class="value"><strong>{$nomComplet}</strong></td></tr>
        <tr><td class="label">N° d'inscription / CNE :</td><td class="value">{$apogee} / {$apogee}</td></tr>
        <tr><td class="label">Né(e) le :</td><td class="value">{$dateN} à {$lieuN}</td></tr>
        <tr><td class="label">Inscrit(e) en :</td><td class="value"><strong>{$semestre}</strong> — {$filiere}, cycle d'ingénieur, niveau {$niveau}</td></tr>
        <tr><td class="label">Année universitaire :</td><td class="value">{$anneeUniv}</td></tr>
    </table>

    <table class="data-table">
        <thead>
            <tr>
                <th>Module</th>
                <th style="text-align: center; width: 16%;">Note / Barème</th>
                <th style="text-align: center; width: 16%;">Résultat</th>
                <th style="text-align: center; width: 16%;">Session</th>
                <th style="text-align: center; width: 12%;">Crédits</th>
            </tr>
        </thead>
        <tbody>
            {$rowsHtml}
            <tr style="background: #f8fafc; font-weight: bold;">
                <td>Résultat d'admission session {$semNum}</td>
                <td style="text-align: center;">{$moyenne}/20</td>
                <td style="text-align: center;">{$decisionJury}</td>
                <td colspan="2" style="text-align: center;">Crédits : 30</td>
            </tr>
        </tbody>
    </table>

    {$footerHtml}
HTML;
}

function generate_convention_stage_html(array $r, string $logoUrl, string $stageSealUrl): string
{
    $nomComplet = pdf_e(strtoupper(($r['etu_nom'] ?? '') . ' ' . ($r['etu_prenom'] ?? '')));
    $debut = !empty($r['date_debut_stage']) ? date('d/m/Y', strtotime((string)$r['date_debut_stage'])) : 'JJ/MM/AAAA';
    $fin = !empty($r['date_fin_stage']) ? date('d/m/Y', strtotime((string)$r['date_fin_stage'])) : 'JJ/MM/AAAA';
    $prof = pdf_e(trim(($r['prof_prenom'] ?? '') . ' ' . ($r['prof_nom'] ?? '')) ?: 'Professeur Référent ENSA');
    $cin = pdf_e((string)($r['etu_cin'] ?? ''));
    $numeroApogee = pdf_e((string)($r['etu_apogee'] ?? ''));
    $indemniteStr = !empty($r['indemnite'])
        ? pdf_e((string)$r['indemnite']) . ' MAD'
        : 'Aucune indemnité prévue';
    $typeStage = pdf_e((string)($r['type_stage'] ?? ''));
    $sujetStage = pdf_e((string)($r['sujet_stage'] ?? ''));
    $lieuStage = pdf_e((string)($r['lieu_stage'] ?? ''));
    $filiere = pdf_e((string)($r['filiere_nom'] ?? ''));
    $niveau = pdf_e((string)($r['niveau_etudiant'] ?? ''));
    $nomEntreprise = pdf_e((string)($r['nom_entreprise'] ?? ''));
    $secteurEntreprise = pdf_e((string)($r['secteur_entreprise'] ?? 'Non précisé'));
    $adresseEntreprise = pdf_e((string)($r['adresse_entreprise'] ?? ''));
    $villeEntreprise = pdf_e((string)($r['ville_pays_entreprise'] ?? ''));
    $responsableEntreprise = pdf_e((string)($r['nom_responsable_entreprise'] ?? ''));
    $emailResponsable = pdf_e((string)($r['email_responsable_entreprise'] ?? ''));
    $telephoneResponsable = pdf_e((string)($r['telephone_responsable_entreprise'] ?? ''));
    $nomTuteur = pdf_e((string)($r['nom_tuteur'] ?? ''));
    $fonctionTuteur = pdf_e((string)($r['fonction_tuteur'] ?? ''));
    $assuranceVerifiee = !empty($r['assurance_verifiee']);
    $statutAssurance = $assuranceVerifiee
        ? 'Validée par le service compétent.'
        : 'Non validée. La couverture doit être vérifiée avant le début du stage.';
    $dateGen = date('d/m/Y');
    $headerHtml = generate_official_header($r, $logoUrl);
    $sealHtml = $stageSealUrl !== ''
        ? '<img class="stage-seal-image" src="' . $stageSealUrl . '" alt="Signature et cachet de l\'établissement" />'
        : generate_official_seal_html($logoUrl, 'SERVICE DES STAGES');

    return <<<HTML
    <div class="stage-watermark">CONFIDENTIEL</div>
    {$headerHtml}

    <div class="doc-title">CONVENTION DE STAGE</div>
    <p class="document-note" style="text-align:center; margin-top:-16px; font-size:10pt;">
        (2 exemplaires imprimés en recto-verso)
    </p>

    <p style="font-size: 9.5pt; text-align: justify;">
        <strong>ENTRE</strong><br/>
        L'École Nationale des Sciences Appliquées, Université Abdelmalek Essaâdi - Tétouan,
        B.P. 2222, Mhannech II, Tétouan, Maroc. Tél. : +212 5 39 68 80 27 ;
        Fax : +212 39 99 46 24. Web : https://ensa-tetouan.ac.ma.
        Représentée par le Professeur Kamal REKLAOUI en qualité de Directeur.
        Ci-après dénommée « l'Établissement ».
    </p>
    <p style="font-size: 9.5pt; text-align: justify;">
        <strong>ET</strong><br/>
        La Société : <strong>{$nomEntreprise}</strong><br/>
        Adresse : {$adresseEntreprise}, {$villeEntreprise}<br/>
        Tél. : {$telephoneResponsable}<br/>
        Email : {$emailResponsable}<br/>
        Représentée par Monsieur/Mme <strong>{$responsableEntreprise}</strong>
        en qualité de représentant de l'entreprise. Ci-après dénommée « L'ENTREPRISE ».
    </p>

    <div class="stage-articles">
        <div class="stage-article">
            <span class="stage-article-title">Article 1 — Engagement :</span>
            l'ENTREPRISE accepte de recevoir à titre de stagiaire <strong>{$nomComplet}</strong>,
            étudiant(e) de la filière du Cycle Ingénieur {$filiere} — année {$niveau}
            de l'ENSA de Tétouan, Université Abdelmalek Essaâdi (Tétouan), pour une période
            allant du <strong>{$debut}</strong> au <strong>{$fin}</strong>. En aucun cas,
            cette convention ne pourra autoriser les étudiants à s'absenter durant la période
            des contrôles ou des enseignements.
        </div>
        <div class="stage-article">
            <span class="stage-article-title">Article 2 — Objet :</span>
            le stage aura pour objet essentiel d'assurer l'application pratique de l'enseignement
            donné par l'Établissement, et ce, en organisant des visites sur les installations
            et en réalisant des études proposées par L'ENTREPRISE.
        </div>
        <div class="stage-article">
            <span class="stage-article-title">Article 3 — Encadrement et suivi :</span>
            pour accompagner le Stagiaire durant son stage, et ainsi instaurer une véritable
            collaboration L'ENTREPRISE/Stagiaire/Établissement, L'ENTREPRISE désigne
            <strong>{$nomTuteur}</strong> ({$fonctionTuteur}) en tant qu'encadrant(e) et
            parrain(e), pour superviser et assurer la qualité du travail fourni par le Stagiaire.
            L'Établissement désigne <strong>{$prof}</strong> en tant que tuteur qui procurera
            une assistance pédagogique.
        </div>
        <div class="stage-article">
            <span class="stage-article-title">Article 4 — Programme :</span>
            le thème du stage est : <strong>{$sujetStage}</strong>. Ce programme a été défini
            conjointement par l'Établissement, L'ENTREPRISE et le Stagiaire. Le contenu de ce
            programme doit permettre au Stagiaire une réflexion en relation avec les enseignements
            ou le projet de fin d'études qui s'inscrit dans le programme de formation de l'Établissement.
        </div>
        <div class="stage-article">
            <span class="stage-article-title">Article 5 — Indemnité de stage :</span>
            au cours du stage, l'étudiant ne pourra prétendre à aucun salaire de la part de
            L'ENTREPRISE. Cependant, si L'ENTREPRISE et l'étudiant le conviennent, ce dernier
            pourra recevoir une indemnité forfaitaire de la part de L'ENTREPRISE des frais
            occasionnés par la mission confiée à l'étudiant. Indemnité prévue :
            <strong>{$indemniteStr}</strong>.
        </div>
    </div>

    <div class="stage-page-break"></div>
    {$headerHtml}
    <div class="doc-title">CONVENTION DE STAGE — SUITE</div>

    <div class="stage-articles">
        <div class="stage-article">
            <span class="stage-article-title">Article 6 — Règlement :</span>
            pendant la durée du stage, le Stagiaire reste placé sous la responsabilité de
            l'Établissement. Cependant, l'étudiant est tenu d'informer l'école dans un délai
            de 24h sur toute modification portant sur la convention déjà signée, sinon il en
            assumera toute sa responsabilité sur son non-respect de la convention signée par
            l'école. Toutefois, le Stagiaire est soumis à la discipline et au règlement intérieur
            de L'ENTREPRISE. En cas de manquement, L'ENTREPRISE se réserve le droit de mettre fin
            au stage après en avoir convenu avec le Directeur de l'Établissement.
        </div>
        <div class="stage-article">
            <span class="stage-article-title">Article 7 — Confidentialité :</span>
            le Stagiaire et l'ensemble des acteurs liés à son travail (l'administration de
            l'Établissement, le parrain pédagogique ...) sont tenus au secret professionnel.
            Ils s'engagent à ne pas diffuser les informations recueillies à des fins de publications,
            conférences, communications, sans accord préalable de L'ENTREPRISE. Cette obligation
            demeure valable après l'expiration du stage.
        </div>
        <div class="stage-article">
            <span class="stage-article-title">Article 8 — Assurance accident de travail :</span>
            le stagiaire devra obligatoirement souscrire une assurance couvrant la Responsabilité
            Civile et Accident de Travail, durant les stages et trajets effectués. En cas d'accident
            de travail survenant durant la période du stage, L'ENTREPRISE s'engage à faire parvenir
            immédiatement à l'Établissement toutes les informations indispensables à la déclaration
            dudit accident. Statut actuel : <strong>{$statutAssurance}</strong>
        </div>
        <div class="stage-article">
            <span class="stage-article-title">Article 9 — Évaluation de l'ENTREPRISE :</span>
            le stage accompli, le parrain établira un rapport d'appréciations générales sur le travail
            effectué et le comportement du Stagiaire durant son séjour chez L'ENTREPRISE.
            L'ENTREPRISE remettra au Stagiaire une attestation indiquant la nature et la durée
            des travaux effectués.
        </div>
        <div class="stage-article">
            <span class="stage-article-title">Article 10 — Rapport de stage :</span>
            à l'issue de chaque stage, le Stagiaire rédigera un rapport de stage faisant état de ses
            travaux et de son vécu au sein de L'ENTREPRISE. Ce rapport sera communiqué à L'ENTREPRISE
            et restera strictement confidentiel.
        </div>
    </div>

    <p style="font-size: 9.5pt; text-align: center;">
        Fait à Tétouan en deux exemplaires, le <strong>{$dateGen}</strong>
    </p>
    <table class="signature-grid stage-signature-grid">
        <tr>
            <td><strong>Nom et signature du Stagiaire</strong><br/><br/>{$nomComplet}<br/><br/>Signature : __________</td>
            <td><strong>Le Coordinateur de la filière</strong><br/><br/><br/>{$prof}<br/><br/>Signature : __________</td>
            <td>
                <div class="signature-block">
                    <strong>Signature et cachet de l'Établissement</strong><br/>
                    {$sealHtml}
                </div>
            </td>
            <td><strong>Signature et cachet de L'ENTREPRISE</strong><br/><br/><br/>{$responsableEntreprise}<br/><br/>[Emplacement du cachet]</td>
        </tr>
    </table>
HTML;
}

function document_type_label(string $type): string
{
    $labels = [
        'attestation_scolarite' => 'Attestation de scolarité',
        'attestation_reussite' => 'Attestation de réussite',
        'releve_notes' => 'Relevé de notes',
        'convention_stage' => 'Convention de stage',
        'reclamation' => 'Réclamation',
    ];
    return $labels[$type] ?? ucfirst($type);
}
