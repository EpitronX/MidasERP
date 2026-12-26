"use client";

import { useState } from "react";

type Cycle = "mensuel" | "annuel";
type Structure = "association" | "pme";

const TARIFS: Record<
  Structure,
  { essentiel: { mensuel: number; annuel: number }; pro: { mensuel: number; annuel: number } }
> = {
  association: {
    essentiel: { mensuel: 29, annuel: 290 },
    pro: { mensuel: 39, annuel: 390 },
  },
  pme: {
    essentiel: { mensuel: 49, annuel: 490 },
    pro: { mensuel: 65, annuel: 650 },
  },
};

function prixAffiche(cycle: Cycle, montantMensuel: number, montantAnnuel: number) {
  if (cycle === "mensuel") {
    return `${montantMensuel} €/mois`;
  }
  return `${montantAnnuel} €/an`;
}

export default function TarifsToggle() {
  const [structure, setStructure] = useState<Structure>("association");
  const [cycle, setCycle] = useState<Cycle>("mensuel");
  const grille = TARIFS[structure];

  return (
    <div className="lp-tarifs">
      <div className="lp-tarifs__reglages">
        <div className="lp-tarifs__segmente" role="group" aria-label="Type de structure">
          <button
            type="button"
            className={structure === "association" ? "lp-tarifs__segment lp-tarifs__segment--actif" : "lp-tarifs__segment"}
            onClick={() => setStructure("association")}
          >
            Association
          </button>
          <button
            type="button"
            className={structure === "pme" ? "lp-tarifs__segment lp-tarifs__segment--actif" : "lp-tarifs__segment"}
            onClick={() => setStructure("pme")}
          >
            Entreprise (PME)
          </button>
        </div>
        <div className="lp-tarifs__segmente" role="group" aria-label="Fréquence de facturation">
          <button
            type="button"
            className={cycle === "mensuel" ? "lp-tarifs__segment lp-tarifs__segment--actif" : "lp-tarifs__segment"}
            onClick={() => setCycle("mensuel")}
          >
            Mensuel
          </button>
          <button
            type="button"
            className={cycle === "annuel" ? "lp-tarifs__segment lp-tarifs__segment--actif" : "lp-tarifs__segment"}
            onClick={() => setCycle("annuel")}
          >
            Annuel (2 mois offerts)
          </button>
        </div>
      </div>

      <div className="lp-tarifs__grille">
        <article className="lp-tarifs__carte">
          <h3>Découverte</h3>
          <p className="lp-tarifs__prix">0 €</p>
          <p className="lp-tarifs__accroche">Pour démarrer sans engagement, avec des plafonds d&apos;usage.</p>
          <ul className="lp-tarifs__liste">
            <li>Les 16 modules métier de base</li>
            <li>Volumes (événements, contacts, envois) plafonnés</li>
            <li>Vitrine publique incluse</li>
          </ul>
          <a className="lp-bouton lp-bouton--secondaire" href="/login">
            Démarrer gratuitement
          </a>
        </article>

        <article className="lp-tarifs__carte lp-tarifs__carte--vedette">
          <p className="lp-tarifs__etiquette">Le plus choisi</p>
          <h3>Essentiel</h3>
          <p className="lp-tarifs__prix">
            {prixAffiche(cycle, grille.essentiel.mensuel, grille.essentiel.annuel)}
          </p>
          <p className="lp-tarifs__accroche">Pour une association qui gère sa saison au quotidien.</p>
          <ul className="lp-tarifs__liste">
            <li>Tout Découverte, plafonds relevés</li>
            <li>Répartition automatique des recettes</li>
            <li>Envoi d&apos;e-mails mutualisé inclus</li>
          </ul>
          <a className="lp-bouton lp-bouton--primaire" href="/login">
            Essayer gratuitement
          </a>
        </article>

        <article className="lp-tarifs__carte">
          <h3>Pro</h3>
          <p className="lp-tarifs__prix">
            {prixAffiche(cycle, grille.pro.mensuel, grille.pro.annuel)}
          </p>
          <p className="lp-tarifs__accroche">Pour une structure avec plusieurs lieux ou une activité soutenue.</p>
          <ul className="lp-tarifs__liste">
            <li>Tout Essentiel, sans plafond de contacts</li>
            <li>Option portfolio vitrine (+10 €/mois)</li>
            <li>Bandeau MIDAS ERP masquable sur la vitrine</li>
          </ul>
          <a className="lp-bouton lp-bouton--secondaire" href="/login">
            Essayer gratuitement
          </a>
        </article>

        <article className="lp-tarifs__carte">
          <h3>Custom</h3>
          <p className="lp-tarifs__prix">Sur devis</p>
          <p className="lp-tarifs__accroche">Pour un besoin spécifique : volumes, intégrations, accompagnement.</p>
          <ul className="lp-tarifs__liste">
            <li>Tarification adaptée à votre structure</li>
            <li>Accompagnement à la mise en place</li>
          </ul>
          <a className="lp-bouton lp-bouton--secondaire" href="#contact">
            Nous contacter
          </a>
        </article>
      </div>
    </div>
  );
}
