"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Isole le seul bout de BarreNavigation qui a besoin du chemin courant
// (pour aria-current), sans transformer tout le composant (et son import
// de estAutorise, "next/server") en composant client.
export default function LienNavigation({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const actif = pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));

  return (
    <Link href={href} aria-current={actif ? "page" : undefined}>
      {children}
    </Link>
  );
}
