# FAQ — MidasERP (niveau utilisateur final)

> Réponses courtes, classées par thème. Renvois vers guides et tutoriels pour le détail.

---

## 📋 Compte & Connexion

**Q1. Comment obtenir mon premier accès ?**  
Aucune inscription publique. Un administrateur existant vous crée un compte dans **Utilisateurs** → **Nouvel utilisateur** (rôle, email, mot de passe). Le tout premier admin se crée en ligne de commande : `ADMIN_EMAIL=... ADMIN_MOT_DE_PASSE=... npm run db:creer-admin`.

**Q2. J'ai oublié mon mot de passe.**  
Demandez à un administrateur de le réinitialiser dans **Utilisateurs** → fiche utilisateur → nouveau mot de passe. Ou (si vous êtes le seul admin) rejouez `npm run db:creer-admin` avec le même email.

**Q3. Combien de temps dure ma session ?**  
12 heures (cookie `session` HMAC). Renouvelée à chaque activité. Déconnexion manuelle via le bouton en haut à droite.

**Q4. Pourquoi je ne vois que « Mes dates » et « Mes paiements » dans le menu ?**  
Vous avez le rôle **artiste** (accès scopé par ligne uniquement). Demandez à un admin de changer votre rôle si vous avez besoin d'autres modules.

---

## 🔐 Rôles & Droits

**Q5. Quels sont les rôles disponibles ?**  
| Rôle | Périmètre |
|------|-----------|
| `administrateur` | Tout (création utilisateurs, suppression, paramétrage) |
| `gestionnaire` | CRUD sur la majorité des tables métier (événements, billets, paiements, adhérents, cotisations, documents, questionnaires, vitrine…) |
| `mc` | Lecture seule sur la plupart des tables (suivi, consultation) |
| `artiste` | **Uniquement** `/mes-evenements`, `/mes-paiements`, `/mes-documents` (ses propres données, lecture seule) |
| `pilotage` | **Uniquement** `/pilotage` (KPI événements, trésorerie, membres) + statistiques questionnaires |
| `editeur` | Équipe MIDAS uniquement (création hors UI via `npm run db:creer-editeur`) |

**Q6. Comment sont gérés les droits ?**  
Matrice **deny-by-default** (rôle × table × droit : lecture/écriture/suppression) dans `src/lib/autorisation.ts`. Toute nouvelle table doit y être ajoutée explicitement. Pas de vérification de rôle « à la main » dans le code.

**Q7. Un gestionnaire peut-il supprimer un administrateur ?**  
Non. Garde-fou : impossible de supprimer ou désactiver le **dernier administrateur actif**.

---

## 🎪 Événements

**Q8. Comment créer un événement ?**  
Voir **Tutoriel : Créer et gérer un événement** (`docs/formation/tutoriel-creer-evenement.md`). En résumé : `/evenements/nouveau` → Nom, Date, Capacité (optionnelle) → Créer → compléter fiche (Lieu, Artistes, Statut, Diffusion).

**Q9. À quoi sert le champ « Capacité » ?**  
Jauge de billetterie. Si renseignée → **anti-surreservation** active : au-delà de la capacité, les billets basculent en **Liste d'attente** (rang auto). Seuil d'alerte 85 % → notification gestionnaire.

**Q10. Comment publier mon événement sur le site public ?**  
Option **Portfolio vitrine** (payante, 10 €/mois) requise. Si active : événements `statut ≠ annule` + `archive = false` + date ≥ aujourd'hui → visibles sur `/vitrine/evenements`. Sans option → 404.

**Q11. Qu'est-ce que l'indicateur de diffusion ?**  
Checklist par plateforme (HelloAsso, Google Calendar, OpenAgenda, JDS, Infolocale, COZE, Linktree + Presse/Affichage). Badge coloré sur la fiche événement et dans `/pilotage`. « Communication lancée » passe auto à Oui quand tout est « Complète » (sauf si forcé).

---

## 🎟️ Billetterie

**Q12. Comment vendre un billet au guichet ?**  
`/billets/nouveau` → Événement, Contact (optionnel), Prix, Source → Enregistrer. Statut auto : Confirmé ou Liste d'attente selon jauge.

**Q13. Un billet en liste d'attente peut-il devenir confirmé ?**  
Oui. Si un billet **Confirmé** est annulé → le 1er de la liste d'attente (plus petit rang) est **promu automatiquement** en Confirmé. Notification push envoyée.

**Q14. Comment scanner les billets à l'entrée ?**  
`/billets/scan` (nécessite droit `billets:ecriture` + caméra autorisée — `administrateur`, `gestionnaire` ; `mc` a seulement `billets:lecture` et ne peut pas scanner). 1 scan = horodatage + user ID. Billet déjà scanné / annulé / liste d'attente → refus.

**Q15. Y a-t-il une billetterie en ligne (Stripe) ?**  
**Oui, implémenté** : routes publiques `/api/public/billetterie/[evenementId]/checkout` + `/api/public/dons/checkout` (pattern cotisations, carte+SEPA, anti-surréservation atomique, webhook étendu, 503 si Stripe absent). **Avertissement** : clés réelles non testées — vérifier en mode test Stripe avant prod.

---

## 💳 Paiements & Facturation

**Q16. Comment enregistrer un paiement artiste (cachet) ?**  
Voir **Tutoriel : Paiement artiste** (`docs/formation/tutoriel-paiement-artiste.md`). `/paiements/nouveau` → Événement, Artiste, Rôle, Montant saisi, Référence facture, Facture reçue, Date versement.

**Q17. Comment générer un lien de paiement Stripe pour une cotisation ?**  
Fiche cotisation (`/cotisations/[id]`) → bouton **Générer le lien** → URL Stripe Checkout (montant = cotisation, metadata `cotisationId`). Partager à l'adhérent. Webhook `checkout.session.completed` → `datePaiement` mise à jour auto.

**Q18. Les paiements artistes apparaissent-ils dans l'export FEC ?**  
Pas automatiquement. Créez un **Mouvement** (`/mouvements/nouveau`) sens « sortie », poste « Cachets artistes », compte métier (ex. 627100), compte trésorerie (512000), `pieceDate` = date versement.

**Q19. Quels sont les plafonds contacts / emails ?**  
Palier **Essentiel** : `PLAFOND_CONTACTS_EMAIL=150` contacts avec email max. Au-delà → message d'upgrade (pas de file d'attente). Paliers Pro/Custom : limite supérieure ou illimitée (BYOK Brevo).

---

## 🛡️ Données & RGPD

**Q20. Comment exercer le droit à l'effacement (art. 17) ?**  
`POST /api/contacts/[id]/anonymiser` (droit `contacts:ecriture`). Efface : **nom, email, téléphone, adresse**. L'ID et les liaisons (adhérents, billets, paiements) restent intacts → intégrité comptable préservée (conservation légale 10 ans).

**Q21. Comment récupérer mes données (art. 20) ?**  
`GET /api/contacts/[id]/export` → JSON avec toutes les infos du contact (dont adresse).

**Q22. Le consentement email est-il pré-coché ?**  
**Non** (RGPD : case décochée par défaut). Champ `accepteEmails` sur Contact, `dateConsentement` horodatée si cochée.

**Q23. Les données sont-elles isolées entre clients ?**  
Oui. **Un conteneur + une base Postgres dédiés par client** (y compris palier gratuit). Isolation par infrastructure, pas par filtre applicatif → zéro risque de fuite inter-clients.

---

## 🌐 Vitrine & Pages publiques

**Q24. Comment publier une actualité sur le site public ?**  
Voir **Tutoriel : Vitrine & Pages publiques** (`docs/formation/tutoriel-vitrine-pages-publiques.md`). `/pages-publiques/nouveau` → Titre, Date, Contenu (syntaxe `**gras**`, `*italique*`, `- liste`), Photos (upload ou URL), Publiée → Créer. Visible sur `/vitrine`.

**Q25. Quelle est la syntaxe du contenu riche ?**  
**Minimale & sécurisée** : `**gras**`, `*italique*`, paragraphes (ligne vide), listes `- `. **Tout échappé** avant rendu → aucune injection HTML/JS possible.

**Q26. Combien de pages / photos puis-je publier ?**  
Dépend du palier (injecté à l'installation) : `PLAFOND_PAGES_PUBLIQUES` (nb, défaut illimité), `PAGES_PUBLIQUES_MAX_PHOTOS` (par page, défaut 1), `PAGES_PUBLIQUES_MAX_MO` (taille, 1 Mo gratuit).

**Q27. Mes pages expirent-elles ?**  
**Palier gratuit seulement** : `PAGES_PUBLIQUES_EXPIRATION_JOURS=365` (1 an). Passé ce délai → masquées sur `/vitrine`. Bouton **Renouveler** dans la fiche (gratuit ou 5 € Stripe selon config).

**Q28. Comment intégrer mes actualités sur mon site WordPress/Wix ?**  
Copiez le code `<iframe>` affiché dans **Pages publiques** → section « Encadré intégrable » : `<iframe src="https://<domaine>/widget" …></iframe>`. Seule page autorisée en iframe (`X-Frame-Options: DENY` ailleurs).

**Q29. La vitrine est-elle traduite automatiquement ?**  
Oui, si `DEEPL_API_KEY` + `VITRINE_LANGUES_CIBLES` (ex. `en,de`) configurés. Cron nuit (3h) traduit titres/contenus pages + infos vitrine. Sélecteur langue (FR + cibles) sur chaque page publique (`?lang=xx`). Noms d'événements **non traduits** (noms propres).

---

## 📝 Documents & Signature

**Q30. Quels types de documents puis-je stocker ?**  
Facture, Attestation, Contrat, Convention, Devis, Relevé bancaire, Correspondance, Justificatif, Autre. Fichiers : PDF, JPEG, PNG (max selon palier `PLAFOND_DOCUMENTS_MO` / `NOMBRE`).

**Q31. Comment envoyer un document en signature électronique ?**  
Fiche document (`/documents/[id]`) → bouton « Préparer pour la signature » → statut `brouillon` → ajouter signataires (email, nom complet, **ancre exacte du champ dans le PDF**) → « Envoyer en signature ». Fournisseur : **UniversalSign** (clé API requise, optionnelle).

**Q32. La signature a-t-elle valeur légale ?**  
UniversalSign fournit un certificat de signature horodaté, conforme eIDAS (niveau avancé/qualifié selon config). Vérifiez vos obligations sectorielles.

---

## ❓ Questionnaires

**Q33. Comment créer un questionnaire de satisfaction post-événement ?**  
Voir **Tutoriel : Questionnaires** (`docs/formation/tutoriel-questionnaires.md`). `/questionnaires/nouveau` → Modèle « Gestionnaire de satisfaction » → adapter questions → `publie` + `accesPublic` → partager `/repondre/[id]`.

**Q34. Qui peut voir les statistiques ?**  
`administrateur`, `gestionnaire`, `mc` (depuis l'éditeur) + **rôle `pilotage`** (stats seulement, aucun autre accès). Jamais de croisement coordonnées × réponses.

**Q35. Les réponses sont-elles anonymes ?**  
Par défaut **oui**. Nom/email facultatifs, demandés une fois par soumission, non croisés dans les stats.

---

## 💾 Sauvegarde & Sécurité

**Q36. Y a-t-il des sauvegardes automatiques ?**  
Oui, **quotidiennes à 2h** (service Docker `sauvegarde`, `crond` Alpine) : `pg_dump` (format custom) + `tar` volumes (uploads, documents, chatter) → chiffrement **age** (clé publique seule) → envoi S3 compatible (OVH, Scaleway, Backblaze, AWS…). Variables requises : `SAUVEGARDE_AGE_CLE_PUBLIQUE`, `SAUVEGARDE_S3_*`. Sans variables → ne fait rien (pas d'erreur).

**Q37. Comment restaurer une sauvegarde ?**  
Récupérer le fichier `.dump.age` sur le bucket S3 → déchiffrer avec la **clé privée age** (gardée hors conteneur, ex. coffre association) → `pg_restore` + décompresser volumes. **Pas de script de restauration auto** (décision volontaire).

**Q38. Les mots de passe sont-ils bien protégés ?**  
Hash **bcrypt** (coût 12) + sel unique. Jeton session HMAC 12h. **Limiteur = Postgres `rate_limit_counters`** (migration 0035, API async, multi-instance, fail-open si DB indispo) — remplace l'ancien limiteur en mémoire.

**Q39. Le badge « Fait avec MIDAS ERP » est-il obligatoire ?**  
Oui sur palier **Gratuit/Essentiel**. Masquable sur **Pro/Custom** via `MASQUER_BADGE_MIDASERP=true`.

---

## 🔧 Dépannage de base

**Q40. « Impossible de créer… » / erreur 400 à l'enregistrement.**  
Vérifiez : champs obligatoires remplis, formats (date AAAA-MM-JJ, nombre step 0.01), plafonds non atteints (contacts, pages, documents), variables d'env configurées (Stripe, Brevo, DeepL…).

**Q41. La caméra ne s'active pas sur `/billets/scan`.**  
HTTPS requis en prod. Autoriser la caméra pour le domaine dans le navigateur. `next.config.ts` n'autorise `camera` que sur cette route.

**Q42. Les notifications push n'arrivent pas.**  
Vérifier : `NEXT_PUBLIC_VAPID_CLE_PUBLIQUE` configurée, abonnement push actif dans `/notifications` (section « Préférences »), navigateur autorise les notifications.

**Q43. Le webhook Stripe ne met pas à jour la cotisation / le renouvellement.**  
Vérifier : `STRIPE_WEBHOOK_SECRET` correspond à celui du Dashboard Stripe, URL webhook = `https://<domaine>/api/stripe/webhook`, événement `checkout.session.completed` activé. Logs Stripe → « Delivery attempts ».

**Q44. Erreur 403 / 401 sur une page alors que je suis connecté.**  
Votre rôle n'a pas le droit requis sur la table (MATRICE). Demandez à un admin de vérifier votre rôle ou d'ajouter le droit (si rôle personnalisé futur).

**Q45. La traduction DeepL ne s'applique pas.**  
Variables `DEEPL_API_KEY` + `VITRINE_LANGUES_CIBLES` manquantes OU cron non exécuté (3h). Relancer manuel : `npx tsx scripts/traduire-vitrine.ts`. Clé DeepL non testée en dev — vérifier en mode test avant prod.

---

## 📚 Pour aller plus loin

| Ressource | Contenu |
|-----------|---------|
| `README.md` | Architecture, décisions D12–D25, limites connues |
| `docs/guide-livraison-demo.md` | Parcours démo complet, provisionnement client |
| `docs/formation/tutoriel-creer-evenement.md` | Événement pas-à-pas |
| `docs/formation/tutoriel-billetterie.md` | Billetterie, liste d'attente, scan |
| `docs/formation/tutoriel-adhesion-cotisation.md` | Adhérents, cotisations, lien Stripe |
| `docs/formation/tutoriel-paiement-artiste.md` | Paiements artistes, cycle facture/versement |
| `docs/formation/tutoriel-vitrine-pages-publiques.md` | Pages publiques, portfolio, widget, traduction |
| `docs/formation/tutoriel-questionnaires.md` | Questionnaires, modèles, stats, rôle pilotage |
| `AGENTS.md` | Conventions code, commandes, règles coordination |