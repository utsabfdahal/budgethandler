use crate::db::AppDatabase;
use crate::models::{
    Budget, BudgetRow, Category, CategorySummary, DashboardSummary,
    PnlLineItem, ProfitAndLoss, RecurringTransaction, TransactionRow,
};
use tauri::State;

// ═══════════════════════════════════════════════════════════════════
//  CATEGORY COMMANDS
// ═══════════════════════════════════════════════════════════════════

/// Returns every category in the database.
#[tauri::command]
pub fn get_categories(db: State<'_, AppDatabase>) -> Result<Vec<Category>, String> {
    let conn = db
        .conn
        .lock()
        .map_err(|e| format!("Database lock error: {}", e))?;

    let mut stmt = conn
        .prepare("SELECT id, name, type FROM categories ORDER BY type, name")
        .map_err(|e| format!("Failed to prepare query: {}", e))?;

    let rows = stmt
        .query_map([], |row| {
            Ok(Category {
                id: row.get(0)?,
                name: row.get(1)?,
                category_type: row.get(2)?,
            })
        })
        .map_err(|e| format!("Failed to query categories: {}", e))?;

    let mut categories = Vec::new();
    for row in rows {
        categories.push(row.map_err(|e| format!("Row read error: {}", e))?);
    }
    Ok(categories)
}

/// Returns categories filtered by type ("Income" or "Expense").
#[tauri::command]
pub fn get_categories_by_type(
    db: State<'_, AppDatabase>,
    tx_type: String,
) -> Result<Vec<Category>, String> {
    let conn = db
        .conn
        .lock()
        .map_err(|e| format!("Database lock error: {}", e))?;

    let mut stmt = conn
        .prepare("SELECT id, name, type FROM categories WHERE type = ?1 ORDER BY name")
        .map_err(|e| format!("Failed to prepare query: {}", e))?;

    let rows = stmt
        .query_map([&tx_type], |row| {
            Ok(Category {
                id: row.get(0)?,
                name: row.get(1)?,
                category_type: row.get(2)?,
            })
        })
        .map_err(|e| format!("Failed to query categories by type: {}", e))?;

    let mut categories = Vec::new();
    for row in rows {
        categories.push(row.map_err(|e| format!("Row read error: {}", e))?);
    }
    Ok(categories)
}

/// Inserts a new category. Returns the newly created category.
#[tauri::command]
pub fn add_category(
    db: State<'_, AppDatabase>,
    name: String,
    tx_type: String,
) -> Result<Category, String> {
    let conn = db
        .conn
        .lock()
        .map_err(|e| format!("Database lock error: {}", e))?;

    conn.execute(
        "INSERT INTO categories (name, type) VALUES (?1, ?2)",
        rusqlite::params![&name, &tx_type],
    )
    .map_err(|e| format!("Failed to add category: {}", e))?;

    let id = conn.last_insert_rowid();

    Ok(Category {
        id,
        name,
        category_type: tx_type,
    })
}

/// Deletes a category by id.
#[tauri::command]
pub fn delete_category(db: State<'_, AppDatabase>, id: i64) -> Result<(), String> {
    let conn = db
        .conn
        .lock()
        .map_err(|e| format!("Database lock error: {}", e))?;

    let affected = conn
        .execute("DELETE FROM categories WHERE id = ?1", rusqlite::params![id])
        .map_err(|e| format!("Failed to delete category: {}", e))?;

    if affected == 0 {
        return Err(format!("No category found with id {}", id));
    }
    Ok(())
}

/// Updates an existing category's name and type.
#[tauri::command]
pub fn update_category(
    db: State<'_, AppDatabase>,
    id: i64,
    name: String,
    tx_type: String,
) -> Result<Category, String> {
    let conn = db
        .conn
        .lock()
        .map_err(|e| format!("Database lock error: {}", e))?;

    let affected = conn
        .execute(
            "UPDATE categories SET name = ?1, type = ?2 WHERE id = ?3",
            rusqlite::params![&name, &tx_type, id],
        )
        .map_err(|e| format!("Failed to update category: {}", e))?;

    if affected == 0 {
        return Err(format!("No category found with id {}", id));
    }

    Ok(Category {
        id,
        name,
        category_type: tx_type,
    })
}

// ═══════════════════════════════════════════════════════════════════
//  TRANSACTION COMMANDS
// ═══════════════════════════════════════════════════════════════════

/// Inserts a new transaction record.
#[tauri::command]
pub fn add_transaction(
    db: State<'_, AppDatabase>,
    date: String,
    tx_type: String,
    category_id: i64,
    amount: f64,
    description: String,
    notes: Option<String>,
) -> Result<i64, String> {
    let conn = db
        .conn
        .lock()
        .map_err(|e| format!("Database lock error: {}", e))?;

    let notes_val = notes.unwrap_or_default();

    conn.execute(
        "INSERT INTO transactions (date, type, category_id, amount, description, notes)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
        rusqlite::params![&date, &tx_type, category_id, amount, &description, &notes_val],
    )
    .map_err(|e| format!("Failed to add transaction: {}", e))?;

    Ok(conn.last_insert_rowid())
}

/// Updates an existing transaction.
#[tauri::command]
pub fn update_transaction(
    db: State<'_, AppDatabase>,
    id: i64,
    date: String,
    tx_type: String,
    category_id: i64,
    amount: f64,
    description: String,
    notes: Option<String>,
) -> Result<(), String> {
    let conn = db
        .conn
        .lock()
        .map_err(|e| format!("Database lock error: {}", e))?;

    let notes_val = notes.unwrap_or_default();

    let affected = conn
        .execute(
            "UPDATE transactions SET date = ?1, type = ?2, category_id = ?3,
             amount = ?4, description = ?5, notes = ?6
             WHERE id = ?7",
            rusqlite::params![&date, &tx_type, category_id, amount, &description, &notes_val, id],
        )
        .map_err(|e| format!("Failed to update transaction: {}", e))?;

    if affected == 0 {
        return Err(format!("No transaction found with id {}", id));
    }
    Ok(())
}

/// Returns transactions with optional date, type, category, and search filters.
#[tauri::command]
pub fn get_transactions(
    db: State<'_, AppDatabase>,
    start_date: Option<String>,
    end_date: Option<String>,
    tx_type: Option<String>,
    category_id: Option<i64>,
    search: Option<String>,
) -> Result<Vec<TransactionRow>, String> {
    let conn = db
        .conn
        .lock()
        .map_err(|e| format!("Database lock error: {}", e))?;

    let base = "SELECT t.id, t.date, t.type, t.category_id, c.name, t.amount,
                       t.description, t.notes, t.created_at
                FROM transactions t
                JOIN categories c ON t.category_id = c.id";

    let mut conditions: Vec<String> = Vec::new();
    let mut params: Vec<Box<dyn rusqlite::types::ToSql>> = Vec::new();
    let mut idx = 1;

    if let Some(ref s) = start_date {
        conditions.push(format!("t.date >= ?{}", idx));
        params.push(Box::new(s.clone()));
        idx += 1;
    }
    if let Some(ref e) = end_date {
        conditions.push(format!("t.date <= ?{}", idx));
        params.push(Box::new(e.clone()));
        idx += 1;
    }
    if let Some(ref t) = tx_type {
        if !t.is_empty() {
            conditions.push(format!("t.type = ?{}", idx));
            params.push(Box::new(t.clone()));
            idx += 1;
        }
    }
    if let Some(cid) = category_id {
        if cid > 0 {
            conditions.push(format!("t.category_id = ?{}", idx));
            params.push(Box::new(cid));
            idx += 1;
        }
    }
    if let Some(ref q) = search {
        if !q.is_empty() {
            conditions.push(format!(
                "(t.description LIKE ?{idx} OR t.notes LIKE ?{idx} OR c.name LIKE ?{idx})"
            ));
            params.push(Box::new(format!("%{}%", q)));
            #[allow(unused_assignments)]
            { idx += 1; }
        }
    }

    let query = if conditions.is_empty() {
        format!("{} ORDER BY t.date DESC, t.id DESC", base)
    } else {
        format!(
            "{} WHERE {} ORDER BY t.date DESC, t.id DESC",
            base,
            conditions.join(" AND ")
        )
    };

    let mut stmt = conn
        .prepare(&query)
        .map_err(|e| format!("Failed to prepare query: {}", e))?;

    let param_refs: Vec<&dyn rusqlite::types::ToSql> = params.iter().map(|p| p.as_ref()).collect();

    let rows = stmt
        .query_map(param_refs.as_slice(), |row| {
            Ok(TransactionRow {
                id: row.get(0)?,
                date: row.get(1)?,
                transaction_type: row.get(2)?,
                category_id: row.get(3)?,
                category_name: row.get(4)?,
                amount: row.get(5)?,
                description: row.get(6)?,
                notes: row.get(7)?,
                created_at: row.get(8)?,
            })
        })
        .map_err(|e| format!("Failed to query transactions: {}", e))?;

    let mut transactions = Vec::new();
    for row in rows {
        transactions.push(row.map_err(|e| format!("Row read error: {}", e))?);
    }
    Ok(transactions)
}

/// Deletes a transaction by id.
#[tauri::command]
pub fn delete_transaction(db: State<'_, AppDatabase>, id: i64) -> Result<(), String> {
    let conn = db
        .conn
        .lock()
        .map_err(|e| format!("Database lock error: {}", e))?;

    let affected = conn
        .execute(
            "DELETE FROM transactions WHERE id = ?1",
            rusqlite::params![id],
        )
        .map_err(|e| format!("Failed to delete transaction: {}", e))?;

    if affected == 0 {
        return Err(format!("No transaction found with id {}", id));
    }
    Ok(())
}

// ═══════════════════════════════════════════════════════════════════
//  RECURRING TRANSACTION COMMANDS
// ═══════════════════════════════════════════════════════════════════

/// Lists all recurring transaction templates.
#[tauri::command]
pub fn get_recurring_transactions(
    db: State<'_, AppDatabase>,
) -> Result<Vec<RecurringTransaction>, String> {
    let conn = db
        .conn
        .lock()
        .map_err(|e| format!("Database lock error: {}", e))?;

    let mut stmt = conn
        .prepare(
            "SELECT r.id, r.type, r.category_id, c.name, r.amount, r.description,
                    r.notes, r.frequency, r.next_date, r.active
             FROM recurring_transactions r
             JOIN categories c ON r.category_id = c.id
             ORDER BY r.next_date",
        )
        .map_err(|e| format!("Failed to prepare query: {}", e))?;

    let rows = stmt
        .query_map([], |row| {
            let active_int: i64 = row.get(9)?;
            Ok(RecurringTransaction {
                id: row.get(0)?,
                tx_type: row.get(1)?,
                category_id: row.get(2)?,
                category_name: row.get(3)?,
                amount: row.get(4)?,
                description: row.get(5)?,
                notes: row.get(6)?,
                frequency: row.get(7)?,
                next_date: row.get(8)?,
                active: active_int != 0,
            })
        })
        .map_err(|e| format!("Failed to query recurring transactions: {}", e))?;

    let mut result = Vec::new();
    for row in rows {
        result.push(row.map_err(|e| format!("Row read error: {}", e))?);
    }
    Ok(result)
}

/// Creates a new recurring transaction template.
#[tauri::command]
pub fn add_recurring_transaction(
    db: State<'_, AppDatabase>,
    tx_type: String,
    category_id: i64,
    amount: f64,
    description: String,
    notes: Option<String>,
    frequency: String,
    next_date: String,
) -> Result<i64, String> {
    let conn = db
        .conn
        .lock()
        .map_err(|e| format!("Database lock error: {}", e))?;

    let notes_val = notes.unwrap_or_default();

    conn.execute(
        "INSERT INTO recurring_transactions (type, category_id, amount, description, notes, frequency, next_date)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
        rusqlite::params![&tx_type, category_id, amount, &description, &notes_val, &frequency, &next_date],
    )
    .map_err(|e| format!("Failed to add recurring transaction: {}", e))?;

    Ok(conn.last_insert_rowid())
}

/// Deletes a recurring transaction template.
#[tauri::command]
pub fn delete_recurring_transaction(
    db: State<'_, AppDatabase>,
    id: i64,
) -> Result<(), String> {
    let conn = db
        .conn
        .lock()
        .map_err(|e| format!("Database lock error: {}", e))?;

    let affected = conn
        .execute(
            "DELETE FROM recurring_transactions WHERE id = ?1",
            rusqlite::params![id],
        )
        .map_err(|e| format!("Failed to delete recurring transaction: {}", e))?;

    if affected == 0 {
        return Err(format!("No recurring transaction found with id {}", id));
    }
    Ok(())
}

/// Toggles active/inactive on a recurring transaction.
#[tauri::command]
pub fn toggle_recurring_transaction(
    db: State<'_, AppDatabase>,
    id: i64,
    active: bool,
) -> Result<(), String> {
    let conn = db
        .conn
        .lock()
        .map_err(|e| format!("Database lock error: {}", e))?;

    conn.execute(
        "UPDATE recurring_transactions SET active = ?1 WHERE id = ?2",
        rusqlite::params![active as i64, id],
    )
    .map_err(|e| format!("Failed to toggle recurring transaction: {}", e))?;

    Ok(())
}

/// Processes all due recurring transactions: creates real transactions
/// and advances the next_date. Returns the number of transactions created.
#[tauri::command]
pub fn process_recurring_transactions(
    db: State<'_, AppDatabase>,
    today: String,
) -> Result<i64, String> {
    let conn = db
        .conn
        .lock()
        .map_err(|e| format!("Database lock error: {}", e))?;

    let mut stmt = conn
        .prepare(
            "SELECT id, type, category_id, amount, description, notes, frequency, next_date
             FROM recurring_transactions
             WHERE active = 1 AND next_date <= ?1",
        )
        .map_err(|e| format!("Failed to prepare query: {}", e))?;

    struct RecRow {
        id: i64,
        tx_type: String,
        category_id: i64,
        amount: f64,
        description: String,
        notes: String,
        frequency: String,
        next_date: String,
    }

    let rows: Vec<RecRow> = stmt
        .query_map([&today], |row| {
            Ok(RecRow {
                id: row.get(0)?,
                tx_type: row.get(1)?,
                category_id: row.get(2)?,
                amount: row.get(3)?,
                description: row.get(4)?,
                notes: row.get(5)?,
                frequency: row.get(6)?,
                next_date: row.get(7)?,
            })
        })
        .map_err(|e| format!("Query error: {}", e))?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|e| format!("Row read error: {}", e))?;

    let mut count: i64 = 0;

    for rec in &rows {
        conn.execute(
            "INSERT INTO transactions (date, type, category_id, amount, description, notes)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            rusqlite::params![
                &rec.next_date,
                &rec.tx_type,
                rec.category_id,
                rec.amount,
                &rec.description,
                &rec.notes,
            ],
        )
        .map_err(|e| format!("Failed to create transaction from recurring: {}", e))?;

        let new_next = advance_date(&rec.next_date, &rec.frequency)?;

        conn.execute(
            "UPDATE recurring_transactions SET next_date = ?1 WHERE id = ?2",
            rusqlite::params![&new_next, rec.id],
        )
        .map_err(|e| format!("Failed to advance recurring date: {}", e))?;

        count += 1;
    }

    Ok(count)
}

/// Advances an ISO date string by the given frequency.
fn advance_date(date_str: &str, frequency: &str) -> Result<String, String> {
    use chrono::NaiveDate;

    let date = NaiveDate::parse_from_str(date_str, "%Y-%m-%d")
        .map_err(|e| format!("Invalid date '{}': {}", date_str, e))?;

    let next = match frequency {
        "daily" => date + chrono::Duration::days(1),
        "weekly" => date + chrono::Duration::weeks(1),
        "monthly" => {
            let month = date.month();
            let year = date.year();
            let (new_year, new_month) = if month == 12 {
                (year + 1, 1)
            } else {
                (year, month + 1)
            };
            let max_day = days_in_month(new_year, new_month);
            let day = date.day().min(max_day);
            NaiveDate::from_ymd_opt(new_year, new_month, day)
                .ok_or_else(|| format!("Cannot advance date {}", date_str))?
        }
        "yearly" => {
            let new_year = date.year() + 1;
            let max_day = days_in_month(new_year, date.month());
            let day = date.day().min(max_day);
            NaiveDate::from_ymd_opt(new_year, date.month(), day)
                .ok_or_else(|| format!("Cannot advance date {}", date_str))?
        }
        _ => return Err(format!("Unknown frequency: {}", frequency)),
    };

    Ok(next.format("%Y-%m-%d").to_string())
}

use chrono::Datelike;

fn days_in_month(year: i32, month: u32) -> u32 {
    use chrono::NaiveDate;
    if month == 12 {
        NaiveDate::from_ymd_opt(year + 1, 1, 1)
    } else {
        NaiveDate::from_ymd_opt(year, month + 1, 1)
    }
    .unwrap()
    .pred_opt()
    .unwrap()
    .day()
}

// ═══════════════════════════════════════════════════════════════════
//  BUDGET COMMANDS
// ═══════════════════════════════════════════════════════════════════

#[tauri::command]
pub fn upsert_budget(
    db: State<'_, AppDatabase>,
    category_id: i64,
    month: i32,
    year: i32,
    planned_amount: f64,
) -> Result<Budget, String> {
    let conn = db
        .conn
        .lock()
        .map_err(|e| format!("Database lock error: {}", e))?;

    conn.execute(
        "INSERT INTO budgets (category_id, planned_amount, month, year)
         VALUES (?1, ?2, ?3, ?4)
         ON CONFLICT (category_id, month, year)
         DO UPDATE SET planned_amount = excluded.planned_amount",
        rusqlite::params![category_id, planned_amount, month, year],
    )
    .map_err(|e| format!("Failed to upsert budget: {}", e))?;

    let mut stmt = conn
        .prepare(
            "SELECT id, category_id, planned_amount, month, year
             FROM budgets
             WHERE category_id = ?1 AND month = ?2 AND year = ?3",
        )
        .map_err(|e| format!("Failed to prepare query: {}", e))?;

    let budget = stmt
        .query_row(rusqlite::params![category_id, month, year], |row| {
            Ok(Budget {
                id: row.get(0)?,
                category_id: row.get(1)?,
                planned_amount: row.get(2)?,
                month: row.get(3)?,
                year: row.get(4)?,
            })
        })
        .map_err(|e| format!("Failed to fetch upserted budget: {}", e))?;

    Ok(budget)
}

#[tauri::command]
pub fn get_budgets(
    db: State<'_, AppDatabase>,
    month: i32,
    year: i32,
) -> Result<Vec<BudgetRow>, String> {
    let conn = db
        .conn
        .lock()
        .map_err(|e| format!("Database lock error: {}", e))?;

    let mut stmt = conn
        .prepare(
            "SELECT b.id, b.category_id, c.name, b.planned_amount, b.month, b.year
             FROM budgets b
             JOIN categories c ON b.category_id = c.id
             WHERE b.month = ?1 AND b.year = ?2
             ORDER BY c.name",
        )
        .map_err(|e| format!("Failed to prepare query: {}", e))?;

    let rows = stmt
        .query_map(rusqlite::params![month, year], |row| {
            Ok(BudgetRow {
                id: row.get(0)?,
                category_id: row.get(1)?,
                category_name: row.get(2)?,
                planned_amount: row.get(3)?,
                month: row.get(4)?,
                year: row.get(5)?,
            })
        })
        .map_err(|e| format!("Failed to query budgets: {}", e))?;

    let mut budgets = Vec::new();
    for row in rows {
        budgets.push(row.map_err(|e| format!("Row read error: {}", e))?);
    }
    Ok(budgets)
}

// ═══════════════════════════════════════════════════════════════════
//  DASHBOARD / ANALYTICS COMMANDS
// ═══════════════════════════════════════════════════════════════════

#[tauri::command]
pub fn get_dashboard_summary(
    db: State<'_, AppDatabase>,
    start_date: String,
    end_date: String,
) -> Result<DashboardSummary, String> {
    let conn = db
        .conn
        .lock()
        .map_err(|e| format!("Database lock error: {}", e))?;

    let mut stmt = conn
        .prepare(
            "SELECT
                COALESCE(SUM(CASE WHEN type = 'Income'  THEN amount ELSE 0 END), 0),
                COALESCE(SUM(CASE WHEN type = 'Expense' THEN amount ELSE 0 END), 0)
             FROM transactions
             WHERE date >= ?1 AND date <= ?2",
        )
        .map_err(|e| format!("Failed to prepare dashboard query: {}", e))?;

    let summary = stmt
        .query_row(rusqlite::params![&start_date, &end_date], |row| {
            let income: f64 = row.get(0)?;
            let expense: f64 = row.get(1)?;
            Ok(DashboardSummary {
                total_income: income,
                total_expense: expense,
                net_savings: income - expense,
            })
        })
        .map_err(|e| format!("Failed to compute dashboard summary: {}", e))?;

    Ok(summary)
}

#[tauri::command]
pub fn get_category_summary(
    db: State<'_, AppDatabase>,
    start_date: String,
    end_date: String,
    tx_type: String,
) -> Result<Vec<CategorySummary>, String> {
    let conn = db
        .conn
        .lock()
        .map_err(|e| format!("Database lock error: {}", e))?;

    let mut stmt = conn
        .prepare(
            "SELECT t.category_id, c.name, COALESCE(SUM(t.amount), 0) AS total
             FROM transactions t
             JOIN categories c ON t.category_id = c.id
             WHERE t.date >= ?1 AND t.date <= ?2 AND t.type = ?3
             GROUP BY t.category_id
             ORDER BY total DESC",
        )
        .map_err(|e| format!("Failed to prepare category summary query: {}", e))?;

    let rows = stmt
        .query_map(
            rusqlite::params![&start_date, &end_date, &tx_type],
            |row| {
                Ok(CategorySummary {
                    category_id: row.get(0)?,
                    category_name: row.get(1)?,
                    total_amount: row.get(2)?,
                })
            },
        )
        .map_err(|e| format!("Failed to query category summary: {}", e))?;

    let mut summaries = Vec::new();
    for row in rows {
        summaries.push(row.map_err(|e| format!("Row read error: {}", e))?);
    }
    Ok(summaries)
}

// ═══════════════════════════════════════════════════════════════════
//  PROFIT & LOSS STATEMENT
// ═══════════════════════════════════════════════════════════════════

#[tauri::command]
pub fn get_profit_and_loss(
    db: State<'_, AppDatabase>,
    start_date: String,
    end_date: String,
) -> Result<ProfitAndLoss, String> {
    get_profit_and_loss_internal(&db, &start_date, &end_date)
}

fn get_profit_and_loss_internal(
    db: &AppDatabase,
    start_date: &str,
    end_date: &str,
) -> Result<ProfitAndLoss, String> {
    let conn = db
        .conn
        .lock()
        .map_err(|e| format!("Database lock error: {}", e))?;

    let mut stmt = conn
        .prepare(
            "SELECT c.name, t.type, COALESCE(SUM(t.amount), 0) AS total
             FROM transactions t
             JOIN categories c ON t.category_id = c.id
             WHERE t.date >= ?1 AND t.date <= ?2
             GROUP BY c.name, t.type
             ORDER BY t.type, total DESC",
        )
        .map_err(|e| format!("Failed to prepare P&L query: {}", e))?;

    let rows = stmt
        .query_map(rusqlite::params![start_date, end_date], |row| {
            Ok((
                row.get::<_, String>(0)?,
                row.get::<_, String>(1)?,
                row.get::<_, f64>(2)?,
            ))
        })
        .map_err(|e| format!("Failed to query P&L: {}", e))?;

    let mut income_items = Vec::new();
    let mut expense_items = Vec::new();
    let mut total_income = 0.0;
    let mut total_expense = 0.0;

    for row in rows {
        let (name, tx_type, amount) = row.map_err(|e| format!("Row error: {}", e))?;
        let item = PnlLineItem {
            category_name: name,
            total_amount: amount,
        };
        match tx_type.as_str() {
            "Income" => {
                total_income += amount;
                income_items.push(item);
            }
            "Expense" => {
                total_expense += amount;
                expense_items.push(item);
            }
            _ => {}
        }
    }

    Ok(ProfitAndLoss {
        start_date: start_date.to_string(),
        end_date: end_date.to_string(),
        income_items,
        expense_items,
        total_income,
        total_expense,
        net_profit: total_income - total_expense,
    })
}

// ═══════════════════════════════════════════════════════════════════
//  EXPORT – CSV
// ═══════════════════════════════════════════════════════════════════

/// Exports all transactions (optionally filtered by date range) as CSV text.
#[tauri::command]
pub fn export_transactions_csv(
    db: State<'_, AppDatabase>,
    start_date: Option<String>,
    end_date: Option<String>,
) -> Result<String, String> {
    let conn = db
        .conn
        .lock()
        .map_err(|e| format!("Database lock error: {}", e))?;

    let base = "SELECT t.date, t.type, c.name, t.amount, t.description, t.notes
                FROM transactions t
                JOIN categories c ON t.category_id = c.id";

    let (query, params): (String, Vec<Box<dyn rusqlite::types::ToSql>>) =
        match (&start_date, &end_date) {
            (Some(s), Some(e)) => (
                format!("{} WHERE t.date >= ?1 AND t.date <= ?2 ORDER BY t.date", base),
                vec![Box::new(s.clone()), Box::new(e.clone())],
            ),
            _ => (format!("{} ORDER BY t.date", base), vec![]),
        };

    let mut stmt = conn
        .prepare(&query)
        .map_err(|e| format!("Failed to prepare export query: {}", e))?;

    let param_refs: Vec<&dyn rusqlite::types::ToSql> = params.iter().map(|p| p.as_ref()).collect();

    let rows = stmt
        .query_map(param_refs.as_slice(), |row| {
            Ok((
                row.get::<_, String>(0)?,
                row.get::<_, String>(1)?,
                row.get::<_, String>(2)?,
                row.get::<_, f64>(3)?,
                row.get::<_, String>(4)?,
                row.get::<_, String>(5)?,
            ))
        })
        .map_err(|e| format!("Export query failed: {}", e))?;

    let mut csv = String::from("Date,Type,Category,Amount,Description,Notes\n");
    for row in rows {
        let (date, tx_type, cat, amt, desc, notes) =
            row.map_err(|e| format!("Row error: {}", e))?;
        csv.push_str(&format!(
            "{},{},\"{}\",{:.2},\"{}\",\"{}\"\n",
            date,
            tx_type,
            cat.replace('"', "\"\""),
            amt,
            desc.replace('"', "\"\""),
            notes.replace('"', "\"\""),
        ));
    }

    Ok(csv)
}

/// Exports the P&L statement as CSV text.
#[tauri::command]
pub fn export_pnl_csv(
    db: State<'_, AppDatabase>,
    start_date: String,
    end_date: String,
) -> Result<String, String> {
    let pnl = get_profit_and_loss_internal(&db, &start_date, &end_date)?;

    let mut csv = String::from("Profit & Loss Statement\n");
    csv.push_str(&format!("Period,{} to {}\n\n", pnl.start_date, pnl.end_date));

    csv.push_str("INCOME\n");
    csv.push_str("Category,Amount\n");
    for item in &pnl.income_items {
        csv.push_str(&format!(
            "\"{}\",{:.2}\n",
            item.category_name, item.total_amount
        ));
    }
    csv.push_str(&format!("Total Income,{:.2}\n\n", pnl.total_income));

    csv.push_str("EXPENSES\n");
    csv.push_str("Category,Amount\n");
    for item in &pnl.expense_items {
        csv.push_str(&format!(
            "\"{}\",{:.2}\n",
            item.category_name, item.total_amount
        ));
    }
    csv.push_str(&format!("Total Expenses,{:.2}\n\n", pnl.total_expense));
    csv.push_str(&format!("NET PROFIT,{:.2}\n", pnl.net_profit));

    Ok(csv)
}

// ═══════════════════════════════════════════════════════════════════
//  IMPORT – CSV
// ═══════════════════════════════════════════════════════════════════

/// Imports transactions from CSV text. Expected columns:
/// Date, Type, Category, Amount, Description, Notes
/// Returns the number of rows imported.
#[tauri::command]
pub fn import_transactions_csv(
    db: State<'_, AppDatabase>,
    csv_text: String,
) -> Result<i64, String> {
    let conn = db
        .conn
        .lock()
        .map_err(|e| format!("Database lock error: {}", e))?;

    let lines: Vec<&str> = csv_text.lines().collect();
    if lines.is_empty() {
        return Err("CSV is empty".to_string());
    }

    // Skip header row
    let data_lines = if lines[0].to_lowercase().contains("date") {
        &lines[1..]
    } else {
        &lines[..]
    };

    let mut count: i64 = 0;

    for (line_num, line) in data_lines.iter().enumerate() {
        let trimmed = line.trim();
        if trimmed.is_empty() {
            continue;
        }

        let fields = parse_csv_line(trimmed);
        if fields.len() < 4 {
            return Err(format!(
                "Line {} has only {} columns (need at least 4: Date, Type, Category, Amount)",
                line_num + 2,
                fields.len()
            ));
        }

        let date = fields[0].trim();
        let tx_type = fields[1].trim();
        let category_name = fields[2].trim();
        let amount: f64 = fields[3]
            .trim()
            .parse()
            .map_err(|_| {
                format!(
                    "Line {}: invalid amount '{}'",
                    line_num + 2,
                    fields[3].trim()
                )
            })?;
        let description = fields.get(4).map(|s| s.trim()).unwrap_or("");
        let notes = fields.get(5).map(|s| s.trim()).unwrap_or("");

        if tx_type != "Income" && tx_type != "Expense" {
            return Err(format!(
                "Line {}: type must be 'Income' or 'Expense', got '{}'",
                line_num + 2,
                tx_type
            ));
        }

        // Look up (or create) category
        let cat_id: i64 = match conn.query_row(
            "SELECT id FROM categories WHERE name = ?1 AND type = ?2",
            rusqlite::params![category_name, tx_type],
            |row| row.get(0),
        ) {
            Ok(id) => id,
            Err(_) => {
                conn.execute(
                    "INSERT INTO categories (name, type) VALUES (?1, ?2)",
                    rusqlite::params![category_name, tx_type],
                )
                .map_err(|e| {
                    format!(
                        "Line {}: failed to create category '{}': {}",
                        line_num + 2,
                        category_name,
                        e
                    )
                })?;
                conn.last_insert_rowid()
            }
        };

        conn.execute(
            "INSERT INTO transactions (date, type, category_id, amount, description, notes)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            rusqlite::params![date, tx_type, cat_id, amount, description, notes],
        )
        .map_err(|e| format!("Line {}: failed to insert transaction: {}", line_num + 2, e))?;

        count += 1;
    }

    Ok(count)
}

/// Simple CSV line parser that handles quoted fields.
fn parse_csv_line(line: &str) -> Vec<String> {
    let mut fields = Vec::new();
    let mut current = String::new();
    let mut in_quotes = false;
    let mut chars = line.chars().peekable();

    while let Some(ch) = chars.next() {
        match ch {
            '"' if in_quotes => {
                if chars.peek() == Some(&'"') {
                    current.push('"');
                    chars.next();
                } else {
                    in_quotes = false;
                }
            }
            '"' if !in_quotes => {
                in_quotes = true;
            }
            ',' if !in_quotes => {
                fields.push(current.clone());
                current.clear();
            }
            _ => {
                current.push(ch);
            }
        }
    }
    fields.push(current);
    fields
}

// ═══════════════════════════════════════════════════════════════════
//  PROJECT SAVE / LOAD (Database file copy)
// ═══════════════════════════════════════════════════════════════════

/// Copies the current database file to the specified destination path.
#[tauri::command]
pub fn save_project(db: State<'_, AppDatabase>, destination: String) -> Result<(), String> {
    let conn = db
        .conn
        .lock()
        .map_err(|e| format!("Database lock error: {}", e))?;

    conn.execute_batch(&format!(
        "VACUUM INTO '{}';",
        destination.replace('\'', "''")
    ))
    .map_err(|e| format!("Failed to save project: {}", e))?;

    Ok(())
}

/// Imports data from an external database file into the current database.
#[tauri::command]
pub fn load_project(db: State<'_, AppDatabase>, source: String) -> Result<String, String> {
    let conn = db
        .conn
        .lock()
        .map_err(|e| format!("Database lock error: {}", e))?;

    conn.execute_batch(&format!(
        "ATTACH DATABASE '{}' AS imported;",
        source.replace('\'', "''")
    ))
    .map_err(|e| format!("Failed to open project file: {}", e))?;

    conn.execute_batch(
        "INSERT OR IGNORE INTO categories (name, type)
         SELECT name, type FROM imported.categories;",
    )
    .map_err(|e| {
        let _ = conn.execute_batch("DETACH DATABASE imported;");
        format!("Failed to import categories: {}", e)
    })?;

    let tx_count = conn
        .execute(
            "INSERT INTO transactions (date, type, category_id, amount, description, notes, created_at)
             SELECT it.date, it.type,
                    (SELECT id FROM categories WHERE name = ic.name AND type = ic.type),
                    it.amount, it.description,
                    COALESCE(it.notes, ''),
                    it.created_at
             FROM imported.transactions it
             JOIN imported.categories ic ON it.category_id = ic.id",
            [],
        )
        .map_err(|e| {
            let _ = conn.execute_batch("DETACH DATABASE imported;");
            format!("Failed to import transactions: {}", e)
        })?;

    let budget_count = conn
        .execute(
            "INSERT OR IGNORE INTO budgets (category_id, planned_amount, month, year)
             SELECT (SELECT id FROM categories WHERE name = ic.name AND type = ic.type),
                    ib.planned_amount, ib.month, ib.year
             FROM imported.budgets ib
             JOIN imported.categories ic ON ib.category_id = ic.id",
            [],
        )
        .map_err(|e| {
            let _ = conn.execute_batch("DETACH DATABASE imported;");
            format!("Failed to import budgets: {}", e)
        })?;

    conn.execute_batch("DETACH DATABASE imported;")
        .map_err(|e| format!("Failed to detach imported database: {}", e))?;

    Ok(format!(
        "Imported {} transactions and {} budgets",
        tx_count, budget_count
    ))
}

/// Returns the path of the current database file.
#[tauri::command]
pub fn get_db_path(app: tauri::AppHandle) -> Result<String, String> {
    use tauri::Manager;
    let base = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to resolve app data dir: {}", e))?;
    let db_path = base.join("projects");
    Ok(db_path.to_string_lossy().to_string())
}

// ═══════════════════════════════════════════════════════════════════
//  PROJECT MANAGEMENT
// ═══════════════════════════════════════════════════════════════════

/// Lists all project names (stem of each .db file in the projects directory).
#[tauri::command]
pub fn list_projects(app: tauri::AppHandle) -> Result<Vec<String>, String> {
    use tauri::Manager;
    let base = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to resolve app data dir: {}", e))?;
    let proj_dir = base.join("projects");

    if !proj_dir.exists() {
        return Ok(vec![]);
    }

    let mut names = Vec::new();
    let entries = std::fs::read_dir(&proj_dir)
        .map_err(|e| format!("Failed to read projects directory: {}", e))?;

    for entry in entries {
        let entry = entry.map_err(|e| format!("Dir entry error: {}", e))?;
        let path = entry.path();
        if path.extension().map(|e| e == "db").unwrap_or(false) {
            if let Some(stem) = path.file_stem() {
                let name = stem.to_string_lossy().to_string();
                if name != "__temp__" {
                    names.push(name);
                }
            }
        }
    }

    names.sort();
    Ok(names)
}

/// Creates a new project (database file) and switches to it.
#[tauri::command]
pub fn create_project(
    app: tauri::AppHandle,
    db: State<'_, AppDatabase>,
    name: String,
) -> Result<(), String> {
    use tauri::Manager;

    let trimmed = name.trim().to_string();
    if trimmed.is_empty() {
        return Err("Project name cannot be empty".to_string());
    }

    // Validate name (alphanumeric, spaces, hyphens, underscores only)
    if !trimmed.chars().all(|c| c.is_alphanumeric() || c == ' ' || c == '-' || c == '_') {
        return Err("Project name can only contain letters, numbers, spaces, hyphens, and underscores".to_string());
    }

    let base = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to resolve app data dir: {}", e))?;
    let proj_dir = base.join("projects");
    std::fs::create_dir_all(&proj_dir)
        .map_err(|e| format!("Failed to create projects dir: {}", e))?;

    let db_path = proj_dir.join(format!("{}.db", trimmed));

    if db_path.exists() {
        return Err(format!("A project named '{}' already exists", trimmed));
    }

    // Switch to the new database
    db.switch(&db_path)?;

    // Initialize schema + seed
    {
        let conn = db.conn.lock().map_err(|e| format!("Lock error: {}", e))?;
        crate::schema::initialize_schema(&conn)?;
        crate::schema::seed_default_categories(&conn)?;
    }

    // Save as last-used project
    let _ = std::fs::write(base.join("last_project.txt"), &trimmed);

    Ok(())
}

/// Switches to an existing project.
#[tauri::command]
pub fn switch_project(
    app: tauri::AppHandle,
    db: State<'_, AppDatabase>,
    name: String,
) -> Result<(), String> {
    use tauri::Manager;

    let base = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to resolve app data dir: {}", e))?;
    let db_path = base.join("projects").join(format!("{}.db", name));

    if !db_path.exists() {
        return Err(format!("Project '{}' does not exist", name));
    }

    db.switch(&db_path)?;

    // Run schema migrations (in case of upgrades)
    {
        let conn = db.conn.lock().map_err(|e| format!("Lock error: {}", e))?;
        crate::schema::initialize_schema(&conn)?;
    }

    let _ = std::fs::write(base.join("last_project.txt"), &name);

    Ok(())
}

/// Deletes a project database file. Cannot delete the currently active project.
#[tauri::command]
pub fn delete_project(
    app: tauri::AppHandle,
    name: String,
) -> Result<(), String> {
    use tauri::Manager;

    let base = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to resolve app data dir: {}", e))?;

    // Check if it's the current project
    let last_project = std::fs::read_to_string(base.join("last_project.txt"))
        .unwrap_or_default()
        .trim()
        .to_string();

    if last_project == name {
        return Err("Cannot delete the currently active project. Switch to another project first.".to_string());
    }

    let db_path = base.join("projects").join(format!("{}.db", name));
    if !db_path.exists() {
        return Err(format!("Project '{}' does not exist", name));
    }

    std::fs::remove_file(&db_path)
        .map_err(|e| format!("Failed to delete project: {}", e))?;

    // Also remove WAL/SHM files if they exist
    let _ = std::fs::remove_file(db_path.with_extension("db-wal"));
    let _ = std::fs::remove_file(db_path.with_extension("db-shm"));

    Ok(())
}

/// Returns the name of the currently active project, or null if none.
#[tauri::command]
pub fn get_current_project(app: tauri::AppHandle) -> Result<Option<String>, String> {
    use tauri::Manager;

    let base = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to resolve app data dir: {}", e))?;

    let last = std::fs::read_to_string(base.join("last_project.txt"))
        .ok()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty());

    // Verify the db file still exists
    if let Some(ref name) = last {
        let db_path = base.join("projects").join(format!("{}.db", name));
        if !db_path.exists() {
            return Ok(None);
        }
    }

    Ok(last)
}

// ═══════════════════════════════════════════════════════════════════
//  CLEAR ALL TRANSACTIONS
// ═══════════════════════════════════════════════════════════════════

/// Deletes ALL transactions from the current database. Irreversible.
#[tauri::command]
pub fn clear_all_transactions(db: State<'_, AppDatabase>) -> Result<i64, String> {
    let conn = db
        .conn
        .lock()
        .map_err(|e| format!("Database lock error: {}", e))?;

    let count: i64 = conn
        .query_row("SELECT COUNT(*) FROM transactions", [], |row| row.get(0))
        .map_err(|e| format!("Failed to count transactions: {}", e))?;

    conn.execute("DELETE FROM transactions", [])
        .map_err(|e| format!("Failed to clear transactions: {}", e))?;

    Ok(count)
}
