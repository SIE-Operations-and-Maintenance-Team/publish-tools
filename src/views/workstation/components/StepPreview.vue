<template>
  <div class="step-preview">
    <el-descriptions title="配置清单" :column="1" border size="small">
      <el-descriptions-item label="项目">
        <span v-if="projectName"
          >{{ projectName }}
          <el-tag size="small" style="margin-left: 6px"
            >ID {{ store.draft.projectId }}</el-tag
          ></span
        >
        <span v-else style="color: var(--el-text-color-placeholder)">{{
          store.draft.projectId ? `ID ${store.draft.projectId}` : "未选择"
        }}</span>
      </el-descriptions-item>
      <el-descriptions-item label="代码源">
        <span v-if="sourceLabel">{{ sourceLabel }}</span>
        <span v-else style="color: var(--el-text-color-placeholder)"
          >未选择（Git / TFS 至少其一）</span
        >
      </el-descriptions-item>
      <el-descriptions-item label="服务器">
        <span v-if="serverNames.length"
          >{{ serverNames.join("、") }}
          <el-tag size="small" style="margin-left: 6px"
            >{{ serverNames.length }} 台</el-tag
          ></span
        >
        <span v-else style="color: var(--el-text-color-placeholder)"
          >未选择</span
        >
      </el-descriptions-item>
      <el-descriptions-item label="应用配置">
        <span v-if="hasAppconfig"
          >已配置 · {{ envLabel }} · {{ buildModeLabel }}</span
        >
        <span v-else style="color: var(--el-text-color-placeholder)"
          >未配置</span
        >
      </el-descriptions-item>
      <el-descriptions-item label="备份">
        {{ store.draft.publishOptions?.isBackup === 1 ? "开启" : "关闭" }}
        <span
          v-if="store.draft.publishOptions?.backupBasePath"
          style="margin-left: 8px; word-break: break-all"
          >路径：{{ store.draft.publishOptions.backupBasePath }}</span
        >
      </el-descriptions-item>
    </el-descriptions>

    <el-alert
      type="info"
      :closable="false"
      show-icon
      style="margin-top: 12px"
      title="点击下方“生成发布配置并前往项目发布”后，将自动把当前项目设为默认项目并以所选环境进入「项目发布」页；预检与发布请在项目发布页执行。"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from "vue";
import { ElMessage } from "element-plus";
import { useRouter } from "vue-router";
import { useWorkstationStore } from "@/stores/workstation";
import { useProjectDb } from "@/database/project/index";
import { useGitDb } from "@/database/git/index";
import { useTfsDb } from "@/database/teamFoundationServer/index";
import { useServerDb } from "@/database/servers/index";
import { useAppconfigDb } from "@/database/appconfig/index";
import { displayEnvironment, saveEnvironmentToStorage } from "@/utils/other";

const store = useWorkstationStore();
const router = useRouter();
const projectDb = useProjectDb();
const gitDb = useGitDb();
const tfsDb = useTfsDb();
const serverDb = useServerDb();
const appconfigDb = useAppconfigDb();

const projectName = ref("");
const gitName = ref("");
const tfsName = ref("");
const serverNames = ref<string[]>([]);

const hasAppconfig = computed(
  () =>
    !!store.draft.appconfigDraft &&
    Object.keys(store.draft.appconfigDraft as any).length > 0
);
const envLabel = computed(() => {
  const e = (store.draft.appconfigDraft as any)?.environment;
  return e ? displayEnvironment(Number(e)) : "—";
});
const buildModeLabel = computed(
  () => (store.draft.appconfigDraft as any)?.buildMode || "—"
);
const sourceLabel = computed(() => {
  const parts: string[] = [];
  if (gitName.value) parts.push(`Git: ${gitName.value}`);
  if (tfsName.value) parts.push(`TFS: ${tfsName.value}`);
  if (parts.length === 0) {
    if (store.draft.gitId) parts.push(`Git#${store.draft.gitId}`);
    if (store.draft.tfsId) parts.push(`TFS#${store.draft.tfsId}`);
  }
  return parts.join(" + ");
});

// 解析草稿中的 ID 为可读名称
const loadAll = async () => {
  projectName.value = "";
  gitName.value = "";
  tfsName.value = "";
  serverNames.value = [];
  if (store.draft.projectId) {
    try {
      const r = await projectDb.getProjectById(store.draft.projectId as number);
      const data = (r as any)?.data?.data;
      if (data?.name) projectName.value = data.name;
    } catch (e) {
      console.error("解析项目名称失败：", e);
    }
  }
  if (store.draft.gitId) {
    try {
      const r = await gitDb.getGitById(store.draft.gitId as number);
      const d = (r as any)?.data?.data;
      if (d?.gitName) gitName.value = d.gitName;
    } catch (e) {
      console.error("解析 Git 名称失败：", e);
    }
  }
  if (store.draft.tfsId) {
    try {
      const r = await tfsDb.getTfsById(store.draft.tfsId as number);
      const d = (r as any)?.data?.data;
      if (d?.tfsName) tfsName.value = d.tfsName;
    } catch (e) {
      console.error("解析 TFS 名称失败：", e);
    }
  }
  if (store.draft.serverIds?.length) {
    const ids = [...store.draft.serverIds];
    serverNames.value = await Promise.all(
      ids.map(async (id) => {
        try {
          const r = await serverDb.getServerById(id as number);
          const d = (r as any)?.data?.data;
          return (d?.name as string) || `#${id}`;
        } catch (e) {
          console.error(`解析服务器 #${id} 名称失败：`, e);
          return `#${id}`;
        }
      })
    );
  }
};

const validate = (): boolean => {
  if (!store.canGenerate) {
    ElMessage.warning("尚有必选步骤未完成，无法生成发布配置");
    return false;
  }
  return true;
};

// 生成发布配置并跳转到项目发布页：沿用项目发布页既有的「默认项目 + 环境记忆」定位机制
const onGenerate = async (): Promise<boolean> => {
  if (!validate()) return false;
  const projectId = store.draft.projectId;
  const ac: any = store.draft.appconfigDraft || {};
  const environment = Number(ac.environment);
  if (!projectId || !environment || !ac.id) {
    ElMessage.warning("请先在“应用配置”步骤保存配置");
    return false;
  }
  try {
    // 复核应用配置确实已落库，避免仅草稿存在时生成空配置
    const cfgRes = await appconfigDb.getPublishAppconfigs(projectId, environment);
    if (cfgRes.code !== 0 || !(cfgRes as any)?.data?.data?.id) {
      ElMessage.error("应用配置尚未保存，请返回“应用配置”步骤重新保存");
      return false;
    }
    // 设为默认项目，项目发布页按默认项目加载
    const defRes = await projectDb.updateProjectIsDefault(projectId, 1);
    if (defRes.code !== 0) {
      // 兼容“已是默认项目”时未返回受影响行的情况
      const pr = await projectDb.getProjectById(projectId);
      const isDefault = Number((pr as any)?.data?.data?.isDefault) === 1;
      if (!isDefault) {
        ElMessage.error(defRes.msg || "设置默认项目失败");
        return false;
      }
    }
    // 写入环境记忆，项目发布页恢复该环境
    saveEnvironmentToStorage(projectId, environment);
    ElMessage.success("发布配置已生成，请在项目发布页执行发布");
    await router.push("/home");
    return true;
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    ElMessage.error(`生成发布配置失败：${msg}`);
    return false;
  }
};

watch(
  () => [
    store.draft.projectId,
    store.draft.gitId,
    store.draft.tfsId,
    store.draft.serverIds,
    store.draft.appconfigDraft,
  ],
  () => loadAll(),
  { deep: true }
);

onMounted(async () => {
  await loadAll();
});

defineExpose({ validate, onGenerate });
</script>

<style scoped>
.step-preview {
  padding: 4px 0;
}
</style>
