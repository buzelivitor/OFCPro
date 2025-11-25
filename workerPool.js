export default class WorkerPool {
  constructor(workerPath, size = navigator.hardwareConcurrency ? Math.max(1, Math.min(8, navigator.hardwareConcurrency - 1)) : 2) {
    this.size = size;
    this.workers = [];
    this.idle = [];
    this.queue = [];
    this.workerPath = workerPath;
    for (let i = 0; i < size; i++) {
      const w = new Worker(workerPath, { type: 'module' });
      w.onmessage = (e) => this._handleMessage(i, e);
      w.onerror = (err) => console.error('Worker error', err);
      this.workers.push(w);
      this.idle.push(i);
    }
    this.pending = new Map();
  }
  _handleMessage(workerIndex, e) {
    const data = e.data;
    if (data && data.type === 'result' && this.pending.has(workerIndex)) {
      const { resolve } = this.pending.get(workerIndex);
      this.pending.delete(workerIndex);
      this.idle.push(workerIndex);
      resolve(data.result);
      this._processQueue();
    }
  }
  _processQueue() {
    if (this.queue.length === 0 || this.idle.length === 0) return;
    const workerIndex = this.idle.shift();
    const { msg, resolve, reject } = this.queue.shift();
    this.pending.set(workerIndex, { resolve, reject });
    this.workers[workerIndex].postMessage(msg);
  }
  run(msg) {
    return new Promise((resolve, reject) => {
      this.queue.push({ msg, resolve, reject });
      this._processQueue();
    });
  }
  terminate() {
    this.workers.forEach(w => w.terminate());
    this.workers = [];
    this.idle = [];
    this.queue = [];
    this.pending.clear();
  }
}
