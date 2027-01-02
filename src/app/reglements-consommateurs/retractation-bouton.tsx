"use client";

import { useRouter } from "next/navigation";

export default function RetractationBouton({ reglementId }: { reglementId: string }) {
  const router = useRouter();

  async function exercer() {
    const response = await fetch(
      `/api/reglements-consommateurs/${reglementId}/retractation`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      },
    );
    if (response.ok) router.refresh();
  }

  return <button onClick={exercer}>Exercer la rétractation</button>;
}
