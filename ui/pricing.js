const Pricing = (() => {
  const hour = 3600000;
  const categories = [
    "Currency",
    "Fragments",
    "Abyss",
    "Essences",
    "SoulCores",
    "Idols",
    "Runes",
    "Ritual",
    "Expedition",
    "Delirium",
    "Breach",
    "Verisium",
    "Forgemarks",
    "UncutGems",
    "LineageSupportGems",
  ];
  function selectable(items) {
    return items.filter(
      ({ id }, i) =>
        id === "Standard" ||
        (i === 0 && !/^(HC\b|Hardcore\b|Early Access\b|SSF\b)/i.test(id)),
    );
  }
  function usable(c) {
    return (
      Array.isArray(c?.items) &&
      c.items.some((x) => x?.id !== "divine" && x?.name !== "Divine Orb") &&
      c.items.every(
        (x) =>
          typeof x?.id === "string" &&
          x.id.trim() &&
          typeof x.name === "string" &&
          x.name.trim() &&
          Number.isFinite(x.price) &&
          x.price > 0,
      )
    );
  }
  function fresh(c, now = Date.now()) {
    return (
      usable(c) &&
      !c.revalidate &&
      Number.isFinite(c.at) &&
      c.at > 0 &&
      c.at <= now &&
      (c.until === undefined || Number.isFinite(c.until)) &&
      now < Math.max(c.at + hour, c.until || 0)
    );
  }
  function decode(res, old, parse) {
    if (res.noStore) throw Error("A API não permite armazenar esta resposta");
    const valid304 = res.status === 304 && usable(old) && old.etag;
    if (!valid304 && res.status !== 200)
      throw Error(
        "HTTP " +
          res.status +
          (res.status === 304 ? " sem referência local válida" : ""),
      );
    const at = Date.now();
    const next = {
      at,
      quotedAt: valid304 ? old.quotedAt || old.at : at,
      revalidate: !!res.noCache,
      until: at + Math.max(hour, (res.maxAge || 0) * 1000),
      etag: res.etag || (valid304 ? old.etag : ""),
      items: valid304 ? old.items : parse(res.items),
    };
    if (!usable(next)) throw Error("Preços inválidos");
    return next;
  }
  function service({
    state,
    invoke,
    notify,
    commit,
    storage,
    wait = () => new Promise((resolve) => setTimeout(resolve, 850)),
  }) {
    let current = "",
      activeJob = null,
      networkDown = false,
      running = false,
      queued = null;
    const failures = new Map();
    const issues = new Map(),
      info = new Map();
    const code = (l, c) => JSON.stringify([l, c]);
    const delayKey = "eft-market-delay";
    let until = 0;
    try {
      until = Number(storage.getItem(delayKey)) || 0;
    } catch {}
    function cooldown(value) {
      const at = Number.isFinite(Number(value))
        ? Date.now() + Number(value) * 1000
        : Date.parse(value) || 0;
      until = Math.max(Date.now() + 600000, at);
      try {
        storage.setItem(delayKey, String(until));
      } catch {}
    }
    // Empty responses delay retries but never validate a price cache.
    const empty = new Map();
    function noQuotes(key) {
      if (!empty.has(key)) {
        try {
          empty.set(key, Number(storage.getItem("eft-no-quotes-" + key)) || 0);
        } catch {}
      }
      return empty.get(key) > Date.now();
    }
    async function load(only = null) {
      if (only && !categories.includes(only)) return;
      const db = state(),
        league = db.league;
      if (!league) return;
      if (
        running &&
        activeJob?.db === db &&
        activeJob.league === league &&
        (!activeJob.only || activeJob.only === only)
      ) {
        queued = null;
        return;
      }
      queued = { db, league, only };
      if (running) return;
      running = true;
      try {
        while (queued) {
          const job = queued;
          activeJob = job;
          queued = null;
          const { db, league, only } = job;
          const active = () => db === state() && state().league === league;
          for (const category of only ? [only] : categories) {
            if (!active() || queued || until > Date.now()) break;
            const old = db.market[league]?.[category],
              key = code(league, category);
            if (fresh(old)) {
              issues.delete(key);
              continue;
            }
            if (noQuotes(key) || (old?.revalidate && old.until > Date.now()))
              continue;
            if (!failures.has(key)) {
              try {
                failures.set(
                  key,
                  Number(storage.getItem("eft-failed-" + key)) || 0,
                );
              } catch {}
            }
            if (failures.get(key) > Date.now()) continue;
            current = category;
            notify();
            let res;
            try {
              res = await invoke({
                league,
                category,
                etag: (usable(old) && old.etag) || null,
              });
              networkDown = false;
              if (
                res.status === 429 ||
                res.retry ||
                [401, 403, 503].includes(res.status)
              )
                cooldown(res.retry);
              if (!active()) break;
              const next = decode(res, old, EFT.parseMarket);
              (db.market[league] ??= {})[category] = next;
              if (!commit()) {
                issues.set(key, "Gravação local recusada");
                break;
              }
              issues.delete(key);
              info.set(key, "HTTP " + res.status);
            } catch (e) {
              if (res?.status === 200 && e.code === "EMPTY") {
                const next =
                  Date.now() + Math.max(600000, (res.maxAge || 0) * 1000);
                empty.set(key, next);
                try {
                  storage.setItem("eft-no-quotes-" + key, String(next));
                } catch {}
                issues.delete(key);
                info.set(key, "HTTP 200");
              } else {
                issues.set(key, String(e));
                if (res) {
                  const delay =
                    Date.now() + Math.max(600000, (res.maxAge || 0) * 1000);
                  failures.set(key, delay);
                  try {
                    storage.setItem("eft-failed-" + key, String(delay));
                  } catch {}
                }
              }
              if (!res) {
                networkDown = true;
                if (globalThis.navigator?.onLine !== false) cooldown(0);
                break;
              }
            }
            notify();
            if (until <= Date.now()) await wait();
          }
        }
      } finally {
        running = false;
        activeJob = null;
        current = "";
        notify();
      }
    }
    function report() {
      const { league, market } = state();
      const rows = categories.map((c) => {
        const rec = market[league]?.[c],
          key = code(league, c);
        return {
          category: c,
          count: usable(rec) ? rec.items.length : 0,
          fresh: fresh(rec),
          at: rec?.at,
          empty: !fresh(rec) && noQuotes(key),
          retryAt: empty.get(key),
          error: issues.get(key),
          response: info.get(key),
        };
      });
      const valid = rows.filter((x) => x.fresh).length;
      const pending = until > Date.now() && valid < categories.length;
      const latest = Math.max(
        0,
        ...rows.filter((x) => x.count && x.at <= Date.now()).map((x) => x.at),
      );
      const offline = globalThis.navigator?.onLine === false || networkDown;
      const status = !league
        ? "Sem liga"
        : offline
          ? "Offline"
          : running
            ? "Carregando"
            : valid === categories.length
              ? "Atualizado"
              : valid
                ? "Parcialmente disponível"
                : latest
                  ? "Desatualizado"
                  : "Indisponível";
      const summary = !league
        ? "Selecione uma liga"
        : status +
          (running ? " " + current : "") +
          " · " +
          (valid
            ? valid + "/" + categories.length + " categorias atualizadas"
            : rows.some((x) => x.count)
              ? "Cotações anteriores"
              : "Sem cotações válidas") +
          (rows.some((x) => x.error) || pending
            ? " · Falha no mercado"
            : rows.some((x) => x.empty)
              ? " · Categorias sem preço"
              : "");
      return {
        rows,
        status,
        latest,
        summary,
        running,
        retry: pending ? new Date(until).toLocaleTimeString("pt-BR") : "",
      };
    }
    function due() {
      if (
        running ||
        until > Date.now() ||
        globalThis.navigator?.onLine === false
      )
        return false;
      const { league, market } = state();
      return categories.some(
        (c) =>
          !(
            market[league]?.[c]?.revalidate &&
            market[league][c].until > Date.now()
          ) &&
          !fresh(market[league]?.[c]) &&
          !noQuotes(code(league, c)) &&
          !(failures.get(code(league, c)) > Date.now()),
      );
    }
    return { load, report, due };
  }
  return { categories, selectable, usable, fresh, decode, service };
})();
if (typeof module !== "undefined") module.exports = Pricing;
