#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
#[tauri::command]
async fn market(league: Option<String>, category: Option<String>, contact: String) -> Result<serde_json::Value,String> {
 let client=reqwest::Client::builder().timeout(std::time::Duration::from_secs(25)).user_agent(format!("ExileFarmTracker/1.0 ({})",contact)).build().map_err(|e|e.to_string())?;
 let base="https://poe.ninja/poe2/api/economy";
 let req=match (league,category) { (Some(l),Some(c))=>client.get(format!("{base}/exchange/current/overview")).query(&[("league",l),("type",c)]), _=>client.get(format!("{base}/leagues")) };
 req.send().await.map_err(|e|e.to_string())?.error_for_status().map_err(|e|e.to_string())?.json().await.map_err(|e|e.to_string())
}
fn main(){tauri::Builder::default().invoke_handler(tauri::generate_handler![market]).run(tauri::generate_context!()).expect("Erro ao iniciar EFT");}
