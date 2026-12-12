<template>
  <el-dialog
    :visible="visible"
    width="680px"
    custom-class="subtitle-export-dialog"
    :close-on-click-modal="false"
    :close-on-press-escape="false"
    :show-close="false"
    append-to-body
    @close="$emit('close')"
  >
    <div class="export-dialog-content">
      <h2>{{ running ? `正在导出${contentLabel}，请稍后...` : `${contentLabel}导出完成` }}</h2>
      <el-table :data="items" border size="small" class="export-table">
        <el-table-column prop="name" label="名称" min-width="250" align="center" />
        <el-table-column prop="typeLabel" :label="typeColumnLabel" min-width="120" align="center" />
        <el-table-column label="导出状态" min-width="140" align="center">
          <template #default="scope">
            <span
              :class="['export-state', `export-state--${scope.row.status}`]"
              :title="scope.row.error || ''"
            >
              {{ statusLabel(scope.row.status) }}
            </span>
          </template>
        </el-table-column>
      </el-table>
      <div class="export-dialog-actions">
        <el-button v-if="running" type="danger" plain @click="$emit('stop')">停止导出</el-button>
        <el-button v-else type="danger" plain @click="$emit('close')">关闭</el-button>
        <el-button :disabled="running || !folderPath || openFolderDisabled" @click="openExportFolder">查看导出文件</el-button>
      </div>
    </div>
  </el-dialog>
</template>

<script>
export default {
  name: 'SubtitleExportDialog',
  props: {
    contentLabel: { type: String, default: '字幕' },
    typeColumnLabel: { type: String, default: '字幕类型' },
    visible: { type: Boolean, default: false },
    items: { type: Array, default: () => [] },
    running: { type: Boolean, default: false },
    folderPath: { type: String, default: '' },
    openFolderDisabled: { type: Boolean, default: false }
  },
  methods: {
    openExportFolder() {
      if (this.running || !this.folderPath || this.openFolderDisabled) return
      this.$emit('open-folder')
      this.$emit('close')
    },
    statusLabel(status) {
      return {
        waiting: '等待中',
        exporting: '正在执行…',
        completed: '完成',
        failed: '失败',
        stopped: '已停止'
      }[status] || '等待中'
    }
  }
}
</script>

<style lang="scss">
.subtitle-export-dialog .el-dialog__header,
.subtitle-export-dialog .el-dialog__footer {
  display: none;
}

.subtitle-export-dialog .el-dialog__body {
  padding: 28px 36px 24px;
}

.export-dialog-content h2 {
  margin: 0 0 28px;
  color: #222;
  font-size: 24px;
  font-weight: 500;
  text-align: center;
}

.export-table {
  margin: 0 auto;
}

.export-state--completed { color: #42a66a; }
.export-state--failed { color: #df5b58; }
.export-state--exporting { color: #333; }
.export-state--waiting,
.export-state--stopped { color: #666; }

.export-dialog-actions {
  display: flex;
  justify-content: space-between;
  margin: 52px 26px 0;
}

.export-dialog-actions .el-button {
  min-width: 150px;
  height: 42px;
  font-size: 16px;
}

.export-dialog-actions .el-button--danger {
  border-color: #df5b58;
  color: #df5b58;
}

.export-dialog-actions .el-button:not(.el-button--danger):not(.is-disabled):hover,
.export-dialog-actions .el-button:not(.el-button--danger):not(.is-disabled):focus {
  border-color: #f07822;
  background: transparent;
  color: #f07822;
}
</style>
