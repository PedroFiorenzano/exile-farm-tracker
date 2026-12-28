const assert = require("node:assert/strict");
module.exports = async function version(p, tab, act, click) {
  await tab(1);
  assert.equal(await p.inputValue("#stTarget"), "10");
  await click('[data-size="5"]');
  await p.fill("#stName", "Teste rápido");
  await p.check('[value="Ritual"]');
  await p.fill("#stPreset", "Tablet;1;2;10");
  await act("saveStrategy");
  const line = p.locator(".line").filter({ hasText: "Teste rápido" });
  for (const n of [5, 10]) {
    assert.equal(await line.locator("[data-session-size]").inputValue(), "5");
    await line.locator("[data-session-size]").selectOption(String(n));
    await line.locator("[data-begin]").click();
    assert.equal(await p.locator("[data-slot]").count(), n);
    await p.fill("#manualTime", "360");
    await act("time");
    await p.fill("#currency", "Divine Orb");
    await p.fill("#qty", "2");
    await act("add");
    await act("finish");
    await p.reload();
    await tab(2);
    assert.equal(await p.evaluate(() => db.sessions.at(-1).target), n);
    assert.equal(await p.evaluate(() => db.sessions.at(-1).maps.length), 1);
    const result = await p.evaluate(() => EFT.stats(db.sessions.at(-1).maps));
    assert.deepEqual([result.cost, result.net, result.h], [0.2, 1.8, 18]);
    if (n === 5) await tab(1);
  }
  await act("toggle");
  await tab(6);
  await p.evaluate(() => {
    const api = window.__TAURI__.core,
      original = api.invoke;
    api.Channel = class {};
    window.downloads = 0;
    let checks = 0;
    api.invoke = async (cmd, args) => {
      if (cmd === "check_release") {
        if (!checks++) throw "Falha na conexão";
        return { available: true, latest: "1.2.6", notes: "<img> teste" };
      }
      if (cmd === "install_release") {
        downloads++;
        args.progress.onmessage({ received: 1, total: 2 });
        window.percent = document.querySelector("#transfer progress").value;
        throw "Download interrompido";
      }
      return original(cmd, args);
    };
  });
  await click("[data-update=check]");
  assert.match(await p.innerText("#updateStatus"), /conexão/);
  await click("[data-update=check]");
  assert.equal(await p.locator("#releaseNotes img").count(), 0);
  await click("[data-update=install]");
  assert.match(await p.innerText("#decision"), /cronômetro/i);
  await click("#decision [value=cancel]");
  assert.equal(await p.evaluate(() => downloads), 0);
  const sessions = await p.evaluate(() => db.sessions);
  await click("[data-update=install]");
  await click("#accept");
  await p.waitForFunction(() =>
    document
      .querySelector("#updateStatus")
      .textContent.includes("interrompido"),
  );
  assert.deepEqual(
    await p.evaluate(() => [
      downloads,
      percent,
      !!draft().start,
      localStorage.getItem("eft-update-target"),
    ]),
    [1, 1, false, null],
  );
  await p.evaluate(() => delete window.__TAURI__.core.Channel);
  const backup = await p.evaluate(() =>
    JSON.parse(localStorage.getItem("eft-v1-before-update")),
  );
  assert.deepEqual(backup.sessions, sessions);
  assert.deepEqual(
    backup,
    await p.evaluate(() => JSON.parse(localStorage.getItem(key))),
  );
  console.log(
    "OK sessões 5/10, retomada, atualização simulada, cancelamento, falha e backup",
  );
};
