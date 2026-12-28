const editDrafts = new Map(),
  forms = new Map();
let viewed = null,
  suggestions = [],
  cursor = 0;
function selectedMap() {
  const s = session();
  return s?.maps.find((x) => s.id + ":" + x.id === viewed);
}
function formKey() {
  return db.active + ":" + kind;
}
function rememberForm() {
  if (!$("#currency")) return;
  forms.set(
    formKey(),
    Object.fromEntries(
      ["currency", "qty", "price", "manualTime"].map((id) => [
        id,
        $("#" + id)?.value || "",
      ]),
    ),
  );
}
function restoreForm() {
  if (!$("#currency")) return;
  for (const [id, value] of Object.entries(forms.get(formKey()) || {}))
    if ($("#" + id)) $("#" + id).value = value;
  previewPrice();
}
function clearInputs() {
  for (const k of ["loot", "cost"]) forms.delete(db.active + ":" + k);
}
function iconTag(image) {
  const src = FarmTools.icon(image);
  return src
    ? '<img class="itemIcon" alt="" loading="lazy" referrerpolicy="no-referrer" src="' +
        esc(src) +
        '">'
    : "";
}
function pick(i) {
  const x = suggestions[i];
  if (!x) return;
  $("#currency").value = x.name;
  $("#price").value = "";
  $("#suggestions").hidden = true;
  $("#qty").focus();
  $("#qty").select();
  previewPrice();
  rememberForm();
}
function suggest(reset = true) {
  const field = $("#currency"),
    list = $("#suggestions");
  if (!field || document.activeElement !== field) return;
  if (reset) cursor = 0;
  suggestions = FarmTools.search(catalog(), field.value).slice(0, 10);
  cursor = Math.min(cursor, Math.max(0, suggestions.length - 1));
  list.hidden = !suggestions.length;
  list.innerHTML = suggestions
    .map(
      (x, i) =>
        '<button type="button" data-pick="' +
        i +
        '" class="' +
        (cursor === i ? "chosen" : "") +
        '">' +
        iconTag(x.image) +
        esc(x.name) +
        " <small>" +
        fmt(x.price) +
        " D</small></button>",
    )
    .join("");
  list.querySelector(".chosen")?.scrollIntoView({ block: "nearest" });
}
document.addEventListener("focusin", (e) => {
  if (e.target.id === "currency") suggest();
  else if ($("#suggestions") && !e.target.closest("#suggestions"))
    $("#suggestions").hidden = true;
});
document.addEventListener("pointerdown", (e) => {
  if (!e.target.closest(".lookup") && $("#suggestions"))
    $("#suggestions").hidden = true;
});
document.addEventListener("keydown", (e) => {
  const id = e.target.id;
  if (id === "currency") {
    if (e.key === "Escape") {
      $("#suggestions").hidden = true;
      return;
    }
    if (["ArrowUp", "ArrowDown"].includes(e.key)) {
      e.preventDefault();
      cursor =
        (cursor + (e.key === "ArrowUp" ? -1 : 1) + suggestions.length) %
        (suggestions.length || 1);
      suggest(false);
      return;
    }
    if (e.key === "Enter" && !e.repeat) {
      e.preventDefault();
      if (!$("#suggestions").hidden && suggestions[cursor]) pick(cursor);
      else {
        $("#qty").focus();
        $("#qty").select();
      }
    }
  } else if (["qty", "price"].includes(id) && e.key === "Enter" && !e.repeat) {
    e.preventDefault();
    if (id === "qty" && !$("#price").value && !lookup($("#currency").value))
      $("#price").focus();
    else $('[data-act="add"]').click();
  }
});
function lookup(name) {
  return catalog().find(
    (x) => FarmTools.normalize(x.name) === FarmTools.normalize(name),
  );
}
function entryLine(e, i) {
  return line(
    iconTag(e.image) +
      esc(e.name) +
      "<br><small>" +
      e.qty.toLocaleString("pt-BR",{maximumFractionDigits:8}) +
      " × " +
      fmt(e.price) +
      " D/un. · " +
      esc(MarketView.provenance(e)) +
      "</small>",
    '<input aria-label="Quantidade de ' +
      esc(e.name) +
      '" class="entryQty" type="number" step="any" min="0" data-count="' +
      i +
      '" value="' +
      e.qty +
      '"> ' +
      fmt(e.qty * e.price) +
      ' D <button data-remove="' +
      i +
      '" title="Remover">×</button>',
  );
}
function slotButtons(s) {
  return Array.from({ length: s.target }, (_, i) => {
    const record = s.maps[i],
      active = i === s.maps.length,
      selected = record ? selectedMap() === record : active && !selectedMap();
    const state = record ? "Concluído" : active ? "Ativo" : "Pendente";
    return (
      '<button title="Mapa ' +
      (i + 1) +
      " · " +
      state +
      '" class="slot ' +
      (record ? "done" : active ? "current" : "future") +
      (selected ? " selected" : "") +
      '" data-slot="' +
      i +
      '" ' +
      (!active && !record ? "disabled" : "") +
      ">" +
      (i + 1) +
      (record ? " ✓" : "") +
      "</button>"
    );
  }).join("");
}
const originalEntries = new WeakMap();
function editing(key) {
  if (!editDrafts.has(key)) {
    const [sid, rid] = key.split(":");
    const r = db.sessions
      .find((x) => x.id === sid)
      ?.maps.find((x) => x.id === rid);
    if (!r) return;
    const copy = structuredClone(r);
    copy.entries.forEach((entry, i) =>
      originalEntries.set(entry, r.entries[i]),
    );
    editDrafts.set(key, copy);
  }
  return editDrafts.get(key);
}
function editor(key) {
  const r = editing(key);
  if (!r) return "";
  const input = (prop, label, value, i, type = "number") =>
    "<label>" +
    label +
    '<input type="' +
    type +
    '" step="any" data-field="' +
    prop +
    '" ' +
    (i === undefined ? "" : 'data-index="' + i + '"') +
    ' value="' +
    esc(value) +
    '"></label>';
  return (
    '<div class="panel" id="mapEditor" data-editor="' +
    esc(key) +
    '"><h3>Editar mapa concluído</h3><div class="row">' +
    input("time", "Tempo em segundos", r.time) +
    input("deaths", "Mortes", r.deaths) +
    '</div><label>Observações<textarea data-field="notes">' +
    esc(r.notes) +
    "</textarea></label><h3>Investimentos e drops</h3>" +
    r.entries
      .map(
        (e, i) =>
          '<div class="row editRow"><select aria-label="Tipo" data-field="kind" data-index="' +
          i +
          '"><option value="cost">Investimento</option><option value="loot" ' +
          (e.kind === "loot" ? "selected" : "") +
          ">Drop</option></select>" +
          input("name", "Item", e.name, i, "text") +
          input("qty", "Quantidade", e.qty, i) +
          input("price", "Divine/un.", e.price, i) +
          "<small>" +
          esc(MarketView.provenance(e)) +
          "</small>" +
          '<button data-erase="' +
          i +
          '">Remover</button></div>',
      )
      .join("") +
    '<div class="row"><button data-act="append">Adicionar registro</button><button class="goldbtn" data-act="saveMapEdit">Salvar edição</button><button data-act="discardEdit">Descartar</button></div></div>'
  );
}
function editField(el) {
  const r = editing($("#mapEditor").dataset.editor),
    { index, field } = el.dataset;
  const item = index === undefined ? r : r.entries[+index];
  item[field] =
    el.type === "number" ? (el.value === "" ? "" : Number(el.value)) : el.value;
}
function editorAction(a) {
  const key = $("#mapEditor").dataset.editor;
  const r = editing(key);
  if (a.erase !== undefined) r.entries.splice(+a.erase, 1);
  if (a.act === "append")
    r.entries.push({ kind: "loot", name: "", qty: 1, price: "" });
  if (a.act === "saveMapEdit") {
    if (
      !Number.isFinite(r.time) ||
      r.time < 0.001 ||
      !Number.isInteger(r.deaths) ||
      r.deaths < 0 ||
      !validEntries(r.entries)
    )
      throw Error("Confira tempo, mortes, nomes, quantidades e preços.");
    const [sid, rid] = key.split(":");
    const original = db.sessions
      .find((x) => x.id === sid)
      .maps.find((x) => x.id === rid);
    r.timeMs = Math.round(r.time * 1000);
    r.time = r.timeMs / 1000;
    const updated = structuredClone(r);
    r.entries.forEach((entry, i) => {
      const previous = originalEntries.get(entry);
      if (
        !previous ||
        previous.price !== entry.price ||
        previous.name !== entry.name
      ) {
        updated.entries[i].priceOrigin = "edited";
        updated.entries[i].quotedAt = Date.now();
        if (previous?.name !== entry.name) delete updated.entries[i].image;
      }
    });
    Object.assign(original, updated);
    if (!save(true)) return;
    toast("Mapa atualizado");
  }
  if (["discardEdit", "saveMapEdit"].includes(a.act)) {
    editDrafts.delete(key);
    editMap = null;
    viewed = null;
  }
  render();
}
