import { describe, it, expect } from "vitest";
import { parserIcs, genererFluxIcsPublic } from "./ics";

const FLUX_EXEMPLE = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Exemple//FR
BEGIN:VEVENT
UID:abc123@exemple.com
DTSTART:20270115T193000Z
SUMMARY:Soirée stand-up au Bretzel Comedy Club
URL:https://exemple.com/billet
END:VEVENT
BEGIN:VEVENT
UID:def456@exemple.com
DTSTART:20270120
SUMMARY:Gala d'improvisation
END:VEVENT
END:VCALENDAR`;

describe("parserIcs", () => {
  it("extrait les événements d'un flux ICS simple", () => {
    const evenements = parserIcs(FLUX_EXEMPLE);
    expect(evenements).toHaveLength(2);
    expect(evenements[0]).toMatchObject({
      uid: "abc123@exemple.com",
      titre: "Soirée stand-up au Bretzel Comedy Club",
      date: "2027-01-15",
      heureMinutes: 19 * 60 + 30,
      url: "https://exemple.com/billet",
    });
    expect(evenements[1].date).toBe("2027-01-20");
    expect(evenements[1].heureMinutes).toBeNull();
  });

  it("ignore un flux sans VEVENT sans lever d'erreur", () => {
    expect(parserIcs("BEGIN:VCALENDAR\nEND:VCALENDAR")).toEqual([]);
  });
});

describe("genererFluxIcsPublic", () => {
  it("ne contient que les champs de la liste blanche", () => {
    const flux = genererFluxIcsPublic([
      {
        id: "11111111-1111-1111-1111-111111111111",
        titre: "Soirée stand-up",
        date: "2027-01-15",
        heure: "20:00:00",
        lieuNom: "La Cab'Anne",
        ville: "Strasbourg",
        lienBilletterie: "https://exemple.com/billet",
      },
    ]);

    expect(flux).toContain("BEGIN:VCALENDAR");
    expect(flux).toContain("SUMMARY:Soirée stand-up");
    expect(flux).toContain("DTSTART:20270115T200000");
    expect(flux).toContain("LOCATION:La Cab'Anne\\, Strasbourg");
    expect(flux).toContain("URL:https://exemple.com/billet");
  });
});
