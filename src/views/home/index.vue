<template>
  <div class="publish-container layout-pd">
    <!-- 未完成发布的续跑提示 -->
    <el-alert v-if="resumeState" class="mb15" type="warning" effect="light" :closable="false" show-icon>
      <template #title>
        <span class="resume-tip">
          发布记录 #{{ resumeState.id }}（{{ resumeState.startDate }}）未完成，可恢复上次发布或放弃。
        </span>
        <el-button size="small" type="primary" class="ml10" @click="onContinuePublish">恢复上次发布</el-button>
        <el-button size="small" class="ml10" @click="onAbortResume">放弃</el-button>
      </template>
    </el-alert>
    <el-row :gutter="15" class="publish-card-box mb15">
      <el-col v-for="(fun, index) in visibleFunModule" :key="fun.title" :class="{
        'publish-media publish-media-lg': fun.origIndex > 1,
        'publish-media-sm': fun.origIndex === 1,
      }" class="publish-fun-col">
        <div class="publish-card-item flex"
          v-loading="fun.loading && !(fun.title === '一键发布' || fun.title === '手动发布')"
          :element-loading-text="fun.loadingText"
          @click="onFunModuleHandle(index)">
          <template v-if="fun.loading && (fun.title === '一键发布' || fun.title === '手动发布')">
            <div class="publish-controls" @click.stop>
              <el-button type="warning" plain :icon="VideoPause"
                v-if="!state.publishData.publishPaused"
                @click="onPausePublish">暂停</el-button>
              <el-button type="success" plain :icon="VideoPlay"
                v-if="state.publishData.publishPaused"
                @click="onResumePublish">继续</el-button>
              <el-button type="danger" plain :icon="Close"
                @click="onStopPublish">停止</el-button>
            </div>
          </template>
          <template v-else>
            <div class="flex-margin flex w100">
              <div class="flex-auto">
                <div class="card-item-title">{{ fun.title }}</div>
              </div>
              <div class="publish-card-item-icon flex" :style="{ background: `var(${fun.iconBgColor})` }">
                <svg-icon class="flex-margin" :size="32" :name="fun.iconFont" :class="fun.iconFont"
                  :color="`var(${fun.iconColor})`" />
              </div>
            </div>
          </template>
        </div>
      </el-col>
    </el-row>
    <el-row :gutter="15" class="publish-card-config">
      <el-col :xs="24" :sm="12" :md="12" :lg="12" :xl="12" class="publish-media">
        <div class="publish-card-item">
          <div class="card-item-box">
            <div class="card-title">
              <el-row>
                <el-col :span="12">发布信息</el-col>
                <el-col :span="12">
                  <div class="item-btn-box">
                    <!-- :disabled="
                        state.funModule[currModuleIndex].loading == true ||
                        state.publishData.appconfigData.id == null ||
                        state.publishData.appconfigData.id <= 0
                      " -->
                    <el-button size="small" title="生成SMOM发布文件" text @click="onGeneratePublish">
                      <svg-icon :size="32" color="#606266" title="生成SMOM发布文件" name="smom-icon smom-icon-shengchengqi" />
                    </el-button>
                    <el-button title="修改应用配置" size="small" text :icon="EditPen" :disabled="state.funModule[currModuleIndex].loading == true ||
                      state.publishData.appconfigData.id == null ||
                      state.publishData.appconfigData.id <= 0
                      " @click="onOpenAppConfig"></el-button>
                    <el-button title="发布前预检" size="small" text :icon="Checked"
                      :disabled="state.funModule[currModuleIndex].loading == true"
                      @click="onOpenPreflight"></el-button>
                    <el-button title="刷新|重置" size="small" text :icon="Refresh"
                      :disabled="state.funModule[currModuleIndex].loading == true"
                      @click="getProjectDefault({ keepCurrentEnvironment: true })"></el-button>
                  </div>
                </el-col>
              </el-row>
            </div>
            <div class="card-item-content">
              <el-row>
                <el-col :span="24">
                  <el-select filterable placeholder="请选择要发布的项目" size="default" v-model="state.publishData.projectId"
                    class="mb15" :disabled="state.funModule[currModuleIndex].loading == true" @change="onProjectChange">
                    <el-option v-for="project in projectList" :key="project.id" :label="project.name"
                      :value="project.id" />
                  </el-select>
                </el-col>
              </el-row>

              <div class="card-item-env">
                <el-radio-group size="default" @change="onEnvironmentChange" v-model="state.publishData.environment"
                  :disabled="state.funModule[currModuleIndex].loading == true">
                  <el-radio border :value="1">Dev</el-radio>
                  <el-radio border :value="2">Uat</el-radio>
                  <el-radio border :value="3">Pro</el-radio>
                  <el-radio border :value="4">Other</el-radio>
                </el-radio-group>
              </div>
              <div class="card-item-appconfig">
                <table class="table-appconfig" cellpadding="0" cellspacing="0">
                  <tr>
                    <th>程序集输出路径</th>
                    <td>
                      <a class="t-link-path" href="javascript:void(0);" title="打开程序集输出路径"
                        @click="onOpenAssemblyOutPath(state.publishData.assemblyOutPath)"
                        v-if="state.publishData.assemblyOutPath">{{ state.publishData.assemblyOutPath }}</a>
                      <label v-else>未配置，将采用默认路径</label>
                    </td>
                  </tr>
                </table>
              </div>
              <div class="card-item-appconfig" v-if="state.publishData.appconfigData.dllMode">
                <table class="table-appconfig" cellpadding="0" cellspacing="0">
                  <tr>
                    <th>获取代码</th>
                    <td colspan="3">{{ showCodeSource() }}</td>
                  </tr>
                  <tr>
                    <th>获取dll方式</th>
                    <td colspan="3">{{ showDllMode() }}</td>
                  </tr>
                  <tr
                    v-show="state.publishData.appconfigData.dllMode == 'TFS' || state.publishData.appconfigData.dllMode == 'Git'">
                    <th>生成发布日志</th>
                    <td>
                      <el-switch v-model="generatePublishLog.isEnable" :active-value="true" :inactive-value="false"
                        :disabled="state.funModule[currModuleIndex].loading == true" inline-prompt active-text="开启"
                        inactive-text="关闭" size="default" />
                    </td>
                    <th v-show="generatePublishLog.isEnable">生成方式</th>
                    <td v-show="generatePublishLog.isEnable">
                      <el-select v-model="generatePublishLog.type"
                        :disabled="state.funModule[currModuleIndex].loading == true" placeholder="请选择生成方式"
                        size="default" style="min-width: 50px">
                        <el-option label="默认" value="默认" />
                        <el-option label="仅发布内容" value="仅发布内容" />
                        <el-option label="按日期" value="按日期" />
                        <el-option label="按用户" value="按用户" />
                      </el-select>
                    </td>
                  </tr>
                  <tr v-show="(state.publishData.appconfigData.dllMode == 'TFS' || state.publishData.appconfigData.dllMode == 'Git') &&
                    generatePublishLog.type !== '仅发布内容' &&
                    generatePublishLog.isEnable
                    ">
                    <th>生成信息(包含)</th>
                    <td colspan="3">
                      <el-checkbox v-model="generatePublishLog.displayPublishField.isChangeSet"
                        :disabled="state.funModule[currModuleIndex].loading == true" size="default" label="变更集" />
                      <el-checkbox v-model="generatePublishLog.displayPublishField.isDateTime"
                        :disabled="state.funModule[currModuleIndex].loading == true" size="default" label="日期" />
                      <el-checkbox v-model="generatePublishLog.displayPublishField.isUser"
                        :disabled="state.funModule[currModuleIndex].loading == true" size="default" label="用户" />
                      <el-checkbox v-model="generatePublishLog.displayPublishField.isDll"
                        :disabled="state.funModule[currModuleIndex].loading == true" size="default" label="DLL" />
                    </td>
                  </tr>
                </table>
              </div>
              <div class="card-item-appconfig" v-if="state.publishData.appconfigData.msBuildPath">
                <table class="table-appconfig" cellpadding="0" cellspacing="0">
                  <tr>
                    <th>MsBuild路径</th>
                    <td colspan="3">{{ state.publishData.appconfigData.msBuildPath }}</td>
                  </tr>
                  <tr>
                    <th>重新编译</th>
                    <td>
                      <el-switch v-model="state.publishData.appconfigData.configItems.isRebuild" :active-value="1"
                        :inactive-value="0" :disabled="state.funModule[currModuleIndex].loading == true" inline-prompt
                        active-text="开启" inactive-text="关闭" size="default" />
                    </td>
                    <th>发布前备份</th>
                    <td>
                      <el-switch v-model="state.publishData.appconfigData.configItems.isBackup" :active-value="1"
                        :inactive-value="0" :disabled="state.funModule[currModuleIndex].loading == true" inline-prompt
                        active-text="开启" inactive-text="关闭" size="default" />
                    </td>
                  </tr>
                  <tr>
                    <th>拉取最新代码</th>
                    <td>
                      <el-switch v-model="state.publishData.appconfigData.configItems.isPullLatest" :active-value="1"
                        :inactive-value="0" :disabled="state.funModule[currModuleIndex].loading == true" inline-prompt
                        active-text="开启" inactive-text="关闭" size="default" />
                    </td>
                    <th>发布前预检</th>
                    <td>
                      <el-switch v-model="state.publishData.appconfigData.configItems.isPreflight" :active-value="1"
                        :inactive-value="0" :disabled="state.funModule[currModuleIndex].loading == true" inline-prompt
                        active-text="开启" inactive-text="关闭" size="default" />
                    </td>
                  </tr>
                  <tr>
                    <th>备份路径</th>
                    <td>
                      <el-input
                        v-model="state.publishData.appconfigData.configItems.backupBasePath"
                        placeholder="选填，如 /home/backups/smom"
                        :disabled="true"
                        size="default"
                      />
                    </td>
                  </tr>
                </table>
              </div>
              <div class="card-item-appconfig">
                <table class="table-appconfig mb15" cellpadding="0" cellspacing="0" v-if="
                  state.publishData.appconfigData.configItems?.webApiHost?.clientPath
                ">
                  <tr>
                    <th>应用类型</th>
                    <td>{{ webApiHostName }}</td>
                  </tr>
                  <tr>
                    <th>客户端生成路径</th>
                    <td>
                      <a
                        class="t-link-path"
                        href="javascript:void(0);"
                        title="打开客户端生成路径"
                        @click="
                          onOpenClientPath(
                            state.publishData.appconfigData.configItems.webApiHost
                              .clientPath
                          )
                        "
                        v-if="
                          state.publishData.appconfigData.configItems.webApiHost
                            .clientPath
                        "
                        >{{
                          state.publishData.appconfigData.configItems.webApiHost
                            .clientPath
                        }}</a
                      >
                      <label v-else></label>
                    </td>
                  </tr>
                  <template v-for="(apiServer, asIndex) in state.publishData.appconfigData
                    .configItems.webApiHost.serverArr" :key="asIndex">
                    <tr>
                      <th colspan="2" class="t-align-c">{{ apiServer.name }}</th>
                    </tr>
                    <tr>
                      <td colspan="2" class="t-align-c">
                        <template v-for="serverPath in apiServer.serverPathArr">
                          <table class="table-appconfig table-appconfig-shadow-none mt10 mb10 t-border-none"
                            cellpadding="0" cellspacing="0" v-for="(serverVal, valIndex) in serverPath.value"
                            :key="valIndex">
                            <tr>
                              <th>服务标识</th>
                              <td>{{ serverVal.identity }}</td>
                            </tr>
                            <tr>
                              <th>发布路径</th>
                              <td>{{ serverVal.path }}</td>
                            </tr>
                          </table>
                        </template>
                      </td>
                    </tr>
                  </template>
                  <tr>
                    <td colspan="2" align="center" class="pt5 pb5 t-align-c">
                      <el-button type="danger" plain size="small" title="将该模块移除(让其不参与编译/发布)"
                        :disabled="state.funModule[currModuleIndex].loading == true" @click="
                          state.publishData.appconfigData.configItems.webApiHost.clientPath =
                          ''
                          ">移除</el-button>
                    </td>
                  </tr>
                </table>
                <table class="table-appconfig mb15" cellpadding="0" cellspacing="0" v-if="
                  state.publishData.appconfigData.configItems?.webClient?.clientPath
                ">
                  <tr>
                    <th>应用类型</th>
                    <td>{{ webClientName }}</td>
                  </tr>
                  <tr>
                    <th>客户端生成路径</th>
                    <td>
                      <a
                        class="t-link-path"
                        href="javascript:void(0);"
                        title="打开客户端生成路径"
                        @click="
                          onOpenClientPath(
                            state.publishData.appconfigData.configItems.webClient.clientPath
                          )
                        "
                        v-if="
                          state.publishData.appconfigData.configItems.webClient.clientPath
                        "
                        >{{
                          state.publishData.appconfigData.configItems.webClient.clientPath
                        }}</a
                      >
                      <label v-else></label>
                    </td>
                  </tr>
                  <template v-for="(webServer, wsIndex) in state.publishData.appconfigData
                    .configItems.webClient.serverArr" :key="wsIndex">
                    <tr>
                      <th colspan="2" class="t-align-c">{{ webServer.name }}</th>
                    </tr>
                    <tr>
                      <td colspan="2" class="t-align-c">
                        <template v-for="serverPath in webServer.serverPathArr">
                          <table class="table-appconfig table-appconfig-shadow-none mb10 mt10 t-border-none"
                            cellpadding="0" cellspacing="0" v-for="(serverVal, valIndex) in serverPath.value"
                            :key="valIndex">
                            <tr>
                              <th>服务标识</th>
                              <td>{{ serverVal.identity }}</td>
                            </tr>
                            <tr>
                              <th>发布路径</th>
                              <td>{{ serverVal.path }}</td>
                            </tr>
                          </table>
                        </template>
                      </td>
                    </tr>
                  </template>
                  <tr>
                    <td colspan="2" align="center" class="pt5 pb5 t-align-c">
                      <el-button type="danger" plain size="small" title="将该模块移除(让其不参与编译/发布)"
                        :disabled="state.funModule[currModuleIndex].loading == true" @click="
                          state.publishData.appconfigData.configItems.webClient.clientPath =
                          ''
                          ">移除</el-button>
                    </td>
                  </tr>
                </table>
                <table class="table-appconfig mb15" cellpadding="0" cellspacing="0" v-if="
                  state.publishData.appconfigData.configItems?.scheduleServer
                    ?.clientPath
                ">
                  <tr>
                    <th>应用类型</th>
                    <td>{{ scheduleServerName }}</td>
                  </tr>
                  <tr>
                    <th>客户端生成路径</th>
                    <td>
                      <a
                        class="t-link-path"
                        href="javascript:void(0);"
                        title="打开客户端生成路径"
                        @click="
                          onOpenClientPath(
                            state.publishData.appconfigData.configItems.scheduleServer
                              .clientPath
                          )
                        "
                        v-if="
                          state.publishData.appconfigData.configItems.scheduleServer
                            .clientPath
                        "
                        >{{
                          state.publishData.appconfigData.configItems.scheduleServer
                            .clientPath
                        }}</a
                      >
                      <label v-else></label>
                    </td>
                  </tr>
                  <template v-for="(scheduleServer, asIndex) in state.publishData.appconfigData
                    .configItems.scheduleServer.serverArr" :key="asIndex">
                    <tr>
                      <th colspan="2" class="t-align-c">{{ scheduleServer.name }}</th>
                    </tr>
                    <tr>
                      <td colspan="2" class="t-align-c">
                        <template v-for="serverPath in scheduleServer.serverPathArr">
                          <table class="table-appconfig table-appconfig-shadow-none mt10 mb10 t-border-none"
                            cellpadding="0" cellspacing="0" v-for="(serverVal, valIndex) in serverPath.value"
                            :key="valIndex">
                            <tr>
                              <th>服务标识</th>
                              <td>{{ serverVal.identity }}</td>
                            </tr>
                            <tr>
                              <th>发布路径</th>
                              <td>{{ serverVal.path }}</td>
                            </tr>
                          </table>
                        </template>
                      </td>
                    </tr>
                  </template>
                  <tr>
                    <td colspan="2" align="center" class="pt5 pb5 t-align-c">
                      <el-button type="danger" plain size="small" title="将该模块移除(让其不参与编译/发布)"
                        :disabled="state.funModule[currModuleIndex].loading == true" @click="
                          state.publishData.appconfigData.configItems.scheduleServer.clientPath =
                          ''
                          ">移除</el-button>
                    </td>
                  </tr>
                </table>
                <table class="table-appconfig mb15" cellpadding="0" cellspacing="0" v-if="
                  state.publishData.appconfigData.configItems?.wpfClient?.clientPath
                ">
                  <tr>
                    <th>应用类型</th>
                    <td>{{ wpfClientName }}</td>
                  </tr>
                  <tr>
                    <th>客户端生成路径</th>
                    <td>
                      <a
                        class="t-link-path"
                        href="javascript:void(0);"
                        title="打开客户端生成路径"
                        @click="
                          onOpenClientPath(
                            state.publishData.appconfigData.configItems.wpfClient
                              .clientPath
                          )
                        "
                        v-if="
                          state.publishData.appconfigData.configItems.wpfClient
                            .clientPath
                        "
                        >{{
                          state.publishData.appconfigData.configItems.wpfClient
                            .clientPath
                        }}</a
                      >
                      <label v-else></label>
                    </td>
                  </tr>
                  <tr>
                    <th>生成的目录</th>
                    <td>
                      {{
                        showGenerateDir(
                          String(
                            state.publishData.appconfigData.configItems.wpfClient
                              .generateDirJson
                          )
                        )
                      }}
                    </td>
                  </tr>
                  <tr>
                    <th>是否打包(压缩)</th>
                    <td>
                      {{
                        state.publishData.appconfigData.configItems.wpfClient
                          .isCompress == 1
                          ? "是"
                          : "否"
                      }}
                    </td>
                  </tr>
                  <tr v-if="
                    state.publishData.appconfigData.configItems.wpfClient.isCompress ==
                    1
                  ">
                    <th>打包(压缩)文件</th>
                    <td>
                      {{
                        showCompressFile(
                          String(
                            state.publishData.appconfigData.configItems.wpfClient
                              .compressFileJson
                          )
                        )
                      }}
                    </td>
                  </tr>
                  <template v-for="(wpfServer, wpfIndex) in state.publishData.appconfigData
                    .configItems.wpfClient.serverArr" :key="wpfIndex">
                    <tr>
                      <th colspan="2" class="t-align-c">{{ wpfServer.name }}</th>
                    </tr>
                    <tr>
                      <td colspan="2" class="t-align-c">
                        <template v-for="serverPath in wpfServer.serverPathArr">
                          <table class="table-appconfig table-appconfig-shadow-none mt10 mb10 t-border-none"
                            cellpadding="0" cellspacing="0" v-for="(serverVal, valIndex) in serverPath.value"
                            :key="valIndex">
                            <tr>
                              <th>类型</th>
                              <td>{{ normalizeWpfArch(serverVal.arch) }}</td>
                            </tr>
                            <tr>
                              <th>发布路径</th>
                              <td>{{ serverVal.path }}</td>
                            </tr>
                          </table>
                        </template>
                      </td>
                    </tr>
                  </template>
                  <tr>
                    <td colspan="2" align="center" class="pt5 pb5 t-align-c">
                      <el-button type="danger" plain size="small" title="将该模块移除(让其不参与编译/发布)"
                        :disabled="state.funModule[currModuleIndex].loading == true" @click="
                          state.publishData.appconfigData.configItems.wpfClient.clientPath =
                          ''
                          ">移除</el-button>
                    </td>
                  </tr>
                </table>
                <table class="table-appconfig" cellpadding="0" cellspacing="0" v-if="
                  state.publishData.appconfigData.configItems?.spcMonitor?.clientPath
                ">
                  <tr>
                    <th>应用类型</th>
                    <td>{{ spcMonitorName }}</td>
                  </tr>
                  <tr>
                    <th>客户端生成路径</th>
                    <td>
                      <a
                        class="t-link-path"
                        href="javascript:void(0);"
                        title="打开客户端生成路径"
                        @click="
                          onOpenClientPath(
                            state.publishData.appconfigData.configItems.spcMonitor
                              .clientPath
                          )
                        "
                        v-if="
                          state.publishData.appconfigData.configItems.spcMonitor
                            .clientPath
                        "
                        >{{
                          state.publishData.appconfigData.configItems.spcMonitor
                            .clientPath
                        }}</a
                      >
                      <label v-else></label>
                    </td>
                  </tr>
                  <template v-for="(spcServer, ssIndex) in state.publishData.appconfigData
                    .configItems.spcMonitor.serverArr" :key="ssIndex">
                    <tr>
                      <th colspan="2" class="t-align-c">{{ spcServer.name }}</th>
                    </tr>
                    <tr>
                      <td colspan="2" class="t-align-c">
                        <template v-for="serverPath in spcServer.serverPathArr">
                          <table class="table-appconfig table-appconfig-shadow-none mb10 mt10 t-border-none"
                            cellpadding="0" cellspacing="0" v-for="(serverVal, valIndex) in serverPath.value"
                            :key="valIndex">
                            <tr>
                              <th>服务标识</th>
                              <td>{{ serverVal.identity }}</td>
                            </tr>
                            <tr>
                              <th>发布路径</th>
                              <td>{{ serverVal.path }}</td>
                            </tr>
                          </table>
                        </template>
                      </td>
                    </tr>
                  </template>
                  <tr>
                    <td colspan="2" align="center" class="pt5 pb5 t-align-c">
                      <el-button type="danger" plain size="small" title="将该模块移除(让其不参与编译/发布)"
                        :disabled="state.funModule[currModuleIndex].loading == true" @click="
                          state.publishData.appconfigData.configItems.spcMonitor.clientPath =
                          ''
                          ">移除</el-button>
                    </td>
                  </tr>
                </table>
                <el-empty description="无应用配置信息." v-show="showEmptyAppConfig" :image-size="150" />
              </div>
            </div>
          </div>
        </div>
      </el-col>
      <el-col :xs="24" :sm="12" :md="12" :lg="12" :xl="12">
        <div class="publish-card-item">
          <div class="card-item-box">
            <div class="card-title">
              <el-row>
                <el-col :span="12">日志信息</el-col>
                <el-col :span="12">
                  <div class="item-btn-box">
                    <el-button title="清空日志" size="small" text :icon="CircleClose" @click="onRemoveLogs"></el-button>
                  </div>
                </el-col>
              </el-row>
            </div>
            <div ref="logContentRef" class="card-item-content log-content">
              <p v-for="log in logPrintInfo" :class="log.type">
                {{ log.content.value }}
                <el-text :type="log.content.uploadFile.currNumber >=
                  log.content.uploadFile.totalNumber
                  ? 'primary'
                  : 'warning'
                  " size="small" v-if="log.content.uploadFile && log.content.uploadFile.totalNumber > 0">{{
                    log.content.uploadFile.prefix
                  }}{{ log.content.uploadFile.currNumber }}/{{
                    log.content.uploadFile.totalNumber
                  }}
                  个文件。</el-text>
              </p>
            </div>
          </div>
        </div>
      </el-col>
    </el-row>
    <appconfig-dialog ref="appconfigDialogRef" @environment-change="onAppConfigEnvChange" @refresh="getPublishAppconfigs()" />
    <generate-publish-dialog :done="execApplicationAssemblyDone" @exec-application-assembly="onExecApplicationAssembly"
      @exec-done="onExecDone" @refresh="getPublishAppconfigs()" ref="generatePublishDialogRef" />
    <scheduled-publish-dialog ref="scheduledPublishDialogRef" @refresh="getPublishAppconfigs()" />
    <preflight-dialog ref="preflightDialogRef" />
  </div>
</template>

<script setup lang="ts" name="home">
import {
  reactive,
  ref,
  computed,
  onBeforeMount,
  onMounted,
  onUnmounted,
  onActivated,
  defineAsyncComponent,
  nextTick,
  watch,
} from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import _ from "lodash";
import { Refresh, Checked, CircleClose, EditPen, VideoPause, VideoPlay, Close } from "@element-plus/icons-vue";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { useProjectDb } from "@/database/project/index";
import { useAppconfigDb } from "@/database/appconfig/index";
import { useServerDb } from "@/database/servers/index";
import { useTfsDb } from "@/database/teamFoundationServer/index";
import { useGitDb } from "@/database/git/index";
import { useBackupDb } from "@/database/backups/index";
import { usePublishScheduleDb } from "@/database/publishSchedule/index";
import {
  displayEnvironment,
  removeSlash,
  getDefaultSubObject,
  displayOs,
  formatServiceLog,
  formatSkippedFileLines,
  saveEnvironmentToStorage,
  restoreEnvironmentFromStorage,
} from "@/utils/other";
import { formatDate } from "@/utils/formatTime";
import { cmdInvoke } from "@/utils/command";
import { path } from "@tauri-apps/api";
import { loadBackupItems } from "@/utils/backupAppconfig";
import { backupRemoteServer } from "@/utils/backupAppconfig";
import {
  outPublishContents,
  outDetaultPublishContents,
  outPublishContentByDates,
  outPublishContentByUsers,
  getDllFilesByChangedItems,
  getTfsChangedPath,
  type DllResolveOptions,
} from "@/utils/outPublishInfo";
import { sendNotification } from '@tauri-apps/plugin-notification';
import mittBus from "@/utils/mitt";
import { useSettingsDb } from "@/database/settings/index";
import { loadPublishSettings, getRetryArgs, isIncrementalUploadEnabled } from "@/utils/publishSettings";
import { pullLatestCode, isPullLatestEnabled } from "@/utils/sourceControl";
import { takePendingMcpAction } from "@/utils/mcpPending";
import { usePublishRecordDb, PUBLISH_RESULT } from "@/database/publishRecord";
import {
  acquirePublishLock,
  releasePublishLock,
  clearAllPublishLocks,
  refreshPublishLock,
} from "@/utils/publishLock";
import {
  beginPublishSession,
  finishPublishSession,
  pausePublishSession,
  resumePublishSession,
  getPublishSession,
  getFailedServiceResults,
  findResumableRecord,
  increaseResumeCount,
  abortStaleRecords,
  isBuildDone,
  isBackupDone,
  isServiceDone,
  markBuildDone,
  markBackupDone,
  markServiceCompleted,
  recordServiceResult,
  buildServiceKey,
} from "@/utils/publishSession";
import { runPreflight } from "@/utils/preflight";
import {
  getWpfArchClientPath,
  getWpfArchRuntimeIdentifier,
  getWpfPublishEntries,
  getWpfUsedArchs,
  findDuplicateWpfPublishPath,
  findUnsupportedWpfArchTip,
  normalizeWpfArch,
} from "@/utils/wpfClientArch";

const SvgIcon = defineAsyncComponent(() => import("@/components/svgIcon/index.vue"));

// Rust 端目录上传被用户取消时返回的错误标识（见 upload_module::UPLOAD_CANCELLED_MSG）
const UPLOAD_CANCELLED_HINT = "上传已取消";

// 引入应用配置数据库
const projectDb = useProjectDb();
const appconfigDb = useAppconfigDb();
const serverDb = useServerDb();
const tfsDb = useTfsDb();
const gitDb = useGitDb();
const backupDb = useBackupDb();
const publishScheduleDb = usePublishScheduleDb();
const settingsDb = useSettingsDb();
const publishRecordDb = usePublishRecordDb();
const oneClickEnabled = ref(0); // 0 关 / 1 开

const reloadSettings = async () => {
  const r = await settingsDb.getSettings();
  if (r.code === 0 && r.data) oneClickEnabled.value = r.data.oneClickPublishEnabled;
  // 同步刷新 publishSettings 缓存（供调用点 getRetryArgs 使用）
  await loadPublishSettings();
};

// 引入组件
const appconfigDialogRef = ref();
const generatePublishDialogRef = ref();
const scheduledPublishDialogRef = ref();
const AppconfigDialog = defineAsyncComponent(
  () => import("@/views/appconfig/components/appconfigDialog.vue")
);
const GeneratePublishDialog = defineAsyncComponent(
  () => import("@/views/home/components/generatePublishDialog.vue")
);
const ScheduledPublishDialog = defineAsyncComponent(
  () => import("@/views/home/components/scheduledPublishDialog.vue")
);
const preflightDialogRef = ref();
const PreflightDialog = defineAsyncComponent(
  () => import("@/views/home/components/preflightDialog.vue")
);
// 未完成发布（可续跑）的记录
const resumeState = ref<RowPublishRecordType | null>(null);

// 定义变量内容
const projectList = ref<RowProjectType[]>();
const isRefreshingProjectDefault = ref(false);
const showEmptyAppConfig = ref(false);
const webApiHostName = ref("WebApiHost");
const scheduleServerName = ref("ScheduleServer");
const webClientName = ref("WebClient");
const wpfClientName = ref("WpfClient");
const spcMonitorName = ref("SpcMonitor");
const projectAssemblyOutPath = ref("");
const logPrintInfo = ref<LogPrintType[]>([]);
const logContentRef = ref<HTMLElement>();
const generatePublishLog = ref({
  isEnable: true,
  type: "默认",
  displayPublishField: {
    isChangeSet: true,
    isUser: true,
    isDateTime: true,
    isDll: true,
  } as DisplayPublishFieldType,
  data: "",
  logs: "",
});
// 定时发布相关
const scheduledTimerRef = ref<ReturnType<typeof setInterval> | null>(null);
const isScheduledRunning = ref(false);
const state = reactive({
  funModule: [
    {
      title: "一键发布",
      iconBgColor: "--el-color-primary-light-9",
      iconFont: "smom-icon smom-icon-fabu",
      iconColor: "--el-color-primary",
      loading: false,
      loadingText: "一键发布中",
    },
    {
      title: "获取最新代码",
      iconBgColor: "--next-color-latest-lighter",
      iconFont: "smom-icon smom-icon-zuixinbanben",
      iconColor: "--next-color-latest",
      loading: false,
      loadingText: "拉取中",
    },
    {
      title: "编译项目",
      iconBgColor: "--next-color-warning-lighter",
      iconFont: "smom-icon smom-icon-bianyigongcheng",
      iconColor: "--el-color-warning",
      loading: false,
      loadingText: "编译中",
    },
    {
      title: "获取程序集",
      iconBgColor: "--next-color-warning-lighter",
      iconFont: "smom-icon smom-icon-chengxuji",
      iconColor: "--el-color-warning",
      loading: false,
      loadingText: "获取中",
    },
    {
      title: "手动发布",
      iconBgColor: "--next-color-success-lighter",
      iconFont: "smom-icon smom-icon-shangchuanfabu",
      iconColor: "--el-color-success",
      loading: false,
      loadingText: "发布中",
    },
    {
      title: "定时发布",
      iconBgColor: "--next-color-danger-lighter",
      iconFont: "smom-icon smom-icon-duoyuanfabu",
      iconColor: "--el-color-danger",
      loading: false,
      loadingText: "定时发布",
    },
  ],
  // 项目发布信息
  publishData: {
    projectId: null as any,
    projectName: "",
    assemblyOutPath: "",
    environment: 1,
    appconfigData: {} as RowAppconfigType,
    publishStopped: false,
    publishPaused: false,
    resumeResolve: null as (() => void) | null,
  },
});

// 可见功能模块（Task 9：一键发布开关关时过滤掉"一键发布"，origIndex 标记原始下标防止 class 漂移）
const visibleFunModule = computed(() => {
  const withOrig = state.funModule.map((item, origIndex) => ({ ...item, origIndex }));
  return oneClickEnabled.value === 1
    ? withOrig
    : withOrig.filter((f) => f.title !== "一键发布");
});

// MCP 动作返回值：发布锁被其他流程占用（Rust 队列据此把任务回队重试，不算失败）
const MCP_CODE_PUBLISH_BUSY = 2;
// 最近一次发布是否因全局锁被占用而未开始，供 MCP 结果回传与定时任务排队判断
let lastPublishBusy = false;
// MCP 任务执行中：此时无人在界面前，发布流程不理会「暂停」，避免整条队列被挂住
let mcpActionRunning = false;

// 执行功能模块（界面按钮与 MCP 共用），返回是否成功
const executeFunModule = async (title: string): Promise<boolean> => {
  switch (title) {
    case "获取最新代码": {
      const pullResult = await pullLatestCode(state.publishData.appconfigData, {
        log: (content, type) => printInfoLog(content, type),
      });
      // skipped 表示未执行拉取（无源码管理配置、分支不一致），按未成功返回
      return pullResult.code === 0 && !pullResult.data?.skipped;
    }
    case "一键发布":
      try {
        const oneClickPublishResult = await oneClickPublishing();
        if (oneClickPublishResult) {
          printInfoLog("一键发布成功。");
          await getProjectDefault();
        }
        return oneClickPublishResult;
      } catch (e: any) {
        if (e?.message === "PUBLISH_STOPPED") {
          printInfoLog("发布已停止.", "log-warning");
        }
        return false;
      }
    case "编译项目": {
      const buildProjectsResult = await buildProjects();
      if (buildProjectsResult)
        printInfoLog("编译项目成功，可以尝试：获取程序集、手动发布。");
      return buildProjectsResult;
    }
    case "获取程序集": {
      const getAppAssemblysResult = await getApplicationAssemblys(true);
      if (getAppAssemblysResult) printInfoLog("获取程序集成功。");
      return getAppAssemblysResult;
    }
    case "手动发布":
      try {
        // 手动发布同样走「发布锁 + 预检 + 台账 + 断点续跑」，只是不编译、不拉最新代码
        const publishResult = await runPublishFlow({ build: false, pullCode: false });
        if (publishResult) {
          printInfoLog("手动发布成功。");
          await getProjectDefault();
        }
        return publishResult;
      } catch (e: any) {
        if (e?.message === "PUBLISH_STOPPED") {
          printInfoLog("发布已停止.", "log-warning");
        }
        return false;
      }
    default:
      return false;
  }
};

// 将 MCP 传入的应用配置（数据库行）转换为界面使用的结构
const normalizeMcpAppconfig = (row: any): RowAppconfigType | null => {
  if (!row) return null;
  const configItemsJson = String(row.config_items_json || "{}");
  let configItems: any = {};
  try {
    configItems = JSON.parse(configItemsJson);
  } catch {
    configItems = {};
  }
  return {
    id: Number(row.id),
    projectId: Number(row.project_id),
    projectName: row.project_name || "",
    environment: Number(row.environment),
    msBuildPath: row.ms_build_path || "",
    dllMode: row.dll_mode || "",
    dllModeValue: row.dll_mode_value || "",
    codeMode: row.code_mode || null,
    codeSourceId: row.code_source_id ? Number(row.code_source_id) : null,
    buildMode: row.build_mode || "Debug",
    configItemsJson,
    configItems,
  } as RowAppconfigType;
};

// MCP 触发的功能执行（复用界面按钮的初始化流程）
// code=2 表示发布锁被其他流程占用，Rust 队列会据此把任务回队重试
const runFunModuleForMcp = async (
  title: string
): Promise<{ success: boolean; message: string; code?: number }> => {
  // 每次动作开始前清零，避免上一次发布的锁冲突残留被误判成这一次的结果
  lastPublishBusy = false;
  if (showEmptyAppConfig.value) {
    return { success: false, message: "未获取到应用配置" };
  }
  const running = state.funModule.find((item) => item.loading);
  if (running) {
    return { success: false, message: `正在[${running.title}]中，请稍等` };
  }
  const idx = state.funModule.findIndex((item) => item.title === title);
  if (idx < 0) {
    return { success: false, message: `不支持的操作：${title}` };
  }

  onRemoveLogs();
  state.publishData.publishStopped = false;
  state.publishData.publishPaused = false;
  state.publishData.resumeResolve = null;
  state.funModule[idx].loading = true;
  currModuleIndex.value = idx;
  initLogs();
  if (title === "一键发布" || title === "获取程序集" || title === "手动发布") {
    if (!(await validateTfsLocalPath())) {
      state.funModule[idx].loading = false;
      return { success: false, message: "TFS 本地根目录校验失败" };
    }
  }
  await loadPublishSettings();
  // 从其他页面跳转过来时项目列表可能尚未加载，先补齐，避免取不到程序集输出路径
  if (!projectList.value || projectList.value.length < 1) {
    await getProjectList();
  }
  projectAssemblyOutPath.value = await getProjectOutPath();

  const success = await executeFunModule(title);
  const busy = !success && lastPublishBusy;
  printInfoLog("");
  printInfoLog(generatePublishLog.value.logs, "log-info");
  state.funModule[idx].loading = false;
  generatePublishLog.value.data = "";
  generatePublishLog.value.logs = "";

  return {
    success,
    code: busy ? MCP_CODE_PUBLISH_BUSY : undefined,
    message: success
      ? "执行成功"
      : busy
        ? "发布锁被其他流程占用，任务已回队等待"
        : collectFailLogs() || "执行失败",
  };
};

// MCP 动作入口（App.vue 通过 mittBus 转交）
const onMcpAction = async (payload: any) => {
  // 还原备份由备份页处理，这里不响应也不回传，避免抢答覆盖备份页真实结果
  if (payload?.action === "restoreBackup") return;

  const requestId = payload?.request_id ?? payload?.requestId;
  if (!requestId) return;
  const actionTitles: Record<string, string> = {
    oneClickPublish: "一键发布",
    pullLatestCode: "获取最新代码",
    buildProjects: "编译项目",
    getApplicationAssemblys: "获取程序集",
    manualPublish: "手动发布",
  };
  const title = actionTitles[payload?.action];
  if (!title) {
    const replyResult = await cmdInvoke("mcp_action_result", {
      requestId,
      success: false,
      message: `未知操作：${payload?.action}`,
      code: null,
    });
    if (replyResult.code !== 0) {
      console.warn("回传 MCP 执行结果失败:", replyResult.data);
    }
    return;
  }

  // 传入配置时临时替换界面状态，执行完恢复，不改变用户当前选择
  const appconfig = normalizeMcpAppconfig(payload.appconfig);
  const prev = {
    projectId: state.publishData.projectId,
    projectName: state.publishData.projectName,
    environment: state.publishData.environment,
    appconfigData: state.publishData.appconfigData,
    showEmptyAppConfig: showEmptyAppConfig.value,
  };
  if (appconfig) {
    showEmptyAppConfig.value = false;
    state.publishData.projectId = appconfig.projectId;
    state.publishData.projectName = appconfig.projectName || "";
    state.publishData.environment = appconfig.environment ?? 1;
    state.publishData.appconfigData = appconfig;
    printInfoLog(
      `MCP 调用：${title}（项目：${appconfig.projectName} / 环境：${displayEnvironment(
        Number(appconfig.environment)
      )}）`
    );
  } else {
    printInfoLog(`MCP 调用：${title}（使用界面当前选择）`);
  }

  let result: { success: boolean; message: string; code?: number } = {
    success: false,
    message: "执行异常",
  };

  mcpActionRunning = true;
  // 每 30 秒心跳一次：Rust 侧据此判断界面是否僵死（超过 12 分钟无心跳即判僵死并放行队列）
  const heartbeat = window.setInterval(() => {
    void cmdInvoke("mcp_action_progress", { requestId });
  }, 30 * 1000);
  // 队列判定僵死或调用方请求取消时，Rust 会广播停止信号，让发布流程在下一个检查点退出
  let unlistenStop: UnlistenFn | undefined;
  try {
    unlistenStop = await listen("mcp-action-stop", () => onStopPublish());
  } catch (e) {
    console.warn("监听 MCP 停止信号失败:", e);
  }

  try {
    result = await runFunModuleForMcp(title);
  } catch (e: any) {
    result = { success: false, message: String(e?.message || e) };
  } finally {
    window.clearInterval(heartbeat);
    mcpActionRunning = false;
    unlistenStop?.();
    if (appconfig) {
      state.publishData.projectId = prev.projectId;
      state.publishData.projectName = prev.projectName;
      state.publishData.environment = prev.environment;
      state.publishData.appconfigData = prev.appconfigData;
      showEmptyAppConfig.value = prev.showEmptyAppConfig;
    }
  }

  const replyResult = await cmdInvoke("mcp_action_result", {
    requestId,
    success: result.success,
    message: result.message,
    code: result.code ?? null,
  });
  if (replyResult.code !== 0) {
    console.warn("回传 MCP 执行结果失败:", replyResult.data);
  }
};

// 功能模块触发
const currModuleIndex = ref(0);
const onFunModuleHandle = async (index: number) => {
  // index 是 visibleFunModule 的渲染下标，反查原始下标，避免过滤后漂移
  const origIndex = state.funModule.findIndex(
    (f) => f.title === visibleFunModule.value[index].title
  );
  if (origIndex < 0) return;
  let title = state.funModule[origIndex].title;

  // 定时发布直接打开对话框，不需要其他逻辑
  if (title === "定时发布") {
    if (!state.publishData.appconfigData.id) {
      ElMessage.warning("请先选择项目和发布配置！");
      return;
    }
    scheduledPublishDialogRef.value.openDialog({
      projectId: state.publishData.projectId,
      projectName: state.publishData.projectName,
      environment: state.publishData.environment,
      appconfigId: state.publishData.appconfigData.id,
      oneClickEnabled: oneClickEnabled.value,
    });
    return;
  }

  if (showEmptyAppConfig.value) {
    ElMessage.warning("未获取到要发布的应用配置信息！");
    return;
  }
  let currModule = state.funModule.find((item) => item.loading);
  if (currModule) {
    ElMessage.info(`正在[${currModule.title}]中，请稍等！`);
    return;
  }
  onRemoveLogs();
  // 重置停止/暂停信号
  state.publishData.publishStopped = false;
  state.publishData.publishPaused = false;
  state.publishData.resumeResolve = null;
  state.funModule[origIndex].loading = true;
  currModuleIndex.value = origIndex;
  initLogs();
  if (title === "一键发布" || title === "获取程序集" || title === "手动发布") {
    const validateTfsLocalPathResult = await validateTfsLocalPath();
    if (!validateTfsLocalPathResult) {
      state.funModule[origIndex].loading = false;
      return;
    }
  }
  // 加载发布设置缓存（供后续 copy_path / 服务停止启动 调用点 getRetryArgs 使用）
  await loadPublishSettings();
  projectAssemblyOutPath.value = await getProjectOutPath();
  await executeFunModule(title);
  printInfoLog("");
  printInfoLog(generatePublishLog.value.logs, "log-info");
  state.funModule[origIndex].loading = false;
  generatePublishLog.value.data = "";
  generatePublishLog.value.logs = "";
};

// 验证TFS本地根目录
const validateTfsLocalPath = async () => {
  if (state.publishData.appconfigData.dllMode !== "TFS") return true;
  if (!state.publishData.appconfigData.dllModeValue) {
    printInfoLog(`当前发布配置使用TFS获取dll，请先配置TFS获取程序集的相关信息.`, "log-error");
    return false;
  }

  const selectTfsItem = JSON.parse(
    state.publishData.appconfigData.dllModeValue
  ) as SelectTfsType;
  const tfsItem = await getTfsDetail(Number(selectTfsItem.id));
  if (tfsItem?.tfsLocalPath) return true;

  printInfoLog(`当前发布配置使用TFS获取dll，请先在TFS配置中填写本地根目录.`, "log-error");
  return false;
};

// 获取项目配置信息
// WpfClient 按配置里实际用到的架构展开（arm64 与 x64 共用同一个 csproj，靠 RuntimeIdentifier 区分产物）
const getConfigItemHosts = () => {
  const configItems = state.publishData.appconfigData.configItems;
  let projectHosts: {
    hostItem: CommonAppconfigType;
    csprojFile: string;
    arch?: WpfArchType;
  }[] = [
    {
      hostItem: configItems.webApiHost,
      csprojFile: "SIE.WebApiHost.csproj",
    },
    {
      hostItem: configItems.scheduleServer,
      csprojFile: "SIE.ScheduleServer.csproj",
    },
    {
      hostItem: configItems.webClient,
      csprojFile: "WebClient.csproj",
    },
    {
      hostItem: configItems.spcMonitor,
      csprojFile: "SIE.SpcMonitor.csproj",
    },
  ];
  // 未配置服务器/路径时按 x64 处理，保持改造前的编译行为
  let wpfArchs = getWpfUsedArchs(configItems.wpfClient);
  if (wpfArchs.length < 1) wpfArchs = ["x64"];
  for (let i = 0; i < wpfArchs.length; i++) {
    projectHosts.push({
      hostItem: configItems.wpfClient,
      csprojFile: "WpfClient.csproj",
      arch: wpfArchs[i],
    });
  }
  return projectHosts.filter((item) => item.hostItem.clientPath);
};

// 一键/手动发布检查点
const checkCanContinueHome = async () => {
  if (state.publishData.publishStopped) {
    throw new Error("PUBLISH_STOPPED");
  }
  // 定时发布与 MCP 任务都没有人在界面前操作，跳过暂停逻辑
  // （否则点到暂停就走开，整条发布队列会被一直挂住直到超时）
  if (isScheduledRunning.value || mcpActionRunning) return;
  if (state.publishData.publishPaused) {
    printInfoLog("发布已暂停，等待恢复...", "log-warning");
    state.funModule[currModuleIndex.value].loadingText = "已暂停";
    await new Promise<void>((resolve) => {
      state.publishData.resumeResolve = resolve;
    });
    state.publishData.resumeResolve = null;
    state.funModule[currModuleIndex.value].loadingText = "发布中";
    printInfoLog("发布已恢复.", "log-success");
    if (state.publishData.publishStopped) {
      throw new Error("PUBLISH_STOPPED");
    }
  }
};

const onPausePublish = () => {
  state.publishData.publishPaused = true;
  // 目录上传是单次长调用，先请求 Rust 端在文件边界停下，恢复后按差量续传
  void cmdInvoke("cancel_sync_upload");
};

const onResumePublish = () => {
  state.publishData.publishPaused = false;
  state.publishData.resumeResolve?.();
};

const onStopPublish = () => {
  state.publishData.publishStopped = true;
  // 立即请求 Rust 端中断正在进行的目录上传，避免等待整目录传完
  void cmdInvoke("cancel_sync_upload");
  if (state.publishData.resumeResolve) {
    state.publishData.resumeResolve();
  }
};

// 一键发布前获取最新代码（受应用配置[拉取最新代码]开关控制）
const pullLatestCodeBeforePublish = async () => {
  if (!isPullLatestEnabled(state.publishData.appconfigData.configItems)) return true;
  const pullResult = await pullLatestCode(state.publishData.appconfigData, {
    // 存在冲突时返回非 0，发布中止
    log: (content, type) => printInfoLog(content, type),
  });
  if (pullResult.code !== 0) {
    printInfoLog("获取最新代码失败，发布已中止.", "log-error");
    return false;
  }
  return true;
};

// 打开[发布前预检]面板
const onOpenPreflight = async () => {
  if (!state.publishData.appconfigData.id) {
    ElMessage.warning("请先选择项目与环境，获取应用配置后再预检。");
    return;
  }
  await preflightDialogRef.value.openDialog(state.publishData.appconfigData, false);
};

// 发布前自动预检：仅「错误」项阻断发布
const ensurePreflight = async (): Promise<boolean> => {
  // 应用配置里关闭了「发布前预检」时跳过（仍可从发布信息卡片手动点预检）
  if (state.publishData.appconfigData.configItems.isPreflight === 0) {
    printInfoLog("应用配置已关闭[发布前预检]，跳过预检。", "log-warning");
    return true;
  }
  const report = await runPreflight({
    appconfig: state.publishData.appconfigData,
    resolveServer: getServerDetail,
    checkRemoteService: false,
  });
  if (report.errorCount > 0) {
    const message = `发布前预检发现 ${report.errorCount} 个错误，发布已中止，请按预检结果修正配置（或在应用配置中关闭[发布前预检]）。`;
    ElMessage.error(message);
    printInfoLog(message, "log-error");
    await preflightDialogRef.value.openDialog(state.publishData.appconfigData, false);
    return false;
  }
  if (report.warnCount > 0) {
    printInfoLog(`发布前预检有 ${report.warnCount} 个警告，详见预检面板。`, "log-warning");
  }
  return true;
};

// 字节数格式化（用于上传结果日志）
const formatFileSize = (bytes: number): string => {
  if (!bytes || bytes < 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
};

// 毫秒耗时格式化（上传埋点用，保留亚秒精度）
const formatElapsed = (elapsedMs: number): string => {
  if (!elapsedMs || elapsedMs < 0) return "0.0s";
  return `${(elapsedMs / 1000).toFixed(1)}s`;
};

// 读取服务输出目录下的文件（目录不存在时静默返回空）
const readServiceFiles = async (dirPath: string): Promise<string[]> => {
  const readResult = await cmdInvoke<string[]>("read_files", { path: dirPath });
  if (readResult.code !== 0 || !Array.isArray(readResult.data)) return [];
  return readResult.data;
};

// 收集本次发布的程序集清单（失败不影响发布结果）
const collectPublishArtifacts = async (): Promise<string[]> => {
  const dllItems: string[] = [];
  const serviceNames = [
    "WebApiHost",
    "WebClient",
    "ScheduleServer",
    "SpcMonitor",
    "WpfClient",
  ];
  // 只统计本次发布范围内的服务，避免把「发布前已移除」的服务的旧产物也算进来
  const scope = getPublishSession()?.stage.enabledServices ?? [];
  const targets =
    scope.length > 0
      ? serviceNames.filter((serviceName) => scope.includes(serviceName))
      : serviceNames;
  for (const serviceName of targets) {
    const files = await readServiceFiles(`${projectAssemblyOutPath.value}/${serviceName}`);
    for (const file of files) {
      if (!file.toLowerCase().endsWith(".dll")) continue;
      dllItems.push(`${serviceName}/${file}`);
    }
  }
  return Array.from(new Set(dllItems));
};

// 渲染发布说明（Markdown，随台账入库）
const renderPublishNote = (
  results: PublishServiceResultType[],
  dllItems: string[],
  isResume: boolean
): string => {
  const lines: string[] = [];
  lines.push(`# ${state.publishData.projectName} 发布说明`);
  lines.push("");
  lines.push(`- 发布环境：${displayEnvironment(state.publishData.environment)}`);
  lines.push(`- 发布时间：${formatDate(new Date(), "YYYY-mm-dd HH:MM:SS")}`);
  lines.push(`- 生成方式：${isResume ? "断点续跑" : "常规发布"}`);
  const scope = getPublishSession()?.stage.enabledServices ?? [];
  if (scope.length > 0) {
    lines.push(`- 发布范围：${scope.join("、")}`);
  }
  lines.push(`- 程序集数量：${dllItems.length}`);
  if (results.length > 0) {
    lines.push("");
    lines.push("## 服务发布结果");
    for (const result of results) {
      const stateText = result.success ? "成功" : "失败";
      const errText = result.errors.length > 0 ? `（${result.errors.join("；")}）` : "";
      lines.push(`- ${result.serviceType}：${stateText}${errText}`);
    }
  }
  if (dllItems.length > 0) {
    lines.push("");
    lines.push("## 程序集清单");
    // 按应用类型分组，避免几百个 DLL 铺成一片
    const groupedDllItems = new Map<string, string[]>();
    for (const item of dllItems) {
      const separatorIndex = item.indexOf("/");
      const service = separatorIndex > 0 ? item.slice(0, separatorIndex) : "其他";
      const file = separatorIndex > 0 ? item.slice(separatorIndex + 1) : item;
      const files = groupedDllItems.get(service) ?? [];
      files.push(file);
      groupedDllItems.set(service, files);
    }
    for (const [service, files] of groupedDllItems) {
      lines.push("");
      lines.push(`### ${service}（${files.length}）`);
      for (const file of files) lines.push(`- ${file}`);
    }
  }
  return lines.join("\n");
};

// 刷新「可续跑」提示
const refreshResumableRecord = async () => {
  const projectId = state.publishData.projectId;
  if (!projectId) {
    resumeState.value = null;
    return;
  }
  resumeState.value = await findResumableRecord(projectId, state.publishData.environment);
};

// 发布涉及的服务类型与配置项对应关系（顺序与发布页保持一致）
const PUBLISH_SERVICE_CONFIG: {
  name: string;
  get: () => CommonAppconfigType;
}[] = [
  { name: "WebApiHost", get: () => state.publishData.appconfigData.configItems.webApiHost },
  {
    name: "ScheduleServer",
    get: () => state.publishData.appconfigData.configItems.scheduleServer,
  },
  { name: "WebClient", get: () => state.publishData.appconfigData.configItems.webClient },
  { name: "WpfClient", get: () => state.publishData.appconfigData.configItems.wpfClient },
  { name: "SpcMonitor", get: () => state.publishData.appconfigData.configItems.spcMonitor },
];

// 服务类型 → 配置项字段名（用于读取快照）
const SERVICE_CONFIG_KEY: Record<string, keyof ConfigItemsType> = {
  WebApiHost: "webApiHost",
  ScheduleServer: "scheduleServer",
  WebClient: "webClient",
  WpfClient: "wpfClient",
  SpcMonitor: "spcMonitor",
};

// 收集本次发布包含的服务类型（clientPath 为空视为发布前已「移除」）
const collectEnabledServiceNames = (): string[] => {
  return PUBLISH_SERVICE_CONFIG.filter((service) => {
    const configItem = service.get();
    return Boolean(configItem?.clientPath);
  }).map((service) => service.name);
};

// 安全解析应用配置快照
const parseAppconfigSnapshot = (
  json: string | null | undefined
): RowAppconfigType | null => {
  if (!json) return null;
  try {
    return JSON.parse(json) as RowAppconfigType;
  } catch {
    return null;
  }
};

// 从配置快照中读取某服务的 clientPath
const getSnapshotClientPath = (
  snapshot: RowAppconfigType | null,
  serviceName: string
): string => {
  if (!snapshot?.configItems) return "";
  const key = SERVICE_CONFIG_KEY[serviceName];
  if (!key) return "";
  const item = snapshot.configItems[key] as CommonAppconfigType | undefined;
  return item?.clientPath ?? "";
};

/**
 * 续跑时按「上次发布的服务范围」校正当前配置
 *
 * 场景：发布前把 WpfClient/WebClient 移除（仅内存态，未落库），
 * 之后程序异常退出；重启后配置从数据库重新加载，这两个服务又出现了。
 * 这里用台账里保存的配置快照 + 本次发布的服务范围，把选择还原成上次的样子：
 * 1. 上次被移除的服务 → 保持移除；
 * 2. 上次已整体发布完成的服务 → 不再发布；
 * 3. 上次包含、但当前被移除的服务 → 从快照恢复 clientPath。
 */
const applyPublishScopeFromSnapshot = () => {
  const session = getPublishSession();
  if (!session) return;
  const snapshot = parseAppconfigSnapshot(session.appconfigSnapshotJson);
  // 优先使用记录中的服务范围；老记录没有该字段时退化为解析快照
  let enabled = session.stage.enabledServices ?? [];
  if (enabled.length === 0 && snapshot) {
    enabled = PUBLISH_SERVICE_CONFIG.filter((service) =>
      Boolean(getSnapshotClientPath(snapshot, service.name))
    ).map((service) => service.name);
  }
  const completed = session.stage.completedServices ?? [];
  const excluded: string[] = [];
  const restored: string[] = [];

  for (const service of PUBLISH_SERVICE_CONFIG) {
    const configItem = service.get();
    if (!configItem) continue;
    const inScope = enabled.includes(service.name) && !completed.includes(service.name);
    if (!inScope) {
      if (!configItem.clientPath) continue;
      configItem.clientPath = "";
      // 「上次已发布完成」属于正常的断点续跑跳过，不用提示为「排除」
      if (!completed.includes(service.name)) excluded.push(service.name);
      continue;
    }
    // 在本次范围内但当前配置里被移除：从快照恢复，保证与上次发布一致
    if (!configItem.clientPath) {
      const snapshotClientPath = getSnapshotClientPath(snapshot, service.name);
      if (snapshotClientPath) {
        configItem.clientPath = snapshotClientPath;
        restored.push(service.name);
      }
    }
  }

  if (excluded.length > 0) {
    printInfoLog(
      `按上次发布的配置范围排除以下服务：${excluded.join("、")}`,
      "log-warning"
    );
  }
  if (restored.length > 0) {
    printInfoLog(`按上次发布的配置范围恢复以下服务：${restored.join("、")}`, "log-info");
  }
};

/**
 * 发布主流程：发布锁 → 预检/续跑 → 获取最新代码 → 编译 → 发布 → 写台账
 * @param options build 是否编译（续跑时由检查点决定跳过）；resume 是否为继续发布；
 * pullCode 编译前是否拉取最新代码（一键发布为 true，手动发布默认 false）
 */
const runPublishFlow = async (options: {
  build: boolean;
  resume?: boolean;
  pullCode?: boolean;
}): Promise<boolean> => {
  const appconfig = state.publishData.appconfigData;
  const projectId = state.publishData.projectId;
  if (!appconfig.id || !projectId) return false;
  const environment = state.publishData.environment;
  lastPublishBusy = false;

  // 1. 发布锁：整机同一时间只允许一个发布流程（不区分项目与环境）
  const lock = await acquirePublishLock(projectId, environment);
  if (!lock.ok) {
    const acquiredAt = lock.holder?.acquiredAt
      ? formatDate(new Date(lock.holder.acquiredAt), "YYYY-mm-dd HH:MM:SS")
      : "-";
    const expireAt = lock.holder?.expireAt
      ? formatDate(new Date(lock.holder.expireAt), "YYYY-mm-dd HH:MM:SS")
      : "-";
    const message =
      lock.message ||
      `已有发布流程正在执行（开始时间 ${acquiredAt}，锁有效期至 ${expireAt}），请稍后再试。`;
    ElMessage.warning(message);
    printInfoLog(message, "log-warning");
    lastPublishBusy = true;
    return false;
  }

  // 长时间发布（大目录上传）期间定时续约，避免锁在发布过程中被判过期
  // 间隔需明显小于锁 TTL（10 分钟），3 分钟留出充足余量
  const lockHeartbeat = window.setInterval(() => {
    void refreshPublishLock(lock.token);
  }, 3 * 60 * 1000);

  let succeeded = false;
  // 用户主动点「停止」：记为已中止，不再提示续跑（与失败区分开）
  let stopped = false;
  try {
    if (options.resume) {
      // 2a. 继续上次未完成的发布
      const record =
        resumeState.value ?? (await findResumableRecord(projectId, environment));
      if (!record?.id) {
        ElMessage.warning("没有找到可继续的发布记录，可能已结束或已被删除。");
        return false;
      }
      printInfoLog(`恢复上次未完成的发布记录 #${record.id}。`, "log-warning");
      resumePublishSession(record);
      // 关键：按上次发布时的服务范围校正当前配置，
      // 保证「发布前移除的服务」在续跑时仍然不参与发布
      applyPublishScopeFromSnapshot();
      await increaseResumeCount(record.id);
      resumeState.value = null;
    } else {
      // 2b. 新发布：先预检，再创建台账记录
      if (!(await ensurePreflight())) return false;
      const pending = await findResumableRecord(projectId, environment);
      if (pending?.id) {
        // 上一次发布未正常收尾：标记中止，避免台账堆积「未完成」
        await publishRecordDb.finishPublishRecord(Number(pending.id), {
          endDate: new Date().toISOString(),
          durationMs: 0,
          result: PUBLISH_RESULT.ABORTED,
          stage: pending.stage,
          serviceResults: pending.serviceResults,
          changeLog: pending.changeLog,
          dllItems: pending.dllItems,
          backupId: pending.backupId,
          remark: "被新的发布接管，自动置为已中止。",
        });
      }
      await beginPublishSession({
        projectId,
        projectName: state.publishData.projectName,
        environment,
        appconfigSnapshotJson: JSON.stringify(appconfig),
        // 记录本次发布包含的服务类型（被「移除」的服务不在其中）
        enabledServices: collectEnabledServiceNames(),
        // 记下发布类型：手动发布本就不编译，续跑时不能因为 buildDone=false 就补编译
        publishType: options.build ? "一键发布" : "手动发布",
      });
      // 编译前获取最新代码（续跑不再拉取，避免改变已编译的代码状态）
      if (options.pullCode !== false && !(await pullLatestCodeBeforePublish())) {
        throw new Error("获取最新代码失败，发布已中止。");
      }
    }

    // 3. 编译
    // 一键发布：编译未完成（buildDone=false）时补编译；
    // 手动发布：本就不编译，续跑时也不能按 buildDone 判断去补跑
    const lastPublishType = getPublishSession()?.stage.publishType;
    const needBuild =
      options.build && (options.resume ? lastPublishType !== "手动发布" : true);
    if (needBuild && !isBuildDone()) {
      const buildProjectsResult = await buildProjects();
      if (!buildProjectsResult) {
        throw new Error("编译项目失败，发布已中止。");
      }
    }

    // 4. 发布
    const publishResult = await projectPublish();
    // 任一服务实例失败即视为本次发布未完成
    const failedResults = getFailedServiceResults();
    if (failedResults.length > 0) {
      printInfoLog(
        `共有 ${failedResults.length} 个服务实例发布失败，详见发布日志。`,
        "log-error"
      );
    }
    succeeded = publishResult && failedResults.length === 0;
  } catch (error) {
    if ((error as Error)?.message === "PUBLISH_STOPPED") {
      stopped = true;
      printInfoLog("发布已停止，本次发布记录标记为「已中止」。", "log-warning");
    } else {
      printInfoLog(String(error), "log-error");
    }
    succeeded = false;
  } finally {
    const session = getPublishSession();
    if (session) {
      const dllItems = await collectPublishArtifacts();
      const changeLog: PublishChangeLogType = {
        changeSets: [],
        users: [],
        items: dllItems,
        text: renderPublishNote(session.serviceResults, dllItems, session.isResume),
      };
      if (succeeded) {
        await finishPublishSession(PUBLISH_RESULT.SUCCESS, changeLog, dllItems);
        printInfoLog(`发布记录已保存到台账（#${session.recordId ?? "-"}）。`, "log-success");
      } else if (stopped) {
        // 用户主动停止：直接收尾为「已中止」，不进入续跑提示
        await finishPublishSession(
          PUBLISH_RESULT.ABORTED,
          changeLog,
          dllItems,
          "用户停止发布。"
        );
        printInfoLog(`发布记录已标记为已中止（#${session.recordId ?? "-"}）。`, "log-warning");
      } else {
        // 失败时保留「未完成」状态，供断点续跑
        await pausePublishSession(changeLog, dllItems);
        printInfoLog("发布未完成：已保留进度，可在页面顶部的提示条继续发布。", "log-warning");
      }
    }
    window.clearInterval(lockHeartbeat);
    await releasePublishLock(lock.token);
    await refreshResumableRecord();
  }

  return succeeded;
};

// 恢复上次未完成的发布（跳过已完成的服务与已完成的编译）
const onContinuePublish = async () => {
  const currentLoading = state.funModule.find((item) => item.loading);
  if (currentLoading) {
    ElMessage.info(`正在[${currentLoading.title}]中，请稍等！`);
    return;
  }
  if (!state.publishData.appconfigData.id) {
    ElMessage.warning("请先选择项目和发布配置！");
    return;
  }
  // 按上次发布类型高亮对应卡片（一键发布 / 手动发布），暂停与停止按钮才落在正确的卡片上
  const resumeTitle =
    resumeState.value?.stage?.publishType === "手动发布" ? "手动发布" : "一键发布";
  const resumeIndex = Math.max(
    0,
    state.funModule.findIndex((item) => item.title === resumeTitle)
  );
  onRemoveLogs();
  initLogs();
  state.publishData.publishStopped = false;
  state.publishData.publishPaused = false;
  state.publishData.resumeResolve = null;
  currModuleIndex.value = resumeIndex;
  state.funModule[resumeIndex].loading = true;
  projectAssemblyOutPath.value = await getProjectOutPath();
  try {
    // 传 build:true，由 runPublishFlow 内的 isBuildDone() 与上次发布类型决定是否需要编译：
    // 一键发布若上次中断在编译阶段（buildDone=false）需先编译，否则会发布旧程序集；
    // 手动发布本就不编译，不会补跑
    const resumed = await runPublishFlow({ build: true, resume: true });
    if (resumed) {
      printInfoLog("恢复上次发布成功。", "log-success");
      await getProjectDefault();
    }
  } finally {
    state.funModule[resumeIndex].loading = false;
    printInfoLog("");
    generatePublishLog.value.data = "";
    generatePublishLog.value.logs = "";
  }
};

// 放弃未完成的发布
const onAbortResume = async () => {
  const record = resumeState.value;
  if (!record?.id) return;
  try {
    await ElMessageBox.confirm(
      `确认放弃发布记录 #${record.id} 吗？放弃后该记录不可再续跑。`,
      "放弃发布",
      {
        type: "warning",
        confirmButtonText: "确定",
        cancelButtonText: "取消",
      }
    );
  } catch {
    return;
  }
  await publishRecordDb.finishPublishRecord(Number(record.id), {
    endDate: new Date().toISOString(),
    durationMs: 0,
    result: PUBLISH_RESULT.ABORTED,
    stage: record.stage,
    serviceResults: record.serviceResults,
    changeLog: record.changeLog,
    dllItems: record.dllItems,
    backupId: record.backupId,
    remark: "用户放弃该次发布。",
  });
  resumeState.value = null;
  ElMessage.success("已放弃该次发布。");
};

// 一健发布
const oneClickPublishing = async () => {
  return await runPublishFlow({ build: true });
};

// 执行获取程序集
const execApplicationAssemblyDone = ref(false);
const onExecApplicationAssembly = async () => {
  if (!state.publishData.appconfigData.id) return false;
  projectAssemblyOutPath.value = await getProjectOutPath();
  const getAppAssemblysResult = await getApplicationAssemblys();
  if (!getAppAssemblysResult) return false;
  execApplicationAssemblyDone.value = true;
  return true;
};

// 执行[获取程序集]完成
const onExecDone = () => {
  execApplicationAssemblyDone.value = false;
};

// 项目发布
const projectPublish = async () => {
  if (!state.publishData.appconfigData.id) return false;
  await checkCanContinueHome();
  const getAppAssemblysResult = await getApplicationAssemblys();
  if (!getAppAssemblysResult) return false;

  // 发布前备份（断点续跑：上次已完成备份时跳过，避免重复备份）
  if (state.publishData.appconfigData.configItems.isBackup == 1 && !isBackupDone()) {
    const backupId = await publishBeforeBackup(state.publishData.appconfigData.id);
    if (backupId === false) return false;
    // 记录备份ID，供「一键回滚」从台账回到本次发布前的版本
    await markBackupDone(backupId > 0 ? backupId : null);
  }

  await checkCanContinueHome();
  // 发布 WebApiHost
  const publishWebApiResult = await publishWebApiHost();
  if (!publishWebApiResult) {
    return false;
  }
  await markServiceCompleted("WebApiHost");
  state.publishData.appconfigData.configItems.webApiHost.clientPath = "";

  await checkCanContinueHome();
  // 发布 ScheduleServer
  const publishScheduleResult = await publishScheduleServer();
  if (!publishScheduleResult) {
    return false;
  }
  await markServiceCompleted("ScheduleServer");
  state.publishData.appconfigData.configItems.scheduleServer.clientPath = "";

  await checkCanContinueHome();
  // 发布 WpfClient
  let publishWpfClientResult = false;
  if (state.publishData.appconfigData.configItems.isNewVersion) {
    publishWpfClientResult = await newPublishWpfClient();
  } else {
    publishWpfClientResult = await publishWpfClient();
  }
  if (!publishWpfClientResult) {
    return false;
  }
  await markServiceCompleted("WpfClient");
  state.publishData.appconfigData.configItems.wpfClient.clientPath = "";

  await checkCanContinueHome();
  // 发布 SpcMonitor
  const publishSpcMonitorResult = await publishSpcMonitor();
  if (!publishSpcMonitorResult) {
    return false;
  }
  await markServiceCompleted("SpcMonitor");
  state.publishData.appconfigData.configItems.spcMonitor.clientPath = "";

  await checkCanContinueHome();
  // 发布 WebClient
  const publishWebClientResult = await publishWebClient();
  if (!publishWebClientResult) {
    return false;
  }
  await markServiceCompleted("WebClient");
  state.publishData.appconfigData.configItems.webClient.clientPath = "";
  try {
    sendNotification({
      title: "发布完成",
      body: "SMOM项目发布完成！"
    });
  } catch (err) {
    console.error("发送通知失败:", err);
  }
  return true;
};

// 生成发布
const onGeneratePublish = async () => {
  if (!state.publishData.appconfigData.id) return;
  // const appConfigResult = await useAppconfigDb().getAppconfigById(
  //   state.publishData.appconfigData.id
  // );
  // if (appConfigResult.code !== 0) return;
  // generatePublishDialogRef.value.openDialog("edit", appConfigResult.data.data);
  generatePublishDialogRef.value.openDialog("edit", state.publishData.appconfigData);
};

// 发布前备份
const publishBeforeBackup = async (id: number) => {
  // 备份前先响应暂停/停止，避免刚点停止又开始一轮备份
  await checkCanContinueHome();
  // 传入当前会话的内存态配置：备份需与页面上的「移除」保持一致，不能按 id 重查库
  var backupItem = await loadBackupItems(
    id,
    "发布前备份",
    false,
    state.publishData.appconfigData
  );
  if (!backupItem) return false;
  var backupData = backupItem as RowBackupType;
  printInfoLog("");

  // 提示未参与备份的模块（本次已移除或本就未配置[客户端生成路径]）
  const backupConfigItems = state.publishData.appconfigData.configItems;
  const skippedBackupModules = new Array<string>();
  if (!backupConfigItems?.webApiHost?.clientPath)
    skippedBackupModules.push(webApiHostName.value);
  if (!backupConfigItems?.scheduleServer?.clientPath)
    skippedBackupModules.push(scheduleServerName.value);
  if (!backupConfigItems?.webClient?.clientPath)
    skippedBackupModules.push(webClientName.value);
  if (!backupConfigItems?.wpfClient?.clientPath)
    skippedBackupModules.push(wpfClientName.value);
  if (!backupConfigItems?.spcMonitor?.clientPath)
    skippedBackupModules.push(spcMonitorName.value);
  if (skippedBackupModules.length > 0) {
    printInfoLog(
      `以下模块未配置或已移除[客户端生成路径]，不参与备份：${skippedBackupModules.join("、")}`,
      "log-warning"
    );
  }

  // 备份[WebApiHost]
  if (backupData.backupItems.webApiHost && backupData.backupItems.webApiHost.length > 0) {
    const currLogIndex = printInfoLog(`正在备份 ${webApiHostName.value}.`);
    const backupWebApiHostResult = await backupRemoteServer(
      "WebApiHost",
      backupData.backupItems.webApiHost,
      (uploadFile: UploadFileNumberType) => {
        updateLogProgress(currLogIndex, uploadFile.prefix || "", uploadFile.currNumber, uploadFile.totalNumber);
      },
      false,
      checkCanContinueHome
    );
    if (backupWebApiHostResult.code !== 0) {
      printInfoLog(
        `备份 ${webApiHostName.value} 失败：${backupWebApiHostResult.msg}.`,
        "log-error"
      );
      return false;
    }
    printInfoLog(backupWebApiHostResult.msg, "log-success");
    printSkippedBackupFiles(backupWebApiHostResult.data);
  }

  // 备份[ScheduleServer]
  if (
    backupData.backupItems.scheduleServer &&
    backupData.backupItems.scheduleServer.length > 0
  ) {
    const currLogIndex = printInfoLog(`正在备份 ${scheduleServerName.value}.`);
    const backupScheduleServerResult = await backupRemoteServer(
      "ScheduleServer",
      backupData.backupItems.scheduleServer,
      (uploadFile: UploadFileNumberType) => {
        updateLogProgress(currLogIndex, uploadFile.prefix || "", uploadFile.currNumber, uploadFile.totalNumber);
      },
      false,
      checkCanContinueHome
    );
    if (backupScheduleServerResult.code !== 0) {
      printInfoLog(
        `备份 ${scheduleServerName.value} 失败：${backupScheduleServerResult.msg}.`,
        "log-error"
      );
      return false;
    }
    printInfoLog(backupScheduleServerResult.msg, "log-success");
    printSkippedBackupFiles(backupScheduleServerResult.data);
  }

  // 备份[WebClient]
  if (backupData.backupItems.webClient && backupData.backupItems.webClient.length > 0) {
    const currLogIndex = printInfoLog(`正在备份 ${webClientName.value}.`);
    const backupWebClientResult = await backupRemoteServer(
      "WebClient",
      backupData.backupItems.webClient,
      (uploadFile: UploadFileNumberType) => {
        updateLogProgress(currLogIndex, uploadFile.prefix || "", uploadFile.currNumber, uploadFile.totalNumber);
      },
      false,
      checkCanContinueHome
    );
    if (backupWebClientResult.code !== 0) {
      printInfoLog(
        `备份 ${webClientName.value} 失败：${backupWebClientResult.msg}.`,
        "log-error"
      );
      return false;
    }
    printInfoLog(backupWebClientResult.msg, "log-success");
    printSkippedBackupFiles(backupWebClientResult.data);
  }

  // 备份[WpfClient]
  if (backupData.backupItems.wpfClient && backupData.backupItems.wpfClient.length > 0) {
    const currLogIndex = printInfoLog(`正在备份 ${wpfClientName.value}.`);
    const backupWpfClientResult = await backupRemoteServer(
      "WpfClient",
      backupData.backupItems.wpfClient,
      (uploadFile: UploadFileNumberType) => {
        updateLogProgress(currLogIndex, uploadFile.prefix || "", uploadFile.currNumber, uploadFile.totalNumber);
      },
      Boolean(state.publishData.appconfigData.configItems.isNewVersion),
      checkCanContinueHome
    );
    if (backupWpfClientResult.code !== 0) {
      printInfoLog(
        `备份 ${wpfClientName.value} 失败：${backupWpfClientResult.msg}.`,
        "log-error"
      );
      return false;
    }
    printInfoLog(backupWpfClientResult.msg, "log-success");
    printSkippedBackupFiles(backupWpfClientResult.data);
  }

  // 备份[SpcMonitor]
  if (backupData.backupItems.spcMonitor && backupData.backupItems.spcMonitor.length > 0) {
    const currLogIndex = printInfoLog(`正在备份 ${spcMonitorName.value}.`);
    const backupSpcMonitorResult = await backupRemoteServer(
      "SpcMonitor",
      backupData.backupItems.spcMonitor,
      (uploadFileNumber: UploadFileNumberType) => {
        updateLogProgress(currLogIndex, uploadFileNumber.prefix || "", uploadFileNumber.currNumber, uploadFileNumber.totalNumber);
      },
      false,
      checkCanContinueHome
    );
    if (backupSpcMonitorResult.code !== 0) {
      printInfoLog(
        `备份 ${spcMonitorName.value} 失败：${backupSpcMonitorResult.msg}.`,
        "log-error"
      );
      return false;
    }
    printInfoLog(backupSpcMonitorResult.msg, "log-success");
    printSkippedBackupFiles(backupSpcMonitorResult.data);
  }

  let insertResult = await backupDb.insertBackup(backupData);
  if (insertResult.code !== 0) {
    printInfoLog(`备份失败：${insertResult.msg}.`, "log-error");
    return false;
  }
  // 返回备份记录ID（供发布台账「一键回滚」关联）
  return insertResult.data > 0 ? insertResult.data : 0;
};

// 发布[WebApiHost]服务
const publishWebApiHost = async () => {
  const webApiHostItem = state.publishData.appconfigData.configItems.webApiHost;
  if (!webApiHostItem.clientPath) return true;

  printInfoLog("");
  for (let i = 0; i < webApiHostItem.serverArr.length; i++) {
    const webApiServer = webApiHostItem.serverArr[i];
    if (!webApiServer.id) {
      printInfoLog(
        ` ${webApiHostName.value} 未选择服务或该服务器不存在，请检查.`,
        "log-error"
      );
      return false;
    }
    const serverInfo = await getServerDetail(webApiServer.id);
    if (!serverInfo) {
      printInfoLog(`服务[${webApiServer.name}]不存在，请检查.`, "log-error");
      return false;
    }

    // 发布服务
    printInfoLog(`发布 ${webApiHostName.value} 服务[${webApiServer.name}]中，请稍等！`);
    const publishResult = await serverPublish(
      serverInfo,
      webApiServer.serverPathArr,
      webApiHostName.value
    );
    if (!publishResult) return false;
  }
  return true;
};

// 发布[SpcMonitor]服务
const publishSpcMonitor = async () => {
  const spcMonitorItem = state.publishData.appconfigData.configItems.spcMonitor;
  if (!spcMonitorItem.clientPath) return true;

  printInfoLog("");
  for (let i = 0; i < spcMonitorItem.serverArr.length; i++) {
    const spcMonitorServer = spcMonitorItem.serverArr[i];
    if (!spcMonitorServer.id) {
      printInfoLog(
        ` ${spcMonitorName.value} 未选择服务或该服务器不存在，请检查.`,
        "log-error"
      );
      return false;
    }
    const serverInfo = await getServerDetail(spcMonitorServer.id);
    if (!serverInfo) {
      printInfoLog(`服务[${spcMonitorServer.name}]不存在，请检查.`, "log-error");
      return false;
    }

    // 发布服务
    printInfoLog(
      `发布 ${spcMonitorName.value} 服务[${spcMonitorServer.name}]中，请稍等！`
    );
    const publishResult = await serverPublish(
      serverInfo,
      spcMonitorServer.serverPathArr,
      spcMonitorName.value
    );
    if (!publishResult) return false;
  }
  return true;
};

// 发布[WebClient]服务
const publishWebClient = async () => {
  const webClientItem = state.publishData.appconfigData.configItems.webClient;
  if (!webClientItem.clientPath) return true;

  printInfoLog("");
  for (let i = 0; i < webClientItem.serverArr.length; i++) {
    const webClientServer = webClientItem.serverArr[i];
    if (!webClientServer.id) {
      printInfoLog(
        ` ${webClientName.value} 未选择服务或该服务器不存在，请检查.`,
        "log-error"
      );
      return false;
    }
    const serverInfo = await getServerDetail(webClientServer.id);
    if (!serverInfo) {
      printInfoLog(`服务[${webClientServer.name}]不存在，请检查.`, "log-error");
      return false;
    }

    // 发布服务
    printInfoLog(`发布 ${webClientName.value} 服务[${webClientServer.name}]中，请稍等！`);
    const publishResult = await serverPublish(
      serverInfo,
      webClientServer.serverPathArr,
      webClientName.value
    );
    if (!publishResult) return false;
  }
  return true;
};

// 发布[ScheduleServer]服务
const publishScheduleServer = async () => {
  const scheduleServerItem = state.publishData.appconfigData.configItems.scheduleServer;
  if (!scheduleServerItem.clientPath) return true;

  printInfoLog("");

  for (let i = 0; i < scheduleServerItem.serverArr.length; i++) {
    const scheduleServer = scheduleServerItem.serverArr[i];
    if (!scheduleServer.id) {
      printInfoLog(
        ` ${scheduleServerName.value} 未选择服务或该服务器不存在，请检查.`,
        "log-error"
      );
      return false;
    }
    const serverInfo = await getServerDetail(scheduleServer.id);
    if (!serverInfo) {
      printInfoLog(`服务[${scheduleServer.name}]不存在，请检查.`, "log-error");
      return false;
    }

    // 发布服务
    printInfoLog(`发布 ${scheduleServerName.value} 服务[${scheduleServer.name}]中，请稍等！`);

    for (let j = 0; j < scheduleServer.serverPathArr.length; j++) {
      const serverPath = scheduleServer.serverPathArr[j];
      if (!serverPath.value) {
        printInfoLog(`服务[${scheduleServer.name}]未配置，请检查.`, "log-error");
        return false;
      }

      for (let k = 0; k < serverPath.value.length; k++) {
        const result = await serverPublishInstance(
          serverInfo,
          serverPath.value[k],
          scheduleServerName.value
        );
        if (!result.success) return false;
      }
    }
  }
  return true;
};

// [新]发布[WpfClient]服务
const newPublishWpfClient = async () => {
  const wpfClientItem = state.publishData.appconfigData.configItems.wpfClient;
  if (!wpfClientItem.clientPath) return true;

  printInfoLog("");

  // 获取[生成目录]
  let generateDirs = new Array<string>();
  if (!wpfClientItem.generateDirJson) {
    printInfoLog(`服务[${wpfClientName.value}]未配置[生成目录]，请检查.`, "log-error");
    return false;
  }
  generateDirs = JSON.parse(wpfClientItem.generateDirJson);

  // 待发布条目：服务器 × 发布路径（含旧单服务器配置的归一化）
  const wpfEntries = getWpfPublishEntries(wpfClientItem);
  if (wpfEntries.length < 1) {
    printInfoLog(
      ` ${wpfClientName.value} 未选择服务或该服务器不存在，请检查.`,
      "log-error"
    );
    return false;
  }
  if (wpfEntries.some((item) => !item.path)) {
    printInfoLog(`服务[${wpfClientName.value}]未填写服务发布路径，请检查.`, "log-error");
    return false;
  }
  // 同一服务器下多条路径不能写同一远端目录（zip 名固定，会互相覆盖）
  const duplicatePathTip = findDuplicateWpfPublishPath(wpfEntries);
  if (duplicatePathTip) {
    printInfoLog(duplicatePathTip, "log-error");
    return false;
  }
  // 旧版框架不支持 arm64（RuntimeIdentifier 对 .NET Framework 无效）
  const unsupportedArchTip = findUnsupportedWpfArchTip(
    wpfEntries,
    state.publishData.appconfigData.configItems.isNewVersion
  );
  if (unsupportedArchTip) {
    printInfoLog(unsupportedArchTip, "log-error");
    return false;
  }

  // 遍历服务器 × 发布路径逐个发布
  for (let entryIdx = 0; entryIdx < wpfEntries.length; entryIdx++) {
    const wpfEntry = wpfEntries[entryIdx];
    const serverInfo = await getServerDetail(wpfEntry.serverId);
    if (!serverInfo) {
      printInfoLog(`服务[${wpfClientName.value}]不存在，请检查.`, "log-error");
      return false;
    }
    const serverPath = wpfEntry.path;
    const serverName = wpfEntry.serverName || "";
    const arch = wpfEntry.arch;
    const clientPath = wpfEntry.clientPath;
    const serviceLabel = `${wpfClientName.value}[${arch}]`;
    const uName = serverInfo.account;
    const uPwd = serverInfo.pwd;
    const serverAddress = `${serverInfo.ip}:${serverInfo.port}`;
    const logPrefix = formatServiceLog(serverInfo.name, serverInfo.ip, serviceLabel, serverName || "");

    // 产物目录必须存在（典型场景：配了 arm64 路径但没编译）
    const clientPathExistsResult = await cmdInvoke("exists", { path: clientPath });
    if (clientPathExistsResult.code !== 0) {
      printInfoLog(`客户端产物目录不存在：${clientPath}，请先编译。`, "log-error");
      return false;
    }

    printInfoLog(`发布 ${serviceLabel} 服务[${serverName}]中，请稍等！`);

    // 创建一个临时发布目录（按服务器 + 架构隔离，同架构多条路径再追加序号）
    const sameGroupCount = wpfEntries
      .slice(0, entryIdx)
      .filter((item) => item.serverId === wpfEntry.serverId && item.arch === arch).length;
    const tempPublishDir = `${projectAssemblyOutPath.value}/${wpfClientName.value}/tempPublish_${wpfEntry.serverId}_${arch}${sameGroupCount > 0 ? `_${sameGroupCount}` : ""
      }`;
    const tempPublishDirExists = await cmdInvoke("exists", {
      path: tempPublishDir,
    });
    if (tempPublishDirExists.code === 0) {
      await cmdInvoke("delete_paths", {
        paths: [tempPublishDir],
      });
    }
    let createTempPathResult = await createDir(tempPublishDir);
    if (!createTempPathResult) {
      printInfoLog(`创建临时发布目录失败：${tempPublishDir}`, "log-error");
      return false;
    }

    // 从远程服务器下载文件到[临时缓存目录]
    let remoteFiles = [`${removeSlash(serverPath)}/Manifest.xml`];
    for (let i = 0; i < generateDirs.length; i++) {
      const generateDir = generateDirs[i];
      remoteFiles.push(`${removeSlash(serverPath)}/${generateDir}.zip`);
    }
    let localFiles = new Array<string>();
    let remoteFileNames = new Array<string>();
    for (let i = 0; i < remoteFiles.length; i++) {
      const remoteFile = remoteFiles[i];
      const subStartIndex = remoteFile.lastIndexOf("/");
      const remoteFileName = remoteFile.substring(subStartIndex + 1);
      remoteFileNames.push(remoteFileName);
      const localFile = `${tempPublishDir}/${remoteFileName}`;
      localFiles.push(localFile);
    }
    printInfoLog(`正在获取远程服务文件：${remoteFileNames.join("、")}`);
    const downloadServerFileResult = await cmdInvoke("download_server_files", {
      username: uName,
      password: uPwd,
      server: serverAddress,
      remotePaths: remoteFiles,
      localPaths: localFiles,
    });

    if (downloadServerFileResult.code !== 0) {
      printInfoLog(
        `获取远程服务文件失败：[${downloadServerFileResult.data}].`,
        "log-error"
      );
      return false;
    }
    printInfoLog(`获取远程服务文件成功.`, "log-success");

    // 处理下载文件
    for (let i = 0; i < localFiles.length; i++) {
      const localFile = localFiles[i];
      const lastIndex = localFile.lastIndexOf("/");
      // 判断是否为zip文件
      const fileName = `${localFile.substring(lastIndex + 1)}`;
      if (!fileName.endsWith(".zip")) continue;

      // 进行解压
      let unzipPath = removeSlash(`${localFile.substring(0, lastIndex + 1)}`);
      printInfoLog(`正在解压 ${fileName}.`);
      const dirName = fileName.replace(".zip", "");
      if (fileName == "Plugins.zip" || fileName == "Lib.zip") {
        unzipPath = `${unzipPath}/${dirName}`;
      }

      const unzipResult = await cmdInvoke("un_zip", {
        filePaths: [localFile],
        destination: unzipPath,
      });
      if (unzipResult.code !== 0) {
        printInfoLog(`解压 ${fileName} 失败：${unzipResult.data}.`, "log-error");
        return false;
      }
      printInfoLog(`解压 ${fileName} 成功.`, "log-success");

      // 将压缩文件删除
      await cmdInvoke("delete_paths", {
        paths: [localFile],
      });

      // 将生成的文件复制到[临时发布目录]
      let sourcePath = `${removeSlash(clientPath)}/${dirName}`;
      let destinationPath = `${removeSlash(tempPublishDir)}/${dirName}`;
      const copyResult = await cmdInvoke("copy_path", {
        source: sourcePath,
        destination: destinationPath,
        ...getRetryArgs("copy"),
      });
      if (copyResult.code !== 0) {
        printInfoLog(`复制文件目录 ${sourcePath} 失败.`, "log-error");
        return false;
      }

      // 重新打包压缩
      printInfoLog(
        `${logPrefix} 正在上传 ${dirName}.zip ...`
      );

      let compresseResult;
      if (dirName == "Plugins" || dirName == "Lib") {
        compresseResult = await cmdInvoke("zip_dir", {
          srcDir: destinationPath,
          dstFile: `${removeSlash(tempPublishDir)}/${dirName}.zip`,
        });
      } else {
        compresseResult = await cmdInvoke("compress_zip", {
          filePaths: [destinationPath],
          dstFile: `${removeSlash(tempPublishDir)}/${dirName}.zip`,
        });
      }

      if (compresseResult.code !== 0) {
        printInfoLog(`压缩[${dirName}.zip]失败：${compresseResult.data}.`, "log-error");
        return false;
      }

      // 压缩成功后重新上传到服务器
      const uploadFileResult = await cmdInvoke("upload_server_files", {
        localPaths: [`${removeSlash(tempPublishDir)}/${dirName}.zip`],
        remotePaths: [`${removeSlash(serverPath)}/${dirName}.zip`],
        username: uName,
        password: uPwd,
        server: serverAddress,
      });
      if (uploadFileResult.code !== 0) {
        printInfoLog(`文件 ${dirName}.zip 上传失败.`, "log-error");
        return false;
      }
      printInfoLog(
        `${logPrefix} ${dirName}.zip 上传完成.`,
        "log-success"
      );

      // 升级版本号
      printInfoLog(`正在更新 ${dirName}.zip 版本号.`);
      const localManifestFile =
        removeSlash(localFile.substring(0, lastIndex + 1)) + "/Manifest.xml";
      const upgradePluginsVersionResult = await cmdInvoke("upgrade_module_version", {
        filePath: localManifestFile,
        moduleName: dirName,
      });
      if (upgradePluginsVersionResult.code !== 0) {
        printInfoLog(
          `更新 ${dirName}.zip 版本号失败：${upgradePluginsVersionResult.data}.`,
          "log-error"
        );
        return false;
      }
      printInfoLog(
        `已将 ${dirName}.zip 版本号更新为 ${upgradePluginsVersionResult.data}.`,
        "log-success"
      );

      // 将本地 Manifest.xml 上传到服务器
      const remoteManifestPath = `${removeSlash(serverPath)}/Manifest.xml`;
      const uploadManifestFileResult = await cmdInvoke("upload_server_files", {
        localPaths: [localManifestFile],
        remotePaths: [remoteManifestPath],
        username: uName,
        password: uPwd,
        server: serverAddress,
      });
      if (uploadManifestFileResult.code !== 0) {
        printInfoLog(
          `文件 ${dirName}.zip 上传失败：${uploadManifestFileResult.data}.`,
          "log-error"
        );
        return false;
      }
      printInfoLog(`已成功更新 ${dirName}.zip 版本号.`, "log-success");
    }

    // 发布成功，删除临时文件
    await cmdInvoke("delete_paths", {
      paths: [tempPublishDir],
    });
  }
  return true;
};

// 发布[WpfClient]服务
const publishWpfClient = async () => {
  const wpfClientItem = state.publishData.appconfigData.configItems.wpfClient;
  if (!wpfClientItem.clientPath) return true;

  printInfoLog("");

  // 获取[生成目录]
  let generateDirs = new Array<string>();
  if (!wpfClientItem.generateDirJson) {
    printInfoLog(`服务[${wpfClientName.value}]未配置[生成目录]，请检查.`, "log-error");
    return false;
  }
  generateDirs = JSON.parse(wpfClientItem.generateDirJson);

  // 待发布条目：服务器 × 发布路径（含旧单服务器配置的归一化）
  const wpfEntries = getWpfPublishEntries(wpfClientItem);
  if (wpfEntries.length < 1) {
    printInfoLog(
      ` ${wpfClientName.value} 未选择服务或该服务器不存在，请检查.`,
      "log-error"
    );
    return false;
  }
  if (wpfEntries.some((item) => !item.path)) {
    printInfoLog(`服务[${wpfClientName.value}]未填写服务发布路径，请检查.`, "log-error");
    return false;
  }
  // 同一服务器下多条路径不能写同一远端目录（zip 名固定，会互相覆盖）
  const duplicatePathTip = findDuplicateWpfPublishPath(wpfEntries);
  if (duplicatePathTip) {
    printInfoLog(duplicatePathTip, "log-error");
    return false;
  }
  // 旧版框架不支持 arm64（RuntimeIdentifier 对 .NET Framework 无效）
  const unsupportedArchTip = findUnsupportedWpfArchTip(
    wpfEntries,
    state.publishData.appconfigData.configItems.isNewVersion
  );
  if (unsupportedArchTip) {
    printInfoLog(unsupportedArchTip, "log-error");
    return false;
  }

  // 遍历服务器 × 发布路径逐个发布
  for (let entryIdx = 0; entryIdx < wpfEntries.length; entryIdx++) {
    const wpfEntry = wpfEntries[entryIdx];
    const serverInfo = await getServerDetail(wpfEntry.serverId);
    if (!serverInfo) {
      printInfoLog(`服务[${wpfClientName.value}]不存在，请检查.`, "log-error");
      return false;
    }
    const serverPath = wpfEntry.path;
    const serverName = wpfEntry.serverName || "";
    const arch = wpfEntry.arch;
    const clientPath = wpfEntry.clientPath;
    const serviceLabel = `${wpfClientName.value}[${arch}]`;
    const uName = serverInfo.account;
    const uPwd = serverInfo.pwd;
    const serverAddress = `${serverInfo.ip}:${serverInfo.port}`;
    const logPrefix = formatServiceLog(serverInfo.name, serverInfo.ip, serviceLabel, serverName || "");

    // 产物目录必须存在（典型场景：配了 arm64 路径但没编译）
    const clientPathExistsResult = await cmdInvoke("exists", { path: clientPath });
    if (clientPathExistsResult.code !== 0) {
      printInfoLog(`客户端产物目录不存在：${clientPath}，请先编译。`, "log-error");
      return false;
    }

    printInfoLog(`发布 ${serviceLabel} 服务[${serverName}]中，请稍等！`);

    // 创建一个临时发布目录（按服务器 + 架构隔离，同架构多条路径再追加序号）
    const sameGroupCount = wpfEntries
      .slice(0, entryIdx)
      .filter((item) => item.serverId === wpfEntry.serverId && item.arch === arch).length;
    const tempPublishDir = `${projectAssemblyOutPath.value}/${wpfClientName.value}/tempPublish_${wpfEntry.serverId}_${arch}${sameGroupCount > 0 ? `_${sameGroupCount}` : ""
      }`;
    const tempPublishDirExists = await cmdInvoke("exists", {
      path: tempPublishDir,
    });
    if (tempPublishDirExists.code === 0) {
      await cmdInvoke("delete_paths", {
        paths: [tempPublishDir],
      });
    }
    let createTempPathResult = await createDir(tempPublishDir);
    if (!createTempPathResult) {
      printInfoLog(`创建临时发布目录失败：${tempPublishDir}`, "log-error");
      return false;
    }

    // 从远程服务器下载文件到[临时缓存目录]
    let remoteFiles = [`${removeSlash(serverPath)}/Manifest.xml`];
    if (generateDirs.includes("Domain") || generateDirs.includes("UI")) {
      remoteFiles.push(`${removeSlash(serverPath)}/Plugins.zip`);
    }
    for (let i = 0; i < generateDirs.length; i++) {
      const generateDir = generateDirs[i];
      if (generateDir == "Domain" || generateDir == "UI") continue;
      remoteFiles.push(`${removeSlash(serverPath)}/${generateDir}.zip`);
    }
    let localFiles = new Array<string>();
    let remoteFileNames = new Array<string>();
    for (let i = 0; i < remoteFiles.length; i++) {
      const remoteFile = remoteFiles[i];
      const subStartIndex = remoteFile.lastIndexOf("/");
      const remoteFileName = remoteFile.substring(subStartIndex + 1);
      remoteFileNames.push(remoteFileName);
      const localFile = `${tempPublishDir}/${remoteFileName}`;
      localFiles.push(localFile);
    }
    printInfoLog(`正在获取远程服务文件：${remoteFileNames.join("、")}`);
    const downloadServerFileResult = await cmdInvoke("download_server_files", {
      username: uName,
      password: uPwd,
      server: serverAddress,
      remotePaths: remoteFiles,
      localPaths: localFiles,
    });

    if (downloadServerFileResult.code !== 0) {
      printInfoLog(
        `获取远程服务文件失败：[${downloadServerFileResult.data}].`,
        "log-error"
      );
      return false;
    }
    printInfoLog(`获取远程服务文件成功.`, "log-success");

    // 处理下载文件
    for (let i = 0; i < localFiles.length; i++) {
      const localFile = localFiles[i];
      const lastIndex = localFile.lastIndexOf("/");
      // 判断是否为zip文件
      const fileName = `${localFile.substring(lastIndex + 1)}`;
      if (!fileName.endsWith(".zip")) continue;

      // 进行解压
      const unzipPath = removeSlash(`${localFile.substring(0, lastIndex + 1)}`);
      printInfoLog(`正在解压 ${fileName}.`);
      const unzipResult = await cmdInvoke("un_zip", {
        filePaths: [localFile],
        destination: unzipPath,
      });
      if (unzipResult.code !== 0) {
        printInfoLog(`解压 ${fileName} 失败：${unzipResult.data}.`, "log-error");
        return false;
      }
      printInfoLog(`解压 ${fileName} 成功.`, "log-success");

      // 将压缩文件删除
      await cmdInvoke("delete_paths", {
        paths: [localFile],
      });

      // 将生成的文件复制到[临时发布目录]
      const dirName = fileName.replace(".zip", "");
      if (dirName == "Plugins") {
        // Domain
        const sourceDomainPath = `${removeSlash(clientPath)}/Domain`;
        const destinationDomainPath = `${removeSlash(tempPublishDir)}/Domain`;
        const copyDomainResult = await cmdInvoke("copy_path", {
          source: sourceDomainPath,
          destination: destinationDomainPath,
          ...getRetryArgs("copy"),
        });
        if (copyDomainResult.code !== 0) {
          printInfoLog(`复制文件目录 ${sourceDomainPath} 失败.`, "log-error");
          return false;
        }

        // UI
        const sourceUiPath = `${removeSlash(clientPath)}/UI`;
        const destinationUiPath = `${removeSlash(tempPublishDir)}/UI`;
        const copyUiResult = await cmdInvoke("copy_path", {
          source: sourceUiPath,
          destination: destinationUiPath,
          ...getRetryArgs("copy"),
        });
        if (copyUiResult.code !== 0) {
          printInfoLog(`复制文件目录 ${sourceUiPath} 失败.`, "log-error");
          return false;
        }

        // 重新打包压缩
        const compressePluginsResult = await cmdInvoke("compress_zip", {
          filePaths: [destinationDomainPath, destinationUiPath],
          dstFile: `${removeSlash(tempPublishDir)}/Plugins.zip`,
        });
        if (compressePluginsResult.code !== 0) {
          printInfoLog(
            `压缩[Plugins.zip]失败：${compressePluginsResult.data}.`,
            "log-error"
          );
          return false;
        }

        // 压缩成功后重新上传到服务器
        printInfoLog(
          `${logPrefix} 正在上传 Plugins.zip ...`
        );
        const uploadPluginsFileResult = await cmdInvoke("upload_server_files", {
          localPaths: [`${removeSlash(tempPublishDir)}/Plugins.zip`],
          remotePaths: [`${removeSlash(serverPath)}/Plugins.zip`],
          username: uName,
          password: uPwd,
          server: serverAddress,
        });
        if (uploadPluginsFileResult.code !== 0) {
          printInfoLog(`文件 Plugins.zip 上传失败.`, "log-error");
          return false;
        }
        printInfoLog(
          `${logPrefix} Plugins.zip 上传完成.`,
          "log-success"
        );
      } else {
        let sourcePath = `${removeSlash(clientPath)}/${dirName}`;
        let destinationPath = `${removeSlash(tempPublishDir)}/${dirName}`;
        const copyResult = await cmdInvoke("copy_path", {
          source: sourcePath,
          destination: destinationPath,
          ...getRetryArgs("copy"),
        });
        if (copyResult.code !== 0) {
          printInfoLog(`复制文件目录 ${sourcePath} 失败.`, "log-error");
          return false;
        }

        // 重新打包压缩
        printInfoLog(
          `${logPrefix} 正在上传 ${dirName}.zip ...`
        );
        const compresseResult = await cmdInvoke("compress_zip", {
          filePaths: [destinationPath],
          dstFile: `${removeSlash(tempPublishDir)}/${dirName}.zip`,
        });
        if (compresseResult.code !== 0) {
          printInfoLog(`压缩[${dirName}.zip]失败：${compresseResult.data}.`, "log-error");
          return false;
        }

        // 压缩成功后重新上传到服务器
        const uploadFileResult = await cmdInvoke("upload_server_files", {
          localPaths: [`${removeSlash(tempPublishDir)}/${dirName}.zip`],
          remotePaths: [`${removeSlash(serverPath)}/${dirName}.zip`],
          username: uName,
          password: uPwd,
          server: serverAddress,
        });
        if (uploadFileResult.code !== 0) {
          printInfoLog(`文件 ${dirName}.zip 上传失败.`, "log-error");
          return false;
        }
        printInfoLog(
          `${logPrefix} ${dirName}.zip 上传完成.`,
          "log-success"
        );
      }

      // 升级版本号
      printInfoLog(`正在更新 ${dirName}.zip 版本号.`);
      const localManifestFile =
        removeSlash(localFile.substring(0, lastIndex + 1)) + "/Manifest.xml";
      const upgradePluginsVersionResult = await cmdInvoke("upgrade_module_version", {
        filePath: localManifestFile,
        moduleName: dirName,
      });
      if (upgradePluginsVersionResult.code !== 0) {
        printInfoLog(
          `更新 ${dirName}.zip 版本号失败：${upgradePluginsVersionResult.data}.`,
          "log-error"
        );
        return false;
      }
      printInfoLog(
        `已将 ${dirName}.zip 版本号更新为 ${upgradePluginsVersionResult.data}.`,
        "log-success"
      );

      // 将本地 Manifest.xml 上传到服务器
      const remoteManifestPath = `${removeSlash(serverPath)}/Manifest.xml`;
      const uploadManifestFileResult = await cmdInvoke("upload_server_files", {
        localPaths: [localManifestFile],
        remotePaths: [remoteManifestPath],
        username: uName,
        password: uPwd,
        server: serverAddress,
      });
      if (uploadManifestFileResult.code !== 0) {
        printInfoLog(
          `文件 ${dirName}.zip 上传失败：${uploadManifestFileResult.data}.`,
          "log-error"
        );
        return false;
      }
      printInfoLog(`已成功更新 ${dirName}.zip 版本号.`, "log-success");
    }

    // 发布成功，删除临时文件
    await cmdInvoke("delete_paths", {
      paths: [tempPublishDir],
    });
  }
  return true;
};

// 发布服务（逐实例串行，任一实例失败即中止）
const serverPublish = async (
  server: RowServerType,
  serverPathArr: ServerOptionType[],
  serverName: string
) => {
  for (let j = 0; j < serverPathArr.length; j++) {
    const serverPath = serverPathArr[j];
    if (!serverPath.value) {
      printInfoLog(`服务[${server.name}]未配置，请检查.`, "log-error");
      return false;
    }
    for (let k = 0; k < serverPath.value.length; k++) {
      const result = await serverPublishInstance(
        server,
        serverPath.value[k],
        serverName
      );
      if (!result.success) return false;
    }
  }
  return true;
};

/**
 * 单实例发布（带断点续跑判定与结果记录）
 * @param server 服务器
 * @param serverPathVal 单实例配置（服务标识 + 发布路径）
 * @param serverName 服务类型名称
 */
const serverPublishInstance = async (
  server: RowServerType,
  serverPathVal: ServerPublishType,
  serverName: string
): Promise<PublishTaskResult> => {
  // 服务实例键：服务类型 + 服务器 + 服务标识 + 端口
  const serviceKey = buildServiceKey(
    serverName,
    server.id,
    serverPathVal.identity ?? "",
    server.port
  );
  // 断点续跑：该实例在本次发布中已成功，直接跳过
  if (isServiceDone(serviceKey)) {
    printInfoLog(
      `服务 ${serverName}[${serverPathVal.identity}] 本次已发布成功，跳过.`,
      "log-warning"
    );
    return { success: true, serviceType: serverName, errors: [] };
  }
  const result = await doServerPublishInstance(server, serverPathVal, serverName);
  // 记录检查点：成功则下次续跑跳过，失败则留待续跑重试
  await recordServiceResult(serviceKey, serverName, result.success, result.errors);
  return result;
};

/**
 * 单实例发布（停止服务 → 增量上传 → 启动服务）
 * @param server 服务器
 * @param serverPathVal 单实例配置（服务标识 + 发布路径）
 * @param serverName 服务类型名称
 */
const doServerPublishInstance = async (
  server: RowServerType,
  serverPathVal: ServerPublishType,
  serverName: string
): Promise<PublishTaskResult> => {
  const fail = (message: string): PublishTaskResult => {
    printInfoLog(message, "log-error");
    return { success: false, serviceType: serverName, errors: [message] };
  };

  if (!serverPathVal.identity) {
    return fail(`服务[${server.name}]未填写服务标识，请检查.`);
  }
  if (!serverPathVal.path) {
    return fail(`服务[${server.name}]未填写服务发布路径，请检查.`);
  }

  const instanceIdentity = serverPathVal.identity as string;
  const uName = server.account;
  const uPwd = server.pwd;
  const serverAddress = `${server.ip}:${server.port}`;
  const logPrefix = formatServiceLog(server.name, server.ip, serverName, instanceIdentity);

  /* 1.关闭服务 */
  printInfoLog(`${logPrefix} 正在关闭...`);
  let closeServiceResult;
  if (server.os === 1) {
    closeServiceResult = await switchWinService(
      uName,
      uPwd,
      serverAddress,
      instanceIdentity,
      "stop"
    );
  } else if (server.os === 2) {
    closeServiceResult = await switchDockerService(
      uName,
      uPwd,
      serverAddress,
      instanceIdentity,
      "stop"
    );
  } else {
    return fail(`未找到 ${displayOs(Number(server.os))} 部署环境，请检查.`);
  }
  if (!closeServiceResult) {
    return fail(`${logPrefix} 关闭失败.`);
  }
  printInfoLog(`${logPrefix} 已关闭.`, "log-success");

  /* 2.上传到服务器（差异上传/全量覆盖由设置页决定） */
  const currLogIndex = printInfoLog(`${logPrefix} 正在上传文件...`);
  const localPath = projectAssemblyOutPath.value + "/" + serverName;
  const remotePath = removeSlash(serverPathVal.path as string);
  const projectFiles = await readDirFiles(localPath);
  if (projectFiles.length < 1) {
    printInfoLog(
      `未获取到 ${serverName} 项目的程序集文件，可点击【获取程序集】排查.`,
      "log-warning"
    );
  }
  // 整目录上传期间无法响应暂停/停止，这里在开始与结束各检查一次信号
  await checkCanContinueHome();
  const uploadResult = await syncDirToServer({
    localDir: localPath,
    remoteDir: remotePath,
    username: uName,
    password: uPwd,
    server: serverAddress,
    logIndex: currLogIndex,
  });
  if (uploadResult.code !== 0) {
    return fail(`${logPrefix} 发布失败：${uploadResult.data}.`);
  }
  await checkCanContinueHome();
  const uploadStats = uploadResult.data;
  // 全量模式没有比对环节，日志不再输出「跳过未变更 / 比对耗时」，避免误导
  if (isIncrementalUploadEnabled()) {
    printInfoLog(
      `${logPrefix} 已上传 ${uploadStats.uploaded} 个文件（共 ${uploadStats.total} 个，跳过未变更 ${uploadStats.skipped} 个，传输 ${formatFileSize(uploadStats.bytes)}，比对耗时 ${formatElapsed(uploadStats.scanMs)}，传输耗时 ${formatElapsed(uploadStats.transferMs)}）.`,
      "log-success"
    );
  } else {
    printInfoLog(
      `${logPrefix} 已全量上传 ${uploadStats.uploaded} 个文件（共 ${uploadStats.total} 个，传输 ${formatFileSize(uploadStats.bytes)}，传输耗时 ${formatElapsed(uploadStats.transferMs)}）.`,
      "log-success"
    );
  }

  /* 3.启动服务 */
  printInfoLog(`${logPrefix} 正在启动.`);
  let startServiceResult;
  if (server.os === 1) {
    startServiceResult = await switchWinService(
      uName,
      uPwd,
      serverAddress,
      instanceIdentity,
      "start"
    );
  } else if (server.os === 2) {
    startServiceResult = await switchDockerService(
      uName,
      uPwd,
      serverAddress,
      instanceIdentity,
      "start"
    );
  }
  if (!startServiceResult) {
    return fail(`${logPrefix} 启动失败.`);
  }
  printInfoLog(`${logPrefix} 发布成功.`, "log-success");
  return { success: true, serviceType: serverName, errors: [] };
};

/**
 * 上传本地目录到服务器（一次调用传输整个目录）
 * 差异上传开启时，未变更文件（大小一致且远端修改时间不早于本地）自动跳过；
 * 关闭时全量覆盖上传，不做比对
 * @param args 上传参数（logIndex 用于在日志区实时回报进度）
 */
const syncDirToServer = async (args: {
  localDir: string;
  remoteDir: string;
  username: string;
  password: string;
  server: string;
  logIndex: number;
}): Promise<DataResultType<UploadSyncResultType>> => {
  const { retryCount, retryIntervalSecs } = getRetryArgs("upload");
  const totalAttempts = Math.max(1, retryCount);
  const invokeArgs = {
    localDir: args.localDir,
    remoteDir: args.remoteDir,
    username: args.username,
    password: args.password,
    server: args.server,
    // 差异上传关闭时走全量覆盖：Rust 端跳过远端比对与扫描
    force: !isIncrementalUploadEnabled(),
  };
  let unlisten: UnlistenFn | null = null;
  try {
    unlisten = await listen<UploadProgressPayloadType>(
      "publish://upload-progress",
      (event) => {
        const skippedText =
          event.payload.skipped > 0 ? `（已跳过 ${event.payload.skipped} 个）` : "";
        updateLogProgress(
          args.logIndex,
          `已处理${skippedText}：`,
          event.payload.current,
          event.payload.total
        );
      }
    );
    // 上传前先响应暂停/停止，避免刚点停止又发起一轮整目录传输
    await checkCanContinueHome();
    let failedAttempts = 0;
    let cancelledTimes = 0;
    while (true) {
      const result = await cmdInvoke<UploadSyncResultType>(
        "sync_dir_to_server",
        invokeArgs
      );
      if (result.code === 0) return result;

      // 用户点「停止」/「暂停」触发的中断（Rust 端逐文件检查取消标志）：
      // - 停止：checkCanContinueHome 抛 PUBLISH_STOPPED，向上中止本次发布；
      // - 暂停：在此等待恢复，恢复后重新上传，差量比对会跳过已传完的文件。
      // 这类中断不计入重试次数。
      if (String(result.data ?? "").includes(UPLOAD_CANCELLED_HINT)) {
        cancelledTimes++;
        // 状态已复位却仍被判为取消（标志残留等），按普通失败处理，避免无限重传
        if (!state.publishData.publishPaused && !state.publishData.publishStopped) {
          return result;
        }
        if (cancelledTimes === 1) {
          printInfoLog("上传已中断，恢复后将继续上传剩余文件.", "log-warning");
        }
        await checkCanContinueHome();
        continue;
      }

      // 服务刚停止时进程可能仍持有文件句柄，导致写入失败；
      // 失败后等待重试（次数/间隔读设置页「上传重试」），重试会按差量跳过已上传文件
      failedAttempts++;
      if (failedAttempts >= totalAttempts) {
        printInfoLog(
          `目录上传失败，重试已用尽（尝试 ${failedAttempts}/${totalAttempts}）：${result.data}`,
          "log-warning"
        );
        return result;
      }
      printInfoLog(
        `目录上传失败，${retryIntervalSecs}s 后重试（尝试 ${failedAttempts}/${totalAttempts}）：${result.data}`,
        "log-warning"
      );
      await new Promise((resolve) => setTimeout(resolve, retryIntervalSecs * 1000));
    }
  } finally {
    if (unlisten) unlisten();
  }
};

// 切换Windows服务
const switchWinService = async (
  username: string,
  password: string,
  server: string,
  serviceName: string,
  action: "stop" | "start"
) => {
  const isStop = await isWinServiceStop(username, password, server, serviceName);
  if (action == "stop" && isStop) return true;
  if (action == "start" && !isStop) return true;

  // 使用 sc stop/start 代替 net stop/start，避免 SSH 会话中执行不彻底的问题
  const switchServerResult = await cmdInvoke("execute_remote_command", {
    username,
    password,
    server,
    command: `sc ${action} "${serviceName}"`,
    ...getRetryArgs("service"),
  });
  if (switchServerResult.code !== 0) {
    printInfoLog(switchServerResult.data, "log-error");
    return false;
  }

  // 轮询等待服务达到目标状态（sc 命令为非阻塞，需轮询确认），
  // 避免服务句柄未释放就复制文件导致文件锁定失败
  // 最多等待 5 分钟：150 次 × 2s = 300s
  const maxRetries = 150;
  const retryInterval = 2000;
  for (let i = 0; i < maxRetries; i++) {
    await new Promise((resolve) => setTimeout(resolve, retryInterval));
    const stopped = await isWinServiceStop(username, password, server, serviceName);
    if (action === "stop" && stopped) return true;
    if (action === "start" && !stopped) return true;
  }

  printInfoLog(
    `服务 ${serviceName} ${action === "stop" ? "关闭" : "启动"}超时，请手动检查.`,
    "log-warning"
  );
  return false;
};

// 切换Docker服务
const switchDockerService = async (
  username: string,
  password: string,
  server: string,
  serviceName: string,
  action: "stop" | "start"
) => {
  const switchServerResult = await cmdInvoke("execute_remote_command", {
    username,
    password,
    server,
    command: `docker ${action} ${serviceName}`,
  });
  if (switchServerResult.code !== 0) printInfoLog(switchServerResult.data, "log-error");
  return switchServerResult.code === 0;
};

// 验证[Windows]服务是否已关闭
const isWinServiceStop = async (
  username: string,
  password: string,
  server: string,
  serviceName: string
) => {
  const invokeResult = await cmdInvoke<string>("execute_remote_command", {
    username,
    password,
    server,
    command: `sc query "${serviceName}"`,
  });
  if (invokeResult.data.includes("STOPPED")) {
    return true;
  }
  return false;
};

// 读取目录中的文件
const readDirFiles = async (dirPath: string) => {
  const readFilesResult = await cmdInvoke("read_files", { path: dirPath });
  if (readFilesResult.code !== 0) {
    printInfoLog(readFilesResult.data, "log-error");
    return [];
  }
  return readFilesResult.data as string[];
};

// 打开程序集输出路径
const onOpenAssemblyOutPath = async (path: string) => {
  if (!path) return;
  await cmdInvoke("open_dir", { path });
};

// 打开客户端生成路径
const onOpenClientPath = async (path: string) => {
  if (!path) return;
  await cmdInvoke("open_dir", { path });
};

// 编译项目
const buildProjects = async () => {
  // 断点续跑：本次发布已编译完成时跳过，避免重复删除输出目录
  if (isBuildDone()) {
    printInfoLog("上次发布中编译已完成，跳过编译步骤。", "log-warning");
    return true;
  }
  // MSBuild编译
  let msBuildPath = removeSlash(String(state.publishData.appconfigData.msBuildPath));
  let isRebuild = state.publishData.appconfigData.configItems.isRebuild == 1;
  if (!msBuildPath) {
    printInfoLog("[MsBuild路径]不能为空，请检查.", "log-error");
    return false;
  }
  const msBuildPathExists = await cmdInvoke("exists", {
    path: msBuildPath,
  });
  if (msBuildPathExists.code !== 0) {
    printInfoLog(`"MsBuild路径[${msBuildPath}]不存在，请检查.`, "log-error");
    return false;
  }

  // 项目配置信息
  let projectHosts = getConfigItemHosts();
  let isSuccess = true;
  for (let i = 0; i < projectHosts.length; i++) {
    const projectHost = projectHosts[i];
    if (!projectHost.hostItem.clientPath) continue;

    // 产物目录：x64 就是配置里的生成路径，arm64 为 win-arm64 子目录
    const arch = projectHost.arch;
    const productPath = arch
      ? getWpfArchClientPath(projectHost.hostItem.clientPath, arch)
      : projectHost.hostItem.clientPath;
    // 删除生成目录（只删本架构的目录，arm64 不能删父目录否则会连 x64 产物一起删掉）
    const clientPathExists = await cmdInvoke("exists", {
      path: productPath,
    });
    if (clientPathExists.code === 0) {
      await cmdInvoke("delete_paths", {
        paths: [productPath],
      });
    }

    // 编译中
    const archLabel = arch && arch !== "x64" ? `（${arch}）` : "";
    printInfoLog(`正在编译 ${projectHost.csprojFile} 项目${archLabel}.`);
    let clientPath = projectHost.hostItem.clientPath.split("bin")[0];
    let webApiHostPath = `${removeSlash(clientPath)}/${projectHost.csprojFile}`;
    const buildResult = await cmdInvoke("build_project_release", {
      projectFilePath: webApiHostPath,
      msbuildPath: msBuildPath,
      isRebuild,
      buildMode: state.publishData.appconfigData.buildMode || "Release",
      runtimeIdentifier: arch ? getWpfArchRuntimeIdentifier(arch) : null,
    });

    // 编译结果
    if (buildResult.code === 0) {
      printInfoLog(`编译 ${projectHost.csprojFile} 项目${archLabel} 成功.`, "log-success");
    } else {
      printInfoLog(
        `编译 ${projectHost.csprojFile} 项目${archLabel} 失败：${buildResult.data}`,
        "log-error"
      );
      isSuccess = false;
    }
  }

  printInfoLog("编译项目结束。");
  // 编译成功后写入断点续跑检查点，失败重跑时可直接复用编译产物
  if (isSuccess) await markBuildDone();

  return isSuccess;
};

// 获取项目输出路径
const getProjectOutPath = async () => {
  let projectOutPath = "";
  let assemblyOutPath = projectList.value?.find(
    (item) => item.id === state.publishData.projectId
  )?.assemblyOutPath;
  if (assemblyOutPath) {
    projectOutPath = assemblyOutPath;
  } else {
    projectOutPath = `${await path.appLocalDataDir()}`;
    printInfoLog(
      `未配置程序集输出路径，将采用默认路径：${projectOutPath}`,
      "log-warning"
    );
  }
  return `${removeSlash(projectOutPath)}/${state.publishData.projectName
    }/${displayEnvironment(state.publishData.environment)}`;
};

// 获取应用程序集
const getApplicationAssemblys = async (isOpenDir: boolean = false) => {
  // 获取项目输出路径
  let projectOutPath = projectAssemblyOutPath.value;
  let isSuccess = true;
  printInfoLog("");
  // 获取[WebApiHost]应用程序集
  if (state.publishData.appconfigData.configItems.webApiHost.clientPath) {
    const copyWebApiResult = await copyAssemblyFile(
      "WebApiHost",
      projectOutPath,
      state.publishData.appconfigData.configItems.webApiHost
    );
    isSuccess = copyWebApiResult;
  }

  // 获取[ScheduleServer]应用程序集
  if (state.publishData.appconfigData.configItems.scheduleServer.clientPath) {
    const copyScheduleServerResult = await copyAssemblyFile(
      "ScheduleServer",
      projectOutPath,
      state.publishData.appconfigData.configItems.scheduleServer
    );
    if (!copyScheduleServerResult) isSuccess = false;
  }

  // 获取[WebClient]应用程序集
  if (state.publishData.appconfigData.configItems.webClient.clientPath) {
    const copyWebClientResult = await copyAssemblyFile(
      "WebClient",
      projectOutPath,
      state.publishData.appconfigData.configItems.webClient
    );
    if (!copyWebClientResult) isSuccess = false;
  }

  // 获取[SpcMonitor]应用程序集
  if (state.publishData.appconfigData.configItems.spcMonitor.clientPath) {
    const copySpcMonitorResult = await copyAssemblyFile(
      "SpcMonitor",
      projectOutPath,
      state.publishData.appconfigData.configItems.spcMonitor
    );
    if (!copySpcMonitorResult) isSuccess = false;
  }

  // 获取[WpfClient]应用程序集（按配置里实际用到的架构逐个获取）
  const wpfClientConfig = state.publishData.appconfigData.configItems.wpfClient;
  if (wpfClientConfig.clientPath) {
    let wpfArchs = getWpfUsedArchs(wpfClientConfig);
    if (wpfArchs.length < 1) wpfArchs = ["x64"];
    for (let i = 0; i < wpfArchs.length; i++) {
      const arch = wpfArchs[i];
      let copyWpfClientResult = false;
      if (state.publishData.appconfigData.configItems.isNewVersion) {
        // 新版
        copyWpfClientResult = await newCopyWpfAssemblyFile(
          projectOutPath,
          wpfClientConfig,
          arch
        );
      } else {
        // 旧版
        copyWpfClientResult = await copyWpfAssemblyFile(
          projectOutPath,
          wpfClientConfig,
          arch
        );
      }

      if (!copyWpfClientResult) isSuccess = false;
    }
  }

  printInfoLog("获取程序集结束。");

  // DLL名称模式下生成发布日志
  if (state.publishData.appconfigData.dllMode == "DLL名称" && generatePublishLog.value.isEnable) {
    const patterns = getDllModePatterns();
    if (patterns) {
      // 删除旧的发布日志（与TFS/Git日志生成一致）
      await cmdInvoke("delete_files_with_prefix", {
        dirPath: projectAssemblyOutPath.value,
        prefix: "SMOM发布日志",
      });
      const content = `DLL名称匹配模式：\n${patterns}`;
      const logFilePath = `${removeSlash(projectAssemblyOutPath.value)}/SMOM发布日志_${formatDate(new Date(), "YYYYmmddHHMMSS")}.log`;
      const saveResult = await cmdInvoke("save_content_to_file", {
        content,
        filePath: logFilePath
      });
      if (saveResult.code === 0) {
        generatePublishLog.value.logs = `日志信息已保存到: ${logFilePath}`;
      }
    }
  }

  // 打开输出目录
  if (isOpenDir) await cmdInvoke("open_dir", { path: projectOutPath });
  return isSuccess;
};

// 获取Dll日期范围
const getDllModeDateRange = () => {
  let startDate = "";
  let endDate = "";
  if (state.publishData.appconfigData.dllMode == "当天") {
    startDate = formatDate(new Date(), "YYYY-mm-dd 00:00:00");
    endDate = formatDate(new Date(), "YYYY-mm-dd 23:59:59");
  }
  if (state.publishData.appconfigData.dllMode == "最近3天") {
    const threeDaysAgo = new Date(new Date().getTime() - 3 * 24 * 60 * 60 * 1000);
    startDate = formatDate(threeDaysAgo, "YYYY-mm-dd 00:00:00");
    endDate = formatDate(new Date(), "YYYY-mm-dd 23:59:59");
  }
  if (state.publishData.appconfigData.dllMode == "日期范围") {
    const modeDates = JSON.parse(String(state.publishData.appconfigData.dllModeValue));
    startDate = modeDates[0];
    endDate = modeDates[1];
  }
  if (!startDate || !endDate) return [];
  return [startDate, endDate];
};

// 获取DLL名称模式
const getDllModePatterns = () => {
  if (state.publishData.appconfigData.dllMode == "DLL名称") {
    return String(state.publishData.appconfigData.dllModeValue || "");
  }
  return "";
};

// [新]复制Wpf应用程序集[文件]
const newCopyWpfAssemblyFile = async (
  projectOutPath: string,
  appConfig: WpfClientConfigType,
  arch: WpfArchType = "x64"
) => {
  const archLabel = arch === "x64" ? "" : `（${arch}）`;
  printInfoLog(`正在获取 ${wpfClientName.value} 程序集${archLabel}.`);
  // 本架构的客户端产物目录（arm64 为 win-arm64 子目录）
  const archClientPath = getWpfArchClientPath(appConfig.clientPath, arch);

  // 删除项目输出目录
  let outPath = `${projectOutPath}/${wpfClientName.value}/${arch}`;
  const projectOutPathExists = await cmdInvoke("exists", {
    path: outPath,
  });
  if (projectOutPathExists.code === 0) {
    const delResult = await cmdInvoke("delete_paths", {
      paths: [outPath],
    });
    if (delResult.code !== 0) {
      printInfoLog(`删除输出目录失败：${outPath}，${delResult.data}`, "log-error");
    }
  }
  let createPathResult = await createDir(outPath);
  if (!createPathResult) {
    printInfoLog(`创建目录失败：${outPath}`, "log-error");
    return false;
  }
  if (!archClientPath) {
    printInfoLog(`${wpfClientName.value} 的[客户端生成路径]未配置，请检查.`, "log-error");
    return false;
  }
  if (!appConfig.generateDirJson) {
    printInfoLog(`${wpfClientName.value} 未选择[生成的目录]，请检查.`, "log-error");
    return false;
  }

  try {
    let dllModeDateRange = getDllModeDateRange();
    // 1.[生成目录]
    let generateDirArr = JSON.parse(appConfig.generateDirJson);
    for (let i = 0; i < generateDirArr.length; i++) {
      const generateDir = generateDirArr[i];
      // 验证目录是否存在
      const dirPath = `${removeSlash(archClientPath)}/${generateDir}`;
      if (generateDir == "Plugins" || generateDir == "Lib") {
        await cmdInvoke("delete_paths", {
          paths: [dirPath],
        });
        await createDir(dirPath);
        let cmdName = generateDir == "Plugins" ? "copy_sie_dlls" : "copy_non_sie_dlls";
        let copyDllFileResult = await cmdInvoke(cmdName, {
          srcDir: removeSlash(archClientPath),
          destDir: dirPath,
        });
        if (copyDllFileResult.code !== 0) {
          printInfoLog(
            `${generateDir}目录不存在，请检查路径或编译项目试试.`,
            "log-error"
          );
          return false;
        }
      }
      const dirPathExists = await cmdInvoke("exists", { path: dirPath });
      if (dirPathExists.code !== 0) {
        printInfoLog(`${generateDir}目录不存在，请检查路径或编译项目试试.`, "log-error");
        return false;
      }

      // 复制目录
      let copyResult = {
        code: 0,
        msg: "success",
        data: null,
      };
      const toGenerateDir = `${removeSlash(outPath)}/${generateDir}`;
      await createDir(toGenerateDir);

      if (state.publishData.appconfigData.dllMode == "TFS") {
        if (!state.publishData.appconfigData.dllModeValue) {
          printInfoLog(`未配置TFS获取程序集的相关信息，请检查.`, "log-error");
          return false;
        }
        const selectTfsItem = JSON.parse(
          state.publishData.appconfigData.dllModeValue
        ) as SelectTfsType;
        const tfsDllFiles = await getTfsDllFiles(selectTfsItem);
        if (!tfsDllFiles || tfsDllFiles.length < 1) return false;

        for (let j = 0; j < tfsDllFiles.length; j++) {
          const tfsDllFile = tfsDllFiles[j];
          const clientPath = removeSlash(dirPath);
          copyResult = await cmdInvoke("copy_path", {
            source: `${clientPath}/${tfsDllFile}`,
            destination: `${toGenerateDir}/${tfsDllFile}`,
            ...getRetryArgs("copy"),
          });
          if (copyResult.code !== 0) break;
        }
      } else if (state.publishData.appconfigData.dllMode == "DLL名称") {
        const patterns = getDllModePatterns();
        if (!patterns) {
          printInfoLog(`未配置DLL名称获取程序集的相关信息，请检查.`, "log-error");
          return false;
        }
        copyResult = await cmdInvoke("copy_dll_files_by_name", {
          source: dirPath,
          destination: `${outPath}/${generateDir}`,
          delDestination: true,
          patterns: patterns,
        });
      } else {
        if (dllModeDateRange.length < 1) {
          copyResult = await cmdInvoke("copy_path", {
            source: dirPath,
            destination: `${outPath}/${generateDir}`,
            ...getRetryArgs("copy"),
          });
        } else {
          copyResult = await cmdInvoke("copy_path_by_time", {
            source: dirPath,
            destination: `${outPath}/${generateDir}`,
            startTime: dllModeDateRange[0],
            endTime: dllModeDateRange[1],
          });
        }
      }

      if (copyResult.code !== 0) {
        printInfoLog(`复制[${generateDir}]失败：${copyResult.data}`, "log-error");
        return false;
      }

      // 验证文件是否存在
      const isDirEmpty = await cmdInvoke("is_dir_empty", {
        path: `${outPath}/${generateDir}`,
      });
      if (isDirEmpty.code !== 0) {
        printInfoLog(`输出路径为空：${`${outPath}/${generateDir}`}.`, "log-warning");
      }
    }

    // 2.[打包(压缩)文件]
    if (appConfig.isCompress == 1) {
      if (!appConfig.compressFileJson) {
        printInfoLog(
          `${wpfClientName.value} 未选择要打包(压缩)文件，请检查.`,
          "log-error"
        );
        return false;
      }

      let compressFileArr = JSON.parse(appConfig.compressFileJson);
      if (compressFileArr.includes("Plugins.zip")) {
        const pluginsPath = `${removeSlash(archClientPath)}/Plugins`;
        const pluginsZipResult = await cmdInvoke("zip_dir", {
          srcDir: pluginsPath,
          dstFile: `${outPath}/Plugins.zip`,
        });
        if (pluginsZipResult.code !== 0) {
          printInfoLog(`压缩[Plugins.zip]失败：${pluginsZipResult.data}.`, "log-error");
          return false;
        }
      }

      if (compressFileArr.includes("Lib.zip")) {
        const libPath = `${removeSlash(archClientPath)}/Lib`;
        const libZipResult = await cmdInvoke("zip_dir", {
          srcDir: libPath,
          dstFile: `${outPath}/Lib.zip`,
        });
        if (libZipResult.code !== 0) {
          printInfoLog(`压缩[Lib.zip]失败：${libZipResult.data}.`, "log-error");
          return false;
        }
      }

      if (compressFileArr.includes("runtimes.zip")) {
        const tempRuntimesPath = `${removeSlash(
          archClientPath
        )}/tmp_runtimes/runtimes`;
        await cmdInvoke("delete_paths", {
          paths: [tempRuntimesPath],
        });
        await createDir(tempRuntimesPath);

        const addRuntimesPath = `${removeSlash(archClientPath)}/runtimes`;
        await cmdInvoke("copy_path", {
          source: addRuntimesPath,
          destination: tempRuntimesPath,
          ...getRetryArgs("copy"),
        });

        const zipRuntimesResult = await cmdInvoke("zip_dir", {
          srcDir: `${removeSlash(archClientPath)}/tmp_runtimes`,
          dstFile: `${outPath}/runtimes.zip`,
        });
        if (zipRuntimesResult.code !== 0) {
          printInfoLog(`压缩[runtimes.zip]失败：${zipRuntimesResult.data}.`, "log-error");
          return false;
        }

        await cmdInvoke("delete_paths", {
          paths: [tempRuntimesPath],
        });
      }

      if (compressFileArr.includes("AddIns.zip")) {
        const addInsPath = `${removeSlash(archClientPath)}/AddIns`;
        const compresseAddInsResult = await cmdInvoke("compress_zip", {
          filePaths: [addInsPath],
          dstFile: `${outPath}/AddIns.zip`,
        });
        if (compresseAddInsResult.code !== 0) {
          printInfoLog(
            `压缩[AddIns.zip]失败：${compresseAddInsResult.data}.`,
            "log-error"
          );
          return false;
        }
      }

      if (compressFileArr.includes("Localization.zip")) {
        const localizationPath = `${removeSlash(archClientPath)}/Localization`;
        const compresseAddInsResult = await cmdInvoke("compress_zip", {
          filePaths: [localizationPath],
          dstFile: `${outPath}/Localization.zip`,
        });
        if (compresseAddInsResult.code !== 0) {
          printInfoLog(
            `压缩[Localization.zip]失败：${compresseAddInsResult.data}.`,
            "log-error"
          );
          return false;
        }
      }

      if (compressFileArr.includes("Templates.zip")) {
        const templatesPath = `${removeSlash(archClientPath)}/Templates`;
        const compresseAddInsResult = await cmdInvoke("compress_zip", {
          filePaths: [templatesPath],
          dstFile: `${outPath}/Templates.zip`,
        });
        if (compresseAddInsResult.code !== 0) {
          printInfoLog(
            `压缩[Templates.zip]失败：${compresseAddInsResult.data}.`,
            "log-error"
          );
          return false;
        }
      }

      if (compressFileArr.includes("Config.zip")) {
        // 将log4net.config、SIE.MOM.deps.json、SIE.MOM.runtimeconfig.json、RazorTemplate.txt、appsettings.json打包 -->  Config.zip
        const log4netConfigFile = `${removeSlash(archClientPath)}/log4net.config`;
        const log4netConfigFileExists = await cmdInvoke("exists", {
          path: log4netConfigFile,
        });
        if (log4netConfigFileExists.code !== 0) {
          printInfoLog(
            "未找到log4net.config文件，请检查路径或编译项目试试.",
            "log-error"
          );
          return false;
        }

        const sieMomDepsFile = `${removeSlash(archClientPath)}/SIE.MOM.deps.json`;
        const sieMomDepsFileExists = await cmdInvoke("exists", {
          path: sieMomDepsFile,
        });
        if (sieMomDepsFileExists.code !== 0) {
          printInfoLog(
            "未找到SIE.MOM.deps.json文件，请检查路径或编译项目试试.",
            "log-error"
          );
          return false;
        }

        const sieMomRuntimeconfigFile = `${removeSlash(
          archClientPath
        )}/SIE.MOM.runtimeconfig.json`;
        const sieMomRuntimeconfigFileExists = await cmdInvoke("exists", {
          path: sieMomRuntimeconfigFile,
        });
        if (sieMomRuntimeconfigFileExists.code !== 0) {
          printInfoLog(
            "未找到SIE.MOM.runtimeconfig.json文件，请检查路径或编译项目试试.",
            "log-error"
          );
          return false;
        }

        const sieMomRazorTemplateFile = `${removeSlash(
          archClientPath
        )}/RazorTemplate.txt`;
        const sieMomRazorTemplateFileExists = await cmdInvoke("exists", {
          path: sieMomRazorTemplateFile,
        });
        if (sieMomRazorTemplateFileExists.code !== 0) {
          printInfoLog(
            "未找到RazorTemplate.txt文件，请检查路径或编译项目试试.",
            "log-error"
          );
          return false;
        }

        const appsettingsFile = `${removeSlash(archClientPath)}/appsettings.json`;
        const appsettingsFileExists = await cmdInvoke("exists", {
          path: appsettingsFile,
        });
        if (appsettingsFileExists.code !== 0) {
          printInfoLog(
            "未找到appsettings.json文件，请检查路径或编译项目试试.",
            "log-error"
          );
          return false;
        }

        const compresseConfigResult = await cmdInvoke("compress_zip", {
          filePaths: [
            log4netConfigFile,
            sieMomDepsFile,
            sieMomRuntimeconfigFile,
            sieMomRazorTemplateFile,
            appsettingsFile,
          ],
          dstFile: `${outPath}/Config.zip`,
        });
        if (compresseConfigResult.code !== 0) {
          printInfoLog(
            `压缩[Config.zip]失败：${compresseConfigResult.data}.`,
            "log-error"
          );
          return false;
        }
      }

      if (compressFileArr.includes("Main.zip")) {
        // 将SIE.dll、SIE.MOM.exe、SIE.Wpf.dll打包 -->  Main.zip
        const sieDllFile = `${removeSlash(archClientPath)}/SIE.dll`;
        const sieDllFileExists = await cmdInvoke("exists", { path: sieDllFile });
        if (sieDllFileExists.code !== 0) {
          printInfoLog("未找到SIE.dll文件，请检查路径或编译项目试试.", "log-error");
          return false;
        }

        const sieMomExeFile = `${removeSlash(archClientPath)}/SIE.MOM.exe`;
        const sieMomExeFileExists = await cmdInvoke("exists", { path: sieMomExeFile });
        if (sieMomExeFileExists.code !== 0) {
          printInfoLog("未找到SIE.MOM.exe文件，请检查路径或编译项目试试.", "log-error");
          return false;
        }

        const sieWpfDllFile = `${removeSlash(archClientPath)}/SIE.Wpf.dll`;
        const sieWpfDllFileExists = await cmdInvoke("exists", { path: sieWpfDllFile });
        if (sieWpfDllFileExists.code !== 0) {
          printInfoLog("未找到SIE.Wpf.dll文件，请检查路径或编译项目试试.", "log-error");
          return false;
        }

        const compresseMainResult = await cmdInvoke("compress_zip", {
          filePaths: [sieDllFile, sieMomExeFile, sieWpfDllFile],
          dstFile: `${outPath}/Main.zip`,
        });
        if (compresseMainResult.code !== 0) {
          printInfoLog(`压缩[Main.zip]失败：${compresseMainResult.data}.`, "log-error");
          return false;
        }
      }
    }
  } catch (error) {
    printInfoLog(
      `获取程序集 ${wpfClientName.value} 出错：${JSON.stringify(error)}`,
      "log-error"
    );
    return false;
  }
  printInfoLog(`获取程序集 ${wpfClientName.value} 成功.`, "log-success");
  return true;
};

// 复制Wpf应用程序集[文件]
const copyWpfAssemblyFile = async (
  projectOutPath: string,
  appConfig: WpfClientConfigType,
  arch: WpfArchType = "x64"
) => {
  const archLabel = arch === "x64" ? "" : `（${arch}）`;
  printInfoLog(`正在获取 ${wpfClientName.value} 程序集${archLabel}.`);
  // 本架构的客户端产物目录（arm64 为 win-arm64 子目录）
  const archClientPath = getWpfArchClientPath(appConfig.clientPath, arch);

  // 删除项目输出目录
  let outPath = `${projectOutPath}/${wpfClientName.value}/${arch}`;
  const projectOutPathExists = await cmdInvoke("exists", {
    path: outPath,
  });
  if (projectOutPathExists.code === 0) {
    const delResult = await cmdInvoke("delete_paths", {
      paths: [outPath],
    });
    if (delResult.code !== 0) {
      printInfoLog(`删除输出目录失败：${outPath}，${delResult.data}`, "log-error");
    }
  }
  let createPathResult = await createDir(outPath);
  if (!createPathResult) {
    printInfoLog(`创建目录失败：${outPath}`, "log-error");
    return false;
  }
  if (!archClientPath) {
    printInfoLog(`${wpfClientName.value} 的[客户端生成路径]未配置，请检查.`, "log-error");
    return false;
  }
  if (!appConfig.generateDirJson) {
    printInfoLog(`${wpfClientName.value} 未选择[生成的目录]，请检查.`, "log-error");
    return false;
  }

  try {
    let dllModeDateRange = getDllModeDateRange();
    // 1.[生成目录]
    let generateDirArr = JSON.parse(appConfig.generateDirJson);
    for (let i = 0; i < generateDirArr.length; i++) {
      const generateDir = generateDirArr[i];
      // 验证目录是否存在
      const dirPath = `${removeSlash(archClientPath)}/${generateDir}`;
      const dirPathExists = await cmdInvoke("exists", { path: dirPath });
      if (dirPathExists.code !== 0) {
        printInfoLog(`${generateDir}目录不存在，请检查路径或编译项目试试.`, "log-error");
        return false;
      }

      // 复制目录
      let copyResult = {
        code: 0,
        msg: "success",
        data: null,
      };
      const toGenerateDir = `${removeSlash(outPath)}/${generateDir}`;
      await createDir(toGenerateDir);

      if (state.publishData.appconfigData.dllMode == "TFS") {
        if (!state.publishData.appconfigData.dllModeValue) {
          printInfoLog(`未配置TFS获取程序集的相关信息，请检查.`, "log-error");
          return false;
        }
        const selectTfsItem = JSON.parse(
          state.publishData.appconfigData.dllModeValue
        ) as SelectTfsType;
        const tfsDllFiles = await getTfsDllFiles(selectTfsItem);
        if (!tfsDllFiles || tfsDllFiles.length < 1) return false;

        for (let j = 0; j < tfsDllFiles.length; j++) {
          const tfsDllFile = tfsDllFiles[j];
          const clientPath = removeSlash(dirPath);
          copyResult = await cmdInvoke("copy_path", {
            source: `${clientPath}/${tfsDllFile}`,
            destination: `${toGenerateDir}/${tfsDllFile}`,
            ...getRetryArgs("copy"),
          });
          if (copyResult.code !== 0) break;
        }
      } else if (state.publishData.appconfigData.dllMode == "DLL名称") {
        const patterns = getDllModePatterns();
        if (!patterns) {
          printInfoLog(`未配置DLL名称获取程序集的相关信息，请检查.`, "log-error");
          return false;
        }
        copyResult = await cmdInvoke("copy_dll_files_by_name", {
          source: dirPath,
          destination: `${outPath}/${generateDir}`,
          delDestination: true,
          patterns: patterns,
        });
      } else {
        if (dllModeDateRange.length < 1) {
          copyResult = await cmdInvoke("copy_path", {
            source: dirPath,
            destination: `${outPath}/${generateDir}`,
            ...getRetryArgs("copy"),
          });
        } else {
          copyResult = await cmdInvoke("copy_path_by_time", {
            source: dirPath,
            destination: `${outPath}/${generateDir}`,
            startTime: dllModeDateRange[0],
            endTime: dllModeDateRange[1],
          });
        }
      }

      if (copyResult.code !== 0) {
        printInfoLog(`复制[${generateDir}]失败：${copyResult.data}`, "log-error");
        return false;
      }

      // 验证文件是否存在
      const isDirEmpty = await cmdInvoke("is_dir_empty", {
        path: `${outPath}/${generateDir}`,
      });
      if (isDirEmpty.code !== 0) {
        printInfoLog(`输出路径为空：${`${outPath}/${generateDir}`}.`, "log-warning");
      }
    }

    // 2.[打包(压缩)文件]
    if (appConfig.isCompress == 1) {
      if (!appConfig.compressFileJson) {
        printInfoLog(
          `${wpfClientName.value} 未选择要打包(压缩)文件，请检查.`,
          "log-error"
        );
        return false;
      }
      let compressFileArr = JSON.parse(appConfig.compressFileJson);
      if (compressFileArr.includes("Plugins.zip")) {
        const domainPath = `${removeSlash(archClientPath)}/Domain`;
        const uiPath = `${removeSlash(archClientPath)}/UI`;
        const compressePluginsResult = await cmdInvoke("compress_zip", {
          filePaths: [domainPath, uiPath],
          dstFile: `${outPath}/Plugins.zip`,
        });
        if (compressePluginsResult.code !== 0) {
          printInfoLog(
            `压缩[Plugins.zip]失败：${compressePluginsResult.data}.`,
            "log-error"
          );
          return false;
        }
      }

      if (compressFileArr.includes("AddIns.zip")) {
        const addInsPath = `${removeSlash(archClientPath)}/AddIns`;
        const compresseAddInsResult = await cmdInvoke("compress_zip", {
          filePaths: [addInsPath],
          dstFile: `${outPath}/AddIns.zip`,
        });
        if (compresseAddInsResult.code !== 0) {
          printInfoLog(
            `压缩[AddIns.zip]失败：${compresseAddInsResult.data}.`,
            "log-error"
          );
          return false;
        }
      }

      if (compressFileArr.includes("Lib.zip")) {
        const libPath = `${removeSlash(archClientPath)}/Lib`;
        const compresseAddInsResult = await cmdInvoke("compress_zip", {
          filePaths: [libPath],
          dstFile: `${outPath}/Lib.zip`,
        });
        if (compresseAddInsResult.code !== 0) {
          printInfoLog(`压缩[Lib.zip]失败：${compresseAddInsResult.data}.`, "log-error");
          return false;
        }
      }

      if (compressFileArr.includes("Localization.zip")) {
        const localizationPath = `${removeSlash(archClientPath)}/Localization`;
        const compresseAddInsResult = await cmdInvoke("compress_zip", {
          filePaths: [localizationPath],
          dstFile: `${outPath}/Localization.zip`,
        });
        if (compresseAddInsResult.code !== 0) {
          printInfoLog(
            `压缩[Localization.zip]失败：${compresseAddInsResult.data}.`,
            "log-error"
          );
          return false;
        }
      }

      if (compressFileArr.includes("Templates.zip")) {
        const templatesPath = `${removeSlash(archClientPath)}/Templates`;
        const compresseAddInsResult = await cmdInvoke("compress_zip", {
          filePaths: [templatesPath],
          dstFile: `${outPath}/Templates.zip`,
        });
        if (compresseAddInsResult.code !== 0) {
          printInfoLog(
            `压缩[Templates.zip]失败：${compresseAddInsResult.data}.`,
            "log-error"
          );
          return false;
        }
      }

      if (compressFileArr.includes("Config.zip")) {
        // 将log4net.config、SIE.MOM.exe.config、appsettings.json打包 -->  Config.zip
        const log4netConfigFile = `${removeSlash(archClientPath)}/log4net.config`;
        const log4netConfigFileExists = await cmdInvoke("exists", {
          path: log4netConfigFile,
        });
        if (log4netConfigFileExists.code !== 0) {
          printInfoLog(
            "未找到log4net.config文件，请检查路径或编译项目试试.",
            "log-error"
          );
          return false;
        }

        const sieMomExeConfigFile = `${removeSlash(
          archClientPath
        )}/SIE.MOM.exe.config`;
        const sieMomExeConfigFileExists = await cmdInvoke("exists", {
          path: sieMomExeConfigFile,
        });
        if (sieMomExeConfigFileExists.code !== 0) {
          printInfoLog(
            "未找到SIE.MOM.exe.config文件，请检查路径或编译项目试试.",
            "log-error"
          );
          return false;
        }

        const appsettingsFile = `${removeSlash(archClientPath)}/appsettings.json`;
        const appsettingsFileExists = await cmdInvoke("exists", {
          path: appsettingsFile,
        });
        if (appsettingsFileExists.code !== 0) {
          printInfoLog(
            "未找到appsettings.json文件，请检查路径或编译项目试试.",
            "log-error"
          );
          return false;
        }

        const compresseConfigResult = await cmdInvoke("compress_zip", {
          filePaths: [log4netConfigFile, sieMomExeConfigFile, appsettingsFile],
          dstFile: `${outPath}/Config.zip`,
        });
        if (compresseConfigResult.code !== 0) {
          printInfoLog(
            `压缩[Config.zip]失败：${compresseConfigResult.data}.`,
            "log-error"
          );
          return false;
        }
      }

      if (compressFileArr.includes("Main.zip")) {
        // 将SIE.dll、SIE.MOM.exe、SIE.Wpf.dll打包 -->  Main.zip
        const sieDllFile = `${removeSlash(archClientPath)}/SIE.dll`;
        const sieDllFileExists = await cmdInvoke("exists", { path: sieDllFile });
        if (sieDllFileExists.code !== 0) {
          printInfoLog("未找到SIE.dll文件，请检查路径或编译项目试试.", "log-error");
          return false;
        }

        const sieMomExeFile = `${removeSlash(archClientPath)}/SIE.MOM.exe`;
        const sieMomExeFileExists = await cmdInvoke("exists", { path: sieMomExeFile });
        if (sieMomExeFileExists.code !== 0) {
          printInfoLog("未找到SIE.MOM.exe文件，请检查路径或编译项目试试.", "log-error");
          return false;
        }

        const sieWpfDllFile = `${removeSlash(archClientPath)}/SIE.Wpf.dll`;
        const sieWpfDllFileExists = await cmdInvoke("exists", { path: sieWpfDllFile });
        if (sieWpfDllFileExists.code !== 0) {
          printInfoLog("未找到SIE.Wpf.dll文件，请检查路径或编译项目试试.", "log-error");
          return false;
        }

        const compresseMainResult = await cmdInvoke("compress_zip", {
          filePaths: [sieDllFile, sieMomExeFile, sieWpfDllFile],
          dstFile: `${outPath}/Main.zip`,
        });
        if (compresseMainResult.code !== 0) {
          printInfoLog(`压缩[Main.zip]失败：${compresseMainResult.data}.`, "log-error");
          return false;
        }
      }
    }
  } catch (error) {
    printInfoLog(
      `获取程序集 ${wpfClientName.value} 出错：${JSON.stringify(error)}`,
      "log-error"
    );
    return false;
  }
  printInfoLog(`获取程序集 ${wpfClientName.value} 成功.`, "log-success");
  return true;
};

// 复制应用程序集[文件]
const copyAssemblyFile = async (
  appTypeName: "WebApiHost" | "ScheduleServer" | "WebClient" | "SpcMonitor",
  projectOutPath: string,
  appConfig:
    | WebApiHostConfigType
    | ScheduleServerConfigType
    | WebClientConfigType
    | SpcMonitorConfigType
) => {
  printInfoLog(`正在获取 ${appTypeName} 程序集.`);

  // 删除项目输出目录
  let outPath = `${projectOutPath}/${appTypeName}`;
  const projectOutPathExists = await cmdInvoke("exists", {
    path: outPath,
  });
  if (projectOutPathExists.code === 0) {
    const delResult = await cmdInvoke("delete_paths", {
      paths: [outPath],
    });
    if (delResult.code !== 0) {
      printInfoLog(`删除输出目录失败：${outPath}，${delResult.data}`, "log-error");
    }
  }
  let createPathResult = await createDir(outPath);
  if (!createPathResult) {
    printInfoLog(`创建目录失败：${outPath}`, "log-error");
    return false;
  }
  if (!appConfig.clientPath) {
    printInfoLog(`${appTypeName} 的[客户端生成路径]未配置，请检查.`, "log-error");
    return false;
  }
  try {
    let copyResult = {
      code: 0,
      msg: "success",
      data: null,
    };
    if (state.publishData.appconfigData.dllMode == "TFS") {
      if (!state.publishData.appconfigData.dllModeValue) {
        printInfoLog(`未配置TFS获取程序集的相关信息，请检查.`, "log-error");
        return false;
      }
      const selectTfsItem = JSON.parse(
        state.publishData.appconfigData.dllModeValue
      ) as SelectTfsType;
      const tfsDllFiles = await getTfsDllFiles(selectTfsItem);
      if (!tfsDllFiles || tfsDllFiles.length < 1) return false;
      for (let o = 0; o < tfsDllFiles.length; o++) {
        const tfsDllFile = tfsDllFiles[o];
        const clientPath = removeSlash(appConfig.clientPath);
        copyResult = await cmdInvoke("copy_path", {
          source: `${clientPath}/${tfsDllFile}`,
          destination: `${removeSlash(outPath)}/${tfsDllFile}`,
          ...getRetryArgs("copy"),
        });
        if (copyResult.code !== 0) break;
      }
    } else if (state.publishData.appconfigData.dllMode == "Git") {
      if (!state.publishData.appconfigData.dllModeValue) {
        printInfoLog(`未配置Git获取程序集的相关信息，请检查.`, "log-error");
        return false;
      }
      const selectGitItem = JSON.parse(
        state.publishData.appconfigData.dllModeValue
      ) as SelectGitType;
      const gitDllFiles = await getGitDllFiles(selectGitItem);
      console.log('gitDllFiles', gitDllFiles);
      if (!gitDllFiles || gitDllFiles.length < 1) return false;
      for (let o = 0; o < gitDllFiles.length; o++) {
        const gitDllFile = gitDllFiles[o];
        const clientPath = removeSlash(appConfig.clientPath);
        copyResult = await cmdInvoke("copy_path", {
          source: `${clientPath}/${gitDllFile}`,
          destination: `${removeSlash(outPath)}/${gitDllFile}`,
          ...getRetryArgs("copy"),
        });
        if (copyResult.code !== 0) break;
      }
    }
    else if (state.publishData.appconfigData.dllMode == "DLL名称") {
      const patterns = getDllModePatterns();
      if (!patterns) {
        printInfoLog(`未配置DLL名称获取程序集的相关信息，请检查.`, "log-error");
        return false;
      }
      copyResult = await cmdInvoke("copy_dll_files_by_name", {
        source: appConfig.clientPath,
        destination: outPath,
        delDestination: true,
        patterns: patterns,
      });
    }
    else {
      let dllModeDateRange = getDllModeDateRange();
      if (dllModeDateRange.length < 1) {
        copyResult = await cmdInvoke("copy_dll_files", {
          source: appConfig.clientPath,
          destination: outPath,
          delDestination: true,
        });
      } else {
        copyResult = await cmdInvoke("copy_dll_files_by_time", {
          source: appConfig.clientPath,
          destination: outPath,
          delDestination: true,
          startTime: dllModeDateRange[0],
          endTime: dllModeDateRange[1],
        });
      }
    }
    if (copyResult.code !== 0) {
      printInfoLog(`获取程序集 ${appTypeName} 失败：${copyResult.data}`, "log-error");
      return false;
    }
  } catch (error) {
    printInfoLog(`获取程序集 ${appTypeName} 出错：${JSON.stringify(error)}`, "log-error");
    return false;
  }
  // 验证是否为空文件夹
  const dirEmptyResult = await cmdInvoke("is_dir_empty", {
    path: outPath,
  });
  if (dirEmptyResult.code !== 0) {
    printInfoLog(`输出路径为空：${outPath}.`, "log-warning");
  } else {
    printInfoLog(`获取程序集 ${appTypeName} 成功.`, "log-success");
  }
  return true;
};

// 构造TFS命令
const getTfsDllFiles = async (selectTfsItem: SelectTfsType) => {
  const tfsItem = await getTfsDetail(Number(selectTfsItem.id));
  if (!tfsItem) return null;
  if (!generatePublishLog.value.data) {
    // 构造命令行
    let execArgs = new Array<string>();
    execArgs.push("history");
    execArgs.push(`/collection:${tfsItem.tfsServerUrl}`);
    execArgs.push(`${tfsItem.tfsSourcePath}`);
    execArgs.push("/noprompt");
    if (selectTfsItem.selectModel === "日期") {
      const bDate = new Date(selectTfsItem.selectValue[0].value);
      const beginDate = formatDate(bDate, "DYYYY-mm-ddTHH:MM:SS");
      let endDate = "";
      if (selectTfsItem.selectValue[1].value) {
        const eDate = new Date(selectTfsItem.selectValue[1].value);
        endDate = formatDate(eDate, "DYYYY-mm-ddTHH:MM:SS");
      }
      execArgs.push(`-V:${beginDate}~${endDate}`);
    }
    if (selectTfsItem.selectModel === "变更集") {
      const beginChangeSets = `C${selectTfsItem.selectValue[0].value}`;
      let endChangeSets = "";
      if (selectTfsItem.selectValue[1].value) {
        endChangeSets = `C${selectTfsItem.selectValue[1].value}`;
      }
      execArgs.push(`-V:${beginChangeSets}~${endChangeSets}`);
    }
    execArgs.push("-R");
    execArgs.push("-F:detailed");
    console.log('execArgs',execArgs);
    const execResult = await cmdInvoke("execute_local_command", {
      command: tfsItem.tfvcPath,
      args: execArgs,
    });
    if (execResult.code !== 0) {
      printInfoLog(`TFS命令执行失败：${execResult.data}`, "log-error");
      return null;
    }
    generatePublishLog.value.data = execResult.data;
  }

  // 生成发布日志
  if (generatePublishLog.value.isEnable) {
    let generateResult: DataResultType = {
      code: 1,
      msg: "success",
      data: null,
    };
    const dllResolveOptions = await getPublishLogResolveOptions();
    switch (generatePublishLog.value.type) {
      case "仅发布内容":
        generateResult = await outPublishContents(
          generatePublishLog.value.data,
          projectAssemblyOutPath.value
        );
        break;
      case "按日期":
        generateResult = await outPublishContentByDates(
          generatePublishLog.value.data,
          generatePublishLog.value.displayPublishField,
          projectAssemblyOutPath.value,
          true,
          dllResolveOptions
        );
        break;
      case "按用户":
        generateResult = await outPublishContentByUsers(
          generatePublishLog.value.data,
          generatePublishLog.value.displayPublishField,
          projectAssemblyOutPath.value,
          true,
          dllResolveOptions
        );
        break;
      default:
        generateResult = await outDetaultPublishContents(
          generatePublishLog.value.data,
          generatePublishLog.value.displayPublishField,
          projectAssemblyOutPath.value,
          true,
          dllResolveOptions
        );
        break;
    }
    if (generateResult.code === 0) {
      generatePublishLog.value.logs = generateResult.msg;
    }
  }
  console.log('generatePublishLog.value.data', generatePublishLog.value.data);
  // 筛选变更项
  const lines = generatePublishLog.value.data.split("\n");
  const tfsItems = lines
    .map((line: string) => getTfsChangedPath(line, tfsItem.tfsSourcePath))
    .filter((item: string) => item);
  return await getDllFilesByChangedItems(tfsItems, {
    repositoryPath: tfsItem.tfsLocalPath,
    sourcePath: tfsItem.tfsSourcePath,
  });
};

// 构造Git命令
const getGitDllFiles = async (selectGitItem: SelectGitType) => {
  const gitItem = await getGitDetail(Number(selectGitItem.id));
  // console.log('gitItem', gitItem)
  if (!gitItem) return null;
  if (!generatePublishLog.value.data) {
    // Git命令执行
    let execArgs = new Array<string | null>();
    execArgs.push("log");
    execArgs.push("--pretty=format:%H|%an|%ae|%ad|%s"); // 格式化输出
    execArgs.push("--name-status"); // 包含文件变更状态
    if (selectGitItem.selectModel === "日期") {
      const bDate = new Date(selectGitItem.selectValue[0].value);
      const beginDate = formatDate(bDate, "DYYYY-mm-ddTHH:MM:SS");
      let endDate = "";
      if (selectGitItem.selectValue[1].value) {
        const eDate = new Date(selectGitItem.selectValue[1].value);
        endDate = formatDate(eDate, "DYYYY-mm-ddTHH:MM:SS");
      }
      execArgs.push(`--since=${beginDate}`);
      execArgs.push(`--until=${endDate}`);
    }
    if (selectGitItem.selectModel === "commit") {

      const startSha = selectGitItem.selectValue[0].value;
      const endSha = selectGitItem.selectValue[1].value;

      // 如果只填写了起始SHA，则查询从该SHA到HEAD的所有提交（包含起始SHA）
      if (startSha && !endSha) {
        execArgs.push(`${startSha}..HEAD`);
      }
      // 如果填写了起始和结束SHA，则查询范围（包含起始SHA和结束SHA）
      else if (startSha && endSha) {
        execArgs.push(`${startSha}^..${endSha}`);
      }
      // 如果只填写了结束SHA（理论上不应该发生）
      else if (!startSha && endSha) {
        execArgs.push(endSha);
      }
    }
    // console.log('execArgs', execArgs)
    execArgs.push(gitItem.branchName);
    const execResult = await cmdInvoke("execute_local_command_with_working_dir", {
      command: gitItem.gitPath,
      args: execArgs,
      workingDir: gitItem.gitRepository
    });
    console.log('execResult', execResult)
    if (execResult.code !== 0) {
      printInfoLog(`Git命令执行失败：${execResult.data}`, "log-error");
      return null;
    }
    generatePublishLog.value.data = execResult.data;
  }

  // 生成发布日志
  if (generatePublishLog.value.isEnable) {
    let generateResult: DataResultType = {
      code: 1,
      msg: "success",
      data: null,
    };
    const dllResolveOptions = await getPublishLogResolveOptions();
    switch (generatePublishLog.value.type) {
      case "仅发布内容":
        generateResult = await outPublishContents(
          generatePublishLog.value.data,
          projectAssemblyOutPath.value
        );
        break;
      case "按日期":
        generateResult = await outPublishContentByDates(
          generatePublishLog.value.data,
          generatePublishLog.value.displayPublishField,
          projectAssemblyOutPath.value,
          true,
          dllResolveOptions
        );
        break;
      case "按用户":
        generateResult = await outPublishContentByUsers(
          generatePublishLog.value.data,
          generatePublishLog.value.displayPublishField,
          projectAssemblyOutPath.value,
          true,
          dllResolveOptions
        );
        break;
      default:
        generateResult = await outDetaultPublishContents(
          generatePublishLog.value.data,
          generatePublishLog.value.displayPublishField,
          projectAssemblyOutPath.value,
          true,
          dllResolveOptions
        );
        break;
    }
    if (generateResult.code === 0) {
      generatePublishLog.value.logs = generateResult.msg;
    }
  }
  // 筛选变更项
  const lines = generatePublishLog.value.data.split("\n");

  // 解析 Git 日志，提取文件变更部分
  let gitItems: string[] = [];
  // 根据提供的Git日志格式，解析包含提交信息和文件变更的格式
  let currentLineIndex = 0;
  while (currentLineIndex < lines.length) {
    const line = lines[currentLineIndex];
    // 匹配提交哈希、作者、邮箱、日期和提交信息的格式
    if (/^[a-f0-9]{40}\|/.test(line)) {
      // 这是包含提交信息的一行，跳过
    } else if (line.trim() && !line.startsWith('commit') && !line.startsWith('Author:') && !line.startsWith('Date:')) {
      // 这可能是文件变更行，格式如：M	Modules/Common/Items/SIE.Items/Items/ItemController.cs
      const fileChangeMatch = line.match(/^([MAD])\s+(.+)$/);
      if (fileChangeMatch) {
        gitItems.push(fileChangeMatch[2].trim());
      }
    }
    currentLineIndex++;
  }
  return await getDllFilesByChangedItems(gitItems, {
    repositoryPath: gitItem.gitRepository,
  });
};

const getPublishLogResolveOptions = async (): Promise<DllResolveOptions> => {
  if (!state.publishData.appconfigData.dllModeValue) return {};
  if (state.publishData.appconfigData.dllMode === "TFS") {
    const selectTfsItem = JSON.parse(
      state.publishData.appconfigData.dllModeValue
    ) as SelectTfsType;
    const tfsItem = await getTfsDetail(Number(selectTfsItem.id));
    return {
      repositoryPath: tfsItem?.tfsLocalPath,
      sourcePath: tfsItem?.tfsSourcePath,
    };
  }
  if (state.publishData.appconfigData.dllMode === "Git") {
    const selectGitItem = JSON.parse(
      state.publishData.appconfigData.dllModeValue
    ) as SelectGitType;
    const gitItem = await getGitDetail(Number(selectGitItem.id));
    return { repositoryPath: gitItem?.gitRepository };
  }
  return {};
};

// 查询Tfs信息
const getTfsDetail = async (id: number) => {
  let dataResult = await tfsDb.getTfsById(id);
  if (dataResult.code !== 0) {
    printInfoLog(dataResult.msg, "log-error");
    return null;
  }
  return dataResult.data.data;
};

// 查询Git信息
const getGitDetail = async (id: number) => {
  let dataResult = await gitDb.getGitById(id);
  if (dataResult.code !== 0) {
    printInfoLog(dataResult.msg, "log-error");
    return null;
  }
  return dataResult.data.data;
};

// 创建目录
const createDir = async (path: string) => {
  const pathExists = await cmdInvoke("exists", { path });
  if (pathExists.code !== 0) {
    return await cmdInvoke("create_dir", { path });
  }
  return true;
};

// 查询项目信息
const getProjectList = async () => {
  let dataResult = await projectDb.getProjectList({
    code: null,
    name: null,
    sorting: "id DESC",
    skipCount: 0,
    maxResultCount: 1000,
  });
  if (dataResult.code !== 0) {
    ElMessage.error(dataResult.msg);
    return;
  }
  projectList.value = dataResult.data.data;
};

// 查询服务信息
const getServerDetail = async (id: number) => {
  let dataResult = await serverDb.getServerById(id);
  if (dataResult.code !== 0) {
    printInfoLog(dataResult.msg, "log-error");
    return null;
  }
  return dataResult.data.data;
};

// 编辑发布配置信息
const onOpenAppConfig = async () => {
  if (!state.publishData.appconfigData.id) return;
  const appConfigResult = await useAppconfigDb().getAppconfigById(
    state.publishData.appconfigData.id
  );
  if (appConfigResult.code !== 0) return;
  appconfigDialogRef.value.openDialog("edit", appConfigResult.data.data);
};

// 获取默认项目
// 获取默认项目并恢复环境
const getProjectDefault = async (options?: { keepCurrentEnvironment?: boolean }) => {
  if (isRefreshingProjectDefault.value) return;
  isRefreshingProjectDefault.value = true;
  try {
    await getProjectList();
    await nextTick();
    let dataResult = await projectDb.getProjectDefault();
    if (dataResult.code == 0 && dataResult.data.data?.id) {
      const projectId = dataResult.data.data.id;

      console.log('=== getProjectDefault 开始执行 ===');
      console.log('  - 默认项目ID:', projectId);

      // 更新项目信息
      state.publishData.projectId = projectId;
      state.publishData.projectName = String(dataResult.data.data.name);
      state.publishData.assemblyOutPath = dataResult.data.data.assemblyOutPath
        ? String(dataResult.data.data.assemblyOutPath)
        : "";

      // 查询该项目有哪些环境配置
      const appconfigDb = useAppconfigDb();
      let availableEnvironments: number[] = [];
      for (let env = 1; env <= 4; env++) {
        const result = await appconfigDb.getPublishAppconfigs(projectId, env);
        if (result.code === 0 && result.data.data && result.data.data.id) {
          availableEnvironments.push(env);
        }
      }

      console.log('  - 可用环境配置:', availableEnvironments);

      // 决定使用哪个环境
      let targetEnvironment = 1; // 默认 Dev
      const currentEnvironment = state.publishData.environment;

      if (options?.keepCurrentEnvironment && availableEnvironments.includes(currentEnvironment)) {
        targetEnvironment = currentEnvironment;
        console.log('  >>> 保持当前环境:', currentEnvironment);
      } else {
        // 1. 先尝试恢复 localStorage 中保存的环境
        const savedEnvironment = restoreEnvironmentFromStorage(projectId);
        if (savedEnvironment && availableEnvironments.includes(savedEnvironment)) {
          // 保存的环境存在且有配置
          targetEnvironment = savedEnvironment;
          console.log('  >>> 恢复保存的环境:', savedEnvironment);
        } else if (availableEnvironments.length > 0) {
          // 2. 如果保存的环境不可用，找第一个有配置的环境
          // 优先级：Dev(1) > Uat(2) > Pro(3) > Other(4)
          availableEnvironments.sort((a, b) => a - b);
          targetEnvironment = availableEnvironments[0];
          console.log('  >>> 保存的环境不可用，使用第一个有配置的环境:', targetEnvironment);
        } else {
          console.log('  >>> 该项目没有任何环境配置，使用默认 Dev');
        }
      }

      state.publishData.environment = targetEnvironment;

      console.log('=== getProjectDefault 执行完毕 ===');
      console.log('  - projectId:', state.publishData.projectId);
      console.log('  - environment:', state.publishData.environment);
    }
    await getPublishAppconfigs();
  } finally {
    isRefreshingProjectDefault.value = false;
  }
};

// 应用配置弹框环境变更
const onAppConfigEnvChange = (newEnv: number) => {
  console.log('=== 应用配置弹框环境变更 ===');
  console.log('  - 旧 environment:', state.publishData.environment);
  console.log('  - 新 environment:', newEnv);
  state.publishData.environment = newEnv;
  console.log('  - 已更新 environment:', state.publishData.environment);
};

// 获取发布的应用程序配置
const getPublishAppconfigs = async () => {
  let dataResult = await appconfigDb.getPublishAppconfigs(
    state.publishData.projectId,
    state.publishData.environment
  );
  showEmptyAppConfig.value = true;
  if (dataResult.code == 0 && dataResult.data.data && dataResult.data.data.id) {
    Object.assign(state.publishData.appconfigData, dataResult.data.data);
    // 存量配置缺省按开启处理：不归一化会让页面开关显示「关闭」而实际按开启执行
    const items = state.publishData.appconfigData.configItems;
    if (items) {
      if (items.isPullLatest === null || items.isPullLatest === undefined) items.isPullLatest = 1;
      if (items.isPreflight === null || items.isPreflight === undefined) items.isPreflight = 1;
    }
    showEmptyAppConfig.value = false;
  } else {
    state.publishData.appconfigData = getDefaultSubObject(
      state.publishData.appconfigData
    );
  }
};

// 获取代码来源的 TFS/Git 名称（异步按 codeMode + codeSourceId 查询）
const codeSourceName = ref("");
const codeSourceResolved = ref(false);
let codeSourceResolveToken = 0;
const refreshCodeSourceName = async () => {
  const token = ++codeSourceResolveToken;
  const { codeMode, codeSourceId } = state.publishData.appconfigData;
  if ((codeMode !== "TFS" && codeMode !== "Git") || !codeSourceId) {
    codeSourceName.value = "";
    codeSourceResolved.value = true;
    return;
  }
  codeSourceResolved.value = false;
  const id = Number(codeSourceId);
  let name = "";
  if (codeMode === "TFS") {
    const r = await tfsDb.getTfsById(id);
    name = r.code === 0 ? String(r.data?.data?.tfsName || "") : "";
  } else {
    const r = await gitDb.getGitById(id);
    name = r.code === 0 ? String(r.data?.data?.gitName || "") : "";
  }
  if (token !== codeSourceResolveToken) return;
  codeSourceName.value = name;
  codeSourceResolved.value = true;
};
watch(
  () => [state.publishData.appconfigData.codeMode, state.publishData.appconfigData.codeSourceId],
  () => { void refreshCodeSourceName(); },
  { immediate: true }
);

// 显示获取代码来源
const showCodeSource = () => {
  const { codeMode, codeSourceId } = state.publishData.appconfigData;
  if ((codeMode !== "TFS" && codeMode !== "Git") || !codeSourceId) return "未配置";
  if (!codeSourceResolved.value) return `${codeMode}：读取中…`;
  return codeSourceName.value ? `${codeMode}：${codeSourceName.value}` : `${codeMode}：未查询到对应配置`;
};

// 显示dll获取方式
const showDllMode = () => {
  let modelName = state.publishData.appconfigData.dllMode;
  if (modelName == "日期范围") {
    let dllModeArr = JSON.parse(String(state.publishData.appconfigData.dllModeValue));
    modelName += `：${dllModeArr[0]} ~ ${dllModeArr[1]}`;
  } else if (modelName == "TFS") {
    const selectTfsItem = JSON.parse(
      String(state.publishData.appconfigData.dllModeValue)
    ) as SelectTfsType;
    modelName += `：${selectTfsItem.tfsName}；${selectTfsItem.selectModel}：${selectTfsItem.selectValue[0].value} ~ `;
    if (selectTfsItem.selectValue[1].value) {
      modelName += `${selectTfsItem.selectValue[1].value}`;
    } else {
      modelName += "latest";
    }
  }
  else if (modelName == "Git") {
    const selectGitItem = JSON.parse(
      String(state.publishData.appconfigData.dllModeValue)
    ) as SelectGitType;
    modelName += `：${selectGitItem.gitName}；${selectGitItem.selectModel}：${selectGitItem.selectValue[0].value} ~ `;
    if (selectGitItem.selectValue[1].value) {
      modelName += `${selectGitItem.selectValue[1].value}`;
    } else {
      modelName += "latest";
    }
  }
  else if (modelName == "DLL名称") {
    const lines = String(state.publishData.appconfigData.dllModeValue || "").split(/\n|、/);
    const firstLine = lines[0]?.trim() || "";
    const more = lines.length > 1 ? ` 等${lines.length}个` : "";
    modelName += `：${firstLine}${more}`;
  }
  return modelName;
};

// 显示生成目录
const showGenerateDir = (jsonValue: string) => {
  if (!jsonValue) return null;
  let generateDirArr = JSON.parse(jsonValue);
  return generateDirArr.join("、");
};

// 显示生成目录
const showCompressFile = (jsonValue: string) => {
  if (!jsonValue) return null;
  let compressFileArr = JSON.parse(jsonValue);
  return compressFileArr.join("、");
};

// 项目切换
const onProjectChange = async (val: number) => {
  let projectObj = projectList.value?.find((item) => item.id === val);
  if (projectObj) {
    state.publishData.projectName = String(projectObj.name);
    state.publishData.assemblyOutPath = projectObj.assemblyOutPath
      ? String(projectObj.assemblyOutPath)
      : "";

    // 从数据库查该项目有哪些环境有配置
    let availableEnvironments: number[] = [];
    for (let env = 1; env <= 4; env++) {
      const result = await appconfigDb.getPublishAppconfigs(val, env);
      if (result.code === 0 && result.data.data && result.data.data.id) {
        availableEnvironments.push(env);
      }
    }

    // 恢复环境：优先用缓存（需有对应配置），否则取第一个有配置的环境
    const savedEnvironment = restoreEnvironmentFromStorage(val);
    if (savedEnvironment && availableEnvironments.includes(savedEnvironment)) {
      state.publishData.environment = savedEnvironment;
    } else if (availableEnvironments.length > 0) {
      availableEnvironments.sort((a, b) => a - b);
      state.publishData.environment = availableEnvironments[0];
    } else {
      state.publishData.environment = 1;
    }
  }
  await getPublishAppconfigs();
  await refreshResumableRecord();
};

// 环境切换
const onEnvironmentChange = async (val: number) => {
  console.log('=== 环境切换事件触发 ===');
  console.log('  - 新项目ID:', state.publishData.projectId);
  console.log('  - 新环境值:', val);
  
  // 保存环境选择到本地存储
  saveEnvironmentToStorage(state.publishData.projectId, val);
  
  console.log('  - 环境已保存到 localStorage');
  
  await getPublishAppconfigs();
  await refreshResumableRecord();
};

// 设置进度值
// const setProgressTextContent = (textVal: string, progressId: string = "progress") => {
//   const progress = document.getElementById(progressId) as HTMLLabelElement;
//   if (progress) progress.textContent = textVal;
// };

// 清空日志
const onRemoveLogs = () => {
  logPrintInfo.value = [];
  generatePublishLog.value.data = "";
  generatePublishLog.value.logs = "";
};

// 初始化日志
const initLogs = () => {
  printInfoLog("项目名称：" + state.publishData.projectName);
  printInfoLog("项目环境：" + displayEnvironment(state.publishData.environment));
  generatePublishLog.value.data = "";
  generatePublishLog.value.logs = "";
};

// ===== 定时发布检测器 =====

/** 启动定时检测（每30秒轮询待执行任务） */
const startScheduledPublishChecker = () => {
  if (scheduledTimerRef.value) return;
  scheduledTimerRef.value = setInterval(checkScheduledPublish, 30000);
  // 启动后立即执行一次检测
  checkScheduledPublish();
};

/** 停止定时检测 */
const stopScheduledPublishChecker = () => {
  if (scheduledTimerRef.value) {
    clearInterval(scheduledTimerRef.value);
    scheduledTimerRef.value = null;
  }
};

/** 检测并执行到时间的定时发布任务 */
const checkScheduledPublish = async () => {
  if (isScheduledRunning.value) return;
  try {
    const dataResult = await publishScheduleDb.getPendingSchedules();
    if (dataResult.code !== 0 || !dataResult.data.length) return;

    const now = new Date().getTime();
    for (const schedule of dataResult.data) {
      const scheduledTime = new Date(schedule.scheduledTime).getTime();
      if (scheduledTime <= now) {
        await executeScheduledPublish(schedule);
      }
    }
  } catch (error) {
    console.error("检测定时发布任务出错:", error);
  }
};

/** 执行定时发布 */
// 定时发布遇到全局发布锁被占用时的排队策略：每 60 秒重试一次，最多等 30 分钟，
// 避免与 MCP 队列或手动发布撞车导致定时任务直接判失败
const SCHEDULE_LOCK_RETRY_MAX = 30;
const SCHEDULE_LOCK_RETRY_INTERVAL_MS = 60 * 1000;

const executeScheduledPublish = async (schedule: RowPublishScheduleType) => {
  if (isScheduledRunning.value) return;
  isScheduledRunning.value = true;
  // 重置信号量（定时发布不走 onFunModuleHandle，需独立重置）
  state.publishData.publishStopped = false;
  state.publishData.publishPaused = false;
  state.publishData.resumeResolve = null;
  try {
    // 更新状态为执行中
    await publishScheduleDb.updateScheduleStatus(schedule.id, 'executing');

    // 切换到对应的项目和配置
    state.publishData.projectId = schedule.projectId;
    state.publishData.projectName = schedule.projectName;
    state.publishData.environment = schedule.environment;
    await getPublishAppconfigs();

    // 初始化日志输出
    onRemoveLogs();
    initLogs();
    printInfoLog(`定时发布任务开始执行：${schedule.publishType}`);

    let success = false;
    // 锁被占用时保持排队等待，而不是直接判失败
    const runPublish =
      schedule.publishType === "一键发布"
        ? () => oneClickPublishing()
        : () => runPublishFlow({ build: false, pullCode: false });
    for (let attempt = 0; attempt <= SCHEDULE_LOCK_RETRY_MAX; attempt++) {
      success = await runPublish();
      if (success || !lastPublishBusy || attempt === SCHEDULE_LOCK_RETRY_MAX) break;
      printInfoLog(
        `全局发布锁被占用，${SCHEDULE_LOCK_RETRY_INTERVAL_MS / 1000}s 后重试（${attempt + 1}/${SCHEDULE_LOCK_RETRY_MAX}）`,
        "log-warning"
      );
      await new Promise((resolve) => setTimeout(resolve, SCHEDULE_LOCK_RETRY_INTERVAL_MS));
    }
    if (success) await getProjectDefault();

    if (success) {
      printInfoLog(`${schedule.publishType}成功（定时任务）.`);
      try {
        sendNotification({ title: "定时发布完成", body: `${schedule.publishType} - ${schedule.projectName} 发布成功！` });
      } catch { /* 通知失败不影响结果 */ }
      await publishScheduleDb.updateScheduleStatus(schedule.id, 'completed', `${schedule.publishType}成功`);
    } else {
      // 捕获执行过程中的日志作为失败原因
      const failLogs = collectFailLogs();
      await publishScheduleDb.updateScheduleStatus(schedule.id, 'failed', failLogs || `${schedule.publishType}失败`);
    }
  } catch (error) {
    const errorMsg = String(error);
    printInfoLog(`定时发布执行异常：${errorMsg}`, "log-error");
    await publishScheduleDb.updateScheduleStatus(schedule.id, 'failed', errorMsg);
  } finally {
    isScheduledRunning.value = false;
  }
};

/** 收集执行失败时的日志内容 */
const collectFailLogs = () => {
  const logs = logPrintInfo.value
    .filter(log => log.type === "log-error" || log.type === "log-warning")
    .map(log => log.content.value)
    .filter(Boolean);
  // 最多取最近 20 行错误/警告日志
  const recentLogs = logs.slice(-20);
  if (recentLogs.length > 0) {
    return `失败日志（共${logs.length}条）:\n${recentLogs.join("\n")}`;
  }
  return "";
};

/**
 * 打印日志信息
 * @param content 日志内容
 * @param type：log-info、log-warning、log-error、log-success
 * @param showDate 是否显示日期
 */
const printInfoLog = (
  content: string,
  type: "log-info" | "log-warning" | "log-error" | "log-success" = "log-info",
  showDate: boolean = true
) => {
  let nowDate = "";
  if (showDate) {
    nowDate = `[${formatDate(new Date(), "YYYY-mm-dd HH:MM:SS")}] `;
  }
  let logContent = content ? `${nowDate}${content}` : "　";
  let logInfo: LogPrintType = {
    type,
    content: {
      value: logContent,
      uploadFile: {
        currNumber: 0,
        totalNumber: 0,
      },
    },
  };

  logPrintInfo.value.push(logInfo);
  nextTick(() => {
    const el = logContentRef.value;
    if (el) el.scrollTop = el.scrollHeight;
  });
  return logPrintInfo.value.length - 1;
};

// 打印备份跳过明细：远程不存在被跳过的文件逐个列出，便于核对具体文件
const printSkippedBackupFiles = (skippedFiles: string[]) => {
  formatSkippedFileLines(skippedFiles, "远程不存在").forEach((line) => {
    printInfoLog(line, "log-warning");
  });
};

// 更新上传进度
const updateLogProgress = (
  logIndex: number,
  prefix: string,
  currNumber: number,
  totalNumber: number
) => {
  const logs = logPrintInfo.value;
  if (!logs[logIndex]) return;
  logs[logIndex].content.uploadFile.prefix = prefix;
  logs[logIndex].content.uploadFile.currNumber = currNumber;
  logs[logIndex].content.uploadFile.totalNumber = totalNumber;
};

// 页面加载完时
onBeforeMount(async () => {
  console.log('=== onBeforeMount 被调用 ===');
  await getProjectDefault();
  // 启动时清理上一次异常退出（强制关机 / 结束进程）遗留的发布锁：
  // 应用为单实例运行，刚启动时不可能存在本应用的发布流程，
  // 不清掉会导致「继续发布」被误判为「正在由其他发布流程占用」
  await clearAllPublishLocks();
  // 启动时清理历史遗留的「未完成」记录（异常退出等），再检查是否有可续跑的发布
  await abortStaleRecords();
  await refreshResumableRecord();
});

// 挂载后启动定时发布检测器
onMounted(() => {
  startScheduledPublishChecker();
  reloadSettings();
  mittBus.on("settingsChanged", reloadSettings);
  mittBus.on("mcp-action", onMcpAction);
  // 从其他页面跳转过来时，取走 App.vue 暂存的发布类 MCP 动作（还原备份留给备份页）
  const pendingMcpAction = takePendingMcpAction((p) => p?.action !== "restoreBackup");
  if (pendingMcpAction) onMcpAction(pendingMcpAction);
});

// 卸载时停止定时检测
onUnmounted(() => {
  stopScheduledPublishChecker();
  mittBus.off("settingsChanged", reloadSettings);
  mittBus.off("mcp-action", onMcpAction);
});

onActivated(async () => {
  console.log('=== onActivated 被调用 ===');
  // 每次进入页面都重新查询默认项目并恢复环境
  await getProjectDefault();

  // keep-alive 场景下不会重新挂载，这里取走发布类 MCP 暂存动作（忙时会回传失败而不是一直等待）
  const pendingMcpAction = takePendingMcpAction((p) => p?.action !== "restoreBackup");
  if (pendingMcpAction) onMcpAction(pendingMcpAction);

  if (state.funModule[currModuleIndex.value].loading == true) {
    console.log("当前模块正在加载中…");
    return;
  }

  // 每次激活时重启检测（确保定时器运行）
  startScheduledPublishChecker();
  reloadSettings();
  // 刷新可续跑的发布提示
  await refreshResumableRecord();
});
</script>

<style scoped lang="scss">
$homeNavLengh: 8;

.publish-container {
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;

  .publish-card-box,
  .publish-card-config {
    .publish-card-item {
      width: 100%;
      height: 130px;
      border-radius: 4px;
      transition: all ease 0.3s;
      overflow: hidden;
      position: relative;
      background: var(--el-color-white);
      color: var(--el-text-color-primary);
      border: 1px solid var(--next-border-color-light);

      .card-item-title {
        font-size: 20px;
        color: #506c88;
        text-align: center;
        height: 70px;
        line-height: 70px;
      }

      .card-title {
        padding: 12px 10px 10px 10px;
        height: 45px;
        font-size: 15px;
        border-bottom: 1px #dfdfdf dashed;
        align-content: flex-end;

        .item-btn-box {
          width: 100%;
          text-align: right;
        }
      }

      .card-item-content {
        height: calc(100vh - 308px);
        overflow-y: auto;
        padding: 10px;

        .card-item-env {
          width: 100%;
          text-align: center;
          background-color: #fbfbfb;
          padding: 10px 0px;
        }

        .card-item-appconfig {
          width: 100%;
          margin-top: 15px;

          .table-appconfig {
            width: 100%;
            border-collapse: collapse;

            tr {
              th {
                background-color: #fbfbfb;
                font-weight: 500;
                text-align: right;
                font-size: 14px;
                width: 110px;
                padding: 10px 5px;
                border: 1px solid #eeeeee;
              }

              td {
                font-size: 14px;
                text-align: left;
                padding: 0px 5px;
                border: 1px solid #eeeeee;
                word-wrap: break-word;
                word-break: break-all;

                .t-link-path {
                  text-decoration: none;
                  color: #303133;
                }

                .t-link-path:hover {
                  text-decoration: underline;
                }
              }
            }
          }

          .table-appconfig:hover {
            // border: 1px #f56c6c solid;
            box-shadow: 5px 5px 15px rgba(0, 0, 0, 0.2);
          }

          .table-appconfig-shadow-none {
            box-shadow: none !important;
          }
        }
      }

      &:hover {
        box-shadow: 0 2px 12px var(--next-color-dark-hover);
        transition: all ease 0.3s;
      }

      &-icon {
        width: 70px;
        height: 70px;
        border-radius: 100%;
        flex-shrink: 1;

        i {
          color: var(--el-text-color-placeholder);
        }
      }

      .log-content {
        box-sizing: border-box;
        background-color: #545c64;
        counter-reset: line-number;
        padding-right: 1em;
        text-align: left;
      }
    }

    /*
    .log-content p::before {
      counter-increment: line-number;
      content: counter(line-number) ".";
      display: inline-block;
      margin-right: 0.5em;
    }
    */
  }

  .publish-card-box {
    .publish-card-item {
      padding: 10px 12px;
      cursor: pointer;
      height: 80px;

      .card-item-title {
        font-size: 15px;
        height: 36px;
        line-height: 36px;
      }

      .publish-card-item-icon {
        width: 46px;
        height: 46px;
      }

      // loading 动画适配缩小后的按钮（高度 80px）：缩小 spinner 与文字，整体居中，避免被 overflow:hidden 裁剪
      :deep(.el-loading-spinner) {
        top: 50%;
        margin-top: 0;
        transform: translateY(-50%);

        svg {
          width: 24px;
          height: 24px;
        }

        .el-loading-text {
          font-size: 12px;
          margin: 4px 0 0 0;
        }
      }
    }

    .publish-fun-col {
      flex: 1 1 0%;
      max-width: none;
    }

    @for $i from 0 through 3 {
      .publish-animation#{$i} {
        opacity: 0;
        animation-name: error-num;
        animation-duration: 0.5s;
        animation-fill-mode: forwards;
        animation-delay: calc($i/4) + s;
      }
    }
  }

  .publish-card-config {
    flex: 1;
    min-height: 0;

    .publish-card-item {
      height: 100%;
      width: 100%;

      .card-item-box {
        height: 100%;
        display: flex;
        flex-direction: column;

        .card-item-content {
          flex: 1;
          min-height: 0;
        }
      }
    }
  }

  .t-align-c {
    text-align: center !important;
  }

  .mb0 {
    margin-bottom: 0px !important;
  }

  .t-border-none {
    border: 0px solid white !important;
  }

  .t-link-path {
    text-decoration: none;
    color: #409eff;
  }

  .t-link-path:hover {
    text-decoration: underline;
    cursor: pointer;
  }

  .publish-controls {
    width: 100%;
    height: 100%;
    display: flex;
    gap: 8px;
    padding: 20px;
    align-items: center;
    .el-button {
      flex: 1;
      height: 100%;
    }
  }
}
</style>
