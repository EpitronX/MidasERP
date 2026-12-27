// Jeu de données fictif pour le bac à sable (démonstration/formation,
// choix D : client dédié, réinitialisé chaque nuit — voir
// src/scripts/reinitialiser-bac-a-sable.ts). Toutes les données ci-dessous
// sont inventées : aucun nom, email ou numéro de téléphone réel. Noms
// volontairement reconnaissables comme fictifs ("Démo", domaine
// exemple-sandbox.fr) pour qu'une donnée de ce jeu ne puisse jamais être
// confondue avec une donnée réelle si elle apparaissait ailleurs (export,
// capture d'écran...).
import { db } from "./index";
import { hasherMotDePasse } from "../lib/auth";
import {
  utilisateurs,
  lieux,
  artistes,
  contacts,
  evenements,
  evenementsArtistes,
  billets,
  paiements,
  mouvements,
  adherents,
  cotisations,
  financements,
  budget,
  materiel,
  echeances,
} from "./schema-metier";

const MOT_DE_PASSE_DEMO = "bac-a-sable-demo-1234";

export async function peuplerBacASable(): Promise<void> {
  const [admin] = await db
    .insert(utilisateurs)
    .values({
      nom: "Administrateur Démo",
      email: "admin@exemple-sandbox.fr",
      motDePasseHash: hasherMotDePasse(MOT_DE_PASSE_DEMO),
      role: "administrateur",
    })
    .returning();

  const [gestionnaire] = await db
    .insert(utilisateurs)
    .values({
      nom: "Gestionnaire Démo",
      email: "gestionnaire@exemple-sandbox.fr",
      motDePasseHash: hasherMotDePasse(MOT_DE_PASSE_DEMO),
      role: "gestionnaire",
    })
    .returning();

  const lieuxCrees = await db
    .insert(lieux)
    .values([
      {
        nom: "Salle Démo du Soleil Fictif",
        adresse: "1 rue de la Démonstration",
        ville: "Strasbourg (fictif)",
        capacite: 200,
        contact: "contact@exemple-sandbox.fr",
      },
      {
        nom: "Café-théâtre Démo des Tréteaux",
        adresse: "2 impasse de l'Exemple",
        ville: "Strasbourg (fictif)",
        capacite: 60,
        contact: "contact@exemple-sandbox.fr",
      },
    ])
    .returning();

  const artistesCrees = await db
    .insert(artistes)
    .values([
      { nom: "Compagnie Démo Un", email: "compagnie1@exemple-sandbox.fr", statutSocial: "intermittent" },
      { nom: "Artiste Démo Deux", email: "artiste2@exemple-sandbox.fr", statutSocial: "auto-entrepreneur" },
      { nom: "Collectif Démo Trois", email: "collectif3@exemple-sandbox.fr", statutSocial: "intermittent" },
    ])
    .returning();

  const contactsCrees = await db
    .insert(contacts)
    .values([
      { nom: "Contact Démo Un", email: "contact1@exemple-sandbox.fr", accepteEmails: true },
      { nom: "Contact Démo Deux", email: "contact2@exemple-sandbox.fr", accepteEmails: true },
      { nom: "Contact Démo Trois", email: "contact3@exemple-sandbox.fr", accepteEmails: false },
      { nom: "Contact Démo Quatre", email: "contact4@exemple-sandbox.fr", accepteEmails: true },
      { nom: "Contact Démo Cinq", email: "contact5@exemple-sandbox.fr", accepteEmails: true },
    ])
    .returning();

  const aujourdhui = new Date();
  const dansUnMois = new Date(aujourdhui);
  dansUnMois.setMonth(dansUnMois.getMonth() + 1);
  const ilYATroisMois = new Date(aujourdhui);
  ilYATroisMois.setMonth(ilYATroisMois.getMonth() - 3);

  const formatDate = (d: Date) => d.toISOString().slice(0, 10);

  const evenementsCrees = await db
    .insert(evenements)
    .values([
      {
        nom: "Soirée Démo de lancement",
        date: formatDate(dansUnMois),
        lieuId: lieuxCrees[0].id,
        statut: "prevu",
      },
      {
        nom: "Cabaret Démo passé",
        date: formatDate(ilYATroisMois),
        lieuId: lieuxCrees[1].id,
        statut: "termine",
      },
    ])
    .returning();

  await db.insert(evenementsArtistes).values([
    { evenementId: evenementsCrees[0].id, artisteId: artistesCrees[0].id },
    { evenementId: evenementsCrees[0].id, artisteId: artistesCrees[1].id },
    { evenementId: evenementsCrees[1].id, artisteId: artistesCrees[2].id },
  ]);

  await db.insert(billets).values([
    { evenementId: evenementsCrees[0].id, contactId: contactsCrees[0].id, prix: "15", source: "en_ligne" },
    { evenementId: evenementsCrees[0].id, contactId: contactsCrees[1].id, prix: "15", source: "sur_place" },
    { evenementId: evenementsCrees[1].id, contactId: contactsCrees[2].id, prix: "12", source: "en_ligne" },
  ]);

  await db.insert(paiements).values([
    {
      evenementId: evenementsCrees[1].id,
      artisteId: artistesCrees[2].id,
      role: "cachet",
      montantSaisi: "350",
      montantCalcule: "350",
      factureRecue: true,
      dateVersement: formatDate(ilYATroisMois),
    },
  ]);

  await db.insert(mouvements).values([
    {
      date: formatDate(ilYATroisMois),
      poste: "Billetterie (démo)",
      sens: "recette",
      montant: "960",
      compteNum: "706000",
      compteLib: "Prestations de services",
    },
    {
      date: formatDate(ilYATroisMois),
      poste: "Cachet artiste (démo)",
      sens: "depense",
      montant: "350",
      compteNum: "622600",
      compteLib: "Honoraires",
    },
  ]);

  const adherentsCrees = await db
    .insert(adherents)
    .values([
      { contactId: contactsCrees[3].id, dateAdhesion: formatDate(ilYATroisMois) },
      { contactId: contactsCrees[4].id, dateAdhesion: formatDate(ilYATroisMois) },
    ])
    .returning();

  await db.insert(cotisations).values([
    { adherentId: adherentsCrees[0].id, annee: aujourdhui.getFullYear(), montant: "20", datePaiement: formatDate(ilYATroisMois) },
    { adherentId: adherentsCrees[1].id, annee: aujourdhui.getFullYear(), montant: "20" },
  ]);

  await db.insert(financements).values([
    { organisme: "Collectivité Démo", montantDemande: "2000", montantObtenu: "1500", statut: "obtenu" },
  ]);

  await db.insert(budget).values([
    { annee: aujourdhui.getFullYear(), poste: "Billetterie (démo)", sens: "recette", montantPrevu: "5000" },
    { annee: aujourdhui.getFullYear(), poste: "Cachets (démo)", sens: "depense", montantPrevu: "3000" },
  ]);

  await db.insert(materiel).values([
    { nom: "Sono démo", etat: "bon", localisation: "Salle Démo du Soleil Fictif" },
    { nom: "Projecteurs démo (x4)", etat: "moyen", localisation: "Réserve démo" },
  ]);

  await db.insert(echeances).values([
    { libelle: "Renouvellement assurance (démo)", dateEcheance: formatDate(dansUnMois), montant: "400" },
  ]);

  console.log(
    `Bac à sable peuplé : administrateur "${admin.email}" et gestionnaire "${gestionnaire.email}", mot de passe "${MOT_DE_PASSE_DEMO}" (démonstration uniquement, jamais utilisé en production).`,
  );
}

if (import.meta.url === `file://${process.argv[1]}`) {
  peuplerBacASable()
    .then(() => process.exit(0))
    .catch((erreur) => {
      console.error(erreur);
      process.exit(1);
    });
}
