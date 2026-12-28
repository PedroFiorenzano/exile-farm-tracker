const Updates = (() => {
  const api = () => window.__TAURI__?.core;
  const backupKey = "eft-v1-before-update",
    expected = "eft-update-target";
  let info = { installed: "1.2.5" },
    release = null,
    status = "Verifique se há uma nova versão.",
    checking = false,
    installing = false;
  function panel() {
    return '<section class="panel updates"><h3>Atualizações</h3><div class="row"><div class="grow">Versão instalada <strong id="installed"></strong></div><button data-update="check">Verificar atualizações</button></div><p id="updateStatus" role="status"></p><div id="releaseNotes"></div><div class="row"><button class="goldbtn" data-update="install" hidden>Baixar e instalar atualização</button><button data-update="link" hidden>Abrir release no GitHub ↗</button><button data-update="backup" hidden>Exportar backup pré-atualização</button></div><small id="support"></small></section>';
  }
  function draw() {
    if (!$("#installed")) return;
    $("#installed").textContent = info.installed;
    $("#updateStatus").textContent = status;
    $("#releaseNotes").textContent = release
      ? "Versão mais recente · " +
        release.latest +
        "\n" +
        (release.notes || "Sem notas de versão.")
      : "";
    $('[data-update="check"]').disabled = checking || installing;
    $('[data-update="install"]').hidden =
      !release?.available || checking || installing;
    $('[data-update="link"]').hidden = !info.link;
    $("#support").textContent = officialContact
      ? ""
      : "Contato oficial do EFT pendente. Versão para uso local.";
    try {
      $('[data-update="backup"]').hidden = !localStorage.getItem(backupKey);
    } catch {}
  }
  async function initialize() {
    if (!api()) return;
    try {
      const result = await api().invoke("update_info");
      if (!result?.installed) return;
      info = result;
      if (!info.configured)
        status =
          "Atualizações pendentes de configuração do repositório oficial e da chave pública.";
      const target = localStorage.getItem(expected);
      if (target) {
        const done = target === info.installed;
        status = done
          ? "Atualização concluída. Versão " + target + " instalada."
          : "A instalação anterior não foi concluída. A versão instalada foi mantida.";
        localStorage.removeItem(expected);
        toast(status);
      }
    } catch {
      status = "Não foi possível consultar a configuração local.";
    }
    draw();
  }
  async function check() {
    if (checking || installing) return;
    checking = true;
    release = null;
    status = "Consultando a versão estável…";
    draw();
    try {
      if (!api())
        throw "Abra o aplicativo instalado para verificar atualizações.";
      if (!navigator.onLine)
        throw "Sem conexão. Tente novamente quando estiver online.";
      release = await api().invoke("check_release");
      status = release.available
        ? "Uma atualização está disponível."
        : "Você já utiliza a versão mais recente disponível.";
    } catch (e) {
      release = null;
      status = String(e);
    } finally {
      checking = false;
      draw();
    }
  }
  function onProgress({ received, total, verifying, installing }) {
    const bar = $("#transfer progress");
    if (total) {
      bar.max = total;
      bar.value = received;
    } else bar.removeAttribute("value");
    $("#transferStatus").textContent = installing
      ? "Iniciando o instalador…"
      : verifying
        ? "Verificando a assinatura…"
        : total
          ? "Baixando · " + Math.floor((100 * received) / total) + "%"
          : "Baixando · " +
            (received / 1048576).toFixed(1).replace(".", ",") +
            " MB";
  }
  async function install() {
    if (!release?.available || installing || checking || store.blocked) return;
    if (pendingSettings()) {
      toast("Salve ou descarte as alterações das configurações primeiro.");
      return;
    }
    const running = !!draft()?.start;
    if (
      !(await ask(
        "Instalar a versão " + release.latest + "?",
        (running ? "O cronômetro está rodando e será pausado. " : "") +
          "O EFT salvará uma cópia local e reiniciará após a instalação. Campos e edições ainda não confirmados serão perdidos.",
        "Baixar e instalar",
      ))
    )
      return;
    installing = true;
    const dialog = $("#transfer");
    dialog.oncancel = (e) => e.preventDefault();
    dialog.showModal();
    onProgress({ received: 0 });
    try {
      pauseActive();
      if (!save()) throw "Não foi possível salvar. Instalação cancelada.";
      try {
        const snapshot = localStorage.getItem(key);
        store.decode(snapshot);
        localStorage.setItem(backupKey, snapshot);
        if (localStorage.getItem(backupKey) !== snapshot) throw Error();
        localStorage.setItem(expected, release.latest);
      } catch {
        throw "Falha ao criar o backup local. Instalação cancelada.";
      }
      const progress = new (api().Channel)();
      progress.onmessage = onProgress;
      await api().invoke("install_release", {
        version: release.latest,
        progress,
      });
      status = "Instalador iniciado. Aguarde a reinicialização.";
    } catch (e) {
      try {
        localStorage.removeItem(expected);
      } catch {}
      status = String(e) + (running ? " O cronômetro ficou pausado." : "");
      release = null;
    } finally {
      installing = false;
      dialog.close();
      draw();
    }
  }
  async function action(name) {
    if (name === "check") await check();
    if (name === "install") await install();
    if (name === "link") await api().invoke("open_releases");
    if (name === "backup") {
      const raw = localStorage.getItem(backupKey);
      store.decode(raw);
      download("eft-backup-pre-atualizacao.json", raw);
    }
  }
  return {
    panel,
    initialize,
    draw,
    action,
    get installing() {
      return installing;
    },
  };
})();
