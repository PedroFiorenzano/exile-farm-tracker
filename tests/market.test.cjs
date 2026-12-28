const { test } = require("node:test"),
  assert = require("node:assert/strict");
const P = require("../ui/pricing.js"),
  E = (global.EFT = require("../ui/core.js"));
const valid = { id: "a", name: "A", price: 1 };
const now = Date.now();
const response = {
  status: 200,
  etag: "v",
  items: { core: { primary: "divine" }, lines: [{ id: "a", primaryValue: 2 }] },
};
function setup(invoke, market = {}) {
  const db = { league: "league", market },
    storage = new Map();
  const api = P.service({
    state: () => db,
    storage: {
      getItem: (k) => storage.get(k),
      setItem: (k, v) => storage.set(k, v),
    },
    commit: () => true,
    invoke,
    notify: () => {},
    wait: async () => {},
  });
  return { db, api };
}
test("apenas primeira liga temporária softcore e Standard se presente", () => {
  const ids = (...args) =>
    P.selectable(args.map((id) => ({ id }))).map((x) => x.id);
  assert.deepEqual(
    ids("Nova", "HC Nova", "Standard", "Hardcore", "Early Access", "Outra"),
    ["Nova", "Standard"],
  );
  assert.deepEqual(ids("HC Nova", "Standard"), ["Standard"]);
  assert.deepEqual(ids("Nova"), ["Nova"]);
  assert.deepEqual(ids(), []);
});
test("cache vazio, parcial inválido, futuro, vencido ou só Divine não é atual", () => {
  for (const items of [
    [],
    [{}],
    [valid, { ...valid, price: 0 }],
    [{ id: "divine", name: "Divine Orb", price: 1 }],
  ]) {
    assert.equal(P.fresh({ items, at: now }), false);
  }
  for (const at of [now + 1, now - 3600000])
    assert.equal(P.fresh({ items: [valid], at }, now), false);
  assert.throws(() =>
    P.decode({ status: 304 }, { etag: "v", items: [] }, E.parseMarket),
  );
});
test("ordem das 15 consultas, liga exata, sem contato do usuário ou equipamentos", async () => {
  const calls = [],
    { api, db } = setup(async (args) => {
      calls.push(args);
      return response;
    });
  await api.load();
  await api.load();
  assert.equal(calls.length, 15);
  assert.deepEqual(
    calls,
    P.categories.map((category) => ({
      category,
      league: "league",
      etag: null,
    })),
  );
  assert.equal(calls[0].category, "Currency");
  assert.equal(db.market.league.Currency.items[0].price, 2);
});
test("HTTP 200 vazio preserva último preço sem validar ou consultar repetidamente", async () => {
  let count = 0;
  const old = { at: now - 4000000, items: [valid] };
  const { api, db } = setup(
    async () => {
      count++;
      return { status: 200, items: { core: { primary: "divine" }, lines: [] } };
    },
    { league: { Currency: old } },
  );
  await api.load("Currency");
  await api.load("Currency");
  assert.equal(count, 1);
  assert.equal(api.report().rows[0].fresh, false);
  assert.equal(api.report().rows[0].empty, true);
  assert.equal(db.market.league.Currency, old);
});
test("validação de ETag, HTTP 304 e max-age", async () => {
  const old = { items: [valid], etag: "v", at: now - 4000000 };
  const { api, db } = setup(
    async (args) => {
      assert.equal(args.etag, "v");
      return { status: 304, maxAge: 8000 };
    },
    { league: { Currency: old } },
  );
  await api.load("Currency");
  const next = db.market.league.Currency;
  assert.equal(next.items, old.items);
  assert.equal(next.until - next.at, 8000000);
});
test("troca rápida descarta resposta antiga e inicia nova fila", async () => {
  let respond;
  const { api, db } = setup(({ league }) =>
    league === "league" ? new Promise((r) => (respond = r)) : response,
  );
  const pending = api.load();
  db.league = "new";
  await api.load();
  respond(response);
  await pending;
  assert.equal(db.market.league, undefined);
  assert.equal(db.market.new.Currency.items[0].price, 2);
});
test("429 interrompe a fila e respeita Retry-After", async () => {
  let calls = 0;
  const { api } = setup(async () => {
    calls++;
    return { status: 429, retry: "7200" };
  });
  await api.load();
  await api.load();
  assert.equal(calls, 1);
  assert.match(api.report().rows[0].error, /429/);
  assert.ok(api.report().retry);
});
test("conversão por core.rates.divine quando não há linha Divine", () => {
  const parsed = E.parseMarket({
    core: { primary: "exalted", rates: { divine: 0.02 } },
    lines: [{ id: "a", primaryValue: 2 }],
  });
  assert.equal(parsed[0].price, 0.04);
});
