// Preparação local. Não cria tags nem faz upload.
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { version } = require("../package.json");
const config = require("../src-tauri/tauri.conf.json");
function requireSetting(condition, message) {
  if (!condition) throw Error(message);
}
function prepare(env = process.env) {
  const repo = env.EFT_GITHUB_REPOSITORY;
  requireSetting(
    /^[\w.-]+\/[\w.-]+$/.test(repo) &&
      !repo.split("/").some((p) => p === "." || p === ".."),
    "Defina EFT_GITHUB_REPOSITORY com proprietário/repositório.",
  );
  requireSetting(
    repo ===
      fs
        .readFileSync(
          path.join(__dirname, "../src-tauri/github-repository.txt"),
          "utf8",
        )
        .trim() &&
      (!env.GITHUB_REPOSITORY || env.GITHUB_REPOSITORY === repo),
    "O repositório não é o oficial configurado.",
  );
  requireSetting(env.EFT_PUBLIC_CONTACT?.trim(), "Contato oficial pendente.");
  requireSetting(
    env.EFT_UPDATER_PUBLIC_KEY &&
      Buffer.from(env.EFT_UPDATER_PUBLIC_KEY, "base64")
        .toString()
        .startsWith("untrusted comment:"),
    "Chave pública Tauri ausente ou inválida.",
  );
  requireSetting(
    /^\d+\.\d+\.\d+$/.test(version) &&
      version === config.version &&
      fs
        .readFileSync("src-tauri/Cargo.toml", "utf8")
        .includes('version = "' + version + '"'),
    "Versão estável divergente.",
  );
  requireSetting(
    !env.EFT_RELEASE_TAG || env.EFT_RELEASE_TAG === "v" + version,
    "A tag deve coincidir com a versão.",
  );
  const notes = fs.readFileSync("releases/" + version + ".md", "utf8").trim();
  requireSetting(notes.length > 0, "Notas obrigatórias.");
  const name = "EFT_" + version + "_x64-setup.exe";
  const source = path.join(
    "src-tauri",
    "target",
    "release",
    "bundle",
    "nsis",
    "Exile Farm Tracker_" + version + "_x64-setup.exe",
  );
  return {
    notes,
    name,
    source,
    url:
      "https://github.com/" +
      repo +
      "/releases/download/v" +
      version +
      "/" +
      name,
  };
}
function stage() {
  const { source, name } = prepare();
  const file = path.resolve("release-output", name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.copyFileSync(source, file);
}
function manifest() {
  const { name, url, notes } = prepare();
  const file = path.resolve("release-output", name);
  const signature = fs.readFileSync(file + ".sig", "utf8").trim();
  requireSetting(signature.length > 0, "Assinatura ausente.");
  const verified = execFileSync(
    "cargo",
    [
      "test",
      "--locked",
      "--manifest-path",
      "src-tauri/Cargo.toml",
      "updates::tests::verify_staged_release",
      "--",
      "--format=pretty",
      "--exact",
      "--ignored",
    ],
    { encoding: "utf8", env: { ...process.env, EFT_STAGED_INSTALLER: file } },
  );
  requireSetting(
    verified.includes("updates::tests::verify_staged_release ... ok"),
    "Verificação da assinatura não executada.",
  );
  fs.writeFileSync(
    "release-output/latest.json",
    JSON.stringify(
      {
        version,
        notes,
        pub_date: new Date().toISOString(),
        platforms: { "windows-x86_64": { url, signature } },
      },
      null,
      2,
    ) + "\n",
  );
}
if (require.main === module) {
  const step = process.argv[2];
  if (step === "check") prepare();
  else if (step === "stage") stage();
  else if (step === "manifest") manifest();
  else throw Error("Use check, stage ou manifest.");
}
module.exports = { prepare };
