# Architecture & Rôle de Tous les Fichiers du Projet

Ce document recense **l'intégralité des fichiers** de la plateforme de gestion des services étudiants (**ENSA Tétouan**), classés par dossier, avec le rôle précis de chacun.

> **Note sur les dossiers de dépendances (non listés fichier par fichier)** :
> - `backend/vendor/` : dépendances PHP installées via Composer (`PHPMailer`, `Dompdf`, etc.).
> - `frontend/node_modules/` : paquets npm installés pour React, Vite, Tailwind CSS, Shadcn/ui, etc.

---

## 1. Racine du projet (`/`)

| Fichier | Rôle |
|---|---|
| `.gitignore` | Liste des fichiers/dossiers ignorés par Git (`node_modules`, `vendor`, `.env`, logs, etc.). |
| `README.md` | Documentation générale de présentation, installation et démarrage du projet. |
| `Rapport_Conception.pdf` | Cahier des charges et rapport de conception officiel (règles de gestion RG01–RG07, acteurs, séparation des services). |
| `mcd (1).png` | Modèle Conceptuel de Données (MCD) de référence de la base de données. |
| `base_donnees (2).sql` | Script SQL de référence du schéma canonique issu de la conception. |
| `remplir_base_donnees.sql` | Script SQL de peuplement (seed) à la racine contenant les 3 comptes (`admin`, `scolarite`, `stages`), les 5 étudiantes (`Nassima`, `Maryam`, `Samira`, `Hanane`, `Leila`), les filières, modules, notes, demandes, conventions, historiques et réclamations. |
| `ANALYSE_BASE_DE_DONNEES.md` | Documentation d'analyse détaillée de la structure de la base de données. |
| `ANALYSE_PLATEFORME.md` | Analyse fonctionnelle et technique globale de la plateforme. |
| `CAS_ENVOI_EMAILS_AUTOMATIQUES.md` | Spécification des cas de déclenchement des emails automatiques (validation, refus, réponse à réclamation). |
| `CORRECTIONS_APPLIQUEES.md` | Journal des corrections appliquées au projet. |
| `CORRECTIONS_BACKEND.md` | Journal des corrections spécifiques au backend PHP. |
| `MODIFICATION_VALIDATION_FILIERE.md` | Documentation des ajustements liés à la validation des filières/inscriptions étudiantes. |
| `RESUME_ANALYSE_FR.md` | Résumé en français de l'analyse du projet. |
| `RESUME_CORRECTIONS_FR.md` | Résumé en français des corrections effectuées. |
| `SOLUTION_RECLAMATIONS_MULTIPLES.md` | Explication de la gestion des réclamations multiples liées à une même demande. |
| `STRUCTURE_ET_ROLE_FICHIERS.md` | Ce document : inventaire exhaustif et rôle de tous les fichiers du projet. |

---

## 2. Backend PHP & Base de données (`/backend`)

| Fichier | Rôle |
|---|---|
| `backend/.htaccess` | Configuration Apache pour le routage des requêtes API vers `index.php` et les en-têtes CORS. |
| `backend/composer.json` | Déclaration des dépendances PHP (`phpmailer/phpmailer`, `dompdf/dompdf`). |
| `backend/composer.lock` | Verrouillage des versions exactes des bibliothèques PHP installées dans `vendor/`. |
| `backend/config.php` | Configuration de connexion MySQL (hôte, base, utilisateur, mot de passe) et constantes globales backend. |
| `backend/Database.php` | Classe Singleton PDO gérant la connexion sécurisée à MySQL et les requêtes préparées. |
| `backend/helpers.php` | Fonctions utilitaires backend (réponses JSON `send_json` / `send_error`, validation des entrées, formatage, etc.). |
| `backend/email_config.example.php` | Modèle d'exemple pour la configuration SMTP (à copier vers `email_config.php`). |
| `backend/email_config.php` | Configuration SMTP réelle (hôte, port, identifiants, expéditeur) utilisée par `EmailService.php`. |
| `backend/EmailService.php` | Service d'envoi d'emails via PHPMailer (confirmation de demande, envoi des PDF générés, notification de refus, réponse aux réclamations). |
| `backend/index.php` | **Point d'entrée unique de l'API REST** : authentification (`login`), validation étudiant, CRUD demandes, suivi public, génération des PDF officiels via Dompdf (attestation de scolarité, attestation de réussite, relevé de notes, convention de stage), gestion des réclamations, journal d'historique (`historique_demande`), et contrôle d'accès par rôle/service (`ADMIN` vs `AGENT` Scolarité / Stages). |
| `backend/dompdf_log.html` | Fichier journal généré par Dompdf lors du rendu HTML → PDF. |
| `backend/plateforme_demandes.sql` | Script SQL principal de création du schéma complet (tables `service`, `compte`, `etudiant`, `filiere`, `inscription`, `demande`, `attestation_scolarite`, `attestation_reussite`, `releve_notes`, `convention_stage`, `historique_demande`, `reclamation`, etc.) + seed des 3 comptes. |
| `backend/remplir_base_donnees.sql` | Copie synchronisée du script SQL de peuplement des données de test (3 comptes + 5 étudiantes + données pédagogiques). |
| `backend/ecole_db.sql` | Ancien script SQL historique conservé avant la refonte vers `plateforme_demandes.sql`. |
| `backend/REQUETES_CALCUL_DYNAMIQUE.md` | Documentation des requêtes SQL de calcul dynamique (moyennes, validations de semestres, statistiques). |

---

## 3. Configuration & Racine Frontend (`/frontend`)

| Fichier | Rôle |
|---|---|
| `frontend/.env` | Variables d'environnement Vite (notamment `VITE_API_URL` pointant vers le backend PHP). |
| `frontend/.gitignore` | Fichiers ignorés par Git côté frontend (`node_modules`, `dist`, `.env.local`, etc.). |
| `frontend/index.html` | Page HTML racine dans laquelle l'application React est montée (`#root`). |
| `frontend/package.json` | Manifeste npm : scripts (`dev`, `build`, `lint`, `preview`) et dépendances React/Vite/Tailwind/Radix/TanStack Query. |
| `frontend/package-lock.json` | Verrouillage exact de l'arbre des dépendances npm. |
| `frontend/vite.config.ts` | Configuration du bundler Vite (plugin React SWC, alias `@` → `./src`, port dev). |
| `frontend/tsconfig.json` | Configuration TypeScript racine référençant `tsconfig.app.json` et `tsconfig.node.json`. |
| `frontend/tsconfig.app.json` | Configuration TypeScript pour le code source applicatif (`src/`). |
| `frontend/tsconfig.node.json` | Configuration TypeScript pour les scripts Node/Vite (`vite.config.ts`). |
| `frontend/tailwind.config.ts` | Configuration Tailwind CSS (thème, couleurs personnalisées, polices, animations). |
| `frontend/postcss.config.js` | Configuration PostCSS (Tailwind + Autoprefixer). |
| `frontend/eslint.config.js` | Règles ESLint pour la qualité et le lint TypeScript/React. |
| `frontend/components.json` | Configuration Shadcn/ui (chemins des composants, style, alias). |
| `frontend/public/vite.svg` | Icône statique publique par défaut de Vite. |
| `frontend/supabase/config.toml` | Fichier de configuration Supabase généré initialement (non utilisé en production locale PHP/MySQL). |

---

## 4. Code Source Frontend (`/frontend/src`)

### 4.1 Points d'entrée, styles & assets

| Fichier | Rôle |
|---|---|
| `frontend/src/main.tsx` | Point d'entrée React : monte `<App />` dans le DOM et charge `index.css`. |
| `frontend/src/App.tsx` | Routeur principal (`BrowserRouter`) : définit les routes publiques (`/`, `/reclamation`) et protégées (`/admin/*`), et enveloppe l'app avec `QueryClientProvider`, `AppProvider`, `TooltipProvider` et les Toasters. |
| `frontend/src/index.css` | Feuille de style globale Tailwind CSS + variables CSS de thème (couleurs, ombres, typographie). |
| `frontend/src/App.css` | Styles CSS complémentaires hérités du template Vite. |
| `frontend/src/vite-env.d.ts` | Déclarations de types Vite pour TypeScript (`import.meta.env`, imports d'images). |
| `frontend/src/assets/logo.png` | Logo officiel de l'ENSA Tétouan affiché dans l'en-tête et la page d'accueil. |
| `frontend/src/assets/react.svg` | Icône SVG React issue du template initial. |

### 4.2 Types, API, Contexte & Utilitaires

| Fichier | Rôle |
|---|---|
| `frontend/src/types/index.ts` | Définitions TypeScript centrales (`Student`, `DocumentType`, `DocumentRequest`, `Complaint`, `AdminUser`, `RequestHistoryItem`, `documentTypeLabels`, `statusLabels`). |
| `frontend/src/lib/api.ts` | Client HTTP `fetch` vers le backend PHP : mapping des données API ↔ Frontend, login, validation étudiant, création/suivi/mise à jour des demandes, réclamations, téléchargement PDF et historique. |
| `frontend/src/lib/dateUtils.ts` | Fonctions utilitaires de formatage et manipulation de dates. |
| `frontend/src/lib/utils.ts` | Fonction utilitaire `cn()` combinant `clsx` et `tailwind-merge` pour les classes CSS conditionnelles. |
| `frontend/src/contexts/AppContext.tsx` | Contexte global React (`AppProvider`, `useApp`) : état d'authentification admin/agent, chargement React Query des demandes et réclamations, filtrage strict par périmètre d'acteur (`ADMIN`, `AGENT` Scolarité, `AGENT` Stages) et filtre de supervision `adminServiceFilter`. |
| `frontend/src/data/mockData.ts` | Données locales de référence (liste des 5 étudiantes, années académiques, semestres, encadrants académiques, `mockAdmin`). |
| `frontend/src/hooks/usePagination.ts` | Hook personnalisé gérant la pagination des tableaux (page courante, total de pages, tranches). |
| `frontend/src/hooks/use-mobile.tsx` | Hook détectant si l'écran est en mode mobile (`window.innerWidth`). |
| `frontend/src/hooks/use-toast.ts` | Hook de gestion des notifications Toast Shadcn. |

### 4.3 Pages (`/frontend/src/pages`)

| Fichier | Rôle |
|---|---|
| `frontend/src/pages/Index.tsx` | Page d'accueil de l'espace étudiant : présentation des services, formulaire unifié de demande (`UnifiedRequestForm`) et suivi de demande (`RequestTracker`). |
| `frontend/src/pages/Reclamation.tsx` | Page publique permettant à un étudiant de déposer une réclamation liée à une demande existante. |
| `frontend/src/pages/NotFound.tsx` | Page 404 affichée pour toute URL inconnue. |
| `frontend/src/pages/admin/Login.tsx` | Page de connexion pour les 3 acteurs (`admin`, `scolarite`, `stages`). |
| `frontend/src/pages/admin/Dashboard.tsx` | Tableau de bord : statistiques globales ou filtrées par service (cartes cliquables Scolarité / Stages pour l'Admin), graphiques de répartition et indicateurs de traitement. |
| `frontend/src/pages/admin/Demandes.tsx` | Page de gestion des demandes en attente : onglets par type de document adaptés au service de l'agent connecté, barre de recherche et filtre de supervision pour l'Admin. |
| `frontend/src/pages/admin/Historique.tsx` | Page listant l'historique des demandes déjà traitées (validées ou refusées) dans le périmètre de l'acteur. |
| `frontend/src/pages/admin/Reclamations.tsx` | Page de gestion des réclamations étudiantes avec filtres par statut, filtre par service pour l'Admin et statistiques. |

### 4.4 Composants Métier (`/frontend/src/components`)

| Fichier | Rôle |
|---|---|
| `frontend/src/components/NavLink.tsx` | Lien de navigation React Router avec gestion de l'état actif. |
| `frontend/src/components/auth/ProtectedRoute.tsx` | Garde de route redirigeant vers `/admin/login` si aucun compte administratif/agent n'est connecté. |
| `frontend/src/components/layout/Header.tsx` | Barre de navigation supérieure de l'espace public étudiant (logo, navigation Demande / Réclamation / Espace Admin). |
| `frontend/src/components/layout/AdminLayout.tsx` | Mise en page commune à toutes les pages admin/agent (barre latérale `AdminSidebar` + zone de contenu). |
| `frontend/src/components/layout/AdminSidebar.tsx` | Menu latéral de l'espace administration affichant la navigation et la fiche de l'acteur connecté (Rôle `ADMINISTRATEUR` / `AGENT`, service et périmètre exact). |
| `frontend/src/components/forms/UnifiedRequestForm.tsx` | Formulaire multi-étapes unifié côté étudiant pour soumettre une attestation de scolarité, attestation de réussite, relevé de notes ou convention de stage. |
| `frontend/src/components/forms/DocumentRequestForm.tsx` | Formulaire alternatif/modulaire de demande de document administratif. |
| `frontend/src/components/forms/ComplaintForm.tsx` | Formulaire de dépôt de réclamation étudiante (vérification identité + choix demande concernée + motif). |
| `frontend/src/components/forms/RequestTracker.tsx` | Composant de suivi en temps réel d'une demande ou réclamation par numéro de référence (`REQ-...` / `REC-...`). |
| `frontend/src/components/admin/StatsCard.tsx` | Carte statistique réutilisable affichée sur le Dashboard et les pages d'administration. |
| `frontend/src/components/admin/ChartComponents.tsx` | Graphiques Recharts (répartition par type de document, statut des demandes, statut des réclamations). |
| `frontend/src/components/admin/TablePagination.tsx` | Barre de contrôle de pagination pour les tableaux de demandes et réclamations. |
| `frontend/src/components/admin/RequestsTable.tsx` | Tableau des demandes : badge de service, prévisualisation des détails, historique/traçabilité, téléchargement PDF, envoi email, et boutons **Valider / Refuser** protégés par `canProcess()` (badge `Supervision` sinon). |
| `frontend/src/components/admin/ComplaintsTable.tsx` | Tableau des réclamations : affichage des détails, résultat d'instruction (`Fondée`, `Non fondée`, `Sans objet`), réponse officielle protégée par `canProcessComplaint()`. |

### 4.5 Composants UI génériques Shadcn/ui (`/frontend/src/components/ui`)

Ces 49 fichiers fournissent les briques d'interface accessibles (basées sur Radix UI + Tailwind CSS) :

| Fichier | Rôle |
|---|---|
| `accordion.tsx` | Accordéon repliable pour sections extensibles. |
| `alert.tsx` | Bandeau d'alerte informatif ou d'erreur. |
| `alert-dialog.tsx` | Boîte de dialogue modale de confirmation critique. |
| `aspect-ratio.tsx` | Conteneur conservant un ratio hauteur/largeur fixe. |
| `avatar.tsx` | Avatar utilisateur avec image ou initiales de secours. |
| `badge.tsx` | Étiquette/pastille de statut (En attente, Traitée, Refusée, Service). |
| `breadcrumb.tsx` | Fil d'Ariane de navigation. |
| `button.tsx` | Bouton stylisé avec variantes (`default`, `outline`, `ghost`, `destructive`). |
| `calender.tsx` | Sélecteur de calendrier (`react-day-picker`). |
| `card.tsx` | Carte conteneur (`Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`). |
| `carousel.tsx` | Carrousel horizontal (`embla-carousel-react`). |
| `chart.tsx` | Wrapper de thème et tooltip pour les graphiques Recharts. |
| `checkbox.tsx` | Case à cocher accessible. |
| `collapsible.tsx` | Zone repliable/dépliable. |
| `command.tsx` | Palette de commandes et recherche rapide (`cmdk`). |
| `context-menu.tsx` | Menu contextuel au clic droit. |
| `dialog.tsx` | Fenêtre modale (détails demande, refus, historique, réclamation). |
| `drawer.tsx` | Tiroir coulissant mobile (`vaul`). |
| `dropdown-menu.tsx` | Menu déroulant contextuel. |
| `form.tsx` | Intégration `react-hook-form` avec gestion des labels et messages d'erreur. |
| `hover-card.tsx` | Infobulle enrichie au survol. |
| `input.tsx` | Champ de saisie texte standard. |
| `input-otp.tsx` | Champ de saisie de code OTP segmenté. |
| `label.tsx` | Libellé de formulaire accessible. |
| `menubar.tsx` | Barre de menu horizontale. |
| `navigation-menu.tsx` | Menu de navigation avec sous-menus. |
| `pagination.tsx` | Primitives de pagination. |
| `popover.tsx` | Conteneur flottant contextuel. |
| `progress.tsx` | Barre de progression. |
| `radio-group.tsx` | Groupe de boutons radio exclusifs. |
| `resizable.tsx` | Panneaux redimensionnables. |
| `scroll-area.tsx` | Zone à défilement personnalisé. |
| `select.tsx` | Liste déroulante stylisée accessible. |
| `separator.tsx` | Ligne séparatrice horizontale ou verticale. |
| `sheet.tsx` | Panneau latéral coulissant. |
| `sidebar.tsx` | Primitives de barre latérale responsive. |
| `skeleton.tsx` | Squelette de chargement animé. |
| `slider.tsx` | Curseur de sélection de valeur. |
| `sonner.tsx` | Système de notifications toast modernes (`sonner`). |
| `switch.tsx` | Interrupteur booléen on/off. |
| `table.tsx` | Composants de tableau HTML stylisés (`Table`, `TableHeader`, `TableRow`, `TableCell`). |
| `tabs.tsx` | Onglets de navigation (`Tabs`, `TabsList`, `TabsTrigger`, `TabsContent`). |
| `textarea.tsx` | Zone de texte multiligne (motifs de refus, descriptions, réponses). |
| `toast.tsx` | Primitives de notification toast Radix. |
| `toaster.tsx` | Conteneur affichant les toasts actifs. |
| `toggle.tsx` | Bouton à deux états (activé/désactivé). |
| `toggle-group.tsx` | Groupe de boutons toggle. |
| `tooltip.tsx` | Infobulle au survol sur les boutons d'action. |
| `use-toast.ts` | Ré-export du hook `use-toast` pour les composants UI. |
