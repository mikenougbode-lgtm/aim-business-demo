import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, recordSale, PAY_LABEL, type Pay } from '../db';
import { fcfa, norm, waLink, plural } from '../util';
import { Icon } from '../icons';
import { Header, Sheet, Field } from '../ui';

const PAYS: Pay[] = ['wave', 'orange', 'mtn', 'moov', 'cash', 'credit'];

interface Receipt { total: number; lines: { name: string; qty: number; price: number }[]; pay: Pay; phone: string; customer?: string }

export default function Sell() {
  const products = useLiveQuery(() => db.products.orderBy('name').toArray(), []);
  const customers = useLiveQuery(() => db.customers.orderBy('name').toArray(), []);
  const shop = useLiveQuery(() => db.settings.get('shop'), []);
  const [q, setQ] = useState('');
  const [cart, setCart] = useState<Record<number, number>>({});
  const [pay, setPay] = useState<Pay>('cash');
  const [customerId, setCustomerId] = useState<number | ''>('');
  const [open, setOpen] = useState(false);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [busy, setBusy] = useState(false);

  if (!products || !customers) return null;
  const list = products.filter((p) => norm(p.name).includes(norm(q)));
  const lines = products.filter((p) => cart[p.id!]).map((p) => ({ productId: p.id!, name: p.name, qty: cart[p.id!], price: p.price }));
  const count = lines.reduce((s, l) => s + l.qty, 0);
  const total = lines.reduce((s, l) => s + l.qty * l.price, 0);

  const add = (id: number, d: number) => {
    const p = products.find((x) => x.id === id)!;
    setCart((c) => {
      const n = Math.min(p.qty, Math.max(0, (c[id] ?? 0) + d));
      const next = { ...c, [id]: n };
      if (!n) delete next[id];
      return next;
    });
  };

  const checkout = async () => {
    if (pay === 'credit' && !customerId) return;
    setBusy(true);
    const c = customers.find((x) => x.id === customerId);
    await recordSale(lines, pay, c?.id);
    setReceipt({ total, lines, pay, phone: c?.phone ?? '', customer: c?.name });
    setCart({});
    setPay('cash');
    setCustomerId('');
    setOpen(false);
    setBusy(false);
  };

  const receiptText = (r: Receipt) =>
    `Reçu ${shop?.value ?? ''}\n${new Date().toLocaleString('fr-FR')}\n\n` +
    r.lines.map((l) => `${l.qty} × ${l.name} : ${fcfa(l.qty * l.price)}`).join('\n') +
    `\n\nTotal : ${fcfa(r.total)}\nPaiement : ${PAY_LABEL[r.pay]}\n\nMerci pour votre achat !`;

  return (
    <>
      <Header>
        <h1>Nouvelle vente</h1>
        <small>Touchez un produit pour l'ajouter</small>
      </Header>
      <div className="body">
        <label className="search">
          <Icon name="search" size={20} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher un produit" aria-label="Chercher un produit" />
        </label>
        <div className="prods">
          {list.map((p) => (
            <button key={p.id} className={'prod' + (p.qty ? '' : ' out')} onClick={() => p.qty && add(p.id!, 1)} disabled={!p.qty}>
              {cart[p.id!] ? <span className="q">{cart[p.id!]}</span> : null}
              <span className="im" style={{ background: p.color }} />
              <b>{p.name}</b>
              <span>{p.qty ? fcfa(p.price) : 'Rupture'}</span>
            </button>
          ))}
          {!list.length && <p className="empty">Aucun produit ne correspond à « {q} ».</p>}
        </div>
      </div>

      {count > 0 && (
        <div className="dock">
          <button className="cta" onClick={() => setOpen(true)}>
            Encaisser {fcfa(total)} · {plural(count, 'article', 'articles')}
          </button>
        </div>
      )}

      {open && (
        <Sheet title="Encaissement" onClose={() => setOpen(false)}>
          <div className="lines">
            {lines.map((l) => (
              <div key={l.productId} className="line">
                <div><b>{l.name}</b><small>{fcfa(l.price)} l'unité</small></div>
                <div className="stepper">
                  <button onClick={() => add(l.productId, -1)} aria-label="Retirer un"><Icon name="minus" size={18} /></button>
                  <span>{l.qty}</span>
                  <button onClick={() => add(l.productId, 1)} aria-label="Ajouter un"><Icon name="add" size={18} /></button>
                </div>
              </div>
            ))}
          </div>
          <div className="total"><span>Total</span><b>{fcfa(total)}</b></div>
          <p className="label">Paiement</p>
          <div className="chips">
            {PAYS.map((p) => (
              <button key={p} className={pay === p ? 'on' : ''} onClick={() => setPay(p)}>{PAY_LABEL[p]}</button>
            ))}
          </div>
          {(pay === 'credit' || customers.length > 0) && (
            <Field label={pay === 'credit' ? 'Client (obligatoire pour le crédit)' : 'Client (facultatif, pour le reçu)'}>
              <select value={customerId} onChange={(e) => setCustomerId(e.target.value ? Number(e.target.value) : '')}>
                <option value="">Client de passage</option>
                {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
          )}
          <button className="cta" disabled={busy || !lines.length || (pay === 'credit' && !customerId)} onClick={checkout}>
            <Icon name="check" /> Valider la vente
          </button>
        </Sheet>
      )}

      {receipt && (
        <Sheet title="Vente enregistrée" onClose={() => setReceipt(null)}>
          <div className="receipt">
            <div className="big-ok"><Icon name="check" size={30} /></div>
            <div className="big">{fcfa(receipt.total)}</div>
            <small>{PAY_LABEL[receipt.pay]}{receipt.customer ? ' · ' + receipt.customer : ''}</small>
            <pre>{receiptText(receipt)}</pre>
          </div>
          <ReceiptSend text={receiptText(receipt)} phone={receipt.phone} />
          <button className="ghost" onClick={() => setReceipt(null)}>Nouvelle vente</button>
        </Sheet>
      )}
    </>
  );
}

function ReceiptSend({ text, phone: initial }: { text: string; phone: string }) {
  const [phone, setPhone] = useState(initial);
  const ok = phone.replace(/\D/g, '').length >= 8;
  return (
    <>
      <Field label="Numéro WhatsApp du client">
        <input inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="07 00 00 00 00" />
      </Field>
      <a className={'cta wa' + (ok ? '' : ' disabled')} href={ok ? waLink(phone, text) : undefined} target="_blank" rel="noreferrer" aria-disabled={!ok}>
        <Icon name="wa" /> Envoyer le reçu sur WhatsApp
      </a>
    </>
  );
}
