import PreferencesNotifications from "./preferences-notifications";
import MentionsNotifications from "./mentions-notifications";

export default function NotificationsPage() {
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
