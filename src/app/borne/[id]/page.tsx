"use client";

import { use, useCallback, useEffect, useRef, useState } from "react";

const DELAI_INACTIVITE_MS = 30_000;

type Deverrouille = {
  nom: string;
  autoriseAdhesion: boolean;
  autoriseEmargement: boolean;
  autoriseBilletterie: boolean;
};

// Borne tactile verrouillée (choix D2 : un code PIN propre à CETTE
// tablette). Remise à zéro automatique après 30 secondes d'inactivité,
// conformément à la demande : redevient un simple pavé PIN sans qu'aucune
// action ne reste affichée.
//
// Les boutons ci-dessous renvoient vers les écrans habituels de l'ERP, qui
// restent protégés par la connexion normale d'un bénévole : faire de cette
// borne un poste d'écriture entièrement autonome (sans aucune connexion)
// demande des routes d'API dédiées, hors du périmètre de cette itération.
export default function BornePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [pin, setPin] = useState("");
  const [deverrouille, setDeverrouille] = useState<Deverrouille | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const minuteur = useRef<ReturnType<typeof setTimeout> | null>(null);

  const verrouiller = useCallback(() => {
    setDeverrouille(null);
    setPin("");
  }, []);

  const reprogrammerVerrouillage = useCallback(() => {
    if (minuteur.current) clearTimeout(minuteur.current);
    minuteur.current = setTimeout(verrouiller, DELAI_INACTIVITE_MS);
  }, [verrouiller]);

  useEffect(() => {
    if (!deverrouille) return;
    reprogrammerVerrouillage();
    const evenements = ["mousemove", "keydown", "touchstart", "click"];
    evenements.forEach((e) => window.addEventListener(e, reprogrammerVerrouillage));
    return () => {
      evenements.forEach((e) =>
        window.removeEventListener(e, reprogrammerVerrouillage),
      );
      if (minuteur.current) clearTimeout(minuteur.current);
    };
  }, [deverrouille, reprogrammerVerrouillage]);

  async function valider() {
    setErreur(null);
    const response = await fetch(`/api/bornes-kiosque/${id}/deverrouiller`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin }),
    });
    if (!response.ok) {
      setErreur("Code PIN invalide.");
      setPin("");
      return;
    }
    setDeverrouille(await response.json());
  }

  if (!deverrouille) {
    return (
      <main style={{ textAlign: "center", paddingTop: "4rem" }}>
        <h1>Borne MIDAS</h1>
        <p>Saisissez le code PIN de cette borne</p>
        <input
          type="password"
          inputMode="numeric"
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          style={{ fontSize: "2rem", textAlign: "center", width: "10rem" }}
          autoFocus
        />
        <div>
          <button onClick={valider} style={{ fontSize: "1.5rem" }}>
            Valider
          </button>
        </div>
        {erreur && <p role="alert">{erreur}</p>}
      </main>
    );
  }

  return (
    <main style={{ textAlign: "center", paddingTop: "4rem" }}>
      <h1>{deverrouille.nom}</h1>
      <p>Choisissez une opération</p>
      <div style={{ display: "flex", flexDirection: "column", gap: "1rem", alignItems: "center" }}>
        {deverrouille.autoriseAdhesion && (
          <a href="/adherents/nouveau">Nouvelle adhésion</a>
        )}
        {deverrouille.autoriseEmargement && (
          <a href="/billets/scan">Émargement (scan billet)</a>
        )}
        {deverrouille.autoriseBilletterie && (
          <a href="/billets/nouveau">Achat de billet</a>
        )}
      </div>
      <p>
        <button onClick={verrouiller}>Verrouiller maintenant</button>
      </p>
    </main>
  );
}
