/**
 * Primitives UI maquette (V-MAQ-6) — langue de design réutilisable.
 * Tokens AA uniquement (globals.css) ; zéro dépendance ; Server-safe sauf Drawer.
 *
 * Exemple d'usage minimal (V-MAQ-5 nav / V-MAQ-7 dashboard / V-MAQ-8 listes) :
 *
 *   import { Button, Panel, KpiCard, StatusPill, Sparkline, Drawer } from "@/components/ui";
 *
 *   // Bouton (lien ou action)
 *   <Button href="/evenements" variant="primary">Voir les événements</Button>
 *   <Button variant="ghost" size="sm" type="button">Exporter</Button>
 *
 *   // KPI + sparkline
 *   <KpiCard label="Billets vendus" value="812" delta="+12 %" deltaSens="up" serie={[58, 79, 69, 100, 89, 122, 143]} />
 *
 *   // Statut
 *   <StatusPill variant="confirme">Confirmé</StatusPill>
 *
 *   // Panneau (section / carte)
 *   <Panel title="Prochains événements" actions={<Button size="sm" variant="ghost" href="/evenements">Gérer</Button>}>
 *     <p>Contenu…</p>
 *   </Panel>
 *
 *   // Drawer (client) — état contrôlé
 *   <Drawer open={ouvert} onClose={() => setOuvert(false)} title="Détail">
 *     <p>Contenu du panneau.</p>
 *   </Drawer>
 */

export { Button } from "./button";
export type { ButtonProps, ButtonSize, ButtonVariant } from "./button";

export { Drawer } from "./drawer";
export type { DrawerProps } from "./drawer";

export { KpiCard } from "./kpi-card";
export type { KpiCardProps, KpiDeltaSens } from "./kpi-card";

export { Panel } from "./panel";
export type { PanelProps } from "./panel";

export { Sparkline } from "./sparkline";
export type { SparklineProps } from "./sparkline";

export { StatusPill } from "./status-pill";
export type { StatusPillProps, StatutPillVariant } from "./status-pill";
