import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";
import { STATUS_LIST, STATUTS_STOCK_RENDU } from "@/lib/statusConfig";
import { supprimerColis } from "@/lib/sendit";
import { restituerStock, deduireStock, lignesARestituer } from "@/lib/stockCommande";

export const maxDuration = 60;

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Non authentifie" }, { status: 401 });

  const existante = await prisma.order.findUnique({ where: { id: params.id } });
  if (!existante) return NextResponse.json({ error: "Commande introuvable" }, { status: 404 });

  const body = await req.json();
  const data: Record<string, unknown> = {};
  const avertissements: string[] = [];

  // Une commande Instagram a ete servie depuis le magasin par l'application :
  // c'est la seule dont les pieces reviennent automatiquement.
  const gereParApp = existante.wooId < 0;

  if (body.statut) {
    if (!STATUS_LIST.includes(body.statut)) {
      return NextResponse.json({ error: "Statut invalide" }, { status: 400 });
    }

    const ancien = String(existante.statut);
    const nouveau = String(body.statut);
    data.statut = body.statut;

    const etaitRendu = STATUTS_STOCK_RENDU.includes(ancien);
    const devientRendu = STATUTS_STOCK_RENDU.includes(nouveau);

    if (devientRendu && !etaitRendu) {
      if (existante.senditCode && nouveau !== "RETOURNEE") {
        try {
          await supprimerColis(existante.senditCode);
          data.senditCode = null;
          data.saisiLivraison = false;
        } catch (e: any) {
          avertissements.push(`Colis non supprime chez Sendit : ${e.message}`);
        }
      }

      if (gereParApp) {
        const aRendre = await lignesARestituer(existante);

        if (aRendre.length > 0) {
          const r = await restituerStock(aRendre);
          data.stockDeduit = false;
          avertissements.push(...r.avertissements);
          if (r.rendues > 0) {
            avertissements.push(`${r.rendues} piece(s) remise(s) au stock magasin`);
          }
        }
      } else {
        data.stockARemettre = true;
        avertissements.push("Pensez a remettre les articles en stock");
      }
    }

    if (etaitRendu && !devientRendu) {
      if (gereParApp) {
        const lignes: any[] = Array.isArray(existante.produits)
          ? (existante.produits as any[])
          : [];

        if (lignes.length > 0) {
          const d = await deduireStock(lignes);
          data.stockDeduit = true;
          avertissements.push(...d.avertissements);
          if (d.retirees > 0) {
            avertissements.push(`${d.retirees} piece(s) retiree(s) du stock magasin`);
          }
        }
      } else {
        data.stockARemettre = false;
      }
    }
  }

  // Le bouton "Remis sur le site" : on efface seulement le rappel
  if (body.stockARemettre !== undefined) {
    data.stockARemettre = Boolean(body.stockARemettre);
  }

  // Le bouton "Remettre au magasin" : les pieces rejoignent reellement
  // le stock du magasin, et le rappel disparait.
  if (body.remettreAuMagasin) {
    const aRendre = await lignesARestituer(existante);

    if (aRendre.length > 0) {
      const r = await restituerStock(aRendre);
      avertissements.push(...r.avertissements);
      avertissements.push(`${r.rendues} piece(s) ajoutee(s) au stock magasin`);
    } else {
      avertissements.push("Aucune piece a remettre pour cette commande");
    }

    data.stockARemettre = false;
    data.stockDeduit = false;
  }

  // ---------------------------------------------------------------
  // Retrait en boutique : la commande devient une vente magasin.
  // Le stock n'est pas touche, ni a la creation ni a la suppression
  // de la vente (les lignes ne portent volontairement aucun productId).
  // ---------------------------------------------------------------
  if (body.retireAuMagasin) {
    const marque = `Retrait magasin - commande ${existante.numero}`;

    const deja = await prisma.vente.findFirst({ where: { notes: marque } });

    if (deja) {
      return NextResponse.json(
        { error: "Cette commande a deja ete enregistree en vente magasin" },
        { status: 400 }
      );
    }

    const produits: any[] = Array.isArray(existante.produits)
      ? (existante.produits as any[])
      : [];

    const total = Math.round(existante.total || 0);

    const lignes = produits.map((p) => ({
      nom: p?.nom || "Article",
      couleur: p?.couleur || null,
      taille: p?.taille || null,
      quantite: Math.max(1, Number(p?.quantite) || 1),
      montant: Math.round(Number(p?.total) || 0),
    }));

    if (lignes.length === 0) {
      lignes.push({
        nom: `Commande ${existante.numero}`,
        couleur: null,
        taille: null,
        quantite: 1,
        montant: total,
      });
    }

    await prisma.vente.create({
      data: {
        clientNom: existante.clientNom,
        clientTelephone: existante.clientTelephone,
        lignes: lignes as any,
        total,
        avance: total,
        reste: 0,
        paiement: "Retrait magasin",
        notes: marque,
        vendeur: session.name,
      },
    });

    data.statut = "LIVREE";
    avertissements.push(`Vente magasin enregistree : ${total} dh`);
  }

  // ---------------------------------------------------------------
  // Qui a contacte la cliente. Declenche par le clic sur le bouton
  // WhatsApp : on note le nom et l'heure, sans toucher au statut.
  // ---------------------------------------------------------------
  if (body.marquerContact) {
    data.appeleA = new Date();
    data.appelePar = session.name;
  }

  if (typeof body.notes === "string") data.notes = body.notes;
  if (typeof body.saisiLivraison === "boolean") data.saisiLivraison = body.saisiLivraison;

  if (typeof body.clientNom === "string" && body.clientNom.trim()) {
    data.clientNom = body.clientNom.trim();
  }
  if (typeof body.clientTelephone === "string") data.clientTelephone = body.clientTelephone.trim();
  if (typeof body.clientAdresse === "string") data.clientAdresse = body.clientAdresse.trim();
  if (typeof body.clientVille === "string") data.clientVille = body.clientVille.trim();

  if (body.total !== undefined) {
    const total = Number(body.total);
    if (!Number.isNaN(total) && total >= 0) data.total = total;
  }

  if (body.fraisLivraison !== undefined) {
    const frais = Number(body.fraisLivraison);
    if (!Number.isNaN(frais) && frais >= 0) data.fraisLivraison = frais;
  }

  if (body.senditDistrictId !== undefined) {
    const zone = Number(body.senditDistrictId);
    data.senditDistrictId = !Number.isNaN(zone) && zone > 0 ? zone : null;
  }

  // ---------------------------------------------------------------
  // Fidelite : appliquer la remise sur cette commande. Elle porte sur
  // les articles seulement, jamais sur les frais de livraison.
  // ---------------------------------------------------------------
  if (body.appliquerRemise) {
    const pourcent = Number(body.appliquerRemise);

    if (pourcent !== 10 && pourcent !== 15) {
      return NextResponse.json({ error: "Remise invalide" }, { status: 400 });
    }

    if ((existante.remiseFidelite || 0) > 0) {
      return NextResponse.json(
        { error: `Une remise de ${existante.remiseFidelite}% a deja ete appliquee` },
        { status: 400 }
      );
    }

    const avant = Math.round(existante.total || 0);
    const apres = Math.round(avant * (1 - pourcent / 100));

    data.total = apres;
    data.remiseFidelite = pourcent;

    avertissements.push(`Remise de ${pourcent}% appliquee : ${avant} devient ${apres}`);

    if (existante.senditCode) {
      avertissements.push(
        "Le colis existe deja : cliquez sur Mettre a jour dans Expedition pour corriger le montant"
      );
    }
  }

  // Le message de fidelite a ete envoye
  if (body.remiseMessage) data.remiseMessage = true;

  if (body.marquerAppele) {
    data.appele = true;
    data.appeleA = new Date();
    data.appelePar = session.name;
    if (!body.statut) data.statut = "APPELE";
  }

  try {
    const order = await prisma.order.update({ where: { id: params.id }, data });

    return NextResponse.json({
      ...order,
      avertissement: avertissements.length > 0 ? avertissements.join(" | ") : null,
    });
  } catch (e: any) {
    return NextResponse.json({ error: `Enregistrement refuse : ${e.message}` }, { status: 500 });
  }
}
