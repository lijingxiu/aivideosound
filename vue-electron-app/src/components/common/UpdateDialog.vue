<template>
  <div class="update-mask" role="dialog" aria-modal="true">
    <div class="update-card">
      <header class="update-head">
        <span class="update-head__icon">
          <AppIcon name="arrow-down" :size="18" color="#fff" />
        </span>
        <div class="update-head__text">
          <h3>
            发现新版本
            <em>V{{ update.latestVersion }}</em>
          </h3>
          <p>当前版本 V{{ currentVersion }}<span v-if="sizeText"> · 更新包 {{ sizeText }}</span></p>
        </div>
        <button v-if="!force" type="button" class="update-close" aria-label="关闭" @click="handleClose">×</button>
      </header>

      <p v-if="force" class="update-force-tip">
        当前版本已停止维护，请完成更新后继续使用
      </p>

      <section class="update-notes">
        <h4>更新内容</h4>
        <ul v-if="notes.length">
          <li v-for="(note, index) in notes" :key="index">{{ note }}</li>
        </ul>
        <p v-else class="update-notes__empty">本次更新包含体验优化与问题修复</p>
      </section>

      <div v-if="status === 'downloading'" class="update-progress">
        <div class="update-progress__bar">
          <span :style="{ width: percent + '%' }"></span>
        </div>
        <p class="update-progress__text">{{ progressText }}</p>
      </div>

      <p v-if="error" class="update-error">{{ error }}</p>

      <p v-if="status === 'downloaded'" class="update-tip">
        {{ tipText }}
      </p>

      <footer class="update-actions">
        <button
          v-if="!force"
          type="button"
          class="update-btn update-btn--ghost"
          :disabled="busy"
          @click="handleClose"
        >
          稍后再说
        </button>
        <button
          type="button"
          class="update-btn update-btn--primary"
          :disabled="busy"
          @click="handlePrimary"
        >
          {{ btnText }}
        </button>
      </footer>
    </div>
  </div>
</template>

<script>
import AppIcon from '@/components/common/AppIcon.vue'
import { fetchUpdateDownloadUrl } from '@/api/version'

function normalizeInstallMode(value) {
  const mode = String(value || '').trim().toLowerCase()
  return mode === 'silent' || mode === 'open' ? mode : ''
}

export default {
  name: 'UpdateDialog',
  components: { AppIcon },
  props: {
    update: { type: Object, required: true },
    currentVersion: { type: String, default: '' }
  },
  data() {
    return {
      status: 'idle',
      percent: 0,
      received: 0,
      total: 0,
      // GetDownloadUrl 返回的文件名 / 大小（KB）/ 安装方式
      fileName: '',
      packageSize: 0,
      installMode: '',
      error: '',
      disposeProgress: null
    }
  },
  computed: {
    force() {
      return Boolean(this.update.forceUpdate)
    },
    downloading() {
      return this.status === 'downloading'
    },
    preparing() {
      return this.status === 'preparing'
    },
    busy() {
      return this.downloading || this.preparing
    },
    downloaded() {
      return this.status === 'downloaded'
    },
    notes() {
      const raw = this.update.releaseNotes
      if (Array.isArray(raw)) return raw.filter(Boolean)
      if (typeof raw !== 'string') return []
      return raw.split(/\r?\n/).map(line => line.replace(/^[\s*·-]+/, '').trim()).filter(Boolean)
    },
    sizeText() {
      const size = Number(this.packageSize) || 0
      return size > 0 ? formatSize(size) : ''
    },
    btnText() {
      if (this.preparing) return '准备中…'
      if (this.downloading) return `下载中 ${this.percent}%`
      if (this.error) return '重新下载'
      if (this.downloaded) return this.installing ? '安装中…' : '关闭'
      return '立即更新'
    },
    isMac() {
      return this.update.platform === 'darwin'
    },
    resolvedInstallMode() {
      return this.installMode || this.update.installMode || ''
    },
    installing() {
      if (this.status !== 'downloaded') return false
      return this.resolvedInstallMode === 'silent' || this.isMac
    },
    tipText() {
      if (this.isMac) {
        return '更新包已下载并校验完成，应用即将自动退出、替换旧版本并重新打开，请稍候…'
      }
      if (this.installing) {
        return '更新包已校验完成，正在静默安装并自动重启应用，请稍候…'
      }
      return '安装程序已启动，应用即将退出，安装完成后重新打开即可。'
    },
    progressText() {
      if (this.downloaded) return '下载完成'
      const receivedText = formatSize(this.received)
      if (this.total > 0) return `${this.percent}%（${receivedText} / ${formatSize(this.total)}）`
      return receivedText
    }
  },
  mounted() {
    const api = window.electronAPI
    if (api?.onUpdateProgress) {
      this.disposeProgress = api.onUpdateProgress(this.handleProgress)
    }
    this.escHandler = event => {
      if (event.key === 'Escape') {
        if (this.busy || this.installing || this.force) return
        this.handleClose()
      }
    }
    window.addEventListener('keydown', this.escHandler)
  },
  beforeDestroy() {
    if (this.disposeProgress) this.disposeProgress()
    if (this.escHandler) window.removeEventListener('keydown', this.escHandler)
  },
  methods: {
    handleProgress(payload) {
      if (!payload) return
      this.received = Number(payload.received) || 0
      this.total = Number(payload.total) || this.total
      if (Number.isFinite(Number(payload.percent))) {
        this.percent = Math.max(0, Math.min(99, Number(payload.percent)))
      }
    },
    async handlePrimary() {
      if (this.installing || this.busy) return
      if (this.downloaded) {
        this.$emit('close')
        return
      }
      this.error = ''
      await this.startDownload()
    },
    async fetchPackageInfo() {
      const info = await fetchUpdateDownloadUrl({
        token: this.update.token,
        uuid: this.update.uuid
      })
      const downloadUrl = String(info?.downloadUrl || '').trim()
      if (!downloadUrl) throw new Error('未获取到更新包下载地址，请稍后重试')
      // 接口返回的文件大小单位为 KB
      const fileSize = Number(info?.fileSize) > 0 ? Number(info.fileSize) * 1024 : 0
      return {
        downloadUrl,
        fileName: String(info?.fileName || this.fileName || '').trim(),
        fileSize,
        installMode: normalizeInstallMode(info?.installMode)
      }
    },
    async startDownload() {
      const api = window.electronAPI
      if (!api?.downloadAndInstall) {
        this.error = '当前客户端不支持自动下载，请联系客服获取最新版本'
        return
      }
      if (!this.update.uuid) {
        this.error = '版本信息不完整，请重新检查更新'
        return
      }
      this.error = ''
      this.status = 'preparing'
      this.percent = 0
      this.received = 0
      try {
        const pkg = await this.fetchPackageInfo()
        this.fileName = pkg.fileName
        this.packageSize = pkg.fileSize
        this.installMode = pkg.installMode
        // 下载进度以实际响应体的 content-length 为准，size 传 0 避免单位不一致导致校验失败
        this.total = 0
        this.status = 'downloading'
        await api.downloadAndInstall({
          url: pkg.downloadUrl,
          fileName: pkg.fileName,
          size: 0,
          installMode: pkg.installMode || this.update.installMode || ''
        })
        this.percent = 100
        this.status = 'downloaded'
      } catch (error) {
        this.status = 'idle'
        const code = Number(error?.code)
        // 登录态失效时 request 层会清理登录信息并跳转登录页，这里同步关闭更新弹窗避免遮挡
        if (code === 40100 || (code >= 40300 && code <= 40399)) {
          this.$emit('close')
          return
        }
        this.error = error?.message || '下载失败，请检查网络后重试'
      }
    },
    handleClose() {
      if (this.busy || this.installing || this.force) return
      this.$emit('close')
    }
  }
}

function formatSize(bytes) {
  const value = Number(bytes) || 0
  if (value <= 0) return ''
  if (value < 1024) return `${value} B`
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`
  if (value < 1024 * 1024 * 1024) return `${(value / 1024 / 1024).toFixed(1)} MB`
  return `${(value / 1024 / 1024 / 1024).toFixed(2)} GB`
}
</script>

<style scoped lang="scss">
$primary: #ff7a00;
$text: #1f2329;
$text-sub: #4e5969;
$text-muted: #9aa1a9;
$border: #eef0f3;

.update-mask {
  position: fixed;
  inset: 0;
  z-index: 3000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: rgba(16, 24, 40, 0.45);
}

.update-card {
  display: flex;
  flex-direction: column;
  width: 520px;
  max-width: 100%;
  max-height: calc(100vh - 48px);
  padding: 24px 28px 20px;
  box-sizing: border-box;
  overflow: hidden;
  font-family: inherit;
  background: #fff;
  border-radius: 14px;
  box-shadow: 0 24px 60px rgba(16, 24, 40, 0.24);
}

.update-head {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.update-head__icon {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  flex-shrink: 0;
  background: linear-gradient(135deg, #ffa03c, $primary);
  border-radius: 11px;
  box-shadow: 0 8px 18px rgba(255, 122, 0, 0.26);
}

.update-head__text {
  flex: 1;
  min-width: 0;

  h3 {
    display: flex;
    align-items: baseline;
    gap: 8px;
    margin: 0;
    color: $text;
    font-size: 16px;
    font-weight: 600;

    em {
      color: $primary;
      font-size: 14px;
      font-style: normal;
      font-variant-numeric: tabular-nums;
    }
  }

  p {
    margin: 5px 0 0;
    color: $text-muted;
    font-size: 12.5px;
    font-variant-numeric: tabular-nums;
  }
}

.update-close {
  flex-shrink: 0;
  width: 24px;
  height: 24px;
  padding: 0;
  color: #a8afb8;
  font-size: 20px;
  line-height: 22px;
  background: transparent;
  border: 0;
  cursor: pointer;

  &:hover { color: $primary; }
}

.update-force-tip {
  margin: 14px 0 0;
  padding: 9px 12px;
  color: #b25a00;
  font-size: 12.5px;
  line-height: 1.5;
  background: #fff6ec;
  border: 1px solid #ffdcbb;
  border-radius: 9px;
}

.update-notes {
  margin-top: 16px;
  padding: 14px 16px;
  overflow-y: auto;
  background: #fcfcfd;
  border: 1px solid $border;
  border-radius: 11px;

  h4 {
    margin: 0 0 8px;
    color: $text-sub;
    font-size: 12.5px;
    font-weight: 600;
  }

  ul {
    margin: 0;
    padding-left: 16px;
  }

  li {
    color: #5b636d;
    font-size: 12.5px;
    line-height: 1.75;
    word-break: break-word;
  }
}

.update-notes__empty {
  margin: 0;
  color: $text-muted;
  font-size: 12.5px;
}

.update-progress {
  margin-top: 16px;
}

.update-progress__bar {
  height: 6px;
  overflow: hidden;
  background: #f0f1f3;
  border-radius: 999px;

  span {
    display: block;
    height: 100%;
    background: linear-gradient(90deg, #ffa03c, $primary);
    border-radius: 999px;
    transition: width 0.25s ease;
  }
}

.update-progress__text {
  margin: 8px 0 0;
  color: $text-muted;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.update-error {
  margin: 14px 0 0;
  padding: 9px 12px;
  color: #d92d20;
  font-size: 12.5px;
  line-height: 1.5;
  word-break: break-word;
  background: #fff4f3;
  border: 1px solid #fbd9d6;
  border-radius: 9px;
}

.update-tip {
  margin: 14px 0 0;
  padding: 9px 12px;
  color: #1f2329;
  font-size: 12.5px;
  line-height: 1.5;
  background: #fcfcfd;
  border: 1px solid $border;
  border-radius: 9px;
}

.update-actions {
  display: flex;
  gap: 12px;
  margin-top: 20px;

  button {
    flex: 1;
    height: 40px;
    font-family: inherit;
    font-size: 13.5px;
    border-radius: 9px;
    cursor: pointer;
    transition: all 0.16s;

    &:disabled { cursor: not-allowed; opacity: 0.6; }
    &:active:not(:disabled) { transform: translateY(1px); }
  }
}

.update-btn--ghost {
  color: $text-sub;
  background: #fff;
  border: 1px solid #dfe3e8;

  &:hover:not(:disabled) {
    color: $primary;
    border-color: #ffc899;
  }
}

.update-btn--primary {
  color: #fff;
  background: $primary;
  border: 1px solid $primary;

  &:hover:not(:disabled) { background: #e86e00; }
}
</style>
