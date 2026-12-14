use std::os::windows::process::CommandExt;
use std::process::{Command, Stdio};

/// 编译项目
///
/// # Arguments
/// * `project_file_path` - 项目文件路径
/// * `msbuild_path` - MSBuild编译路径
/// * `is_rebuild` - 是否重新编译
/// * `build_mode` - 编译模式（Debug/Release）
/// * `runtime_identifier` - 目标运行时标识（如 win-arm64），为空表示不指定架构
///
/// # Returns
/// * `Ok(())` 成功
/// * `Err(String)` 失败，返回 MSBuild 错误输出
pub fn build_project(
    project_file_path: &str,
    msbuild_path: &str,
    is_rebuild: bool,
    build_mode: &str,
    runtime_identifier: Option<&str>,
) -> Result<(), String> {
    let mut command = Command::new(msbuild_path);

    // 编译目标：Rebuild 或 Build
    if is_rebuild {
        command.arg("/t:Rebuild");
    } else {
        command.arg("/t:Build");
    }

    let configuration = format!("/p:Configuration={}", build_mode);

    // 指定架构时追加 RuntimeIdentifier，产物落到 bin/<配置>/<tfm>/<rid> 子目录
    let runtime_identifier_arg = match runtime_identifier {
        Some(rid) if !rid.is_empty() => Some(format!("/p:RuntimeIdentifier={}", rid)),
        _ => None,
    };
    // .NET Framework 项目（旧式 csproj）没有 RID 概念：带 RID 还原只会把包降级报成 NU1605 错误，
    // 产物也不会落到 <配置>/<tfm>/<rid>，这里提前拦下并给出明确原因
    if let Some(rid) = runtime_identifier {
        if !rid.is_empty() && is_framework_project(project_file_path) {
            return Err(format!(
                "项目[{}]是 .NET Framework 项目（<TargetFrameworkVersion>），不支持 {} 架构：.NET Framework 无 ARM64 目标，请改用 .NET 6+ 客户端项目，或由外部提供该架构的产物。",
                project_file_path, rid
            ));
        }
    }
    if let Some(rid_arg) = runtime_identifier_arg.as_deref() {
        command.arg(rid_arg);
    }


    let output = command
        .arg(project_file_path)
        .arg("/restore")
        .arg(&configuration)
        .arg("/m")
        // 关闭节点复用：否则 /m 拉起的 worker 节点在编译结束后仍常驻 15 分钟，反复编译会不断累积
        .arg("/nodeReuse:false")
        .arg("/v:quiet")
        .arg("/clp:ErrorsOnly")
        // 环境变量覆盖整棵子进程树（含 /restore 独立进程）
        .env("MSBUILDDISABLENODEREUSE", "1")
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .creation_flags(0x08000000) // CREATE_NO_WINDOW
        .output()
        .map_err(|e| format!("启动 MSBuild 进程失败: {}", e))?;

    if output.status.success() {
        println!("编译 【{}】 成功.", project_file_path);
        Ok(())
    } else {
        // 过滤输出，只保留包含错误/警告的行，去掉 MSBuild 版本横幅等无关信息
        let all_output = String::from_utf8_lossy(&output.stdout).to_string();
        let fallback_output = String::from_utf8_lossy(&output.stderr).to_string();

        let final_msg = all_output
            .lines()
            .chain(fallback_output.lines())
            .filter(|line| line.contains(": error"))
            .map(|line| line.trim())
            .collect::<Vec<_>>()
            .join("\n");

        let final_msg = if !final_msg.is_empty() {
            final_msg
        } else {
            "编译失败，但未捕获到错误输出。请检查 MSBuild 路径或项目配置。".to_string()
        };

        eprintln!("编译 【{}】 失败: {}", project_file_path, final_msg);
        Err(final_msg)
    }
}

/// 判断项目是否为 .NET Framework（旧式 csproj：只声明 TargetFrameworkVersion，没有 TargetFramework）
///
/// csproj 可能是 GBK 编码，按 lossy 解码即可：这里判断的标签名都是纯 ASCII，不受编码影响
fn is_framework_project(project_file_path: &str) -> bool {
    match std::fs::read(project_file_path) {
        Ok(bytes) => {
            let content = String::from_utf8_lossy(&bytes);
            content.contains("<TargetFrameworkVersion>") && !content.contains("<TargetFramework>")
        }
        Err(_) => false,
    }
}
