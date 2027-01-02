"use client";

import { useEffect } from "react";
import { demarrerSuiviUx } from "@/lib/openreplay";

export default function SuiviUxClient({
  userId,
  role,
}: {
  userId: string;
  role: string;
}) {
  useEffect(() => {
    demarrerSuiviUx({ userId, role });
  }, [userId, role]);

  return null;
}
