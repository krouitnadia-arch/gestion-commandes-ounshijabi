import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

// Le programme demarre avec les commandes livrees des 3 mois qui ont
// precede son lancement. Cette date ne bouge plus : ensuite le compteur
// est permanent, et ne se remet a zero qu'apres la remise de 15%.
const DEBUT = new Date("2026-09-28T00:00:00.000Z");

const PALIER_10 = 5;
const PALIER_15 = 10;

// Deux commandes du meme numero passees a moins de 72 heures d'ecart
// sont un seul achat : elles ne comptent que pour une.
const FENETRE_MS = 72 * 60 * 60 * 1000;

function clePhone(tel: string) {
  const chiffres = String(tel || "").replace(/\D/g, "");
  return chiffres.slice(-9);
}

// Compte les achats distincts a partir d'une liste de dates
function compterAchats(dates: number[]) {
  const triees = [...dates].sort((a, b) => b - a);

  let achats = 0;
  let precedent: number | null = null;

  for (const t of triees) {
    if (precedent === null || precedent - t > FENETRE_MS) achats++;
    precedent = t;
  }

  return achats;
}

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Non authentifie" }, { status: 401 });

  // Les commandes reellement livrees. Les colis importes depuis Sendit
  // (echanges compris) portent un numero en SD- et ne comptent pas.
  const livrees = await prisma.order.findMany({
    where: { statut: "LIVREE", dateCommande: { gte: DEBUT } },
    select: { numero: true, clientTelephone: true, dateCommande: true },
  });

  // Apres une remise de 15%, le compteur repart de zero a cette date
  const remises = await prisma.order.findMany({
    where: { remiseFidelite: 15 },
    select: { clientTelephone: true, dateCommande: true },
  });

  const remiseA = new Map<string, number>();

  for (const r of remises) {
    const cle = clePhone(r.clientTelephone);
    if (!cle) continue;

    const t = new Date(r.dateCommande).getTime();
    const actuel = remiseA.get(cle);
    if (actuel === undefined || t > actuel) remiseA.set(cle, t);
  }

  // On rassemble les dates par cliente avant de compter
  const datesParClient = new Map<string, number[]>();

  for (const o of livrees) {
    if (String(o.numero || "").startsWith("SD-")) continue;

    const cle = clePhone(o.clientTelephone);
    if (!cle) continue;

    const depart = remiseA.get(cle);
    const t = new Date(o.dateCommande).getTime();
    if (depart !== undefined && t <= depart) continue;

    const liste = datesParClient.get(cle) || [];
    liste.push(t);
    datesParClient.set(cle, liste);
  }

  const clients: { [cle: string]: { livrees: number; palier: number } } = {};
  let eligibles = 0;

  datesParClient.forEach((dates, cle) => {
    const achats = compterAchats(dates);

    // La commande en cours sera le (achats + 1)eme achat
    const palier = achats >= PALIER_15 - 1 ? 15 : achats >= PALIER_10 - 1 ? 10 : 0;
    if (palier > 0) eligibles++;

    clients[cle] = { livrees: achats, palier };
  });

  return NextResponse.json({
    debut: DEBUT.toISOString().slice(0, 10),
    palier10: PALIER_10,
    palier15: PALIER_15,
    clientes: Object.keys(clients).length,
    eligibles,
    clients,
  });
}
