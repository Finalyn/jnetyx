export class Miner {
  constructor(blockchain) {
    this.blockchain = blockchain;
    this.mining = false;
    this.minerAddress = null;
    this.lastBlock = null;
    this._stopRequested = false;
  }

  start(minerAddress) {
    if (this.mining) return;
    this.minerAddress = minerAddress;
    this.mining = true;
    this._stopRequested = false;
    this._loop();
  }

  stop() {
    this._stopRequested = true;
    this.mining = false;
  }

  async _loop() {
    while (!this._stopRequested) {
      try {
        const { block, durationMs } = await this.blockchain.mineBlock(this.minerAddress);
        this.lastBlock = { index: block.index, hash: block.hash, durationMs };
        console.log(`[miner] mined block ${block.index} in ${durationMs}ms (difficulty ${block.difficulty})`);
      } catch (e) {
        console.warn(`[miner] error: ${e.message}`);
      }
      await new Promise(r => setTimeout(r, 50));
    }
  }
}
