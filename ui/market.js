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
  function list(market = {}, manual = {}) {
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
    for (const x of Object.values(manual)) {
      const key = norm(x.name),
        auto = index.get(key);
      index.set(key, {
        ...auto,
        name: x.name,
        manualName: x.name,
        price: x.price,
        quotedAt: x.quotedAt ?? null,
        priceOrigin: "manual",
        source: "Manual",
        category: auto?.category || "Manual",
        automatic: auto?.price,
        stale: false,
      });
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
      (x) =>
        !filter ||
        (filter === "Manual"
          ? x.priceOrigin === "manual"
          : x.category === filter),
    );
    return filtered.sort((a, b) =>
      order === "desc"
        ? b.price - a.price
        : order === "asc"
          ? a.price - b.price
          : a.name.localeCompare(b.name, "pt-BR"),
    );
  }
  return { age, stamp, provenance, list, equivalents, select };
})();
if (typeof module !== "undefined") module.exports = MarketView;
function marketTools() {
  return (
    '<div class="row marketTools"><input type="search" class="grow" placeholder="Pesquisar currency ou material" aria-label="Pesquisar no mercado" id="marketSearch"><select id="marketCategory" aria-label="Filtrar categoria"><option value="">Todas as categorias</option>' +
    [...categories, "Manual"]
      .map((c) => "<option>" + c + "</option>")
      .join("") +
    '</select><select id="sortMarket" aria-label="Ordenação"><option value="name">Nome A–Z</option><option value="desc">Maior valor</option><option value="asc">Menor valor</option></select></div><div id="priceList"></div>'
  );
}
let pricePage = 0;
function drawPrices(reset = false) {
  if (!$("#marketSearch")) return;
  if (reset) pricePage = 0;
  const items = catalog(),
    convert = MarketView.equivalents(items);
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
      const manual = x.priceOrigin === "manual";
      const edit =
        x.priceOrigin === "reference"
          ? ""
          : '<button data-setprice="' +
            esc(x.name) +
            '">' +
            (manual ? "Editar" : "Definir preço") +
            "</button>";
      const clear = manual
        ? '<button data-clearprice="' +
          esc(x.name) +
          '">' +
          (x.automatic === undefined ? "Remover" : "Restaurar automático") +
          "</button>"
        : "";
      return (
        "<tr><td>" +
        iconTag(x.image) +
        esc(x.name) +
        "<small>" +
        esc(x.category) +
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
        "<td>" +
        edit +
        clear +
        "</td></tr>"
      );
    })
    .join("");
  $("#priceList").innerHTML = !filtered.length
    ? "<p>Nenhum item com cotação para este filtro. Consulte outra categoria ou informe o preço manual.</p>"
    : '<div class="marketTable"><table><thead><tr><th>Item e origem</th><th>Divine</th><th>Exalted</th><th>Chaos</th><th>Preço manual</th></tr></thead><tbody>' +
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
function manualAction(a) {
  if (a.turn) {
    pricePage += Number(a.turn);
    drawPrices();
    return;
  }
  const item = lookup(a.setprice || a.clearprice || $("#manualName").value);
  if (a.setprice) {
    $("#manualName").value = item.name;
    $("#manualPrice").value = item.price;
    $("#manualPrice").focus();
    $("#manualPrice").select();
    return;
  }
  if (a.clearprice) {
    if (!item?.manualName) return;
    delete db.manual[db.league][item.manualName];
  } else {
    const name = item?.name || $("#manualName").value.trim(),
      raw = $("#manualPrice").value,
      price = Number(raw);
    if (
      !name ||
      name in Object.prototype ||
      raw === "" ||
      !Number.isFinite(price) ||
      price < 0
    )
      throw Error("Informe nome e preço válidos");
    if (item?.priceOrigin === "reference")
      throw Error("Divine Orb é a referência fixa de 1 D.");
    (db.manual[db.league] ??= {})[name] = { name, price, quotedAt: Date.now() };
  }
  if (!save()) return;
  $("#manualName").value = "";
  $("#manualPrice").value = "";
  refreshPrices();
  toast(a.clearprice ? "Preço manual removido" : "Preço manual salvo");
}
