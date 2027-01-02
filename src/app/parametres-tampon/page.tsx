import TamponForm from "./tampon-form";

export const dynamic = "force-dynamic";

export default function ParametresTamponPage() {
  return (
    <main>
      <h1>Tampon &amp; signature</h1>
      <p>
        Cachet et signature de l&apos;organisation, réutilisés à chaque
        apposition en 1 clic sur un document PDF (voir l&apos;écran
        Documents). Importez une image ou dessinez directement à
        l&apos;écran.
      </p>
      <TamponForm />
    </main>
  );
}
