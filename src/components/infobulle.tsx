// Infobulle explicative pour un champ métier complexe (choix du
// 27/12/2026, aide contextuelle). Volontairement minimale : une icône "?"
// avec l'explication en attribut title (infobulle native du navigateur,
// accessible au clavier et aux lecteurs d'écran sans JS ni CSS
// supplémentaire).
export default function Infobulle({ texte }: { texte: string }) {
  return (
    <span className="infobulle" title={texte} aria-label={texte} tabIndex={0}>
      {" "}
      ⓘ
    </span>
  );
}
