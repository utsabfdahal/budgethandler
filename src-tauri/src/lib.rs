mod commands;
mod db;
mod models;
mod schema;

use db::AppDatabase;
use std::path::PathBuf;
use tauri::Manager;

/// Returns the directory where project .db files are stored.
fn projects_dir(app: &tauri::App) -> PathBuf {
    let base = app
        .path()
        .app_data_dir()
        .unwrap_or_else(|_| PathBuf::from("."));
    base.join("projects")
}

/// Resolves the path for a given project name.
fn project_db_path(app: &tauri::App, name: &str) -> PathBuf {
    projects_dir(app).join(format!("{}.db", name))
}

/// Returns the "last used" project name, or None if no config exists.
fn read_last_project(app: &tauri::App) -> Option<String> {
    let config_path = app
        .path()
        .app_data_dir()
        .unwrap_or_else(|_| PathBuf::from("."))
        .join("last_project.txt");
    std::fs::read_to_string(config_path).ok().map(|s| s.trim().to_string()).filter(|s| !s.is_empty())
}

/// Saves the current project name so it auto-opens next time.
fn write_last_project(app: &tauri::AppHandle, name: &str) {
    let config_path = app
        .path()
        .app_data_dir()
        .unwrap_or_else(|_| PathBuf::from("."))
        .join("last_project.txt");
    let _ = std::fs::write(config_path, name);
}

/// A simple health-check command the frontend can call to verify the
/// backend is alive and the database is accessible.
#[tauri::command]
fn health_check(db: tauri::State<'_, AppDatabase>) -> Result<String, String> {
    let conn = db
        .conn
        .lock()
        .map_err(|e| format!("Database lock error: {}", e))?;
    let mut stmt = conn
        .prepare("SELECT COUNT(*) FROM categories")
        .map_err(|e| format!("Query error: {}", e))?;
    let count: i64 = stmt
        .query_row([], |row| row.get(0))
        .map_err(|e| format!("Query error: {}", e))?;
    Ok(format!(
        "Database OK — {} categories loaded",
        count
    ))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            // 1. Ensure the projects directory exists
            let proj_dir = projects_dir(app);
            std::fs::create_dir_all(&proj_dir).map_err(|e| {
                Box::<dyn std::error::Error>::from(format!(
                    "Failed to create projects directory: {}",
                    e
                ))
            })?;

            // 2. Determine which project to open
            //    - If a last_project.txt exists and that .db exists, use it
            //    - Otherwise open a temporary in-memory placeholder
            //      (the frontend will prompt the user to create/select a project)
            let last = read_last_project(app);
            let db_path = match &last {
                Some(name) => {
                    let p = proj_dir.join(format!("{}.db", name));
                    if p.exists() { p } else { proj_dir.join("__temp__.db") }
                }
                None => proj_dir.join("__temp__.db"),
            };

            log::info!("Opening database: {:?}", db_path);

            // 3. Open the database connection (Rule 3: managed state)
            let database = AppDatabase::open(&db_path).map_err(|e| {
                log::error!("DB open failed: {}", e);
                Box::<dyn std::error::Error>::from(e)
            })?;

            // 4. Run schema migrations
            {
                let conn = database
                    .conn
                    .lock()
                    .map_err(|e| Box::<dyn std::error::Error>::from(e.to_string()))?;
                schema::initialize_schema(&conn).map_err(|e| {
                    log::error!("Schema init failed: {}", e);
                    Box::<dyn std::error::Error>::from(e)
                })?;
                schema::seed_default_categories(&conn).map_err(|e| {
                    log::error!("Seed failed: {}", e);
                    Box::<dyn std::error::Error>::from(e)
                })?;
            }

            // 5. Hand the database to Tauri's managed state
            app.manage(database);

            log::info!("Budget Handler backend initialised successfully");
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            health_check,
            // Categories
            commands::get_categories,
            commands::get_categories_by_type,
            commands::add_category,
            commands::update_category,
            commands::delete_category,
            // Transactions
            commands::add_transaction,
            commands::update_transaction,
            commands::get_transactions,
            commands::delete_transaction,
            // Recurring Transactions
            commands::get_recurring_transactions,
            commands::add_recurring_transaction,
            commands::delete_recurring_transaction,
            commands::toggle_recurring_transaction,
            commands::process_recurring_transactions,
            // Budgets
            commands::upsert_budget,
            commands::get_budgets,
            // Dashboard / Analytics
            commands::get_dashboard_summary,
            commands::get_category_summary,
            // Profit & Loss
            commands::get_profit_and_loss,
            // Export
            commands::export_transactions_csv,
            commands::export_pnl_csv,
            // Import
            commands::import_transactions_csv,
            // Project Save / Load
            commands::save_project,
            commands::load_project,
            commands::get_db_path,
            // Project Management
            commands::list_projects,
            commands::create_project,
            commands::switch_project,
            commands::delete_project,
            commands::get_current_project,
            // Data Management
            commands::clear_all_transactions,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

