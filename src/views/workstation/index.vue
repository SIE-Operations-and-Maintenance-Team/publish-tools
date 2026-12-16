<template>
  <div class="workstation-container layout-padding">
    <!-- 顶部 Steps -->
    <el-card shadow="hover" class="mb15">
      <el-steps
        :active="store.currentStep"
        finish-status="success"
        align-center
      >
        <el-step
          v-for="item in stepTitles"
          :key="item.key"
          :title="$t(item.title)"
          :description="item.desc ? $t(item.desc) : ''"
        />
      </el-steps>
    </el-card>

    <!-- 缺失项提示：canGenerate 不满足时在操作区旁展示 -->
    <el-alert
      v-if="missingItems.length > 0"
      type="warning"
      :closable="false"
      show-icon
      class="mb15"
      :title="
        $t('message.workstation.missingHint', { count: missingItems.length })
      "
      :description="missingItems.join('、')"
    />

    <!-- 表单区，按 currentStep 切换子组件 -->
    <el-card shadow="hover">
      <template #header>
        <div class="workstation-step-header">
          <span>{{
            stepTitles[store.currentStep]?.title
              ? $t(stepTitles[store.currentStep].title as string)
              : $t(stepTitles[0].title as string)
          }}</span>
          <el-button
            link
            type="primary"
            size="small"
            @click="onGoAdvanced"
            >{{ $t("message.workstation.advanced") }}</el-button
          >
        </div>
      </template>

      <!-- 动态步骤组件：Task 8 真实 Step* 组件 -->
      <component :is="stepComp" ref="stepRef" />

      <!-- 步骤导航 -->
      <div class="workstation-step-actions">
        <el-button :disabled="store.currentStep === 0" @click="onPrev">{{
          $t("message.workstation.prev")
        }}</el-button>
        <el-button
          v-if="store.currentStep < 5"
          type="primary"
          :disabled="!store.canNext"
          @click="onNext"
          >{{ $t("message.workstation.next") }}</el-button
        >
        <el-button
          v-else
          type="primary"
          :disabled="!store.canGenerate"
          :loading="generating"
          @click="onGenerate"
          >{{ $t("message.workstation.generate") }}</el-button
        >
      </div>
    </el-card>

    <!-- 新手指引向导：首启自弹 + Header 常驻入口重播 -->
    <OnboardingWizard v-model="onboardingVisible" />
  </div>
</template>

<script setup lang="ts">
import {
  computed,
  defineComponent,
  h,
  onMounted,
  onUnmounted,
  ref,
  defineAsyncComponent,
} from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import { ElMessage } from "element-plus";
import { useWorkstationStore } from "@/stores/workstation";
import { useOnboardingStore } from "@/stores/onboarding";
import mittBus from "@/utils/mitt";

const { t } = useI18n();
const store = useWorkstationStore();
const router = useRouter();
const onboarding = useOnboardingStore();
const onboardingVisible = ref(false);

const OnboardingWizard = defineAsyncComponent(
  () => import("./components/OnboardingWizard.vue")
);

// 真实步骤组件（异步加载，复用既有 Dialog）
const StepProject = defineAsyncComponent(
  () => import("./components/StepProject.vue")
);
const StepSource = defineAsyncComponent(
  () => import("./components/StepSource.vue")
);
const StepServers = defineAsyncComponent(
  () => import("./components/StepServers.vue")
);
const StepAppconfig = defineAsyncComponent(
  () => import("./components/StepAppconfig.vue")
);
const StepPreview = defineAsyncComponent(
  () => import("./components/StepPreview.vue")
);

// 欢迎占位：保留轻量占位，仅 Step 0 使用
const WelcomePlaceholder = defineComponent({
  name: "WelcomePlaceholder",
  setup() {
    return () =>
      h(
        "div",
        { class: "workstation-placeholder" },
        t("message.workstation.welcomePlaceholder")
      );
  },
});

// 6 步对应 WorkstationStep 0|1|2|3|4|5，与 store.currentStep 逐一映射
const stepTitles = [
  { key: "welcome", title: "message.workstation.steps.welcome", desc: "" },
  { key: "project", title: "message.workstation.steps.project", desc: "" },
  {
    key: "source",
    title: "message.workstation.steps.source",
    desc: "message.workstation.steps.sourceDesc",
  },
  { key: "servers", title: "message.workstation.steps.servers", desc: "" },
  { key: "appconfig", title: "message.workstation.steps.appconfig", desc: "" },
  { key: "preview", title: "message.workstation.steps.preview", desc: "" },
] as const;

const stepMap = [
  WelcomePlaceholder,
  StepProject,
  StepSource,
  StepServers,
  StepAppconfig,
  StepPreview,
] as const;

const stepRef = ref<any>(null);

const stepComp = computed(() => {
  const idx = store.currentStep;
  return stepMap[idx] ?? StepPreview;
});

// 缺失项：用于 el-alert 与底部禁用态的文案
const missingItems = computed(() => {
  const items: string[] = [];
  if (!store.draft.projectId)
    items.push(t("message.workstation.missingProject"));
  if (!store.draft.tfsId && !store.draft.gitId) {
    // 仅当应用配置的 dllMode 需要代码源时才提示缺失，否则代码源可跳过
    const ac: any = store.draft.appconfigDraft;
    const needSource = ac?.dllMode === 'TFS' || ac?.dllMode === 'Git';
    if (needSource) items.push(t("message.workstation.missingSource"));
  }
  if (!store.draft.serverIds.length)
    items.push(t("message.workstation.missingServers"));
  if (
    !store.draft.appconfigDraft ||
    Object.keys(store.draft.appconfigDraft).length === 0
  )
    items.push(t("message.workstation.missingAppconfig"));
  return items;
});

const onPrev = () => {
  if (store.currentStep > 0) {
    store.currentStep = (store.currentStep - 1) as WorkstationStep;
    store.persist();
  }
};

const onNext = async () => {
  // 优先调用当前步骤的 validate()，成功后才允许下一步（并已在子组件内 persist）
  if (stepRef.value?.validate) {
    const ok = await stepRef.value.validate();
    if (!ok) return;
  } else if (!store.canNext) {
    ElMessage.warning("请先完成当前步骤必填项");
    return;
  }
  if (store.currentStep < 5) {
    store.currentStep = (store.currentStep + 1) as WorkstationStep;
    store.persist();
  }
};

const generating = ref(false);
const onGenerate = async () => {
  if (!store.canGenerate) {
    ElMessage.warning(
      `生成前请先完成：${missingItems.value.join("、")}`
    );
    return;
  }
  if (!stepRef.value?.onGenerate) return;
  generating.value = true;
  try {
    await stepRef.value.onGenerate();
  } finally {
    generating.value = false;
  }
};

// 高级设置跳转：每步右上角快捷入口，保留旧页能力
const stepAdvancedRoute: Record<number, string> = {
  0: "/home",
  1: "/smom/project",
  2: "/tfs",
  3: "/server",
  4: "/smom/appconfig",
  5: "/home",
};

const onGoAdvanced = () => {
  const target = stepAdvancedRoute[store.currentStep] ?? "/smom/project";
  router.push(target);
};

const onOpenOnboarding = () => {
  onboardingVisible.value = true;
};

onMounted(() => {
  store.restore();
  onboarding.restore();
  // 首次安装只自动弹出一次:弹出即标记,无论用户完成还是直接关闭都不再自动弹
  if (onboarding.shouldAutoOpen()) {
    onboardingVisible.value = true;
    onboarding.markAutoShown();
  }
  mittBus.on("openOnboarding", onOpenOnboarding);
});

onUnmounted(() => {
  mittBus.off("openOnboarding", onOpenOnboarding);
});
</script>

<style scoped>
.workstation-container {
  overflow-y: auto !important;
  min-height: 0;
}

/* 表单卡片保持内容高度，由容器负责滚动，避免被 flex 压缩导致底部按钮不可见 */
.workstation-container > .el-card {
  flex-shrink: 0;
}

.workstation-step-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.workstation-step-actions {
  display: flex;
  justify-content: space-between;
  margin-top: 16px;
}

.workstation-placeholder {
  padding: 24px 12px;
  color: var(--el-text-color-secondary);
  background: var(--el-fill-color-lighter);
  border-radius: 6px;
  text-align: center;
}

.mb15 {
  margin-bottom: 15px;
  flex-shrink: 0;
}
</style>
