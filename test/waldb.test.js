import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createDB } from '../src/index.js';

describe('Basic ops', () => {
  it('should get/set', () => {
    const db = createDB();
    db.set('name', 'Henry');
    assert.equal(db.get('name'), 'Henry');
  });
  it('should delete', () => {
    const db = createDB();
    db.set('x', 1);
    db.delete('x');
    assert.equal(db.has('x'), false);
  });
  it('should track size', () => {
    const db = createDB();
    db.set('a', 1).set('b', 2);
    assert.equal(db.size, 2);
  });
});

describe('WAL', () => {
  it('should log operations', () => {
    const db = createDB();
    db.set('x', 1);
    db.set('x', 2);
    db.delete('x');
    assert.equal(db.wal.size, 3);
    assert.equal(db.wal.entries[0].op, 'SET');
    assert.equal(db.wal.entries[2].op, 'DELETE');
  });
  it('should track old values', () => {
    const db = createDB();
    db.set('x', 1);
    db.set('x', 2);
    assert.equal(db.wal.entries[1].old, 1);
  });
  it('should have sequential LSN', () => {
    const db = createDB();
    db.set('a', 1).set('b', 2);
    assert.equal(db.wal.entries[0].lsn, 0);
    assert.equal(db.wal.entries[1].lsn, 1);
  });
});

describe('Transaction', () => {
  it('should commit on success', () => {
    const db = createDB();
    db.transaction(tx => { tx.set('a', 1); tx.set('b', 2); });
    assert.equal(db.get('a'), 1);
    assert.equal(db.get('b'), 2);
  });
  it('should rollback on error', () => {
    const db = createDB();
    db.set('x', 'original');
    db.transaction(tx => {
      tx.set('x', 'modified');
      throw new Error('abort');
    });
    assert.equal(db.get('x'), 'original');
  });
  it('should return true/false', () => {
    const db = createDB();
    assert.equal(db.transaction(tx => tx.set('a', 1)), true);
    assert.equal(db.transaction(() => { throw new Error(); }), false);
  });
});

describe('Checkpoint/Recover', () => {
  it('should checkpoint and recover', () => {
    const db = createDB();
    db.set('a', 1).set('b', 2);
    const cp = db.checkpoint();
    db.set('a', 99).set('c', 3);
    db.recover(cp);
    assert.equal(db.get('a'), 1);
    assert.equal(db.has('c'), false);
  });
});

describe('Iteration', () => {
  it('should list keys/values/entries', () => {
    const db = createDB();
    db.set('x', 1).set('y', 2);
    assert.deepEqual(db.keys().sort(), ['x', 'y']);
    assert.deepEqual(db.values().sort(), [1, 2]);
    assert.equal(db.entries().length, 2);
  });
  it('should toObject', () => {
    const db = createDB();
    db.set('a', 1).set('b', 2);
    assert.deepEqual(db.toObject(), { a: 1, b: 2 });
  });
});
