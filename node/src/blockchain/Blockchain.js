import { EventEmitter } from 'node:events';
import { Block } from './Block.js';
import { Transaction, TX_TYPES } from './Transaction.js';
import { CONFIG } from '../config.js';

export class Blockchain extends EventEmitter {
  constructor(storage) {
    super();
    this.storage = storage;
    this.chain = [];
    this.mempool = new Map();
    this.certifications = new Map();
    this.balances = new Map();
    this.nonces = new Map();
    this.txIndex = new Map();
  }

  async init() {
    const saved = await this.storage.loadChain();
    if (saved && saved.length) {
      this.chain = saved.map(b => Block.fromJSON(b));
      this.rebuildState();
    } else {
      this.chain = [Block.genesis()];
      await this.storage.saveChain(this.chain.map(b => b.toJSON()));
    }
    const mempool = await this.storage.loadMempool();
    for (const tx of mempool) {
      try {
        this.addTransaction(Transaction.fromJSON(tx), { persist: false });
      } catch {}
    }
  }

  get head() {
    return this.chain[this.chain.length - 1];
  }

  get height() {
    return this.chain.length - 1;
  }

  currentDifficulty() {
    if (this.chain.length <= 1) return CONFIG.INITIAL_DIFFICULTY;
    const head = this.head;
    if (head.index % CONFIG.DIFFICULTY_ADJUST_INTERVAL !== 0) {
      return head.difficulty;
    }
    const lookback = Math.min(CONFIG.DIFFICULTY_ADJUST_INTERVAL, head.index);
    const prior = this.chain[head.index - lookback];
    const elapsed = head.timestamp - prior.timestamp;
    const expected = CONFIG.TARGET_BLOCK_TIME_MS * lookback;
    if (elapsed < expected / 2) return head.difficulty + 1;
    if (elapsed > expected * 2 && head.difficulty > 1) return head.difficulty - 1;
    return head.difficulty;
  }

  balanceOf(address) {
    return this.balances.get(address) || 0;
  }

  nonceOf(address) {
    return this.nonces.get(address) || 0;
  }

  _applyTx(tx) {
    if (tx.type === TX_TYPES.COINBASE) {
      this.balances.set(tx.to, (this.balances.get(tx.to) || 0) + tx.amount);
      return;
    }
    const fromBal = this.balances.get(tx.from) || 0;
    const totalOut = (tx.amount || 0) + (tx.fee || 0);
    this.balances.set(tx.from, fromBal - totalOut);
    this.nonces.set(tx.from, (this.nonces.get(tx.from) || 0) + 1);

    if (tx.type === TX_TYPES.TRANSFER) {
      this.balances.set(tx.to, (this.balances.get(tx.to) || 0) + tx.amount);
    } else if (tx.type === TX_TYPES.CERTIFY) {
      if (!this.certifications.has(tx.documentHash)) {
        this.certifications.set(tx.documentHash, {
          documentHash: tx.documentHash,
          documentName: tx.documentName,
          documentSize: tx.documentSize,
          certifier: tx.from,
          fromPublicKey: tx.fromPublicKey,
          txId: tx.id,
          blockIndex: null,
          blockHash: null,
          timestamp: tx.timestamp,
          note: tx.note,
        });
      }
    }
  }

  rebuildState() {
    this.balances = new Map();
    this.nonces = new Map();
    this.certifications = new Map();
    this.txIndex = new Map();
    for (const block of this.chain) {
      for (const tx of block.transactions) {
        this._applyTx(tx);
        this.txIndex.set(tx.id, { tx, blockIndex: block.index, blockHash: block.hash });
        if (tx.type === TX_TYPES.CERTIFY) {
          const c = this.certifications.get(tx.documentHash);
          if (c && c.blockIndex === null) {
            c.blockIndex = block.index;
            c.blockHash = block.hash;
          }
        }
      }
      if (block.miner && block.index > 0) {
        const fees = block.transactions
          .filter(t => t.type !== TX_TYPES.COINBASE)
          .reduce((s, t) => s + (t.fee || 0), 0);
        if (fees > 0) {
          this.balances.set(block.miner, (this.balances.get(block.miner) || 0) + fees);
        }
      }
    }
  }

  _validateTxAgainstState(tx, { tempBalances, tempNonces, tempCertifications }) {
    if (!tx.isValid()) return 'invalid signature or structure';
    if (tx.type === TX_TYPES.COINBASE) return null;
    const bal = tempBalances.get(tx.from) ?? this.balances.get(tx.from) ?? 0;
    const totalOut = (tx.amount || 0) + (tx.fee || 0);
    if (bal < totalOut) return `insufficient balance: ${bal} < ${totalOut}`;
    if (tx.type === TX_TYPES.CERTIFY) {
      if (tempCertifications.has(tx.documentHash)) return 'document already certified (pending)';
      if (this.certifications.has(tx.documentHash)) return 'document already certified';
      if ((tx.fee || 0) < CONFIG.CERT_FEE) return `certification fee must be >= ${CONFIG.CERT_FEE}`;
    }
    return null;
  }

  async addTransaction(tx, { persist = true } = {}) {
    if (this.mempool.has(tx.id)) return false;
    if (this.txIndex.has(tx.id)) return false;
    const tempBalances = new Map();
    const tempNonces = new Map();
    const tempCertifications = new Map();
    for (const pending of this.mempool.values()) {
      this._simulate(pending, tempBalances, tempNonces, tempCertifications);
    }
    const err = this._validateTxAgainstState(tx, { tempBalances, tempNonces, tempCertifications });
    if (err) throw new Error(err);
    this.mempool.set(tx.id, tx);
    if (persist) await this.storage.saveMempool([...this.mempool.values()].map(t => t.toJSON()));
    this.emit('transaction', tx);
    return true;
  }

  _simulate(tx, balances, nonces, certifications) {
    if (tx.type === TX_TYPES.COINBASE) {
      balances.set(tx.to, (balances.get(tx.to) ?? this.balances.get(tx.to) ?? 0) + tx.amount);
      return;
    }
    const fromBal = balances.get(tx.from) ?? this.balances.get(tx.from) ?? 0;
    balances.set(tx.from, fromBal - (tx.amount + tx.fee));
    nonces.set(tx.from, (nonces.get(tx.from) ?? this.nonces.get(tx.from) ?? 0) + 1);
    if (tx.type === TX_TYPES.TRANSFER) {
      balances.set(tx.to, (balances.get(tx.to) ?? this.balances.get(tx.to) ?? 0) + tx.amount);
    } else if (tx.type === TX_TYPES.CERTIFY) {
      certifications.set(tx.documentHash, true);
    }
  }

  getPendingTransactions(limit = CONFIG.MAX_TXS_PER_BLOCK) {
    return [...this.mempool.values()]
      .sort((a, b) => (b.fee || 0) - (a.fee || 0) || a.timestamp - b.timestamp)
      .slice(0, limit);
  }

  async mineBlock(minerAddress) {
    if (!minerAddress) throw new Error('miner address required');
    const pending = this.getPendingTransactions();
    const coinbase = new Transaction({
      type: TX_TYPES.COINBASE,
      to: minerAddress,
      amount: CONFIG.BLOCK_REWARD,
      timestamp: Date.now(),
      note: 'coinbase',
    });
    coinbase.id = coinbase.computeId();

    const txs = [coinbase, ...pending];
    const block = new Block({
      index: this.head.index + 1,
      timestamp: Date.now(),
      previousHash: this.head.hash,
      transactions: txs,
      difficulty: this.currentDifficulty(),
      miner: minerAddress,
    });
    const start = Date.now();
    block.mine();
    const durationMs = Date.now() - start;

    await this.addBlock(block);
    return { block, durationMs };
  }

  async addBlock(block, { broadcast = true } = {}) {
    this._validateBlock(block, this.head);
    for (const tx of block.transactions) {
      if (tx.type === TX_TYPES.COINBASE) continue;
      if (!tx.isValid()) throw new Error(`invalid tx ${tx.id}`);
    }
    this.chain.push(block);
    for (const tx of block.transactions) {
      this._applyTx(tx);
      this.txIndex.set(tx.id, { tx, blockIndex: block.index, blockHash: block.hash });
      this.mempool.delete(tx.id);
      if (tx.type === TX_TYPES.CERTIFY) {
        const c = this.certifications.get(tx.documentHash);
        if (c && c.blockIndex === null) {
          c.blockIndex = block.index;
          c.blockHash = block.hash;
        }
      }
    }
    const fees = block.transactions
      .filter(t => t.type !== TX_TYPES.COINBASE)
      .reduce((s, t) => s + (t.fee || 0), 0);
    if (fees > 0 && block.miner) {
      this.balances.set(block.miner, (this.balances.get(block.miner) || 0) + fees);
    }

    await this.storage.saveChain(this.chain.map(b => b.toJSON()));
    await this.storage.saveMempool([...this.mempool.values()].map(t => t.toJSON()));

    this.emit('block', block, { broadcast });
    return block;
  }

  _validateBlock(block, prev) {
    if (block.index !== prev.index + 1) throw new Error(`bad index ${block.index}`);
    if (block.previousHash !== prev.hash) throw new Error('bad previousHash');
    if (block.hash !== block.computeHash()) throw new Error('bad hash');
    if (block.index > 0 && !block.hasValidProofOfWork()) throw new Error('bad PoW');
    if (block.timestamp < prev.timestamp) throw new Error('timestamp regression');
    const coinbases = block.transactions.filter(t => t.type === TX_TYPES.COINBASE);
    if (block.index > 0) {
      if (coinbases.length !== 1) throw new Error('exactly one coinbase required');
      if (coinbases[0].amount > CONFIG.BLOCK_REWARD) throw new Error('coinbase > reward');
    }
  }

  async replaceChain(newChainJson) {
    if (!Array.isArray(newChainJson) || newChainJson.length <= this.chain.length) {
      return { replaced: false, reason: 'not longer' };
    }
    let prev = null;
    for (const rawBlock of newChainJson) {
      const block = Block.fromJSON(rawBlock);
      if (block.index === 0) {
        const genesis = Block.genesis();
        if (block.hash !== genesis.hash) return { replaced: false, reason: 'bad genesis' };
      } else {
        try {
          this._validateBlock(block, prev);
        } catch (e) {
          return { replaced: false, reason: e.message };
        }
      }
      prev = block;
    }
    const oldChain = this.chain;
    this.chain = newChainJson.map(b => Block.fromJSON(b));
    this.rebuildState();
    const remaining = new Map();
    for (const [id, tx] of this.mempool) {
      if (!this.txIndex.has(id)) remaining.set(id, tx);
    }
    this.mempool = remaining;
    await this.storage.saveChain(this.chain.map(b => b.toJSON()));
    await this.storage.saveMempool([...this.mempool.values()].map(t => t.toJSON()));
    this.emit('reorg', { from: oldChain.length - 1, to: this.height });
    return { replaced: true, from: oldChain.length - 1, to: this.height };
  }

  verifyCertification(documentHash) {
    const c = this.certifications.get(documentHash);
    if (!c) return null;
    return { ...c };
  }

  listCertifications({ limit = 100, offset = 0, address = null } = {}) {
    let list = [...this.certifications.values()].sort((a, b) => b.timestamp - a.timestamp);
    if (address) list = list.filter(c => c.certifier === address);
    return list.slice(offset, offset + limit);
  }

  listBlocks({ limit = 25, offset = 0 } = {}) {
    const blocks = [...this.chain].reverse();
    return blocks.slice(offset, offset + limit).map(b => b.toJSON());
  }

  getBlockByIndex(index) {
    return this.chain[index]?.toJSON() || null;
  }

  getBlockByHash(hash) {
    return this.chain.find(b => b.hash === hash)?.toJSON() || null;
  }

  getTransaction(id) {
    const entry = this.txIndex.get(id);
    if (entry) return { ...entry.tx.toJSON(), blockIndex: entry.blockIndex, blockHash: entry.blockHash, status: 'confirmed' };
    const pending = this.mempool.get(id);
    if (pending) return { ...pending.toJSON(), status: 'pending' };
    return null;
  }

  listTransactionsForAddress(address, { limit = 100 } = {}) {
    const out = [];
    for (let i = this.chain.length - 1; i >= 0 && out.length < limit; i--) {
      const b = this.chain[i];
      for (const tx of b.transactions) {
        if (tx.from === address || tx.to === address) {
          out.push({ ...tx.toJSON(), blockIndex: b.index, blockHash: b.hash, status: 'confirmed' });
          if (out.length >= limit) break;
        }
      }
    }
    for (const tx of this.mempool.values()) {
      if (tx.from === address || tx.to === address) {
        out.push({ ...tx.toJSON(), status: 'pending' });
      }
    }
    return out;
  }

  supply() {
    let total = 0;
    for (const block of this.chain) {
      for (const tx of block.transactions) {
        if (tx.type === TX_TYPES.COINBASE) total += tx.amount || 0;
      }
    }
    return total;
  }

  holders() {
    let n = 0;
    for (const [, bal] of this.balances) if (bal > 0) n++;
    return n;
  }

  price() {
    const certs = this.certifications.size;
    const txVolume = this.chain.reduce((s, b) => s + b.transactions.length, 0);
    return Number((1 + certs * 0.1 + txVolume * 0.001).toFixed(4));
  }

  stats() {
    const supply = this.supply();
    const price = this.price();
    return {
      chainName: CONFIG.CHAIN_NAME,
      tagline: CONFIG.CHAIN_TAGLINE,
      token: CONFIG.TOKEN_SYMBOL,
      height: this.height,
      headHash: this.head.hash,
      difficulty: this.head.difficulty,
      mempool: this.mempool.size,
      certifications: this.certifications.size,
      blockReward: CONFIG.BLOCK_REWARD,
      certFee: CONFIG.CERT_FEE,
      supply,
      holders: this.holders(),
      price,
      marketCap: Number((price * supply).toFixed(2)),
    };
  }
}
