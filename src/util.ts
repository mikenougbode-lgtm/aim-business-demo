const nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });

/** 184500 -> « 184 500 FCFA » (espaces normales, pour WhatsApp et SMS). */
export const fcfa = (n: number) => nf.format(Math.round(n)).replace(/[  ]/g, ' ') + ' FCFA';
export const num = (n: number) => nf.format(Math.round(n)).replace(/[  ]/g, ' ');

/** Supprime accents et majuscules pour comparer des textes saisis ou dictés. */
export const norm = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

/** Lien WhatsApp « clic pour discuter ». Numéros ivoiriens à 10 chiffres préfixés par 225. */
export function waLink(phone: string, text: string) {
  let d = phone.replace(/\D/g, '');
  if (d.length === 10) d = '225' + d;
  return `https://wa.me/${d}?text=${encodeURIComponent(text)}`;
}

export const days = (since?: number) => (since ? Math.max(0, Math.floor((Date.now() - since) / 86_400_000)) : 0);
export const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;
