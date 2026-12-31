<template>
  <AppLayout>
    <div class="erase-page">
      <div class="toolbar">
        <div class="toolbar-left">
          <el-button size="small" :disabled="!selectedRows.length" @click="deleteSelected">批量删除</el-button>
          <el-button size="small" :disabled="!selectedRows.length" @click="exportSelected">批量导出</el-button>
        </div>
        <div class="toolbar-right">
          <el-input v-model="keyword" clearable size="small" placeholder="输入名称查找" prefix-icon="el-icon-search"
                    class="search-input" @input="handleSearchInput" @clear="loadList" />
          <el-select v-model="stateFilter" size="small" class="state-select" placeholder="全部状态">
            <el-option label="全部状态" value="" />
            <el-option label="进行中" value="0" />
            <el-option label="成功" value="1" />
            <el-option label="失败" value="2" />
          </el-select>
          <el-button size="small" :loading="loading" @click="loadList">刷新</el-button>
          <el-button size="small" class="add-button" @click="$router.push({ name: 'subtitle-erase-create' })">新增</el-button>
        </div>
      </div>

      <el-alert v-if="errorMessage" :title="errorMessage" type="error" show-icon :closable="false" class="error-alert">
        <el-button type="text" @click="loadList">重新加载</el-button>
      </el-alert>

      <div class="table-frame">
        <el-table v-loading="loading" :data="list" size="small" class="data-table" @selection-change="selectedRows = $event">
          <el-table-column type="selection" width="48" align="center" />
          <el-table-column label="名称" min-width="190">
            <template #default="scope">
              <div class="name-cell">
                <img v-if="scope.row.thumbUrl" :src="scope.row.thumbUrl" :alt="scope.row.name" class="thumbnail" />
                <span v-else class="thumbnail thumbnail-empty"><i class="el-icon-video-camera" /></span>
                <span class="ellipsis">{{ scope.row.name || '未命名' }}</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="类型" min-width="150" align="center">
            <template #default="scope">{{ formatType(scope.row.type) }}</template>
          </el-table-column>
          <el-table-column label="状态" min-width="125" align="center">
            <template #default="scope">
              <el-tooltip v-if="isFailed(scope.row)" :content="scope.row.error || '任务处理失败'" placement="top">
                <span :class="['state-text', stateClass(scope.row.state)]">{{ stateLabel(scope.row.state) }} <i class="el-icon-warning-outline" /></span>
              </el-tooltip>
              <span v-else :class="['state-text', stateClass(scope.row.state)]">{{ stateLabel(scope.row.state) }}</span>
              <el-button v-if="isFailed(scope.row)" type="text" class="retry-button" :loading="retryingId === scope.row.id" @click.stop="retryTask(scope.row)">重试</el-button>
            </template>
          </el-table-column>
          <el-table-column min-width="145" align="center">
            <template #header>
              <span>有效期剩余</span>
              <el-tooltip content="每个素材创建后7天内有效，过期会自动删除，请在过期前下载内容。" placement="top">
                <i class="el-icon-info expiry-info" />
              </el-tooltip>
            </template>
            <template #default="scope">{{ remaining(scope.row.expireTime) }}</template>
          </el-table-column>
          <el-table-column label="备注" min-width="120" show-overflow-tooltip>
            <template #default="scope">{{ scope.row.remark || '—' }}</template>
          </el-table-column>
          <el-table-column label="创建时间" min-width="145" align="center">
            <template #default="scope">{{ formatDateTime(scope.row.createTime) }}</template>
          </el-table-column>
          <el-table-column label="操作" width="125" align="center">
            <template #default="scope">
              <div class="actions">
                <el-button v-if="scope.row.eraseVideoUrl && String(scope.row.state) === '1'" type="text" @click="exportRow(scope.row)">导出</el-button>
                <span v-else class="muted">—</span>
                <el-popover placement="bottom-end" width="120" trigger="click" popper-class="erase-action-popover">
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
            <el-empty description="暂无字幕与水印擦除记录" :image-size="80">
              <div class="empty-actions" style="display: flex; justify-content: center; gap: 12px;">
                <el-button size="small" @click="$root.$emit('open-app-tutorial')">使用教程</el-button>
                <el-button size="small" type="primary" class="empty-create-button" @click="$router.push({ name: 'subtitle-erase-create' })">新建项目</el-button>
              </div>
            </el-empty>
          </template>
        </el-table>
      </div>

      <div class="pagination">
        <el-pagination :current-page="currentPage" :page-size="pageSize" :page-sizes="[10, 20, 50, 100]" :total="total"
                       layout="prev, pager, next" :disabled="loading" @current-change="handleCurrentChange" @size-change="handleSizeChange" />
      </div>

      <SubtitleExportDialog
        content-label="视频"
        type-column-label="文件类型"
        :visible="exportDialogVisible"
        :items="exportItems"
        :running="exportRunning"
        :folder-path="exportFolderPath"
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
import { fetchSubtitleEraseList, updateSubtitleEraseInfo, deleteSubtitleErase, retrySubtitleErase } from '@/api/tool'
import { getBizData } from '@/utils/apiResult'

const STATE_LABELS = {
  '-1': { label: '未开始', type: 'pending' },
  0: { label: '进行中', type: 'running' },
  1: { label: '成功', type: 'success' },
  2: { label: '失败', type: 'fail' }
}

export default {
  name: 'SubtitleEraseView',
  components: { AppLayout, SubtitleExportDialog },
  data() {
    return {
      keyword: '', stateFilter: '', list: [], total: 0, currentPage: 1, pageSize: 10,
      loading: false, errorMessage: '', selectedRows: [], retryingId: null, searchTimer: null,
      exportDialogVisible: false,
      exportItems: [],
      exportRunning: false,
      exportFolderPath: '',
      exportFilePaths: [],
      exportController: null,
      autoRefreshTimer: null
    }
  },
  watch: { stateFilter() { this.currentPage = 1; this.loadList() } },
  created() { this.loadList(); this.startAutoRefresh() },
  activated() { this.loadList(); this.startAutoRefresh() },
  deactivated() { this.stopAutoRefresh() },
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
        const result = getBizData(await fetchSubtitleEraseList({ pageOffset: (this.currentPage - 1) * this.pageSize, pageLimit: this.pageSize, state: this.stateFilter, name: this.keyword.trim() }))
        this.list = Array.isArray(result.list) ? result.list : []
        this.total = Number(result.page?.recordCount ?? result.total ?? this.list.length)
      } catch (error) {
        this.list = []; this.total = 0
        if (!error.messageShown) this.errorMessage = error.message || '列表加载失败'
      } finally { this.loading = false }
    },
    handleSearchInput() { clearTimeout(this.searchTimer); this.searchTimer = setTimeout(() => { this.currentPage = 1; this.loadList() }, 300) },
    handleCurrentChange(page) { this.currentPage = page; this.loadList() },
    handleSizeChange(size) { this.pageSize = size; this.currentPage = 1; this.loadList() },
    stateLabel(state) { return STATE_LABELS[String(state)]?.label || '未开始' },
    stateClass(state) { return STATE_LABELS[String(state)]?.type || 'pending' },
    isFailed(row) { return String(row?.state) === '2' },
    formatType(type) { return { 1: '高级版-Subtitle', 2: '高级版-Text', 3: '标准版' }[type] || '—' },
    remaining(value) {
      if (!value) return '—'
      const time = Number(value) < 1e12 ? Number(value) * 1000 : Number(value)
      const diff = time - Date.now()
      if (!Number.isFinite(time)) return '—'
      if (diff <= 0) return '已过期'
      const days = Math.floor(diff / 86400000)
      return days >= 1 ? `${days}天` : `${Math.ceil(diff / 3600000)}小时`
    },
    formatDateTime(value) {
      if (!value) return '—'
      const date = new Date(Number(value) < 1e12 ? Number(value) * 1000 : value)
      if (Number.isNaN(date.getTime())) return '—'
      const pad = n => String(n).padStart(2, '0')
      return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
    },
    exportRow(row) { this.exportRows([row]) },
    exportSelected() { this.exportRows(this.selectedRows) },
    videoFileName(row) {
      const originalName = String(row.name || '未命名').trim()
      const extensionMatch = originalName.match(/\.([a-zA-Z0-9]{1,10})$/)
      let extension = extensionMatch?.[1] || ''
      if (!extension) {
        try {
          extension = new URL(row.eraseVideoUrl).pathname.match(/\.([a-zA-Z0-9]{1,10})$/)?.[1] || ''
        } catch (error) {
          extension = ''
        }
      }
      const baseName = extensionMatch ? originalName.slice(0, -extensionMatch[0].length) : originalName
      const safeName = baseName.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').trim() || '未命名'
      const safeId = String(row.id).replace(/[^\w.-]/g, '_')
      return `${safeName}_${safeId}_擦除后.${extension || 'mp4'}`
    },
    async exportRows(rows) {
      if (this.exportRunning) {
        this.exportDialogVisible = true
        return
      }
      if (!rows.length) return
      if (rows.some(row => String(row.state) !== '1' || !row.eraseVideoUrl)) {
        this.$message.warning('仅状态为成功且存在视频文件的任务可以导出，请检查。')
        return
      }
      this.exportItems = rows.map(row => ({
        id: row.id,
        name: row.name || '未命名',
        typeLabel: '擦除后视频',
        url: row.eraseVideoUrl,
        fileName: this.videoFileName(row),
        status: 'waiting',
        error: ''
      }))
      this.exportFolderPath = ''
      this.exportFilePaths = []
      this.exportDialogVisible = true
      this.exportRunning = true
      const controller = new AbortController()
      this.exportController = controller
      try {
        for (const item of this.exportItems) {
          if (controller.signal.aborted) {
            item.status = 'stopped'
            continue
          }
          item.status = 'exporting'
          try {
            const electron = window.electronAPI
            if (!electron?.saveEraseVideo) throw new Error('当前应用不支持保存擦除视频，请重启应用后重试')
            const saved = await electron.saveEraseVideo({ fileName: item.fileName, url: item.url })
            this.exportFolderPath = saved.folderPath
            this.exportFilePaths.push(saved.filePath)
            item.status = 'completed'
          } catch (error) {
            item.status = 'failed'
            item.error = error.message || '导出失败'
            this.$message.error(`${item.name}导出失败：${item.error}`)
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
        await this.$confirm('确定要停止导出任务吗？当前文件下载完成后将停止后续导出。', '停止导出', {
          confirmButtonText: '确定', cancelButtonText: '继续导出', type: 'warning'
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
        if (!electron?.openSubtitleFiles) throw new Error('当前应用不支持定位导出文件')
        const filePaths = this.exportFilePaths.filter(Boolean)
        if (!filePaths.length) throw new Error('暂无已导出的视频文件')
        await electron.openSubtitleFiles(filePaths)
      } catch (error) {
        this.$message.error(error.message || '无法打开导出目录')
      }
    },
    async retryTask(row) {
      this.retryingId = row.id
      try { await retrySubtitleErase(row.id); this.$message.success('已重新提交任务'); this.loadList() } catch (error) { this.$message.error(error.message || '重试失败') } finally { this.retryingId = null }
    },
    async editRemark(row) {
      try {
        const { value } = await MessageBox.prompt('请输入备注内容', '编辑备注', { inputValue: row.remark || '', inputPlaceholder: '请输入备注', confirmButtonText: '保存', cancelButtonText: '取消', inputValidator: value => value.length <= 200 || '备注不能超过200个字符' })
        await updateSubtitleEraseInfo({ id: row.id, remark: value }); this.$set(row, 'remark', value); this.$message.success('备注已更新')
      } catch (error) { if (error !== 'cancel' && error !== 'close' && !error.messageShown) this.$message.error(error.message || '备注更新失败') }
    },
    async deleteRow(row) {
      try {
        await MessageBox.confirm(`确定删除「${row.name || '该记录'}」吗？`, '删除确认', { confirmButtonText: '删除', cancelButtonText: '取消', type: 'warning' })
        await deleteSubtitleErase(row.id); this.$message.success('删除成功'); if (this.list.length === 1 && this.currentPage > 1) this.currentPage -= 1; this.loadList()
      } catch (error) { if (error !== 'cancel' && error !== 'close' && !error.messageShown) this.$message.error(error.message || '删除失败') }
    },
    async deleteSelected() {
      if (!this.selectedRows.length) return this.$message.warning('请先选择要删除的记录')
      try {
        await MessageBox.confirm('确定要批量删除选中的内容吗？', '批量删除确认', { confirmButtonText: '删除', cancelButtonText: '取消', type: 'warning' })
        const count = this.selectedRows.length
        for (const row of this.selectedRows) await deleteSubtitleErase(row.id)
        this.$message.success('删除成功'); this.selectedRows = []
        if (this.total - count <= (this.currentPage - 1) * this.pageSize && this.currentPage > 1) this.currentPage -= 1
        this.loadList()
      } catch (error) { if (error !== 'cancel' && error !== 'close' && !error.messageShown) this.$message.error(error.message || '删除失败') }
    }
  }
}
</script>

<style scoped lang="scss">
$primary: #f07822;
.erase-page { display: flex; flex-direction: column; height: 100%; min-height: 0; box-sizing: border-box; padding: 22px 24px; background: #fff; }
.toolbar, .toolbar-left, .toolbar-right, .actions, .name-cell { display: flex; align-items: center; }
.toolbar { justify-content: space-between; gap: 16px; margin-bottom: 14px; flex-wrap: wrap; }
.toolbar-right { gap: 12px; } .search-input { width: 240px; } .state-select { width: 128px; }
.add-button { border-color: $primary; background: $primary; color: #fff; } .add-button:hover { border-color: #ff8f26; background: #ff8f26; color: #fff; }
.toolbar-left ::v-deep .el-button:hover, .toolbar-right ::v-deep .el-button:hover { border-color: $primary; color: $primary; }
.toolbar-right .add-button:hover { color: #fff; } .error-alert { margin-bottom: 12px; }
.table-frame { width: 100%; flex: 0 1 auto; max-height: 100%; overflow: auto; border: 1px solid #ebeef5; }
.data-table { width: 100%; color: #333; font-size: 13px; } .data-table ::v-deep th { background: #f5f6f8; color: #50545a; font-weight: 500; }
.data-table ::v-deep td, .data-table ::v-deep th { padding: 10px 0; border-right: 0; } .data-table ::v-deep .cell { line-height: 22px; }
.data-table ::v-deep .el-table::before { display: none; } .data-table ::v-deep .el-checkbox__input.is-checked .el-checkbox__inner { border-color: $primary; background: $primary; }
.name-cell { gap: 10px; min-width: 0; } .thumbnail { width: 42px; height: 32px; flex: 0 0 42px; object-fit: cover; border-radius: 2px; background: #f0f1f2; }
.thumbnail-empty { display: inline-flex; align-items: center; justify-content: center; color: #aab0b8; } .ellipsis { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.expiry-info { margin-left: 5px; color: #909399; cursor: help; } .state-text { white-space: nowrap; } .retry-button { margin-left: 6px; padding: 0; color: $primary; } .pending { color: #767d86; } .running { color: #e6a23c; } .success { color: #42a66a; } .fail { color: #df5b58; }
.actions { justify-content: center; gap: 12px; } .actions ::v-deep .el-button--text { color: $primary; } .more-button { color: #444 !important; font-size: 19px; letter-spacing: 1px; padding: 4px; } .muted { color: #aab0b8; }
.pagination { display: flex; flex: 0 0 auto; justify-content: center; margin: auto -24px -22px; padding: 16px 0 8px; background: #fff; } .pagination ::v-deep .el-pager li.active { background: $primary; color: #fff; }
@media (max-width: 760px) { .erase-page { padding: 16px 12px; } .toolbar { align-items: flex-start; } .toolbar-right { width: 100%; flex-wrap: wrap; } .search-input { flex: 1; min-width: 160px; } .data-table { min-width: 980px; } }
</style>

<style lang="scss">
.erase-action-popover { min-width: 110px; padding: 6px 0; } .erase-action-popover .popover-actions { display: flex; flex-direction: column; }
.erase-action-popover .popover-actions button { padding: 9px 14px; border: 0; background: transparent; text-align: left; cursor: pointer; }
.erase-action-popover .popover-actions button:hover { background: #f5f7fa; color: #f07822; } .erase-action-popover .popover-actions button.danger:hover { color: #f56c6c; }
</style>
