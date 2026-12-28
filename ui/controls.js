function ask(title, body, action) {
  const modal = $("#decision");
  if (modal.open) return Promise.resolve(false);
  $("#promptTitle").textContent = title;
  $("#promptBody").textContent = body;
  $("#accept").textContent = action;
  modal.returnValue = "cancel";
  return new Promise((resolve) => {
    modal.addEventListener("close", () => resolve(modal.returnValue === "ok"), {
      once: true,
    });
    modal.showModal();
  });
}
async function resetTimer() {
  const d = draft();
  if (!d) return;
  if (
    db.confirmReset !== false &&
    !(await ask(
      "Zerar cronômetro?",
      "Somente o tempo será zerado. Os registros deste mapa serão mantidos.",
      "Zerar",
    ))
  )
    return;
  if (d !== draft()) return;
  FarmTools.set(d, 0);
  if (save()) {
    paintTimer();
    if ($("#timer")) $("#timer").textContent = clock(0);
    if ($("#liveRate")) $("#liveRate").textContent = fmt(0);
  }
}
function setOptions(select, choice) {
  if (!select) return;
  const placeholder = new Option("Selecione uma liga", "");
  placeholder.disabled = true;
  placeholder.hidden = true;
  select.replaceChildren(placeholder);
  choices().forEach((x) =>
    select.add(
      new Option(
        x.id === "Standard" ? x.id : (x.name || x.id) + " · Temporária atual",
        x.id,
      ),
    ),
  );
  select.value = available(choice) ? choice : "";
}
function pendingSettings() {
  if (!$("#league")) return false;
  const changed =
    JSON.stringify(readKeys()) !== JSON.stringify(keyPrefs()) ||
    $("#league").value !== (available(db.league) ? db.league : "") ||
    $("#character").value !== db.character ||
    $("#confirmReset").checked !== (db.confirmReset !== false);
  $("#pending").textContent = changed
    ? "Alterações pendentes. Clique em Salvar para aplicar."
    : "";
  return changed;
}
async function applyLeague(value, settings = false) {
  const changing = value && value !== db.league;
  if (value && !available(value)) return updateStatus();
  if (
    !settings &&
    pendingSettings() &&
    !(await ask(
      "Descartar alterações pendentes?",
      "A troca pelo cabeçalho descartará as edições ainda não salvas em Configurações.",
      "Continuar",
    ))
  )
    return updateStatus();
  if (
    changing &&
    draft() &&
    !(await ask(
      "Pausar e preservar a sessão?",
      "A sessão de " +
        db.league +
        " ficará salva. Para retomá-la, volte à liga e abra a sessão em Estratégias.",
      "Trocar liga",
    ))
  )
    return updateStatus();
  if (value && !available(value)) return updateStatus();
  let next;
  if (settings) {
    next = readKeys();
    if (!FarmTools.validSettings(next)) {
      toast("Escolha atalhos diferentes e válidos.");
      return;
    }
    if (JSON.stringify(next) !== JSON.stringify(keyPrefs())) {
      const errors = await bindKeys(next);
      if (errors.length) {
        await bindKeys(keyPrefs());
        showKeyIssue(errors);
        return;
      }
      showKeyIssue([]);
      db.shortcuts = next;
    }
  }
  if (changing) {
    viewed = null;
    archive = "";
    editMap = null;
    pauseActive();
    db.active = null;
    db.league = value;
  }
  if (settings) {
    db.character = $("#character").value.trim();
    db.confirmReset = $("#confirmReset").checked;
  }
  if (!save()) {
    await initKeys();
    return;
  }
  render();
  if (settings) toast("Configurações salvas");
  if (changing) loadMarket();
}
function previewPrice() {
  if (!$("#currency")) return;
  const name = $("#currency").value.trim(),
    raw = $("#price").value,
    qty = Number($("#qty").value);
  const x = lookup(name);
  const price = raw !== "" ? Number(raw) : x?.price;
  $("#quotePreview").textContent = !name
    ? ""
    : price === undefined
      ? "Sem cotação. Informe o preço manual."
      : (raw !== "" ? "Manual" : x.source || "Manual") +
        " · " +
        fmt(price) +
        " D/un. · Total " +
        fmt(price * qty) +
        " D";
}
function refreshPrices() {
  const { rows, summary, running, retry } = prices.report();
  const { status, latest } = prices.report();
  $("#quoteStatus").dataset.status = status;
  $("#quoteStatus").textContent = summary;
  if ($("#lastQuote"))
    $("#lastQuote").textContent = latest
      ? "Última atualização · " + MarketView.stamp(latest)
      : "Ainda não há preços online para esta liga.";
  if ($("#currency")) {
    previewPrice();
    if (!$("#suggestions").hidden) suggest(false);
  }
  if (!$("#marketMessage")) return;
  for (const action of ["refresh", "all"])
    $('[data-act="' + action + '"]').disabled =
      running || !available(db.league) || !!retry;
  $("#marketMessage").textContent =
    summary +
    (retry ? ". Aguarde até " + retry + " para tentar novamente." : "") +
    (rows.some((r) => r.empty)
      ? ". Sem preços disponíveis para " +
        rows
          .filter((r) => r.empty)
          .map((r) => r.category)
          .join(", ") +
        ". Você pode informar preços manuais."
      : "") +
    (rows.some((r) => r.error)
      ? ". Verifique a conexão e os detalhes abaixo. Cotações anteriores foram mantidas quando disponíveis."
      : "");
  $("#support").textContent = officialContact
    ? ""
    : "Contato oficial do EFT pendente. Consulte o responsável pelo aplicativo antes da distribuição.";
  $("#diagnostics").textContent = [
    "GET /poe2/api/economy/exchange/current/overview · league=" + db.league,
    leagues.diagnostic,
    ...rows.map(
      (r) =>
        r.category +
        " · " +
        (r.empty
          ? "HTTP 200 sem preços · nova consulta permitida às " +
            new Date(r.retryAt).toLocaleTimeString("pt-BR")
          : r.error || r.response || "") +
        " · " +
        r.count +
        " itens · " +
        (r.count
          ? (r.fresh ? "válido" : "vencido") +
            " " +
            new Date(r.at).toLocaleString("pt-BR")
          : "sem dados válidos"),
    ),
  ]
    .filter(Boolean)
    .join("\n");
  $("#marketNames").innerHTML = catalog()
    .map((x) => '<option value="' + esc(x.name) + '"></option>')
    .join("");
  drawPrices();
}
