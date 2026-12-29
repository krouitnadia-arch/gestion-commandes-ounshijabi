import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

// Route de secours protegee par la cle du projet.
//
//   ?cle=XXX                        -> liste les comptes
//   ?cle=XXX&email=...&reinit=1     -> nouveau mot de passe pour ce compte

const VARIABLES = ["SESSION_SECRET", "JWT_SECRET", "AUTH_SECRET", "NEXTAUTH_SECRET"];

// Le navigateur transforme un "+" en espace dans une adresse :
// on accepte les deux ecritures.
function correspond(saisie: string, attendu: string) {
  if (!attendu) return false;

  const a = saisie.trim();
  const b = attendu.trim();

  return a === b || a.replace(/ /g, "+") === b || a.replace(/\+/g, " ") === b;
}

function cleValide(saisie: string) {
  for (const nom of VARIABLES) {
    const valeur = process.env[nom];
    if (valeur && correspond(saisie, valeur)) return true;
  }
  return false;
}

function motDePasseAleatoire() {
  const chiffres = Math.floor(100000 + Math.random() * 900000);
  return `ouns${chiffres}`;
}

export async function GET(req: NextRequest) {
  const saisie = req.nextUrl.searchParams.get("cle") || "";

  if (!cleValide(saisie)) {
    return NextResponse.json(
      {
        erreur: "Cle invalide",
        longueurRecue: saisie.length,
        variablesPresentes: VARIABLES.filter((n) => Boolean(process.env[n])),
        longueurAttendue: VARIABLES.map((n) => ({
          nom: n,
          longueur: (process.env[n] || "").length,
        })),
      },
      { status: 401 }
    );
  }

  const email = req.nextUrl.searchParams.get("email");
  const reinit = req.nextUrl.searchParams.get("reinit");

  if (!email) {
    const comptes = await prisma.user.findMany({
      orderBy: { name: "asc" },
      select: { name: true, email: true, role: true, actif: true, createdAt: true },
    });

    return NextResponse.json({
      nombre: comptes.length,
      comptes,
      aide: "Ajoutez &email=ADRESSE&reinit=1 pour reinitialiser un compte",
    });
  }

  const compte = await prisma.user.findUnique({ where: { email } });

  if (!compte) {
    const tous = await prisma.user.findMany({ select: { email: true } });
    return NextResponse.json(
      {
        erreur: "Aucun compte avec cette adresse exacte",
        adressesEnregistrees: tous.map((u) => u.email),
      },
      { status: 404 }
    );
  }

  if (!reinit) {
    return NextResponse.json({
      compte: {
        name: compte.name,
        email: compte.email,
        role: compte.role,
        actif: compte.actif,
      },
      aide: "Ajoutez &reinit=1 pour generer un nouveau mot de passe",
    });
  }

  const nouveau = motDePasseAleatoire();

  await prisma.user.update({
    where: { email },
    data: { password: await bcrypt.hash(nouveau, 10), actif: true },
  });

  return NextResponse.json({
    succes: true,
    email: compte.email,
    motDePasse: nouveau,
    note: "Connectez-vous avec ce mot de passe, puis changez-le dans Utilisateurs.",
  });
}
