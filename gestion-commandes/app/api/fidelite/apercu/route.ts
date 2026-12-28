import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

// Le numero de telephone est la seule identite fiable :
// on ne garde que les 9 derniers chiffres.
function clePhone(tel: string) {
  const chiffres = String(tel || "").replace(/\D/g, "");
  return chiffres.slice(-9);
}

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Non authentifie" }, { status: 401 });

  if (session.role !== "ADMIN") {
    return NextResponse.json({ error: "Reserve a l'administratrice" }, { status: 403 });
  }

  // Fenetre d'amorcage, 3 mois par defaut
  const mois = Math.max(1, Number(req.nextUrl.searchParams.get("mois")) || 3);
  const limite = new Date();
  limite.setMonth(limite.getMonth() - mois);

  const livrees = await prisma.order.findMany({
    where: { statut: "LIVREE", dateCommande: { gte: limite } },
    select: {
      numero: true,
      clientNom: true,
      clientTelephone: true,
      total: true,
      dateCommande: true,
    },
    orderBy: { dateCommande: "desc" },
  });

  type Fiche = {
    telephone: string;
    nom: string;
    commandes: number;
    total: number;
    derniere: string | null;
  };

  const parClient = new Map<string, Fiche>();
  let ignorees = 0;

  for (const o of livrees) {
    // Les colis importes depuis Sendit (echanges compris) ne comptent pas
    if (String(o.numero || "").startsWith("SD-")) {
      ignorees++;
      continue;
    }

    const cle = clePhone(o.clientTelephone);
    if (!cle) {
      ignorees++;
      continue;
    }

    const fiche =
      parClient.get(cle) ||
      ({
        telephone: o.clientTelephone,
        nom: o.clientNom,
        commandes: 0,
        total: 0,
        derniere: null,
      } as Fiche);

    fiche.commandes++;
    fiche.total += o.total || 0;
    if (!fiche.derniere) fiche.derniere = new Date(o.dateCommande).toISOString().slice(0, 10);

    parClient.set(cle, fiche);
  }

  const clientes = Array.from(parClient.values());

  // Combien de clientes a 1, 2, 3... commandes
  const repartition: { [n: string]: number } = {};
  for (const c of clientes) {
    const cle = c.commandes >= 10 ? "10 et plus" : String(c.commandes);
    repartition[cle] = (repartition[cle] || 0) + 1;
  }

  const auMoins = (n: number) => clientes.filter((c) => c.commandes >= n).length;

  const meilleures = [...clientes]
    .sort((a, b) => b.commandes - a.commandes || b.total - a.total)
    .slice(0, 40)
    .map((c) => ({ ...c, total: Math.round(c.total) }));

  return NextResponse.json({
    fenetre: `${mois} mois`,
    depuis: limite.toISOString().slice(0, 10),
    commandesLivrees: livrees.length,
    ignorees,
    clientes: clientes.length,
    repartition,
    atteindraient10pourcent: auMoins(4),
    dejaAuDela: auMoins(5),
    atteindraient15pourcent: auMoins(9),
    meilleures,
  });
}
