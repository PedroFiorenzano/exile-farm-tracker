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
    await click("#key0");
    await p.keyboard.press("Control+F10");
    await act("settings");
    assert.match(await p.innerText("#toast"), /diferentes/);
    await click("#key0");
    await p.keyboard.press("Alt+F7");
    await p.uncheck("#enable1");
    await act("settings");
    await p.reload();
    await tab(6);
    assert.equal(await p.innerText("#key0"), "Alt+F7");
    assert.equal(await p.isChecked("#enable1"), false);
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
    assert.equal(
      await p
        .locator(
          "#manualPrice,#manualName,#diagnostics,[data-setprice],[data-clearprice]",
        )
        .count(),
      0,
    );
    await tab(1);
    await click("[data-begin]");
    await p.fill("#currency", "Item sem preço");
    await p.fill("#price", "0.0001");
    await p.fill("#qty", "1000");
    assert.match(await p.innerText("#quotePreview"), /< 0,01 D.*0,10 D/);
    await act("add");
    assert.equal(await p.evaluate(() => draft().entries[0].price), 0.0001);
    await click("[data-remove]");
    await act("toggle");
    assert.match(await p.innerText("[data-act=toggle]"), /Pausar/);
    await act("toggle");
    await p.fill("#manualTime", "16.789");
    await act("time");
    await p.fill("#currency", "divíno");
    await p.press("#currency", "Enter");
    assert.equal(await p.inputValue("#currency"), "Divine Orb");
    await p.press("#qty", "Enter");
    await p.fill("#currency", "Divine Orb");
    await act("add");
    assert.equal(await p.locator("[data-count]").count(), 1);
    await p.fill("[data-count]", "3");
    await p.press("[data-count]", "Tab");
    await act("finish");
    await p.fill("#currency", "rascunho");
    await act("toggle");
    await click('[data-slot="0"]');
    assert.ok(await p.isDisabled('[data-slot="2"]'));
    await p.fill('[data-field="deaths"]', "2");
    await p.fill('[data-field="notes"]', "nota");
    await p.fill('[data-field="time"]', "25.5");
    await p.fill('[data-field="qty"]', "4");
    await act("backActive");
    assert.equal(await p.inputValue("#currency"), "rascunho");
    await click('[data-slot="0"]');
    await act("saveMapEdit");
    const last = (await db()).sessions.at(-1);
    assert.deepEqual(
      [
        last.maps[0].timeMs,
        last.maps[0].notes,
        last.maps[0].deaths,
        last.maps[0].entries[0].qty,
      ],
      [25500, "nota", 2, 4],
    );
    assert.ok((await db()).drafts[last.id].start);
    await act("toggle");
    console.log(
      "OK captura, conflito, atalhos desativados, edição e rascunhos",
    );
    const old = await db();
    await require("./version.cjs")(p, tab, act, click);
    await p.evaluate((value) => {
      db = value;
      save();
      render();
    }, old);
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
    assert.doesNotMatch(await p.innerText("#main"), /Item sem preço/);
    await tab(3);
    assert.equal(await p.locator("[data-mapedit]").count(), 0);
    await p.selectOption("#archive", "old");
    assert.equal(await p.locator("[data-mapedit]").count(), 2);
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
    await p.clock.install();
    await p.reload();
    await p.waitForSelector("#headerLeague");
    await p.evaluate(() => {
      window.calls = [];
      window.__TAURI__.core.invoke = async (cmd, args) => {
        if (cmd === "leagues")
          return {
            status: 200,
            items: [{ id: db.league }, { id: "Standard" }],
          };
        if (cmd === "market") {
          calls.push(args);
          return { status: 304, etag: "test" };
        }
      };
      db.market[db.league] = Object.fromEntries(
        categories.map((c) => [
          c,
          {
            at: Date.now(),
            etag: "test",
            items: [{ name: "Teste", id: "fixture", price: 1 }],
          },
        ]),
      );
      save();
    });
    await p.clock.fastForward(1800000);
    assert.equal(await p.evaluate(() => calls.length), 0);
    await p.clock.fastForward(1860000);
    await p.clock.runFor(16000);
    assert.equal(await p.evaluate(() => calls.length), 15);
    assert.ok(
      await p.evaluate(() =>
        calls.every((x) => x.etag === "test" && x.league === db.league),
      ),
    );
    assert.deepEqual(await p.evaluate(() => db.sessions), good.sessions);
    await p.clock.fastForward(120000);
    assert.equal(await p.evaluate(() => calls.length), 15);
    console.log(
      "OK relógio controlado, expiração, revalidação periódica e histórico",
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
