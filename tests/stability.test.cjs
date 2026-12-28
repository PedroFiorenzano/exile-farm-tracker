const test = require("node:test"),
  assert = require("node:assert/strict");
global.EFT = require("../ui/core.js");
const D = (global.DataEFT = require("../ui/data.js"));
const service = require("../ui/leagues.js");
function setup() {
  let time = 0,
    calls = 0,
    stored = null,
    result;
  const storage = { getItem: () => stored, setItem: (_, v) => (stored = v) };
  const create = () => {
    const s = service(
      async (cmd, args) => {
        assert.equal(cmd, "leagues");
        calls++;
        return result(args);
      },
      storage,
      () => time,
    );
    s.initialize({});
    return s;
  };
  const s = create();
  return {
    s,
    create,
    send: (fn, ms = 0) => {
      time += ms;
      result = fn;
      return s.update("");
    },
    calls: () => calls,
  };
}
const success = () => ({
  status: 200,
  items: [{ id: "a", name: "A" }, { id: "b" }],
  etag: "v1",
});
test("cache persistente, ETag, 304 e expiração", async () => {
  const { s, create, send, calls } = setup();
  await send(success);
  assert.equal(await create().update(""), false);
  await send(success, 3599999);
  assert.equal(calls(), 1);
  await send(({ etag }) => {
    assert.equal(etag, "v1");
    return { status: 304 };
  }, 1);
  assert.deepEqual(s.items, success().items);
  assert.equal(calls(), 2);
  assert.equal(s.status, "");
});
test("lista inválida ou indisponível mantém cache e informa falha", async () => {
  const { s, create, send } = setup();
  await send(success);
  for (const items of [
    [],
    null,
    [{ id: "" }],
    [{ id: "a" }, { id: "a" }],
    [{}],
  ]) {
    await send(() => ({ status: 200, items }), 3600000);
    assert.deepEqual(s.items, success().items);
    assert.match(create().status, /última lista válida/);
  }
  await send(() => {
    throw Error();
  }, 3600000);
  assert.deepEqual(s.items, success().items);
  await send(() => ({ status: 200, items: [{ id: "b" }] }), 600000);
  assert.deepEqual(s.items, [{ id: "b" }]);
});
test("429 sem cache respeita Retry-After inclusive após reiniciar", async () => {
  const { s, create, send } = setup();
  await send(() => ({ status: 429, retry: "7200" }));
  assert.deepEqual(s.items, []);
  assert.equal(await create().update(""), false);
  assert.equal(await send(success, 7199999), false);
  assert.equal(await send(success, 1), true);
});
test("max-age longo e chamadas simultâneas", async () => {
  const { send, calls } = setup();
  await Promise.all([
    send(() => ({ ...success(), maxAge: 9000 })),
    send(success),
  ]);
  await send(success, 3600000);
  assert.equal(calls(), 1);
});
const sample = {
  version: 1,
  league: "a",
  active: null,
  character: "",
  contact: "",
  strategies: [],
  sessions: [],
  drafts: {},
  goal: { name: "g", current: 0, target: 1 },
  manual: {},
  market: {},
};
test("backup rejeita estruturas, referências e valores inconsistentes", () => {
  assert.ok(D.validate(sample));
  for (const part of [
    { market: { a: { Currency: { at: 1, items: [{}] } } } },
    { manual: { a: { x: { name: "x", price: -1 } } } },
    { active: "missing" },
    { drafts: { missing: {} } },
    { goal: { target: 0 } },
    { leagues: [{}] },
    { contact: "a\nb" },
    { strategies: [{ id: '"' }] },
  ])
    assert.equal(D.validate({ ...sample, ...part }), false);
});
test("histórico e CSV usam data do mapa, personagem e liga, com escape de planilha", () => {
  const s = {
    league: "a",
    character: "Abc",
    name: '=teste;"abc"',
    created: "2026-01-01",
    maps: ["2026-02-01", "2026-02-02"].map((date) => ({
      date,
      time: 60,
      entries: [],
    })),
  };
  const xs = [s, { ...s, league: "b", character: "Outro" }];
  const filtered = D.filtered(xs, "a", "02/02/2026");
  assert.equal(filtered[0].maps[0].index, 2);
  assert.equal(D.filtered(xs, "a", "abc")[0].maps.length, 2);
  assert.deepEqual(D.filtered(xs, "a", "2026-01-01"), []);
  const csv = D.csv(filtered);
  assert.equal(csv.split("\r\n").length, 2);
  assert.match(csv, /'=teste;""abc""/);
  assert.doesNotMatch(csv, /Outro|2026-02-01/);
});
