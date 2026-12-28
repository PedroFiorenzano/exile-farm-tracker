#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use reqwest::{header, Client};
use serde_json::{json, Value};

const BASE: &str = "https://poe.ninja/poe2/api/economy";

fn client(contact: &str) -> Result<Client, String> {
    Client::builder()
        .timeout(std::time::Duration::from_secs(25))
        .redirect(reqwest::redirect::Policy::none())
        .user_agent(format!(
            "ExileFarmTracker/{} ({})",
            env!("CARGO_PKG_VERSION"),
            contact
        ))
        .build()
        .map_err(|e| e.to_string())
}

#[tauri::command]
async fn leagues(contact: String, etag: Option<String>) -> Result<Value, String> {
    let mut req = client(&contact)?.get(format!("{BASE}/leagues"));
    if let Some(tag) = etag {
        req = req.header(header::IF_NONE_MATCH, tag);
    }
    let res = req.send().await.map_err(|e| e.to_string())?;
    let field = |name| {
        res.headers()
            .get(name)
            .and_then(|v| v.to_str().ok())
            .unwrap_or("")
    };
    let age = field(header::CACHE_CONTROL)
        .split(',')
        .find_map(|s| s.trim().strip_prefix("max-age=")?.parse::<u64>().ok());
    let retry = field(header::RETRY_AFTER).to_string();
    let tag = field(header::ETAG).to_string();
    let status = res.status().as_u16();
    let items = if status == 200 {
        Some(res.json::<Value>().await.map_err(|e| e.to_string())?)
    } else {
        None
    };
    Ok(json!({"status":status,"items":items,"etag":tag,"maxAge":age,"retry":retry}))
}

#[tauri::command]
async fn market(league: String, category: String, contact: String) -> Result<Value, String> {
    client(&contact)?
        .get(format!("{BASE}/exchange/current/overview"))
        .query(&[("league", league), ("type", category)])
        .send()
        .await
        .map_err(|e| e.to_string())?
        .error_for_status()
        .map_err(|e| e.to_string())?
        .json()
        .await
        .map_err(|e| e.to_string())
}
fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![market, leagues])
        .run(tauri::generate_context!())
        .expect("Erro ao iniciar EFT");
}

#[test]
#[ignore = "requires the public poe.ninja service"]
fn live_leagues() {
    let response = tauri::async_runtime::block_on(leagues(String::new(), None)).unwrap();
    assert_eq!(response["status"], 200);
    let items = response["items"].as_array().unwrap();
    assert!(!items.is_empty());
    assert!(items
        .iter()
        .all(|item| item["id"].as_str().is_some_and(|id| !id.trim().is_empty())));
    println!("{} leagues, first id = {}", items.len(), items[0]["id"]);
}
