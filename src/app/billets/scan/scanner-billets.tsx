"use client";

import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Resultat = { type: "ok" | "deja_scanne" | "erreur"; texte: string };

const DELAI_RELECTURE_MS = 3000;

export default function ScannerBillets() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dernierCodeRef = useRef<{ id: string; horodatage: number } | null>(null);
  const [erreurCamera, setErreurCamera] = useState<string | null>(null);
  const [resultat, setResultat] = useState<Resultat | null>(null);
  const [enVerification, setEnVerification] = useState(false);

  useEffect(() => {
    let flux: MediaStream | null = null;
    let animationId: number;
    let arrete = false;

    async function demarrer() {
      try {
        flux = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
        });
        if (arrete || !videoRef.current) return;
        videoRef.current.srcObject = flux;
        await videoRef.current.play();
        boucle();
      } catch {
        setErreurCamera(
          "Impossible d'accéder à la caméra (permission refusée ou appareil sans caméra).",
        );
      }
    }

    function boucle() {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas || video.readyState !== video.HAVE_ENOUGH_DATA) {
        animationId = requestAnimationFrame(boucle);
        return;
      }

      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const contexte = canvas.getContext("2d", { willReadFrequently: true });
      if (!contexte) {
        animationId = requestAnimationFrame(boucle);
        return;
      }

      contexte.drawImage(video, 0, 0, canvas.width, canvas.height);
      const image = contexte.getImageData(0, 0, canvas.width, canvas.height);
      const code = jsQR(image.data, image.width, image.height);

      if (code?.data) {
        traiterCode(code.data.trim());
      }

      animationId = requestAnimationFrame(boucle);
    }

    async function traiterCode(valeur: string) {
      if (!UUID_RE.test(valeur)) return;

      const maintenant = Date.now();
      const dernier = dernierCodeRef.current;
      if (dernier && dernier.id === valeur && maintenant - dernier.horodatage < DELAI_RELECTURE_MS) {
        return;
      }
      dernierCodeRef.current = { id: valeur, horodatage: maintenant };

      setEnVerification(true);
      try {
        const reponse = await fetch(`/api/billets/${valeur}/entree`, {
          method: "POST",
        });

        if (reponse.status === 404) {
          setResultat({ type: "erreur", texte: "Billet introuvable." });
          return;
        }
        if (!reponse.ok) {
          setResultat({ type: "erreur", texte: "Ce QR code n'est pas un billet valide." });
          return;
        }

        const corps = await reponse.json();
        setResultat(
          corps.dejaScanne
            ? { type: "deja_scanne", texte: "Ce billet a déjà été scanné." }
            : { type: "ok", texte: "Billet enregistré à l'entrée." },
        );
      } catch {
        setResultat({ type: "erreur", texte: "Échec de la vérification (réseau)." });
      } finally {
        setEnVerification(false);
      }
    }

    demarrer();

    return () => {
      arrete = true;
      cancelAnimationFrame(animationId);
      flux?.getTracks().forEach((piste) => piste.stop());
    };
  }, []);

  const couleurResultat =
    resultat?.type === "ok"
      ? "#15803d"
      : resultat?.type === "deja_scanne"
        ? "#b45309"
        : "#b91c1c";

  return (
    <div>
      {erreurCamera && <p role="alert">{erreurCamera}</p>}

      <video
        ref={videoRef}
        muted
        playsInline
        style={{ width: "100%", maxWidth: 480, background: "#000" }}
      />
      <canvas ref={canvasRef} style={{ display: "none" }} />

      <p aria-live="polite" style={{ color: resultat ? couleurResultat : undefined }}>
        {enVerification
          ? "Vérification en cours…"
          : (resultat?.texte ?? "En attente d'un QR code…")}
      </p>
    </div>
  );
}
