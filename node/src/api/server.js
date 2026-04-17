import express from 'express';
import cors from 'cors';
import { Transaction } from '../blockchain/Transaction.js';
import { Wallet } from '../blockchain/Wallet.js';
import { addressFromPublicKey } from '../blockchain/crypto.js';
import { CONFIG } from '../config.js';

export function createApiServer({ blockchain, p2p, miner }) {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '2mb' }));

  const wrap = (fn) => (req, res) => Promise.resolve(fn(req, res)).catch(err => {
    res.status(400).json({ error: err.message });
  });

  app.get('/api/info', wrap(async (req, res) => {
    res.json({ ...blockchain.stats(), peers: p2p ? p2p.peerInfo() : null, mining: miner?.mining ?? false });
  }));

  app.get('/api/blocks', wrap(async (req, res) => {
    const limit = Math.min(Number(req.query.limit) || 25, 200);
    const offset = Number(req.query.offset) || 0;
    res.json({ total: blockchain.chain.length, blocks: blockchain.listBlocks({ limit, offset }) });
  }));

  app.get('/api/blocks/:ref', wrap(async (req, res) => {
    const ref = req.params.ref;
    let block = null;
    if (/^\d+$/.test(ref)) block = blockchain.getBlockByIndex(Number(ref));
    else block = blockchain.getBlockByHash(ref);
    if (!block) return res.status(404).json({ error: 'not found' });
    res.json(block);
  }));

  app.get('/api/mempool', wrap(async (req, res) => {
    res.json([...blockchain.mempool.values()].map(t => t.toJSON()));
  }));

  app.post('/api/transactions', wrap(async (req, res) => {
    const tx = Transaction.fromJSON(req.body);
    await blockchain.addTransaction(tx);
    res.json({ ok: true, id: tx.id });
  }));

  app.get('/api/transactions/:id', wrap(async (req, res) => {
    const t = blockchain.getTransaction(req.params.id);
    if (!t) return res.status(404).json({ error: 'not found' });
    res.json(t);
  }));

  app.get('/api/address/:addr', wrap(async (req, res) => {
    const addr = req.params.addr;
    res.json({
      address: addr,
      balance: blockchain.balanceOf(addr),
      nonce: blockchain.nonceOf(addr),
      transactions: blockchain.listTransactionsForAddress(addr, { limit: 200 }),
      certifications: blockchain.listCertifications({ address: addr, limit: 200 }),
    });
  }));

  app.post('/api/wallet/new', wrap(async (req, res) => {
    const w = new Wallet();
    res.json(w.toJSON());
  }));

  app.post('/api/wallet/import', wrap(async (req, res) => {
    const { privateKey, publicKey } = req.body;
    if (!privateKey || !publicKey) throw new Error('privateKey and publicKey required');
    const derived = addressFromPublicKey(publicKey);
    res.json({ address: derived, publicKey, privateKey });
  }));

  app.get('/api/certifications', wrap(async (req, res) => {
    const limit = Math.min(Number(req.query.limit) || 100, 500);
    const offset = Number(req.query.offset) || 0;
    const address = req.query.address || null;
    res.json(blockchain.listCertifications({ limit, offset, address }));
  }));

  app.get('/api/certifications/:hash', wrap(async (req, res) => {
    const c = blockchain.verifyCertification(req.params.hash);
    if (!c) return res.status(404).json({ certified: false });
    res.json({ certified: true, ...c });
  }));

  app.post('/api/mine', wrap(async (req, res) => {
    const minerAddress = req.body?.minerAddress || CONFIG.MINER_ADDRESS;
    if (!minerAddress) throw new Error('minerAddress required');
    const { block, durationMs } = await blockchain.mineBlock(minerAddress);
    res.json({ ok: true, durationMs, block: block.toJSON() });
  }));

  app.get('/api/mine/status', wrap(async (req, res) => {
    res.json({ mining: miner?.mining ?? false, minerAddress: miner?.minerAddress ?? null, lastBlock: miner?.lastBlock ?? null });
  }));

  app.post('/api/mine/start', wrap(async (req, res) => {
    if (!miner) throw new Error('miner not configured');
    const minerAddress = req.body?.minerAddress || CONFIG.MINER_ADDRESS;
    if (!minerAddress) throw new Error('minerAddress required');
    miner.start(minerAddress);
    res.json({ ok: true, mining: true, minerAddress });
  }));

  app.post('/api/mine/stop', wrap(async (req, res) => {
    if (!miner) throw new Error('miner not configured');
    miner.stop();
    res.json({ ok: true, mining: false });
  }));

  app.get('/api/peers', wrap(async (req, res) => {
    res.json(p2p ? p2p.peerInfo() : { peers: 0, seed: [] });
  }));

  app.post('/api/peers', wrap(async (req, res) => {
    const { url } = req.body || {};
    if (!url) throw new Error('url required');
    p2p.connectTo(url);
    res.json({ ok: true });
  }));

  app.get('/', (req, res) => {
    res.json({
      name: CONFIG.CHAIN_NAME,
      tagline: CONFIG.CHAIN_TAGLINE,
      token: CONFIG.TOKEN_SYMBOL,
      height: blockchain.height,
    });
  });

  return app;
}
