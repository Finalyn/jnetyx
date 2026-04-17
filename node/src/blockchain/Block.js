import { sha256 } from './crypto.js';
import { Transaction } from './Transaction.js';

export class Block {
  constructor({ index, timestamp, previousHash, transactions, difficulty, nonce = 0, miner = null, hash = null }) {
    this.index = index;
    this.timestamp = timestamp;
    this.previousHash = previousHash;
    this.transactions = transactions.map(t => (t instanceof Transaction ? t : Transaction.fromJSON(t)));
    this.difficulty = difficulty;
    this.nonce = nonce;
    this.miner = miner;
    this.hash = hash || this.computeHash();
  }

  header() {
    return {
      index: this.index,
      timestamp: this.timestamp,
      previousHash: this.previousHash,
      merkleRoot: this.merkleRoot(),
      difficulty: this.difficulty,
      nonce: this.nonce,
      miner: this.miner,
    };
  }

  merkleRoot() {
    if (!this.transactions.length) return sha256('');
    let layer = this.transactions.map(tx => tx.id);
    while (layer.length > 1) {
      const next = [];
      for (let i = 0; i < layer.length; i += 2) {
        const left = layer[i];
        const right = layer[i + 1] ?? left;
        next.push(sha256(left + right));
      }
      layer = next;
    }
    return layer[0];
  }

  computeHash() {
    return sha256(JSON.stringify(this.header()));
  }

  hasValidProofOfWork() {
    const prefix = '0'.repeat(this.difficulty);
    return this.hash.startsWith(prefix) && this.hash === this.computeHash();
  }

  mine() {
    const prefix = '0'.repeat(this.difficulty);
    while (!this.hash.startsWith(prefix)) {
      this.nonce++;
      this.hash = this.computeHash();
    }
    return this;
  }

  toJSON() {
    return {
      index: this.index,
      timestamp: this.timestamp,
      previousHash: this.previousHash,
      transactions: this.transactions.map(t => t.toJSON()),
      difficulty: this.difficulty,
      nonce: this.nonce,
      miner: this.miner,
      hash: this.hash,
      merkleRoot: this.merkleRoot(),
    };
  }

  static fromJSON(obj) {
    return new Block({
      ...obj,
      transactions: obj.transactions.map(t => Transaction.fromJSON(t)),
    });
  }

  static genesis() {
    const block = new Block({
      index: 0,
      timestamp: 1700000000000,
      previousHash: '0'.repeat(64),
      transactions: [],
      difficulty: 0,
      nonce: 0,
      miner: 'jntx_genesis',
    });
    block.hash = block.computeHash();
    return block;
  }
}
