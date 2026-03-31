// waldb.js — Database with Write-Ahead Log

export class WAL {
  constructor() { this._entries = []; }
  append(entry) { this._entries.push({ ...entry, lsn: this._entries.length, time: Date.now() }); }
  get entries() { return [...this._entries]; }
  get size() { return this._entries.length; }
  entriesSince(lsn) { return this._entries.slice(lsn); }
  clear() { this._entries = []; }
}

export class Database {
  constructor() {
    this._data = new Map();
    this._wal = new WAL();
    this._checkpointLSN = 0;
    this._snapshots = [];
  }

  get(key) { return this._data.get(key); }
  has(key) { return this._data.has(key); }
  get size() { return this._data.size; }

  set(key, value) {
    const old = this._data.get(key);
    this._wal.append({ op: 'SET', key, value, old });
    this._data.set(key, value);
    return this;
  }

  delete(key) {
    const old = this._data.get(key);
    if (this._data.has(key)) {
      this._wal.append({ op: 'DELETE', key, old });
      this._data.delete(key);
      return true;
    }
    return false;
  }

  // Transaction
  transaction(fn) {
    const startLSN = this._wal.size;
    const snapshot = new Map(this._data);
    try {
      fn(this);
      return true;
    } catch (err) {
      // Rollback
      this._data = snapshot;
      // Remove WAL entries after startLSN
      this._wal._entries.splice(startLSN);
      return false;
    }
  }

  // Checkpoint: save current state
  checkpoint() {
    this._snapshots.push(new Map(this._data));
    this._checkpointLSN = this._wal.size;
    return this._snapshots.length - 1;
  }

  // Recover from checkpoint + replay WAL
  recover(checkpointId) {
    if (checkpointId >= 0 && checkpointId < this._snapshots.length) {
      this._data = new Map(this._snapshots[checkpointId]);
      // Replay WAL entries since checkpoint
      // (simplified: we just restore the snapshot)
    }
    return this;
  }

  get wal() { return this._wal; }

  toObject() { return Object.fromEntries(this._data); }

  entries() { return [...this._data.entries()]; }
  keys() { return [...this._data.keys()]; }
  values() { return [...this._data.values()]; }
}

export function createDB() { return new Database(); }
