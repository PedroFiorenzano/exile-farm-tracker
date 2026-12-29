// Node 22+. Live deployment requires the approved main workflow.
const fs = require("node:fs");
const path = require("node:path");
const { parseMarket } = require("../ui/core.js");
const { categories, selectable } = require("../ui/pricing.js");
const { icon } = require("../ui/farm.js");
const { version } = require("../package.json");
const { setTimeout: pause } = require("node:timers/promises");
const HOUR = 3600000,
  BASE = "https://poe.ninja/poe2/api/economy/";
const MAX = 1024 * 1024;
const validName = (x) =>
  typeof x === "string" &&
  x.trim() === x &&
  x.length > 0 &&
  x.length <= 160 &&
  !/[\x00-\x1f<>]/.test(x) &&
  !(x in Object.prototype);
function check(ok) {
  if (!ok) throw Error("Invalid economy snapshot");
}
function parseLeagues(data) {
  check(
    Array.isArray(data) &&
      data.length <= 100 &&
      data.every((x) => validName(x?.id)),
  );
  const leagues = selectable(data).map(({ id }) => ({ id }));
  check(
    leagues.length > 0 &&
      leagues.length <= 2 &&
      new Set(leagues.map((x) => x.id)).size === leagues.length,
  );
  return leagues;
}
function validateRows(rows) {
  check(Array.isArray(rows) && rows.length > 0 && rows.length <= 2000);
  const ids = new Set();
  for (const row of rows) {
    check(
      Array.isArray(row) &&
        (row.length === 3 ||
          (row.length === 4 &&
            row[3] &&
            icon(row[3]) === row[3] &&
            row[3].length <= 512)),
    );
    const [id, name, price] = row;
    check(
      validName(id) &&
        validName(name) &&
        !ids.has(id) &&
        Number.isFinite(price) &&
        price > 0 &&
        price <= 1e12,
    );
    ids.add(id);
  }
  check(rows.some(([id, name]) => id !== "divine" && name !== "Divine Orb"));
  return rows;
}
function prices(data) {
  return validateRows(
    parseMarket(data).map(({ id, name, price, image }) => {
      const url = icon(image);
      return url && url.length <= 512
        ? [id, name, price, url]
        : [id, name, price];
    }),
  );
}
async function json(res) {
  check(/application\/json\b/i.test(res.headers.get("content-type") || ""));
  const chunks = [];
  let size = 0;
  for await (const part of res.body) {
    size += part.length;
    check(size <= MAX * 5);
    chunks.push(part);
  }
  return JSON.parse(
    new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)),
  );
}
function retryAt(value, now) {
  const t = /^\d+$/.test(value)
    ? now + Number(value) * 1000
    : Date.parse(value);
  return Math.max(now + 600000, Number.isSafeInteger(t) ? t : 0);
}
function ttl(headers, policy) {
  const duration =
    policy.match(/(?:^|,)\s*s-maxage\s*=\s*"?(\d+)/i) ??
    policy.match(/(?:^|,)\s*max-age\s*=\s*"?(\d+)/i);
  const date = Date.parse(headers.get("date"));
  const expires = Date.parse(headers.get("expires"));
  const seconds = duration ? Number(duration[1]) : (expires - date) / 1000 || 0;
  const age = Math.max(Number(headers.get("age")) || 0, 0);
  return Math.max(0, seconds - age) * 1000;
}
async function collect({
  state,
  request,
  now = Date.now,
  wait = () => pause(1100),
  contact,
}) {
  check(
    typeof contact === "string" &&
      /^[^\s()@]+@[^\s()@]+\.[^\s()@]+$/.test(contact),
  );
  const agent =
    "ExileFarmTracker/" + version + " (Windows; PoE2; " + contact + ")";
  const records = (state.records ??= {});
  let calls = 0,
    successes = 0,
    failures = 0;
  const validated = new Set();
  async function read(route, parse) {
    const id = route.toString(),
      old = records[id];
    if (state.blocked > now() || old?.next > now()) return old;
    if (state.retry?.[id]?.until > now()) return old;
    if (calls++) await wait();
    try {
      const headers = { "User-Agent": agent, Accept: "application/json" };
      if (old?.etag) headers["If-None-Match"] = old.etag;
      const res = await request(new URL(route, BASE), {
        headers,
        redirect: "error",
        signal: AbortSignal.timeout(15000),
      });
      const at = now(),
        retry = res.headers.get("retry-after");
      if (retry || [429, 401, 403, 503].includes(res.status))
        state.blocked = retryAt(retry, at);
      const same = res.status === 304;
      check(res.status === 200 || (same && old?.etag));
      const policy =
        res.headers.get("cache-control") ?? (same ? old.policy : "");
      if (/\b(no-store|private)\b/i.test(policy)) {
        delete records[id];
        throw Error("no-store");
      }
      let items,
        empty = false;
      if (same) {
        items = old.items;
        empty = !!old.empty;
      } else {
        const body = await json(res);
        if (
          parse === prices &&
          Array.isArray(body?.lines) &&
          !body.lines.length &&
          body.core?.primary
        ) {
          // Zero linhas é uma resposta válida, mas não renova a data de um preço antigo.
          items = old?.items ?? null;
          empty = true;
        } else items = parse(body);
      }
      const etag = res.headers.get("etag") ?? (same ? old.etag : "");
      const freshFor = ttl(res.headers, policy);
      const revalidate = /\bno-cache\b/i.test(policy);
      const next = at + (revalidate ? 0 : freshFor);
      check(Number.isSafeInteger(next));
      records[id] = {
        items,
        at,
        ...(empty
          ? { empty: true, priceAt: old?.priceAt ?? old?.at ?? 0 }
          : {}),
        quotedAt: same || empty ? (old?.quotedAt ?? 0) : at,
        etag,
        policy,
        next,
      };
      if (state.retry) delete state.retry[id];
      validated.add(records[id]);
      successes++;
      return records[id];
    } catch (error) {
      if (error.code !== "EMPTY") {
        failures++;
        const retry = (state.retry ??= {});
        const count = Math.min((retry[id]?.count || 0) + 1, 5);
        retry[id] = {
          count,
          until: now() + Math.min(6 * HOUR, 600000 * 2 ** (count - 1)),
        };
      }
      return records[id];
    }
  }
  const index = await read("leagues", parseLeagues);
  const result = { files: null };
  if (index) {
    check(Number.isSafeInteger(index.at) && index.at > 0 && index.at <= now());
    const files = {},
      keep = new Set(["leagues"]);
    const leagues = parseLeagues(index.items);
    const usable = (r) =>
      r &&
      (!/\b(no-cache|must-revalidate|proxy-revalidate|s-maxage)\b/i.test(
        r.policy,
      ) ||
        r.next > now() ||
        validated.has(r));
    if (!usable(index) || index.at < now() - 6 * HOUR)
      return { ...result, calls, successes, failures };
    let ready = true;
    for (const { id } of leagues) {
      const groups = {},
        noPrices = [];
      for (const type of categories) {
        const route =
          "exchange/current/overview?" +
          new URLSearchParams({ league: id, type });
        keep.add(route);
        const entry = await read(route, prices);
        if (!usable(entry) || entry.at < now() - 6 * HOUR) continue;
        if (entry.empty) noPrices.push(type);
        const { quotedAt, items } = entry;
        const at = entry.empty ? entry.priceAt : entry.at;
        if (entry.empty && (!items || at < now() - 6 * HOUR)) continue;
        check(
          Number.isSafeInteger(quotedAt) &&
            quotedAt > 0 &&
            quotedAt <= at &&
            at <= now(),
        );
        groups[type] = { at, quotedAt, rows: validateRows(items) };
      }
      check(
        Object.values(groups).reduce((total, c) => total + c.rows.length, 0) <=
          5000,
      );
      if (
        !groups.Currency ||
        !Object.values(groups).some((c) => c.at >= now() - 6 * HOUR)
      )
        ready = false;
      const file = id === "Standard" ? "standard" : "season";
      files[file] = {
        league: id,
        categories: groups,
        ...(noPrices.length ? { noPrices } : {}),
      };
    }
    if (validated.has(index)) {
      for (const source of [records, state.retry || {}])
        for (const k of Object.keys(source)) if (!keep.has(k)) delete source[k];
    }
    if (ready && successes && index.at >= now() - 6 * HOUR) {
      files.leagues = { at: index.at, items: leagues };
      result.files = files;
    }
  }
  if (successes) state.lastSuccess = now();
  return { ...result, calls, successes, failures };
}
function simulated(url, { headers }) {
  const league = url.searchParams.get("league"),
    type = url.searchParams.get("type");
  const tag = '"demo-v1"';
  const init = {
    headers: { etag: tag, "cache-control": "public, max-age=300" },
  };
  if (headers["If-None-Match"] === tag)
    return new Response(null, { ...init, status: 304 });
  if (!type)
    return Response.json(
      [
        { id: "EFT Simulation" },
        { id: "HC EFT Simulation" },
        { id: "Standard" },
      ],
      init,
    );
  const n = type === "Currency" ? 54 : 46;
  const items = Array.from({ length: n }, (_, i) => ({
    id: type + "-" + i,
    name: "Example " + type + " material " + i,
  }));
  if (type === "Currency")
    items.splice(
      0,
      2,
      { id: "chaos", name: "Chaos Orb" },
      { id: "exalted", name: "Exalted Orb" },
    );
  return Response.json(
    {
      core: { primary: "divine" },
      items,
      lines: items.map(({ id }, i) => ({
        id,
        primaryValue: (i + 1) / (league === "Standard" ? 1357 : 3467),
      })),
    },
    init,
  );
}
function encode(files, mode) {
  const output = {};
  for (const [key, value] of Object.entries(files)) {
    check(["season", "standard", "leagues"].includes(key));
    const text = JSON.stringify({ version: 1, mode, ...value });
    check(Buffer.byteLength(text) <= (key === "leagues" ? 4096 : MAX));
    output[key + ".json"] = text;
  }
  return output;
}
// Variável reservada para depois da aprovação expressa do titular dos dados.
function allowed(mode, env) {
  return (
    mode === "simulation" ||
    (mode === "live" &&
      env.GITHUB_ACTIONS === "true" &&
      env.GITHUB_REPOSITORY === "PedroFiorenzano/exile-farm-tracker" &&
      env.GITHUB_REF === "refs/heads/main" &&
      env.EFT_REDISTRIBUTION_APPROVED === "poe-ninja-approved-v1")
  );
}
function complete(files) {
  return Object.values(files).every(
    (f) =>
      !f.categories ||
      (f.categories.Currency &&
        categories.every((k) => f.categories[k] || f.noPrices?.includes(k))),
  );
}
async function run() {
  const mode = process.env.EFT_MODE || "simulation";
  check(allowed(mode, process.env));
  const cache = ".eft-collection",
    site = "eft-pages";
  const statePath = path.join(cache, mode + ".json");
  const state = fs.existsSync(statePath)
    ? JSON.parse(fs.readFileSync(statePath, "utf8"))
    : {};
  const contact = fs
    .readFileSync(".cargo/config.toml", "utf8")
    .match(/EFT_PUBLIC_CONTACT\s*=\s*\{\s*value\s*=\s*"([^"]+)"/)?.[1];
  let result;
  try {
    result = await collect({
      state,
      contact,
      request: mode === "simulation" ? simulated : fetch,
      wait: mode === "simulation" ? async () => {} : undefined,
    });
  } finally {
    fs.mkdirSync(cache, { recursive: true });
    fs.writeFileSync(statePath + ".tmp", JSON.stringify(state));
    fs.renameSync(statePath + ".tmp", statePath);
  }
  const { files, ...stats } = result;
  console.log({
    ...stats,
    mode,
    lastSuccess: state.lastSuccess,
    blocked: state.blocked,
  });
  if (!files) {
    if (result.failures) throw Error("No publishable snapshot");
    return;
  }
  const output = encode(files, mode);
  if (mode === "live" && !complete(files))
    throw Error("Incomplete recovery; keep previous site");
  // GitHub's Pages action uploads the entire directory. Never include unrelated files.
  if (process.env.GITHUB_ACTIONS && fs.existsSync(site))
    throw Error("Output directory must be new");
  const dest = path.join(site, mode, "v1");
  fs.mkdirSync(dest, { recursive: true });
  for (const [name, text] of Object.entries(output))
    fs.writeFileSync(path.join(dest, name), text);
  fs.writeFileSync(
    path.join(site, "index.html"),
    '<!doctype html><meta charset="utf-8"><title>EFT</title><h1>Exile Farm Tracker</h1><p>' +
      (mode === "simulation"
        ? "Simulação. Dados fictícios, sem valor de mercado."
        : "Cotações do EFT. Fonte: poe.ninja") +
      '</p><a href="https://github.com/PedroFiorenzano/exile-farm-tracker">Projeto</a>',
  );
  if (process.env.GITHUB_OUTPUT)
    fs.appendFileSync(process.env.GITHUB_OUTPUT, "publish=true\n");
}
if (require.main === module)
  run().catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
module.exports = {
  allowed,
  complete,
  run,
  collect,
  encode,
  simulated,
  validateRows,
};
