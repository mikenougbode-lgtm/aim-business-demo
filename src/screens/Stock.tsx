import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, isLow, addStock, type Product } from '../db';
import { fcfa, num } from '../util';
import { Icon } from '../icons';
import { Header, Sheet, Field } from '../ui';

type Filter = 'tous' | 'bas' | 'rupture';
const COLORS = ['#e8d9b5', '#3b3328', '#f1ece0', '#d9c4ae', '#c9a86a', '#7a3b1d', '#a7c4b5', '#cbb7d9'];

export default function Stock() {
  const products = useLiveQuery(() => db.products.toArray(), []);
  const [filter, setFilter] = useState<Filter>('tous');
  const [edit, setEdit] = useState<Product | 'new' | null>(null);
  if (!products) return null;

  const value = products.reduce((s, p) => s + p.qty * p.cost, 0);
  const low = products.filter((p) => isLow(p) && p.qty > 0);
  const out = products.filter((p) => p.qty === 0);
  const list = (filter === 'bas' ? low : filter === 'rupture' ? out : products)
    .slice()
    .sort((a, b) => a.qty / a.max - b.qty / b.max);

  return (
    <>
      <Header>
        <small>Valeur du stock (prix d'achat)</small>
        <div className="big">{fcfa(value)}</div>
        <small>{products.length} produits</small>
      </Header>
      <div className="body">
        <div className="chips">
          <button className={filter === 'tous' ? 'on' : ''} onClick={() => setFilter('tous')}>Tous · {products.length}</button>
          <button className={filter === 'bas' ? 'on' : ''} onClick={() => setFilter('bas')}>Bas · {low.length}</button>
          <button className={filter === 'rupture' ? 'on' : ''} onClick={() => setFilter('rupture')}>Ruptures · {out.length}</button>
        </div>
        {list.map((p) => {
          const warn = isLow(p);
          return (
            <button key={p.id} className="card stock-row" onClick={() => setEdit(p)}>
              <div className="t">
                <span>{p.name}</span>
                <span className={warn ? 'red' : ''}>{p.qty ? `${num(p.qty)} restants` : 'Rupture'}</span>
              </div>
              <div className="lvl"><i className={warn ? 'low' : ''} style={{ width: `${Math.max(2, Math.min(100, (p.qty / p.max) * 100))}%` }} /></div>
            </button>
          );
        })}
        {!list.length && <p className="empty">Rien dans cette catégorie. Tout va bien !</p>}
        <button className="cta" onClick={() => setEdit('new')}><Icon name="add" /> Nouveau produit</button>
      </div>
      {edit && <ProductSheet product={edit === 'new' ? null : edit} onClose={() => setEdit(null)} />}
    </>
  );
}

function ProductSheet({ product, onClose }: { product: Product | null; onClose: () => void }) {
  const [name, setName] = useState(product?.name ?? '');
  const [price, setPrice] = useState(String(product?.price ?? ''));
  const [cost, setCost] = useState(String(product?.cost ?? ''));
  const [qty, setQty] = useState(product ? '' : '0');
  const valid = name.trim() && Number(price) > 0;

  const save = async () => {
    if (!valid) return;
    if (product) {
      await db.products.update(product.id!, { name: name.trim(), price: Number(price), cost: Number(cost) || 0 });
      if (Number(qty) > 0) await addStock(product.id!, Number(qty));
    } else {
      const q = Number(qty) || 0;
      await db.products.add({ name: name.trim(), price: Number(price), cost: Number(cost) || 0, qty: q, max: Math.max(q, 10), color: COLORS[Math.floor(Math.random() * COLORS.length)] });
    }
    onClose();
  };

  return (
    <Sheet title={product ? product.name : 'Nouveau produit'} onClose={onClose}>
      {product && (
        <p className="muted">En stock : <b>{product.qty}</b> · marge par unité : <b>{fcfa(product.price - product.cost)}</b></p>
      )}
      <Field label="Nom du produit"><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex. Savon noir" /></Field>
      <div className="two">
        <Field label="Prix de vente (FCFA)"><input inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/\D/g, ''))} /></Field>
        <Field label="Prix d'achat (FCFA)"><input inputMode="numeric" value={cost} onChange={(e) => setCost(e.target.value.replace(/\D/g, ''))} /></Field>
      </div>
      <Field label={product ? 'Quantité reçue à ajouter' : 'Quantité en stock'}>
        <input inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value.replace(/\D/g, ''))} placeholder="0" />
      </Field>
      <button className="cta" disabled={!valid} onClick={save}><Icon name="check" /> Enregistrer</button>
      {product && (
        <button className="ghost danger" onClick={async () => { await db.products.delete(product.id!); onClose(); }}>Supprimer ce produit</button>
      )}
    </Sheet>
  );
}
