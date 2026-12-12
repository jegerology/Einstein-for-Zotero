// Host-independent lifecycle for trusted, bundled modules only.
// Adapter callbacks are not a sandbox. No I/O, network or host globals here.
export class Lifecycle {
  #modules = new Map();
  #busy = false;
  #activation = [];
  constructor(definitions) {
    if (!Array.isArray(definitions) || definitions.length > 64) throw new Error('invalid modules');
    for (const d of definitions) {
      if (!d || typeof d.id !== 'string' || !/^[a-z][a-z0-9-]{0,63}$/.test(d.id) ||
          this.#modules.has(d.id) || typeof d.start !== 'function') throw new Error('invalid module');
      this.#modules.set(d.id, {start:d.start, state:'disabled', cleanup:[]});
    }
  }
  status() {
    return Array.from(this.#modules, ([id,m]) => ({id,state:m.state,pendingCleanup:m.cleanup.length}));
  }
  async #exclusive(fn) {
    if (this.#busy) throw new Error('lifecycle busy');
    this.#busy = true;
    try { return await fn(); } finally { this.#busy = false; }
  }
  async #clean(m) {
    // Keep failed disposers for explicit retry; attempt all, in reverse order.
    const failed = [];
    for (const dispose of m.cleanup.slice().reverse()) {
      try { await dispose(); } catch { failed.unshift(dispose); }
    }
    m.cleanup = failed;
    return failed.length === 0;
  }
  async #enable(m) {
    if (m.state === 'enabled') return;
    if (m.cleanup.length) throw new Error('cleanup required');
    m.state = 'starting';
    this.#activation.push(m);
    let open = true;
    try {
      await m.start(dispose => {
        if (!open || typeof dispose !== 'function') throw new Error('invalid disposer');
        m.cleanup.push(dispose);
      });
      open = false;
      m.state = 'enabled';
    } catch {
      open = false;
      m.state = await this.#clean(m) ? 'failed' : 'cleanup-failed';
      if (!m.cleanup.length) this.#activation = this.#activation.filter(x => x !== m);
    }
  }
  async #disable(m) {
    m.state = 'stopping';
    m.state = await this.#clean(m) ? 'disabled' : 'cleanup-failed';
    if (!m.cleanup.length) this.#activation = this.#activation.filter(x => x !== m);
  }
  #get(id) {
    const m = this.#modules.get(id);
    if (!m) throw new Error('unknown module');
    return m;
  }
  enable(id) { return this.#exclusive(async () => { await this.#enable(this.#get(id)); return this.status(); }); }
  disable(id) { return this.#exclusive(async () => { await this.#disable(this.#get(id)); return this.status(); }); }
  start(ids) {
    return this.#exclusive(async () => {
      if (!Array.isArray(ids) || new Set(ids).size !== ids.length) throw new Error('invalid selection');
      const selected = ids.map(id => this.#get(id));
      if (selected.some(m => m.state !== 'enabled' && m.cleanup.length)) throw new Error('cleanup required');
      for (const m of selected) await this.#enable(m);
      return this.status();
    });
  }
  stop() {
    return this.#exclusive(async () => {
      for (const m of this.#activation.slice().reverse()) await this.#disable(m);
      for (const m of this.#modules.values()) if (m.state === 'failed') m.state = 'disabled';
      return this.status();
    });
  }
}
