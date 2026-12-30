import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

// Le programme demarre avec les commandes livrees des 3 mois qui ont
// precede son lancement. Cette date ne bouge plus : ensuite le compteur
// est permanent, et ne repart de zero qu'apres la remise de la 10eme.
const DEBUT = new Date("2026-09-28T00:00:00.000Z");

const SEUIL_PREMIER = 5; // 5eme commande
const SEUIL_SECOND = 10; // 10eme commande

// Codes stockes dans la colonne remiseFidelite :
//   25 = 25 dh (fidelite, 5eme commande)
//   10 = 10 % (fidelite, 10eme commande) -> remet le compteur a zero
//   20 et 30 = remises sur le panier, sans effet sur la fidelite
const REMISE_PREMIER = 25;
const REMISE_SECOND = 10;

// Deux commandes du meme numero passees a moins de 72 heures d'ecart
// sont un seul achat : elles ne comptent que pour une.
const FENETRE_MS = 72 * 60 * 60 * 1000;

function clePhone(tel: string) {
  const chiffres = String(tel || "").replace(/\D/g, "");
  return chiffres.slice(-9);
}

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

  const livrees = await prisma.order.findMany({
    where: { statut: "LIVREE", dateCommande: { gte: DEBUT } },
    select: { numero: true, clientTelephone: true, dateCommande: true },
  });

  // Les remises deja accordees : la 10eme remet le compteur a zero,
  // la 5eme interdit une nouvelle remise avant la 10eme.
  const accordees = await prisma.order.findMany({
    where: { remiseFidelite: { in: [REMISE_PREMIER, REMISE_SECOND] } },
    select: { clientTelephone: true, dateCommande: true, remiseFidelite: true },
  });

  const remiseA = new Map<string, number>();
  const premiere = new Map<string, number>();

  for (const r of accordees) {
    const cle = clePhone(r.clientTelephone);
    if (!cle) continue;

    const t = new Date(r.dateCommande).getTime();

    if (r.remiseFidelite === REMISE_SECOND) {
      const actuel = remiseA.get(cle);
      if (actuel === undefined || t > actuel) remiseA.set(cle, t);
    } else {
      const actuel = premiere.get(cle);
      if (actuel === undefined || t > actuel) premiere.set(cle, t);
    }
  }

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

  const clients: {
    [cle: string]: { achats: number; palier: number; dejaPremiere: boolean };
  } = {};

  let eligibles = 0;

  datesParClient.forEach((dates, cle) => {
    const achats = compterAchats(dates);

    // La remise de la 5eme n'est donnee qu'une fois par cycle
    const depart = remiseA.get(cle);
    const dateP = premiere.get(cle);
    const dejaPremiere = dateP !== undefined && (depart === undefined || dateP > depart);

    let palier = 0;

    if (achats >= SEUIL_SECOND - 1) palier = REMISE_SECOND;
    else if (achats >= SEUIL_PREMIER - 1 && !dejaPremiere) palier = REMISE_PREMIER;

    if (palier > 0) eligibles++;

    clients[cle] = { achats, palier, dejaPremiere };
  });

  return NextResponse.json({
    debut: DEBUT.toISOString().slice(0, 10),
    seuils: { premier: SEUIL_PREMIER, second: SEUIL_SECOND },
    remises: { premier: `${REMISE_PREMIER} dh`, second: `${REMISE_SECOND} %` },
    clientes: Object.keys(clients).length,
    eligibles,
    clients,
  });
}
