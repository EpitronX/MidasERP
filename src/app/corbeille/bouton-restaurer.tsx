"use client";

import { useRouter } from "next/navigation";

export default function BoutonRestaurer({
  entite,
  id,
}: {
  entite: string;
  id: string;
}) {
  const router = useRouter();

  async function restaurer() {
    const response = await fetch(`/api/corbeille/${entite}/${id}/restaurer`, {
      method: "POST",
    });
    if (!response.ok) {
      window.alert("Impossible de restaurer cette ligne pour le moment.");
      return;
    }

    router.refresh();
  }

  return (
    <button type="button" onClick={restaurer}>
      Restaurer
    </button>
  );
}
