use std::sync::atomic::{AtomicBool, Ordering};
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{ipc::Channel, AppHandle};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut, ShortcutState};

#[tauri::command]
pub async fn configure_keys(
    app: AppHandle,
    keys: Vec<Option<String>>,
    events: Channel<(usize, u64)>,
) -> Result<Vec<String>, String> {
    let manager = app.global_shortcut();
    if keys.len() != 2 {
        return Err("Esperados dois atalhos".into());
    }
    manager.unregister_all().map_err(|e| e.to_string())?;
    let mut errors = Vec::new();
    for (i, key) in keys.into_iter().enumerate() {
        let Some(name) = key else { continue };
        let Ok(shortcut) = name.parse::<Shortcut>() else {
            errors.push(format!("{name} não é válido"));
            continue;
        };
        let held = AtomicBool::new(false);
        let output = events.clone();
        if let Err(e) = manager.on_shortcut(shortcut, move |_, _, event| {
            let pressed = event.state == ShortcutState::Pressed;
            if !held.swap(pressed, Ordering::SeqCst) && pressed {
                let ms = SystemTime::now()
                    .duration_since(UNIX_EPOCH)
                    .unwrap_or_default()
                    .as_millis() as u64;
                let _ = output.send((i, ms));
            }
        }) {
            errors.push(format!(
                "O Windows recusou {name}. Verifique conflitos com outros aplicativos. ({e})"
            ))
        }
    }
    Ok(errors)
}
