// Just enough of a browser for the app's modules to load under Node.
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  key: (i) => [...store.keys()][i],
  get length() { return store.size; },
};
export const clearStore = () => store.clear();

const node = () => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, append() {}, setAttribute() {}, addEventListener() {}, querySelector: () => null });
globalThis.document = { createElement: node, createElementNS: node, createTextNode: (t) => t, querySelector: () => null, addEventListener() {} };
globalThis.window ??= Object.assign(globalThis, { innerWidth: 800, addEventListener() {} });
