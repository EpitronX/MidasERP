// Limiteur de tentatives en mémoire, pour freiner le bourrage
// d'identifiants sur /api/auth/login. Limite connue : ne protège qu'une
// seule instance du serveur et se réinitialise à chaque redémarrage ; pour
// plusieurs instances derrière un répartiteur de charge, remplacer par un
// compteur partagé (Postgres ou Redis).
const TENTATIVES_MAX = 5;
const FENETRE_MS = 15 * 60 * 1000;

type Entree = { nombre: number; depuis: number };

const compteurs = new Map<string, Entree>();

function entreeValide(cle: string): Entree | undefined {
  const entree = compteurs.get(cle);
  if (!entree) return undefined;
  if (Date.now() - entree.depuis > FENETRE_MS) {
    compteurs.delete(cle);
    return undefined;
  }
  return entree;
}

export function estLimite(cle: string): boolean {
  const entree = entreeValide(cle);
  return (entree?.nombre ?? 0) >= TENTATIVES_MAX;
}

export function enregistrerEchec(cle: string): void {
  const entree = entreeValide(cle);
  if (!entree) {
    compteurs.set(cle, { nombre: 1, depuis: Date.now() });
    return;
  }
  entree.nombre += 1;
}

export function reinitialiser(cle: string): void {
  compteurs.delete(cle);
}
