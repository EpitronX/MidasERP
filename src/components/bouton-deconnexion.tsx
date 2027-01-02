"use client";

import { useRouter } from "next/navigation";

import { executerDeconnexion } from "@/lib/deconnexion";
import { reinitialiserIdentite } from "@/lib/openreplay";

export default function BoutonDeconnexion() {
  const router = useRouter();

  function deconnecter() {
    // P1-C09 : la réinitialisation d'identité (openreplay) est tentée après le
    // logout et avant la navigation client, sans jamais bloquer /login.
    void executerDeconnexion({
      envoyerLogout: () => fetch("/api/auth/logout", { method: "POST" }),
      reinitialiserIdentite,
      naviguer: () => {
        router.push("/login");
        router.refresh();
      },
    });
  }

  return (
    <button type="button" onClick={deconnecter}>
      Déconnexion
    </button>
  );
}
