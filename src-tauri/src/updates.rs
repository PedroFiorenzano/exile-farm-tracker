use base64::{engine::general_purpose::STANDARD, Engine};
use minisign_verify::{PublicKey, Signature};
use semver::Version;
use serde_json::{json, Value};
use std::{sync::Mutex, time::Duration};
use tauri::{ipc::Channel, AppHandle, State};
use tauri_plugin_updater::{Update, UpdaterExt};

const LOCAL: &str = env!("CARGO_PKG_VERSION");
const UNCONFIGURED: &str =
    "Atualizações ainda não configuradas. Confira a chave pública e a configuração do canal oficial.";
const BUSY: &str = "Não foi possível acessar a atualização. Tente verificar novamente.";

#[derive(Default)]
pub struct Pending(Mutex<Option<Update>>);

fn valid_repo(s: &str) -> bool {
    let parts: Vec<_> = s.split('/').collect();
    parts.len() == 2
        && parts.iter().all(|p| {
            !p.is_empty()
                && !matches!(*p, "." | "..")
                && p.chars()
                    .all(|c| c.is_ascii_alphanumeric() || "-_.".contains(c))
        })
}
fn repo() -> Option<&'static str> {
    let official = include_str!("../github-repository.txt").trim();
    let selected = option_env!("EFT_GITHUB_REPOSITORY").unwrap_or(official);
    (valid_repo(official) && selected == official).then_some(official)
}
fn decoded(s: &str) -> Option<String> {
    String::from_utf8(STANDARD.decode(s.trim()).ok()?).ok()
}
fn key() -> Option<&'static str> {
    option_env!("EFT_UPDATER_PUBLIC_KEY")
        .map(str::trim)
        .filter(|s| {
            decoded(s)
                .and_then(|x| PublicKey::decode(&x).ok())
                .is_some()
        })
}
fn newer(candidate: &str, local: &str) -> bool {
    match (Version::parse(candidate), Version::parse(local)) {
        (Ok(v), Ok(current)) => v.pre.is_empty() && v.cmp_precedence(&current).is_gt(),
        _ => false,
    }
}
fn release_root(repo: &str) -> String {
    format!("https://github.com/{repo}/releases")
}
fn authorized(url: &updater_http::Url, repo: &str, version: &str) -> bool {
    url.as_str()
        == format!(
            "{}/download/v{version}/EFT_{version}_x64-setup.exe",
            release_root(repo)
        )
}
fn redirect_allowed(url: &updater_http::Url, repo: &str) -> bool {
    url.scheme() == "https"
        && url.username().is_empty()
        && url.password().is_none()
        && url.port().is_none()
        && match url.host_str() {
            Some("github.com") => url
                .path()
                .starts_with(&format!("/{repo}/releases/download/")),
            Some("release-assets.githubusercontent.com" | "objects.githubusercontent.com") => true,
            _ => false,
        }
}
#[tauri::command]
pub fn update_info() -> Value {
    json!({"installed":LOCAL,"configured":repo().is_some()&&key().is_some(),"link":repo().is_some()&&key().is_some()})
}

#[tauri::command]
pub fn open_releases() -> Result<(), String> {
    open::that_detached(format!(
        "{}/latest",
        release_root(repo().ok_or(UNCONFIGURED)?)
    ))
    .map_err(|_| "Não foi possível abrir o navegador.".into())
}

#[tauri::command]
pub async fn check_release(app: AppHandle, pending: State<'_, Pending>) -> Result<Value, String> {
    pending.0.lock().map_err(|_| BUSY)?.take();
    let repo = repo().ok_or(UNCONFIGURED)?;
    let public = key().ok_or(UNCONFIGURED)?;
    let endpoint = format!("{}/latest/download/latest.json", release_root(repo))
        .parse()
        .map_err(|_| UNCONFIGURED)?;
    let updater = app
        .updater_builder()
        .pubkey(public)
        .endpoints(vec![endpoint])
        .map_err(|_| UNCONFIGURED)?
        .timeout(Duration::from_secs(25))
        .restart_after_install(true)
        .configure_client(move |c| {
            c.https_only(true)
                .redirect(updater_http::redirect::Policy::custom(move |attempt| {
                    if attempt.previous().len() < 5 && redirect_allowed(attempt.url(), repo) {
                        attempt.follow()
                    } else {
                        attempt.error("Redirecionamento não autorizado")
                    }
                }))
        })
        // Include an equal version so the settings panel can show its release notes.
        .version_comparator(|_, r| r.version.pre.is_empty())
        .build()
        .map_err(|_| UNCONFIGURED)?;
    let Some(mut update)=updater.check().await.map_err(|_|"Não foi possível consultar a versão oficial. Confira a conexão e a publicação do manifesto.")? else{
 return Err("Não há versão estável publicada para esta plataforma.".into())
 };
    if !authorized(&update.download_url, repo, &update.version) {
        return Err("Origem do instalador não autorizada.".into());
    }
    let sig = decoded(&update.signature)
        .and_then(|s| Signature::decode(&s).ok())
        .ok_or("Assinatura da atualização ausente ou inválida.")?;
    if !sig
        .trusted_comment()
        .split('\t')
        .any(|s| s.strip_prefix("version:") == Some(update.version.as_str()))
    {
        return Err("A assinatura não identifica a versão publicada.".into());
    }
    let available = newer(&update.version, LOCAL);
    let result = json!({"latest":update.version,"notes":update.body,"available":available});
    if available {
        update.timeout = Some(Duration::from_secs(300));
        *pending.0.lock().map_err(|_| BUSY)? = Some(update);
    }
    Ok(result)
}

#[tauri::command]
pub async fn install_release(
    version: String,
    progress: Channel<Value>,
    pending: State<'_, Pending>,
) -> Result<(), String> {
    let update = pending.0.lock().map_err(|_| BUSY)?.take().ok_or(BUSY)?;
    if update.version != version
        || !newer(&version, LOCAL)
        || !authorized(&update.download_url, repo().ok_or(UNCONFIGURED)?, &version)
    {
        return Err(BUSY.into());
    }
    let mut received = 0u64;
    let mut last = 0;
    // The official plugin authenticates the complete package and its version
    // during download, then repeats verification before executing NSIS.
    let bytes = update
        .download(
            |len, total| {
                received += len as u64;
                if received - last >= 65536 || Some(received) == total {
                    let _ = progress.send(json!({"received":received,"total":total}));
                    last = received;
                }
            },
            || {
                let _ = progress.send(json!({"verifying":true}));
            },
        )
        .await
        .map_err(|_| "Download interrompido ou assinatura inválida. Verifique novamente.")?;
    if !bytes.starts_with(b"MZ") {
        return Err("O arquivo recebido não é um instalador Windows.".into());
    }
    let _ = progress.send(json!({"installing":true}));
    update
        .install(bytes)
        .map_err(|_| "Instalação recusada. A versão atual foi mantida.".to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    #[ignore = "exige um instalador oficial assinado na área de preparação"]
    fn verify_staged_release() {
        let file = std::env::var("EFT_STAGED_INSTALLER").expect("instalador não informado");
        assert!(super::super::public_contact().is_some() && repo().is_some());
        let public =
            PublicKey::decode(&decoded(key().expect("chave pública não configurada")).unwrap())
                .unwrap();
        let signature = std::fs::read_to_string(format!("{file}.sig")).unwrap();
        let sig = Signature::decode(&decoded(&signature).unwrap()).unwrap();
        let data = std::fs::read(file).unwrap();
        assert!(data.starts_with(b"MZ"));
        public
            .verify(&data, &sig, false)
            .expect("assinatura não corresponde ao instalador");
        assert!(sig
            .trusted_comment()
            .split('\t')
            .any(|f| f.strip_prefix("version:") == Some(LOCAL)));
    }
    #[test]
    fn semver_stable() {
        assert!(newer("1.10.0", "1.9.9"));
        for v in [
            "1.2.5",
            "1.2.5+build",
            "0.9.9",
            "2.0.0-beta.2",
            "2.0",
            "latest",
        ] {
            assert!(!newer(v, "1.2.5"))
        }
    }
    #[test]
    fn origin_policy() {
        let official = repo().expect("repositório oficial");
        let package = format!(
            "{}/download/v{LOCAL}/EFT_{LOCAL}_x64-setup.exe",
            release_root(official)
        );
        let url = updater_http::Url::parse(&package).unwrap();
        assert!(authorized(&url, official, LOCAL));
        assert!(redirect_allowed(&url, official));
        assert!(!authorized(&url, "tauri-apps/tauri", LOCAL));
        assert!(!redirect_allowed(&url, "tauri-apps/tauri"));
        for v in ["", "./..", "a/b/c", "a?b/c", "a/%2e"] {
            assert!(!valid_repo(v))
        }
        // Use the upstream project's existing URL solely as a parser input.
        let url = updater_http::Url::parse("https://github.com/tauri-apps/tauri").unwrap();
        assert!(!redirect_allowed(&url, "tauri-apps/tauri"));
        assert!(!authorized(&url, "tauri-apps/tauri", LOCAL));
        assert!(decoded("%%%").is_none())
    }
    #[test]
    fn signature_and_tampering() {
        // Published verification vector from minisign-verify 0.3.2's crate documentation.
        // No signing key or project credentials are involved.
        let pk = PublicKey::from_base64("RWQf6LRCGA9i53mlYecO4IzT51TGPpvWucNSCh1CBM0QTaLn73Y7GFO3")
            .unwrap();
        let sig=Signature::decode("untrusted comment: signature from minisign secret key\nRUQf6LRCGA9i559r3g7V1qNyJDApGip8MfqcadIgT9CuhV3EMhHoN1mGTkUidF/z7SrlQgXdy8ofjb7bNJJylDOocrCo8KLzZwo=\ntrusted comment: timestamp:1633700835\tfile:test\tprehashed\nwLMDjy9FLAuxZ3q4NlEvkgtyhrr0gtTu6KC4KBJdITbbOeAi1zBIYo0v4iTgt8jJpIidRJnp94ABQkJAgAooBQ==").unwrap();
        assert!(pk.verify(b"test", &sig, false).is_ok());
        assert!(pk.verify(b"Test", &sig, false).is_err());
    }
}
