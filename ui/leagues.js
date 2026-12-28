function createLeagueService(invoke, storage, now = () => Date.now()) {
  const key = "eft-leagues-v1",
    hour = 3600000;
  let diagnostic = "",
    cache = {},
    pending = false,
    message = "",
    failed = false;
  function initialize(legacy) {
    try {
      const saved = JSON.parse(storage.getItem(key));
      if (saved?.failed && !saved.items && Number.isFinite(saved.next)) {
        cache = saved;
        failed = true;
      } else if (
        saved &&
        DataEFT.leagues(saved.items) &&
        Number.isFinite(saved.at) &&
        saved.at <= now() &&
        Number.isFinite(saved.next) &&
        typeof saved.etag === "string"
      ) {
        cache = saved;
        failed = !!saved.failed;
      } else if (DataEFT.leagues(legacy.leagues)) {
        cache = {
          items: legacy.leagues,
          at: legacy.leaguesAt || 0,
          next: 0,
          etag: "",
        };
      }
    } catch {
      message = "Não foi possível ler o cache de ligas.";
    }
  }
  async function update() {
    if (pending || now() < cache.next) return false;
    pending = true;
    let next = now() + 600000;
    try {
      const result = await invoke("leagues", {
        etag: cache.etag || null,
      });
      const retry = Number(result.retry);
      if (result.retry)
        next = Math.max(
          next,
          Number.isFinite(retry)
            ? now() + retry * 1000
            : Date.parse(result.retry) || 0,
        );
      const items = result.status === 304 ? cache.items : result.items;
      if (
        result.noStore ||
        ![200, 304].includes(result.status) ||
        !DataEFT.leagues(items)
      )
        throw Error("HTTP " + result.status + " · lista inválida");
      const at = now();
      cache = {
        at,
        items,
        etag: result.etag || (result.status === 304 ? cache.etag : ""),
        next: Math.max(next, at + hour, at + (result.maxAge || 0) * 1000),
      };
      failed = false;
      diagnostic = "";
    } catch (err) {
      diagnostic = String(err);
      failed = true;
      cache = { ...cache, next, failed: true };
    } finally {
      pending = false;
    }
    message = "";
    try {
      storage.setItem(key, JSON.stringify(cache));
    } catch {
      message = "Falha ao gravar cache de ligas.";
    }
    return true;
  }
  return {
    initialize,
    update,
    get diagnostic() {
      return diagnostic;
    },
    get items() {
      return cache.items || [];
    },
    get status() {
      if (failed)
        return (
          (cache.items
            ? "API indisponível. Usando a última lista válida."
            : "Ligas indisponíveis. Tente novamente mais tarde.") +
          " " +
          message
        );
      return message || (!cache.items ? "Consultando ligas…" : "");
    },
  };
}
if (typeof module !== "undefined") module.exports = createLeagueService;
