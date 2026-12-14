// PapersPublish
declare type CommonPapersPublishType = {
	projectName: string;
	environment: number;
	publishMode: number;
	isBackup: number;
	generateDate: string;
	notes?: string;
	isNewVersion: boolean | null;
	backupBasePath?: string;  // 服务端备份基础路径，从数据库按项目回填
}

declare type PublishServerConfigType = {
	serverIdentity: string;
	publishPath: string;
	publishFiles: string[];
}

// PublishServer
declare type PublishServerType = {
	serverName: string;
	serverOs: number | null;
	serverIp: string | null;
	serverPort: number | null;
	serverAccount: string | null;
	serverPwd: string | null;
	serverConfigs: PublishServerConfigType[];
}

// WpfPublishDir
declare type WpfPublishDirType = {
	dirName: string;
	files: string[];
}

// PublishWpf
declare type PublishWpfType = {
	serverName: string;
	serverOs: number | null;
	serverIp: string | null;
	serverPort: number | null;
	serverAccount: string | null;
	serverPwd: string | null;
	// 客户端产物架构；旧发布文件缺该字段时按 x64 处理
	arch?: WpfArchType;
	publishPath: string;
	publishFiles: WpfPublishDirType[];
}

// RemotePublish
declare type RemotePublishType = CommonPapersPublishType & {
	webApiHost: PublishServerType[] | null;
	webClient: PublishServerType[] | null;
	scheduleServer: PublishServerType[] | null;
	spcMonitor: PublishServerType[] | null;
	wpfClient: PublishWpfType[] | null;
};

// LocalPublish
declare type LocalPublishType = CommonPapersPublishType & {
	webApiHost: PublishServerType | null;
	webClient: PublishServerType | null;
	scheduleServer: PublishServerType | null;
	spcMonitor: PublishServerType | null;
	wpfClient: PublishWpfType | null;
};
