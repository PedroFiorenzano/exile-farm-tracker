const test = require("node:test"),
  assert = require("node:assert/strict");
const {
  collect,
  encode,
  simulated,
  validateRows,
} = require("../scripts/economy.cjs");
const P = require("../ui/pricing.js");
const hour = 3600000;
function rig() {
  let at = Date.now() - 2 * hour,
    state = {},
    calls = [];
  const run = (get = simulated) =>
    collect({
      state,
      now: () => at,
      contact: "exilefarmtracker@proton.me",
      wait: async () => {},
      request: (url, o) => {
        assert.equal(url.origin, "https://poe.ninja");
        assert.equal(o.redirect, "error");
        assert.match(
          o.headers["User-Agent"],
          /ExileFarmTracker\/1\.2\.5 .*exilefarmtracker@proton.me/,
        );
        calls.push(url);
        return get(url, o);
      },
    });
  return { state, calls, run, tick: (ms = hour) => (at += ms) };
}
test("31 requisições simuladas, isolamento, compactação e revalidação 304", async () => {
  const x = rig(),
    first = await x.run();
  assert.equal(first.calls, 31);
  assert.equal(first.successes, 31);
  const { season, standard, leagues } = first.files;
  assert.deepEqual(Object.keys(season.categories), P.categories);
  assert.deepEqual(leagues.items, [
    { id: "EFT Simulation" },
    { id: "Standard" },
  ]);
  assert.notEqual(
    season.categories.Currency.rows[0][2],
    standard.categories.Currency.rows[0][2],
  );
  const json = encode(first.files, "simulation");
  assert.doesNotMatch(
    JSON.stringify(json),
    /etag|headers|contact|proton|https:|credentials/i,
  );
  assert.equal(JSON.parse(json["season.json"]).mode, "simulation");
  assert.equal((await x.run()).calls, 0);
  x.tick();
  const second = await x.run((url, o) => {
    assert.equal(o.headers["If-None-Match"], '"demo-v1"');
    return simulated(url, o);
  });
  const c = second.files.season.categories.Currency;
  assert.equal(c.quotedAt, season.categories.Currency.at);
  assert.equal(c.at, c.quotedAt + hour);
  assert.equal(second.successes, 31);
});
test("falha parcial, categoria vazia, queda total e preservação do último preço", async () => {
  const x = rig(),
    before = (await x.run()).files.season.categories;
  x.tick();
  const after = await x.run((url, o) => {
    const kind = url.searchParams.get("type");
    if (kind === "Currency") throw Error("offline");
    if (kind === "Ritual")
      return Response.json({ core: { primary: "divine" }, lines: [] });
    if (kind === "Abyss") return Response.json({ broken: true });
    return simulated(url, o);
  });
  for (const k of ["Currency", "Ritual", "Abyss"])
    assert.deepEqual(after.files.season.categories[k], before[k]);
  assert.equal(
    after.files.season.categories.Fragments.at,
    before.Fragments.at + hour,
  );
  x.tick();
  const last = x.state.lastSuccess;
  assert.equal(
    (
      await x.run(() => {
        throw Error("offline");
      })
    ).files,
    null,
  );
  assert.equal(x.state.lastSuccess, last);
});
test("429 em qualquer categoria bloqueia a origem inteira e persiste Retry-After", async () => {
  for (const retry of ["7200", new Date(Date.now() + hour).toUTCString()]) {
    const x = rig();
    const result = await x.run((url, o) =>
      url.search
        ? new Response(null, { status: 429, headers: { "retry-after": retry } })
        : simulated(url, o),
    );
    assert.equal(result.calls, 2);
    assert.equal(result.files, null);
    x.tick();
    assert.equal((await x.run()).calls, 0);
    assert.ok(JSON.parse(JSON.stringify(x.state)).blocked);
  }
});
test("Age reduz max-age, no-store impede salvar e um 304 sem base é recusado", async () => {
  const x = rig();
  await x.run((url, o) => {
    const r = simulated(url, o);
    r.headers.set("age", "240");
    return r;
  });
  x.tick(59000);
  assert.equal((await x.run()).calls, 0);
  x.tick(1001);
  assert.equal((await x.run()).calls, 31);
  x.tick();
  assert.equal(
    (
      await x.run(
        () =>
          new Response(null, {
            status: 304,
            headers: { "cache-control": "no-store" },
          }),
      )
    ).files,
    null,
  );
  assert.equal(x.state.records.leagues, undefined);
  assert.equal(
    (await rig().run(() => new Response(null, { status: 304 }))).files,
    null,
  );
});
test("temporada muda, remove cache da anterior e recusa dados corrompidos", async () => {
  const x = rig();
  await x.run();
  x.tick();
  const result = await x.run((url, o) =>
    !url.search
      ? Response.json([{ id: "Next" }, { id: "HC Next" }, { id: "Standard" }])
      : simulated(url, o),
  );
  assert.equal(result.files.season.league, "Next");
  assert.ok(
    !Object.keys(x.state.records).some((s) => s.includes("Simulation")),
  );
  for (const rows of [
    [],
    [["x", "bad", -1]],
    [["x", "bad", Infinity]],
    [
      ["x", "x", 1],
      ["x", "x", 1],
    ],
    [["divine", "Divine Orb", 1]],
  ])
    assert.throws(() => validateRows(rows));
  assert.throws(() =>
    encode({ season: { x: "a".repeat(1024 * 1024) } }, "simulation"),
  );
});
test("carga local de 10 mil consumidores simulados sem rede externa", async () => {
  const x = rig(),
    output = encode((await x.run()).files, "simulation");
  const { gzipSync } = require("node:zlib");
  const pair = [output["leagues.json"], output["season.json"]];
  const size = pair.reduce((s, t) => s + Buffer.byteLength(t), 0),
    compressed = pair.reduce((s, t) => s + gzipSync(t).length, 0);
  for (let i = 0; i < 10000; i++) {
    const list = JSON.parse(pair[0]),
      catalog = JSON.parse(pair[1]);
    assert.equal(catalog.league, list.items[0].id);
    assert.equal(Object.keys(catalog.categories).length, 15);
  }
  assert.equal(x.calls.length, 31);
  console.log({ size, compressed, clients: 10000, origin: x.calls.length });
});

test("produção permanece bloqueada inclusive com variável explícita", () => {
  const { spawnSync } = require("node:child_process");
  const result = spawnSync(
    process.execPath,
    [
      "-e",
      "global.fetch=()=>{throw Error('network disabled')};require('./scripts/economy.cjs').run()",
    ],
    {
      env: {
        ...process.env,
        EFT_REDISTRIBUTION_APPROVED: "",
        EFT_MODE: "live",
      },
      encoding: "utf8",
      timeout: 3000,
    },
  );
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Invalid economy snapshot/);
});
test("no-cache exige revalidação e private não entra no cache compartilhado", async () => {
  const x = rig();
  await x.run((url, o) => {
    const r = simulated(url, o);
    r.headers.set("cache-control", "no-cache,max-age=3600");
    return r;
  });
  x.tick(1000);
  const missing = await x.run(() => {
    throw Error("offline");
  });
  assert.equal(missing.files, null);
  assert.equal((await x.run()).calls, 0);
  x.tick(600000);
  const privateResult = await x.run((url, o) => {
    const r = simulated(url, o);
    r.headers.set("cache-control", "private");
    return r;
  });
  assert.equal(privateResult.files, null);
  assert.equal(x.state.records.leagues, undefined);
});

test("inclui apenas URL de ícone válida, sem baixar imagens", async () => {
  const x = rig(),
    image = "https://assets.poe.ninja/poe2/items/example.webp";
  const { files } = await x.run(async (url, o) => {
    const r = simulated(url, o);
    if (!url.search) return r;
    const d = await r.json();
    d.items[0].image = image;
    d.items[1].image = "https://invalid.test/x.png";
    return Response.json(d);
  });
  const rows = files.season.categories.Currency.rows;
  assert.equal(rows[0][3], image);
  assert.equal(rows[1].length, 3);
  assert.equal(x.calls.length, 31);
});

test("backoff por rota sobrevive a reinicialização e expira após sucesso", async () => {
  const x = rig();
  const error = () => new Response(null, { status: 500 });
  assert.equal((await x.run(error)).calls, 1);
  assert.equal((await x.run(error)).calls, 0);
  x.tick(600000);
  assert.equal((await x.run(error)).calls, 1);
  x.tick(600000);
  assert.equal((await x.run()).calls, 0);
  x.tick(600000);
  assert.equal((await x.run()).calls, 31);
  assert.ok(!x.state.retry.leagues);
});
test("falha com lista vencida não dispara consultas para ligas obsoletas", async () => {
  const x = rig();
  await x.run();
  x.tick(7 * hour);
  const result = await x.run(() => {
    throw Error("offline");
  });
  assert.equal(result.calls, 1);
  assert.equal(result.files, null);
});

test("deploy exige permissão explícita e categorias válidas ou comprovadamente vazias", async () => {
  const { allowed, complete } = require("../scripts/economy.cjs");
  const env = {
    GITHUB_ACTIONS: "true",
    GITHUB_REPOSITORY: "PedroFiorenzano/exile-farm-tracker",
    GITHUB_REF: "refs/heads/main",
  };
  assert.equal(allowed("live", env), false);
  env.EFT_REDISTRIBUTION_APPROVED = "poe-ninja-approved-v1";
  assert.ok(allowed("live", env));
  assert.equal(
    allowed("live", { ...env, GITHUB_REF: "refs/heads/test" }),
    false,
  );
  const x = rig();
  const run = (url, o) =>
    url.searchParams.get("type") === "Idols"
      ? o.headers["If-None-Match"]
        ? new Response(null, { status: 304 })
        : Response.json(
            { lines: [], core: { primary: "divine" } },
            { headers: { etag: '"zero"' } },
          )
      : simulated(url, o);
  const first = await x.run(run);
  assert.ok(complete(first.files));
  assert.deepEqual(first.files.standard.noPrices, ["Idols"]);
  x.tick();
  const second = await x.run(run);
  assert.equal(second.files.standard.categories.Idols, undefined);
  assert.ok(complete(second.files));
  delete second.files.standard.categories.Abyss;
  assert.ok(!complete(second.files));
});
