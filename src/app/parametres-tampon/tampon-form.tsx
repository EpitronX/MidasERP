"use client";

import { useEffect, useRef, useState } from "react";

type Etat = {
  cachetConfigure: boolean;
  signatureConfiguree: boolean;
};

// Une zone par image (cachet, signature), chacune avec deux façons de la
// fournir : importer un fichier, ou dessiner directement à l'écran (souris
// ou doigt) sur un petit canevas, converti en PNG avant envoi.
function ZoneImage({
  titre,
  cheminApercu,
  configure,
  onEnregistrer,
}: {
  titre: string;
  cheminApercu: string;
  configure: boolean;
  onEnregistrer: (base64Png: string) => Promise<void>;
}) {
  const canevasRef = useRef<HTMLCanvasElement>(null);
  const dessineRef = useRef(false);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  function position(e: React.PointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function demarrerTrait(e: React.PointerEvent<HTMLCanvasElement>) {
    const ctx = canevasRef.current?.getContext("2d");
    if (!ctx) return;
    dessineRef.current = true;
    const { x, y } = position(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
  }

  function continuerTrait(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!dessineRef.current) return;
    const ctx = canevasRef.current?.getContext("2d");
    if (!ctx) return;
    const { x, y } = position(e);
    ctx.lineTo(x, y);
    ctx.strokeStyle = "#191919";
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function terminerTrait() {
    dessineRef.current = false;
  }

  function effacer() {
    const canevas = canevasRef.current;
    const ctx = canevas?.getContext("2d");
    if (canevas && ctx) ctx.clearRect(0, 0, canevas.width, canevas.height);
  }

  async function enregistrerDessin() {
    const canevas = canevasRef.current;
    if (!canevas) return;
    setErreur(null);
    setEnCours(true);
    try {
      await onEnregistrer(canevas.toDataURL("image/png"));
    } catch {
      setErreur("Échec de l'enregistrement.");
    } finally {
      setEnCours(false);
    }
  }

  async function importerFichier(e: React.ChangeEvent<HTMLInputElement>) {
    const fichier = e.target.files?.[0];
    if (!fichier) return;
    setErreur(null);
    setEnCours(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const lecteur = new FileReader();
        lecteur.onload = () => resolve(lecteur.result as string);
        lecteur.onerror = reject;
        lecteur.readAsDataURL(fichier);
      });
      await onEnregistrer(base64);
    } catch {
      setErreur("Échec de l'import.");
    } finally {
      setEnCours(false);
    }
  }

  return (
    <section>
      <h2>{titre}</h2>
      {configure && <img src={cheminApercu} alt={`${titre} actuel`} height={80} />}
      <div>
        <label>
          Importer une image (PNG, fond transparent recommandé)
          <input type="file" accept="image/png,image/jpeg" onChange={importerFichier} />
        </label>
      </div>
      <div>
        <p>Ou dessiner à l&apos;écran :</p>
        <canvas
          ref={canevasRef}
          width={300}
          height={100}
          style={{ border: "1px solid #c2c2c2", touchAction: "none" }}
          onPointerDown={demarrerTrait}
          onPointerMove={continuerTrait}
          onPointerUp={terminerTrait}
          onPointerLeave={terminerTrait}
        />
        <div>
          <button type="button" onClick={effacer}>
            Effacer
          </button>
          <button type="button" onClick={enregistrerDessin} disabled={enCours}>
            Enregistrer le dessin
          </button>
        </div>
      </div>
      {erreur && <p role="alert">{erreur}</p>}
    </section>
  );
}

export default function TamponForm() {
  const [etat, setEtat] = useState<Etat | null>(null);

  function recharger() {
    fetch("/api/tampon-organisation")
      .then((r) => r.json())
      .then(setEtat)
      .catch(() => setEtat(null));
  }

  useEffect(recharger, []);

  async function enregistrer(champ: "cachetBase64" | "signatureBase64", valeur: string) {
    const reponse = await fetch("/api/tampon-organisation", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [champ]: valeur }),
    });
    if (!reponse.ok) throw new Error("échec");
    recharger();
  }

  if (!etat) return <p>Chargement…</p>;

  return (
    <div>
      <ZoneImage
        titre="Cachet"
        cheminApercu="/api/tampon-organisation/cachet"
        configure={etat.cachetConfigure}
        onEnregistrer={(v) => enregistrer("cachetBase64", v)}
      />
      <ZoneImage
        titre="Signature"
        cheminApercu="/api/tampon-organisation/signature"
        configure={etat.signatureConfiguree}
        onEnregistrer={(v) => enregistrer("signatureBase64", v)}
      />
    </div>
  );
}
