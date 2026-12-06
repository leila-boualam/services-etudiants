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

    return <<<HTML
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>Document {$request['numero_reference']}</title>
    <style>
        @page { margin: 15mm; size: A4 portrait; }
        body { font-family: "Helvetica Neue", Helvetica, Arial, sans-serif; font-size: 11pt; color: #111; line-height: 1.5; margin: 0; padding: 0; }
        .header { text-align: center; margin-bottom: 25px; }
        .official-header { margin-bottom: 25px; padding-bottom: 12px; border-bottom: 2px solid #1e3a8a; }
        .official-header table { width: 100%; }
        .official-header-logo { width: 20%; text-align: center; }
        .official-header-logo img { max-width: 70px; max-height: 65px; }
        .official-header-text { width: 80%; text-align: center; }
        .header-title { font-weight: bold; font-size: 12pt; text-transform: uppercase; color: #1e3a8a; }
        .header-sub { font-size: 10pt; color: #4b5563; }
        .reference-row { margin-top: 10px; text-align: right; }
        .reference-badge { display: inline-block; padding: 4px 10px; border: 1px solid #1e3a8a; border-radius: 12px; color: #1e3a8a; font-size: 9pt; font-weight: bold; }
        .doc-title { text-align: center; margin: 25px 0; font-size: 16pt; font-weight: bold; text-decoration: underline; letter-spacing: 1px; color: #0f172a; }
        .info-table { width: 100%; border-collapse: separate; border-spacing: 0 8px; margin: 15px 0; font-size: 11pt; }
        .info-table td.label { width: 35%; font-weight: bold; color: #334155; }
        .info-table td.value { width: 65%; color: #0f172a; }
        table.data-table { width: 100%; border-collapse: collapse; margin: 20px 0; font-size: 10pt; }
        table.data-table th, table.data-table td { border: 1px solid #cbd5e1; padding: 8px 10px; }
        table.data-table th { background-color: #f1f5f9; text-align: left; font-weight: bold; }
        .footer { margin-top: 50px; padding-top: 15px; border-top: 1px solid #cbd5e1; font-size: 8pt; color: #64748b; }
        .footer table { width: 100%; }
        .signature-block { text-align: center; color: #334155; }
        .temporary-seal { width: 78px; height: 78px; margin: 4px auto; border: 2px solid #64748b; border-radius: 50%; display: table; text-align: center; color: #475569; font-size: 7pt; font-weight: bold; }
        .temporary-seal-inner { display: table-cell; vertical-align: middle; }
        .temporary-seal img { display: block; max-width: 30px; max-height: 30px; margin: 0 auto 2px; }
        .temporary-seal-label { font-size: 6pt; }
        .signature-grid { width: 100%; margin-top: 30px; border-collapse: collapse; font-size: 8.5pt; }
        .signature-grid td { width: 33.33%; padding: 10px; border: 1px solid #cbd5e1; text-align: center; vertical-align: top; }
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
    $reference = htmlspecialchars((string)($r['numero_reference'] ?? ''), ENT_QUOTES, 'UTF-8');

    return <<<HTML
    <div class="official-header">
        <table>
            <tr>
                <td class="official-header-logo"><img src="{$logoUrl}" alt="Logo ENSA Tétouan" /></td>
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

function generate_temporary_seal_html(string $logoUrl): string
{
    return <<<HTML
    <div class="temporary-seal">
        <div class="temporary-seal-inner">
            <img src="{$logoUrl}" alt="Logo ENSA temporaire" />
            <span class="temporary-seal-label">VISUEL PROVISOIRE<br/>À REMPLACER</span>
        </div>
    </div>
HTML;
}

function generate_attestation_scolarite_html(array $r, string $logoUrl): string
{
    $nomComplet = strtoupper($r['etu_nom'] . ' ' . $r['etu_prenom']);
    $dateN = $r['etu_date_naissance'] ? date('d/m/Y', strtotime($r['etu_date_naissance'])) : 'Non spécifiée';
    $lieuN = $r['etu_lieu_naissance'] ? htmlspecialchars($r['etu_lieu_naissance']) : '';
    $anneeUniv = $r['asc_annee'] ?? date('Y') . '-' . (date('Y') + 1);
    $organisme = $r['asc_organisme'] ?? 'Toutes administrations';
    $filiere = $r['filiere_nom'] ?? 'Classes Préparatoires / Ingénierie';
    $dateGen = date('d/m/Y');
    $headerHtml = generate_official_header($r, $logoUrl);
    $sealHtml = generate_temporary_seal_html($logoUrl);

    return <<<HTML
    {$headerHtml}

    <div class="doc-title">ATTESTATION DE SCOLARITÉ</div>

    <p>Le Responsable du Service Scolarité de l'École Nationale des Sciences Appliquées de Tétouan atteste par la présente que :</p>

    <table class="info-table">
        <tr><td class="label">Nom et Prénom :</td><td class="value"><strong>{$nomComplet}</strong></td></tr>
        <tr><td class="label">Numéro Apogée :</td><td class="value">{$r['etu_apogee']}</td></tr>
        <tr><td class="label">C.I.N. :</td><td class="value">{$r['etu_cin']}</td></tr>
        <tr><td class="label">Date et lieu de naissance :</td><td class="value">{$dateN} à {$lieuN}</td></tr>
        <tr><td class="label">Filière / Niveau :</td><td class="value">{$filiere}</td></tr>
        <tr><td class="label">Année Universitaire :</td><td class="value"><strong>{$anneeUniv}</strong></td></tr>
        <tr><td class="label">Organisme destinataire :</td><td class="value">{$organisme}</td></tr>
    </table>

    <p style="margin-top: 25px;">
        L'intéressé(e) est régulièrement inscrit(e) au titre de l'année universitaire ci-dessus mentionnée.
        La présente attestation lui est délivrée pour servir et valoir ce que de droit.
    </p>

    <div class="footer">
        <table>
            <tr>
                <td style="width: 60%; vertical-align: top;">
                    <strong>ENSA Tétouan</strong> - Avenue de Sebta, Mhannech II - Tétouan<br/>
                    Email: contact@ensatetouan.ac.ma | Web: https://ensa-tetouan.ac.ma<br/>
                </td>
                <td style="width: 40%; vertical-align: top;">
                    <div class="signature-block">
                        Fait à Tétouan, le {$dateGen}
                        {$sealHtml}
                        <strong>Le Responsable du Service Scolarité</strong>
                    </div>
                </td>
            </tr>
        </table>
    </div>
HTML;
}

function generate_attestation_reussite_html(array $r, string $logoUrl): string
{
    $nomComplet = strtoupper($r['etu_nom'] . ' ' . $r['etu_prenom']);
    $dateN = $r['etu_date_naissance'] ? date('d/m/Y', strtotime($r['etu_date_naissance'])) : '';
    $anneeUniv = $r['ar_annee'] ?? (date('Y') - 1) . '-' . date('Y');
    $filiere = $r['filiere_nom'] ?? 'Génie Informatique';
    $dateGen = date('d/m/Y');
    $headerHtml = generate_official_header($r, $logoUrl);
    $sealHtml = generate_temporary_seal_html($logoUrl);

    return <<<HTML
    {$headerHtml}

    <div class="doc-title">ATTESTATION DE RÉUSSITE</div>

    <p>Le Responsable du Service Scolarité de l'École Nationale des Sciences Appliquées de Tétouan atteste que :</p>

    <table class="info-table">
        <tr><td class="label">L'étudiant(e) :</td><td class="value"><strong>{$nomComplet}</strong></td></tr>
        <tr><td class="label">Né(e) le :</td><td class="value">{$dateN}</td></tr>
        <tr><td class="label">N° Apogée / CIN :</td><td class="value">{$r['etu_apogee']} / {$r['etu_cin']}</td></tr>
        <tr><td class="label">Filière :</td><td class="value">{$filiere}</td></tr>
        <tr><td class="label">Année Universitaire :</td><td class="value"><strong>{$anneeUniv}</strong></td></tr>
    </table>

    <p style="margin-top: 25px;">
        A satisfait aux conditions d'évaluation et de contrôle continu des connaissances et a validé avec succès l'ensemble des modules prévus par la maquette pédagogique nationale.
    </p>

    <div class="footer">
        <table>
            <tr>
                <td style="width: 60%; vertical-align: top;">
                    ENSA Tétouan
                </td>
                <td style="width: 40%;">
                    <div class="signature-block">
                        Fait à Tétouan, le {$dateGen}
                        {$sealHtml}
                        <strong>Le Responsable du Service Scolarité</strong>
                    </div>
                </td>
            </tr>
        </table>
    </div>
HTML;
}

function generate_releve_notes_html(array $r, PDO $pdo, string $logoUrl): string
{
    $nomComplet = strtoupper($r['etu_nom'] . ' ' . $r['etu_prenom']);
    $anneeUniv = $r['rn_annee'] ?? date('Y') . '-' . (date('Y') + 1);
    $semestre = $r['rn_semestre'] ?? 'S1';
    $semNum = (int)preg_replace('/[^0-9]/', '', $semestre) ?: 1;
    $headerHtml = generate_official_header($r, $logoUrl);
    $sealHtml = generate_temporary_seal_html($logoUrl);

    // Modules
    $stmtM = $pdo->prepare('
        SELECT m.nom_module, im.note, im.session
        FROM inscrit_module im
        JOIN module m ON m.id_module = im.id_module
        JOIN module_filiere mf ON mf.id_module = m.id_module
        WHERE im.id_etudiant = :etu AND mf.semestre = :sem
    ');
    $stmtM->execute([':etu' => $r['id_etudiant'], ':sem' => $semNum]);
    $modules = $stmtM->fetchAll();

    $rowsHtml = '';
    $totalNotes = 0;
    $count = count($modules);
    foreach ($modules as $m) {
        $n = (float)$m['note'];
        $totalNotes += $n;
        $valide = $n >= 10.0 ? 'Validé' : 'Non Validé';
        $rowsHtml .= "<tr><td>" . htmlspecialchars($m['nom_module']) . "</td><td style='text-align: center;'>" . number_format($n, 2) . "/20</td><td style='text-align: center;'>{$m['session']}</td><td style='text-align: center;'><strong>$valide</strong></td></tr>";
    }
    $moyenne = $count > 0 ? number_format($totalNotes / $count, 2) : '15.00';

    return <<<HTML
    {$headerHtml}

    <div class="doc-title">RELEVÉ DE NOTES ET RÉSULTATS</div>

    <table class="info-table">
        <tr><td class="label">Étudiant :</td><td class="value"><strong>{$nomComplet}</strong> (Apogée: {$r['etu_apogee']} | CIN: {$r['etu_cin']})</td></tr>
        <tr><td class="label">Semestre / Année :</td><td class="value"><strong>{$semestre}</strong> / {$anneeUniv}</td></tr>
        <tr><td class="label">Filière :</td><td class="value">{$r['filiere_nom']}</td></tr>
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
                <td>Moyenne du Semestre</td>
                <td style="text-align: center;">{$moyenne}/20</td>
                <td colspan="2" style="text-align: center;">ADMIS(E)</td>
            </tr>
        </tbody>
    </table>

    <div class="footer">
        <table>
            <tr>
                <td style="width: 60%;">Document officiel généré automatiquement</td>
                <td style="width: 40%;">
                    <div class="signature-block">
                        {$sealHtml}
                        <strong>Le Responsable du Service Scolarité</strong>
                    </div>
                </td>
            </tr>
        </table>
    </div>
HTML;
}

function generate_convention_stage_html(array $r, string $logoUrl): string
{
    $nomComplet = strtoupper($r['etu_nom'] . ' ' . $r['etu_prenom']);
    $debut = $r['date_debut_stage'] ? date('d/m/Y', strtotime($r['date_debut_stage'])) : 'JJ/MM/AAAA';
    $fin = $r['date_fin_stage'] ? date('d/m/Y', strtotime($r['date_fin_stage'])) : 'JJ/MM/AAAA';
    $prof = trim(($r['prof_prenom'] ?? '') . ' ' . ($r['prof_nom'] ?? '')) ?: 'Professeur Référent ENSA';
    $indemniteStr = !empty($r['indemnite']) ? $r['indemnite'] . ' MAD' : 'Non rémunéré';
    $headerHtml = generate_official_header($r, $logoUrl);
    $sealHtml = generate_temporary_seal_html($logoUrl);

    return <<<HTML
    {$headerHtml}

    <div class="doc-title">CONVENTION DE STAGE ({$r['type_stage']})</div>

    <p style="font-size: 9.5pt; text-align: justify;">
        Entre l'École Nationale des Sciences Appliquées de Tétouan, représentée par son Directeur, et l'organisme d'accueil <strong>{$r['nom_entreprise']}</strong> ({$r['secteur_entreprise']}), situé à {$r['adresse_entreprise']} ({$r['ville_pays_entreprise']}), représenté par {$r['nom_responsable_entreprise']}, il a été convenu ce qui suit concernant le stage de l'étudiant :
    </p>

    <table class="info-table" style="font-size: 9.5pt;">
        <tr><td class="label">Stagiaire :</td><td class="value"><strong>{$nomComplet}</strong> (CIN: {$r['etu_cin']}, Apogée: {$r['etu_apogee']})</td></tr>
        <tr><td class="label">Type & Période :</td><td class="value">Stage {$r['type_stage']} du <strong>{$debut}</strong> au <strong>{$fin}</strong></td></tr>
        <tr><td class="label">Sujet du stage :</td><td class="value"><strong>{$r['sujet_stage']}</strong></td></tr>
        <tr><td class="label">Lieu & Indemnité :</td><td class="value">{$r['lieu_stage']} | {$indemniteStr}</td></tr>
        <tr><td class="label">Tuteur Entreprise :</td><td class="value">{$r['nom_tuteur']} ({$r['fonction_tuteur']})</td></tr>
        <tr><td class="label">Encadrant Pédagogique :</td><td class="value">{$prof}</td></tr>
    </table>

    <table class="signature-grid">
        <tr>
            <td><strong>L'Étudiant(e)</strong><br/><br/><br/>{$nomComplet}</td>
            <td><strong>L'Entreprise d'Accueil</strong><br/><br/><br/>{$r['nom_responsable_entreprise']}</td>
            <td>
                <div class="signature-block">
                    <strong>Pour l'ENSA Tétouan</strong>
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
