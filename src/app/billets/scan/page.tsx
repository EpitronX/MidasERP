import ScannerBillets from "./scanner-billets";

export default function ScanBilletsPage() {
  return (
    <main>
      <h1>Scan billets</h1>
      <p>Visez le QR code du billet avec la caméra pour l&apos;enregistrer à l&apos;entrée.</p>
      <ScannerBillets />
    </main>
  );
}
