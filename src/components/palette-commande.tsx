"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";

export type ItemPaletteCommande = { href: string; libelle: string };

/**
 * Palette de recherche globale (Ctrl/Cmd+K) : navigue au clavier vers
 * n'importe quelle section déjà visible dans la barre de navigation, sans
 * dupliquer son filtrage par rôle (les items reçus sont déjà filtrés par
 * BarreNavigation, voir estAutorise).
 */
export default function PaletteCommande({
  items,
}: {
  items: ItemPaletteCommande[];
}) {
  const [ouverte, setOuverte] = useState(false);
  const router = useRouter();

  useEffect(() => {
    function surTouche(evenement: KeyboardEvent) {
      const toucheK = evenement.key === "k" || evenement.key === "K";
      if (toucheK && (evenement.metaKey || evenement.ctrlKey)) {
        evenement.preventDefault();
        setOuverte((valeur) => !valeur);
      }
      if (evenement.key === "Escape") {
        setOuverte(false);
      }
    }
    document.addEventListener("keydown", surTouche);
    return () => document.removeEventListener("keydown", surTouche);
  }, []);

  if (!ouverte) return null;

  return (
    <div
      className="palette-commande__fond"
      onClick={() => setOuverte(false)}
      role="presentation"
    >
      <div
        className="palette-commande__fenetre"
        onClick={(e) => e.stopPropagation()}
      >
        <Command label="Recherche globale">
          <Command.Input
            autoFocus
            placeholder="Aller à... (événements, billets, contacts...)"
          />
          <Command.List>
            <Command.Empty>Aucun résultat.</Command.Empty>
            {items.map((item) => (
              <Command.Item
                key={item.href}
                value={item.libelle}
                onSelect={() => {
                  setOuverte(false);
                  router.push(item.href);
                }}
              >
                {item.libelle}
              </Command.Item>
            ))}
          </Command.List>
        </Command>
      </div>
    </div>
  );
}
