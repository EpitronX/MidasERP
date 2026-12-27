"use client";

import { useRouter } from "next/navigation";

export default function BoutonRevocationCle({ id }: { id: string }) {
  const router = useRouter();

  async function revoquer() {
    if (!window.confirm("Révoquer cette clé ? Aucun nouveau jeton ne pourra plus être émis.")) {
      return;
    }

    const response = await fetch(`/api/parametres-api/cles/${id}`, { method: "PATCH" });
    if (!response.ok) {
      window.alert("Impossible de révoquer cette clé pour le moment.");
      return;
    }

    router.refresh();
  }

  return (
    <button type="button" onClick={revoquer}>
      Révoquer
    </button>
  );
}
