import { cmdInvoke } from "@/utils/command";

export type MsBuildPathResult = { ok: true; path: string } | { ok: false; msg: string };

/**
 * 查找本机 MSBuild.exe 路径（调用 Rust 端 find_msbuild_path）
 * 只负责取数和归类结果，提示文案由调用方决定
 */
export async function findMsBuildPath(): Promise<MsBuildPathResult> {
  try {
    const result = await cmdInvoke<string>("find_msbuild_path", {});
    if (result.code === 0) {
      return { ok: true, path: String(result.data ?? "") };
    }
    return { ok: false, msg: String(result.data ?? result.msg) };
  } catch (error) {
    return { ok: false, msg: `查找 MSBuild 路径失败：${JSON.stringify(error)}` };
  }
}
