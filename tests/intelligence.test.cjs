const test = require("node:test"),
  assert = require("node:assert/strict");
global.FarmTools = require("../ui/farm.js");
global.EFT = require("../ui/core.js");
const P = (global.Pricing = require("../ui/pricing.js")),
  M = require("../ui/market.js");
const items = [
  { name: "Exalted Orb", id: "exalted", price: 1 / 350 },
  { name: "Chaos Orb", id: "chaos", price: 1 / 20 },
];
const response = {
  status: 200,
  etag: "tag",
  items: {
    core: { primary: "divine" },
    lines: [{ id: "x", primaryValue: 0.012345678901 }],
  },
};
function setup(invoke) {
  const db = { league: "A", market: {} };
  const api = P.service({
    state: () => db,
    invoke,
    commit: () => true,
    notify: () => {},
    storage: { getItem() {}, setItem() {} },
    wait: async () => {},
  });
  return { api, db };
}
test("filtro, ordenação, equivalências sem arredondamento e referência ausente", () => {
  const list = M.list({ Currency: { at: Date.now(), items } });
  assert.deepEqual(M.equivalents(list)(1), [1, 350, 20]);
  assert.deepEqual(M.equivalents([])(1), [1, null, null]);
  assert.equal(
    M.select(list, "exaltádo", "Currency", "name")[0].price,
    1 / 350,
  );
  assert.equal(M.select(list, "", "", "asc")[0].name, "Exalted Orb");
  assert.equal(M.select(list, "", "", "desc")[0].name, "Divine Orb");
});
test("valor legado não interfere no preço oficial ou no mapa anterior", () => {
  const market = { Currency: { at: Date.now(), items } };
  const [x] = M.select(M.list(market), "exalted", "", "asc");
  const entry = { ...x, qty: 2, kind: "loot" };
  const override = {
    "Exalted Orb": { name: x.name, price: 0.1, quotedAt: 123 },
  };
  const [m] = M.select(M.list(market, override), "exalted", "", "name");
  assert.deepEqual(m, x);
  assert.equal(m.quotedAt, market.Currency.at);
  assert.equal(override["Exalted Orb"].price, 0.1);
  assert.equal(entry.priceOrigin, "automatic");
  assert.equal(EFT.stats([{ entries: [entry], time: 60 }]).net, 2 / 350);
  assert.equal(
    M.select(M.list(market), "exalted", "", "asc")[0].price,
    x.price,
  );
  assert.match(M.provenance({}), /não registrada/);
});
test("revalidação após expiração, corrida, 304 preservando data e precisão", async () => {
  let count = 0;
  const { api, db } = setup(async (args) => {
    count++;
    return args.etag ? { status: 304 } : response;
  });
  assert.ok(api.due());
  const first = api.load();
  assert.equal(api.report().status, "Carregando");
  await Promise.all([api.load(), api.load("Currency"), first]);
  assert.equal(count, 15);
  assert.equal(api.due(), false);
  assert.equal(api.report().status, "Atualizado");
  const c = db.market.A.Currency;
  c.at = c.until = 1;
  assert.equal(api.report().status, "Parcialmente disponível");
  assert.ok(api.due());
  await api.load();
  assert.equal(count, 16);
  assert.equal(db.market.A.Currency.quotedAt, c.quotedAt);
  assert.equal(db.market.A.Currency.items[0].price, 0.012345678901);
});
test("falha de rede preserva resposta anterior e distingue offline de vencido", async () => {
  const { api, db } = setup(async () => {
    throw Error("offline");
  });
  db.market.A = { Currency: { items, at: 1 } };
  assert.equal(api.report().status, "Desatualizado");
  await api.load();
  assert.equal(api.report().status, "Offline");
  assert.equal(db.market.A.Currency.items, items);
  assert.equal(api.due(), false);
});
test("no-store e no-cache não são marcados como atualizados", () => {
  assert.throws(() =>
    P.decode({ ...response, noStore: true }, null, EFT.parseMarket),
  );
  assert.equal(
    P.fresh(P.decode({ ...response, noCache: true }, null, EFT.parseMarket)),
    false,
  );
});

test("moeda brasileira sem arredondamento antecipado", () => {
  assert.deepEqual(
    [0, 0.0001, 0.01, 1234.5].map((x) => M.money(x)),
    ["0,00", "< 0,01", "0,01", "1.234,50"],
  );
});
test("distribuição exige repositório e contato", () => {
  const { prepare } = require("../scripts/release.cjs");
  assert.throws(() => prepare({}), /REPOSITORY/);
  assert.throws(() => prepare({ EFT_GITHUB_REPOSITORY: "../." }), /REPOSITORY/);
  const official = {
    EFT_GITHUB_REPOSITORY: "PedroFiorenzano/exile-farm-tracker",
  };
  assert.throws(() => prepare({ EFT_GITHUB_REPOSITORY: "a/b" }), /oficial/);
  assert.throws(
    () => prepare({ ...official, GITHUB_REPOSITORY: "a/b" }),
    /oficial/,
  );
  assert.throws(() => prepare(official), /Contato/);
});
