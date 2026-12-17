// memory.js — how the person left a program's windows: place, divisions,
// font sizes; kept in the browser's storage.  A dialog is known by what
// it is made of (its title may change as it is used).

export class Memory {
  constructor(name) {
    this.key = `reva:${name || "reva"}:panes`;
    try { this.all = JSON.parse(localStorage.getItem(this.key)) ?? {}; } catch { this.all = {}; }
  }

  id(n) {
    return `${n.kind[0]}${n.kind.at(-1)}${n.kids.length ? `(${n.kids.map((k) => this.id(k)).join()})` : ""}`;
  }

  get(dialog) {
    return this.all[this.id(dialog)] ?? {};
  }

  set(dialog, change) {
    this.all[this.id(dialog)] = { ...this.get(dialog), ...change };
    try { localStorage.setItem(this.key, JSON.stringify(this.all)); } catch { /* no storage: this visit only */ }
  }
}
