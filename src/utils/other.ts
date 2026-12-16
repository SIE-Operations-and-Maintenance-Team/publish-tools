import { nextTick, defineAsyncComponent } from 'vue';
import type { App } from 'vue';
import * as svg from '@element-plus/icons-vue';
import router from '@/router/index';
import pinia from '@/stores/index';
import { storeToRefs } from 'pinia';
import { useThemeConfig } from '@/stores/themeConfig';
import { i18n } from '@/i18n/index';
import { Local } from '@/utils/storage';
import _ from "lodash";
import CryptoJS from "crypto-js";
import { cmdInvoke } from "@/utils/command";
import { verifyUrl } from '@/utils/toolsValidate';

// 引入组件
const SvgIcon = defineAsyncComponent(() => import('@/components/svgIcon/index.vue'));

/**
 * 导出全局注册 element plus svg 图标
 * @param app vue 实例
 * @description 使用：https://element-plus.gitee.io/zh-CN/component/icon.html
 */
export function elSvg(app: App) {
	const icons = svg as any;
	for (const i in icons) {
		app.component(`ele-${icons[i].name}`, icons[i]);
	}
	app.component('SvgIcon', SvgIcon);
}

/**
 * 设置浏览器标题国际化
 * @method const title = useTitle(); ==> title()
 */
export function useTitle() {
	const stores = useThemeConfig(pinia);
	const { themeConfig } = storeToRefs(stores);
	nextTick(() => {
		let webTitle = '';
		let globalTitle: string = themeConfig.value.globalTitle;
		const { path, meta } = router.currentRoute.value;
		if (path === '/login') {
			webTitle = <string>meta.title;
		} else {
			webTitle = setTagsViewNameI18n(router.currentRoute.value);
		}
		// 标题统一带版本号（__NEXT_VERSION__ 源自 package.json，经 vite define 注入）
		document.title = `${webTitle} - ${globalTitle} v${__NEXT_VERSION__}`;
	});
}

/**
 * 设置 自定义 tagsView 名称、 自定义 tagsView 名称国际化
 * @param params 路由 query、params 中的 tagsViewName
 * @returns 返回当前 tagsViewName 名称
 */
export function setTagsViewNameI18n(item: any) {
	let tagsViewName: string = '';
	const { query, params, meta } = item;
	const pattern = /^\{("(zh-cn|en|zh-tw)":"[^,]+",?){1,3}}$/;
	if (query?.tagsViewName || params?.tagsViewName) {
		if (pattern.test(query?.tagsViewName) || pattern.test(params?.tagsViewName)) {
			// 国际化
			const urlTagsParams = (query?.tagsViewName && JSON.parse(query?.tagsViewName)) || (params?.tagsViewName && JSON.parse(params?.tagsViewName));
			tagsViewName = urlTagsParams[i18n.global.locale.value];
		} else {
			// 非国际化
			tagsViewName = query?.tagsViewName || params?.tagsViewName;
		}
	} else {
		// 非自定义 tagsView 名称
		let i18nObj = i18n as any;
		let i18nGlobalObj = i18nObj.global as any;
		if (typeof i18n === "object" && typeof i18nGlobalObj === "object" && typeof i18nGlobalObj.t === "function") {
			tagsViewName = i18nGlobalObj.t(meta.title);
		} else {
			tagsViewName = meta.title;
		}
	}
	return tagsViewName;
}

/**
 * 图片懒加载
 * @param el dom 目标元素
 * @param arr 列表数据
 * @description data-xxx 属性用于存储页面或应用程序的私有自定义数据
 */
export const lazyImg = (el: string, arr: EmptyArrayType) => {
	const io = new IntersectionObserver((res) => {
		res.forEach((v: any) => {
			if (v.isIntersecting) {
				const { img, key } = v.target.dataset;
				v.target.src = img;
				v.target.onload = () => {
					io.unobserve(v.target);
					arr[key]['loading'] = false;
				};
			}
		});
	});
	nextTick(() => {
		document.querySelectorAll(el).forEach((img) => io.observe(img));
	});
};

/**
 * 全局组件大小
 * @returns 返回 `window.localStorage` 中读取的缓存值 `globalComponentSize`
 */
export const globalComponentSize = (): string => {
	const stores = useThemeConfig(pinia);
	const { themeConfig } = storeToRefs(stores);
	return Local.get('themeConfig')?.globalComponentSize || themeConfig.value?.globalComponentSize;
};

/**
 * 对象深克隆
 * @param obj 源对象
 * @returns 克隆后的对象
 */
export function deepClone(obj: EmptyObjectType) {
	let newObj: EmptyObjectType;
	try {
		newObj = obj.push ? [] : {};
	} catch (error) {
		newObj = {};
	}
	for (let attr in obj) {
		if (obj[attr] && typeof obj[attr] === 'object') {
			newObj[attr] = deepClone(obj[attr]);
		} else {
			newObj[attr] = obj[attr];
		}
	}
	return newObj;
}

/**
 * 判断是否是移动端
 */
export function isMobile() {
	if (
		navigator.userAgent.match(
			/('phone|pad|pod|iPhone|iPod|ios|iPad|Android|Mobile|BlackBerry|IEMobile|MQQBrowser|JUC|Fennec|wOSBrowser|BrowserNG|WebOS|Symbian|Windows Phone')/i
		)
	) {
		return true;
	} else {
		return false;
	}
}

/**
 * 判断数组对象中所有属性是否为空，为空则删除当前行对象
 * @description @感谢大黄
 * @param list 数组对象
 * @returns 删除空值后的数组对象
 */
export function handleEmpty(list: EmptyArrayType) {
	const arr = [];
	for (const i in list) {
		const d = [];
		for (const j in list[i]) {
			d.push(list[i][j]);
		}
		const leng = d.filter((item) => item === '').length;
		if (leng !== d.length) {
			arr.push(list[i]);
		}
	}
	return arr;
}

/**
 * 打开外部链接
 * @param val 当前点击项菜单
 */
export function handleOpenLink(val: RouteItem) {
	// const { origin, pathname } = window.location;
	// router.push(val.path);
	// if (val.isLink) window.open(val.meta?.link);
	// else window.open(`${origin}${pathname}#${val.meta?.link}`);

	const { origin, pathname } = window.location;
	router.push(val.path);
	if (verifyUrl(<string>val.meta?.isLink)) window.open(val.meta?.isLink);
	else window.open(`${origin}${pathname}#${val.meta?.isLink}`);
}

/**
 * 获取随机编码
 * @param prefix 前缀
 */
export function getCode(prefix: string = "") {
	var timestamp = new Date().getTime();
	var randomnVal = Math.floor(Math.random() * 30 + timestamp + 1);
	return prefix + randomnVal;
}

/**
 * 添加注释
 * @param validate 验证对象
 * @param val 验证值
 * @returns 注释结果
 */
export const formatAnnotation = (validate: any, val: string): string => {
	let beginAnnotation = " /* ";
	let endAnnotation = " */ ";
	if (!validate) {
		val = beginAnnotation + val + endAnnotation;
	}
	return val;
};

/**
 * 获取对象的默认值
 * @param obj 对象
 * @returns 对象默认值
 */
export function getDefaultSubObject(obj: object) {
	if(!obj) return null;
	let newObj = _.cloneDeep(obj) as any;
	for (const key in newObj) {
		let value = newObj[key];
		switch (typeof value) {
			case 'number':
				newObj[key] = 0;
				break;
			case 'string':
				newObj[key] = null;
				break;
			case 'boolean':
				newObj[key] = false;
				break;
			case 'object':
				if (value instanceof Date) {
					newObj[key] = null;
				} else if (Array.isArray(value)) {
					newObj[key] = [];
				} else if (newObj[key]) {
					newObj[key] = getDefaultSubObject(newObj[key]);
				} else {
					newObj[key] = null;
				}
				break;
			default:
				break;
		}
	}
	return newObj;
}

/**
 * 显示系统
 * @param environment 系统
 * @returns 系统名称
 */
export function displayOs(os: number) {
	switch (os) {
		case 1:
			return "Windows";
		case 2:
			return "Docker";
		default:
			return "未知";
	}
};

/**
 * 显示环境
 * @param environment 环境
 * @returns 环境名称
 */
export function displayEnvironment(environment: number) {
	switch (environment) {
		case 1:
			return "Dev";
		case 2:
			return "Uat";
		case 3:
			return "Pro";
		case 4:
			return "Other";
		default:
			return "未知";
	}
};

/**
 * 保存环境选择到本地存储（按项目维度记忆，供项目发布页与工作台生成共用）
 * @param projectId 项目ID
 * @param environment 环境
 */
export function saveEnvironmentToStorage(projectId: number, environment: number) {
	try {
		localStorage.setItem(`project_environment_${projectId}`, String(environment));
	} catch (error) {
		console.error("保存环境选择失败:", error);
	}
};

/**
 * 从本地存储恢复环境选择
 * @param projectId 项目ID
 * @returns 环境值，未保存时返回 null
 */
export function restoreEnvironmentFromStorage(projectId: number): number | null {
	try {
		const savedEnv = localStorage.getItem(`project_environment_${projectId}`);
		return savedEnv ? Number(savedEnv) : null;
	} catch (error) {
		console.error("恢复环境选择失败:", error);
		return null;
	}
};

/**
 * 显示应用类型
 * @param appType 应用类型
 * @returns 应用类型名称
 */
export function displayAppType(appType: number) {
	switch (appType) {
		case 1:
			return "WebApiHost";
		case 2:
			return "ScheduleServer";
		case 3:
			return "WebClient";
		case 4:
			return "WpfClient";
		case 5:
			return "SpcMonitor";
		default:
			return "未知";
	}
};

/**
 * 去除路径结尾的斜杠
 * @param path 路径
 * @param symbol 替换符默认：/
 * @returns 无结尾斜杠的路径
 */
export function removeSlash(path: string, symbol: string = '/') {
	path = path.replace(/\\\\/g, symbol);
	path = path.replace(/\\/g, symbol);
	if (path.endsWith(symbol)) {
		return path.slice(0, -1);
	} else {
		return path;
	}
}

/**
 * AES加密
 * @param data 加密数据
 * @returns 加密后数据
 */
export async function aesEncrypt(data: string) {
	const encryptionKey = await getEncryptionKey();
    return CryptoJS.AES.encrypt(data, encryptionKey).toString();
}

/**
 * AES解密
 * @param data 解密数据
 * @returns 解密后数据
 */
export async function aesDecrypt(data: string) {
	const decryptKey = await getEncryptionKey();
	const bytes = CryptoJS.AES.decrypt(data, decryptKey);
    return bytes.toString(CryptoJS.enc.Utf8);
}

/**
 * 获取加密Key
 * @returns 加密Key数据
 */
export async function getEncryptionKey() {
	const encryptionResult = await cmdInvoke("get_encryption_key");
	if (encryptionResult.code !== 0) {
	  return null;
	}
	return encryptionResult.data;
  };

/**
 * 统一批量导出
 * @method elSvg 导出全局注册 element plus svg 图标
 * @method useTitle 设置浏览器标题国际化
 * @method setTagsViewNameI18n 设置 自定义 tagsView 名称、 自定义 tagsView 名称国际化
 * @method lazyImg 图片懒加载
 * @method globalComponentSize() element plus 全局组件大小
 * @method deepClone 对象深克隆
 * @method isMobile 判断是否是移动端
 * @method handleEmpty 判断数组对象中所有属性是否为空，为空则删除当前行对象
 * @method handleOpenLink 打开外部链接
 * @method getCode 获取编码
 * @method getGuidEmpty 获取GUID空值
 * @method formatAnnotation 添加注释
 * @method getDefaultSubObject 获取对象的默认值
 * @method displayOs 显示系统
 * @method displayEnvironment 显示环境
 * @method displayAppType 显示应用类型
 * @method removeSlash 去除路径结尾的斜杠
 * @method aesEncrypt AES加密
 * @method aesDecrypt AES解密
 * @method getEncryptionKey 获取加密Key
 */
const other = {
	elSvg: (app: App) => {
		elSvg(app);
	},
	useTitle: () => {
		useTitle();
	},
	setTagsViewNameI18n(route: RouteToFrom) {
		return setTagsViewNameI18n(route);
	},
	lazyImg: (el: string, arr: EmptyArrayType) => {
		lazyImg(el, arr);
	},
	globalComponentSize: () => {
		return globalComponentSize();
	},
	deepClone: (obj: EmptyObjectType) => {
		return deepClone(obj);
	},
	isMobile: () => {
		return isMobile();
	},
	handleEmpty: (list: EmptyArrayType) => {
		return handleEmpty(list);
	},
	handleOpenLink: (val: RouteItem) => {
		handleOpenLink(val);
	},
	getCode: (prefix: string = "") => {
		return getCode(prefix);
	},
	formatAnnotation: (validate: object, val: string) => {
		return formatAnnotation(validate, val);
	},
	getDefaultSubObject: (obj: object) => {
		return getDefaultSubObject(obj);
	},
	displayOs: (os: number) => {
		return displayOs(os);
	},
	displayEnvironment: (environment: number) => {
		return displayEnvironment(environment);
	},
	displayAppType: (appType: number) => {
		return displayAppType(appType);
	},
	removeSlash: (path: string) => {
		return removeSlash(path);
	},
	aesEncrypt: (data: string) => {
		return aesEncrypt(data);
	},
	aesDecrypt: (data: string) => {
		return aesDecrypt(data);
	},
	getEncryptionKey: () => {
		return getEncryptionKey();
	},
};

/**
 * 格式化服务操作日志前缀，用于多服务器多节点的日志区分
 * @param serverName  服务器名称（来自 RowServerType.name / PublishServerType.serverName）
 * @param serverIp    服务器IP（来自 RowServerType.ip / PublishServerType.serverIp），可空
 * @param serviceType 服务类型名：WebClient、ScheduleServer、WebApiHost、SpcMonitor、WpfClient
 * @param serviceIdentity 服务标识：Windows 服务名或 Docker 容器名（来自 serverPathVal.identity / serverConfig.serverIdentity）
 * @returns "[服务器名称(IP)] 服务类型(服务标识)" 格式的日志前缀
 */
export const formatServiceLog = (
  serverName: string,
  serverIp: string | null | undefined,
  serviceType: string,
  serviceIdentity: string,
): string => {
  const server = serverIp ? `${serverName}(${serverIp})` : serverName;
  return `[${server}] ${serviceType}(${serviceIdentity})`;
};

/**
 * 还原结果说明：失败时取最后一条错误日志，便于 MCP 调用方拿到失败原因
 * @param logs 还原过程日志
 * @param success 还原结果
 */
export function getRestoreResultMessage(logs: LogPrintType[], success: boolean) {
  if (success) return "还原成功";
  const errorLog = [...logs].reverse().find((log) => log.type === "log-error");
  return errorLog?.content.value || "还原失败，请查看还原日志";
}

/** 远程备份复制命令的结果标记：区分「已复制 / 复制失败 / 源文件不存在被跳过」 */
export const REMOTE_COPY_MARKERS = {
  copied: "__BACKUP_COPIED__",
  failed: "__BACKUP_FAILED__",
  skipped: "__BACKUP_SKIPPED__",
} as const;

export type RemoteCopyResult = "copied" | "failed" | "skipped";

/**
 * 生成远程备份的复制命令
 * @description 源文件不存在时输出跳过标记并正常退出。直接使用 `[ -e ] && cp` 时，
 * 源缺失会让整条命令以非零退出码结束，进而被判定为备份失败并中断发布流程。
 * @param osName 服务器系统名称（displayOs 的返回值）
 * @param sourcePath 远程源文件路径
 * @param destinationPath 远程目标文件路径
 * @param winDirDestination Windows 下的目录目标；传入时改用 xcopy 复制到该目录，源可以是目录
 * @param preserveAttributes Linux 下是否用 cp -p 保留源文件属性（备份用 true，还原用 false）
 */
export function buildRemoteBackupCopyCommand(
  osName: string,
  sourcePath: string,
  destinationPath: string,
  winDirDestination: string | null = null,
  preserveAttributes: boolean = true
): string {
  const { copied, failed, skipped } = REMOTE_COPY_MARKERS;

  if (osName === "Windows") {
    // 先转换路径斜杠再拼装命令，避免 copy/xcopy 的 /Y 等参数被一并替换
    const src = sourcePath.replace(/\//g, "\\");
    const copyCmd = winDirDestination
      ? `xcopy /Y /K "${src}" "${winDirDestination.replace(/\//g, "\\")}\\"`
      : `copy "${src}" "${destinationPath.replace(/\//g, "\\")}" /Y`;
    return `if exist "${src}" (${copyCmd} >nul 2>&1 && echo ${copied} || echo ${failed}) else (echo ${skipped})`;
  }

  // Linux：存在才复制，缺失时输出跳过标记，不产生失败退出码
  const copyCmd = preserveAttributes ? "cp -p" : "cp";
  return `if [ -e "${sourcePath}" ]; then if ${copyCmd} "${sourcePath}" "${destinationPath}"; then echo ${copied}; else echo ${failed}; fi; else echo ${skipped}; fi`;
}

/**
 * 解析远程备份复制命令的输出标记
 * @description 未匹配到标记时按失败处理，避免异常输出被误判为备份成功
 * @param output 远程命令的标准输出
 */
export function parseRemoteBackupCopyResult(output: unknown): RemoteCopyResult {
  const text = typeof output === "string" ? output : String(output ?? "");
  if (text.includes(REMOTE_COPY_MARKERS.failed)) return "failed";
  if (text.includes(REMOTE_COPY_MARKERS.skipped)) return "skipped";
  if (text.includes(REMOTE_COPY_MARKERS.copied)) return "copied";
  return "failed";
}

/**
 * 生成备份跳过摘要
 * @param skippedFiles 远程不存在而被跳过的文件名
 */
export function formatBackupSkipMessage(skippedFiles: string[]): string {
  if (skippedFiles.length < 1) return "";
  return `跳过 ${skippedFiles.length} 个远程不存在的文件：${skippedFiles.join("、")}`;
}

/**
 * 生成跳过的文件明细（首行为数量，其后每个文件一行）
 * @param skippedFiles 被跳过的文件名（带后缀）
 * @param label 跳过原因说明，如「远程不存在」「备份中不存在」
 */
export function formatSkippedFileLines(
  skippedFiles: string[],
  label: string = "远程不存在"
): string[] {
  if (skippedFiles.length < 1) return [];
  return [
    `跳过 ${skippedFiles.length} 个${label}的文件：`,
    ...skippedFiles.map((fileName) => `　　- ${fileName}`),
  ];
}

// 统一批量导出
export default other;
