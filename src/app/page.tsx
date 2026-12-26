import Link from "next/link";

export default function HomePage() {
  return (
    <main>
      <h1>MIDAS ERP</h1>
      <p>
        Plateforme de gestion pour MIDAS (spectacle vivant, Strasbourg).
        Utilisez le menu ci-dessus pour accéder aux événements, lieux,
        artistes, contacts, billets et à la gestion financière.
      </p>
      <p>
        Des questions sur l'application ou sur son fonctionnement ?
        Consultez la <Link href="/faq">foire aux questions</Link>.
      </p>
    </main>
  );
}
