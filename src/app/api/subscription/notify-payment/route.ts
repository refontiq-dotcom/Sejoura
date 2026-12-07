import { NextResponse } from "next/server";

/** Les forfaits et leurs paiements ne sont plus proposés par Séjoura. */
export async function POST() {
  return NextResponse.json(
    { error: "Séjoura fonctionne sans forfait ni abonnement. Aucun paiement de forfait n'est requis." },
    { status: 410 }
  );
}
