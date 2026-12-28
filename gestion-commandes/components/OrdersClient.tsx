"use client";

import { useEffect, useRef, useState, FormEvent, Fragment } from "react";
import { useLang } from "./LangProvider";
import { STATUS_CONFIG, STATUS_LIST, OrderStatus } from "@/lib/statusConfig";
import { toWhatsAppNumber } from "@/lib/whatsapp";
import { messageConfirmation, messageFidelite } from "@/lib/messageWhatsapp";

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

type Fidelite = { [cle: string]: { livrees: number; palier: number } };

const INTERVALLE_MS = 120000;

// Deux commandes du meme numero sont regroupees si elles ont ete
// passees a moins de 72 heures d'ecart.
const FENETRE_MS = 72 * 60 * 60 * 1000;

// Statuts pour lesquels une remise n'a plus de sens
const STATUTS_CLOS = ["LIVREE", "ANNULEE", "RETOURNEE", "SUPPRIMEE_SENDIT"];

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

const lienTelephone = {
  background: "#dcfce7",
  color: "#166534",
  border: "none",
  padding: "7px 10px",
  borderRadius: 6,
  fontSize: 12,
  whiteSpace: "nowrap",
  textDecoration: "none",
  display: "inline-block",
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

// Les mouvements de l'application ne concernent que le stock magasin
function stockMagasin(a: ArticleStock) {
  return a.quantiteMagasin || 0;
}

// Le numero de telephone est la seule identite fiable
function clePhone(tel: string) {
  const chiffres = String(tel || "").replace(/\D/g, "");
  return chiffres.slice(-9);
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

  function lienWhatsApp(order: Order, avecMessage: boolean) {
    const numero = toWhatsAppNumber(order.clientTelephone);
    if (!avecMessage) return `https://wa.me/${numero}`;
    return `https://wa.me/${numero}?text=${encodeURIComponent(messageConfirmation(order))}`;
  }

  function lienRemiseWhatsApp(order: Order, palier: number) {
    const numero = toWhatsAppNumber(order.clientTelephone);
    return `https://wa.me/${numero}?text=${encodeURIComponent(messageFidelite(palier))}`;
  }

  // Le palier auquel cette cliente a droit sur cette commande
  function palierDe(order: Order) {
    if ((order.remiseFidelite || 0) > 0) return 0;
    if (STATUTS_CLOS.includes(String(order.statut))) return 0;

    const f = fidelite[clePhone(order.clientTelephone)];
    return f ? f.palier : 0;
  }

  function rangDe(order: Order) {
    const f = fidelite[clePhone(order.clientTelephone)];
    return f ? f.livrees + 1 : 0;
  }

  // Enregistre qui a contacte la cliente, sans toucher au statut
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

  async function appliquerRemise(order: Order, palier: number) {
    const ok = window.confirm(
      L(
        `Appliquer ${palier}% de remise sur la commande ${order.numero} ? Le total passera de ${Math.round(
          order.total
        )} a ${Math.round(order.total * (1 - palier / 100))}.`,
        `${palier}% \u061F`
      )
    );
    if (!ok) return;

    setOccupe(order.id);
    setMessage(null);

    try {
      const res: Response = await fetch(`/api/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ appliquerRemise: palier }),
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

  async function handleNotesBlur(order: Order, notes: string) {
    if (notes === (order.notes || "")) return;
    await fetch(`/api/orders/${order.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notes }),
    });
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
