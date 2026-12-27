// Écriture d'une archive ZIP minimale (méthode "store", sans compression),
// pour éviter une dépendance externe pour un besoin simple : le bouton
// d'export complet de l'écran Paramètres (CSV par table). Pas adapté à de
// très gros volumes ; voir PR "versionnement API et export global" pour
// un export asynchrone avec stockage, à privilégier une fois fusionnée.
function crc32(donnees: Buffer): number {
  let crc = ~0;
  for (const octet of donnees) {
    crc ^= octet;
    for (let i = 0; i < 8; i++) {
      crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
  }
  return ~crc >>> 0;
}

function dosDateTime(date: Date): { heure: number; jour: number } {
  const heure =
    (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);
  const jour =
    ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  return { heure, jour };
}

export function creerZip(fichiers: { nom: string; contenu: string }[]): Buffer {
  const maintenant = dosDateTime(new Date());
  const partiesLocales: Buffer[] = [];
  const entreesCentrales: Buffer[] = [];
  let decalage = 0;

  for (const fichier of fichiers) {
    const donnees = Buffer.from(fichier.contenu, "utf-8");
    const nomBuffer = Buffer.from(fichier.nom, "utf-8");
    const crc = crc32(donnees);

    const enTeteLocal = Buffer.alloc(30);
    enTeteLocal.writeUInt32LE(0x04034b50, 0);
    enTeteLocal.writeUInt16LE(20, 4);
    enTeteLocal.writeUInt16LE(0, 6);
    enTeteLocal.writeUInt16LE(0, 8);
    enTeteLocal.writeUInt16LE(maintenant.heure, 10);
    enTeteLocal.writeUInt16LE(maintenant.jour, 12);
    enTeteLocal.writeUInt32LE(crc, 14);
    enTeteLocal.writeUInt32LE(donnees.length, 18);
    enTeteLocal.writeUInt32LE(donnees.length, 22);
    enTeteLocal.writeUInt16LE(nomBuffer.length, 26);
    enTeteLocal.writeUInt16LE(0, 28);

    partiesLocales.push(enTeteLocal, nomBuffer, donnees);

    const entreeCentrale = Buffer.alloc(46);
    entreeCentrale.writeUInt32LE(0x02014b50, 0);
    entreeCentrale.writeUInt16LE(20, 4);
    entreeCentrale.writeUInt16LE(20, 6);
    entreeCentrale.writeUInt16LE(0, 8);
    entreeCentrale.writeUInt16LE(0, 10);
    entreeCentrale.writeUInt16LE(maintenant.heure, 12);
    entreeCentrale.writeUInt16LE(maintenant.jour, 14);
    entreeCentrale.writeUInt32LE(crc, 16);
    entreeCentrale.writeUInt32LE(donnees.length, 20);
    entreeCentrale.writeUInt32LE(donnees.length, 24);
    entreeCentrale.writeUInt16LE(nomBuffer.length, 28);
    entreeCentrale.writeUInt16LE(0, 30);
    entreeCentrale.writeUInt16LE(0, 32);
    entreeCentrale.writeUInt16LE(0, 34);
    entreeCentrale.writeUInt16LE(0, 36);
    entreeCentrale.writeUInt32LE(0, 38);
    entreeCentrale.writeUInt32LE(decalage, 42);

    entreesCentrales.push(entreeCentrale, nomBuffer);

    decalage += enTeteLocal.length + nomBuffer.length + donnees.length;
  }

  const centralDebut = decalage;
  const centralTaille = entreesCentrales.reduce((somme, b) => somme + b.length, 0);

  const finCentrale = Buffer.alloc(22);
  finCentrale.writeUInt32LE(0x06054b50, 0);
  finCentrale.writeUInt16LE(0, 4);
  finCentrale.writeUInt16LE(0, 6);
  finCentrale.writeUInt16LE(fichiers.length, 8);
  finCentrale.writeUInt16LE(fichiers.length, 10);
  finCentrale.writeUInt32LE(centralTaille, 12);
  finCentrale.writeUInt32LE(centralDebut, 16);
  finCentrale.writeUInt16LE(0, 20);

  return Buffer.concat([...partiesLocales, ...entreesCentrales, finCentrale]);
}

export function versCsv(lignes: Record<string, unknown>[]): string {
  if (lignes.length === 0) return "";
  const colonnes = Object.keys(lignes[0]);
  const echapper = (valeur: unknown) => {
    const texte = valeur === null || valeur === undefined ? "" : String(valeur);
    return /[",\n]/.test(texte) ? `"${texte.replace(/"/g, '""')}"` : texte;
  };
  const entete = colonnes.join(",");
  const corps = lignes.map((ligne) => colonnes.map((c) => echapper(ligne[c])).join(","));
  return [entete, ...corps].join("\n");
}
