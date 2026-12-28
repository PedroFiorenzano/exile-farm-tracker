(function (root) {
  const obj = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
  const str = (x) => typeof x === "string";
  const name = (x) =>
    str(x) &&
    !!x.trim() &&
    !(x in Object.prototype) &&
    !/[\u0000-\u001f]/.test(x);
  const id = (x) => name(x) && /^[\w-]+$/.test(x);
  const number = (x) => Number.isFinite(x) && x >= 0;
  const count = (x) => number(x) && Number.isInteger(x);
  const target = (x) => count(x) && x >= 1 && x <= 100;
  const date = (x) => str(x) && Number.isFinite(Date.parse(x));
  const list = (xs, test) => Array.isArray(xs) && xs.every(test);
  const dict = (x, test) =>
    obj(x) && Object.entries(x).every(([k, v]) => name(k) && test(v, k));
  const unique = (xs, test) =>
    list(xs, (x) => obj(x) && id(x.id) && test(x)) &&
    new Set(xs.map((x) => x.id)).size === xs.length;
  function validEntries(xs) {
    return list(
      xs,
      (x) =>
        obj(x) &&
        ["loot", "cost"].includes(x.kind) &&
        str(x.name) &&
        !!x.name.trim() &&
        number(x.qty) &&
        x.qty > 0 &&
        number(x.price) &&
        (x.priceOrigin === undefined ||
          ["manual", "automatic", "reference", "preset", "edited"].includes(
            x.priceOrigin,
          )) &&
        (x.quotedAt == null || number(x.quotedAt)) &&
        Number.isFinite(x.qty * x.price) &&
        ["uses", "originalQty"].every(
          (k) => x[k] === undefined || (number(x[k]) && x[k] > 0),
        ),
    );
  }
  function strategy(x) {
    return (
      obj(x) &&
      str(x.name) &&
      !!x.name.trim() &&
      list(x.mechanics, str) &&
      x.mechanics.length > 0 &&
      target(x.target) &&
      count(x.tier) &&
      x.tier >= 1 &&
      x.tier <= 20 &&
      str(x.notes) &&
      validEntries(x.preset)
    );
  }
  function leagues(xs) {
    return (
      list(
        xs,
        (x) =>
          obj(x) &&
          name(x.id) &&
          x.id === x.id.trim() &&
          (x.name === undefined || (str(x.name) && !!x.name.trim())),
      ) &&
      xs.length > 0 &&
      new Set(xs.map((x) => x.id)).size === xs.length
    );
  }
  const price = (x) =>
    obj(x) && str(x.name) && !!x.name.trim() && number(x.price);
  const details = (x) =>
    validEntries(x.entries) && number(x.deaths) && str(x.notes);
  function validMarket(market) {
    return dict(market, (m) =>
      dict(
        m,
        (c) =>
          obj(c) &&
          number(c.at) &&
          (c.quotedAt === undefined || number(c.quotedAt)) &&
          (c.etag === undefined || (str(c.etag) && !/[\r\n]/.test(c.etag))) &&
          (c.until === undefined || number(c.until)) &&
          list(c.items, (i) => price(i) && str(i.id)),
      ),
    );
  }
  function validate(x) {
    if (
      !obj(x) ||
      x.version !== 1 ||
      (x.shortcuts !== undefined && !FarmTools.validSettings(x.shortcuts)) ||
      (x.confirmReset !== undefined && typeof x.confirmReset !== "boolean") ||
      !(x.league === "" || name(x.league)) ||
      !str(x.contact) ||
      /[\r\n]/.test(x.contact) ||
      !str(x.character) ||
      !unique(x.strategies, strategy)
    )
      return false;
    const ids = new Set(x.strategies.map((s) => s.id));
    if (
      !unique(
        x.sessions,
        (s) =>
          ids.has(s.strategyId) &&
          str(s.name) &&
          name(s.league) &&
          str(s.character) &&
          date(s.created) &&
          target(s.target) &&
          validEntries(s.preset) &&
          unique(
            s.maps,
            (m) =>
              details(m) &&
              (m.timeMs === undefined || count(m.timeMs)) &&
              date(m.date) &&
              number(m.time) &&
              m.time > 0,
          ) &&
          s.maps.length <= s.target,
      )
    )
      return false;
    const sessions = new Map(x.sessions.map((s) => [s.id, s]));
    return (
      (x.active === null || sessions.get(x.active)?.league === x.league) &&
      dict(
        x.drafts,
        (d, k) =>
          sessions.has(k) &&
          obj(d) &&
          details(d) &&
          number(d.elapsed) &&
          (d.elapsedMs === undefined || count(d.elapsedMs)) &&
          (d.start === null || (number(d.start) && k === x.active)),
      ) &&
      obj(x.goal) &&
      str(x.goal.name) &&
      number(x.goal.target) &&
      number(x.goal.current) &&
      validMarket(x.market) &&
      dict(x.manual, (m) =>
        dict(
          m,
          (v, k) =>
            price(v) &&
            (v.quotedAt === undefined || number(v.quotedAt)) &&
            v.name === k,
        ),
      ) &&
      (x.leagues === undefined || leagues(x.leagues)) &&
      (x.leaguesAt === undefined || number(x.leaguesAt))
    );
  }
  function filtered(sessions, league, filter) {
    const term = filter.toLowerCase().trim();
    return sessions
      .filter((s) => s.league === league)
      .map((s) => ({
        ...s,
        maps: s.maps
          .map((m, i) => ({ ...m, index: i + 1 }))
          .filter((m) =>
            [
              s.name,
              s.character,
              m.date,
              m.date.slice(0, 10).split("-").reverse().join("/"),
            ].some((v) => v.toLowerCase().includes(term)),
          ),
      }))
      .filter((s) => s.maps.length);
  }
  function csv(xs) {
    function quote(v) {
      let t = String(v);
      if (str(v) && /^[\s\u0000-\u001f]*[=+@-]/.test(t)) t = "'" + t;
      return '"' + t.replaceAll('"', '""') + '"';
    }
    return (
      "\ufeff" +
      [
        "Liga;Estratégia;Personagem;Data;Segundos;Custo Divine;Loot Divine;Lucro Divine",
        ...xs.flatMap((s) =>
          s.maps.map((m) => {
            const r = root.EFT.stats([m]);
            return [
              s.league,
              s.name,
              s.character,
              m.date,
              m.time,
              r.cost,
              r.loot,
              r.net,
            ]
              .map(quote)
              .join(";");
          }),
        ),
      ].join("\r\n")
    );
  }
  const api = {
    validMarket,
    validEntries,
    strategy,
    leagues,
    validate,
    filtered,
    csv,
  };
  if (typeof module !== "undefined") module.exports = api;
  else root.DataEFT = api;
})(globalThis);
