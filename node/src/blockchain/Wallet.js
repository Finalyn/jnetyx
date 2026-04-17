import { newKeyPair, addressFromPublicKey } from './crypto.js';
import { Transaction, TX_TYPES } from './Transaction.js';

export class Wallet {
  constructor({ privateKey, publicKey } = {}) {
    if (!privateKey || !publicKey) {
      const kp = newKeyPair();
      this.privateKey = kp.privateKey;
      this.publicKey = kp.publicKey;
    } else {
      this.privateKey = privateKey;
      this.publicKey = publicKey;
    }
    this.address = addressFromPublicKey(this.publicKey);
  }

  createTransfer({ to, amount, fee = 0, nonce = 0, note = null }) {
    const tx = new Transaction({
      type: TX_TYPES.TRANSFER,
      from: this.address,
      fromPublicKey: this.publicKey,
      to,
      amount,
      fee,
      nonce,
      note,
      timestamp: Date.now(),
    });
    tx.id = tx.computeId();
    tx.sign(this.privateKey);
    return tx;
  }

  createCertification({ documentHash, documentName, documentSize, fee = 1, nonce = 0, note = null }) {
    const tx = new Transaction({
      type: TX_TYPES.CERTIFY,
      from: this.address,
      fromPublicKey: this.publicKey,
      to: null,
      amount: 0,
      fee,
      nonce,
      documentHash,
      documentName,
      documentSize,
      note,
      timestamp: Date.now(),
    });
    tx.id = tx.computeId();
    tx.sign(this.privateKey);
    return tx;
  }

  toJSON() {
    return {
      address: this.address,
      publicKey: this.publicKey,
      privateKey: this.privateKey,
    };
  }
}
