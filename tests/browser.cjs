const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  path = require("node:path");
async function run() {
  const browser = await chromium.launch(
    process.platform === "win32" ? { channel: "msedge" } : {},
  );
  try {
    const p = await browser.newPage({
      viewport: { width: 1440, height: 1000 },
    });
    p.setDefaultTimeout(4000);
    const errors = [];
    p.on("pageerror", (e) => {
      console.error(e);
      errors.push(e.message);
    });
    p.on("dialog", (d) => d.accept());
    await p.route("https://eft.test/**", (route) =>
      route.fulfill({
        path: path.resolve(
          __dirname,
          "../ui",
          new URL(route.request().url()).pathname.slice(1) || "index.html",
        ),
      }),
    );
    await p.addInitScript(() => {
      window.__TAURI__ = {
        core: {
          invoke: async (cmd) => {
            if (cmd === "leagues")
              return {
                status: 200,
                items: [
                  { id: "old", name: "Liga Nova" },
                  { id: "HC old" },
                  { id: "Standard" },
                  { id: "Early Access" },
                ],
                etag: "test",
              };
            if (cmd === "contact_configured") return false;
            throw Error("offline");
          },
        },
      };
    });
    const click = (s) => p.locator(s).first().click(),
      tab = (i) => click('[data-page="' + i + '"]'),
      act = (a) => click('[data-act="' + a + '"]');
    const db = () =>
      p.evaluate(() => JSON.parse(localStorage.getItem("eft-v1")));
    await p.goto("https://eft.test/");
    await tab(6);
    assert.equal(await p.inputValue("#league"), "");
    assert.match(await p.innerText("#league"), /Liga Nova · Temporária atual/);
    await p.selectOption("#league", "old");
    await act("settings");
    await tab(1);
    await p.fill("#stName", "Ritual + Abismo");
    for (const name of ["Ritual", "Abismo"])
      await p.check('[value="' + name + '"]');
    await p.fill("#stTarget", "1");
    await p.fill("#stPreset", "Tablet;1;2;10");
    await act("saveStrategy");
    await p
      .locator(".line")
      .filter({ hasText: "Ritual + Abismo" })
      .locator("[data-begin]")
      .click();
    await p.fill("#manualTime", "360");
    await act("time");
    await p.fill("#currency", "Divine Orb");
    await p.fill("#qty", "2");
    await act("add");
    await act("finish");
    await tab(0);
    for (let i = 0; i < 2; i++) {
      assert.match(await p.innerText("#main"), /18,00 D\/h/);
      await p.reload();
    }
    await p.setViewportSize({ width: 390, height: 844 });
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    console.log("OK cadastro, rateio, mapa, persistência, largura móvel");
    await tab(4);
    await p.fill("#manualName", "Item");
    await p.fill("#manualPrice", "0.0001");
    await act("manualPrice");
    assert.match(await p.innerText("#main"), /0,0001 D/);
    await tab(1);
    await click("[data-begin]");
    const old = await db();
    await p.evaluate(async () => {
      const real = Date.now;
      Date.now = () => real() + 3600001;
      window.__TAURI__.core.invoke = async () => ({
        status: 200,
        items: [{ id: "season" }],
      });
      await syncLeagues();
      Date.now = real;
    });
    assert.deepEqual(await db(), old);
    assert.match(await p.innerText("#marketStatus"), /encerrada/);
    await tab(1);
    assert.ok(await p.locator("[data-begin]").first().isDisabled());
    await tab(6);
    assert.doesNotMatch(await p.innerText("#league"), /old/);
    await p.selectOption("#league", "season");
    await act("settings");
    await click("#accept");
    assert.equal((await db()).sessions.at(-1).league, "old");
    await tab(4);
    assert.doesNotMatch(await p.innerText("#main"), /0,0001 D/);
    await tab(3);
    assert.equal(await p.locator("[data-mapedit]").count(), 0);
    await p.selectOption("#archive", "old");
    assert.equal(await p.locator("[data-mapedit]").count(), 1);
    await p.fill("#filter", "ausente");
    assert.equal(await p.locator("[data-mapedit]").count(), 0);
    console.log(
      "OK liga encerrada, sessão preservada, histórico, preços isolados",
    );
    await tab(6);
    const good = await db();
    await p.setInputFiles("#file", {
      name: "invalid.json",
      mimeType: "application/json",
      buffer: Buffer.from(
        JSON.stringify({ ...good, manual: { old: { item: {} } } }),
      ),
    });
    await p.waitForFunction(
      () => document.querySelector("#toast").textContent === "Arquivo inválido",
    );
    assert.deepEqual(await db(), good);
    await p.evaluate(() => {
      Storage.prototype.setItem = () => {
        throw Error("Quota");
      };
    });
    await p.fill("#character", "Falha");
    await act("settings");
    assert.match(await p.innerText("#toast"), /Falha ao salvar/);
    assert.equal(await p.inputValue("#character"), good.character);
    assert.deepEqual(await db(), good);
    await p.reload();
    await p.evaluate(() => localStorage.setItem("eft-v1", "{"));
    await p.reload();
    assert.match(await p.innerText("#main"), /Recuperação/);
    assert.equal(await p.evaluate(() => localStorage.getItem("eft-v1")), "{");
    await p.setInputFiles("#file", {
      name: "valid.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(good)),
    });
    await click("#accept");
    await p.waitForSelector("#league");
    assert.deepEqual(await db(), good);
    assert.ok(
      await p.evaluate(() =>
        Object.keys(localStorage).some(
          (k) =>
            k.startsWith("eft-v1-corrupt-") && localStorage.getItem(k) === "{",
        ),
      ),
    );

    await p.evaluate(() => {
      const x = JSON.parse(localStorage.getItem("eft-v1"));
      x.contact = "legacy";
      x.market[x.league] = { Currency: { at: Date.now(), items: [{}] } };
      localStorage.setItem("eft-v1", JSON.stringify(x));
    });
    await p.reload();
    await p.waitForSelector("#headerLeague");
    assert.equal(await p.evaluate(() => db.contact), "");
    assert.equal(await p.evaluate(() => prices.report().rows[0].fresh), false);
    assert.deepEqual(await p.evaluate(() => db.sessions), good.sessions);
    assert.ok(
      await p.evaluate(() =>
        Object.keys(localStorage).some(
          (k) =>
            k.startsWith("eft-v1-corrupt-") &&
            localStorage.getItem(k).includes("legacy"),
        ),
      ),
    );
    assert.deepEqual(errors, []);
    console.log("OK importação, falha de gravação, proteção e recuperação");
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
