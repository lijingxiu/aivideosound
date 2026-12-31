<template>
  <AppLayout>
    <div class="subtitle-page">
      <div class="toolbar">
        <div class="toolbar-left">
          <el-button size="small" class="batch-delete-button" :disabled="!selectedRows.length" @click="deleteSelected">批量删除</el-button>
          <el-button size="small" class="batch-export-button" :disabled="!selectedRows.length" @click="exportSelected">批量导出</el-button>
        </div>
        <div class="toolbar-right">
          <el-input
            v-model="keyword"
            clearable
            size="small"
            placeholder="输入名称查找"
            prefix-icon="el-icon-search"
            class="search-input"
            @input="handleSearchInput"
            @clear="loadList"
          />
          <el-select v-model="stateFilter" size="small" class="state-select" placeholder="全部状态">
            <el-option label="全部状态" value="" />
            <el-option label="进行中" value="0" />
            <el-option label="成功" value="1" />
            <el-option label="失败" value="2" />
          </el-select>
          <el-button size="small" class="refresh-button" :loading="loading" @click="loadList">刷新</el-button>
          <el-button size="small" class="add-button" @click="$router.push({ name: 'subtitle-translate-create' })">新增</el-button>
        </div>
      </div>

      <el-alert v-if="errorMessage" :title="errorMessage" type="error" show-icon :closable="false" class="error-alert">
        <el-button type="text" @click="loadList">重新加载</el-button>
      </el-alert>

      <div class="table-frame">
      <el-table
        ref="table"
        v-loading="loading"
        :data="list"
        size="small"
        class="data-table"
        @selection-change="selectedRows = $event"
      >
        <el-table-column type="selection" width="48" align="center" />
        <el-table-column label="名称" min-width="170">
          <template #default="scope">
            <div class="name-cell">
              <img v-if="scope.row.thumbUrl" :src="scope.row.thumbUrl" :alt="scope.row.name" class="thumbnail" />
              <span v-else class="thumbnail thumbnail-empty"><i class="el-icon-video-camera" /></span>
              <span class="ellipsis">{{ scope.row.name || '未命名' }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="源语言" min-width="90" align="center">
          <template #default="scope">{{ scope.row.fromLangName || scope.row.fromLangCode || '—' }}</template>
        </el-table-column>
        <el-table-column label="目标语言" min-width="90" align="center">
          <template #default="scope">{{ scope.row.destLangName || scope.row.destLangCode || '—' }}</template>
        </el-table-column>
        <el-table-column label="字幕提取" min-width="100" align="center">
          <template #default="scope">{{ formatType(scope.row.type) }}</template>
        </el-table-column>
        <el-table-column label="字幕翻译" min-width="100" align="center">
          <template #default="scope">{{ scope.row.destLangCode ? '智能翻译' : '—' }}</template>
        </el-table-column>
        <el-table-column label="状态" min-width="80" align="center">
          <template #default="scope">
            <el-tooltip v-if="isFailed(scope.row)" :content="scope.row.error || '任务处理失败'" placement="top">
              <span :class="['state-text', stateClass(scope.row.state)]">{{ stateLabel(scope.row.state) }} <i class="el-icon-warning-outline" /></span>
            </el-tooltip>
            <span v-else :class="['state-text', stateClass(scope.row.state)]">{{ stateLabel(scope.row.state) }}</span>
            <el-button v-if="isFailed(scope.row)" type="text" class="retry-button" :loading="retryingId === scope.row.id" @click.stop="retryTask(scope.row)">重试</el-button>
          </template>
        </el-table-column>
        <el-table-column min-width="120" align="center">
          <template #header>
            <span class="expire-header">
              有效期剩余
              <el-tooltip content="每个素材创建后7天内有效，过期会自动删除，请在过期前下载内容。" placement="top" effect="dark">
                <i class="expire-tip-icon" tabindex="0" aria-label="有效期说明">i</i>
              </el-tooltip>
            </span>
          </template>
          <template #default="scope">{{ remaining(scope.row.expireTime) }}</template>
        </el-table-column>
        <el-table-column label="备注" min-width="120" show-overflow-tooltip>
          <template #default="scope">{{ scope.row.remark || '—' }}</template>
        </el-table-column>
        <el-table-column label="创建时间" min-width="130" align="center">
          <template #default="scope">{{ formatDateTime(scope.row.createTime) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="125" align="center">
          <template #default="scope">
            <div class="actions">
              <el-button v-if="scope.row.transSrtUrl || scope.row.recognizeSrtUrl" type="text" @click="exportSubtitle(scope.row)">导出</el-button>
              <span v-else class="muted">—</span>
              <el-popover placement="bottom-end" width="120" trigger="click" popper-class="subtitle-action-popover">
                <div class="popover-actions">
                  <button @click="editRemark(scope.row)">备注</button>
                  <button class="danger" @click="deleteRow(scope.row)">删除</button>
                </div>
                <el-button slot="reference" type="text" class="more-button" aria-label="更多操作">···</el-button>
              </el-popover>
            </div>
          </template>
        </el-table-column>
        <template slot="empty">
          <el-empty description="暂无字幕翻译记录" :image-size="80">
            <div class="empty-actions" style="display: flex; justify-content: center; gap: 12px;">
              <el-button size="small" @click="$root.$emit('open-app-tutorial')">使用教程</el-button>
              <el-button size="small" type="primary" class="empty-create-button" @click="$router.push({ name: 'subtitle-translate-create' })">新建项目</el-button>
            </div>
          </el-empty>
        </template>
      </el-table>
      </div>

      <div class="pagination">
        <el-pagination
          :current-page="currentPage"
          :page-size="pageSize"
          :page-sizes="[10, 20, 50, 100]"
          :total="total"
          layout="prev, pager, next"
          :disabled="loading"
          @current-change="handleCurrentChange"
          @size-change="handleSizeChange"
        />
      </div>

      <SubtitleExportDialog
        :visible="exportDialogVisible"
        :items="exportItems"
        :running="exportRunning"
        :folder-path="exportFolderPath"
        :open-folder-disabled="exportItems.some(item => item.status === 'waiting' || item.status === 'exporting')"
        @stop="stopExport"
        @close="exportDialogVisible = false"
        @open-folder="openExportFolder"
      />
    </div>
  </AppLayout>
</template>

<script>
import AppLayout from '@/components/layout/AppLayout.vue'
import SubtitleExportDialog from '@/components/project/SubtitleExportDialog.vue'
import { MessageBox } from 'element-ui'
import {
  fetchSubtitleRecognizeList,
  updateSubtitleRecognizeInfo,
  deleteSubtitleRecognize,
  retrySubtitleRecognize
} from '@/api/tool'
import { getBizData } from '@/utils/apiResult'

const STATE_LABELS = {
  '-1': { label: '未开始', type: 'pending' },
  0: { label: '进行中', type: 'running' },
  1: { label: '成功', type: 'success' },
  2: { label: '失败', type: 'fail' }
}

export default {
  name: 'QuickSubtitleTranslateView',
  components: { AppLayout, SubtitleExportDialog },
  data() {
    return {
      keyword: '',
      stateFilter: '',
      list: [],
      total: 0,
      currentPage: 1,
      pageSize: 10,
      loading: false,
      errorMessage: '',
      selectedRows: [],
      retryingId: null,
      exportDialogVisible: false,
      exportItems: [],
      exportRunning: false,
      exportFolderPath: '',
      exportFilePaths: [],
      exportController: null,
      searchTimer: null,
      autoRefreshTimer: null
    }
  },
  watch: {
    stateFilter() {
      this.currentPage = 1
      this.loadList()
    }
  },
  created() {
    this.loadList()
    this.startAutoRefresh()
  },
  activated() {
    this.loadList()
    this.startAutoRefresh()
  },
  deactivated() {
    this.stopAutoRefresh()
  },
  beforeDestroy() {
    clearTimeout(this.searchTimer)
    this.stopAutoRefresh()
    this.exportController?.abort()
  },
  methods: {
    startAutoRefresh() {
      this.stopAutoRefresh()
      this.autoRefreshTimer = setInterval(() => {
        if (!this.loading) this.loadList()
      }, 60000)
    },
    stopAutoRefresh() {
      if (this.autoRefreshTimer) {
        clearInterval(this.autoRefreshTimer)
        this.autoRefreshTimer = null
      }
    },
    async loadList() {
      this.loading = true
      this.errorMessage = ''
      try {
        const response = await fetchSubtitleRecognizeList({
          pageOffset: (this.currentPage - 1) * this.pageSize,
          pageLimit: this.pageSize,
          state: this.stateFilter,
          name: this.keyword.trim()
        })
        const result = getBizData(response)
        this.list = Array.isArray(result.list) ? result.list : []
        this.total = Number(result.page?.recordCount ?? result.total ?? this.list.length)
      } catch (error) {
        this.list = []
        this.total = 0
        if (!error.messageShown) this.errorMessage = error.message || '列表加载失败'
      } finally {
        this.loading = false
      }
    },
    handleSearchInput() {
      clearTimeout(this.searchTimer)
      this.searchTimer = setTimeout(() => {
        this.currentPage = 1
        this.loadList()
      }, 300)
    },
    handleCurrentChange(page) {
      this.currentPage = page
      this.loadList()
    },
    handleSizeChange(size) {
      this.pageSize = size
      this.currentPage = 1
      this.loadList()
    },
    stateLabel(state) {
      return STATE_LABELS[String(state)]?.label || '未开始'
    },
    stateClass(state) {
      return STATE_LABELS[String(state)]?.type || 'pending'
    },
    isFailed(row) {
      return String(row?.state) === '2'
    },
    remaining(value) {
      if (!value) return '—'
      const time = Number(value) < 1e12 ? Number(value) * 1000 : Number(value)
      if (!Number.isFinite(time)) return '—'
      const diff = time - Date.now()
      if (diff <= 0) return '已过期'
      const days = Math.floor(diff / 86400000)
      return days >= 1 ? `${days}天` : `${Math.ceil(diff / 3600000)}小时`
    },
    formatType(type) {
      return { 1: '语音识别', 2: '画面识别' }[type] || '—'
    },
    formatDateTime(value) {
      if (!value) return '—'
      const time = Number(value) < 1e12 ? Number(value) * 1000 : Number(value)
      const date = new Date(time)
      if (Number.isNaN(date.getTime())) return '—'
      const pad = n => String(n).padStart(2, '0')
      return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
    },
    exportSubtitle(row) {
      this.startExport([row])
    },
    exportSelected() {
      this.startExport(this.selectedRows)
    },
    subtitleFileName(row, type) {
      const originalName = String(row.name || '未命名').trim()
      const extensionIndex = originalName.lastIndexOf('.')
      const baseName = extensionIndex > 0 ? originalName.slice(0, extensionIndex) : originalName
      const safeName = baseName.replace(/[\\/:*?"<>|]/g, '_').trim() || '未命名'
      return `${safeName}_${row.id}_${type === 'translated' ? '翻译字幕' : '源字幕'}.srt`
    },
    async startExport(rows) {
      if (!rows.length) return
      if (rows.some(row => String(row.state) !== '1')) {
        this.$message.warning('仅状态为成功的任务可以导出，请检查。')
        return
      }
      if (rows.some(row => !row.transSrtUrl && !row.recognizeSrtUrl)) {
        this.$message.warning('选中的任务缺少字幕文件，请检查。')
        return
      }

      this.exportItems = rows.flatMap(row => {
        const items = []
        if (row.transSrtUrl) {
          items.push({
            id: `${row.id}-translated`,
            name: row.name || '未命名',
            typeLabel: '翻译字幕',
            url: row.transSrtUrl,
            fileName: this.subtitleFileName(row, 'translated'),
            status: 'waiting'
          })
        }
        if (row.recognizeSrtUrl) {
          items.push({
            id: `${row.id}-source`,
            name: row.name || '未命名',
            typeLabel: '源字幕',
            url: row.recognizeSrtUrl,
            fileName: this.subtitleFileName(row, 'source'),
            status: 'waiting'
          })
        }
        return items
      })
      this.exportFolderPath = ''
      this.exportFilePaths = []
      this.exportDialogVisible = true
      this.exportRunning = true
      this.exportController = new AbortController()

      try {
        for (const item of this.exportItems) {
          if (this.exportController.signal.aborted) {
            if (item.status === 'waiting') item.status = 'stopped'
            continue
          }
          item.status = 'exporting'
          try {
            const electron = window.electronAPI
            if (!electron?.saveSubtitleFile) throw new Error('当前应用不支持保存字幕文件')
            const saved = await electron.saveSubtitleFile({ fileName: item.fileName, url: item.url })
            this.exportFolderPath = saved.folderPath
            this.exportFilePaths.push(saved.filePath)
            item.status = 'completed'
          } catch (error) {
            if (error.name === 'AbortError') {
              item.status = 'stopped'
              break
            }
            item.status = 'failed'
            item.error = error.message || '导出失败'
            this.$message.error(`${item.name}（${item.typeLabel}）导出失败：${item.error}`)
          }
        }
      } finally {
        this.exportRunning = false
        this.exportController = null
      }
    },
    async stopExport() {
      if (!this.exportRunning) return
      try {
        await this.$confirm('确定要停止导出任务吗？', '停止导出', {
          confirmButtonText: '确定',
          cancelButtonText: '继续导出',
          type: 'warning'
        })
        this.exportController?.abort()
        this.exportItems.forEach(item => {
          if (item.status === 'waiting') item.status = 'stopped'
        })
      } catch (error) {
        if (error !== 'cancel' && error !== 'close') this.$message.error(error.message || '停止导出失败')
      }
    },
    async openExportFolder() {
      try {
        const electron = window.electronAPI
        if (!electron?.openSubtitleFiles) throw new Error('当前应用不支持定位字幕文件')
        const filePaths = this.exportFilePaths.filter(filePath => filePath)
        if (!filePaths.length) throw new Error('暂无已导出的字幕文件')
        await electron.openSubtitleFiles(filePaths)
      } catch (error) {
        this.$message.error(error.message || '无法打开导出目录')
      }
    },

    async retryTask(row) {
      this.retryingId = row.id
      try {
        await retrySubtitleRecognize(row.id)
        this.$message.success('已重新提交任务')
        this.loadList()
      } catch (error) {
        this.$message.error(error.message || '重试失败')
      } finally {
        this.retryingId = null
      }
    },
    async editRemark(row) {
      try {
        const { value } = await MessageBox.prompt('请输入备注内容', '编辑备注', {
          inputValue: row.remark || '',
          inputPlaceholder: '请输入备注',
          confirmButtonText: '保存',
          cancelButtonText: '取消',
          inputValidator: value => value.length <= 200 || '备注不能超过200个字符'
        })
        await updateSubtitleRecognizeInfo({ id: row.id, remark: value })
        this.$set(row, 'remark', value)
        this.$message.success('备注已更新')
      } catch (error) {
        if (error !== 'cancel' && error !== 'close' && !error.messageShown) this.$message.error(error.message || '备注更新失败')
      }
    },
    async deleteRow(row) {
      try {
        await MessageBox.confirm(`确定删除「${row.name || '该记录'}」吗？`, '删除确认', {
          confirmButtonText: '删除',
          cancelButtonText: '取消',
          type: 'warning'
        })
        await deleteSubtitleRecognize(row.id)
        this.$message.success('删除成功')
        if (this.list.length === 1 && this.currentPage > 1) this.currentPage -= 1
        this.loadList()
      } catch (error) {
        if (error !== 'cancel' && error !== 'close' && !error.messageShown) this.$message.error(error.message || '删除失败')
      }
    },
    async deleteSelected() {
      if (!this.selectedRows.length) {
        this.$message.warning('请先选择要删除的记录')
        return
      }
      try {
        await MessageBox.confirm('确定要批量删除选中的内容吗？', '批量删除确认', {
          confirmButtonText: '删除',
          cancelButtonText: '取消',
          type: 'warning'
        })
        const selectedCount = this.selectedRows.length
        for (const row of this.selectedRows) await deleteSubtitleRecognize(row.id)
        this.$message.success('删除成功')
        this.selectedRows = []
        if (this.total - selectedCount <= (this.currentPage - 1) * this.pageSize && this.currentPage > 1) this.currentPage -= 1
        this.loadList()
      } catch (error) {
        if (error !== 'cancel' && error !== 'close' && !error.messageShown) this.$message.error(error.message || '删除失败')
      }
    }
  }
}
</script>

<style scoped lang="scss">
$primary: #f07822;
$border: #e6e8eb;
$muted: #9299a3;

.subtitle-page {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  box-sizing: border-box;
  padding: 22px 24px;
  background: #fff;
}

.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 14px;
  flex-wrap: wrap;
}

.toolbar-left,
.toolbar-right,
.actions,
.name-cell {
  display: flex;
  align-items: center;
}

.toolbar-right { gap: 12px; }
.search-input { width: 240px; }
.add-button {
  border-color: $primary;
  background: $primary;
  color: #fff;

  &:hover,
  &:focus {
    border-color: #ff8f26;
    background: #ff8f26;
    color: #fff;
  }
}
.refresh-button,
.batch-delete-button,
.batch-export-button {
  &:hover,
  &:focus {
    border-color: $primary;
    background-color: transparent;
    color: $primary;
  }

  &.is-disabled,
  &.is-disabled:hover,
  &.is-disabled:focus {
    border-color: #dcdfe6;
    background-color: #f5f7fa;
    color: #c0c4cc;
  }
}
.state-select { width: 128px; }
.error-alert { margin-bottom: 12px; }

.table-frame {
  width: 100%;
  flex: 0 1 auto;
  min-height: 0;
  max-height: 100%;
  overflow: auto;
  border: 1px solid #ebeef5;
  box-sizing: border-box;
}

.data-table {
  width: 100%;
  color: #333;
  font-size: 13px;
}

.data-table ::v-deep th {
  background: #f5f6f8;
  color: #50545a;
  font-weight: 500;
}

.data-table ::v-deep td,
.data-table ::v-deep th {
  padding: 10px 0;
  border-right: 0;
}

.data-table ::v-deep .el-table,
.data-table ::v-deep .el-table--border,
.data-table ::v-deep .el-table--group {
  border: 0;
}

.data-table ::v-deep .el-table--border::after,
.data-table ::v-deep .el-table--group::after,
.data-table ::v-deep .el-table::before {
  display: none;
}
.data-table ::v-deep .cell { line-height: 22px; }
.data-table ::v-deep .el-checkbox__input.is-checked .el-checkbox__inner,
.data-table ::v-deep .el-checkbox__input.is-indeterminate .el-checkbox__inner {
  border-color: $primary;
  background-color: $primary;
}
.data-table ::v-deep .el-checkbox__input.is-checked + .el-checkbox__label {
  color: $primary;
}
.data-table ::v-deep .el-checkbox__input.is-focus .el-checkbox__inner,
.data-table ::v-deep .el-checkbox__inner:hover {
  border-color: $primary;
}
.name-cell { gap: 10px; min-width: 0; }
.thumbnail {
  width: 42px;
  height: 32px;
  flex: 0 0 42px;
  object-fit: cover;
  border-radius: 2px;
  background: #f0f1f2;
}
.thumbnail-empty {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #aab0b8;
}
.ellipsis { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.expire-header {
  display: inline-flex;
  align-items: center;
  gap: 3px;
}
.expire-tip-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 15px;
  height: 15px;
  border-radius: 50%;
  background: #e2e2e2;
  color: #666;
  font-size: 11px;
  font-style: normal;
  font-weight: 600;
  line-height: 1;
  cursor: pointer;
}
.state-text { white-space: nowrap; }
.retry-button {
  margin-left: 6px;
  padding: 0;
  color: $primary;
}
.pending { color: #767d86; }
.running { color: #e6a23c; }
.success { color: #42a66a; }
.fail { color: #df5b58; }
.actions { justify-content: center; gap: 12px; }
.actions ::v-deep .el-button--text { color: $primary; }
.more-button { color: #444 !important; font-size: 19px; letter-spacing: 1px; padding: 4px; }
.muted { color: #aab0b8; }
.pagination {
  position: sticky;
  bottom: -22px;
  z-index: 5;
  display: flex;
  flex: 0 0 auto;
  justify-content: center;
  margin-top: auto;
  margin-left: -24px;
  margin-right: -24px;
  padding: 16px 0 8px;
  background: #fff;
  //box-shadow: 0 -6px 12px rgba(0, 0, 0, .04);
}
.pagination ::v-deep .el-pagination {
  margin-top: 4px;
}

.pagination ::v-deep .el-pagination .el-pager li {
  color: #333;
}

.pagination ::v-deep .el-pagination .el-pager li.active {
  background: $primary;
  color: #fff;
}

.pagination ::v-deep .el-pagination .el-pager li:hover,
.pagination ::v-deep .el-pagination .btn-prev:hover,
.pagination ::v-deep .el-pagination .btn-next:hover {
  color: $primary;
  border-color: $primary;
}

.pagination ::v-deep .el-pagination .btn-prev,
.pagination ::v-deep .el-pagination .btn-next {
  color: #333;
}

@media (max-width: 760px) {
  .subtitle-page { padding: 16px 12px; }
  .toolbar { align-items: flex-start; }
  .toolbar-right { width: 100%; flex-wrap: wrap; }
  .search-input { flex: 1; min-width: 160px; }
  .data-table { min-width: 980px; }
}
</style>

<style lang="scss">
.subtitle-action-popover { min-width: 110px; padding: 6px 0; }
.subtitle-action-popover .popover-actions { display: flex; flex-direction: column; }
.subtitle-action-popover .popover-actions button {
  padding: 9px 14px;
  border: 0;
  background: transparent;
  text-align: left;
  cursor: pointer;
}
.subtitle-action-popover .popover-actions button:hover { background: #f5f7fa; color: #f07822; }
.subtitle-action-popover .popover-actions button.danger:hover { color: #f56c6c; }
</style>
