function openDatabase(key, fresh) {
  let current,
    db,
    blocked = false,
    unreadable = false;
  function decode(raw) {
    const x = JSON.parse(raw);
    if (!DataEFT.validate(x)) throw Error("Estrutura inválida");
    return x;
  }
  try {
    current = localStorage.getItem(key);
    if (current === null) db = fresh();
    else {
      const stored = JSON.parse(current);
      if (!DataEFT.validate(stored)) {
        // Only disposable market caches may be repaired. Preserve the exact original first.
        if (!DataEFT.validate({ ...stored, market: {} }))
          throw Error("Dados inválidos");
        const clean = Object.create(null);
        for (const [league, entries] of Object.entries(stored.market || {})) {
          for (const [type, c] of Object.entries(entries || {})) {
            if (DataEFT.validMarket({ [league]: { [type]: c } }))
              (clean[league] ??= Object.create(null))[type] = c;
          }
        }
        localStorage.setItem(key + "-corrupt-" + Date.now(), current);
        stored.market = clean;
      }
      stored.contact = "";
      db = stored;
    }
  } catch {
    blocked = true;
    unreadable = current === undefined;
    db = fresh();
  }
  let snapshot = JSON.stringify(db);
  function commit(candidate, replace = false) {
    if (unreadable || (blocked && !replace))
      throw Error("Armazenamento protegido. Recupere o backup.");
    if (!DataEFT.validate(candidate))
      throw Error("Dados inválidos. Alteração cancelada.");
    const raw = JSON.stringify(candidate);
    if (current === raw) return;
    if (localStorage.getItem(key) !== current)
      throw Error("Dados alterados em outra janela. Reabra o EFT.");
    if (current !== null) {
      if (blocked)
        localStorage.setItem(key + "-corrupt-" + Date.now(), current);
      else if (replace || !localStorage.getItem(key + "-previous"))
        localStorage.setItem(key + "-previous", current);
    }
    localStorage.setItem(key, raw);
    current = snapshot = raw;
    blocked = false;
  }
  return {
    db,
    commit,
    decode,
    rollback: () => JSON.parse(snapshot),
    get blocked() {
      return blocked;
    },
    get raw() {
      return current;
    },
  };
}
