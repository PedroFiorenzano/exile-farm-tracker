"use strict";
const $ = (s) => document.querySelector(s),
  { stats, sum, parseMarket } = EFT,
  uid = () => crypto.randomUUID(),
  esc = (s) =>
    String(s ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    ),
  fmt = (n) =>
    n !== 0 && Math.abs(n) < 0.00000001
      ? Number(n).toExponential(3).replace(".", ",")
      : Number(n).toLocaleString("pt-BR", {
          maximumFractionDigits: Math.abs(n) < 1 ? 8 : 3,
          minimumFractionDigits: 2,
        }),
  clock = (n) =>
    [Math.floor(n / 3600), Math.floor((n % 3600) / 60), Math.floor(n % 60)]
      .map((x) => String(x).padStart(2, "0"))
      .join(":");
const key = "eft-v1",
  mechanics = [
    "Ritual",
    "Abismo",
    "Breach",
    "Delírio",
    "Templo",
    "Expedição",
    "Boss Rush",
  ];
function fresh() {
  return {
    version: 1,
    league: "",
    strategies: mechanics.map((name) => ({
      id: uid(),
      name,
      mechanics: [name],
      target: 10,
      tier: 15,
      notes: "",
      preset: [],
    })),
    sessions: [],
    drafts: {},
    active: null,
    market: {},
    manual: {},
    goal: { name: "Headhunter", target: 300, current: 0 },
    contact: "",
    character: "",
  };
}
const store = openDatabase(key, fresh);
let db = store.db,
  archive = "";
const { validEntries, validate } = DataEFT;
const leagues = createLeagueService(
  (cmd, args) => window.__TAURI__.core.invoke(cmd, args),
  {
    getItem: (k) => localStorage.getItem(k),
    setItem: (k, v) => localStorage.setItem(k, v),
  },
);
db.contact = "";
leagues.initialize(db);
const choices = () => Pricing.selectable(leagues.items);
const available = (league) => choices().some((x) => x.id === league);
let officialContact = false;
const prices = Pricing.service({
  state: () => db,
  storage: {
    getItem: (k) => localStorage.getItem(k),
    setItem: (k, v) => localStorage.setItem(k, v),
  },
  commit: () => save(),
  notify: refreshPrices,
  invoke: (args) => {
    if (!navigator.onLine) throw Error("Sem conexão de rede");
    if (!window.__TAURI__?.core)
      throw Error("Ponte Tauri indisponível. Abra o aplicativo instalado.");
    return window.__TAURI__.core.invoke("market", args);
  },
});
function loadMarket(category = null) {
  if (available(db.league) && !store.blocked) return prices.load(category);
}
function updateStatus() {
  const chosen = available(db.league);
  setOptions($("#headerLeague"), db.league);
  const select = $("#league");
  if (select)
    setOptions(select, select.dataset.edited ? select.value : db.league);
  $("#leagueStatus").textContent = [
    leagues.status,
    !chosen && db.league
      ? db.league + " indisponível ou encerrada. Selecione outra liga."
      : "",
  ]
    .filter(Boolean)
    .join(" ");
  document
    .querySelectorAll('[data-begin], [data-act="manualPrice"]')
    .forEach((b) => (b.disabled = !chosen));
  pendingSettings();
  refreshPrices();
}
async function syncLeagues(manual = false, initial = false) {
  if (store.blocked) return;
  const before = available(db.league);
  const changed = await leagues.update();
  if (changed || manual || initial) updateStatus();
  if (manual)
    toast(
      leagues.status ||
        (changed
          ? "Lista de ligas atualizada"
          : "A lista de ligas já está atualizada. Para preços, use Atualizar cotações."),
    );
  if (initial || (!before && available(db.league))) loadMarket();
}
function historyRows() {
  return DataEFT.filtered(db.sessions, archive || db.league, filter);
}

let page = 0,
  kind = "loot",
  editStrategy = null,
  editMap = null,
  filter = "";
const tabs = [
  "⌂ Dashboard",
  "⚔ Estratégias",
  "＋ Farm ativo",
  "◷ Histórico",
  "◈ Mercado",
  "◎ Metas",
  "⚙ Configurações",
];
function save(replace = false) {
  db.contact = "";
  try {
    store.commit(db, replace);
    return true;
  } catch (err) {
    db = store.rollback();
    render();
    toast("Falha ao salvar. Alteração cancelada. " + err.message);
    return false;
  }
}
async function restore(x) {
  if (!validate(x)) throw Error("Backup inválido");
  if (
    !(await ask(
      "Restaurar backup?",
      "A versão atual será substituída e preservada como cópia anterior.",
      "Restaurar",
    ))
  )
    return;
  delete x.leagues;
  delete x.leaguesAt;
  x.contact = "";
  db = x;
  if (!save(true)) return;
  archive = filter = "";
  editMap = editStrategy = viewed = null;
  forms.clear();
  editDrafts.clear();
  await initKeys();
  page = 6;
  render();
  syncLeagues(false, true);
  toast("Dados restaurados");
}
function toast(s) {
  $("#toast").textContent = s;
  $("#toast").style.display = "block";
  clearTimeout(toast.t);
  toast.t = setTimeout(() => ($("#toast").style.display = "none"), 4500);
}
function session() {
  return db.sessions.find((s) => s.id === db.active);
}
function strategy() {
  return db.strategies.find((s) => s.id === session()?.strategyId);
}
function draft() {
  const s = session();
  if (!s || s.maps.length >= s.target) return null;
  return (db.drafts[s.id] ??= {
    entries: structuredClone(s.preset || strategy()?.preset || []),
    elapsed: 0,
    elapsedMs: 0,
    start: null,
    deaths: 0,
    notes: "",
  });
}
function seconds(d) {
  return FarmTools.elapsed(d) / 1000;
}
function rows() {
  return db.sessions
    .filter((s) => s.league === db.league)
    .flatMap((s) => s.maps);
}
function catalog() {
  return MarketView.list(db.market[db.league], db.manual[db.league]);
}
function pauseActive() {
  const d = draft();
  if (d?.start) {
    FarmTools.set(d, FarmTools.elapsed(d));
  }
}
function begin(id) {
  pauseActive();
  const st = db.strategies.find((x) => x.id === id);
  const s = {
    id: uid(),
    strategyId: id,
    name: st.name,
    league: db.league,
    character: db.character,
    target: st.target,
    preset: structuredClone(st.preset),
    maps: [],
    created: new Date().toISOString(),
  };
  db.sessions.push(s);
  db.active = s.id;
  draft();
  if (!save()) return;
  page = 2;
  render();
}
function metric(label, value, cls = "") {
  return `<div class="metric"><small>${label}</small><strong class="${cls}">${value}</strong></div>`;
}
function line(a, b) {
  return `<div class="line"><span>${a}</span><b>${b}</b></div>`;
}
function summary(r) {
  const s = stats(r);
  return (
    line("Tempo total", clock(s.time)) +
    line("Tempo médio/mapa", clock(s.avgTime)) +
    line("Investimento médio", fmt(s.avgCost) + " D") +
    line("Retorno médio", fmt(s.avgLoot) + " D") +
    line("Lucro médio", fmt(s.avgNet) + " D") +
    line("Sem maior drop", fmt(s.conservative) + " D/h") +
    line("ROI", s.roi === null ? "—" : fmt(s.roi) + "%") +
    line("Mortes", s.deaths)
  );
}
function ranking() {
  const rr = db.strategies
    .map((st) => ({
      name: st.name,
      ...stats(
        db.sessions
          .filter((s) => s.strategyId === st.id && s.league === db.league)
          .flatMap((s) => s.maps),
      ),
    }))
    .filter((s) => s.n)
    .sort((a, b) => b.h - a.h);
  return rr.length
    ? rr
        .map(
          (s, i) =>
            line(
              `${i + 1}. ${esc(s.name)} <small>(${s.n} mapas)</small>`,
              fmt(s.h) + " D/h",
            ) +
            `<div class="bar"><i style="width:${(Math.max(0, s.h) / Math.max(1, ...rr.map((x) => x.h))) * 100}%"></i></div>`,
        )
        .join("")
    : '<p class="muted">Registre mapas para comparar estratégias.</p>';
}
function activePanel() {
  const s = session(),
    d = draft();
  if (!s)
    return '<div class="panel"><h3>Sessão ativa</h3><p>Crie ou selecione uma estratégia para começar.</p><button class="goldbtn" data-page="1">Escolher estratégia</button></div>';
  return `<div class="panel"><h3>Sessão ativa</h3><h2>⚔ ${esc(s.name)}</h2><span class="chip">${esc(s.league)}</span><span class="chip">T${strategy()?.tier || 15}</span><span class="chip">${s.target} mapas</span><p>Mapa ${Math.min(s.maps.length + 1, s.target)} / ${s.target}</p><div class="slots">${slotButtons(s)}</div>${selectedMap() ? `<p>Visualizando mapa ${s.maps.indexOf(selectedMap()) + 1} · concluído</p><button class="goldbtn" data-act="backActive">${d ? "Voltar ao mapa ativo" : "Voltar ao resumo"}</button>` : ""}${s.maps.length >= s.target ? '<p class="green">Sessão concluída!</p><button data-page="1">Nova sessão</button>' : `<div class="timer" id="timer">${clock(seconds(d))}</div><div class="row"><button class="start grow" data-act="toggle">▶ Iniciar</button><button data-act="reset">↺ Zerar</button></div><label>Tempo manual (segundos)</label><div class="row"><input id="manualTime" type="number" step="0.001" min="0.001" placeholder="Ex.: 360"><button data-act="time">Aplicar</button></div>`}</div>`;
}
function register() {
  if (selectedMap()) return editor(viewed);
  const s = session(),
    d = draft();
  if (!s || s.maps.length >= s.target)
    return '<div class="panel"><h3>Adicionar registro</h3><p>Selecione uma sessão em andamento.</p></div>';
  return `<div class="panel"><h3>Adicionar registro</h3><div class="row"><button class="grow ${kind === "cost" ? "goldbtn" : ""}" data-kind="cost">Investimento (custo)</button><button class="grow ${kind === "loot" ? "goldbtn" : ""}" data-kind="loot">Drops (loot)</button></div><div class="row"><div class="grow lookup"><label>Currency ou material</label><input class="wide" autocomplete="off" id="currency" placeholder="Buscar currency"><div id="suggestions" hidden></div></div><div><label>Quantidade</label><input id="qty" type="number" min="0.001" step="any" value="1" style="width:90px"></div><button class="goldbtn" data-act="add">＋ Adicionar</button></div><label>Preço manual em Divine/un. (somente se necessário)</label><input id="price" type="number" min="0" step="any" placeholder="Automático"><p id="quotePreview" class="muted" role="status"></p><div class="subgrid">${["cost", "loot"].map((k) => `<div><h3>${k === "cost" ? "Investimentos" : "Drops obtidos"}</h3>${d.entries.map((e, i) => (e.kind === k ? entryLine(e, i) : "")).join("") || '<p class="muted">Nenhum registro</p>'}${line("Total", fmt(sum(d.entries, k)) + " D")}</div>`).join("")}</div><div class="row"><div><label>Mortes</label><input id="deaths" type="number" min="0" value="${d.deaths}" style="width:80px"></div><div class="grow"><label>Observações</label><input class="wide" id="mapNotes" value="${esc(d.notes)}"></div></div><button class="goldbtn wide" style="margin-top:12px" data-act="finish">✓ Finalizar mapa</button></div>`;
}
function dashboard() {
  const s = stats(rows());
  return `<div class="metrics">${metric("Lucro (liga)", fmt(s.net) + " D", "green")}${metric("Divine / hora", fmt(s.h) + " D/h")}${metric("Investimento total", fmt(s.cost) + " D", "red")}${metric("Retorno bruto", fmt(s.loot) + " D", "green")}</div><div class="columns"><div class="panel"><h3>Resumo da sessão (${session()?.maps.length || 0}/${session()?.target || 0})</h3>${session() ? `<h2>${esc(session().name)}</h2><button class="goldbtn" data-page="2">Abrir farm ativo</button>` : '<button class="goldbtn" data-page="1">Escolher estratégia</button>'}${summary(session()?.maps || [])}</div><div class="panel"><h3>Ranking de estratégias</h3>${ranking()}<button data-page="5">Ver metas →</button></div></div>`;
}
function farm() {
  const d = draft(),
    cost = d ? sum(d.entries, "cost") : 0,
    loot = d ? sum(d.entries, "loot") : 0;
  return `<div class="columns">${activePanel()}${register()}</div><div class="metrics">${metric("Investimento (mapa)", fmt(cost) + " D", "red")}${metric("Retorno bruto (mapa)", fmt(loot) + " D", "green")}${metric("Lucro líquido (mapa)", fmt(loot - cost) + " D", loot >= cost ? "green" : "red")}${metric("Divine / hora (mapa)", `<span id="liveRate">${fmt(d && seconds(d) ? ((loot - cost) * 3600) / seconds(d) : 0)}</span> D/h`)}</div>`;
}
function strategies() {
  const st = db.strategies.find((x) => x.id === editStrategy);
  return `<div class="columns"><div class="panel"><h3>${st ? "Editar" : "Criar"} estratégia</h3><label>Nome personalizado</label><input id="stName" class="wide" value="${esc(st?.name || "")}"><label>Mecânicas</label>${mechanics.map((m) => `<label class="chip"><input type="checkbox" name="mech" value="${m}" ${st?.mechanics.includes(m) ? "checked" : ""}> ${m}</label>`).join("")}<div class="row"><div><label>Mapas por sessão</label><input id="stTarget" type="number" min="1" max="100" value="${st?.target || 10}"></div><div><label>Tier</label><input id="stTier" type="number" min="1" max="20" value="${st?.tier || 15}"></div></div><label>Modificadores e preparação</label><textarea id="stNotes" rows="3">${esc(st?.notes || "")}</textarea><label>Custos recorrentes (nome; quantidade; preço em Divine; mapas por uso — uma linha por material)</label><textarea id="stPreset" rows="4" placeholder="Tablet de Ritual;1;2;10&#10;Waystone T15;1;0.1;1">${esc((st?.preset || []).map((e) => `${e.name};${e.originalQty ?? e.qty};${e.price};${e.uses || 1}`).join("\n"))}</textarea><button class="goldbtn" data-act="saveStrategy">Salvar estratégia</button> <button data-act="clearStrategy">Nova</button></div><div class="panel"><h3>Estratégias disponíveis</h3>${db.strategies.map((st) => line(`${esc(st.name)} <small>${esc(st.mechanics.join(" + "))} · ${st.target} mapas</small>`, `<button data-begin="${st.id}">Iniciar</button> <button data-edit="${st.id}">Editar</button> <button data-duplicate="${st.id}">Duplicar</button> <button data-share="${st.id}">Exportar</button>`)).join("")}<h3 style="margin-top:18px">Sessões da liga</h3>${db.sessions
    .filter((s) => s.league === db.league)
    .map((s) =>
      line(
        `${esc(s.name)} · ${s.maps.length}/${s.target}`,
        `<button data-resume="${s.id}">Abrir</button>`,
      ),
    )
    .join(
      "",
    )}</div></div><div class="panel"><h3>Comparação A/B</h3>${ranking()}${db.strategies
    .map((st) => {
      const s = stats(
        db.sessions
          .filter((x) => x.strategyId === st.id && x.league === db.league)
          .flatMap((x) => x.maps),
      );
      return s.n
        ? `<details><summary>${esc(st.name)} · ${s.n} mapas</summary>${summary(db.sessions.filter((x) => x.strategyId === st.id && x.league === db.league).flatMap((x) => x.maps))}</details>`
        : "";
    })
    .join("")}</div>`;
}
function history() {
  return `<div class="panel"><h3>Histórico de mapas</h3><select aria-label="Liga do histórico" id="archive">${[
    ...new Set([db.league, ...db.sessions.map((s) => s.league)]),
  ]
    .filter(Boolean)
    .map(
      (l) =>
        `<option value="${esc(l)}" ${l === (archive || db.league) ? "selected" : ""}>${esc(l)}</option>`,
    )
    .join(
      "",
    )}</select><input id="filter" placeholder="Filtrar estratégia, personagem ou data" value="${esc(filter)}"><button data-act="csv">Exportar CSV</button>${historyRows()
    .map(
      (s) =>
        `<h3 style="margin-top:18px">${esc(s.name)} · ${esc(s.character || "Sem personagem")} · ${s.maps.length}/${s.target}</h3>${s.maps.map((r, i) => line(`Mapa ${r.index} · ${clock(r.time)} · ${esc(r.date.slice(0, 10))}`, `${fmt(stats([r]).net)} D <button data-mapedit="${s.id}:${r.id}">Editar</button> <button data-mapdelete="${s.id}:${r.id}">Excluir</button>`)).join("")}`,
    )
    .join("")}</div>${editMap ? editor(editMap) : ""}`;
}

const categories = Pricing.categories;
function market() {
  return (
    '<div class="panel"><h3>Mercado · ' +
    esc(db.league) +
    '</h3><p class="muted">PoE.ninja · Estimativas em Divine. Cache mínimo de uma hora por categoria.</p><div class="row"><button data-act="all" class="goldbtn">Atualizar cotações</button><select id="category">' +
    categories.map((c) => "<option>" + c + "</option>").join("") +
    '</select><button data-act="refresh">Atualizar categoria</button><button data-act="leagues">Consultar ligas</button></div><div id="lastQuote"></div><p id="marketMessage" role="status"></p><small id="support"></small><details><summary>Detalhes técnicos</summary><pre id="diagnostics"></pre></details><h3>Preço manual</h3><div class="row"><input id="manualName" placeholder="Nome da currency" list="marketNames"><datalist id="marketNames"></datalist><input id="manualPrice" type="number" min="0" step="any" placeholder="Divine/un."><button data-act="manualPrice">Salvar preço</button></div>' +
    marketTools() +
    "</div>"
  );
}
function goals() {
  const g = db.goal,
    s = stats(rows()),
    left = Math.max(0, g.target - g.current);
  return `<div class="panel"><h3>Meta de patrimônio</h3><label>Objetivo</label><input id="goalName" value="${esc(g.name)}"><label>Preço alvo (Divine)</label><input id="goalTarget" type="number" min="0" value="${g.target}"><label>Patrimônio atual (Divine)</label><input id="goalCurrent" type="number" min="0" value="${g.current}"><button data-act="goal">Salvar meta</button><div class="bar" style="margin-top:16px"><i style="width:${Math.min(100, (g.current / Math.max(1, g.target)) * 100)}%"></i></div>${line("Faltam", fmt(left) + " D")}${line("Horas estimadas", s.h > 0 ? fmt(left / s.h) + " h" : "Sem dados suficientes")}</div>`;
}
function settings() {
  return `<div class="panel"><h3>Configurações</h3><label for="league">Liga para novos farms</label><select id="league"></select> <button data-act="leagues">Consultar ligas</button><label>Personagem / build</label><input id="character" value="${esc(db.character)}"><label class="chip"><input type="checkbox" id="confirmReset" ${db.confirmReset !== false ? "checked" : ""}> Solicitar confirmação antes de zerar o cronômetro</label>${shortcutPanel()}<p class="pending" id="pending"></p><button data-act="settings">Salvar</button><h3 style="margin-top:20px">Backup e portabilidade</h3><button data-act="backup">Exportar JSON</button> <button data-act="import">Importar JSON / estratégia</button><button data-act="recover">Restaurar cópia anterior</button> <button data-act="previous">Exportar cópia anterior</button><input type="file" id="file" accept=".json" hidden><p class="muted">Dados locais neste dispositivo. Exporte backups regularmente. Não há sincronização automática.</p></div>`;
}
function render() {
  $("#nav").innerHTML =
    tabs
      .map(
        (t, i) =>
          `<button class="${i === page ? "active" : ""}" data-page="${i}">${t}</button>`,
      )
      .join("") + '<div class="foot">● Armazenamento local<br>v1.2.0</div>';
  if (store.blocked) {
    $("#marketStatus").hidden = true;
    $("#nav").innerHTML = "";
    $("#main").innerHTML =
      '<div class="panel"><h3>Recuperação de dados</h3><p>Não foi possível ler os dados. A gravação está bloqueada. Exporte o original antes de recuperar.</p><button data-act="raw">Exportar original</button> <button data-act="recover">Restaurar cópia anterior</button> <button data-act="import">Importar backup</button><input id="file" type="file" accept=".json" hidden></div>';
    return;
  }
  $("#marketStatus").hidden = false;
  $("#main").innerHTML = [
    dashboard,
    strategies,
    farm,
    history,
    market,
    goals,
    settings,
  ][page]();
  updateStatus();
  restoreForm();
  paintTimer();
}
function download(name, content, type = "application/json") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
document.addEventListener("input", (e) => {
  if (["marketSearch", "marketCategory", "sortMarket"].includes(e.target.id)) {
    drawPrices(true);
    return;
  }
  if (e.target.id === "manualName") {
    const found = lookup(e.target.value);
    $("#manualPrice").placeholder = found
      ? "Atual " + fmt(found.price) + " D"
      : "Sem cotação · D/un.";
  }
  if (e.target.dataset.field) {
    editField(e.target);
    return;
  }
  if (["currency", "price", "qty", "manualTime"].includes(e.target.id)) {
    rememberForm();
    previewPrice();
    if (e.target.id === "currency") suggest();
  }
  if (e.target.id.startsWith("enable")) pendingSettings();
  if (["character", "confirmReset", "league"].includes(e.target.id))
    pendingSettings();
  const d = draft();
  if (e.target.id === "deaths" && d) {
    d.deaths = Math.max(0, Number(e.target.value) || 0);
    if (!save()) return;
  }
  if (e.target.id === "mapNotes" && d) {
    d.notes = e.target.value;
    if (!save()) return;
  }
  if (e.target.id === "filter") {
    filter = e.target.value;
    const pos = e.target.selectionStart;
    render();
    $("#filter").focus();
    $("#filter").setSelectionRange(pos, pos);
  }
});
document.addEventListener("change", async (e) => {
  if (e.target.dataset.count !== undefined) {
    const entry = draft().entries[Number(e.target.dataset.count)],
      qty = Number(e.target.value);
    if (!(qty > 0 && Number.isFinite(qty))) {
      e.target.value = entry.qty;
      toast("Quantidade inválida");
      return;
    }
    entry.qty = qty;
    if (save()) render();
    return;
  }
  if (e.target.id === "headerLeague") {
    const chosen = e.target.value;
    e.target.value = available(db.league) ? db.league : "";
    if (chosen && chosen !== db.league) await applyLeague(chosen);
    return;
  }
  if (e.target.id === "league") {
    e.target.dataset.edited = "true";
    pendingSettings();
    return;
  }
  if (e.target.id === "archive") {
    archive = e.target.value;
    editMap = null;
    render();
    return;
  }
  if (e.target.id !== "file" || !e.target.files[0]) return;
  try {
    const file = e.target.files[0];
    e.target.value = "";
    if (file.size > 10 * 1024 * 1024) throw Error("Arquivo muito grande");
    const x = JSON.parse(await file.text());
    if (
      !store.blocked &&
      x?.type === "eft-strategy" &&
      DataEFT.strategy(x.strategy)
    ) {
      db.strategies.push({ ...x.strategy, id: uid() });
      if (save(true)) {
        render();
        toast("Estratégia importada");
      }
    } else if (validate(x)) await restore(x);
    else throw Error("Arquivo inválido");
  } catch (err) {
    toast(err.message);
  }
});
document.addEventListener("click", async (e) => {
  const b = e.target.closest("button");
  if (!b || b.closest("dialog")) return;
  const a = b.dataset,
    d = draft(),
    s = session();
  try {
    if (a.act === "raw") {
      if (store.raw == null) throw Error("Leitura indisponível");
      download("eft-original.json", store.raw);
      return;
    }
    if (a.act === "recover" || a.act === "previous") {
      const raw = localStorage.getItem(key + "-previous");
      if (!raw) throw Error("Sem cópia anterior");
      if (a.act === "previous")
        download(
          "eft-anterior.json",
          JSON.stringify({ ...store.decode(raw), contact: "" }),
        );
      else await restore(store.decode(raw));
      return;
    }
    if (a.act === "leagues") {
      await syncLeagues(true);
      return;
    }
    if (
      (a.begin || ["manualPrice", "refresh"].includes(a.act)) &&
      !available(db.league)
    )
      throw Error("Selecione uma liga ativa em Configurações.");

    if (a.capture !== undefined) {
      await captureKey(+a.capture);
      return;
    }
    if (a.pick !== undefined) {
      pick(+a.pick);
      return;
    }
    if (a.act === "toggle") {
      toggleTimer();
      return;
    }
    if (a.slot !== undefined || a.act === "backActive") {
      const r = s.maps[+a.slot];
      viewed = r ? s.id + ":" + r.id : null;
      render();
      return;
    }
    if (
      a.erase !== undefined ||
      ["append", "discardEdit", "saveMapEdit"].includes(a.act)
    ) {
      editorAction(a);
      return;
    }
    if (a.turn || a.setprice || a.clearprice) {
      manualAction(a);
      return;
    }
    if (a.page !== undefined) {
      pricePage = 0;
      page = +a.page;
      render();
      return;
    }
    if (a.kind) {
      kind = a.kind;
      render();
      return;
    }
    if (a.begin) {
      begin(a.begin);
      return;
    }
    if (a.resume) {
      viewed = null;
      pauseActive();
      db.active = a.resume;
      page = 2;
      if (!save()) return;
      render();
      return;
    }
    if (a.edit) {
      editStrategy = a.edit;
      render();
      return;
    }
    if (a.duplicate) {
      const st = structuredClone(
        db.strategies.find((x) => x.id === a.duplicate),
      );
      st.id = uid();
      st.name += " (cópia)";
      db.strategies.push(st);
      editStrategy = st.id;
    }
    if (a.share) {
      download(
        "estrategia.json",
        JSON.stringify(
          {
            type: "eft-strategy",
            strategy: db.strategies.find((x) => x.id === a.share),
          },
          null,
          2,
        ),
      );
      return;
    }
    if (a.remove !== undefined) d.entries.splice(+a.remove, 1);
    if (a.mapedit) {
      editMap = a.mapedit;
      render();
      return;
    }
    if (a.mapdelete) {
      if (
        await ask(
          "Excluir este mapa?",
          "Os resultados serão recalculados.",
          "Excluir",
        )
      ) {
        const [sid, rid] = a.mapdelete.split(":");
        const ss = db.sessions.find((x) => x.id === sid);
        ss.maps = ss.maps.filter((x) => x.id !== rid);
      }
    }
    switch (a.act) {
      case "reset":
        await resetTimer();
        return;
      case "time": {
        const n = Number($("#manualTime").value);
        if (!(n > 0)) throw Error("Informe segundos positivos");
        if (n < 0.001) throw Error("Tempo mínimo de 1 ms");
        FarmTools.set(d, Math.round(n * 1000));
        if (forms.has(formKey())) forms.get(formKey()).manualTime = "";
        break;
      }
      case "add": {
        const rawName = $("#currency").value.trim(),
          item = lookup(rawName),
          name = item?.name || rawName,
          qty = Number($("#qty").value),
          manual = $("#price").value,
          price = manual !== "" ? Number(manual) : item?.price;
        if (
          !name ||
          !Number.isFinite(qty) ||
          qty <= 0 ||
          !Number.isFinite(price) ||
          price < 0
        )
          throw Error("Informe currency, quantidade e cotação válida.");
        const priceOrigin = manual !== "" ? "manual" : item.priceOrigin,
          quotedAt = manual !== "" ? Date.now() : (item.quotedAt ?? null);
        const old = d.entries.find(
          (x) =>
            x.name === name &&
            x.kind === kind &&
            x.price === price &&
            x.priceOrigin === priceOrigin &&
            (manual !== "" || x.quotedAt === quotedAt),
        );
        if (old) old.qty += qty;
        else
          d.entries.push({
            name,
            qty,
            price,
            kind,
            image: FarmTools.icon(item?.image),
            priceOrigin,
            quotedAt,
          });
        break;
      }
      case "finish":
        if (seconds(d) <= 0) throw Error("Registre o tempo do mapa.");
        s.maps.push({
          id: uid(),
          date: new Date().toISOString(),
          time: seconds(d),
          timeMs: 0,
          entries: structuredClone(d.entries),
          deaths: d.deaths,
          notes: d.notes,
        });
        s.maps.at(-1).timeMs = Math.round(s.maps.at(-1).time * 1000);
        delete db.drafts[s.id];
        if (s.maps.length < s.target) draft();

        break;
      case "clearStrategy":
        editStrategy = null;
        break;
      case "saveStrategy": {
        const name = $("#stName").value.trim(),
          mechs = [...document.querySelectorAll("[name=mech]:checked")].map(
            (x) => x.value,
          ),
          target = Number($("#stTarget").value),
          tier = Number($("#stTier").value);
        if (
          !name ||
          !mechs.length ||
          !Number.isInteger(target) ||
          target < 1 ||
          target > 100 ||
          !Number.isInteger(tier) ||
          tier < 1 ||
          tier > 20
        )
          throw Error("Preencha nome, mecânicas, tier e quantidade válida.");
        const preset = $("#stPreset")
          .value.split("\n")
          .filter((x) => x.trim())
          .map((l) => {
            const [name, q, p, u] = l.split(";"),
              qty = Number(q),
              price = Number(p),
              uses = Number(u);
            if (
              !name ||
              !(qty > 0) ||
              p === undefined ||
              p.trim() === "" ||
              !(price >= 0) ||
              !(uses > 0)
            )
              throw Error("Linha de custo inválida: " + l);
            return {
              name: name.trim(),
              qty: qty / uses,
              originalQty: qty,
              priceOrigin: "preset",
              quotedAt: Date.now(),
              price,
              uses,
              kind: "cost",
            };
          });
        const st = {
          id: editStrategy || uid(),
          name,
          mechanics: mechs,
          target,
          tier,
          notes: $("#stNotes").value,
          preset,
        };
        db.strategies = db.strategies.filter((x) => x.id !== st.id);
        db.strategies.push(st);
        editStrategy = null;
        break;
      }
      case "settings":
        await applyLeague($("#league").value, true);
        return;
      case "goal": {
        const target = Number($("#goalTarget").value),
          current = Number($("#goalCurrent").value);
        if (!(target >= 0 && current >= 0)) throw Error("Valores inválidos");
        db.goal = { name: $("#goalName").value, target, current };
        break;
      }
      case "manualPrice":
        manualAction(a);
        return;
      case "refresh":
      case "all": {
        const cat = a.act === "refresh" ? $("#category").value : null;
        const keys = cat ? [cat] : categories;
        if (keys.every((k) => Pricing.fresh(db.market[db.league]?.[k])))
          toast("Cotações válidas para esta seleção.");
        else {
          await loadMarket(cat);
          if (
            prices
              .report()
              .rows.some((r) => (!cat || r.category === cat) && r.empty)
          )
            toast(
              "Categoria sem preços. Consulte os detalhes para ver o horário de nova tentativa.",
            );
        }
        return;
      }
      case "backup":
        download(
          "eft-backup.json",
          JSON.stringify({ ...db, contact: "" }, null, 2),
        );
        return;
      case "import":
        $("#file").click();
        return;
      case "csv":
        download(
          "eft-mapas.csv",
          DataEFT.csv(historyRows()),
          "text/csv;charset=utf-8",
        );
        return;
    }
    if (
      !save(
        !!a.mapdelete ||
          ["saveMapEdit", "finish", "saveStrategy"].includes(a.act),
      )
    )
      return;
    if (a.act === "finish") {
      clearInputs();
      toast("Mapa salvo");
    }
    if (a.act === "add") forms.delete(formKey());
    render();
    if (a.act === "add") $("#currency")?.focus();
  } catch (err) {
    toast(err.message);
  }
});
setInterval(() => {
  const d = draft(),
    t = $("#timer"),
    r = $("#liveRate");
  if (d && t) t.textContent = clock(seconds(d));
  if (d && r)
    r.textContent = fmt(
      seconds(d)
        ? ((sum(d.entries, "loot") - sum(d.entries, "cost")) * 3600) /
            seconds(d)
        : 0,
    );
}, 500);
render();
window.__TAURI__?.core
  .invoke("contact_configured")
  .then((v) => {
    officialContact = v === true;
    if (!store.blocked) refreshPrices();
  })
  .catch(() => {});
initKeys();
syncLeagues(false, true);
setInterval(() => {
  if (store.blocked) return;
  syncLeagues().then(() => {
    if (prices.due()) loadMarket();
    refreshPrices();
  });
}, 60000);
window.addEventListener("online", () => {
  if (!store.blocked) syncLeagues().then(() => loadMarket());
});
window.addEventListener("offline", () => {
  if (!store.blocked) refreshPrices();
});
