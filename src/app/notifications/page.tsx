import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { verifierJetonSession } from "@/lib/auth";
import PreferencesNotifications from "./preferences-notifications";
import MentionsNotifications from "./mentions-notifications";

export const dynamic = "force-dynamic";

// Page « mes données » : pas de table MATRICE (les composants clients
// n'accèdent qu'aux préférences push et mentions de l'utilisateur
// connecté, via /api/push/preferences et /api/chatter/mentions, qui
// filtrent déjà par session.userId). Garde minimale : session valide,
// sinon retour à l'accueil. Placée AVANT tout rendu.
export default async function NotificationsPage() {
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session) {
    redirect("/");
  }

  return (
    <main>
      <h1>Notifications</h1>
      <p>
        Recevez des alertes directement sur votre téléphone ou votre
        ordinateur, une fois MIDAS ERP installé (voir la bannière proposée à
        la connexion).
      </p>
      <PreferencesNotifications />
      <MentionsNotifications />
    </main>
  );
}
