#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod shortcuts;
mod updates;
use reqwest::{header, Client};
use serde_json::{json, Value};

const BASE: &str = "https://poe.ninja/poe2/api/economy";

fn public_contact() -> Option<&'static str> {
    option_env!("EFT_PUBLIC_CONTACT")
        .map(str::trim)
        .filter(|v| valid_contact(v))
}
fn valid_contact(v: &str) -> bool {
    if !v.is_ascii()
        || v.chars()
            .any(|c| c.is_control() || c.is_whitespace() || "()".contains(c))
    {
        return false;
    }
    if v.starts_with("https://") {
        return reqwest::Url::parse(v).is_ok_and(|u| {
            u.host_str().is_some_and(|h| h.contains('.'))
                && u.username().is_empty()
                && u.password().is_none()
        });
    }
    v.split_once('@').is_some_and(|(user, host)| {
        !user.is_empty()
            && host.contains('.')
            && host.split('.').all(|part| {
                !part.is_empty() && part.chars().all(|c| c.is_ascii_alphanumeric() || c == '-')
            })
    })
}
#[tauri::command]
fn contact_configured() -> bool {
    public_contact().is_some()
}

fn client() -> Result<Client, String> {
    let contact = public_contact().unwrap_or("");
    let agent = format!(
        "ExileFarmTracker/{} (Windows; PoE2{})",
        env!("CARGO_PKG_VERSION"),
        if contact.is_empty() {
            String::new()
        } else {
            format!("; {contact}")
        }
    );
    Client::builder()
        .timeout(std::time::Duration::from_secs(25))
        .redirect(reqwest::redirect::Policy::none())
        .user_agent(agent)
        .build()
        .map_err(|e| e.to_string())
}

#[tauri::command]
async fn leagues(etag: Option<String>) -> Result<Value, String> {
    overview(client()?.get(format!("{BASE}/leagues")), etag).await
}

async fn overview(mut req: reqwest::RequestBuilder, etag: Option<String>) -> Result<Value, String> {
    if let Some(tag) = etag {
        req = req.header(header::IF_NONE_MATCH, tag);
    }
    let res = req
        .send()
        .await
        .map_err(|e| format!("Falha de conexão: {e:?}"))?;
    let field = |name| {
        res.headers()
            .get(name)
            .and_then(|v| v.to_str().ok())
            .unwrap_or("")
    };
    let policy = field(header::CACHE_CONTROL).to_ascii_lowercase();
    let age = policy.split(',').find_map(|s| {
        s.trim()
            .strip_prefix("max-age=")?
            .trim_matches('"')
            .parse::<u64>()
            .ok()
    });
    let no_store = policy.split(',').any(|s| s.trim() == "no-store");
    let no_cache = policy.split(',').any(|s| s.trim() == "no-cache");
    let retry = field(header::RETRY_AFTER).to_string();
    let tag = field(header::ETAG).to_string();
    let status = res.status().as_u16();
    let items = if status == 200 {
        Some(res.json::<Value>().await.map_err(|e| e.to_string())?)
    } else {
        None
    };
    Ok(
        json!({"status":status,"items":items,"etag":tag,"maxAge":age,"retry":retry,"noStore":no_store,"noCache":no_cache}),
    )
}

#[tauri::command]
async fn market(league: String, category: String, etag: Option<String>) -> Result<Value, String> {
    if league.trim().is_empty() || category.trim().is_empty() {
        return Err("Faltam liga ou categoria".into());
    }
    let req = client()?
        .get(format!("{BASE}/exchange/current/overview"))
        .query(&[("league", league), ("type", category)]);
    overview(req, etag).await
}
fn main() {
    tauri::Builder::default()
        .manage(updates::Pending::default())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .invoke_handler(tauri::generate_handler![
            shortcuts::configure_keys,
            updates::update_info,
            updates::check_release,
            updates::install_release,
            updates::open_releases,
            market,
            leagues,
            contact_configured
        ])
        .run(tauri::generate_context!())
        .expect("Erro ao iniciar EFT");
}

#[test]
#[ignore = "requires the public poe.ninja service"]
fn live_leagues() {
    let response = tauri::async_runtime::block_on(leagues(None)).unwrap();
    assert_eq!(response["status"], 200);
    let items = response["items"].as_array().unwrap();
    assert!(!items.is_empty());
    assert!(items
        .iter()
        .all(|item| item["id"].as_str().is_some_and(|id| !id.trim().is_empty())));
    println!("{} leagues, first id = {}", items.len(), items[0]["id"]);
}

#[test]
fn reject_invalid_contacts() {
    for bad in ["", "localhost", "(contact)", "https://", "a@", "a\nb"] {
        assert!(!valid_contact(bad));
    }
}
