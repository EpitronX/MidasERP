"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";

type Entite = {
  id: string;
  nom: string;
  formeJuridique: string | null;
  siret: string | null;
  adresseLigne1: string | null;
  adresseLigne2: string | null;
  codePostal: string | null;
  ville: string | null;
  pays: string;
  tvaIntracommunautaire: string | null;
  telephone: string | null;
  email: string | null;
  siteWeb: string | null;
  deviseReference: string;
  onboardingTermineLe: string | Date | null;
};

type TauxTva = {
  id: string;
  libelle: string;
  taux: string | number;
  parDefaut: boolean;
  actif: boolean;
};

type ErreursEntite = Partial<Record<keyof FormEntite, string>>;

type FormEntite = {
  nom: string;
  formeJuridique: string;
  siret: string;
  adresseLigne1: string;
  adresseLigne2: string;
  codePostal: string;
  ville: string;
  pays: string;
  tvaIntracommunautaire: string;
  telephone: string;
  email: string;
  siteWeb: string;
  deviseReference: string;
};

type TypeImport = "contacts" | "materiel" | "tresorerie";

type LigneContact = { nom: string; email: string; telephone: string; estAdherent: boolean; dateAdhesion: string };
type LigneMateriel = { nom: string; etat: string; localisation: string };
type LigneTresorerie = { date: string; montant: string; libelle: string };

function formDepuisEntite(entite: Entite | null): FormEntite {
  return {
    nom: entite?.nom ?? "",
    formeJuridique: entite?.formeJuridique ?? "",
    siret: entite?.siret ?? "",
    adresseLigne1: entite?.adresseLigne1 ?? "",
    adresseLigne2: entite?.adresseLigne2 ?? "",
    codePostal: entite?.codePostal ?? "",
    ville: entite?.ville ?? "",
    pays: entite?.pays ?? "France",
    tvaIntracommunautaire: entite?.tvaIntracommunautaire ?? "",
    telephone: entite?.telephone ?? "",
    email: entite?.email ?? "",
    siteWeb: entite?.siteWeb ?? "",
    deviseReference: entite?.deviseReference ?? "EUR",
  };
}

function validerEntite(f: FormEntite): ErreursEntite {
  const erreurs: ErreursEntite = {};
  if (!f.nom.trim()) erreurs.nom = "Le nom est requis.";
  else if (f.nom.trim().length > 200) erreurs.nom = "200 caractères maximum.";
  if (f.formeJuridique.trim().length > 100) erreurs.formeJuridique = "100 caractères maximum.";
  if (f.siret.trim().length > 20) erreurs.siret = "20 caractères maximum.";
  if (f.adresseLigne1.trim().length > 200) erreurs.adresseLigne1 = "200 caractères maximum.";
  if (f.adresseLigne2.trim().length > 200) erreurs.adresseLigne2 = "200 caractères maximum.";
  if (f.codePostal.trim().length > 20) erreurs.codePostal = "20 caractères maximum.";
  if (f.ville.trim().length > 200) erreurs.ville = "200 caractères maximum.";
  if (f.pays.trim().length > 100) erreurs.pays = "100 caractères maximum.";
  if (f.tvaIntracommunautaire.trim().length > 30) erreurs.tvaIntracommunautaire = "30 caractères maximum.";
  if (f.telephone.trim().length > 50) erreurs.telephone = "50 caractères maximum.";
  if (f.email.trim()) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) erreurs.email = "Adresse e-mail invalide.";
  }
  if (f.siteWeb.trim()) {
    try {
      new URL(f.siteWeb.trim());
    } catch {
      erreurs.siteWeb = "URL invalide (ex. https://exemple.fr).";
    }
  }
  const devise = f.deviseReference.trim();
  if (devise && devise.length !== 3) erreurs.deviseReference = "Code devise ISO à 3 lettres (ex. EUR).";
  return erreurs;
}

function messageErreurHttp(corps: unknown, repli: string): string {
  if (corps && typeof corps === "object" && "error" in corps) {
    const e = (corps as { error?: unknown }).error;
    if (typeof e === "string" && e.trim()) return e;
  }
  return repli;
}

function formaterTaux(valeur: string | number): string {
  const n = typeof valeur === "number" ? valeur : Number(valeur);
  if (Number.isNaN(n)) return String(valeur);
  return String(n);
}

export default function ConfigurationInitialeForm({
  entiteInitiale,
  tauxInitiaux,
}: {
  entiteInitiale: Entite | null;
  tauxInitiaux: TauxTva[];
}) {
  const router = useRouter();

  const [entite, setEntite] = useState<FormEntite>(formDepuisEntite(entiteInitiale));
  const [erreursEntite, setErreursEntite] = useState<ErreursEntite>({});
  const [entiteEnCours, setEntiteEnCours] = useState(false);
  const [entiteMessage, setEntiteMessage] = useState<string | null>(null);
  const [entiteErreur, setEntiteErreur] = useState<string | null>(null);
  const [entiteEnregistree, setEntiteEnregistree] = useState<boolean>(entiteInitiale !== null);
  const [onboardingTermineLe, setOnboardingTermineLe] = useState<string | Date | null>(
    entiteInitiale?.onboardingTermineLe ?? null,
  );

  const [taux, setTaux] = useState<TauxTva[]>(tauxInitiaux);
  const [nouveauTaux, setNouveauTaux] = useState({ libelle: "", taux: "", parDefaut: false, actif: true });
  const [tauxErreur, setTauxErreur] = useState<string | null>(null);
  const [tauxChampErreurs, setTauxChampErreurs] = useState<{ libelle?: string; taux?: string }>({});
  const [tauxMessage, setTauxMessage] = useState<string | null>(null);
  const [tauxEnCours, setTauxEnCours] = useState(false);

  const [typeImport, setTypeImport] = useState<TypeImport>("contacts");
  const [lignesContacts, setLignesContacts] = useState<LigneContact[]>([
    { nom: "", email: "", telephone: "", estAdherent: false, dateAdhesion: "" },
  ]);
  const [lignesMateriel, setLignesMateriel] = useState<LigneMateriel[]>([
    { nom: "", etat: "", localisation: "" },
  ]);
  const [lignesTresorerie, setLignesTresorerie] = useState<LigneTresorerie[]>([
    { date: "", montant: "", libelle: "" },
  ]);
  const [importEnCours, setImportEnCours] = useState(false);
  const [importErreur, setImportErreur] = useState<string | null>(null);
  const [importResultat, setImportResultat] = useState<string | null>(null);

  const [terminerEnCours, setTerminerEnCours] = useState(false);
  const [terminerErreur, setTerminerErreur] = useState<string | null>(null);

  function majEntite<K extends keyof FormEntite>(champ: K, valeur: FormEntite[K]) {
    setEntite((prev) => ({ ...prev, [champ]: valeur }));
    setErreursEntite((prev) => {
      if (!prev[champ]) return prev;
      const suivant = { ...prev };
      delete suivant[champ];
      return suivant;
    });
    setEntiteMessage(null);
    setEntiteErreur(null);
  }

  function validerChampEntite(champ: keyof FormEntite) {
    const erreurs = validerEntite(entite);
    setErreursEntite((prev) => {
      const suivant = { ...prev };
      if (erreurs[champ]) suivant[champ] = erreurs[champ];
      else delete suivant[champ];
      return suivant;
    });
  }

  async function enregistrerEntite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setEntiteMessage(null);
    setEntiteErreur(null);
    const erreurs = validerEntite(entite);
    setErreursEntite(erreurs);
    if (Object.keys(erreurs).length > 0) {
      setEntiteErreur("Veuillez corriger les champs signalés.");
      return;
    }

    setEntiteEnCours(true);
    try {
      const reponse = await fetch("/api/configuration-initiale/entite", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nom: entite.nom.trim(),
          formeJuridique: entite.formeJuridique.trim() || null,
          siret: entite.siret.trim() || null,
          adresseLigne1: entite.adresseLigne1.trim() || null,
          adresseLigne2: entite.adresseLigne2.trim() || null,
          codePostal: entite.codePostal.trim() || null,
          ville: entite.ville.trim() || null,
          pays: entite.pays.trim() || "France",
          tvaIntracommunautaire: entite.tvaIntracommunautaire.trim() || null,
          telephone: entite.telephone.trim() || null,
          email: entite.email.trim() || null,
          siteWeb: entite.siteWeb.trim() || null,
          deviseReference: entite.deviseReference.trim() || "EUR",
        }),
      });
      const corps = await reponse.json().catch(() => null);
      if (!reponse.ok) {
        setEntiteErreur(messageErreurHttp(corps, "Impossible d'enregistrer l'entité."));
        return;
      }
      setEntiteEnregistree(true);
      setEntiteMessage("Entité enregistrée.");
      router.refresh();
    } finally {
      setEntiteEnCours(false);
    }
  }

  async function ajouterTaux(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTauxErreur(null);
    setTauxMessage(null);
    const libelle = nouveauTaux.libelle.trim();
    const valeur = Number(nouveauTaux.taux);
    const errs: { libelle?: string; taux?: string } = {};
    if (!libelle) errs.libelle = "Le libellé du taux est requis.";
    if (nouveauTaux.taux.trim() === "" || Number.isNaN(valeur) || valeur < 0 || valeur > 100) {
      errs.taux = "Le taux doit être un nombre entre 0 et 100.";
    }
    setTauxChampErreurs(errs);
    if (Object.keys(errs).length > 0) {
      setTauxErreur("Veuillez corriger les champs signalés.");
      return;
    }

    setTauxEnCours(true);
    try {
      const reponse = await fetch("/api/configuration-initiale/taux-tva", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          libelle,
          taux: valeur,
          parDefaut: nouveauTaux.parDefaut,
          actif: nouveauTaux.actif,
        }),
      });
      const corps = await reponse.json().catch(() => null);
      if (!reponse.ok) {
        setTauxErreur(messageErreurHttp(corps, "Impossible d'ajouter le taux de TVA."));
        return;
      }
      const cree = corps as TauxTva;
      setTaux((prev) => [...prev, cree]);
      setNouveauTaux({ libelle: "", taux: "", parDefaut: false, actif: true });
      setTauxMessage("Taux de TVA ajouté.");
      router.refresh();
    } finally {
      setTauxEnCours(false);
    }
  }

  async function basculerActifTaux(t: TauxTva) {
    setTauxErreur(null);
    setTauxMessage(null);
    const reponse = await fetch(`/api/configuration-initiale/taux-tva/${t.id}`, {
      method: t.actif ? "DELETE" : "PATCH",
      headers: t.actif ? undefined : { "Content-Type": "application/json" },
      body: t.actif ? undefined : JSON.stringify({ actif: true }),
    });
    const corps = await reponse.json().catch(() => null);
    if (!reponse.ok) {
      setTauxErreur(messageErreurHttp(corps, "Impossible de modifier le taux de TVA."));
      return;
    }
    const maj = corps as TauxTva;
    setTaux((prev) => prev.map((x) => (x.id === maj.id ? maj : x)));
    setTauxMessage(t.actif ? "Taux désactivé." : "Taux réactivé.");
  }

  function lignesCourantes(): Record<string, unknown>[] {
    if (typeImport === "contacts") {
      return lignesContacts
        .filter((l) => l.nom.trim() || l.email.trim() || l.telephone.trim())
        .map((l) => ({
          nom: l.nom.trim(),
          email: l.email.trim() || null,
          telephone: l.telephone.trim() || null,
          estAdherent: l.estAdherent,
          dateAdhesion: l.dateAdhesion || null,
        }));
    }
    if (typeImport === "materiel") {
      return lignesMateriel
        .filter((l) => l.nom.trim() || l.etat.trim() || l.localisation.trim())
        .map((l) => ({
          nom: l.nom.trim(),
          etat: l.etat.trim() || null,
          localisation: l.localisation.trim() || null,
        }));
    }
    return lignesTresorerie
      .filter((l) => l.date.trim() || l.montant.trim() || l.libelle.trim())
      .map((l) => ({
        date: l.date,
        montant: l.montant === "" ? 0 : Number(l.montant),
        libelle: l.libelle.trim() || undefined,
      }));
  }

  async function lancerImport(dryRun: boolean) {
    setImportErreur(null);
    setImportResultat(null);
    const lignes = lignesCourantes();
    if (lignes.length === 0) {
      setImportErreur("Ajoutez au moins une ligne à importer.");
      return;
    }
    // Validation locale minimale pour éviter une perte de saisie sur erreur évidente.
    if (typeImport === "tresorerie") {
      const invalide = lignes.find((l) => typeof l.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(l.date));
      if (invalide) {
        setImportErreur("Chaque ligne de trésorerie doit avoir une date au format AAAA-MM-JJ.");
        return;
      }
      const montantInvalide = lignes.find((l) => typeof l.montant !== "number" || Number.isNaN(l.montant));
      if (montantInvalide) {
        setImportErreur("Chaque ligne de trésorerie doit avoir un montant numérique.");
        return;
      }
      const montantManquant = lignesTresorerie
        .filter((l) => l.date.trim() || l.montant.trim() || l.libelle.trim())
        .find((l) => l.montant.trim() === "");
      if (montantManquant) {
        setImportErreur("Chaque ligne de trésorerie doit avoir un montant (positif ou négatif).");
        return;
      }
    }

    setImportEnCours(true);
    try {
      const reponse = await fetch("/api/configuration-initiale/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: typeImport, dryRun, lignes }),
      });
      const corps = await reponse.json().catch(() => null);
      if (!reponse.ok) {
        setImportErreur(messageErreurHttp(corps, "Impossible de traiter l'import."));
        return;
      }
      const c = corps as {
        apercu?: boolean;
        nombreLignes?: number;
        nombreValides?: number;
        nombreErreurs?: number;
        nombreImportees?: number;
        erreurs?: Array<{ index: number; erreur: string }>;
      };
      if (c.apercu) {
        const details = c.erreurs && c.erreurs.length > 0
          ? " Détails : " + c.erreurs.map((e) => `ligne ${e.index + 1} (${e.erreur})`).join(" ; ")
          : "";
        setImportResultat(
          `Aperçu : ${c.nombreValides ?? 0} ligne(s) valide(s) sur ${c.nombreLignes ?? 0}, ${c.nombreErreurs ?? 0} erreur(s).${details}`,
        );
      } else {
        const details = c.erreurs && c.erreurs.length > 0
          ? " Lignes en erreur : " + c.erreurs.map((e) => `ligne ${e.index + 1} (${e.erreur})`).join(" ; ")
          : "";
        setImportResultat(
          `Import terminé : ${c.nombreImportees ?? 0} ligne(s) importée(s), ${c.nombreErreurs ?? 0} erreur(s).${details}`,
        );
        // On vide les lignes importées pour éviter un double import accidentel.
        if (typeImport === "contacts") setLignesContacts([{ nom: "", email: "", telephone: "", estAdherent: false, dateAdhesion: "" }]);
        if (typeImport === "materiel") setLignesMateriel([{ nom: "", etat: "", localisation: "" }]);
        if (typeImport === "tresorerie") setLignesTresorerie([{ date: "", montant: "", libelle: "" }]);
      }
    } finally {
      setImportEnCours(false);
    }
  }

  async function terminerConfiguration() {
    setTerminerErreur(null);
    if (!entiteEnregistree) {
      setTerminerErreur("Enregistrez d'abord l'entité juridique avant de terminer.");
      return;
    }
    setTerminerEnCours(true);
    try {
      const reponse = await fetch("/api/configuration-initiale/entite", { method: "POST" });
      const corps = await reponse.json().catch(() => null);
      if (!reponse.ok) {
        setTerminerErreur(messageErreurHttp(corps, "Impossible de terminer la configuration."));
        return;
      }
      const resultat = corps as { onboardingTermineLe?: string | null };
      setOnboardingTermineLe(resultat.onboardingTermineLe ?? new Date().toISOString());
      router.refresh();
    } finally {
      setTerminerEnCours(false);
    }
  }
  const dejaConfigure = onboardingTermineLe !== null;

  return (
    <div>
      {dejaConfigure ? (
        <p role="status">
          <strong>Configuration terminée.</strong> L&apos;assistant a déjà été validé
          {typeof onboardingTermineLe === "string" && onboardingTermineLe
            ? ` (le ${onboardingTermineLe.slice(0, 10)})`
            : ""}
          . Vous pouvez modifier les informations ci-dessous puis enregistrer à nouveau.
        </p>
      ) : (
        <p role="status">
          <strong>Configuration en cours.</strong> Renseignez l&apos;entité juridique, ajoutez vos taux de TVA,
          puis cliquez sur « Terminer la configuration ». L&apos;import des soldes d&apos;ouverture est facultatif.
        </p>
      )}

      <section aria-labelledby="titre-entite">
        <h2 id="titre-entite">1. Entité juridique</h2>
        <form onSubmit={enregistrerEntite} noValidate>
          <label>
            Nom de l&apos;entité *
            <input
              type="text"
              value={entite.nom}
              onChange={(e) => majEntite("nom", e.target.value)}
              onBlur={() => validerChampEntite("nom")}
              maxLength={200}
              required
              aria-invalid={Boolean(erreursEntite.nom)}
              aria-describedby={erreursEntite.nom ? "err-nom" : undefined}
            />
          </label>
          {erreursEntite.nom && <p id="err-nom" role="alert">{erreursEntite.nom}</p>}

          <label>
            Forme juridique
            <input
              type="text"
              value={entite.formeJuridique}
              onChange={(e) => majEntite("formeJuridique", e.target.value)}
              onBlur={() => validerChampEntite("formeJuridique")}
              maxLength={100}
              aria-invalid={Boolean(erreursEntite.formeJuridique)}
              aria-describedby={erreursEntite.formeJuridique ? "err-formeJuridique" : undefined}
            />
          </label>
          {erreursEntite.formeJuridique && <p id="err-formeJuridique" role="alert">{erreursEntite.formeJuridique}</p>}

          <label>
            SIRET
            <input
              type="text"
              value={entite.siret}
              onChange={(e) => majEntite("siret", e.target.value)}
              onBlur={() => validerChampEntite("siret")}
              maxLength={20}
              aria-invalid={Boolean(erreursEntite.siret)}
              aria-describedby={erreursEntite.siret ? "err-siret" : undefined}
            />
          </label>
          {erreursEntite.siret && <p id="err-siret" role="alert">{erreursEntite.siret}</p>}

          <label>
            Adresse (ligne 1)
            <input
              type="text"
              value={entite.adresseLigne1}
              onChange={(e) => majEntite("adresseLigne1", e.target.value)}
              onBlur={() => validerChampEntite("adresseLigne1")}
              maxLength={200}
              aria-invalid={Boolean(erreursEntite.adresseLigne1)}
              aria-describedby={erreursEntite.adresseLigne1 ? "err-adresseLigne1" : undefined}
            />
          </label>
          {erreursEntite.adresseLigne1 && <p id="err-adresseLigne1" role="alert">{erreursEntite.adresseLigne1}</p>}

          <label>
            Adresse (ligne 2)
            <input
              type="text"
              value={entite.adresseLigne2}
              onChange={(e) => majEntite("adresseLigne2", e.target.value)}
              onBlur={() => validerChampEntite("adresseLigne2")}
              maxLength={200}
              aria-invalid={Boolean(erreursEntite.adresseLigne2)}
              aria-describedby={erreursEntite.adresseLigne2 ? "err-adresseLigne2" : undefined}
            />
          </label>
          {erreursEntite.adresseLigne2 && <p id="err-adresseLigne2" role="alert">{erreursEntite.adresseLigne2}</p>}

          <label>
            Code postal
            <input
              type="text"
              value={entite.codePostal}
              onChange={(e) => majEntite("codePostal", e.target.value)}
              onBlur={() => validerChampEntite("codePostal")}
              maxLength={20}
              aria-invalid={Boolean(erreursEntite.codePostal)}
              aria-describedby={erreursEntite.codePostal ? "err-codePostal" : undefined}
            />
          </label>
          {erreursEntite.codePostal && <p id="err-codePostal" role="alert">{erreursEntite.codePostal}</p>}

          <label>
            Ville
            <input
              type="text"
              value={entite.ville}
              onChange={(e) => majEntite("ville", e.target.value)}
              onBlur={() => validerChampEntite("ville")}
              maxLength={200}
              aria-invalid={Boolean(erreursEntite.ville)}
              aria-describedby={erreursEntite.ville ? "err-ville" : undefined}
            />
          </label>
          {erreursEntite.ville && <p id="err-ville" role="alert">{erreursEntite.ville}</p>}

          <label>
            Pays
            <input
              type="text"
              value={entite.pays}
              onChange={(e) => majEntite("pays", e.target.value)}
              onBlur={() => validerChampEntite("pays")}
              maxLength={100}
              aria-invalid={Boolean(erreursEntite.pays)}
              aria-describedby={erreursEntite.pays ? "err-pays" : undefined}
            />
          </label>
          {erreursEntite.pays && <p id="err-pays" role="alert">{erreursEntite.pays}</p>}

          <label>
            TVA intracommunautaire
            <input
              type="text"
              value={entite.tvaIntracommunautaire}
              onChange={(e) => majEntite("tvaIntracommunautaire", e.target.value)}
              onBlur={() => validerChampEntite("tvaIntracommunautaire")}
              maxLength={30}
              aria-invalid={Boolean(erreursEntite.tvaIntracommunautaire)}
              aria-describedby={erreursEntite.tvaIntracommunautaire ? "err-tvaIntracommunautaire" : undefined}
            />
          </label>
          {erreursEntite.tvaIntracommunautaire && <p id="err-tvaIntracommunautaire" role="alert">{erreursEntite.tvaIntracommunautaire}</p>}

          <label>
            Téléphone
            <input
              type="text"
              value={entite.telephone}
              onChange={(e) => majEntite("telephone", e.target.value)}
              onBlur={() => validerChampEntite("telephone")}
              maxLength={50}
              aria-invalid={Boolean(erreursEntite.telephone)}
              aria-describedby={erreursEntite.telephone ? "err-telephone" : undefined}
            />
          </label>
          {erreursEntite.telephone && <p id="err-telephone" role="alert">{erreursEntite.telephone}</p>}

          <label>
            E-mail
            <input
              type="email"
              value={entite.email}
              onChange={(e) => majEntite("email", e.target.value)}
              onBlur={() => validerChampEntite("email")}
              maxLength={320}
              aria-invalid={Boolean(erreursEntite.email)}
              aria-describedby={erreursEntite.email ? "err-email" : undefined}
            />
          </label>
          {erreursEntite.email && <p id="err-email" role="alert">{erreursEntite.email}</p>}

          <label>
            Site web
            <input
              type="url"
              value={entite.siteWeb}
              onChange={(e) => majEntite("siteWeb", e.target.value)}
              onBlur={() => validerChampEntite("siteWeb")}
              maxLength={300}
              placeholder="https://..."
              aria-invalid={Boolean(erreursEntite.siteWeb)}
              aria-describedby={erreursEntite.siteWeb ? "err-siteWeb" : undefined}
            />
          </label>
          {erreursEntite.siteWeb && <p id="err-siteWeb" role="alert">{erreursEntite.siteWeb}</p>}

          <label>
            Devise de référence (ISO)
            <input
              type="text"
              value={entite.deviseReference}
              onChange={(e) => majEntite("deviseReference", e.target.value.toUpperCase())}
              onBlur={() => validerChampEntite("deviseReference")}
              maxLength={3}
              minLength={3}
              placeholder="EUR"
              aria-invalid={Boolean(erreursEntite.deviseReference)}
              aria-describedby={erreursEntite.deviseReference ? "err-deviseReference" : undefined}
            />
          </label>
          {erreursEntite.deviseReference && <p id="err-deviseReference" role="alert">{erreursEntite.deviseReference}</p>}

          {entiteErreur && <p role="alert">{entiteErreur}</p>}
          {entiteMessage && <p role="status">{entiteMessage}</p>}
          <button type="submit" disabled={entiteEnCours}>
            {entiteEnCours ? "Enregistrement..." : "Enregistrer l'entité"}
          </button>
        </form>
      </section>
      <section aria-labelledby="titre-tva">
        <h2 id="titre-tva">2. Taux de TVA</h2>
        <p>Ajoutez les taux de TVA utilisés par votre structure. Vous pourrez les modifier ou les désactiver plus tard.</p>

        {taux.length === 0 ? (
          <p>Aucun taux de TVA configuré pour le moment.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Libellé</th>
                <th>Taux (%)</th>
                <th>Par défaut</th>
                <th>Actif</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {taux.map((t) => (
                <tr key={t.id}>
                  <td>{t.libelle}</td>
                  <td>{formaterTaux(t.taux)}</td>
                  <td>{t.parDefaut ? "Oui" : "Non"}</td>
                  <td>{t.actif ? "Oui" : "Non"}</td>
                  <td>
                    <button type="button" onClick={() => void basculerActifTaux(t)}>
                      {t.actif ? "Désactiver" : "Réactiver"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <form onSubmit={ajouterTaux} noValidate>
          <h3>Ajouter un taux</h3>
          <label>
            Libellé *
            <input
              type="text"
              value={nouveauTaux.libelle}
              onChange={(e) => {
                const v = e.target.value;
                setNouveauTaux((p) => ({ ...p, libelle: v }));
                if (tauxChampErreurs.libelle) setTauxChampErreurs((p) => ({ ...p, libelle: undefined }));
              }}
              maxLength={100}
              required
              aria-invalid={Boolean(tauxChampErreurs.libelle)}
              aria-describedby={tauxChampErreurs.libelle ? "err-taux-libelle" : undefined}
            />
          </label>
          {tauxChampErreurs.libelle && <p id="err-taux-libelle" role="alert">{tauxChampErreurs.libelle}</p>}
          <label>
            Taux (%) *
            <input
              type="number"
              min="0"
              max="100"
              step="0.01"
              value={nouveauTaux.taux}
              onChange={(e) => {
                const v = e.target.value;
                setNouveauTaux((p) => ({ ...p, taux: v }));
                if (tauxChampErreurs.taux) setTauxChampErreurs((p) => ({ ...p, taux: undefined }));
              }}
              required
              aria-invalid={Boolean(tauxChampErreurs.taux)}
              aria-describedby={tauxChampErreurs.taux ? "err-taux-valeur" : undefined}
            />
          </label>
          {tauxChampErreurs.taux && <p id="err-taux-valeur" role="alert">{tauxChampErreurs.taux}</p>}
          <label>
            <input
              type="checkbox"
              checked={nouveauTaux.parDefaut}
              onChange={(e) => setNouveauTaux((p) => ({ ...p, parDefaut: e.target.checked }))}
            />
            Taux par défaut
          </label>
          <label>
            <input
              type="checkbox"
              checked={nouveauTaux.actif}
              onChange={(e) => setNouveauTaux((p) => ({ ...p, actif: e.target.checked }))}
            />
            Actif
          </label>
          {tauxErreur && <p role="alert">{tauxErreur}</p>}
          {tauxMessage && <p role="status">{tauxMessage}</p>}
          <button type="submit" disabled={tauxEnCours}>
            {tauxEnCours ? "Ajout..." : "Ajouter le taux"}
          </button>
        </form>
      </section>
      <section aria-labelledby="titre-import">
        <h2 id="titre-import">3. Import des soldes d&apos;ouverture (facultatif)</h2>
        <p>
          Importez vos données existantes en deux temps : un aperçu (validation sans écriture),
          puis l&apos;import réel. Vous pouvez relancer cette étape plus tard.
        </p>

        <label>
          Type de données
          <select
            value={typeImport}
            onChange={(e) => {
              setTypeImport(e.target.value as TypeImport);
              setImportErreur(null);
              setImportResultat(null);
            }}
          >
            <option value="contacts">Contacts / adhérents</option>
            <option value="materiel">Matériel (stock)</option>
            <option value="tresorerie">Trésorerie (soldes)</option>
          </select>
        </label>

        {typeImport === "contacts" && (
          <div>
            <h3>Lignes contacts</h3>
            {lignesContacts.map((ligne, index) => (
              <fieldset key={index}>
                <legend>Contact {index + 1}</legend>
                <label>
                  Nom *
                  <input
                    type="text"
                    value={ligne.nom}
                    onChange={(e) => {
                      const v = e.target.value;
                      setLignesContacts((prev) => prev.map((l, i) => (i === index ? { ...l, nom: v } : l)));
                    }}
                    maxLength={200}
                  />
                </label>
                <label>
                  E-mail
                  <input
                    type="email"
                    value={ligne.email}
                    onChange={(e) => {
                      const v = e.target.value;
                      setLignesContacts((prev) => prev.map((l, i) => (i === index ? { ...l, email: v } : l)));
                    }}
                  />
                </label>
                <label>
                  Téléphone
                  <input
                    type="text"
                    value={ligne.telephone}
                    onChange={(e) => {
                      const v = e.target.value;
                      setLignesContacts((prev) => prev.map((l, i) => (i === index ? { ...l, telephone: v } : l)));
                    }}
                    maxLength={50}
                  />
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={ligne.estAdherent}
                    onChange={(e) => {
                      const v = e.target.checked;
                      setLignesContacts((prev) => prev.map((l, i) => (i === index ? { ...l, estAdherent: v } : l)));
                    }}
                  />
                  Créer aussi comme adhérent
                </label>
                {ligne.estAdherent && (
                  <label>
                    Date d&apos;adhésion (AAAA-MM-JJ)
                    <input
                      type="date"
                      value={ligne.dateAdhesion}
                      onChange={(e) => {
                        const v = e.target.value;
                        setLignesContacts((prev) => prev.map((l, i) => (i === index ? { ...l, dateAdhesion: v } : l)));
                      }}
                    />
                  </label>
                )}
                <button
                  type="button"
                  onClick={() => setLignesContacts((prev) => (prev.length === 1 ? prev : prev.filter((_, i) => i !== index)))}
                  disabled={lignesContacts.length === 1}
                >
                  Retirer la ligne
                </button>
              </fieldset>
            ))}
            <button
              type="button"
              onClick={() =>
                setLignesContacts((prev) => [...prev, { nom: "", email: "", telephone: "", estAdherent: false, dateAdhesion: "" }])
              }
            >
              Ajouter une ligne contact
            </button>
          </div>
        )}

        {typeImport === "materiel" && (
          <div>
            <h3>Lignes matériel</h3>
            {lignesMateriel.map((ligne, index) => (
              <fieldset key={index}>
                <legend>Matériel {index + 1}</legend>
                <label>
                  Nom *
                  <input
                    type="text"
                    value={ligne.nom}
                    onChange={(e) => {
                      const v = e.target.value;
                      setLignesMateriel((prev) => prev.map((l, i) => (i === index ? { ...l, nom: v } : l)));
                    }}
                    maxLength={200}
                  />
                </label>
                <label>
                  État
                  <input
                    type="text"
                    value={ligne.etat}
                    onChange={(e) => {
                      const v = e.target.value;
                      setLignesMateriel((prev) => prev.map((l, i) => (i === index ? { ...l, etat: v } : l)));
                    }}
                    maxLength={200}
                  />
                </label>
                <label>
                  Localisation
                  <input
                    type="text"
                    value={ligne.localisation}
                    onChange={(e) => {
                      const v = e.target.value;
                      setLignesMateriel((prev) => prev.map((l, i) => (i === index ? { ...l, localisation: v } : l)));
                    }}
                    maxLength={200}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setLignesMateriel((prev) => (prev.length === 1 ? prev : prev.filter((_, i) => i !== index)))}
                  disabled={lignesMateriel.length === 1}
                >
                  Retirer la ligne
                </button>
              </fieldset>
            ))}
            <button
              type="button"
              onClick={() => setLignesMateriel((prev) => [...prev, { nom: "", etat: "", localisation: "" }])}
            >
              Ajouter une ligne matériel
            </button>
          </div>
        )}

        {typeImport === "tresorerie" && (
          <div>
            <h3>Lignes trésorerie</h3>
            {lignesTresorerie.map((ligne, index) => (
              <fieldset key={index}>
                <legend>Mouvement {index + 1}</legend>
                <label>
                  Date (AAAA-MM-JJ) *
                  <input
                    type="date"
                    value={ligne.date}
                    onChange={(e) => {
                      const v = e.target.value;
                      setLignesTresorerie((prev) => prev.map((l, i) => (i === index ? { ...l, date: v } : l)));
                    }}
                  />
                </label>
                <label>
                  Montant (positif = avoir, négatif = découvert) *
                  <input
                    type="number"
                    step="0.01"
                    value={ligne.montant}
                    onChange={(e) => {
                      const v = e.target.value;
                      setLignesTresorerie((prev) => prev.map((l, i) => (i === index ? { ...l, montant: v } : l)));
                    }}
                  />
                </label>
                <label>
                  Libellé
                  <input
                    type="text"
                    value={ligne.libelle}
                    onChange={(e) => {
                      const v = e.target.value;
                      setLignesTresorerie((prev) => prev.map((l, i) => (i === index ? { ...l, libelle: v } : l)));
                    }}
                    maxLength={200}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setLignesTresorerie((prev) => (prev.length === 1 ? prev : prev.filter((_, i) => i !== index)))}
                  disabled={lignesTresorerie.length === 1}
                >
                  Retirer la ligne
                </button>
              </fieldset>
            ))}
            <button
              type="button"
              onClick={() => setLignesTresorerie((prev) => [...prev, { date: "", montant: "", libelle: "" }])}
            >
              Ajouter une ligne trésorerie
            </button>
          </div>
        )}

        {importErreur && <p role="alert">{importErreur}</p>}
        {importResultat && <p role="status">{importResultat}</p>}
        <div>
          <button type="button" onClick={() => void lancerImport(true)} disabled={importEnCours}>
            {importEnCours ? "Traitement..." : "Aperçu (validation)"}
          </button>
          <button type="button" onClick={() => void lancerImport(false)} disabled={importEnCours}>
            {importEnCours ? "Traitement..." : "Importer les lignes valides"}
          </button>
        </div>
      </section>
      <section aria-labelledby="titre-fin">
        <h2 id="titre-fin">4. Terminer la configuration</h2>
        <p>
          Une fois l&apos;entité enregistrée (et les taux de TVA ajoutés si nécessaire), vous pouvez
          marquer l&apos;assistant comme terminé. L&apos;import des soldes reste disponible après.
        </p>
        <p>
          État actuel : {entiteEnregistree ? "entité enregistrée" : "entité non enregistrée"} ; {taux.length > 0 ? `${taux.length} taux de TVA` : "aucun taux de TVA"} ; {dejaConfigure ? "configuration terminée" : "configuration non terminée"}.
        </p>
        {terminerErreur && <p role="alert">{terminerErreur}</p>}
        <button type="button" onClick={() => void terminerConfiguration()} disabled={terminerEnCours}>
          {terminerEnCours ? "Validation..." : dejaConfigure ? "Revalider la configuration" : "Terminer la configuration"}
        </button>
      </section>
    </div>
  );
}