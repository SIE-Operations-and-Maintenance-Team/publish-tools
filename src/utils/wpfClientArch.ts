import { removeSlash } from "@/utils/other";

/**
 * WpfClient 客户端产物架构相关的公共逻辑。
 *
 * 架构与本地/远端目录的对应关系集中在此，避免编译、发布、生成发布、备份各处
 * 各自拼路径导致口径不一致（例如漏加 win-arm64 会把 x64 产物发到 arm64 目录）。
 */

// 架构下拉数据源
export const WPF_CLIENT_ARCH_OPTIONS: { value: WpfArchType; label: string }[] = [
	{ value: "x64", label: "x64" },
	{ value: "arm64", label: "arm64" },
];

// 架构归一化：缺省/非法值一律按 x64（存量配置无 arch 字段）
export const normalizeWpfArch = (arch?: string | null): WpfArchType =>
	arch === "arm64" ? "arm64" : "x64";

// 该架构的本地产物目录
// x64：就是配置里的客户端生成路径；arm64：RID 编译默认追加 win-arm64 子目录
export const getWpfArchClientPath = (
	clientPath: string | null | undefined,
	arch?: string | null
): string => {
	const base = removeSlash(String(clientPath || ""));
	if (!base) return "";
	return normalizeWpfArch(arch) === "arm64" ? `${base}/win-arm64` : base;
};

// 该架构在 .smom 包内 / 工作台临时目录里的模块目录名
// 旧包只有 WpfClient，arm64 用并列目录，旧版本工具解新包不会读错
export const getWpfArchModuleDir = (arch?: string | null): string =>
	normalizeWpfArch(arch) === "arm64" ? "WpfClient-arm64" : "WpfClient";

// 该架构需要传给 MSBuild 的 RuntimeIdentifier
// x64 返回 null：保持改造前的编译命令完全不变
export const getWpfArchRuntimeIdentifier = (
	arch?: string | null
): string | null => (normalizeWpfArch(arch) === "arm64" ? "win-arm64" : null);

// 待发布条目：服务器 × 发布路径
export type WpfPublishEntry = {
	serverId: number;
	serverName: string;
	arch: WpfArchType;
	moduleDir: string;
	path: string;
	clientPath: string;
};

/**
 * 归一化 wpf 的服务器配置（兼容旧单服务器结构 serverId/serverName/serverPath）
 * 返回新数组，不修改入参
 */
export const getWpfServerArr = (
	wpfClient: WpfClientConfigType | null | undefined
): SelectServerType[] => {
	if (!wpfClient) return [];
	if (Array.isArray(wpfClient.serverArr) && wpfClient.serverArr.length > 0) {
		return wpfClient.serverArr;
	}
	if (!wpfClient.serverId && !wpfClient.serverPath) return [];
	return [
		{
			id: wpfClient.serverId ?? null,
			name: wpfClient.serverName ?? null,
			serverPathArr: [
				{
					label: "",
					value: [
						{
							identity: "",
							path: wpfClient.serverPath || "",
							arch: "x64",
						},
					],
				},
			],
		},
	];
};

/**
 * 把 wpf 配置拍平成待发布条目（服务器 × 路径）
 * 口径与改造前一致：每台服务器只取 serverPathArr[0].value
 */
export const getWpfPublishEntries = (
	wpfClient: WpfClientConfigType | null | undefined
): WpfPublishEntry[] => {
	const entries: WpfPublishEntry[] = [];
	if (!wpfClient) return entries;
	const clientPath = String(wpfClient.clientPath || "");
	const serverArr = getWpfServerArr(wpfClient);
	for (const server of serverArr) {
		if (!server || !server.id) continue;
		const pathValues = server.serverPathArr?.[0]?.value ?? [];
		for (const pathValue of pathValues) {
			const arch = normalizeWpfArch(pathValue?.arch);
			entries.push({
				serverId: Number(server.id),
				serverName: String(server.name ?? ""),
				arch,
				moduleDir: getWpfArchModuleDir(arch),
				path: String(pathValue?.path ?? ""),
				clientPath: getWpfArchClientPath(clientPath, arch),
			});
		}
	}
	return entries;
};

// 配置里实际用到的架构（按 x64、arm64 固定顺序，供编译链路决定编译哪几份产物）
export const getWpfUsedArchs = (
	wpfClient: WpfClientConfigType | null | undefined
): WpfArchType[] => {
	const used = new Set<WpfArchType>();
	for (const entry of getWpfPublishEntries(wpfClient)) used.add(entry.arch);
	return WPF_CLIENT_ARCH_OPTIONS.map((item) => item.value).filter((arch) =>
		used.has(arch)
	);
};

/**
 * 校验同一台服务器下是否有两条路径指向同一个远端目录
 * 同一远端目录下 zip 名固定（Plugins.zip/Lib.zip...），不同架构或不同条目写同一目录会互相覆盖
 * @returns 命中时返回提示文案，未命中返回 null
 */
export const findDuplicateWpfPublishPath = (
	entries: WpfPublishEntry[]
): string | null => {
	const seen = new Set<string>();
	for (const entry of entries) {
		if (!entry.path) continue;
		const key = `${entry.serverId}|${entry.path}`;
		if (seen.has(key)) {
			return `服务器[${entry.serverName}]存在重复的发布路径：${entry.path}（不同架构/条目不能写同一目录）`;
		}
		seen.add(key);
	}
	return null;
};

/**
 * 校验 arm64 是否被用在不支持它的旧版框架上
 * 旧版（未勾选 10.2+）走 .NET Framework，RuntimeIdentifier 无效，产物不会落到 win-arm64 子目录
 * @returns 命中时返回提示文案，未命中返回 null
 */
export const findUnsupportedWpfArchTip = (
	entries: WpfPublishEntry[],
	isNewVersion: boolean | null | undefined
): string | null => {
	if (isNewVersion) return null;
	const hit = entries.find((entry) => entry.arch === "arm64");
	if (!hit) return null;
	return `服务器[${hit.serverName}]的 WpfClient 发布路径选了 arm64，但当前是旧版框架（未勾选 10.2+），arm64 编译不生效，请改回 x64`;
};
