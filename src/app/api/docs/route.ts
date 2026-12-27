import { NextResponse } from "next/server";
import { pageDocumentationApi } from "@/lib/page-docs-api";

// Documentation interactive de l'API publique (Scalar) : page statique
// accessible sans session (ajoutee a CHEMINS_PUBLICS dans src/proxy.ts).
export function GET() {
  return new NextResponse(pageDocumentationApi("/api/public/docs"), {
    status: 200,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "x-frame-options": "DENY",
      "x-content-type-options": "nosniff",
    },
  });
}
