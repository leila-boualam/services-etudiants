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

    $docType = map_document_type($request['type_document']);
    $htmlContent = generate_document_pdf($request, $docType, $pdo);
    $filename = ucfirst($docType) . '_' . $request['numero_reference'] . '.pdf';

    if (class_exists('Dompdf\Dompdf')) {
        try {
            while (ob_get_level() > 0) {
                ob_end_clean();
            }
            $options = new \Dompdf\Options();
            $options->set('defaultFont', 'Helvetica');
            $options->set('isHtml5ParserEnabled', true);
            $options->set('isRemoteEnabled', true);

            $dompdf = new \Dompdf\Dompdf($options);
            $dompdf->loadHtml($htmlContent, 'UTF-8');
            $dompdf->setPaper('A4', 'portrait');
            $dompdf->render();

            header('Content-Type: application/pdf');
            header('Content-Disposition: attachment; filename="' . $filename . '"');
            echo $dompdf->output();
            exit;
        } catch (\Throwable $e) {
            error_log('Erreur Dompdf: ' . $e->getMessage());
        }
    }

    header('Content-Type: text/html; charset=UTF-8');
    echo $htmlContent;
    exit;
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
    $html = generate_document_pdf($request, $docType, $pdo);

    if (class_exists('Dompdf\Dompdf')) {
        try {
            $options = new \Dompdf\Options();
            $options->set('defaultFont', 'Helvetica');
            $dompdf = new \Dompdf\Dompdf($options);
            $dompdf->loadHtml($html, 'UTF-8');
            $dompdf->setPaper('A4', 'portrait');
            $dompdf->render();

            return [
                'content' => $dompdf->output(),
                'filename' => ucfirst($docType) . '_' . $request['numero_reference'] . '.pdf',
            ];
        } catch (\Throwable $e) {
            error_log('Erreur attachment PDF: ' . $e->getMessage());
        }
    }
    return null;
}

function pdf_e(?string $value): string
{
    return htmlspecialchars((string)($value ?? ''), ENT_QUOTES, 'UTF-8');
}

function generate_document_pdf(array $request, ?string $documentType, PDO $pdo): string
{
    $logoPath = __DIR__ . '/../../frontend/src/assets/logo.png';
    $logoUrl = '';
    if (file_exists($logoPath)) {
        $logoBase64 = base64_encode(file_get_contents($logoPath));
        $logoUrl = 'data:image/png;base64,' . $logoBase64;
    }

    $bodyHtml = '';
    switch ($documentType) {
        case 'attestation_scolarite':
            $bodyHtml = generate_attestation_scolarite_html($request, $logoUrl);
            break;
        case 'attestation_reussite':
            $bodyHtml = generate_attestation_reussite_html($request, $logoUrl);
            break;
        case 'releve_notes':
            $bodyHtml = generate_releve_notes_html($request, $pdo, $logoUrl);
            break;
        case 'convention_stage':
            $bodyHtml = generate_convention_stage_html($request, $logoUrl);
            break;
        default:
            $bodyHtml = '<p>Document non reconnu</p>';
    }

    $titleRef = pdf_e((string)($request['numero_reference'] ?? ''));

    return <<<HTML
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>Document {$titleRef}</title>
    <style>
        @page { margin: 15mm; size: A4 portrait; }
        body { font-family: "Helvetica Neue", Helvetica, Arial, sans-serif; font-size: 11pt; color: #111; line-height: 1.5; margin: 0; padding: 0; }
        .header { text-align: center; margin-bottom: 25px; }
        .official-header { margin-bottom: 22px; padding-bottom: 12px; border-bottom: 2px solid #1e3a8a; }
        .official-header table { width: 100%; border-collapse: collapse; }
        .official-header-logo { width: 18%; text-align: center; vertical-align: middle; }
        .official-header-logo img { max-width: 68px; max-height: 64px; }
        .official-header-text { width: 82%; text-align: center; vertical-align: middle; }
        .header-title { font-weight: bold; font-size: 12pt; text-transform: uppercase; color: #1e3a8a; letter-spacing: 0.4px; }
        .header-sub { font-size: 10pt; color: #334155; font-weight: bold; margin-top: 2px; }
        .reference-row { margin-top: 8px; text-align: right; }
        .reference-badge { display: inline-block; padding: 3px 10px; border: 1px solid #1e3a8a; border-radius: 12px; background-color: #eff6ff; color: #1e3a8a; font-size: 9pt; font-weight: bold; }
        .doc-title { text-align: center; margin: 22px 0; font-size: 15.5pt; font-weight: bold; text-decoration: underline; letter-spacing: 0.8px; color: #0f172a; }
        .info-table { width: 100%; border-collapse: separate; border-spacing: 0 7px; margin: 14px 0; font-size: 11pt; }
        .info-table td.label { width: 35%; font-weight: bold; color: #334155; }
        .info-table td.value { width: 65%; color: #0f172a; }
        table.data-table { width: 100%; border-collapse: collapse; margin: 18px 0; font-size: 10pt; }
        table.data-table th, table.data-table td { border: 1px solid #cbd5e1; padding: 7px 10px; }
        table.data-table th { background-color: #f1f5f9; text-align: left; font-weight: bold; color: #0f172a; }
        .footer { margin-top: 38px; padding-top: 14px; border-top: 1px solid #cbd5e1; font-size: 8pt; color: #64748b; }
        .footer table { width: 100%; border-collapse: collapse; }
        .signature-block { text-align: center; color: #1e293b; font-size: 9pt; }
        .official-seal { width: 88px; height: 88px; margin: 6px auto; border: 2px solid #1e3a8a; border-radius: 50%; display: table; text-align: center; color: #1e3a8a; background-color: #f8fafc; }
        .official-seal-inner { display: table-cell; vertical-align: middle; padding: 4px; }
        .official-seal-top { display: block; font-size: 5.5pt; font-weight: bold; letter-spacing: 0.5px; text-transform: uppercase; }
        .official-seal img { display: block; max-width: 26px; max-height: 26px; margin: 2px auto; }
        .official-seal-bottom { display: block; font-size: 5pt; font-weight: bold; line-height: 1.2; text-transform: uppercase; }
        .signature-grid { width: 100%; margin-top: 22px; border-collapse: collapse; font-size: 8.5pt; page-break-inside: avoid; }
        .signature-grid td { width: 33.33%; padding: 10px; border: 1px solid #cbd5e1; text-align: center; vertical-align: top; }
        .stage-articles { margin-top: 14px; font-size: 9.5pt; }
        .stage-article { margin: 0 0 10px; text-align: justify; page-break-inside: avoid; }
        .stage-article-title { color: #1e3a8a; font-weight: bold; }
    </style>
</head>
<body>
{$bodyHtml}
</body>
</html>
HTML;
}

function generate_official_header(array $r, string $logoUrl): string
{
    $reference = pdf_e((string)($r['numero_reference'] ?? ''));
    $logoHtml = $logoUrl !== ''
        ? '<img src="' . $logoUrl . '" alt="Logo ENSA Tétouan" />'
        : '<strong>ENSA<br/>TÉTOUAN</strong>';

    return <<<HTML
    <div class="official-header">
        <table>
            <tr>
                <td class="official-header-logo">{$logoHtml}</td>
                <td class="official-header-text">
                    <div class="header-title">Université Abdelmalek Essaâdi</div>
                    <div class="header-sub">École Nationale des Sciences Appliquées — ENSA Tétouan</div>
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
    string $sealServiceLabel = 'SERVICE SCOLARITÉ'
): string {
    $dateGen = date('d/m/Y');
    $sealHtml = generate_official_seal_html($logoUrl, $sealServiceLabel);
    $signatoryEscaped = pdf_e($signatoryTitle);

    return <<<HTML
    <div class="footer">
        <table>
            <tr>
                <td style="width: 58%; vertical-align: top;">
                    <strong>ENSA Tétouan</strong> — Avenue de Sebta, Mhannech II — 93002 Tétouan<br/>
                    Email : contact@ensatetouan.ac.ma | Web : https://ensa-tetouan.ac.ma<br/>
                    Document officiel généré par la plateforme des services étudiants.
                </td>
                <td style="width: 42%; vertical-align: top;">
                    <div class="signature-block">
                        Fait à Tétouan, le {$dateGen}
                        {$sealHtml}
                        <strong>{$signatoryEscaped}</strong>
                    </div>
                </td>
            </tr>
        </table>
    </div>
HTML;
}

function generate_attestation_scolarite_html(array $r, string $logoUrl): string
{
    $nomComplet = pdf_e(strtoupper(($r['etu_nom'] ?? '') . ' ' . ($r['etu_prenom'] ?? '')));
    $dateN = !empty($r['etu_date_naissance']) ? date('d/m/Y', strtotime((string)$r['etu_date_naissance'])) : 'Non spécifiée';
    $lieuN = pdf_e((string)($r['etu_lieu_naissance'] ?? ''));
    $apogee = pdf_e((string)($r['etu_apogee'] ?? ''));
    $cin = pdf_e((string)($r['etu_cin'] ?? ''));
    $anneeUniv = pdf_e((string)($r['asc_annee'] ?? date('Y') . '-' . (date('Y') + 1)));
    $organisme = pdf_e((string)($r['asc_organisme'] ?? 'Toutes administrations'));
    $filiere = pdf_e((string)($r['filiere_nom'] ?? 'Classes Préparatoires / Ingénierie'));
    $headerHtml = generate_official_header($r, $logoUrl);
    $footerHtml = generate_official_footer($logoUrl, 'Le Responsable du Service Scolarité', 'SERVICE SCOLARITÉ');

    return <<<HTML
    {$headerHtml}

    <div class="doc-title">ATTESTATION DE SCOLARITÉ</div>

    <p>Le Responsable du Service Scolarité de l'École Nationale des Sciences Appliquées de Tétouan atteste par la présente que :</p>

    <table class="info-table">
        <tr><td class="label">Nom et Prénom :</td><td class="value"><strong>{$nomComplet}</strong></td></tr>
        <tr><td class="label">Numéro Apogée :</td><td class="value">{$apogee}</td></tr>
        <tr><td class="label">C.I.N. :</td><td class="value">{$cin}</td></tr>
        <tr><td class="label">Date et lieu de naissance :</td><td class="value">{$dateN} à {$lieuN}</td></tr>
        <tr><td class="label">Filière / Niveau :</td><td class="value">{$filiere}</td></tr>
        <tr><td class="label">Année Universitaire :</td><td class="value"><strong>{$anneeUniv}</strong></td></tr>
        <tr><td class="label">Organisme destinataire :</td><td class="value">{$organisme}</td></tr>
    </table>

    <p style="margin-top: 25px;">
        L'intéressé(e) est régulièrement inscrit(e) au titre de l'année universitaire ci-dessus mentionnée.
        La présente attestation lui est délivrée pour servir et valoir ce que de droit.
    </p>

    {$footerHtml}
HTML;
}

function generate_attestation_reussite_html(array $r, string $logoUrl): string
{
    $nomComplet = pdf_e(strtoupper(($r['etu_nom'] ?? '') . ' ' . ($r['etu_prenom'] ?? '')));
    $dateN = !empty($r['etu_date_naissance']) ? date('d/m/Y', strtotime((string)$r['etu_date_naissance'])) : 'Non spécifiée';
    $apogee = pdf_e((string)($r['etu_apogee'] ?? ''));
    $cin = pdf_e((string)($r['etu_cin'] ?? ''));
    $anneeUniv = pdf_e((string)($r['ar_annee'] ?? (date('Y') - 1) . '-' . date('Y')));
    $filiere = pdf_e((string)($r['filiere_nom'] ?? 'Génie Informatique'));
    $headerHtml = generate_official_header($r, $logoUrl);
    $footerHtml = generate_official_footer($logoUrl, 'Le Responsable du Service Scolarité', 'SERVICE SCOLARITÉ');

    return <<<HTML
    {$headerHtml}

    <div class="doc-title">ATTESTATION DE RÉUSSITE</div>

    <p>Le Responsable du Service Scolarité de l'École Nationale des Sciences Appliquées de Tétouan atteste que :</p>

    <table class="info-table">
        <tr><td class="label">L'étudiant(e) :</td><td class="value"><strong>{$nomComplet}</strong></td></tr>
        <tr><td class="label">Né(e) le :</td><td class="value">{$dateN}</td></tr>
        <tr><td class="label">N° Apogée / CIN :</td><td class="value">{$apogee} / {$cin}</td></tr>
        <tr><td class="label">Filière :</td><td class="value">{$filiere}</td></tr>
        <tr><td class="label">Année Universitaire :</td><td class="value"><strong>{$anneeUniv}</strong></td></tr>
    </table>

    <p style="margin-top: 25px;">
        A satisfait aux conditions d'évaluation et de contrôle continu des connaissances et a validé avec succès l'ensemble des modules prévus par la maquette pédagogique nationale.
    </p>

    {$footerHtml}
HTML;
}

function generate_releve_notes_html(array $r, PDO $pdo, string $logoUrl): string
{
    $nomComplet = pdf_e(strtoupper(($r['etu_nom'] ?? '') . ' ' . ($r['etu_prenom'] ?? '')));
    $apogee = pdf_e((string)($r['etu_apogee'] ?? ''));
    $cin = pdf_e((string)($r['etu_cin'] ?? ''));
    $filiere = pdf_e((string)($r['filiere_nom'] ?? ''));
    $anneeUnivRaw = (string)($r['rn_annee'] ?? date('Y') . '-' . (date('Y') + 1));
    $anneeUniv = pdf_e($anneeUnivRaw);
    $semestreRaw = (string)($r['rn_semestre'] ?? 'S1');
    $semestre = pdf_e($semestreRaw);
    $semNum = (int)preg_replace('/[^0-9]/', '', $semestreRaw) ?: 1;
    preg_match('/^(\d{4})/', $anneeUnivRaw, $anneeMatch);
    $anneeDebut = isset($anneeMatch[1]) ? (int)$anneeMatch[1] : 0;
    $headerHtml = generate_official_header($r, $logoUrl);
    $footerHtml = generate_official_footer($logoUrl, 'Le Responsable du Service Scolarité', 'SERVICE SCOLARITÉ');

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
        $rowsHtml .= "<tr><td>{$nomModule}</td><td style='text-align: center;'>" . number_format($n, 2) . "/20</td><td style='text-align: center;'>{$session}</td><td style='text-align: center;'><strong>{$valide}</strong></td></tr>";
    }
    if ($rowsHtml === '') {
        $rowsHtml = '<tr><td colspan="4" style="text-align: center;">Aucune note enregistrée pour ce semestre.</td></tr>';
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
    $mention = $resultat && (int)$resultat['nombre_modules'] > 0
        ? pdf_e((string)$resultat['mention'])
        : 'Non calculée';
    $decisionJury = pdf_e((string)($resultat['decision_jury'] ?? 'Non Validé'));

    return <<<HTML
    {$headerHtml}

    <div class="doc-title">RELEVÉ DE NOTES ET RÉSULTATS</div>

    <table class="info-table">
        <tr><td class="label">Étudiant :</td><td class="value"><strong>{$nomComplet}</strong> (Apogée: {$apogee} | CIN: {$cin})</td></tr>
        <tr><td class="label">Semestre / Année :</td><td class="value"><strong>{$semestre}</strong> / {$anneeUniv}</td></tr>
        <tr><td class="label">Filière :</td><td class="value">{$filiere}</td></tr>
    </table>

    <table class="data-table">
        <thead>
            <tr>
                <th>Module</th>
                <th style="text-align: center; width: 20%;">Note</th>
                <th style="text-align: center; width: 20%;">Session</th>
                <th style="text-align: center; width: 20%;">Résultat</th>
            </tr>
        </thead>
        <tbody>
            {$rowsHtml}
            <tr style="background: #f8fafc; font-weight: bold;">
                <td>Moyenne / 20</td>
                <td colspan="3" style="text-align: center;">{$moyenne}</td>
            </tr>
            <tr style="background: #f8fafc; font-weight: bold;">
                <td>Mention</td>
                <td colspan="3" style="text-align: center;">{$mention}</td>
            </tr>
            <tr style="background: #f8fafc; font-weight: bold;">
                <td>Décision du jury</td>
                <td colspan="3" style="text-align: center;">{$decisionJury}</td>
            </tr>
        </tbody>
    </table>

    {$footerHtml}
HTML;
}

function generate_convention_stage_html(array $r, string $logoUrl): string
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
    $nomEntreprise = pdf_e((string)($r['nom_entreprise'] ?? ''));
    $secteurEntreprise = pdf_e((string)($r['secteur_entreprise'] ?? 'Non précisé'));
    $adresseEntreprise = pdf_e((string)($r['adresse_entreprise'] ?? ''));
    $villeEntreprise = pdf_e((string)($r['ville_pays_entreprise'] ?? ''));
    $responsableEntreprise = pdf_e((string)($r['nom_responsable_entreprise'] ?? ''));
    $nomTuteur = pdf_e((string)($r['nom_tuteur'] ?? ''));
    $fonctionTuteur = pdf_e((string)($r['fonction_tuteur'] ?? ''));
    $assuranceVerifiee = !empty($r['assurance_verifiee']);
    $statutAssurance = $assuranceVerifiee
        ? 'Validée par le service compétent.'
        : 'Non validée. La couverture doit être vérifiée avant le début du stage.';
    $dateGen = date('d/m/Y');
    $headerHtml = generate_official_header($r, $logoUrl);
    $sealHtml = generate_official_seal_html($logoUrl, 'SERVICE DES STAGES');

    return <<<HTML
    {$headerHtml}

    <div class="doc-title">CONVENTION DE STAGE ({$typeStage})</div>

    <p style="font-size: 9.5pt; text-align: justify;">
        Entre l'École Nationale des Sciences Appliquées de Tétouan et l'organisme d'accueil
        <strong>{$nomEntreprise}</strong> ({$secteurEntreprise}), situé à {$adresseEntreprise}
        ({$villeEntreprise}), représenté par {$responsableEntreprise}, il a été convenu ce qui suit
        concernant le stage de l'étudiant(e) :
    </p>

    <table class="info-table" style="font-size: 9.5pt;">
        <tr><td class="label">Stagiaire :</td><td class="value"><strong>{$nomComplet}</strong> (CIN: {$cin}, Apogée: {$numeroApogee})</td></tr>
    </table>

    <div class="stage-articles">
        <div class="stage-article">
            <span class="stage-article-title">Article 1 — Objet :</span>
            le stage de type {$typeStage} porte sur <strong>{$sujetStage}</strong> et se déroule
            au sein de {$nomEntreprise}, à {$lieuStage}. Il vise à compléter la formation de
            l'étudiant(e) par une expérience pratique en milieu professionnel.
        </div>
        <div class="stage-article">
            <span class="stage-article-title">Article 2 — Durée :</span>
            le stage est prévu du <strong>{$debut}</strong> au <strong>{$fin}</strong>.
            Toute modification de cette période doit être convenue par les parties.
        </div>
        <div class="stage-article">
            <span class="stage-article-title">Article 3 — Encadrement :</span>
            le stagiaire est suivi dans l'organisme d'accueil par
            <strong>{$nomTuteur}</strong> ({$fonctionTuteur}) et par l'encadrant pédagogique
            de l'ENSA Tétouan, <strong>{$prof}</strong>. Les encadrants assurent le suivi du
            déroulement du stage.
        </div>
        <div class="stage-article">
            <span class="stage-article-title">Article 4 — Indemnité :</span>
            l'indemnité de stage prévue est de <strong>{$indemniteStr}</strong>.
        </div>
        <div class="stage-article">
            <span class="stage-article-title">Article 5 — Assurance vérifiée :</span>
            <strong>{$statutAssurance}</strong>
        </div>
        <div class="stage-article">
            <span class="stage-article-title">Article 6 — Évaluation :</span>
            le stage fait l'objet d'une évaluation pédagogique par l'ENSA Tétouan, tenant
            compte du déroulement du stage et de l'appréciation de l'organisme d'accueil.
        </div>
    </div>

    <table class="signature-grid">
        <tr>
            <td><strong>L'Étudiant(e)</strong><br/><br/><br/>{$nomComplet}</td>
            <td><strong>L'Entreprise d'Accueil</strong><br/><br/><br/>{$responsableEntreprise}</td>
            <td>
                <div class="signature-block">
                    <strong>Pour l'ENSA Tétouan</strong><br/>
                    <span style="font-size: 7.5pt; color: #64748b;">Fait à Tétouan, le {$dateGen}</span>
                    {$sealHtml}
                    <strong>Le Directeur de l'ENSA Tétouan<br/>(Service des Stages)</strong>
                </div>
            </td>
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
