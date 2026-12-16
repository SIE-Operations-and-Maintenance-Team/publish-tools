use rusqlite::{params, Connection};
use serde_json::Value;
use std::path::PathBuf;
use tauri::Manager;

/// 打开 smom.db 连接，设置 busy_timeout = 5000ms 避免 SQLITE_BUSY
pub fn open_db(app_handle: &tauri::AppHandle) -> Result<Connection, String> {
    let mut path: PathBuf = app_handle
        .path()
        .app_data_dir()
        .map_err(|e| format!("获取 app_data_dir 失败: {e}"))?;
    path.push("smom.db");

    let conn = Connection::open(&path).map_err(|e| format!("打开数据库失败: {e}"))?;

    // 设置 busy_timeout = 5000ms，避免与 tauri-plugin-sql 的写操作产生 SQLITE_BUSY
    conn.execute_batch("PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL;")
        .map_err(|e| format!("设置数据库 pragma 失败: {e}"))?;

    Ok(conn)
}

/// 查询行并返回 Vec<Value>（每行一个 JSON 对象）
fn rows_to_json(
    conn: &Connection,
    sql: &str,
    params: &[&dyn rusqlite::types::ToSql],
) -> Result<Vec<Value>, String> {
    let mut stmt = conn
        .prepare(sql)
        .map_err(|e| format!("SQL 准备失败: {e}"))?;
    let col_count = stmt.column_count();
    let col_names: Vec<String> = (0..col_count)
        .map(|i| stmt.column_name(i).unwrap_or("?").to_string())
        .collect();

    let rows = stmt
        .query_map(params, |row| {
            let mut map = serde_json::Map::new();
            for (i, name) in col_names.iter().enumerate() {
                let val: rusqlite::types::Value = row.get_unwrap(i);
                let json_val = sqlite_val_to_json(val);
                map.insert(name.clone(), json_val);
            }
            Ok(Value::Object(map))
        })
        .map_err(|e| format!("SQL 查询失败: {e}"))?;

    let mut result = Vec::new();
    for row in rows {
        result.push(row.map_err(|e| format!("读取行失败: {e}"))?);
    }
    Ok(result)
}

/// 将 rusqlite::types::Value 转为 serde_json::Value
fn sqlite_val_to_json(val: rusqlite::types::Value) -> Value {
    match val {
        rusqlite::types::Value::Null => Value::Null,
        rusqlite::types::Value::Integer(i) => Value::Number(i.into()),
        rusqlite::types::Value::Real(f) => serde_json::Number::from_f64(f)
            .map(Value::Number)
            .unwrap_or(Value::Null),
        rusqlite::types::Value::Text(s) => Value::String(s),
        rusqlite::types::Value::Blob(b) => Value::String(format!("<blob {} bytes>", b.len())),
    }
}

// ── 定时发布查询（Phase 4）──

/// 查询定时发布任务列表（t_publish_schedule），支持按 project_id 和 status 筛选
pub fn query_schedules(
    conn: &Connection,
    project_id: Option<i64>,
    status: Option<&str>,
) -> Result<Vec<Value>, String> {
    let mut conditions: Vec<String> = Vec::new();
    let mut params: Vec<Box<dyn rusqlite::types::ToSql>> = Vec::new();

    if let Some(pid) = project_id {
        conditions.push(format!("project_id = ?{}", params.len() + 1));
        params.push(Box::new(pid));
    }
    if let Some(s) = status {
        conditions.push(format!("status = ?{}", params.len() + 1));
        params.push(Box::new(s.to_string()));
    }

    let where_clause = if conditions.is_empty() {
        String::new()
    } else {
        format!("WHERE {}", conditions.join(" AND "))
    };

    let sql = format!(
        "SELECT id, project_id, project_name, environment, appconfig_id, publish_type, \
         scheduled_time, status, create_time, execute_time, result_log \
         FROM t_publish_schedule {} ORDER BY scheduled_time DESC",
        where_clause
    );
    let param_refs: Vec<&dyn rusqlite::types::ToSql> = params.iter().map(|p| p.as_ref()).collect();
    rows_to_json(conn, &sql, &param_refs)
}

/// 按 ID 查询单条定时发布任务
pub fn query_schedule_by_id(conn: &Connection, id: i64) -> Result<Value, String> {
    let mut results = rows_to_json(
        conn,
        "SELECT id, project_id, project_name, environment, appconfig_id, publish_type, \
         scheduled_time, status, create_time, execute_time, result_log \
         FROM t_publish_schedule WHERE id = ?1",
        &[&id],
    )?;
    if results.is_empty() {
        Err(format!("定时任务 id={} 不存在", id))
    } else {
        Ok(results.remove(0))
    }
}

/// 查询所有待执行的定时发布任务（status = 'pending'，按 scheduled_time 升序）
pub fn query_pending_schedules(conn: &Connection) -> Result<Vec<Value>, String> {
    rows_to_json(
        conn,
        "SELECT id, project_id, project_name, environment, appconfig_id, publish_type, \
         scheduled_time, status, create_time, execute_time, result_log \
         FROM t_publish_schedule WHERE status = 'pending' ORDER BY scheduled_time ASC",
        &[],
    )
}

/// 创建定时发布任务，返回新插入的 ID
pub fn create_schedule(
    conn: &Connection,
    project_id: i64,
    project_name: &str,
    environment: i64,
    appconfig_id: i64,
    publish_type: &str,
    scheduled_time: &str,
) -> Result<i64, String> {
    conn.execute(
        "INSERT INTO t_publish_schedule \
         (project_id, project_name, environment, appconfig_id, publish_type, scheduled_time, status, create_time) \
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'pending', datetime('now', 'localtime'))",
        params![project_id, project_name, environment, appconfig_id, publish_type, scheduled_time],
    )
    .map_err(|e| format!("创建定时发布任务失败: {e}"))?;

    Ok(conn.last_insert_rowid())
}

/// 获取定时任务当前状态（用于 handler 层状态校验）
pub fn get_schedule_status(conn: &Connection, id: i64) -> Result<String, String> {
    let results = rows_to_json(
        conn,
        "SELECT status FROM t_publish_schedule WHERE id = ?1",
        &[&id],
    )?;
    if results.is_empty() {
        Err(format!("定时任务 id={} 不存在", id))
    } else {
        results[0]["status"]
            .as_str()
            .map(|s| s.to_string())
            .ok_or_else(|| "无法读取任务状态".to_string())
    }
}

/// 取消定时任务（设置 status = 'cancelled'，记录 execute_time）
pub fn cancel_schedule(conn: &Connection, id: i64) -> Result<(), String> {
    let affected = conn
        .execute(
            "UPDATE t_publish_schedule SET status = 'cancelled', execute_time = datetime('now', 'localtime') WHERE id = ?1",
            params![id],
        )
        .map_err(|e| format!("取消定时任务失败: {e}"))?;
    if affected == 0 {
        Err(format!("定时任务 id={} 不存在", id))
    } else {
        Ok(())
    }
}

/// 更新定时任务的计划执行时间
pub fn update_schedule_time(
    conn: &Connection,
    id: i64,
    scheduled_time: &str,
) -> Result<(), String> {
    let affected = conn
        .execute(
            "UPDATE t_publish_schedule SET scheduled_time = ?1 WHERE id = ?2",
            params![scheduled_time, id],
        )
        .map_err(|e| format!("更新定时任务时间失败: {e}"))?;
    if affected == 0 {
        Err(format!("定时任务 id={} 不存在", id))
    } else {
        Ok(())
    }
}

/// 删除定时任务
pub fn delete_schedule(conn: &Connection, id: i64) -> Result<(), String> {
    let affected = conn
        .execute("DELETE FROM t_publish_schedule WHERE id = ?1", params![id])
        .map_err(|e| format!("删除定时任务失败: {e}"))?;
    if affected == 0 {
        Err(format!("定时任务 id={} 不存在", id))
    } else {
        Ok(())
    }
}

/// 查询应用配置（带项目名称），供 MCP 发布动作定位使用
pub fn query_app_configs_for_action(
    conn: &Connection,
    project_id: Option<i64>,
) -> Result<Vec<Value>, String> {
    let base = "SELECT ac.id, ac.project_id, p.name AS project_name, ac.environment, ac.ms_build_path, ac.dll_mode, ac.dll_mode_value, ac.code_mode, ac.code_source_id, ac.config_items_json, ac.build_mode FROM t_app_config ac LEFT JOIN t_project p ON ac.project_id = p.id";
    match project_id {
        Some(pid) => {
            let sql = format!("{base} WHERE ac.project_id = ?1 ORDER BY ac.id");
            let params: [&dyn rusqlite::types::ToSql; 1] = [&pid];
            rows_to_json(conn, &sql, &params)
        }
        None => {
            let sql = format!("{base} ORDER BY ac.id");
            rows_to_json(conn, &sql, &[])
        }
    }
}

// ── 备份记录查询（MCP 还原动作）──

/// 按 ID 查询备份记录，供 MCP 还原动作定位使用
pub fn query_backup_by_id(conn: &Connection, id: i64) -> Result<Option<Value>, String> {
    let sql = "SELECT id, project_id, project_name, environment, backup_date, remark, backup_items_json FROM t_backup WHERE id = ?1";
    let mut rows = rows_to_json(conn, sql, &[&id])?;
    Ok(rows.pop())
}

/// 查询指定项目与环境下最新一条备份记录
pub fn query_latest_backup(
    conn: &Connection,
    project_id: i64,
    environment: i64,
) -> Result<Option<Value>, String> {
    let sql = "SELECT id, project_id, project_name, environment, backup_date, remark, backup_items_json FROM t_backup WHERE project_id = ?1 AND environment = ?2 ORDER BY backup_date DESC, id DESC LIMIT 1";
    let mut rows = rows_to_json(conn, sql, &[&project_id, &environment])?;
    Ok(rows.pop())
}

// ── 发布任务队列（t_publish_job）──

/// 新发布任务的定位信息
pub struct NewPublishJob {
    pub action: String,
    pub source: String,
    pub appconfig_id: Option<i64>,
    pub project_id: Option<i64>,
    pub project_name: Option<String>,
    pub environment: Option<i64>,
    pub backup_id: Option<i64>,
}

/// 当前时间（ISO 8601，与前端 `new Date().toISOString()` 同构）
fn now_iso() -> String {
    chrono::Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Millis, true)
}

const JOB_COLUMNS: &str = "id, action, source, appconfig_id, project_id, project_name, environment, status, message, created_at, started_at, ended_at, backup_id";

/// 插入一条排队中的发布任务，返回任务号
pub fn insert_job(conn: &Connection, job: &NewPublishJob) -> Result<i64, String> {
    conn.execute(
        "INSERT INTO t_publish_job (action, source, appconfig_id, project_id, project_name, environment, status, created_at, backup_id) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'queued', ?7, ?8)",
        params![
            job.action,
            job.source,
            job.appconfig_id,
            job.project_id,
            job.project_name,
            job.environment,
            now_iso(),
            job.backup_id
        ],
    )
    .map_err(|e| format!("插入发布任务失败: {e}"))?;
    Ok(conn.last_insert_rowid())
}

/// 更新任务状态，自动维护 started_at / ended_at
pub fn update_job_status(
    conn: &Connection,
    id: i64,
    status: &str,
    message: Option<&str>,
) -> Result<(), String> {
    let now = now_iso();
    let result = match status {
        // 开始执行：首次进入记开始时间，结束时间清空
        "running" => conn.execute(
            "UPDATE t_publish_job SET status = ?2, message = ?3, started_at = COALESCE(started_at, ?1), ended_at = NULL WHERE id = ?4",
            params![now, status, message, id],
        ),
        // 回退队列（锁被占用）：时间线清零，等待重新开始
        "queued" => conn.execute(
            "UPDATE t_publish_job SET status = 'queued', message = ?1, started_at = NULL, ended_at = NULL WHERE id = ?2",
            params![message, id],
        ),
        // 终态：记结束时间
        _ => conn.execute(
            "UPDATE t_publish_job SET status = ?2, message = ?3, ended_at = ?1 WHERE id = ?4",
            params![now, status, message, id],
        ),
    };
    result.map_err(|e| format!("更新发布任务状态失败: {e}"))?;
    Ok(())
}

/// 按任务号查询
pub fn query_job_by_id(conn: &Connection, id: i64) -> Result<Option<Value>, String> {
    let sql = format!("SELECT {JOB_COLUMNS} FROM t_publish_job WHERE id = ?1");
    let mut rows = rows_to_json(conn, &sql, &[&id])?;
    Ok(rows.pop())
}

/// 查询排队中与执行中的任务（按提交顺序）
pub fn query_active_jobs(conn: &Connection) -> Result<Vec<Value>, String> {
    let sql = format!(
        "SELECT {JOB_COLUMNS} FROM t_publish_job WHERE status IN ('queued', 'running') ORDER BY id"
    );
    rows_to_json(conn, &sql, &[])
}

/// 查询指定项目与环境下最近一条任务
pub fn query_latest_job(
    conn: &Connection,
    project_id: i64,
    environment: Option<i64>,
) -> Result<Option<Value>, String> {
    let mut rows = match environment {
        Some(env) => {
            let sql = format!("SELECT {JOB_COLUMNS} FROM t_publish_job WHERE project_id = ?1 AND environment = ?2 ORDER BY id DESC LIMIT 1");
            rows_to_json(conn, &sql, &[&project_id, &env])?
        }
        None => {
            let sql = format!("SELECT {JOB_COLUMNS} FROM t_publish_job WHERE project_id = ?1 ORDER BY id DESC LIMIT 1");
            rows_to_json(conn, &sql, &[&project_id])?
        }
    };
    Ok(rows.pop())
}

/// 统计某任务前面还有几个排队中的任务（不含执行中的）
pub fn count_queued_ahead(conn: &Connection, id: i64) -> Result<i64, String> {
    conn.query_row(
        "SELECT COUNT(*) FROM t_publish_job WHERE status = 'queued' AND id < ?1",
        params![id],
        |row| row.get(0),
    )
    .map_err(|e| format!("统计排队位置失败: {e}"))
}

/// 取消排队中的任务（仅 queued 可取消）
pub fn cancel_job(conn: &Connection, id: i64) -> Result<bool, String> {
    let affected = conn
        .execute(
            "UPDATE t_publish_job SET status = 'canceled', message = '已被调用方取消', ended_at = ?1 WHERE id = ?2 AND status = 'queued'",
            params![now_iso(), id],
        )
        .map_err(|e| format!("取消发布任务失败: {e}"))?;
    Ok(affected > 0)
}

/// 取队首可执行任务号；没有则返回 None
pub fn next_queued_job(conn: &Connection) -> Result<Option<i64>, String> {
    let mut stmt = conn
        .prepare("SELECT id FROM t_publish_job WHERE status = 'queued' ORDER BY id LIMIT 1")
        .map_err(|e| format!("SQL 准备失败: {e}"))?;
    let mut rows = stmt
        .query([])
        .map_err(|e| format!("SQL 查询失败: {e}"))?;
    match rows
        .next()
        .map_err(|e| format!("读取行失败: {e}"))?
    {
        Some(row) => row.get(0).map(Some).map_err(|e| format!("读取任务号失败: {e}")),
        None => Ok(None),
    }
}

/// 应用启动时把残留的执行中任务标记为中断（上次进程异常退出）
pub fn mark_jobs_interrupted_on_startup(conn: &Connection) -> Result<usize, String> {
    conn.execute(
        "UPDATE t_publish_job SET status = 'interrupted', message = '应用重启，任务执行中断', ended_at = ?1 WHERE status = 'running'",
        params![now_iso()],
    )
    .map_err(|e| format!("标记中断任务失败: {e}"))
}

/// 查询最近一条发布台账（前端 t_publish_record），用于补充任务的当前阶段
pub fn query_latest_publish_record(
    conn: &Connection,
    project_id: Option<i64>,
    environment: Option<i64>,
) -> Result<Option<Value>, String> {
    const COLUMNS: &str =
        "id, project_id, environment, start_date, end_date, result, stage_json";
    let mut rows = match (project_id, environment) {
        (Some(p), Some(e)) => {
            let sql = format!("SELECT {COLUMNS} FROM t_publish_record WHERE project_id = ?1 AND environment = ?2 ORDER BY id DESC LIMIT 1");
            rows_to_json(conn, &sql, &[&p, &e])?
        }
        (Some(p), None) => {
            let sql = format!("SELECT {COLUMNS} FROM t_publish_record WHERE project_id = ?1 ORDER BY id DESC LIMIT 1");
            rows_to_json(conn, &sql, &[&p])?
        }
        _ => {
            let sql = format!("SELECT {COLUMNS} FROM t_publish_record ORDER BY id DESC LIMIT 1");
            rows_to_json(conn, &sql, &[])?
        }
    };
    Ok(rows.pop())
}

