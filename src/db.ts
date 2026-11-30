import Dexie, { type Table } from 'dexie';

/** Moyens de paiement acceptés. « credit » = vente à crédit, ajoutée à la dette du client. */
export type Pay = 'wave' | 'orange' | 'mtn' | 'moov' | 'cash' | 'credit';

export const PAY_LABEL: Record<Pay, string> = {
  wave: 'Wave',
  orange: 'Orange Money',
  mtn: 'MTN MoMo',
  moov: 'Moov Money',
  cash: 'Espèces',
  credit: 'À crédit'
};

export interface Product {
  id?: number;
  name: string;
  price: number; // prix de vente en FCFA
  cost: number; // prix d'achat en FCFA
  qty: number; // quantité en stock
  max: number; // stock de référence, sert à la jauge et à l'alerte
  color: string; // couleur de la vignette
}

export interface Customer {
  id?: number;
  name: string;
  phone: string;
  debt: number; // montant dû en FCFA
  since?: number; // date de début de la dette (ms)
}

export interface SaleLine {
  productId: number;
  name: string;
  qty: number;
  price: number;
}

export interface Sale {
  id?: number;
  at: number;
  lines: SaleLine[];
  total: number;
  pay: Pay;
  customerId?: number;
}

export interface Setting {
  key: string;
  value: string;
}

class AimDB extends Dexie {
  products!: Table<Product, number>;
  customers!: Table<Customer, number>;
  sales!: Table<Sale, number>;
  settings!: Table<Setting, string>;

  constructor() {
    super('aim-business');
    this.version(1).stores({
      products: '++id, name',
      customers: '++id, name',
      sales: '++id, at, pay, customerId',
      settings: 'key'
    });
  }
}

export const db = new AimDB();

export const LOW_RATIO = 0.15;
export const isLow = (p: Product) => p.qty / Math.max(1, p.max) < LOW_RATIO;

export const DAY = 86_400_000;
export function startOfDay(t = Date.now()) {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export async function getSetting(key: string, fallback = '') {
  return (await db.settings.get(key))?.value ?? fallback;
}
export async function setSetting(key: string, value: string) {
  await db.settings.put({ key, value });
}

/** Enregistre une vente : décrémente le stock et, si à crédit, augmente la dette du client. */
export async function recordSale(lines: SaleLine[], pay: Pay, customerId?: number) {
  const total = lines.reduce((s, l) => s + l.qty * l.price, 0);
  let id = 0;
  await db.transaction('rw', db.products, db.sales, db.customers, async () => {
    for (const l of lines) {
      const p = await db.products.get(l.productId);
      if (p) await db.products.update(l.productId, { qty: Math.max(0, p.qty - l.qty) });
    }
    if (pay === 'credit' && customerId) {
      const c = await db.customers.get(customerId);
      if (c) await db.customers.update(customerId, { debt: c.debt + total, since: c.debt > 0 ? c.since : Date.now() });
    }
    id = await db.sales.add({ at: Date.now(), lines, total, pay, customerId });
  });
  return { id, total };
}

/** Le client rembourse tout ou partie de sa dette. */
export async function receivePayment(customerId: number, amount: number) {
  const c = await db.customers.get(customerId);
  if (!c) return;
  const debt = Math.max(0, c.debt - amount);
  await db.customers.update(customerId, { debt, since: debt > 0 ? c.since : undefined });
}

/** Réception de marchandise. */
export async function addStock(productId: number, qty: number) {
  const p = await db.products.get(productId);
  if (p) await db.products.update(productId, { qty: p.qty + qty, max: Math.max(p.max, p.qty + qty) });
}

/** Données d'exemple : la boutique d'Awa, cosmétiques à Abidjan. */
export async function seed(force = false) {
  if (!force && (await db.products.count()) > 0) return;
  await db.transaction('rw', db.products, db.customers, db.sales, db.settings, async () => {
    await Promise.all([db.products.clear(), db.customers.clear(), db.sales.clear(), db.settings.clear()]);
    const products: Product[] = [
      { name: 'Beurre de karité 250 g', price: 2500, cost: 1500, qty: 3, max: 40, color: '#e8d9b5' },
      { name: 'Savon noir', price: 1000, cost: 550, qty: 28, max: 50, color: '#3b3328' },
      { name: 'Huile de coco 50 cl', price: 3500, cost: 2200, qty: 0, max: 30, color: '#f1ece0' },
      { name: 'Lait corporel', price: 4000, cost: 2600, qty: 17, max: 30, color: '#d9c4ae' },
      { name: 'Pommade au karité', price: 1500, cost: 800, qty: 45, max: 60, color: '#c9a86a' },
      { name: 'Huile de palmiste', price: 2000, cost: 1200, qty: 4, max: 30, color: '#7a3b1d' },
      { name: 'Shampooing naturel', price: 3000, cost: 1800, qty: 22, max: 30, color: '#a7c4b5' },
      { name: 'Parfum 30 ml', price: 6000, cost: 3500, qty: 9, max: 15, color: '#cbb7d9' }
    ];
    const ids = (await db.products.bulkAdd(products, { allKeys: true })) as number[];
    const now = Date.now();
    await db.customers.bulkAdd([
      { name: 'Konan Yao', phone: '0701020304', debt: 15000, since: now - 12 * DAY },
      { name: 'Fatou Diallo', phone: '0505060708', debt: 12000, since: now - 5 * DAY },
      { name: 'Mariam Touré', phone: '0102030405', debt: 10000, since: now - 2 * DAY },
      { name: 'Ange Kouassi', phone: '0708091011', debt: 0 }
    ]);
    // Historique de ventes sur 7 jours, généré de façon déterministe
    let s = 42;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const pays: Pay[] = ['wave', 'cash', 'cash', 'orange', 'mtn', 'wave', 'moov'];
    const sales: Sale[] = [];
    for (let d = 6; d >= 0; d--) {
      const n = 8 + Math.round(rnd() * 6) + (6 - d);
      for (let i = 0; i < n; i++) {
        const k = Math.floor(rnd() * products.length);
        const qty = 1 + Math.floor(rnd() * 3);
        const p = products[k];
        const at = startOfDay(now - d * DAY) + (8 + rnd() * 11) * 3_600_000;
        if (at > now) continue;
        sales.push({ at, lines: [{ productId: ids[k], name: p.name, qty, price: p.price }], total: qty * p.price, pay: pays[Math.floor(rnd() * pays.length)] });
      }
    }
    await db.sales.bulkAdd(sales);
    await db.settings.bulkPut([
      { key: 'owner', value: 'Awa' },
      { key: 'shop', value: 'Awa Cosmétiques' },
      { key: 'phone', value: '0700000000' }
    ]);
  });
}
