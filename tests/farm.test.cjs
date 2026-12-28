const test = require("node:test"),
  assert = require("node:assert/strict");
const F = require("../ui/farm.js");
test("pausas em ms inclusive em rascunho anterior", () => {
  const d = { elapsed: 5, start: null };
  for (let i = 0; i < 25; i++) {
    F.toggle(d, 1000 + i * 1000);
    F.toggle(d, 1273 + i * 1000);
  }
  assert.equal(d.elapsedMs, 11825);
  F.toggle(d, 30000);
  assert.equal(F.elapsed(d, 40011), 21836);
});
test("atalhos conflitantes, desativados e captura", () => {
  const a = { enabled: true, key: "Ctrl+F9" };
  assert.ok(!F.validSettings([a, a]));
  assert.ok(F.validSettings([a, { ...a, enabled: false }]));
  assert.ok(!F.validKey("A"));
  assert.ok(F.validKey("Ctrl+Shift+A"));
});
test("busca por alias, acentos, nome e restrição de imagens", () => {
  const xs = [{ name: "Exalted Orb" }, { name: "Orb of Transmutation" }];
  assert.equal(F.search(xs, "TRANSmutaCAO")[0], xs[1]);
  assert.equal(F.search(xs, "EXÁLTADO")[0], xs[0]);
  assert.equal(F.search(xs, "EXALTED ORB")[0], xs[0]);
  assert.equal(F.icon("https://invalid.local/icon.png"), "");
});
