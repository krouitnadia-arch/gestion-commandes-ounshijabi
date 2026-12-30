import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";

export const maxDuration = 60;

// Gestion manuelle des remises.
//   remiseFidelite =  0  -> aucune remise, la proposition peut s'afficher
//   remiseFidelite >  0  -> remise appliquee (25, 10, 20 ou 30)
//   remiseFidelite = -1  -> proposition ecartee a la main

function totalArticles(produits: unknown) {
  if (!Array.isArray(produits)) return 0;

  let somme = 0;

  for (const p of produits as { total?: string | number }[]) {
    const valeur = Number(String(p?.total ?? "0").replace(",", "."));
    if (!Number.isNaN(valeur)) somme += valeur;
  }

  return Math.round(somme);
}

export async function PATCH(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Non autorise" }, { status: 401 });
  }

  const body = await req.json();
  const id = String(body?.id || "");
  const action = String(body?.action || "");

  if (!id) {
    return NextResponse.json({ error: "Commande manquante" }, { status: 400 });
  }

  const commande = await prisma.order.findUnique({ where: { id } });
  if (!commande) {
    return NextResponse.json({ error: "Commande introuvable" }, { status: 404 });
  }

  const remise = commande.remiseFidelite || 0;

  // Ecarter la proposition sans rien changer au total
  if (action === "ecarter") {
    if (remise > 0) {
      return NextResponse.json(
        { error: "Cette remise est deja appliquee, utilisez Annuler la remise" },
        { status: 400 }
      );
    }

    await prisma.order.update({ where: { id }, data: { remiseFidelite: -1 } });

    return NextResponse.json({
      ok: true,
      avertissement: `Commande ${commande.numero} : remise ecartee`,
    });
  }

  // Faire reapparaitre la proposition
  if (action === "retablir") {
    if (remise > 0) {
      return NextResponse.json(
        { error: "Cette remise est deja appliquee" },
        { status: 400 }
      );
    }

    await prisma.order.update({ where: { id }, data: { remiseFidelite: 0 } });

    return NextResponse.json({
      ok: true,
      avertissement: `Commande ${commande.numero} : proposition retablie`,
    });
  }

  // Annuler une remise deja appliquee et remonter le total
  if (action === "annuler") {
    if (remise <= 0) {
      return NextResponse.json(
        { error: "Aucune remise appliquee sur cette commande" },
        { status: 400 }
      );
    }

    const nouveau = totalArticles(commande.produits);

    const data: { remiseFidelite: number; remiseMessage: boolean; total?: number } = {
      remiseFidelite: 0,
      remiseMessage: false,
    };

    if (nouveau > 0) data.total = nouveau;

    await prisma.order.update({ where: { id }, data });

    return NextResponse.json({
      ok: true,
      avertissement:
        nouveau > 0
          ? `Remise annulee, total remis a ${nouveau} dh`
          : "Remise annulee",
    });
  }

  return NextResponse.json({ error: "Action inconnue" }, { status: 400 });
}
