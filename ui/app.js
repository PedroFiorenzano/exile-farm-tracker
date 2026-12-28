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
leagues.initialize(db);
const available = (league) => leagues.items.some((x) => x.id === league);
function updateStatus() {
  const chosen = available(db.league);
  const status = $("#marketStatus");
  status.innerHTML =
    '<span class="chip">Liga: ' +
    esc(db.league || "Não selecionada") +
    "</span> <small>" +
    (Object.keys(db.market[db.league] || {}).length
      ? "● Cache de mercado"
      : "○ Sem cotação online") +
    "</small>";
  if (leagues.status)
    status.innerHTML += '<div role="status">' + esc(leagues.status) + "</div>";
  if (!chosen)
    status.innerHTML +=
      '<button data-page="6">' +
      (db.league && leagues.items.length
        ? "Liga indisponível ou encerrada. Selecione uma nova liga"
        : "Selecionar liga") +
      "</button>";
  const select = $("#league");
  if (select) {
    const selected = select.value || db.league;
    select.replaceChildren(new Option("Selecione uma liga", ""));
    leagues.items.forEach((x, i) =>
      select.add(
        new Option(
          (x.name || x.id) + (i === 0 ? " · Temporária atual" : ""),
          x.id,
        ),
      ),
    );
    select.value = available(selected) ? selected : "";
  }
  document
    .querySelectorAll('[data-begin], [data-act="manualPrice"]')
    .forEach((b) => (b.disabled = !chosen));
  const refresh = $('[data-act="refresh"]');
  if (refresh) refresh.disabled = busy || !chosen;
}
async function syncLeagues(manual = false) {
  if (store.blocked) return;
  const changed = await leagues.update(db.contact);
  if (changed || manual) updateStatus();
  if (manual)
    toast(
      leagues.status ||
        (changed
          ? "Ligas atualizadas"
          : "Cache ou intervalo de consulta vigente"),
    );
}
function historyRows() {
  return DataEFT.filtered(db.sessions, archive || db.league, filter);
}

let page = 0,
  kind = "loot",
  editStrategy = null,
  editMap = null,
  filter = "",
  busy = false;
const tabs = [
  "⌂ Dashboard",
  "⚔ Estratégias",
  "＋ Registrar mapa",
  "◷ Histórico",
  "◈ Mercado",
  "◎ Metas",
  "⚙ Configurações",
];
function save(replace = false) {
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
function restore(x) {
  if (!validate(x)) throw Error("Backup inválido");
  if (
    !confirm("Substituir os dados locais? A versão anterior será preservada.")
  )
    return;
  delete x.leagues;
  delete x.leaguesAt;
  db = x;
  if (!save(true)) return;
  archive = filter = "";
  editMap = editStrategy = null;
  page = 6;
  render();
  syncLeagues();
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
    start: null,
    deaths: 0,
    notes: "",
  });
}
function seconds(d) {
  return (
    d.elapsed +
    (d.start ? Math.max(0, Math.floor((Date.now() - d.start) / 1000)) : 0)
  );
}
function rows() {
  return db.sessions
    .filter((s) => s.league === db.league)
    .flatMap((s) => s.maps);
}
function catalog() {
  const m = db.market[db.league] || {};
  return Object.values({
    ...Object.fromEntries(
      Object.values(m)
        .flatMap((x) => x.items || [])
        .map((x) => [x.name, x]),
    ),
    ...(db.manual[db.league] || {}),
    "Divine Orb": { name: "Divine Orb", price: 1 },
  }).sort((a, b) => a.name.localeCompare(b.name));
}
function pauseActive() {
  const d = draft();
  if (d?.start) {
    d.elapsed = seconds(d);
    d.start = null;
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
  return `<div class="panel"><h3>Sessão ativa</h3><h2>⚔ ${esc(s.name)}</h2><span class="chip">${esc(s.league)}</span><span class="chip">T${strategy()?.tier || 15}</span><span class="chip">${s.target} mapas</span><p>Mapa ${Math.min(s.maps.length + 1, s.target)} / ${s.target}</p><div class="slots">${Array.from({ length: Math.min(s.target, 100) }, (_, i) => `<span class="slot ${i < s.maps.length ? "done" : ""}">${i < s.maps.length ? "✓" : i + 1}</span>`).join("")}</div>${s.maps.length >= s.target ? '<p class="green">Sessão concluída!</p><button data-page="1">Nova sessão</button>' : `<div class="timer" id="timer">${clock(seconds(d))}</div><div class="row"><button class="start grow" data-act="start">▶ Iniciar</button><button data-act="pause">Ⅱ Pausar</button><button data-act="reset">↺ Zerar</button></div><label>Tempo manual (segundos)</label><div class="row"><input id="manualTime" type="number" min="1" placeholder="Ex.: 360"><button data-act="time">Aplicar</button></div>`}</div>`;
}
function register() {
  const s = session(),
    d = draft();
  if (!s || s.maps.length >= s.target)
    return '<div class="panel"><h3>Adicionar registro</h3><p>Selecione uma sessão em andamento.</p></div>';
  const cat = catalog();
  return `<div class="panel"><h3>Adicionar registro</h3><div class="row"><button class="grow ${kind === "cost" ? "goldbtn" : ""}" data-kind="cost">Investimento (custo)</button><button class="grow ${kind === "loot" ? "goldbtn" : ""}" data-kind="loot">Drops (loot)</button></div><div class="row"><div class="grow"><label>Currency ou material</label><input class="wide" id="currency" list="currencies" placeholder="Buscar currency"><datalist id="currencies">${cat.map((x) => `<option value="${esc(x.name)}">`).join("")}</datalist></div><div><label>Quantidade</label><input id="qty" type="number" min="0.001" step="any" value="1" style="width:90px"></div><button class="goldbtn" data-act="add">＋ Adicionar</button></div><label>Preço manual em Divine/un. (somente se necessário)</label><input id="price" type="number" min="0" step="any" placeholder="Automático"><div class="subgrid">${["cost", "loot"].map((k) => `<div><h3>${k === "cost" ? "Investimentos" : "Drops obtidos"}</h3>${d.entries.map((e, i) => (e.kind === k ? line(`${fmt(e.qty)} × ${esc(e.name)}`, `${fmt(e.qty * e.price)} D <button data-remove="${i}" title="Remover">×</button>`) : "")).join("") || '<p class="muted">Nenhum registro</p>'}${line("Total", fmt(sum(d.entries, k)) + " D")}</div>`).join("")}</div><div class="row"><div><label>Mortes</label><input id="deaths" type="number" min="0" value="${d.deaths}" style="width:80px"></div><div class="grow"><label>Observações</label><input class="wide" id="mapNotes" value="${esc(d.notes)}"></div></div><button class="goldbtn wide" style="margin-top:12px" data-act="finish">✓ Finalizar mapa</button></div>`;
}
function dashboard() {
  const s = stats(rows()),
    d = draft(),
    cost = d ? sum(d.entries, "cost") : 0,
    loot = d ? sum(d.entries, "loot") : 0;
  return `<div class="metrics">${metric("Lucro (liga)", fmt(s.net) + " D", "green")}${metric("Divine / hora", fmt(s.h) + " D/h")}${metric("Investimento total", fmt(s.cost) + " D", "red")}${metric("Retorno bruto", fmt(s.loot) + " D", "green")}</div><div class="columns">${activePanel()}${register()}</div><div class="metrics">${metric("Investimento (mapa)", fmt(cost) + " D", "red")}${metric("Retorno bruto (mapa)", fmt(loot) + " D", "green")}${metric("Lucro líquido (mapa)", fmt(loot - cost) + " D", loot >= cost ? "green" : "red")}${metric("Divine / hora (mapa)", `<span id="liveRate">${fmt(d && seconds(d) ? ((loot - cost) * 3600) / seconds(d) : 0)}</span> D/h`)}</div><div class="columns"><div class="panel"><h3>Resumo da sessão (${session()?.maps.length || 0}/${session()?.target || 0})</h3>${summary(session()?.maps || [])}</div><div class="panel"><h3>Ranking de estratégias</h3>${ranking()}<button data-page="5">Ver metas →</button></div></div>`;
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
    .join("")}</div>${editMap ? mapEditor() : ""}`;
}
function mapEditor() {
  const [sid, rid] = editMap.split(":"),
    r = db.sessions.find((s) => s.id === sid)?.maps.find((r) => r.id === rid);
  if (!r) return "";
  return `<div class="panel"><h3>Editar mapa</h3><label>Tempo em segundos</label><input id="editTime" type="number" value="${r.time}"><label>Registros (tipo; nome; quantidade; preço Divine)</label><textarea id="editEntries" rows="6">${esc(r.entries.map((e) => `${e.kind};${e.name};${e.qty};${e.price}`).join("\n"))}</textarea><button data-act="saveMapEdit">Salvar edição</button></div>`;
}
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
function market() {
  return `<div class="panel"><h3>Mercado · ${esc(db.league)}</h3><p class="muted">PoE.ninja · estimativas, não vendas garantidas. Cache por categoria de 1 hora.</p><div class="row"><button data-act="leagues" ${busy ? "disabled" : ""}>Consultar ligas</button><select id="category">${categories.map((c) => `<option>${c}</option>`).join("")}</select><button class="goldbtn" data-act="refresh" ${busy ? "disabled" : ""}>Atualizar categoria</button></div><p id="marketMessage"></p>${Object.entries(
    db.market[db.league] || {},
  )
    .map(([k, v]) => line(esc(k), new Date(v.at).toLocaleString("pt-BR")))
    .join(
      "",
    )}<h3>Preço manual</h3><div class="row"><input id="manualName" placeholder="Nome da currency"><input id="manualPrice" type="number" min="0" step="any" placeholder="Divine/un."><button data-act="manualPrice">Salvar preço</button></div>${catalog()
    .map((x) => line(esc(x.name), fmt(x.price) + " D"))
    .join("")}</div>`;
}
function goals() {
  const g = db.goal,
    s = stats(rows()),
    left = Math.max(0, g.target - g.current);
  return `<div class="panel"><h3>Meta de patrimônio</h3><label>Objetivo</label><input id="goalName" value="${esc(g.name)}"><label>Preço alvo (Divine)</label><input id="goalTarget" type="number" min="0" value="${g.target}"><label>Patrimônio atual (Divine)</label><input id="goalCurrent" type="number" min="0" value="${g.current}"><button data-act="goal">Salvar meta</button><div class="bar" style="margin-top:16px"><i style="width:${Math.min(100, (g.current / Math.max(1, g.target)) * 100)}%"></i></div>${line("Faltam", fmt(left) + " D")}${line("Horas estimadas", s.h > 0 ? fmt(left / s.h) + " h" : "Sem dados suficientes")}</div>`;
}
function settings() {
  return `<div class="panel"><h3>Configurações</h3><label for="league">Liga para novos farms</label><select id="league"></select> <button data-act="leagues">Consultar ligas</button><label>Personagem / build</label><input id="character" value="${esc(db.character)}"><label>Contato para User-Agent da API (e-mail ou URL)</label><input id="contact" value="${esc(db.contact)}"><button data-act="settings">Salvar</button><h3 style="margin-top:20px">Backup e portabilidade</h3><button data-act="backup">Exportar JSON</button> <button data-act="import">Importar JSON / estratégia</button><button data-act="recover">Restaurar cópia anterior</button> <button data-act="previous">Exportar cópia anterior</button><input type="file" id="file" accept=".json" hidden><p class="muted">Dados locais neste dispositivo. Exporte backups regularmente. Não há sincronização automática.</p></div>`;
}
function render() {
  $("#nav").innerHTML =
    tabs
      .map(
        (t, i) =>
          `<button class="${i === page ? "active" : ""}" data-page="${i}">${t}</button>`,
      )
      .join("") + '<div class="foot">● Armazenamento local<br>v1.0.1</div>';
  if (store.blocked) {
    $("#nav").innerHTML = "";
    $("#main").innerHTML =
      '<div class="panel"><h3>Recuperação de dados</h3><p>Não foi possível ler os dados. A gravação está bloqueada. Exporte o original antes de recuperar.</p><button data-act="raw">Exportar original</button> <button data-act="recover">Restaurar cópia anterior</button> <button data-act="import">Importar backup</button><input id="file" type="file" accept=".json" hidden></div>';
    return;
  }
  $("#main").innerHTML = [
    dashboard,
    strategies,
    () => `<div class="columns">${activePanel()}${register()}</div>`,
    history,
    market,
    goals,
    settings,
  ][page]();
  updateStatus();
}
function download(name, content, type = "application/json") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
async function request(league, category) {
  if (!db.contact.trim())
    throw Error(
      "Informe um contato nas configurações antes de consultar a API.",
    );
  if (window.__TAURI__?.core)
    return window.__TAURI__.core.invoke("market", {
      league,
      category,
      contact: db.contact,
    });
  throw Error(
    "Consulta online disponível no aplicativo Tauri compilado; use preços manuais nesta prévia local.",
  );
}

document.addEventListener("input", (e) => {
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
    } else if (validate(x)) restore(x);
    else throw Error("Arquivo inválido");
  } catch (err) {
    toast(err.message);
  }
});
document.addEventListener("click", async (e) => {
  const b = e.target.closest("button");
  if (!b) return;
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
      if (a.act === "previous") download("eft-anterior.json", raw);
      else restore(store.decode(raw));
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

    if (a.page !== undefined) {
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
      if (confirm("Excluir este mapa?")) {
        const [sid, rid] = a.mapdelete.split(":");
        const ss = db.sessions.find((x) => x.id === sid);
        ss.maps = ss.maps.filter((x) => x.id !== rid);
      }
    }
    switch (a.act) {
      case "start":
        if (!d.start) d.start = Date.now();
        break;
      case "pause":
        d.elapsed = seconds(d);
        d.start = null;
        break;
      case "reset":
        if (confirm("Zerar cronômetro?")) {
          d.elapsed = 0;
          d.start = null;
        }
        break;
      case "time": {
        const n = Number($("#manualTime").value);
        if (!(n > 0)) throw Error("Informe segundos positivos");
        d.elapsed = Math.floor(n);
        d.start = null;
        break;
      }
      case "add": {
        const name = $("#currency").value.trim(),
          qty = Number($("#qty").value),
          manual = $("#price").value,
          price =
            manual !== ""
              ? Number(manual)
              : catalog().find(
                  (x) => x.name.toLowerCase() === name.toLowerCase(),
                )?.price;
        if (
          !name ||
          !Number.isFinite(qty) ||
          qty <= 0 ||
          !Number.isFinite(price) ||
          price < 0
        )
          throw Error("Informe currency, quantidade e cotação válida.");
        const old = d.entries.find(
          (x) => x.name === name && x.kind === kind && x.price === price,
        );
        if (old) old.qty += qty;
        else d.entries.push({ name, qty, price, kind });
        break;
      }
      case "finish":
        if (seconds(d) <= 0) throw Error("Registre o tempo do mapa.");
        s.maps.push({
          id: uid(),
          date: new Date().toISOString(),
          time: seconds(d),
          entries: structuredClone(d.entries),
          deaths: d.deaths,
          notes: d.notes,
        });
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
      case "saveMapEdit": {
        const [sid, rid] = editMap.split(":"),
          r = db.sessions
            .find((s) => s.id === sid)
            .maps.find((r) => r.id === rid),
          time = Number($("#editTime").value),
          entries = $("#editEntries")
            .value.split("\n")
            .filter((x) => x.trim())
            .map((l) => {
              const [kind, name, q, p] = l.split(";");
              return { kind, name, qty: Number(q), price: Number(p) };
            });
        if (!(time > 0) || !validEntries(entries))
          throw Error("Dados inválidos");
        r.time = time;
        r.entries = entries;
        editMap = null;
        break;
      }
      case "settings": {
        const league = $("#league").value.trim();
        if (league && !available(league))
          throw Error("Selecione uma liga válida");
        if (league && league !== db.league) {
          archive = "";
          editMap = null;
          pauseActive();
          db.active = null;
        }
        if (league) db.league = league;
        db.character = $("#character").value.trim();
        db.contact = $("#contact").value.trim();
        break;
      }
      case "goal": {
        const target = Number($("#goalTarget").value),
          current = Number($("#goalCurrent").value);
        if (!(target >= 0 && current >= 0)) throw Error("Valores inválidos");
        db.goal = { name: $("#goalName").value, target, current };
        break;
      }
      case "manualPrice": {
        const name = $("#manualName").value.trim(),
          raw = $("#manualPrice").value,
          price = Number(raw);
        if (!name || raw === "" || !Number.isFinite(price) || price < 0)
          throw Error("Preço inválido");
        if (name in Object.prototype) throw Error("Nome inválido");
        (db.manual[db.league] ??= {})[name] = { name, price };
        break;
      }

      case "refresh": {
        if (busy) return;
        const cat = $("#category")?.value,
          league = db.league;
        if (
          a.act === "refresh" &&
          Date.now() - (db.market[league]?.[cat]?.at || 0) < 3600000
        ) {
          toast("Cache ainda válido (1 hora).");
          return;
        }
        busy = true;
        render();
        try {
          const before = db;
          const data = await request(league, cat);
          if (before !== db) return;
          (db.market[league] ??= {})[cat] = {
            at: Date.now(),
            items: parseMarket(data),
          };
          if (!save()) return;
          toast("Cotações atualizadas");
          return;
        } finally {
          busy = false;
          render();
        }
        break;
      }
      case "backup":
        download("eft-backup.json", JSON.stringify(db, null, 2));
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
    if (a.act === "finish") toast("Mapa salvo");
    render();
  } catch (err) {
    toast(err.message);
    if (a.act === "refresh" || a.act === "leagues") {
      busy = false;
      render();
    }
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
syncLeagues();
setInterval(() => syncLeagues(), 60000);
