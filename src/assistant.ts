import { db, recordSale, addStock, isLow, startOfDay, PAY_LABEL, type Pay, type Product, type Customer } from './db';
import { fcfa, norm, plural, days } from './util';

/**
 * Assistant AIM, version 1 : compréhension de commandes en français, sur l'appareil, sans internet.
 * Une version connectée à un modèle d'IA prendra le relais pour les demandes libres et les langues locales.
 */
export interface Answer {
  reply: string;
  confirm?: { label: string; run: () => Promise<string> };
}

const WORDS: Record<string, number> = {
  un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10,
  onze: 11, douze: 12, quinze: 15, vingt: 20, trente: 30, cinquante: 50, cent: 100
};
const toNum = (w: string) => (/^\d+$/.test(w) ? parseInt(w, 10) : WORDS[w]);
const STOP = new Set(['de', 'du', 'des', 'le', 'la', 'les', 'a', 'au', 'aux', 'en', 'et', 'pour', 'sac', 'sacs', 'pot', 'pots', 'boite', 'boites']);

function score(query: string, name: string) {
  const n = norm(name);
  return query.split(' ').filter((w) => w.length > 2 && !STOP.has(w) && n.includes(w.replace(/s$/, ''))).length;
}
function best<T>(items: T[], query: string, key: (t: T) => string) {
  let top: T | undefined;
  let s = 0;
  for (const it of items) {
    const v = score(query, key(it));
    if (v > s) { s = v; top = it; }
  }
  return top;
}

function payFrom(q: string): Pay {
  if (/credit|dette|plus tard/.test(q)) return 'credit';
  if (/wave/.test(q)) return 'wave';
  if (/orange/.test(q)) return 'orange';
  if (/mtn|momo/.test(q)) return 'mtn';
  if (/moov|flooz/.test(q)) return 'moov';
  return 'cash';
}

export const EXAMPLES = [
  'Vends 2 beurre de karité à Konan à crédit',
  'Combien j\'ai vendu aujourd\'hui ?',
  'Qui me doit de l\'argent ?',
  'Reçu 20 huile de coco',
  'Quel est le stock de savon noir ?',
  'Qu\'est-ce qui manque ?'
];

export async function ask(text: string): Promise<Answer> {
  const q = norm(text);
  if (!q) return { reply: 'Je vous écoute. Dites par exemple : « Vends 2 savon noir à Fatou ».' };
  const products = await db.products.toArray();
  const customers = await db.customers.toArray();

  // 1. Vente : « vends 3 savon noir à konan par wave »
  const sell = q.match(/^(?:je )?(?:vend|vends|vendu|vendre|vente)\s+(\S+)\s+(.+)$/);
  if (sell) {
    const n = toNum(sell[1]);
    if (!n) return { reply: 'Combien d\'articles ? Exemple : « Vends 2 savon noir ».' };
    const rest = sell[2];
    const [what, who = ''] = rest.split(/ a (?=\S)/);
    const p = best<Product>(products, what, (x) => x.name);
    if (!p) return { reply: `Je ne trouve pas « ${what} » dans votre stock.` };
    const c = who ? best<Customer>(customers, who, (x) => x.name) : undefined;
    const pay = payFrom(rest);
    if (pay === 'credit' && !c) return { reply: 'Pour une vente à crédit, dites aussi le nom du client. Exemple : « … à Konan à crédit ».' };
    if (p.qty < n) return { reply: `Il ne reste que ${plural(p.qty, 'article', 'articles')} de ${p.name}.` };
    const total = n * p.price;
    return {
      reply: `Vendre ${n} × ${p.name}${c ? ' à ' + c.name : ''}, payé ${PAY_LABEL[pay].toLowerCase()} : ${fcfa(total)}.`,
      confirm: {
        label: 'Confirmer la vente',
        run: async () => {
          await recordSale([{ productId: p.id!, name: p.name, qty: n, price: p.price }], pay, c?.id);
          return `Vente enregistrée : ${fcfa(total)}. Il reste ${plural(p.qty - n, 'article', 'articles')} de ${p.name}.`;
        }
      }
    };
  }

  // 2. Réception de stock : « reçu 20 huile de coco », « ajoute 10 savon »
  const recv = q.match(/^(?:j ai )?(?:recu|ajoute|ajouter|livraison de|achete)\s+(\S+)\s+(.+)$/);
  if (recv) {
    const n = toNum(recv[1]);
    const p = best<Product>(products, recv[2], (x) => x.name);
    if (!n || !p) return { reply: 'Dites la quantité et le produit. Exemple : « Reçu 20 savon noir ».' };
    return {
      reply: `Ajouter ${n} × ${p.name} au stock (actuellement ${p.qty}) ?`,
      confirm: { label: 'Ajouter au stock', run: async () => { await addStock(p.id!, n); return `Stock mis à jour : ${p.qty + n} × ${p.name}.`; } }
    };
  }

  // 3. Chiffre d'affaires
  if (/vendu|ventes|chiffre|gagne|recette/.test(q)) {
    const t0 = startOfDay();
    const sales = await db.sales.where('at').aboveOrEqual(t0).toArray();
    const total = sales.reduce((s, x) => s + x.total, 0);
    const margin = sales.reduce((s, x) => s + x.lines.reduce((m, l) => m + l.qty * (l.price - (products.find((p) => p.id === l.productId)?.cost ?? l.price)), 0), 0);
    return { reply: `Aujourd'hui : ${fcfa(total)} sur ${plural(sales.length, 'vente', 'ventes')}, dont environ ${fcfa(margin)} de bénéfice.` };
  }

  // 4. Dettes
  if (/doit|dette|credit|impaye/.test(q)) {
    const d = customers.filter((c) => c.debt > 0).sort((a, b) => b.debt - a.debt);
    if (!d.length) return { reply: 'Personne ne vous doit d\'argent. Bravo !' };
    const total = d.reduce((s, c) => s + c.debt, 0);
    return { reply: `${plural(d.length, 'client vous doit', 'clients vous doivent')} ${fcfa(total)} : ` + d.map((c) => `${c.name} ${fcfa(c.debt)} (${days(c.since)} j)`).join(', ') + '.' };
  }

  // 5. Ruptures et stock bas
  if (/manque|rupture|commander|bas|fini/.test(q)) {
    const low = products.filter(isLow);
    if (!low.length) return { reply: 'Rien ne manque : tous vos produits sont bien en stock.' };
    return { reply: 'À commander : ' + low.map((p) => `${p.name} (${p.qty ? p.qty + ' restants' : 'rupture'})`).join(', ') + '.' };
  }

  // 6. Stock d'un produit
  if (/stock|reste|combien/.test(q)) {
    const p = best<Product>(products, q, (x) => x.name);
    if (p) return { reply: `${p.name} : ${p.qty ? plural(p.qty, 'article', 'articles') + ' en stock' : 'en rupture'}, vendu ${fcfa(p.price)} l'unité.` };
  }

  return { reply: 'Je n\'ai pas compris. Essayez : « Vends 2 savon noir », « Qui me doit ? » ou « Qu\'est-ce qui manque ? ».' };
}
