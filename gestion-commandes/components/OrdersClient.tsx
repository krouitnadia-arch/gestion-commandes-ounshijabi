"use client";

import { useEffect, useRef, useState, FormEvent, Fragment } from "react";
import { useLang } from "./LangProvider";
import { STATUS_CONFIG, STATUS_LIST, OrderStatus } from "@/lib/statusConfig";
import { toWhatsAppNumber } from "@/lib/whatsapp";
import { messageConfirmation, messageFidelite, messagePanier } from "@/lib/messageWhatsapp";

type Produit = {
  nom: string;
  quantite: number;
  total: string;
  couleur?: string;
  taille?: string;
  options?: string[];
};

type Order = {
  id: string;
  wooId: number;
  numero: string;
  clientNom: string;
  clientTelephone: string;
  clientAdresse: string | null;
  clientVille: string | null;
  produits: Produit[];
  total: number;
  dateCommande: string;
  statut: OrderStatus;
  appele: boolean;
  appeleA: string | null;
  appelePar: string | null;
  saisiLivraison: boolean;
  stockARemettre: boolean;
  remiseFidelite: number;
  remiseMessage: boolean;
  notes: string | null;
  noteInterne: string | null;
};

type ArticleStock = {
  id: string;
  nom: string;
  couleur: string | null;
  taille: string | null;
  quantite: number;
  quantiteMagasin: number;
  prix: number | null;
  wooId: number | null;
};

type Ligne = {
  productId: string;
  nom: string;
  couleur: string | null;
  taille: string | null;
  quantite: number;
  montant: number;
  disponible: number;
};

type Groupe = { commandes: Order[]; date: number };

type Fidelite = {
  [cle: string]: { achats: number; palier: number; dejaPremiere: boolean };
};

const INTERVALLE_MS = 120000;
const FENETRE_MS = 72 * 60 * 60 * 1000;

const STATUTS_CLOS = ["LIVREE", "ANNULEE", "RETOURNEE", "SUPPRIMEE_SENDIT"];

const PANIER_BAS = 700;
const PANIER_HAUT = 1000;
const REMISE_PANIER_BAS = 20;
const REMISE_PANIER_HAUT = 30;

// Au-dela de cette longueur, la note se replie derriere "Lire la suite"
const NOTE_COURTE = 45;

const listeNue = { listStyle: "none", margin: 0, padding: 0 } as const;
const petitBouton = { padding: "6px 12px", fontSize: 12 } as const;

const pastille = {
  display: "inline-block",
  padding: "2px 8px",
  borderRadius: 999,
  fontSize: 11,
  fontWeight: 700,
  whiteSpace: "nowrap",
} as const;

const boutonMoins = {
  background: "#ffffff",
  border: "1px solid #cbd5e1",
  color: "#b45309",
  borderRadius: 6,
  padding: "1px 8px",
  fontSize: 13,
  fontWeight: 800,
  cursor: "pointer",
  marginInlineStart: 6,
} as const;

const lienConfirmer = {
  background: "#25D366",
  color: "white",
  border: "none",
  padding: "9px 14px",
  borderRadius: 8,
  cursor: "pointer",
  fontSize: 12,
  fontWeight: 700,
  whiteSpace: "nowrap",
  textDecoration: "none",
  display: "inline-block",
} as const;

const lienRemise = {
  background: "#25D366",
  color: "white",
  border: "none",
  padding: "6px 10px",
  borderRadius: 7,
  cursor: "pointer",
  fontSize: 11,
  fontWeight: 800,
  whiteSpace: "nowrap",
  textDecoration: "none",
  display: "inline-block",
  marginTop: 5,
} as const;

const boutonAppliquer = {
  background: "#b45309",
  color: "white",
  border: "none",
  padding: "6px 10px",
  borderRadius: 7,
  cursor: "pointer",
  fontSize: 11,
  fontWeight: 800,
  whiteSpace: "nowrap",
  marginTop: 5,
} as const;

const boutonAppliquerPanier = {
  background: "#0369a1",
  color: "white",
  border: "none",
  padding: "6px 10px",
  borderRadius: 7,
  cursor: "pointer",
  fontSize: 11,
  fontWeight: 800,
  whiteSpace: "nowrap",
  marginTop: 5,
} as const;

const boutonEcarter = {
  background: "#ffffff",
  color: "#64748b",
  border: "1px solid #cbd5e1",
  padding: "6px 10px",
  borderRadius: 7,
  cursor: "pointer",
  fontSize: 11,
  fontWeight: 700,
  whiteSpace: "nowrap",
  marginTop: 5,
} as const;

const boutonAnnulerRemise = {
  background: "#ffffff",
  color: "#b91c1c",
  border: "1px solid #b91c1c",
  padding: "5px 9px",
  borderRadius: 7,
  cursor: "pointer",
  fontSize: 11,
  fontWeight: 700,
  whiteSpace: "nowrap",
  marginTop: 5,
} as const;

const boutonRetrait = {
  background: "#6d28d9",
  color: "white",
  border: "none",
  padding: "7px 11px",
  borderRadius: 7,
  cursor: "pointer",
  fontSize: 11,
  fontWeight: 800,
  whiteSpace: "normal",
  lineHeight: 1.3,
  marginTop: 6,
} as const;

const lienTelephone = {
  background: "#25D366",
  color: "white",
  border: "none",
  padding: "5px 10px",
  borderRadius: 6,
  fontSize: 11,
  fontWeight: 700,
  whiteSpace: "nowrap",
  textDecoration: "none",
  display: "inline-block",
  marginTop: 4,
} as const;

const boutonFusion = {
  background: "#f59e0b",
  color: "white",
  border: "none",
  padding: "6px 10px",
  borderRadius: 6,
  cursor: "pointer",
  fontSize: 11,
  fontWeight: 700,
  whiteSpace: "nowrap",
  marginBottom: 4,
} as const;

const boutonAjout = {
  background: "#0369a1",
  color: "white",
  border: "none",
  padding: "5px 9px",
  borderRadius: 6,
  cursor: "pointer",
  fontSize: 11,
  fontWeight: 700,
  whiteSpace: "nowrap",
  marginTop: 4,
} as const;

const boutonRemis = {
  background: "#ffffff",
  color: "#b45309",
  border: "1px solid #b45309",
  padding: "6px 10px",
  borderRadius: 6,
  cursor: "pointer",
  fontSize: 11,
  fontWeight: 700,
  whiteSpace: "nowrap",
  marginTop: 5,
} as const;

const boutonMagasin = {
  background: "#166534",
  color: "white",
  border: "none",
  padding: "6px 10px",
  borderRadius: 6,
  cursor: "pointer",
  fontSize: 11,
  fontWeight: 800,
  whiteSpace: "nowrap",
  marginTop: 5,
} as const;

function stockMagasin(a: ArticleStock) {
  return a.quantiteMagasin || 0;
}

function clePhone(tel: string) {
  const chiffres = String(tel || "").replace(/\D/g, "");
  return chiffres.slice(-9);
}

function libelleRemise(code: number) {
  return Number(code) === 10 ? "10 %" : `${code} dh`;
}

function Variante(props: { valeur?: string; fond: string; texte: string }) {
  if (!props.valeur) return <span style={{ color: "#94a3b8" }}>-</span>;
  return (
    <span
      style={{
        display: "inline-block",
        background: props.fond,
        color: props.texte,
        padding: "3px 9px",
        borderRadius: 999,
        fontSize: 11,
        fontWeight: 700,
        whiteSpace: "nowrap",
      }}
    >
      {props.valeur}
    </span>
  );
}

function grouper(liste: Order[]): Groupe[] {
  const parTelephone = new Map<string, Order[]>();

  for (const o of liste) {
    const cle = clePhone(o.clientTelephone) || o.id;
    if (!parTelephone.has(cle)) parTelephone.set(cle, []);
    parTelephone.get(cle)!.push(o);
  }

  const groupes: Groupe[] = [];

  parTelephone.forEach((commandes) => {
    const triees = [...commandes].sort(
      (a, b) => new Date(b.dateCommande).getTime() - new Date(a.dateCommande).getTime()
    );

    let courant: Order[] = [];
    for (const o of triees) {
      if (courant.length === 0) {
        courant = [o];
        continue;
      }
      const precedent = courant[courant.length - 1];
      const ecart =
        new Date(precedent.dateCommande).getTime() - new Date(o.dateCommande).getTime();

      if (ecart <= FENETRE_MS) courant.push(o);
      else {
        groupes.push({ commandes: courant, date: new Date(courant[0].dateCommande).getTime() });
        courant = [o];
      }
    }
    if (courant.length > 0) {
      groupes.push({ commandes: courant, date: new Date(courant[0].dateCommande).getTime() });
    }
  });

  groupes.sort((a, b) => b.date - a.date);
  return groupes;
}

export default function OrdersClient() {
  const { t, lang } = useLang();
  const ar = lang === "ar";
  const L = (fr: string, arabe: string) => (ar ? arabe : fr);

  const locale = ar ? "ar" : "fr-FR";

  function jourDe(valeur: string | null) {
    if (!valeur) return "";
    const d = new Date(valeur);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleDateString(locale, { day: "2-digit", month: "2-digit", year: "numeric" });
  }

  function heureDe(valeur: string | null) {
    if (!valeur) return "";
    const d = new Date(valeur);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
  }

  const motStock = L("Stock magasin", "\u0645\u062E\u0632\u0648\u0646 \u0627\u0644\u0645\u062A\u062C\u0631");
  const motRupture = L("Rupture", "\u0646\u0641\u0627\u062F");

  const [onglet, setOnglet] = useState<"web" | "instagram">("web");
  const [orders, setOrders] = useState<Order[]>([]);
  const [articles, setArticles] = useState<ArticleStock[]>([]);
  const [fidelite, setFidelite] = useState<Fidelite>({});
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [occupe, setOccupe] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [derniereSync, setDerniereSync] = useState<Date | null>(null);
  const [notesOuvertes, setNotesOuvertes] = useState<{ [id: string]: boolean }>({});

  const [filtreTexte, setFiltreTexte] = useState("");
  const [filtreStatut, setFiltreStatut] = useState("");
  const [filtrePeriode, setFiltrePeriode] = useState("");

  const [ajoutPour, setAjoutPour] = useState<string | null>(null);
  const [rechercheAjout, setRechercheAjout] = useState("");

  const [clientNom, setClientNom] = useState("");
  const [clientTelephone, setClientTelephone] = useState("");
  const [clientVille, setClientVille] = useState("");
  const [clientAdresse, setClientAdresse] = useState("");
  const [recherche, setRecherche] = useState("");
  const [panier, setPanier] = useState<Ligne[]>([]);

  const enCours = useRef(false);

  async function loadOrders() {
    const res: Response = await fetch("/api/orders");
    if (res.ok) setOrders(await res.json());
    setLoading(false);
  }

  async function loadArticles() {
    const res: Response = await fetch("/api/stock");
    if (res.ok) setArticles(await res.json());
  }

  async function loadFidelite() {
    try {
      const res: Response = await fetch("/api/fidelite");
      const data: any = await res.json();
      if (res.ok && data.clients) setFidelite(data.clients);
    } catch {
      setFidelite({});
    }
  }

  async function synchroniser(silencieux: boolean) {
    if (enCours.current) return;
    enCours.current = true;
    if (!silencieux) setSyncing(true);

    try {
      const res: Response = await fetch("/api/orders/sync", { method: "POST" });
      const data: any = await res.json();

      if (res.ok) {
        setDerniereSync(new Date());
        if (!silencieux || data.nouvelles > 0 || data.annulees > 0) {
          setMessage(
            L(
              `${data.nouvelles} nouvelle(s), ${data.annulees || 0} annul\u00E9e(s)`,
              `${data.nouvelles} / ${data.annulees || 0}`
            )
          );
        }
        await loadOrders();
      } else {
        setMessage(data.error || "Erreur");
      }
    } catch (e: any) {
      setMessage(e?.message ?? "Erreur de connexion");
    } finally {
      enCours.current = false;
      setSyncing(false);
    }
  }

  useEffect(() => {
    loadOrders();
    loadArticles();
    loadFidelite();
    synchroniser(true);

    const minuteur = setInterval(() => {
      if (document.visibilityState === "visible") synchroniser(true);
    }, INTERVALLE_MS);

    return () => clearInterval(minuteur);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Enregistre un champ simple de la commande
  async function modifier(order: Order, champ: string, valeur: string) {
    const corps: { [cle: string]: unknown } = {};
    corps[champ] = valeur;

    const res: Response = await fetch(`/api/orders/${order.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(corps),
    });

    if (!res.ok) {
      const data: any = await res.json();
      setMessage(data?.error || "Erreur");
      return;
    }

    loadOrders();
  }

  function lienWhatsApp(order: Order, avecMessage: boolean) {
    const numero = toWhatsAppNumber(order.clientTelephone);
    if (!avecMessage) return `https://wa.me/${numero}`;
    return `https://wa.me/${numero}?text=${encodeURIComponent(messageConfirmation(order))}`;
  }

  function lienTexte(order: Order, texte: string) {
    const numero = toWhatsAppNumber(order.clientTelephone);
    return `https://wa.me/${numero}?text=${encodeURIComponent(texte)}`;
  }

  // Une remise appliquee (>0) ou ecartee a la main (-1) ferme la proposition
  function ouvert(order: Order) {
    if ((order.remiseFidelite || 0) !== 0) return false;
    return !STATUTS_CLOS.includes(String(order.statut));
  }

  function palierFidelite(order: Order) {
    if (!ouvert(order)) return 0;
    const f = fidelite[clePhone(order.clientTelephone)];
    return f ? f.palier : 0;
  }

  function remisePanier(order: Order) {
    if (!ouvert(order)) return 0;
    if (palierFidelite(order) > 0) return 0;

    const total = Math.round(order.total || 0);

    if (total > PANIER_HAUT) return REMISE_PANIER_HAUT;
    if (total >= PANIER_BAS) return REMISE_PANIER_BAS;
    return 0;
  }

  function rangDe(order: Order) {
    const f = fidelite[clePhone(order.clientTelephone)];
    return f ? f.achats + 1 : 0;
  }

  async function marquerContact(order: Order) {
    try {
      await fetch(`/api/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ marquerContact: true }),
      });
      loadOrders();
    } catch {
      // le lien WhatsApp s'ouvre quand meme
    }
  }

  async function marquerMessageRemise(order: Order) {
    try {
      await fetch(`/api/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ remiseMessage: true, marquerContact: true }),
      });
      loadOrders();
    } catch {
      // le lien WhatsApp s'ouvre quand meme
    }
  }

  // Ecarter, retablir ou annuler une remise
  async function actionRemise(
    order: Order,
    action: "ecarter" | "retablir" | "annuler",
    question: string
  ) {
    if (question) {
      const ok = window.confirm(question);
      if (!ok) return;
    }

    setOccupe(order.id);
    setMessage(null);

    try {
      const res: Response = await fetch("/api/orders/remise", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: order.id, action }),
      });

      const data: any = await res.json();

      if (res.ok) {
        setMessage(data?.avertissement || L("C'est fait", "\u062A\u0645"));
        loadOrders();
        loadFidelite();
      } else {
        setMessage(data?.error || "Erreur");
      }
    } catch (e: any) {
      setMessage(e?.message ?? "Erreur de connexion");
    } finally {
      setOccupe(null);
    }
  }

  async function appliquerRemise(order: Order, code: number) {
    const avant = Math.round(order.total || 0);
    const apres =
      Number(code) === 10 ? Math.round(avant * 0.9) : Math.max(0, avant - Number(code));

    const ok = window.confirm(
      L(
        `Appliquer une remise de ${libelleRemise(code)} sur la commande ${
          order.numero
        } ? Le total passera de ${avant} a ${apres}.`,
        `${libelleRemise(code)} \u061F`
      )
    );
    if (!ok) return;

    setOccupe(order.id);
    setMessage(null);

    try {
      const res: Response = await fetch(`/api/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ appliquerRemise: code }),
      });

      const data: any = await res.json();

      if (res.ok) {
        setMessage(data?.avertissement || L("Remise appliqu\u00E9e", "\u062A\u0645"));
        loadOrders();
        loadFidelite();
      } else {
        setMessage(data?.error || "Erreur");
      }
    } catch (e: any) {
      setMessage(e?.message ?? "Erreur de connexion");
    } finally {
      setOccupe(null);
    }
  }

  async function retireAuMagasin(order: Order) {
    const ok = window.confirm(
      L(
        `La cliente a bien r\u00E9cup\u00E9r\u00E9 la commande ${order.numero} ? Elle sera enregistr\u00E9e comme vente magasin de ${Math.round(
          order.total
        )} dh et passera en Livr\u00E9e. Le stock ne bouge pas.`,
        "\u062A\u0623\u0643\u064A\u062F \u061F"
      )
    );
    if (!ok) return;

    setOccupe(order.id);
    setMessage(null);

    try {
      const res: Response = await fetch(`/api/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ retireAuMagasin: true }),
      });

      const data: any = await res.json();

      if (res.ok) {
        setMessage(
          data?.avertissement ||
            L("Vente magasin enregistr\u00E9e", "\u062A\u0645 \u0627\u0644\u062A\u0633\u062C\u064A\u0644")
        );
        loadOrders();
        loadFidelite();
      } else {
        setMessage(data?.error || "Erreur");
      }
    } catch (e: any) {
      setMessage(e?.message ?? "Erreur de connexion");
    } finally {
      setOccupe(null);
    }
  }

  async function handleStatusChange(order: Order, statut: OrderStatus) {
    const res: Response = await fetch(`/api/orders/${order.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ statut }),
    });

    const data: any = await res.json();
    if (data?.avertissement) setMessage(data.avertissement);
    if (!res.ok) setMessage(data?.error || "Erreur");

    loadOrders();
    loadArticles();
    loadFidelite();
  }

  async function marquerRemis(order: Order) {
    await fetch(`/api/orders/${order.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stockARemettre: false }),
    });

    setMessage(L(`Commande ${order.numero} : rappel effac\u00E9`, `${order.numero}`));
    loadOrders();
  }

  async function remettreAuMagasin(order: Order) {
    const ok = window.confirm(
      L(
        `Ajouter les articles de la commande ${order.numero} au stock du magasin ?`,
        "\u0625\u0636\u0627\u0641\u0629 \u0625\u0644\u0649 \u0627\u0644\u0645\u062E\u0632\u0648\u0646 \u061F"
      )
    );
    if (!ok) return;

    setOccupe(order.id);
    setMessage(null);

    try {
      const res: Response = await fetch(`/api/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ remettreAuMagasin: true }),
      });

      const data: any = await res.json();

      if (res.ok) {
        setMessage(
          data?.avertissement ||
            L("Articles ajout\u00E9s au stock du magasin", "\u062A\u0645\u062A \u0627\u0644\u0625\u0636\u0627\u0641\u0629")
        );
        loadOrders();
        loadArticles();
      } else {
        setMessage(data?.error || "Erreur");
      }
    } catch (e: any) {
      setMessage(e?.message ?? "Erreur de connexion");
    } finally {
      setOccupe(null);
    }
  }

  // La note interne ne part jamais sur l'etiquette du colis
  async function handleNoteBlur(order: Order, note: string) {
    if (note === (order.noteInterne || "")) return;

    await fetch(`/api/orders/${order.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ noteInterne: note }),
    });

    loadOrders();
  }

  async function ajouterArticleCommande(order: Order, a: ArticleStock) {
    if (stockMagasin(a) <= 0) {
      setMessage(
        L(
          `${a.nom} : aucune pi\u00E8ce au magasin, ajout impossible`,
          `${a.nom} : \u0646\u0641\u0627\u062F \u0627\u0644\u0645\u062E\u0632\u0648\u0646`
        )
      );
      return;
    }

    const res: Response = await fetch("/api/orders/lignes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId: order.id, productId: a.id, quantite: 1 }),
    });

    const data: any = await res.json();

    if (res.ok) {
      setMessage(L(`${a.nom} ajout\u00E9 \u00E0 la commande ${order.numero}`, a.nom));
      if (data?.avertissements?.length > 0) setMessage(data.avertissements.join(" | "));
      setRechercheAjout("");
      setAjoutPour(null);
      loadOrders();
      loadArticles();
    } else {
      setMessage(data?.error || "Erreur");
    }
  }

  async function retirerUne(order: Order, index: number, p: Produit) {
    const ok = window.confirm(
      L(`Enlever une pi\u00E8ce de ${p.nom} ?`, "\u062D\u0630\u0641 \u0642\u0637\u0639\u0629 \u061F")
    );
    if (!ok) return;

    const res: Response = await fetch(
      `/api/orders/lignes?orderId=${order.id}&index=${index}&quantite=1`,
      { method: "DELETE" }
    );

    const data: any = await res.json();

    if (res.ok) {
      if (data?.avertissements?.length > 0) setMessage(data.avertissements.join(" | "));
      else setMessage(L("Une pi\u00E8ce retir\u00E9e", "\u062A\u0645"));
      loadOrders();
      loadArticles();
    } else {
      setMessage(data?.error || "Erreur");
    }
  }

  async function retirerArticleCommande(order: Order, index: number) {
    const ok = window.confirm(
      L("Retirer cet article de la commande ?", "\u062D\u0630\u0641 \u061F")
    );
    if (!ok) return;

    const res: Response = await fetch(`/api/orders/lignes?orderId=${order.id}&index=${index}`, {
      method: "DELETE",
    });

    const data: any = await res.json();

    if (res.ok) {
      if (data?.avertissements?.length > 0) setMessage(data.avertissements.join(" | "));
      else setMessage(L("Article retir\u00E9", "\u062A\u0645 \u0627\u0644\u062D\u0630\u0641"));
      loadOrders();
      loadArticles();
    } else {
      setMessage(data?.error || "Erreur");
    }
  }

  function ajouterAuPanier(a: ArticleStock) {
    const dispo = stockMagasin(a);

    if (dispo <= 0) {
      setMessage(
        L(
          `${a.nom} : aucune pi\u00E8ce au magasin, commande impossible`,
          `${a.nom} : \u0646\u0641\u0627\u062F \u0627\u0644\u0645\u062E\u0632\u0648\u0646`
        )
      );
      return;
    }

    const existe = panier.find((l) => l.productId === a.id);

    if (existe) {
      if (existe.quantite + 1 > dispo) {
        setMessage(L(`${a.nom} : seulement ${dispo} pi\u00E8ce(s) au magasin`, `${a.nom} : ${dispo}`));
        return;
      }

      setPanier(
        panier.map((l) =>
          l.productId === a.id
            ? { ...l, quantite: l.quantite + 1, montant: l.montant + (a.prix || 0) }
            : l
        )
      );
    } else {
      setPanier([
        ...panier,
        {
          productId: a.id,
          nom: a.nom,
          couleur: a.couleur,
          taille: a.taille,
          quantite: 1,
          montant: a.prix || 0,
          disponible: dispo,
        },
      ]);
    }

    setMessage(null);
    setRecherche("");
  }

  function majLigne(productId: string, champ: "quantite" | "montant", valeur: string) {
    setPanier(
      panier.map((l) => (l.productId === productId ? { ...l, [champ]: Number(valeur) || 0 } : l))
    );
  }

  const lignesInvalides = panier.filter(
    (l) => l.disponible <= 0 || l.quantite > l.disponible || l.quantite <= 0
  );
  const commandeBloquee = panier.length === 0 || lignesInvalides.length > 0;

  async function ajouterCommande(e: FormEvent) {
    e.preventDefault();
    if (commandeBloquee) return;

    const res: Response = await fetch("/api/orders/manuel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clientNom,
        clientTelephone,
        clientVille,
        clientAdresse,
        lignes: panier.map((l) => ({
          productId: l.productId,
          quantite: l.quantite,
          montant: l.montant,
        })),
      }),
    });

    const data: any = await res.json();

    if (res.ok) {
      setMessage(
        L(
          "Commande ajout\u00E9e, stock magasin d\u00E9duit",
          "\u062A\u0645\u062A \u0627\u0644\u0625\u0636\u0627\u0641\u0629"
        )
      );
      if (data && data.avertissements && data.avertissements.length > 0) {
        setMessage(data.avertissements.join(" | "));
      }
      setPanier([]);
      setClientNom("");
      setClientTelephone("");
      setClientVille("");
      setClientAdresse("");
      loadOrders();
      loadArticles();
    } else {
      setMessage(data?.error || "Erreur");
    }
  }

  async function supprimerCommande(order: Order) {
    const avertissement =
      order.wooId < 0
        ? L(
            "Les pi\u00E8ces reviendront au stock magasin.",
            "\u0633\u062A\u0639\u0648\u062F \u0644\u0644\u0645\u062E\u0632\u0648\u0646"
          )
        : L(
            "Les pi\u00E8ces ne reviennent PAS automatiquement.",
            "\u0644\u0646 \u062A\u0639\u0648\u062F \u062A\u0644\u0642\u0627\u0626\u064A\u0627"
          );

    const ok = window.confirm(
      L(`Supprimer la commande ${order.numero} ? ${avertissement}`, "\u062D\u0630\u0641 \u061F")
    );
    if (!ok) return;

    const res: Response = await fetch(`/api/orders/gestion?id=${order.id}`, { method: "DELETE" });
    const data: any = await res.json();
    if (data?.avertissement) setMessage(data.avertissement);

    loadOrders();
    loadArticles();
  }

  async function fusionner(groupe: Groupe) {
    const ok = window.confirm(
      L(`Fusionner ces ${groupe.commandes.length} commandes ?`, "\u062F\u0645\u062C \u061F")
    );
    if (!ok) return;

    await fetch("/api/orders/gestion", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: groupe.commandes.map((c) => c.id) }),
    });
    loadOrders();
    loadFidelite();
  }

  const commandesWeb = orders.filter((o) => o.wooId > 0);
  const commandesInstagram = orders.filter((o) => o.wooId < 0);
  const base = onglet === "web" ? commandesWeb : commandesInstagram;

  const ft = filtreTexte.toLowerCase().trim();
  const maintenant = Date.now();
  const seuil =
    filtrePeriode === "jour"
      ? maintenant - 24 * 60 * 60 * 1000
      : filtrePeriode === "7"
      ? maintenant - 7 * 24 * 60 * 60 * 1000
      : filtrePeriode === "30"
      ? maintenant - 30 * 24 * 60 * 60 * 1000
      : 0;

  const liste = base.filter((o) => {
    if (filtreStatut === "RAPPEL") {
      if (!o.stockARemettre) return false;
    } else if (filtreStatut === "REMISE") {
      if (palierFidelite(o) === 0 && remisePanier(o) === 0) return false;
    } else if (filtreStatut && o.statut !== filtreStatut) {
      return false;
    }

    if (seuil && new Date(o.dateCommande).getTime() < seuil) return false;
    if (!ft) return true;

    const texte = [
      o.numero,
      o.clientNom,
      o.clientTelephone,
      o.clientVille,
      o.clientAdresse,
      o.appelePar,
      o.noteInterne,
      ...(o.produits || []).map((p) => `${p.nom} ${p.couleur || ""} ${p.taille || ""}`),
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return texte.includes(ft);
  });

  const groupes = grouper(liste);
  const rangees = groupes.flatMap((g) =>
    g.commandes.map((o, i) => ({ o, g, premier: i === 0, multiple: g.commandes.length > 1 }))
  );

  const r = recherche.toLowerCase().trim();
  const resultats =
    r.length < 2
      ? []
      : articles
          .filter((a) => {
            const texte = [a.nom, a.couleur, a.taille].filter(Boolean).join(" ").toLowerCase();
            return texte.includes(r);
          })
          .slice(0, 15);

  const ra = rechercheAjout.toLowerCase().trim();
  const resultatsAjout =
    ra.length < 2
      ? []
      : articles
          .filter((a) => {
            const texte = [a.nom, a.couleur, a.taille].filter(Boolean).join(" ").toLowerCase();
            return texte.includes(ra);
          })
          .slice(0, 12);

  const totalPanier = panier.reduce((s, l) => s + (l.montant || 0), 0);
  const nbColonnes = onglet === "web" ? 13 : 12;
  const nbRappels = base.filter((o) => o.stockARemettre).length;
  const nbRemises = base.filter((o) => palierFidelite(o) > 0 || remisePanier(o) > 0).length;

  return (
    <div>
      <div className="page-header">
        <h1>{t("orders_title")}</h1>
        {onglet === "web" && (
          <button className="btn-primary" onClick={() => synchroniser(false)} disabled={syncing}>
            {syncing ? t("orders_syncing") : t("orders_sync")}
          </button>
        )}
      </div>

      <div className="lang-switcher" style={{ marginBottom: 14 }}>
        <button
          type="button"
          className={onglet === "web" ? "active" : ""}
          onClick={() => setOnglet("web")}
          style={{ padding: "8px 16px", fontSize: 14 }}
        >
          {L("Commandes site web", "\u0637\u0644\u0628\u0627\u062A \u0627\u0644\u0645\u0648\u0642\u0639")} ({commandesWeb.length})
        </button>
        <button
          type="button"
          className={onglet === "instagram" ? "active" : ""}
          onClick={() => setOnglet("instagram")}
          style={{ padding: "8px 16px", fontSize: 14 }}
        >
          Instagram ({commandesInstagram.length})
        </button>
      </div>

      {nbRemises > 0 && (
        <div
          style={{
            background: "#ffedd5",
            border: "2px solid #b45309",
            borderRadius: 12,
            padding: "12px 14px",
            marginBottom: 14,
            fontSize: 13,
            fontWeight: 700,
            color: "#9a3412",
          }}
        >
          {L(`${nbRemises} commande(s) ouvrent droit \u00E0 une remise.`, `${nbRemises}`)}
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setFiltreStatut("REMISE")}
            style={{ ...petitBouton, marginInlineStart: 10 }}
          >
            {L("Les afficher", "\u0639\u0631\u0636")}
          </button>
        </div>
      )}

      {nbRappels > 0 && (
        <div
          style={{
            background: "#fffbeb",
            border: "2px solid #f59e0b",
            borderRadius: 12,
            padding: "12px 14px",
            marginBottom: 14,
            fontSize: 13,
            fontWeight: 700,
            color: "#b45309",
          }}
        >
          {L(
            `${nbRappels} commande(s) dont les articles sont \u00E0 remettre en stock.`,
            `${nbRappels}`
          )}
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setFiltreStatut("RAPPEL")}
            style={{ ...petitBouton, marginInlineStart: 10 }}
          >
            {L("Les afficher", "\u0639\u0631\u0636")}
          </button>
        </div>
      )}

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
        <input
          placeholder={L(
            "Rechercher : num\u00E9ro, nom, t\u00E9l\u00E9phone, article, note...",
            "\u0628\u062D\u062B"
          )}
          value={filtreTexte}
          onChange={(e) => setFiltreTexte(e.target.value)}
          className="notes-input"
          style={{ width: 320 }}
        />
        <button
          type="button"
          className={filtrePeriode === "" ? "btn-primary" : "btn-secondary"}
          onClick={() => setFiltrePeriode("")}
          style={petitBouton}
        >
          {L("Tout", "\u0627\u0644\u0643\u0644")}
        </button>
        <button
          type="button"
          className={filtrePeriode === "jour" ? "btn-primary" : "btn-secondary"}
          onClick={() => setFiltrePeriode("jour")}
          style={petitBouton}
        >
          {L("Aujourd'hui", "\u0627\u0644\u064A\u0648\u0645")}
        </button>
        <button
          type="button"
          className={filtrePeriode === "7" ? "btn-primary" : "btn-secondary"}
          onClick={() => setFiltrePeriode("7")}
          style={petitBouton}
        >
          {L("7 jours", "7")}
        </button>
        <button
          type="button"
          className={filtrePeriode === "30" ? "btn-primary" : "btn-secondary"}
          onClick={() => setFiltrePeriode("30")}
          style={petitBouton}
        >
          {L("30 jours", "30")}
        </button>
      </div>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
        <button
          type="button"
          className={filtreStatut === "" ? "btn-primary" : "btn-secondary"}
          onClick={() => setFiltreStatut("")}
          style={petitBouton}
        >
          {L("Tous les statuts", "\u0643\u0644 \u0627\u0644\u062D\u0627\u0644\u0627\u062A")} ({base.length})
        </button>
        {nbRemises > 0 && (
          <button
            type="button"
            className={filtreStatut === "REMISE" ? "btn-primary" : "btn-secondary"}
            onClick={() => setFiltreStatut("REMISE")}
            style={petitBouton}
          >
            {L("Remises", "\u0627\u0644\u062A\u062E\u0641\u064A\u0636\u0627\u062A")} ({nbRemises})
          </button>
        )}
        {nbRappels > 0 && (
          <button
            type="button"
            className={filtreStatut === "RAPPEL" ? "btn-primary" : "btn-secondary"}
            onClick={() => setFiltreStatut("RAPPEL")}
            style={petitBouton}
          >
            {L("\u00C0 remettre en stock", "\u0644\u0644\u0625\u0631\u062C\u0627\u0639")} ({nbRappels})
          </button>
        )}
        {STATUS_LIST.map((s) => {
          const nb = base.filter((o) => o.statut === s).length;
          if (nb === 0) return null;
          return (
            <button
              key={s}
              type="button"
              className={filtreStatut === s ? "btn-primary" : "btn-secondary"}
              onClick={() => setFiltreStatut(s)}
              style={petitBouton}
            >
              {ar ? STATUS_CONFIG[s].labelAr : STATUS_CONFIG[s].labelFr} ({nb})
            </button>
          );
        })}
      </div>

      {onglet === "web" && (
        <p className="sync-msg">
          {L(
            "Synchronisation automatique activ\u00E9e",
            "\u0645\u0632\u0627\u0645\u0646\u0629 \u062A\u0644\u0642\u0627\u0626\u064A\u0629"
          )}
          {derniereSync ? ` - ${derniereSync.toLocaleTimeString(locale)}` : ""}
        </p>
      )}
      {message && <p className="sync-msg">{message}</p>}

      {onglet === "instagram" && (
        <form onSubmit={ajouterCommande} style={{ marginBottom: 18 }}>
          <div className="stock-form" style={{ flexDirection: "column", alignItems: "stretch" }}>
            <input
              placeholder={L("Rechercher un article dans le stock magasin...", "\u0628\u062D\u062B")}
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              style={{ width: "100%" }}
            />

            {resultats.length > 0 && (
              <div
                style={{
                  border: "1px solid #efe1e2",
                  borderRadius: 8,
                  maxHeight: 220,
                  overflowY: "auto",
                  background: "white",
                }}
              >
                {resultats.map((a) => {
                  const dispo = stockMagasin(a);
                  const rupture = dispo <= 0;

                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => ajouterAuPanier(a)}
                      disabled={rupture}
                      style={{
                        display: "block",
                        width: "100%",
                        textAlign: "start",
                        border: "none",
                        borderBottom: "1px solid #fdf6f7",
                        background: rupture ? "#fef2f2" : "transparent",
                        padding: "8px 10px",
                        cursor: rupture ? "not-allowed" : "pointer",
                        fontSize: 13,
                        opacity: rupture ? 0.7 : 1,
                      }}
                    >
                      <strong>{a.nom}</strong>
                      {a.couleur ? " - " + a.couleur : ""}
                      {a.taille ? " - " + a.taille : ""}
                      {" | " + motStock + " "}
                      <span style={{ color: rupture ? "#b91c1c" : "#166534", fontWeight: 700 }}>
                        {dispo}
                      </span>
                      {a.prix ? " | " + a.prix : ""}
                      {rupture && (
                        <span
                          style={{
                            ...pastille,
                            background: "#fee2e2",
                            color: "#991b1b",
                            marginInlineStart: 8,
                          }}
                        >
                          {motRupture}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {panier.length > 0 && (
            <div className="table-wrap" style={{ marginBottom: 12 }}>
              <table>
                <thead>
                  <tr>
                    <th>{t("col_products")}</th>
                    <th>{L("Couleur", "\u0627\u0644\u0644\u0648\u0646")}</th>
                    <th>{L("Taille", "\u0627\u0644\u0645\u0642\u0627\u0633")}</th>
                    <th>{motStock}</th>
                    <th>{L("Quantit\u00E9", "\u0627\u0644\u0643\u0645\u064A\u0629")}</th>
                    <th>{L("Montant", "\u0627\u0644\u0645\u0628\u0644\u063A")}</th>
                    <th>{t("col_actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {panier.map((l) => {
                    const trop = l.quantite > l.disponible || l.disponible <= 0;

                    return (
                      <tr key={l.productId} style={{ background: trop ? "#fef2f2" : undefined }}>
                        <td>{l.nom}</td>
                        <td>
                          <Variante valeur={l.couleur || undefined} fond="#e0e7ff" texte="#3730a3" />
                        </td>
                        <td>
                          <Variante valeur={l.taille || undefined} fond="#fce7f3" texte="#9d174d" />
                        </td>
                        <td
                          style={{
                            fontWeight: 700,
                            color: l.disponible > 0 ? "#166534" : "#b91c1c",
                          }}
                        >
                          {l.disponible}
                        </td>
                        <td>
                          <input
                            type="number"
                            min={1}
                            max={l.disponible}
                            value={l.quantite}
                            onChange={(e) => majLigne(l.productId, "quantite", e.target.value)}
                            className="notes-input"
                            style={{
                              width: 65,
                              borderColor: trop ? "#b91c1c" : undefined,
                              color: trop ? "#b91c1c" : undefined,
                              fontWeight: trop ? 700 : undefined,
                            }}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            value={l.montant}
                            onChange={(e) => majLigne(l.productId, "montant", e.target.value)}
                            className="notes-input"
                            style={{ width: 85, fontWeight: 700 }}
                          />
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn-link danger"
                            onClick={() =>
                              setPanier(panier.filter((x) => x.productId !== l.productId))
                            }
                          >
                            {t("delete")}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {lignesInvalides.length > 0 && (
            <p style={{ color: "#b91c1c", fontWeight: 700, fontSize: 13, margin: "0 0 10px" }}>
              {L(
                "Quantit\u00E9 sup\u00E9rieure au stock du magasin : la commande ne peut pas \u00EAtre enregistr\u00E9e.",
                "\u0627\u0644\u0643\u0645\u064A\u0629 \u0623\u0643\u0628\u0631 \u0645\u0646 \u0627\u0644\u0645\u062E\u0632\u0648\u0646"
              )}
            </p>
          )}

          <div className="stock-form">
            <input
              placeholder={L("Nom de la cliente *", "\u0627\u0633\u0645 \u0627\u0644\u0632\u0628\u0648\u0646\u0629")}
              value={clientNom}
              onChange={(e) => setClientNom(e.target.value)}
              required
            />
            <input
              placeholder={L("T\u00E9l\u00E9phone *", "\u0627\u0644\u0647\u0627\u062A\u0641")}
              value={clientTelephone}
              onChange={(e) => setClientTelephone(e.target.value)}
              required
            />
            <input
              placeholder={L("Ville", "\u0627\u0644\u0645\u062F\u064A\u0646\u0629")}
              value={clientVille}
              onChange={(e) => setClientVille(e.target.value)}
            />
            <input
              placeholder={L("Adresse", "\u0627\u0644\u0639\u0646\u0648\u0627\u0646")}
              value={clientAdresse}
              onChange={(e) => setClientAdresse(e.target.value)}
            />
            <div style={{ display: "flex", alignItems: "center", fontWeight: 700 }}>
              {L("Total", "\u0627\u0644\u0645\u062C\u0645\u0648\u0639")} : {totalPanier}
            </div>
            <button type="submit" className="btn-primary" disabled={commandeBloquee}>
              {L("Ajouter la commande", "\u0625\u0636\u0627\u0641\u0629 \u0627\u0644\u0637\u0644\u0628")}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <p>...</p>
      ) : rangees.length === 0 ? (
        <p className="empty">{t("orders_empty")}</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{L("Date et heure", "\u0627\u0644\u062A\u0627\u0631\u064A\u062E \u0648\u0627\u0644\u0633\u0627\u0639\u0629")}</th>
                <th>{t("col_status")}</th>
                <th>{t("col_number")}</th>
                <th>{t("col_client")}</th>
                <th>{t("col_phone")}</th>
                <th>{t("col_address")}</th>
                <th>{t("col_products")}</th>
                <th>{L("Couleur", "\u0627\u0644\u0644\u0648\u0646")}</th>
                <th>{L("Taille", "\u0627\u0644\u0645\u0642\u0627\u0633")}</th>
                <th>{t("col_total")}</th>
                <th>{L("Note interne", "\u0645\u0644\u0627\u062D\u0638\u0629 \u062F\u0627\u062E\u0644\u064A\u0629")}</th>
                {onglet === "web" && (
                  <th>{L("Confirmation", "\u0627\u0644\u062A\u0623\u0643\u064A\u062F")}</th>
                )}
                <th>{t("col_actions")}</th>
              </tr>
            </thead>
            <tbody>
              {rangees.map(({ o, g, premier, multiple }) => {
                const pFidelite = palierFidelite(o);
                const pPanier = remisePanier(o);
                const code = pFidelite > 0 ? pFidelite : pPanier;
                const rang = rangDe(o);
                const retrait = String(o.statut) === "RETRAIT_MAGASIN";

                const note = o.noteInterne || "";
                const noteOuverte = Boolean(notesOuvertes[o.id]);
                const noteLongue = note.length > NOTE_COURTE;

                const fond =
                  code > 0
                    ? "#ffedd5"
                    : o.stockARemettre
                    ? "#fff7ed"
                    : STATUS_CONFIG[o.statut].bg + "55";

                const texteRemise =
                  pFidelite > 0 ? messageFidelite(pFidelite) : messagePanier(pPanier);

                return (
                  <Fragment key={o.id}>
                    <tr
                      style={{
                        backgroundColor: fond,
                        borderInlineStart:
                          code > 0
                            ? "5px solid #b45309"
                            : multiple
                            ? "4px solid #f59e0b"
                            : undefined,
                      }}
                    >
                      <td style={{ whiteSpace: "nowrap" }}>
                        <div style={{ fontWeight: 700, fontSize: 13 }}>{jourDe(o.dateCommande)}</div>
                        <div style={{ fontSize: 15, fontWeight: 800, color: "#4b508f" }}>
                          {heureDe(o.dateCommande)}
                        </div>
                      </td>

                      <td>
                        <div
                          style={{
                            display: "inline-block",
                            padding: "7px 14px",
                            borderRadius: 999,
                            fontSize: 12,
                            fontWeight: 800,
                            whiteSpace: "nowrap",
                            background: STATUS_CONFIG[o.statut].bg,
                            color: STATUS_CONFIG[o.statut].color,
                            border: `1px solid ${STATUS_CONFIG[o.statut].color}33`,
                          }}
                        >
                          {ar ? STATUS_CONFIG[o.statut].labelAr : STATUS_CONFIG[o.statut].labelFr}
                        </div>
                        <select
                          value={o.statut}
                          onChange={(e) => handleStatusChange(o, e.target.value as OrderStatus)}
                          style={{ display: "block", marginTop: 6, fontSize: 12 }}
                        >
                          {STATUS_LIST.map((s) => (
                            <option key={s} value={s}>
                              {ar ? STATUS_CONFIG[s].labelAr : STATUS_CONFIG[s].labelFr}
                            </option>
                          ))}
                        </select>

                        {retrait && (
                          <button
                            type="button"
                            style={boutonRetrait}
                            onClick={() => retireAuMagasin(o)}
                            disabled={occupe === o.id}
                          >
                            {occupe === o.id
                              ? "..."
                              : L(
                                  "R\u00E9cup\u00E9r\u00E9e par la cliente",
                                  "\u062A\u0645 \u0627\u0644\u0627\u0633\u062A\u0644\u0627\u0645"
                                )}
                          </button>
                        )}

                        {o.stockARemettre && (
                          <div style={{ marginTop: 6 }}>
                            <div
                              style={{
                                ...pastille,
                                background: "#fed7aa",
                                color: "#9a3412",
                                whiteSpace: "normal",
                                lineHeight: 1.4,
                              }}
                            >
                              {L(
                                "Articles \u00E0 remettre en stock",
                                "\u0623\u0639\u062F \u0644\u0644\u0645\u062E\u0632\u0648\u0646"
                              )}
                            </div>

                            <button
                              type="button"
                              style={boutonMagasin}
                              onClick={() => remettreAuMagasin(o)}
                              disabled={occupe === o.id}
                            >
                              {occupe === o.id
                                ? "..."
                                : L("Remettre au magasin", "\u0625\u0644\u0649 \u0627\u0644\u0645\u062A\u062C\u0631")}
                            </button>

                            <button
                              type="button"
                              style={boutonRemis}
                              onClick={() => marquerRemis(o)}
                              disabled={occupe === o.id}
                            >
                              {L("Remis sur le site", "\u0639\u0644\u0649 \u0627\u0644\u0645\u0648\u0642\u0639")}
                            </button>
                          </div>
                        )}
                      </td>

                      <td>
                        {o.numero}
                        {multiple && premier && (
                          <div style={{ fontSize: 10, color: "#b45309", fontWeight: 700, marginTop: 4 }}>
                            {L(
                              `${g.commandes.length} commandes - m\u00EAme num\u00E9ro`,
                              `${g.commandes.length}`
                            )}
                          </div>
                        )}
                      </td>

                      <td>
                        <input
                          defaultValue={o.clientNom}
                          onBlur={(e) => modifier(o, "clientNom", e.target.value)}
                          className="notes-input"
                          style={{ width: 130 }}
                        />
                      </td>

                      <td>
                        <input
                          defaultValue={o.clientTelephone}
                          onBlur={(e) => modifier(o, "clientTelephone", e.target.value)}
                          className="notes-input"
                          style={{ width: 125, fontWeight: 700 }}
                        />

                        <div>
                          <a href={lienWhatsApp(o, false)} target="_blank" rel="noopener noreferrer" style={lienTelephone} onClick={() => marquerContact(o)}>
                            WhatsApp
                          </a>
                        </div>

                        {o.appelePar && (
                          <div
                            style={{
                              fontSize: 11,
                              fontWeight: 700,
                              color: "#166534",
                              marginTop: 5,
                              lineHeight: 1.4,
                            }}
                          >
                            {L("Contact\u00E9e par", "\u062A\u0645 \u0627\u0644\u0627\u062A\u0635\u0627\u0644")} {o.appelePar}
                            <div style={{ fontWeight: 400, color: "#8a6b6c" }}>
                              {jourDe(o.appeleA)} {heureDe(o.appeleA)}
                            </div>
                          </div>
                        )}
                      </td>

                      <td>
                        <input
                          defaultValue={o.clientAdresse || ""}
                          onBlur={(e) => modifier(o, "clientAdresse", e.target.value)}
                          className="notes-input"
                          placeholder={L("Adresse", "\u0627\u0644\u0639\u0646\u0648\u0627\u0646")}
                          style={{ width: 160 }}
                        />
                        <input
                          defaultValue={o.clientVille || ""}
                          onBlur={(e) => modifier(o, "clientVille", e.target.value)}
                          className="notes-input"
                          placeholder={L("Ville", "\u0627\u0644\u0645\u062F\u064A\u0646\u0629")}
                          style={{ width: 160, marginTop: 4 }}
                        />
                      </td>

                      <td>
                        <ul style={listeNue}>
                          {o.produits?.map((p, i) => (
                            <li key={i} style={{ marginBottom: 6 }}>
                              {p.nom} x {p.quantite}
                              {Number(p.quantite) > 1 && (
                                <button type="button" style={boutonMoins} onClick={() => retirerUne(o, i, p)} title={L("Enlever une piece", "\u062D\u0630\u0641 \u0642\u0637\u0639\u0629")}>
                                  &minus;
                                </button>
                              )}
                              <button
                                type="button"
                                className="btn-link danger"
                                onClick={() => retirerArticleCommande(o, i)}
                                style={{ marginInlineStart: 6, fontSize: 11 }}
                              >
                                x
                              </button>
                            </li>
                          ))}
                        </ul>
                        <button
                          type="button"
                          style={boutonAjout}
                          onClick={() => {
                            setAjoutPour(ajoutPour === o.id ? null : o.id);
                            setRechercheAjout("");
                          }}
                        >
                          {L("+ Ajouter un article", "+ \u0625\u0636\u0627\u0641\u0629")}
                        </button>
                      </td>
                      <td>
                        <ul style={listeNue}>
                          {o.produits?.map((p, i) => (
                            <li key={i} style={{ marginBottom: 6 }}>
                              <Variante valeur={p.couleur} fond="#e0e7ff" texte="#3730a3" />
                            </li>
                          ))}
                        </ul>
                      </td>
                      <td>
                        <ul style={listeNue}>
                          {o.produits?.map((p, i) => (
                            <li key={i} style={{ marginBottom: 6 }}>
                              <Variante valeur={p.taille} fond="#fce7f3" texte="#9d174d" />
                            </li>
                          ))}
                        </ul>
                      </td>

                      <td>
                        <div style={{ fontWeight: 700 }}>{o.total}</div>

                        {o.remiseFidelite > 0 && (
                          <div style={{ marginTop: 5 }}>
                            <div style={{ ...pastille, background: "#a7f3d0", color: "#065f46" }}>
                              {L(
                                `Remise ${libelleRemise(o.remiseFidelite)}`,
                                `${libelleRemise(o.remiseFidelite)}`
                              )}
                            </div>

                            <div>
                              <button
                                type="button"
                                style={boutonAnnulerRemise}
                                onClick={() =>
                                  actionRemise(
                                    o,
                                    "annuler",
                                    L(
                                      `Annuler la remise de ${libelleRemise(
                                        o.remiseFidelite
                                      )} sur la commande ${
                                        o.numero
                                      } ? Le total sera recalcul\u00E9 \u00E0 partir des articles.`,
                                      "\u0625\u0644\u063A\u0627\u0621 \u0627\u0644\u062A\u062E\u0641\u064A\u0636 \u061F"
                                    )
                                  )
                                }
                                disabled={occupe === o.id}
                              >
                                {occupe === o.id
                                  ? "..."
                                  : L(
                                      "Annuler la remise",
                                      "\u0625\u0644\u063A\u0627\u0621 \u0627\u0644\u062A\u062E\u0641\u064A\u0636"
                                    )}
                              </button>
                            </div>
                          </div>
                        )}

                        {o.remiseFidelite < 0 && (
                          <div style={{ marginTop: 5 }}>
                            <div style={{ ...pastille, background: "#e2e8f0", color: "#475569" }}>
                              {L("Remise \u00E9cart\u00E9e", "\u0645\u0644\u063A\u0627\u0629")}
                            </div>

                            <div>
                              <button
                                type="button"
                                className="btn-link"
                                onClick={() => actionRemise(o, "retablir", "")}
                                disabled={occupe === o.id}
                                style={{ fontSize: 11 }}
                              >
                                {L("R\u00E9tablir", "\u0625\u0631\u062C\u0627\u0639")}
                              </button>
                            </div>
                          </div>
                        )}

                        {code > 0 && premier && (
                          <div style={{ marginTop: 6 }}>
                            <div
                              style={{
                                ...pastille,
                                background: "#fed7aa",
                                color: "#9a3412",
                                whiteSpace: "normal",
                                lineHeight: 1.4,
                              }}
                            >
                              {pFidelite > 0
                                ? L(
                                    `${rang}e commande \u2014 remise ${libelleRemise(pFidelite)}`,
                                    `${rang} \u2014 ${libelleRemise(pFidelite)}`
                                  )
                                : L(
                                    `Panier \u2014 remise ${libelleRemise(pPanier)}`,
                                    `${libelleRemise(pPanier)}`
                                  )}
                            </div>

                            <div>
                              <a href={lienTexte(o, texteRemise)} target="_blank" rel="noopener noreferrer" style={lienRemise} onClick={() => marquerMessageRemise(o)}>
                                {o.remiseMessage
                                  ? L("Renvoyer le message", "\u0625\u0639\u0627\u062F\u0629")
                                  : L("Envoyer le message", "\u0625\u0631\u0633\u0627\u0644")}
                              </a>
                            </div>

                            {multiple ? (
                              <div
                                style={{
                                  fontSize: 11,
                                  fontWeight: 700,
                                  color: "#b45309",
                                  marginTop: 6,
                                  lineHeight: 1.4,
                                }}
                              >
                                {L(
                                  `Fusionnez d'abord les ${g.commandes.length} commandes`,
                                  "\u0627\u062F\u0645\u062C \u0623\u0648\u0644\u0627"
                                )}
                              </div>
                            ) : (
                              <div>
                                <button
                                  type="button"
                                  style={pFidelite > 0 ? boutonAppliquer : boutonAppliquerPanier}
                                  onClick={() => appliquerRemise(o, code)}
                                  disabled={occupe === o.id}
                                >
                                  {occupe === o.id
                                    ? "..."
                                    : L(`Appliquer -${libelleRemise(code)}`, `-${libelleRemise(code)}`)}
                                </button>
                              </div>
                            )}

                            <div>
                              <button
                                type="button"
                                style={boutonEcarter}
                                onClick={() =>
                                  actionRemise(
                                    o,
                                    "ecarter",
                                    L(
                                      `Ne pas accorder cette remise sur la commande ${o.numero} ? Le total ne change pas, et la cliente y aura encore droit sur sa prochaine commande.`,
                                      "\u0639\u062F\u0645 \u0627\u0644\u0645\u0646\u062D \u061F"
                                    )
                                  )
                                }
                                disabled={occupe === o.id}
                              >
                                {occupe === o.id
                                  ? "..."
                                  : L("Ne pas accorder", "\u0639\u062F\u0645 \u0627\u0644\u0645\u0646\u062D")}
                              </button>
                            </div>
                          </div>
                        )}
                      </td>

                      <td style={{ verticalAlign: "top" }}>
                        <textarea
                          defaultValue={note}
                          onBlur={(e) => handleNoteBlur(o, e.target.value)}
                          className="notes-input"
                          rows={noteOuverte ? 7 : 2}
                          placeholder={L("Note interne", "\u0645\u0644\u0627\u062D\u0638\u0629")}
                          style={{
                            width: 190,
                            fontSize: 13,
                            lineHeight: 1.45,
                            resize: "vertical",
                            fontFamily: "inherit",
                          }}
                        />

                        {noteLongue && (
                          <button
                            type="button"
                            className="btn-link"
                            onClick={() =>
                              setNotesOuvertes({ ...notesOuvertes, [o.id]: !noteOuverte })
                            }
                            style={{ fontSize: 11, display: "block" }}
                          >
                            {noteOuverte
                              ? L("R\u00E9duire", "\u062A\u0635\u063A\u064A\u0631")
                              : L("Lire la suite", "\u0627\u0644\u0645\u0632\u064A\u062F")}
                          </button>
                        )}
                      </td>

                      {onglet === "web" && (
                        <td>
                          <a href={lienWhatsApp(o, true)} target="_blank" rel="noopener noreferrer" style={lienConfirmer} onClick={() => marquerContact(o)}>
                            {L("Message WhatsApp", "\u062A\u0623\u0643\u064A\u062F")}
                          </a>
                        </td>
                      )}
                      <td style={{ whiteSpace: "nowrap" }}>
                        {multiple && premier && (
                          <button type="button" style={boutonFusion} onClick={() => fusionner(g)}>
                            {L(`Fusionner (${g.commandes.length})`, "\u062F\u0645\u062C")}
                          </button>
                        )}
                        <button
                          className="btn-link danger"
                          onClick={() => supprimerCommande(o)}
                          type="button"
                        >
                          {t("delete")}
                        </button>
                      </td>
                    </tr>

                    {ajoutPour === o.id && (
                      <tr style={{ background: "#fdf6f7" }}>
                        <td colSpan={nbColonnes}>
                          <div style={{ padding: "6px 0" }}>
                            <input
                              autoFocus
                              placeholder={L(
                                "Rechercher un article dans le stock magasin...",
                                "\u0628\u062D\u062B"
                              )}
                              value={rechercheAjout}
                              onChange={(e) => setRechercheAjout(e.target.value)}
                              className="notes-input"
                              style={{ width: 380 }}
                            />

                            {resultatsAjout.length > 0 && (
                              <div
                                style={{
                                  border: "1px solid #efe1e2",
                                  borderRadius: 8,
                                  maxHeight: 200,
                                  overflowY: "auto",
                                  background: "white",
                                  marginTop: 6,
                                  maxWidth: 560,
                                }}
                              >
                                {resultatsAjout.map((a) => {
                                  const dispo = stockMagasin(a);
                                  const rupture = dispo <= 0;

                                  return (
                                    <button
                                      key={a.id}
                                      type="button"
                                      onClick={() => ajouterArticleCommande(o, a)}
                                      disabled={rupture}
                                      style={{
                                        display: "block",
                                        width: "100%",
                                        textAlign: "start",
                                        border: "none",
                                        borderBottom: "1px solid #fdf6f7",
                                        background: rupture ? "#fef2f2" : "transparent",
                                        padding: "8px 10px",
                                        cursor: rupture ? "not-allowed" : "pointer",
                                        fontSize: 13,
                                        opacity: rupture ? 0.7 : 1,
                                      }}
                                    >
                                      <strong>{a.nom}</strong>
                                      {a.couleur ? " - " + a.couleur : ""}
                                      {a.taille ? " - " + a.taille : ""}
                                      {" | " + motStock + " "}
                                      <span
                                        style={{
                                          color: rupture ? "#b91c1c" : "#166534",
                                          fontWeight: 700,
                                        }}
                                      >
                                        {dispo}
                                      </span>
                                      {a.prix ? " | " + a.prix : ""}
                                      {rupture && (
                                        <span
                                          style={{
                                            ...pastille,
                                            background: "#fee2e2",
                                            color: "#991b1b",
                                            marginInlineStart: 8,
                                          }}
                                        >
                                          {motRupture}
                                        </span>
                                      )}
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
