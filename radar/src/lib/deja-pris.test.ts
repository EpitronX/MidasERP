import { describe, it, expect } from "vitest";
import { calculerAlerteDejaPris } from "./deja-pris";

// Scénario 1 : un lieu de Vandœuvre-lès-Nancy a une résidence portée par un
// club de Nancy. Un autre club saisit ce lieu pour une date voisine :
// l'alerte "déjà pris" doit s'afficher avant toute prise de contact.
describe("calculerAlerteDejaPris (scénario 1)", () => {
  const lieuVandoeuvre = { latitude: 48.6559, longitude: 6.1472 };

  it("signale la résidence existante d'une autre structure sur le même lieu", () => {
    const alerte = calculerAlerteDejaPris({
      date: "2027-01-21",
      latitude: lieuVandoeuvre.latitude,
      longitude: lieuVandoeuvre.longitude,
      structureIdDemandeuse: "club-metz",
      residencesDuLieu: [
        {
          id: "res-1",
          lieuNom: "Salle des fêtes de Vandœuvre",
          structureNom: "Club de Nancy",
          jourRecurrent: 2,
          structureId: "club-nancy",
        },
      ],
      evenementsCandidats: [],
    });

    expect(alerte.residences).toHaveLength(1);
    expect(alerte.residences[0].structureNom).toBe("Club de Nancy");
  });

  it("ne signale pas la propre résidence de la structure qui saisit", () => {
    const alerte = calculerAlerteDejaPris({
      date: "2027-01-21",
      latitude: lieuVandoeuvre.latitude,
      longitude: lieuVandoeuvre.longitude,
      structureIdDemandeuse: "club-nancy",
      residencesDuLieu: [
        {
          id: "res-1",
          lieuNom: "Salle des fêtes de Vandœuvre",
          structureNom: "Club de Nancy",
          jourRecurrent: 2,
          structureId: "club-nancy",
        },
      ],
      evenementsCandidats: [],
    });

    expect(alerte.residences).toHaveLength(0);
  });

  it("signale les dates d'autres structures à moins de 14 jours dans le rayon", () => {
    const alerte = calculerAlerteDejaPris({
      date: "2027-01-21",
      latitude: lieuVandoeuvre.latitude,
      longitude: lieuVandoeuvre.longitude,
      structureIdDemandeuse: "club-metz",
      residencesDuLieu: [],
      evenementsCandidats: [
        {
          id: "evt-1",
          titre: "Gala Nancy",
          date: "2027-01-25", // 4 jours plus tard
          structureNom: "Club de Nancy",
          lieuNom: "Salle proche",
          latitude: lieuVandoeuvre.latitude + 0.01,
          longitude: lieuVandoeuvre.longitude + 0.01,
          structureId: "club-nancy",
        },
        {
          id: "evt-2",
          titre: "Gala lointain dans le temps",
          date: "2027-03-01", // trop loin dans le temps
          structureNom: "Club de Nancy",
          lieuNom: "Salle proche",
          latitude: lieuVandoeuvre.latitude,
          longitude: lieuVandoeuvre.longitude,
          structureId: "club-nancy",
        },
        {
          id: "evt-3",
          titre: "Gala trop loin géographiquement",
          date: "2027-01-22",
          structureNom: "Club lointain",
          lieuNom: "Salle lointaine",
          latitude: 43.6,
          longitude: 1.4,
          structureId: "club-toulouse",
        },
      ],
      rayonMetres: 30000,
    });

    expect(alerte.evenementsVoisins).toHaveLength(1);
    expect(alerte.evenementsVoisins[0].id).toBe("evt-1");
  });
});
