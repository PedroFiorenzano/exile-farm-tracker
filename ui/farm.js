const FarmTools = (() => {
  const defaults = ["Ctrl+F9", "Ctrl+F10"];
  const validKey = (k) =>
    typeof k === "string" &&
    /^(?:Ctrl\+)?(?:Alt\+)?(?:Shift\+)?(?:F(?:[1-9]|1\d|2[0-4])|[A-Z0-9])$/.test(
      k,
    ) &&
    (k.includes("+") || (k.startsWith("F") && k.length > 1));
  function validSettings(keys) {
    return (
      Array.isArray(keys) &&
      keys.length === 2 &&
      keys.every(
        (x) => x && typeof x.enabled === "boolean" && validKey(x.key),
      ) &&
      (!keys.every((x) => x.enabled) || keys[0].key !== keys[1].key)
    );
  }
  function elapsed(d, at = Date.now()) {
    return (
      (d.elapsedMs ?? Math.round(d.elapsed * 1000)) +
      (d.start == null ? 0 : Math.max(0, at - d.start))
    );
  }
  function set(d, ms) {
    d.elapsedMs = ms;
    d.elapsed = ms / 1000;
    d.start = null;
  }
  function toggle(d, at = Date.now()) {
    if (d.start == null) d.start = at;
    else set(d, elapsed(d, at));
  }
  function normalize(s) {
    return s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
  }
  const aliases = {
    "Divine Orb": "orbe divino divina divine",
    "Exalted Orb": "orbe exaltado ex exalt",
    "Chaos Orb": "orbe do caos caos",
    "Orb of Alchemy": "orbe da alquimia",
    "Orb of Transmutation": "orbe da transmutação",
    "Orb of Augmentation": "orbe da ampliação aumento",
    "Regal Orb": "orbe real régio",
    "Orb of Chance": "orbe da chance",
    "Vaal Orb": "orbe vaal",
    "Mirror of Kalandra": "espelho de kalandra",
    "Orb of Annulment": "orbe de anulação",
    "Orb of Fusing": "orbe de fusão",
    "Orb of Regret": "orbe do arrependimento",
  };
  function search(items, term) {
    const words = normalize(term).split(/\s+/);
    return items
      .filter((i) => {
        const t = normalize(i.name + " " + (aliases[i.name] || ""));
        return words.every((w) => t.includes(w));
      })
      .sort(
        (a, b) =>
          Number(normalize(b.name).startsWith(words[0])) -
          Number(normalize(a.name).startsWith(words[0])),
      );
  }
  function icon(url) {
    return typeof url === "string" &&
      /^https:\/\/assets\.poe\.ninja\/poe2\/items\/[\w./-]+\.(webp|png)$/i.test(
        url,
      ) &&
      !url.includes("..")
      ? url
      : "";
  }
  return {
    defaults,
    validKey,
    validSettings,
    elapsed,
    set,
    toggle,
    normalize,
    search,
    icon,
  };
})();
if (typeof module !== "undefined") module.exports = FarmTools;
