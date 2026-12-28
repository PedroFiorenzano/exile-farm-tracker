const keyPrefs = () =>
  db.shortcuts ?? FarmTools.defaults.map((key) => ({ enabled: true, key }));
let keyIssue = "",
  capturing = false,
  keyQueue = Promise.resolve();
function shortcutPanel() {
  return (
    "<h3>Atalhos globais</h3>" +
    keyPrefs()
      .map(
        ({ enabled, key }, i) =>
          '<div class="row"><label class="grow"><input id="enable' +
          i +
          '" type="checkbox" ' +
          (enabled ? "checked" : "") +
          "> " +
          (i ? "Zerar cronômetro" : "Iniciar, pausar e retomar") +
          '</label><button type="button" title="Clique para capturar uma combinação" id="key' +
          i +
          '" data-capture="' +
          i +
          '">' +
          esc(key) +
          "</button></div>",
      )
      .join("") +
    '<small>Clique na combinação e pressione as teclas desejadas. Salve para aplicar.</small><p class="pending" id="keyIssue">' +
    esc(keyIssue) +
    "</p>"
  );
}
function readKeys() {
  return [0, 1].map((i) => ({
    enabled: $("#enable" + i).checked,
    key: $("#key" + i).textContent,
  }));
}
function bindKeys(keys) {
  const core = window.__TAURI__?.core;
  if (!core?.Channel) return Promise.resolve([]);
  const channel = new core.Channel();
  channel.onmessage = ([i, ms]) => {
    if (
      Updates.installing ||
      store.blocked ||
      capturing ||
      $("#decision").open ||
      $("#capture").open ||
      !draft()
    )
      return;
    if (i === 0) toggleTimer(ms);
    if (i === 1) resetTimer();
  };
  keyQueue = keyQueue
    .then(() =>
      core.invoke("configure_keys", {
        keys: keys.map((x) => (x.enabled ? x.key : null)),
        events: channel,
      }),
    )
    .catch((e) => [String(e)]);
  return keyQueue;
}
function showKeyIssue(errors) {
  keyIssue = errors.join(" ");
  if ($("#keyIssue")) $("#keyIssue").textContent = keyIssue;
  if (keyIssue) toast(keyIssue);
}
async function initKeys() {
  if (!store.blocked) showKeyIssue(await bindKeys(keyPrefs()));
}
async function captureKey(i) {
  if (capturing) return;
  capturing = true;
  const button = $("#key" + i),
    modal = $("#capture");
  modal.showModal();
  $("#captureHint").textContent = "Preparando captura…";
  const ready = bindKeys([{ enabled: false }, { enabled: false }]);
  const closed = new Promise((resolve) =>
    modal.addEventListener("close", resolve, { once: true }),
  );
  function record(e) {
    if (e.key === "Escape") return;
    e.preventDefault();
    if (e.repeat || e.metaKey || ["Control", "Shift", "Alt"].includes(e.key))
      return;
    const k = [
      e.ctrlKey && "Ctrl",
      e.altKey && "Alt",
      e.shiftKey && "Shift",
      e.code.replace(/^(Key|Digit)/, ""),
    ]
      .filter(Boolean)
      .join("+");
    if (!FarmTools.validKey(k)) {
      $("#captureHint").textContent =
        "Use F1–F24 ou combine Ctrl, Alt ou Shift com letra ou número.";
      return;
    }
    button.textContent = k;
    modal.close();
  }
  const errors = await ready;
  if (errors.length) {
    showKeyIssue(errors);
    modal.close();
  }
  $("#captureHint").textContent = "Pressione a combinação. Esc cancela.";
  modal.addEventListener("keydown", record);
  await closed;
  modal.removeEventListener("keydown", record);
  await initKeys();
  capturing = false;
  pendingSettings();
}
function toggleTimer(at = Date.now()) {
  const d = draft();
  if (!d) return;
  FarmTools.toggle(d, at);
  if (save()) paintTimer();
}
function paintTimer() {
  const d = draft(),
    button = $('[data-act="toggle"]');
  if (!button || !d) return;
  const running = d.start != null,
    paused = FarmTools.elapsed(d) > 0;
  button.textContent = running
    ? "Ⅱ Pausar"
    : paused
      ? "▶ Retomar"
      : "▶ Iniciar";
  button.className =
    "grow " + (running ? "pauseTimer" : paused ? "resumeTimer" : "start");
  $("#timer").textContent = clock(seconds(d));
}
