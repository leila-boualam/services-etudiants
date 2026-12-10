# Cas d'envoi automatique d'e-mails dans la plateforme

## Vue d'ensemble

**Aucun e-mail n'est envoyé par tâche cron planifiée.** Tous les e-mails sont déclenchés de manière **événementielle** lors des actions des étudiants ou des agents de service, via `back/EmailService.php` (`send_email_to_student()`).

---

## Règles transversales appliquées (RG10, RG17, RG18)

1. **RG17 (Confidentialité / Zéro CIN)** : Le numéro de CIN de l'étudiant n'est **jamais** inclus dans l'objet ni dans le corps des e-mails (N1, N2, N3, relances, réponses aux réclamations).
2. **Différenciation par service (Scolarité vs Stages)** : L'expéditeur (`fromName`, en-tête HTML) et la signature du message s'adaptent automatiquement au type de document :
   - `convention_stage` → **`Service des Stages — ENSA Tétouan`**
   - `attestation_scolarite`, `attestation_reussite`, `releve_notes` → **`Service Scolarité — ENSA Tétouan`**
3. **Traçabilité (`historique_demande`)** : Chaque envoi lié au traitement ou à la relance d'une demande est consigné dans `historique_demande` avec `action = 'ENVOI'` et le résultat (`envoyé avec succès` / `échec envoi` ou `OK` / `Échec`).

---

## 📧 Liste complète des cas d'envoi d'e-mails

### 1. **Confirmation de création de demande (N1)** ✅
- **Fichier** : `back/index.php` (et handler modulaire `back/handlers/etudiant.php`)
- **Fonction** : `handle_create_request()`
- **Route API** : `POST /api/requests`
- **Déclencheur** : Immédiatement après la création d'une demande et le dépôt dans `historique_demande` (`action = 'DEPOT'`).
- **Destinataire** : L'étudiant ayant soumis la demande.
- **Contenu** :
  - Numéro de référence, type de document et date de dépôt (tableau HTML formaté).
  - Expéditeur adapté au service compétent (`Service Scolarité` ou `Service des Stages`), sans CIN.
- **Code concerné** : `send_email_to_student($student['email'], $subject, $msgHtml, true, null, $serviceLabel)`

---

### 2. **Validation d'une demande (N2, avec PDF joint)** ✅
- **Fichier** : `back/handlers/demandes.php` (routé depuis `back/index.php`)
- **Fonction** : `handle_update_request_status()`
- **Route API** : `POST|PATCH /api/requests/{id}/status` (`status = 'accepted'`)
- **Déclencheur** : Passage du statut de la demande à `Traitée` par un agent du service compétent.
- **Destinataire** : L'étudiant propriétaire de la demande.
- **Pièce jointe** : PDF généré par `generate_pdf_attachment($pdo, $id)` dans `back/handlers/pdf.php`.
- **Contenu** :
  - Notification de traitement réussi avec référence et type de document (sans CIN).
  - Signature et expéditeur correspondant au service (`Service Scolarité — ENSA Tétouan` ou `Service des Stages — ENSA Tétouan`).
- **Traçabilité** : Insertion `ENVOI` dans `historique_demande` (`'Email avec pièce jointe envoyé avec succès'` ou `'échec envoi'`).
- **Code concerné** : `send_email_to_student($demande['email'], $subject, $message, true, $attachment, $serviceLabel)`

---

### 3. **Refus d'une demande (N3, sans PDF)** ✅
- **Fichier** : `back/handlers/demandes.php` (routé depuis `back/index.php`)
- **Fonction** : `handle_update_request_status()`
- **Route API** : `POST|PATCH /api/requests/{id}/status` (`status = 'rejected'`)
- **Déclencheur** : Passage du statut de la demande à `Refusée` par un agent du service compétent.
- **Destinataire** : L'étudiant propriétaire de la demande.
- **Pièce jointe** : ❌ Aucune.
- **Contenu** :
  - Notification de refus avec référence, type de document et motif obligatoire (RG07), sans CIN.
  - Signature et expéditeur correspondant au service (`Service Scolarité — ENSA Tétouan` ou `Service des Stages — ENSA Tétouan`).
- **Traçabilité** : Insertion `ENVOI` dans `historique_demande` (`'Email de refus envoyé avec succès'` ou `'échec envoi'`).
- **Code concerné** : `send_email_to_student($demande['email'], $subject, $message, true, null, $serviceLabel)`

---

### 4. **Relance manuelle d'e-mail par un agent (N2)** ✅
- **Fichier** : `back/handlers/emails.php` (routé depuis `back/index.php`)
- **Fonction** : `handle_send_email()`
- **Route API** : `POST /api/requests/{id}/send-email`
- **Paramètres JSON** : `subject` (optionnel), `message` (optionnel), `adminId` (optionnel, tracé dans `historique_demande.id_compte`).
- **Destinataire** : L'étudiant propriétaire de la demande.
- **Pièce jointe** : PDF généré par `generate_pdf_attachment($pdo, $id)` si `statut === 'Traitée'`.
- **Contenu** :
  - Sujet et message personnalisés ou modèle par défaut signé par le service compétent (`Service Scolarité` ou `Service des Stages`), sans sélection ni exposition du CIN (RG17).
- **Traçabilité** : Insertion systématique dans `historique_demande` (`action = 'ENVOI'`, commentaire `"Relance e-mail N2 effectuée (OK)"` ou `"Relance e-mail N2 effectuée (Échec)"`).
- **Code concerné** : `send_email_to_student($to, $subject, $message, true, $attachment, $serviceLabel)`

---

### 5. **Réponse à une réclamation** ✅
- **Fichier** : `back/index.php` (et handler modulaire `back/handlers/reclamations.php`)
- **Fonction** : `handle_respond_to_complaint()`
- **Route API** : `POST /api/complaints/{id}/response`
- **Déclencheur** : Clôture d'une réclamation avec résultat (`Fondée`, `Non fondée`, `Sans objet`) et réponse de l'agent.
- **Destinataire** : L'étudiant auteur de la réclamation.
- **Contenu** : Référence de la réclamation, objet, résultat, réponse du service et signature adaptée au service concerné (sans CIN).
- **Code concerné** : `send_email_to_student($complaint['email'], $subject, $msg, true, null, $serviceLabel)`

---

### ❌ **Création d'une réclamation** (AUCUN E-MAIL)
Lorsqu'un étudiant soumet une réclamation (`handle_create_complaint()`), aucun e-mail automatique n'est envoyé ; seule une confirmation s'affiche dans l'interface.

---

## 📋 Résumé des cas

| # | Cas | Fichier principal | Déclencheur | PDF joint | Traçabilité `historique_demande` |
|---|---|---|---|---|---|
| 1 | Confirmation de création (N1) | `back/index.php` (`handle_create_request`) | Création de demande | ❌ Non | `DEPOT` |
| 2 | Acceptation de demande (N2) | `back/handlers/demandes.php` (`handle_update_request_status`) | Statut → `Traitée` | ✅ Oui | `VALIDATION` + `ENVOI` |
| 3 | Refus de demande (N3) | `back/handlers/demandes.php` (`handle_update_request_status`) | Statut → `Refusée` | ❌ Non | `REFUS` + `ENVOI` |
| 4 | Relance manuelle (N2) | `back/handlers/emails.php` (`handle_send_email`) | Action manuelle agent | ✅ Si `Traitée` | `ENVOI` (`Relance e-mail N2 effectuée (...)`) |
| 5 | Réponse réclamation | `back/index.php` (`handle_respond_to_complaint`) | Réponse agent | ❌ Non | — (table `reclamation`) |
| - | Création réclamation | `back/index.php` (`handle_create_complaint`) | Dépôt réclamation | ❌ Non | — |

---

## 🔍 Détails techniques

- **Service d'e-mail** : `back/EmailService.php` (`send_email_to_student()`), s'appuyant sur PHPMailer (SMTP) avec repli sur `mail()` natif.
- **Configuration** : `back/email_config.php` (modèle `back/email_config.example.php`).
- **Mode développement** : En environnement local (`localhost` / `dev_mode = true`), les e-mails sont simulés et journalisés dans les logs PHP (`'sent' => false`).
- **Résilience** : Les envois automatiques N1/N2/N3 et réponses réclamations sont encapsulés dans `try/catch` afin de ne pas bloquer la mise à jour en base si le serveur SMTP est indisponible.
