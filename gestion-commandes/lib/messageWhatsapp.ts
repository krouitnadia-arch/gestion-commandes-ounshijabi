export type ProduitMessage = {
  nom: string;
  quantite: number;
  couleur?: string;
  taille?: string;
};

export type CommandeMessage = {
  clientNom: string;
  produits: ProduitMessage[];
};

// Retire la taille et la couleur deja presentes dans le nom de l'article
// (exemple : "Robe NYSMA - M, Blanc" devient "Robe NYSMA").
function nomPropre(nom: string) {
  return (nom || "").split(" - ")[0].trim();
}

export function messageConfirmation(commande: CommandeMessage) {
  const lignes = (commande.produits || []).map((p) => {
    const parties = [nomPropre(p.nom)];
    if (p.couleur) parties.push(p.couleur);
    if (p.taille) parties.push(`taille ${p.taille}`);
    const quantite = p.quantite > 1 ? ` × ${p.quantite}` : "";
    return parties.join("/") + quantite;
  });

  return [
    `السلام عليكم ${commande.clientNom}`,
    "",
    "معكم فريق أُنس حجابي نتواصل معكم لتأكيد طلبيتكم التي قمتم بإجراءها عبر موقعنا الالكتروني :",
    "",
    ...lignes,
    "",
    "هل تريدون تأكيد طلبيتكم؟",
  ].join("\n");
}

// Fidelite : 25 dh a la cinquieme commande, 10% a la dixieme
export function messageFidelite(remise: number) {
  if (Number(remise) === 10) {
    return [
      "💗 شكراً على ثقتك المتواصلة في Ouns Hijabi!",
      "",
      "بمناسبة طلبك العاشر معنا، عندك هدية مميزة منّا 🎁 وهي تخفيض 10% على طلبيتك الحالية.",
      "",
      "شكراً لأنك جزء من عائلة Ouns Hijabi، ونتمنى ديما نكونو عند حسن ظنك. ❤️",
    ].join("\n");
  }

  return [
    "💗 شكراً على ثقتك المتواصلة في Ouns Hijabi!",
    "",
    "بمناسبة طلبك الخامس معنا، عندك هدية خاصة منّا 🎁 وهي تخفيض 25 درهم على طلبيتك الحالية.",
    "",
    "فرحانين بزاف بثقتك فينا، ونتمنى ديما نكونو عند حسن ظنك. ❤️",
  ].join("\n");
}

// Panier : 20 dh entre 700 et 1000, 30 dh au-dela
export function messagePanier(remise: number) {
  if (Number(remise) === 30) {
    return [
      "مرحبا بك عزيزتي ❤️",
      "",
      "عندنا ليك خبر زوين! 🥰 استفدتي من تخفيض بقيمة 30 درهم على هاد الطلبية، كعربون شكر على ثقتك واختيارك Ouns Hijabi.",
      "",
      "شكراً لأنك جزء من عائلتنا! 🤎",
    ].join("\n");
  }

  return [
    "مرحبا بك عزيزتي ❤️",
    "",
    "بغينا نخبروك أنك استفدتي من تخفيض بقيمة 20 درهم على هاد الطلبية، شكراً على ثقتك واختيارك Ouns Hijabi. 🥰",
    "",
    "ديما سعيدة بثقتك فينا! 🤎",
  ].join("\n");
}
