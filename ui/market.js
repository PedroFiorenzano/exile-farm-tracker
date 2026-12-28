const MarketView = (() => {
  const labels = {
    reference: "Referência",
    automatic: "PoE.ninja",
    manual: "Manual",
    preset: "Estratégia",
    edited: "Edição manual",
  };
  const norm = FarmTools.normalize;
  function age(ms, now = Date.now()) {
    if (!ms || ms > now) return "data indisponível";
    const minutes = Math.floor((now - ms) / 60000);
    return minutes < 1
      ? "agora"
      : minutes < 60
        ? "há " + minutes + " min"
        : "há " + Math.floor(minutes / 60) + " h " + (minutes % 60) + " min";
  }
  function stamp(ms) {
    return ms
      ? new Date(ms).toLocaleString("pt-BR") + " · " + age(ms)
      : "data indisponível";
  }
  function provenance(x) {
    if (!x.priceOrigin) return "Origem não registrada";
    return (
      (labels[x.priceOrigin] || "Origem não registrada") +
      (x.priceOrigin === "reference"
        ? ""
        : " · " +
          (x.quotedAt
            ? new Date(x.quotedAt).toLocaleString("pt-BR")
            : "data indisponível"))
    );
  }
  function list(market = {}) {
    const index = new Map();
    for (const category of Pricing.categories) {
      const rec = market[category];
      if (!Pricing.usable(rec)) continue;
      const fresh = Pricing.fresh(rec);
      for (const x of rec.items) {
        const key = norm(x.name);
        if (!index.has(key) || (index.get(key).stale && fresh))
          index.set(key, {
            ...x,
            category,
            source: fresh ? "PoE.ninja" : "PoE.ninja · anterior",
            priceOrigin: "automatic",
            quotedAt: rec.quotedAt || rec.at,
            stale: !fresh,
          });
      }
    }
    const divine = index.get("divine orb");
    index.set("divine orb", {
      id: "divine",
      image: divine?.image,
      name: "Divine Orb",
      price: 1,
      priceOrigin: "reference",
      category: "Currency",
      source: "Referência",
    });
    return [...index.values()].sort((a, b) =>
      a.name.localeCompare(b.name, "pt-BR"),
    );
  }
  function equivalents(items) {
    const rate = (id, name) =>
      items.find((x) => x.id === id || norm(x.name) === name)?.price;
    const ex = rate("exalted", "exalted orb"),
      chaos = rate("chaos", "chaos orb");
    return (price) => [
      price,
      ex > 0 ? price / ex : null,
      chaos > 0 ? price / chaos : null,
    ];
  }
  function select(items, term, filter, order) {
    const filtered = FarmTools.search(items, term).filter(
      (x) => !filter || x.category === filter,
    );
    return filtered.sort((a, b) =>
      order === "desc"
        ? b.price - a.price
        : order === "asc"
          ? a.price - b.price
          : a.name.localeCompare(b.name, "pt-BR"),
    );
  }
  const categoryNames = {
    Currency: "Currency",
    Fragments: "Fragmentos",
    Abyss: "Abismo",
    Essences: "Essências",
    SoulCores: "Núcleos de alma",
    Idols: "Ídolos",
    Runes: "Runas",
    Ritual: "Ritual",
    Expedition: "Expedição",
    Delirium: "Delírio",
    Breach: "Breach",
    Verisium: "Verisium",
    Forgemarks: "Marcas de forja",
    UncutGems: "Gemas brutas",
    LineageSupportGems: "Gemas de suporte de linhagem",
  };
  const decimals = new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  function money(n) {
    if (!Number.isFinite(n)) return "Sem cotação";
    if (n > 0 && n < 0.01) return "< 0,01";
    if (n < 0 && n > -0.01) return "> -0,01";
    return decimals.format(n === 0 ? 0 : n);
  }
  function availableCategories(items) {
    const present = new Set(
      items.filter((i) => i.priceOrigin !== "reference").map((i) => i.category),
    );
    return Pricing.categories.filter((k) => present.has(k));
  }
  return {
    age,
    stamp,
    provenance,
    list,
    equivalents,
    select,
    money,
    availableCategories,
    categoryNames,
  };
})();
if (typeof module !== "undefined") module.exports = MarketView;
function marketTools() {
  return (
    '<div class="row marketTools"><input type="search" class="grow" placeholder="Pesquisar currency ou material" aria-label="Pesquisar no mercado" id="marketSearch"><select id="marketCategory" aria-label="Filtrar categoria"><option value="">Todas as categorias</option>' +
    '</select><select id="sortMarket" aria-label="Ordenação"><option value="name">Nome A–Z</option><option value="desc">Maior valor</option><option value="asc">Menor valor</option></select></div><div id="priceList"></div>'
  );
}
let pricePage = 0;
function drawPrices(reset = false) {
  if (!$("#marketSearch")) return;
  if (reset) pricePage = 0;
  const items = catalog(),
    convert = MarketView.equivalents(items);
  const select = $("#marketCategory"),
    previous = select.value,
    keys = MarketView.availableCategories(items);
  if (select.dataset.keys !== keys.join(",")) {
    select.replaceChildren(
      new Option("Todas as categorias", ""),
      ...keys.map((k) => new Option(MarketView.categoryNames[k], k)),
    );
    select.dataset.keys = keys.join(",");
    if (keys.includes(previous)) select.value = previous;
  }
  const filtered = MarketView.select(
    items,
    $("#marketSearch").value,
    $("#marketCategory").value,
    $("#sortMarket").value,
  );
  const size = 35,
    last = Math.max(0, Math.ceil(filtered.length / size) - 1);
  pricePage = Math.max(0, Math.min(pricePage, last));
  const rows = filtered
    .slice(pricePage * size, pricePage * size + size)
    .map((x) => {
      return (
        "<tr><td>" +
        iconTag(x.image) +
        esc(x.name) +
        "<small>" +
        esc(MarketView.categoryNames[x.category]) +
        " · " +
        esc(x.source) +
        "</small><small>" +
        (x.priceOrigin === "reference" ? "" : MarketView.stamp(x.quotedAt)) +
        "</small></td>" +
        convert(x.price)
          .map(
            (v, i) =>
              "<td>" +
              (v === null ? "Sem cotação" : fmt(v) + [" D", " Ex", " C"][i]) +
              "</td>",
          )
          .join("") +
        "</tr>"
      );
    })
    .join("");
  $("#priceList").innerHTML = !filtered.length
    ? "<p>Nenhum item com cotação para este filtro.</p>"
    : '<div class="marketTable"><table><thead><tr><th>Item e origem</th><th>Divine</th><th>Exalted</th><th>Chaos</th></tr></thead><tbody>' +
      rows +
      '</tbody></table></div><div class="row"><button data-turn="-1" ' +
      (!pricePage ? "disabled" : "") +
      ">Anterior</button><small>" +
      filtered.length +
      " itens · Página " +
      (pricePage + 1) +
      " de " +
      (last + 1) +
      '</small><button data-turn="1" ' +
      (pricePage === last ? "disabled" : "") +
      ">Próxima</button></div>";
}
