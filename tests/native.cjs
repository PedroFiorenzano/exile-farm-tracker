const { chromium } = require("playwright"),
  fs = require("fs"),
  path = require("path"),
  os = require("os"),
  assert = require("assert/strict"),
  { spawn } = require("child_process");
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "eft-native-"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function launch(test) {
  const file = path.join(profile, "EBWebView", "DevToolsActivePort");
  if (fs.existsSync(file)) fs.unlinkSync(file);
  const exe = path.resolve("src-tauri/target/release/exile-farm-tracker.exe");
  const proc = spawn(exe, [], {
    windowsHide: true,
    env: {
      ...process.env,
      WEBVIEW2_USER_DATA_FOLDER: profile,
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:
        "--remote-debugging-port=0 --remote-debugging-address=127.0.0.1",
    },
  });
  let browser;
  try {
    for (let i = 0; i < 100 && !fs.existsSync(file); i++) await sleep(100);
    if (!fs.existsSync(file))
      throw Error(
        "Perfil isolado indisponível " +
          profile +
          " " +
          fs.readdirSync(profile),
      );
    const port = fs.readFileSync(file, "utf8").split("\n")[0].trim();
    browser = await chromium.connectOverCDP("http://127.0.0.1:" + port);
    const ctx = browser.contexts()[0],
      p = ctx.pages()[0] || (await ctx.waitForEvent("page"));
    p.setDefaultTimeout(12000);
    p.on("pageerror", (e) => console.error("WebView", e.message));
    await p.waitForSelector("#nav button");
    await test(p, proc.pid);
  } finally {
    await browser?.close();
    if (proc.exitCode === null) {
      const quit = new Promise((r) => proc.once("exit", r));
      proc.kill();
      await quit;
    }
    await sleep(1200);
  }
}
async function test() {
  let season,
    exalted,
    custom = false;
  const waitMarket = async (p) => {
    await p.waitForFunction(
      () => !prices.report().running && !!db.league,
      null,
      { timeout: 95000 },
    );
    console.log(
      await p.evaluate(() => ({
        league: db.league,
        items: catalog().length,
        summary: prices.report().summary,
        details: prices
          .report()
          .rows.map((r) => r.category + " " + (r.error || r.count)),
      })),
    );
  };
  await launch(async (p, pid) => {
    await p.waitForFunction(
      () => document.querySelector("#headerLeague").options.length >= 3,
    );
    const ids = await p
      .locator("#headerLeague option")
      .evaluateAll((xs) => xs.map((x) => x.value));
    assert.equal(ids.length, 3);
    season = ids[1];
    assert.equal(ids[2], "Standard");
    console.log("Ligas", ids);
    await p.click('[data-page="6"]');
    assert.equal(await p.locator("#contact").count(), 0);
    custom = await p.evaluate(async () => {
      await keyQueue;
      return !!keyIssue;
    });
    if (custom) {
      console.log(
        "Atalhos ocupados. Validando configuração de Ctrl+F6 e Ctrl+F7 no perfil isolado.",
      );
      for (const [i, k] of ["F6", "F7"].entries()) {
        await p.click("#key" + i);
        await p.waitForFunction(() =>
          document
            .querySelector("#captureHint")
            .textContent.startsWith("Pressione"),
        );
        await p.keyboard.press("Control+" + k);
        await p.waitForFunction(() => !capturing);
      }
    }
    await p.selectOption("#league", season);
    assert.match(await p.innerText("#pending"), /pendentes/);
    assert.equal(await p.inputValue("#headerLeague"), "");
    await p.click("[data-act=settings]");
    await p.waitForFunction(() => !!db.league);
    await waitMarket(p);
    assert.equal(await p.inputValue("#headerLeague"), season);
    await p.click('[data-page="1"]');
    assert.equal(await p.inputValue("#stTarget"), "10");
    await p.locator("[data-session-size]").first().selectOption("5");
    await p.locator("[data-begin]").first().click();
    assert.equal(await p.locator("[data-slot]").count(), 5);
    assert.equal(
      await p.evaluate(async () => {
        await keyQueue;
        return keyIssue;
      }),
      "",
    );
    await p.fill("#currency", "orbe exaltado");
    await p.press("#currency", "Enter");
    assert.equal(await p.inputValue("#currency"), "Exalted Orb");
    await p.fill("#qty", "2");
    exalted = await p.evaluate(
      () => catalog().find((x) => x.id === "exalted").price,
    );
    assert.ok(exalted > 0);
    assert.match(await p.innerText("#quotePreview"), /PoE.ninja/);
    await p.click("[data-act=add]");
    await p.fill("#manualTime", "360");
    await p.click("[data-act=time]");
    await p.click("[data-act=reset]");
    await p.click("#decision [value=cancel]");
    assert.equal(await p.innerText("#timer"), "00:06:00");
    await p.click("[data-act=reset]");
    await p.click("#accept");
    await p.waitForFunction(
      () => document.querySelector("#timer").textContent === "00:00:00",
    );
    assert.equal(await p.innerText("#timer"), "00:00:00");
    assert.equal(await p.evaluate(() => draft().entries[0].price), exalted);
    await p.click('[data-page="0"]');
    assert.equal(await p.locator("#timer,#currency").count(), 0);
    await p.click('#main [data-page="2"]');
    await p.fill("#manualTime", "50.375");
    await p.click("[data-act=time]");
    await p.click("[data-act=finish]");
    await p.fill("#mapNotes", "rascunho");
    await p.fill("#currency", "teste");
    await p.click('[data-slot="0"]');
    await p.fill("[data-field=notes]", "editado");
    await new Promise((resolve, reject) => {
      const child = spawn(
        "powershell.exe",
        [
          "-NoProfile",
          "-File",
          path.resolve("tests/foreground.ps1"),
          String(pid),
          String(custom ? 117 : 120),
        ],
        { windowsHide: true, stdio: "inherit" },
      );
      child.on("exit", (code) =>
        code ? reject(Error("Janela externa " + code)) : resolve(),
      );
    });
    console.log(
      "Atalhos",
      await p.evaluate(() => [
        keyIssue,
        draft().elapsedMs,
        draft().start,
        document.querySelector("#decision").open,
      ]),
    );
    await p.waitForSelector("#decision[open]");
    const elapsed = await p.evaluate(() => draft().elapsedMs);
    assert.ok(elapsed >= 900 && elapsed < 4000);
    assert.equal(await p.evaluate(() => draft().start), null);
    await p.click("#accept");
    await p.waitForFunction(() => draft().elapsedMs === 0);
    assert.equal(await p.inputValue("[data-field=notes]"), "editado");
    await p.click("[data-act=saveMapEdit]");
    assert.equal(await p.inputValue("#currency"), "teste");
    assert.equal(await p.inputValue("#mapNotes"), "rascunho");
    assert.equal(await p.evaluate(() => session().maps[0].timeMs), 50375);
    assert.equal(
      await p.evaluate(() => session().maps[0].entries[0].price),
      exalted,
    );
    console.log("OK atalhos globais sem foco, mapa anterior e rascunho");
    const before = await p.evaluate(() => ({
      map: session().maps[0],
      profit: EFT.stats(rows()).net,
    }));
    assert.equal(before.map.entries[0].priceOrigin, "automatic");
    assert.ok(before.map.entries[0].quotedAt > 0);
    await p.click('[data-page="4"]');
    assert.match(await p.innerText("#lastQuote"), /Última atualização/);
    await p.fill("#marketSearch", "exaltado");
    await p.selectOption("#marketCategory", "Currency");
    await p.selectOption("#sortMarket", "desc");
    assert.equal(
      await p
        .locator(
          "#manualPrice,#manualName,#diagnostics,[data-setprice],[data-clearprice]",
        )
        .count(),
      0,
    );
    assert.match(await p.innerText("#priceList"), /Exalted Orb/);
    assert.equal(
      await p.locator("#marketCategory option").count(),
      1 +
        (await p.evaluate(
          () => MarketView.availableCategories(catalog()).length,
        )),
    );
    assert.equal(await p.evaluate(() => lookup("Exalted Orb").price), exalted);
    await p.click("[data-act=all]");
    assert.deepEqual(await p.evaluate(() => session().maps[0]), before.map);
    console.log(
      "OK filtro, catálogo somente leitura e rentabilidade congelada",
    );
    await p.selectOption("#headerLeague", "Standard");
    await p.click("#accept");
    await p.waitForFunction(() => db.league === "Standard");
    await waitMarket(p);
    const standard = await p.evaluate(
      () => catalog().find((x) => x.id === "exalted").price,
    );
    assert.ok(standard > 0);
    assert.equal(await p.evaluate(() => db.sessions[0].league), season);
    assert.equal(await p.evaluate(() => db.active), null);
    console.log("Exalted por liga (D/un.)", exalted, standard);
    await p.click('[data-page="6"]');
    assert.equal(await p.inputValue("#league"), "Standard");
    await p.uncheck("#confirmReset");
    await p.click("[data-act=settings]");
    await p.selectOption("#headerLeague", season);
    await waitMarket(p);
    assert.equal(
      await p.evaluate(() => catalog().find((x) => x.id === "exalted").price),
      exalted,
    );
    await p.click('[data-page="1"]');
    await p.click("[data-resume]");
    await p.fill("#manualTime", "60");
    await p.click("[data-act=time]");
    await sleep(1000);
  });
  await launch(async (p) => {
    assert.equal(await p.inputValue("#headerLeague"), season);
    await p.click('[data-page="6"]');
    assert.equal(await p.innerText("#installed"), "1.2.5");
    if (
      !(await p.evaluate(() => window.__TAURI__.core.invoke("update_info")))
        .configured
    ) {
      await p.click("[data-update=check]");
      await p.waitForFunction(() =>
        document
          .querySelector("#updateStatus")
          .textContent.includes("não configuradas"),
      );
      assert.equal(await p.isVisible("[data-update=install]"), false);
      console.log("OK atualização sem repositório ou chave bloqueada");
    }
    await p.click('[data-page="2"]');
    assert.equal(await p.locator("[data-slot]").count(), 5);
    assert.equal(await p.innerText("#timer"), "00:01:00");
    assert.equal(
      await p.evaluate(() => catalog().find((x) => x.id === "exalted").price),
      exalted,
    );
    await p.click("[data-act=reset]");
    assert.equal(await p.locator("#decision[open]").count(), 0);
    assert.equal(await p.innerText("#timer"), "00:00:00");
    console.log("OK reinício, controles, persistência e retomada");
    await p.evaluate(() => {
      db.market[db.league].Currency = { at: Date.now(), items: [] };
      save();
    });
    await p.context().setOffline(true);
    await p.evaluate(() => loadMarket("Currency"));
    console.log(await p.evaluate(() => prices.report().rows[0]));
    assert.equal(await p.evaluate(() => prices.report().rows[0].fresh), false);
    assert.match(await p.innerText("#quoteStatus"), /Offline/);
    assert.ok(await p.evaluate(() => catalog().length > 1));
    console.log("OK cache vazio, falha offline e preservação parcial");
  });
}
test().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
