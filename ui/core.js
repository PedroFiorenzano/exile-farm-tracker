(function (root) {
  const sum = (a, k) =>
    a.filter((x) => x.kind === k).reduce((s, x) => s + x.qty * x.price, 0);
  function stats(rows) {
    let time = 0,
      cost = 0,
      loot = 0,
      max = 0,
      deaths = 0;
    for (const r of rows) {
      time += r.time;
      cost += sum(r.entries, "cost");
      loot += sum(r.entries, "loot");
      deaths += r.deaths || 0;
      for (const e of r.entries)
        if (e.kind === "loot") max = Math.max(max, e.price);
    }
    const net = loot - cost,
      n = rows.length;
    return {
      n,
      time,
      cost,
      loot,
      net,
      deaths,
      h: time ? (net * 3600) / time : 0,
      conservative: time ? ((net - max) * 3600) / time : 0,
      avgTime: n ? time / n : 0,
      avgCost: n ? cost / n : 0,
      avgLoot: n ? loot / n : 0,
      avgNet: n ? net / n : 0,
      roi: cost ? (net / cost) * 100 : null,
    };
  }
  function parseMarket(data) {
    if (!Array.isArray(data?.lines) || !data.core?.primary)
      throw Error("Resposta econômica sem referência ou lista de preços");
    const noPrices = () =>
      Object.assign(Error("Sem cotações utilizáveis nesta categoria"), {
        code: "EMPTY",
      });
    if (!data.lines.length) throw noPrices();
    const names = new Map(),
      images = new Map();
    for (const entries of [data.core.items, data.items])
      if (Array.isArray(entries))
        for (const i of entries)
          if (typeof i?.name === "string" && i.name.trim()) {
            names.set(i.id, i.name.trim());
            if (i.image) images.set(i.id, i.image);
          }
    const divine = data.lines.find(
      (x) => x?.id === "divine" || names.get(x?.id) === "Divine Orb",
    );
    const rate = data.core.rates?.divine;
    const base =
      data.core.primary === "divine"
        ? 1
        : (divine?.primaryValue ??
          (Number.isFinite(rate) && rate > 0 ? 1 / rate : null));
    if (!Number.isFinite(base) || base <= 0)
      throw Error("Referência Divine indisponível");
    const items = data.lines
      .filter(
        (x) =>
          typeof x?.id === "string" &&
          x.id.trim() &&
          Number.isFinite(x.primaryValue) &&
          x.primaryValue > 0,
      )
      .map((x) => ({
        id: x.id,
        name: names.get(x.id) || x.id,
        ...(images.has(x.id) ? { image: images.get(x.id) } : {}),
        price: x.primaryValue / base,
      }));
    if (
      !items.some((x) => x.id !== "divine" && x.name !== "Divine Orb") ||
      items.some((x) => !Number.isFinite(x.price) || x.price <= 0)
    )
      throw noPrices();
    return items;
  }
  const api = { sum, stats, parseMarket };
  if (typeof module !== "undefined") module.exports = api;
  else root.EFT = api;
})(globalThis);
