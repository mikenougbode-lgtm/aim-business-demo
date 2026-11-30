# AIM Business

Suite de gestion pour les PME et jeunes entrepreneurs, éditée par **Arnold International Mobility** (Côte d'Ivoire).

Version 0.1 (démonstration) : le **lot 1**, qui se vend tel quel à un commerçant.

| Écran | Ce qu'il fait |
|---|---|
| Accueil | Ventes du jour et des 7 derniers jours, répartition par moyen de paiement, produits à commander, argent dû |
| Vendre | Caisse tactile, recherche, panier, paiement Wave / Orange Money / MTN MoMo / Moov / espèces / crédit, reçu envoyé sur WhatsApp |
| Stock | Valeur du stock, filtres bas / ruptures, jauges, réception de marchandise, création et modification de produits |
| Clients | Dettes par client, relance WhatsApp polie en un clic, remboursements, conseil de l'assistant |
| Assistant AIM | Commandes en français, écrites ou dictées : « Vends 2 savon noir à Konan à crédit », « Qui me doit ? », « Qu'est-ce qui manque ? », « Reçu 20 huile de coco » |
| Plus | Infos de la boutique, sauvegarde des données, modules à venir |

## Points forts techniques

- **Fonctionne sans internet** : application web installable (PWA), données stockées sur le téléphone (IndexedDB).
- **Léger** : environ 115 Ko compressés, tourne sur un Android d'entrée de gamme.
- **Aucun serveur requis** pour la démo ; la synchronisation multi-appareils arrive avec le serveur AIM.

## Lancer en local

```bash
npm install
npm run dev
```

Puis ouvrir l'adresse affichée. Pour la version de production : `npm run build`, le dossier `dist/` se publie sur n'importe quel hébergement statique (Netlify, Vercel, Cloudflare Pages).

## Structure

```
src/
  db.ts          base de données locale, ventes, stock, dettes, données d'exemple
  assistant.ts   compréhension des commandes en français
  util.ts        format FCFA, liens WhatsApp
  screens/       Accueil, Vendre, Stock, Clients, Assistant, Plus
  styles.css     charte E2 « Ivoire jade »
public/          logo AIM (aim-logo.png, aim-mark.png) et icônes d'application
```

## Prochaines étapes

1. Serveur AIM : comptes, synchronisation entre appareils, sauvegarde automatique.
2. Encaissement mobile money réel via un agrégateur agréé.
3. Assistant connecté à un modèle d'IA (langues locales, lecture de photos de cahiers).
4. Lot 2 : RH et paie (CNPS), comptabilité SYSCOHADA.

## Mise en ligne

Chaque envoi sur `main` publie automatiquement l'application sur GitHub Pages :
https://mikenougbode-lgtm.github.io/aim-business-demo/
