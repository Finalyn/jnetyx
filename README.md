# Jnetyx

> **la génétique du digital**

Jnetyx est une blockchain dédiée à la **certification de documents**. Chaque fichier — contrat, plan, création, code source — peut être empreint et enregistré on-chain pour prouver qu'il est l'original, par qui, et quand. Comme l'ADN, pour les fichiers numériques.

Token natif : **JNTX**.

---

## Fonctionnalités

- **Certifier** — upload d'un fichier, calcul du SHA-256 *dans le navigateur*, enregistrement on-chain. Le fichier ne quitte jamais ta machine, seule son empreinte est inscrite.
- **Vérifier** — upload d'un fichier pour savoir instantanément s'il est certifié, par qui, quand, et dans quel bloc.
- **Wallet** — génération de paire de clés secp256k1 côté client, solde JNTX, historique des transactions, certifications.
- **Mining** — preuve de travail (SHA-256, prefix de zéros), récompense de bloc + frais des tx.
- **Réseau P2P** — WebSocket, propagation blocs + tx, synchronisation de chaîne, résolution par plus-longue-chaîne.
- **Explorateur** — navigation blocs / mempool / certifications / adresses.
- **Persistance** — stockage JSON atomique (chain + mempool).
- **API REST** — complète, documentée ci-dessous.

---

## Architecture

```
jnetyx/
├── node/                 # Logiciel de nœud (Node.js)
│   ├── src/
│   │   ├── blockchain/   # Block, Transaction, Wallet, Blockchain, crypto
│   │   ├── network/      # P2PServer (WebSocket)
│   │   ├── api/          # Express REST API
│   │   ├── storage/      # Persistance JSON atomique
│   │   ├── config.js
│   │   ├── miner.js
│   │   └── index.js
│   └── package.json
└── web/                  # Frontend (React + Vite)
    ├── src/
    │   ├── pages/        # Home, Certify, Verify, Wallet, Mine, Explorer, …
    │   ├── components/
    │   ├── wallet.js     # Génération clés + signature côté client
    │   ├── api.js
    │   └── App.jsx
    └── package.json
```

---

## Démarrage rapide

Prérequis : **Node.js ≥ 18**.

### 1. Lancer un nœud

```bash
cd node
npm install
npm start
```

Le nœud démarre par défaut :
- **API HTTP** : `http://localhost:9545`
- **P2P WebSocket** : `ws://localhost:9546`
- **Données** : `node/data/` (créé automatiquement)

> Les ports 4000/5000/5173 sont souvent occupés sur Windows (AirPlay, ASP.NET Core, etc.) — Jnetyx utilise donc `9545`, `9546`, `5190`.

### 2. Lancer le frontend

```bash
cd web
npm install
npm run dev
```

Ouvre [http://localhost:5190](http://localhost:5190).

Le dev server proxifie `/api/*` vers `http://localhost:9545`.

### 3. Parcours recommandé

1. **Wallet** → « Créer un wallet ». Sauvegarde la clé privée.
2. **Miner** → « Miner un bloc ». Gagne 50 JNTX.
3. **Certifier** → glisse un fichier. Ajuste les frais. Émets la tx.
4. **Miner** → mine un autre bloc pour inclure la certification.
5. **Vérifier** → upload le même fichier : tu vois qui l'a certifié et quand.
6. **Explorateur** → parcours blocs, mempool, certifications.

---

## Lancer plusieurs nœuds (réseau P2P)

```bash
# Nœud A (ports par défaut)
cd node && npm start

# Nœud B — se connecte à A
JNTX_HTTP_PORT=9547 JNTX_P2P_PORT=9548 \
JNTX_PEERS=ws://localhost:9546 \
JNTX_DATA_DIR=./data-b \
npm start

# Nœud C — se connecte à A et B
JNTX_HTTP_PORT=9549 JNTX_P2P_PORT=9550 \
JNTX_PEERS=ws://localhost:9546,ws://localhost:9548 \
JNTX_DATA_DIR=./data-c \
npm start
```

Les blocs et transactions se propagent automatiquement. Si un nœud rejoint avec une chaîne plus courte, il adopte la plus longue.

---

## Variables d'environnement

| variable | défaut | description |
|---|---|---|
| `JNTX_HTTP_PORT` | `9545` | port de l'API REST |
| `JNTX_P2P_PORT` | `9546` | port WebSocket P2P |
| `JNTX_PEERS` | — | liste CSV de pairs : `ws://host:port,…` |
| `JNTX_DATA_DIR` | `node/data` | dossier de persistance |
| `JNTX_MINER_ADDRESS` | — | adresse qui reçoit la récompense |
| `JNTX_AUTO_MINE` | `false` | démarre le minage automatiquement si `true` + `JNTX_MINER_ADDRESS` |

---

## Économie

- **Récompense de bloc** : 50 JNTX (coinbase)
- **Frais de certification** : ≥ 1 JNTX (versé au mineur)
- **Difficulté initiale** : 3 zéros de préfixe
- **Ajustement** : tous les 10 blocs, cible 15s/bloc

---

## API REST

Base : `http://localhost:9545`

### Chain

- `GET /api/info` — état du nœud, hauteur, difficulté, mempool, mining
- `GET /api/blocks?limit=25&offset=0` — liste des blocs (plus récents d'abord)
- `GET /api/blocks/:ref` — bloc par index ou hash

### Transactions

- `GET /api/mempool` — transactions en attente
- `POST /api/transactions` — soumettre une transaction signée
- `GET /api/transactions/:id` — récupérer une transaction

### Adresses & wallets

- `POST /api/wallet/new` — génère une paire de clés (utilisez plutôt le client, la clé privée ne doit pas transiter)
- `POST /api/wallet/import` — dérive l'adresse depuis `{privateKey, publicKey}`
- `GET /api/address/:addr` — solde, nonce, historique

### Certifications

- `GET /api/certifications?limit=100&address=jntx_…` — liste des certifications
- `GET /api/certifications/:hash` — vérifier une empreinte (`{certified: true/false, …}`)

### Mining

- `POST /api/mine` `{minerAddress}` — mine un bloc immédiatement
- `POST /api/mine/start` `{minerAddress}` — minage continu
- `POST /api/mine/stop`
- `GET /api/mine/status`

### Peers

- `GET /api/peers`
- `POST /api/peers` `{url: "ws://…"}` — se connecter à un pair

---

## Format d'une transaction signée

```json
{
  "type": "CERTIFY",               // ou "TRANSFER" / "COINBASE"
  "from": "jntx_…",
  "fromPublicKey": "04…",
  "to": null,                      // adresse destinataire (TRANSFER)
  "amount": 0,
  "fee": 1,
  "nonce": 0,
  "timestamp": 1700000000000,
  "documentHash": "sha256hex…",    // CERTIFY
  "documentName": "contrat.pdf",
  "documentSize": 12345,
  "note": null,
  "id": "sha256 du payload",
  "signature": "DER-encoded hex"
}
```

La signature est produite en signant `id` (SHA-256 du payload canonique) avec la clé privée secp256k1.

---

## Garantie de confidentialité

Le fichier lui-même **ne quitte jamais ton navigateur**. Seul son empreinte SHA-256 est envoyée au nœud et inscrite sur la chain. Personne, pas même le nœud, ne peut reconstruire le contenu à partir de l'empreinte.

La clé privée du wallet est générée dans le navigateur et stockée dans `localStorage`. Sauvegarde-la — elle n'est jamais transmise.

---

## Consensus

- **Preuve de travail** : `hash(blockHeader).startsWith("000…")` avec `difficulty` zéros.
- **Plus-longue-chaîne** : un nœud adopte toute chaîne valide strictement plus longue que la sienne.
- **Validation d'un bloc** : `index`, `previousHash`, `hash`, PoW, timestamp, coinbase unique ≤ récompense, toutes les tx non-coinbase valident leurs signatures et leur état.
- **Validation d'une tx** : signature secp256k1, adresse dérivée du public key, solde suffisant (incluant la prise en compte des tx pending), unicité des certifications.

---

## Statut

Blockchain fonctionnelle, bout-en-bout testée localement (création wallet → mining → transfer → certification → vérification) et prête à un déploiement multi-nœuds. Gardée délibérément simple et lisible — elle est faite pour certifier des documents, pas pour négocier des dérivés.

Token : **JNTX** · Tagline : *la génétique du digital*.
