"use client";

import { motion, useReducedMotion } from "framer-motion";
import type { ReactNode } from "react";

// Révèle son contenu en fondu/translation à l'arrivée sur la page.
// Réservée au thème créatif (D7) : le reste de l'interface reste sobre.
export default function EntreeAnimee({
  children,
  delai = 0,
}: {
  children: ReactNode;
  delai?: number;
}) {
  const reduitMouvement = useReducedMotion();

  return (
    <motion.div
      initial={reduitMouvement ? false : { opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: reduitMouvement ? 0 : delai }}
    >
      {children}
    </motion.div>
  );
}
