import Vue from 'vue'
import { Message } from 'element-ui'
import UpdateDialog from '@/components/common/UpdateDialog.vue'
import { fetchAppUpdate } from '@/api/version'

const REQUEST_TIMEOUT = 15000

let checking = false
let autoChecked = false
let dialogVm = null

function getApi() {
  return window.electronAPI || null
}

function parseVersion(value) {
  return String(value || '').trim().replace(/^v/i, '').split('.').map(part => {
    const matched = /^\d+/.exec(part)
    return matched ? Number(matched[0]) : 0
  })
}

// 只比较数字段，1.0.10 > 1.0.9；缺失段按 0 处理
export function compareVersion(a, b) {
  const left = parseVersion(a)
  const right = parseVersion(b)
  const length = Math.max(left.length, right.length)
  for (let i = 0; i < length; i += 1) {
    const diff = (left[i] || 0) - (right[i] || 0)
    if (diff !== 0) return diff > 0 ? 1 : -1
  }
  return 0
}

function withTimeout(promise, timeout) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('检查更新超时，请稍后重试')), timeout)
    promise.then(
      value => {
        clearTimeout(timer)
        resolve(value)
      },
      error => {
        clearTimeout(timer)
        reject(error)
      }
    )
  })
}

async function getRuntimeInfo() {
  const api = getApi()
  if (!api?.getUpdateRuntime) return null
  try {
    return await api.getUpdateRuntime()
  } catch (error) {
    console.warn('[更新] 读取客户端信息失败:', error)
    return null
  }
}

function normalizeInstallMode(value) {
  const mode = String(value || '').trim().toLowerCase()
  return mode === 'silent' || mode === 'open' ? mode : ''
}

function normalizeUpdate(payload, currentVersion) {
  const data = payload && typeof payload === 'object' ? payload : {}
  const latestVersion = String(data.latestVersion || '').trim()
  const downloadUrl = String(data.downloadUrl || '').trim()
  return {
    hasUpdate: Boolean(latestVersion && downloadUrl && compareVersion(latestVersion, currentVersion) > 0),
    latestVersion,
    downloadUrl,
    fileName: String(data.fileName || '').trim(),
    fileSize: Number(data.fileSize) || 0,
    // 服务端下发的安装方式：silent（Windows 静默安装）/ open（macOS 打开 dmg 手动安装）
    installMode: normalizeInstallMode(data.installMode),
    forceUpdate: Boolean(data.forceUpdate),
    releaseDate: String(data.releaseDate || ''),
    releaseNotes: data.releaseNotes || ''
  }
}

function destroyDialog() {
  if (!dialogVm) return
  const vm = dialogVm
  dialogVm = null
  try {
    vm.$destroy()
    if (vm.$el && vm.$el.parentNode) vm.$el.parentNode.removeChild(vm.$el)
  } catch (error) {
    console.warn('[更新] 关闭更新弹窗失败:', error)
  }
}

function openDialog(update, currentVersion) {
  if (dialogVm) return
  const mountPoint = document.createElement('div')
  const vm = new Vue({
    render(h) {
      return h(UpdateDialog, {
        props: { update, currentVersion },
        on: { close: () => destroyDialog() }
      })
    }
  })
  vm.$mount(mountPoint)
  document.body.appendChild(vm.$el)
  dialogVm = vm
}

/**
 * 检查并处理更新。
 * 自动检查（启动时）每次运行只执行一次；手动检查（菜单/设置页）总是请求并给出明确提示。
 * @param {Object} options
 * @param {boolean} options.manual 手动触发
 */
export async function checkForUpdate({ manual = false } = {}) {
  const api = getApi()
  if (!api?.getUpdateRuntime || !api?.downloadAndInstall) {
    if (manual) Message.warning('当前环境不支持检查更新，请在客户端内使用')
    return
  }
  if (checking) return
  if (!manual && autoChecked) return

  checking = true
  if (!manual) autoChecked = true
  try {
    const runtime = await getRuntimeInfo()
    if (!runtime?.version) {
      if (manual) Message.warning('无法获取当前客户端版本，请稍后重试')
      return
    }

    const payload = await withTimeout(
      fetchAppUpdate({
        platform: runtime.platform,
        arch: runtime.arch,
        version: runtime.version
      }),
      REQUEST_TIMEOUT
    )

    const update = normalizeUpdate(payload, runtime.version)
    if (update.hasUpdate && !update.installMode) {
      // 服务端未下发安装方式时按平台兜底：Windows 静默安装，macOS 自动替换安装
      update.installMode = runtime.platform === 'win32' ? 'silent' : 'open'
    }
    update.platform = runtime.platform
    if (!update.hasUpdate) {
      if (manual) Message.success(`当前已是最新版本 V${runtime.version}`)
      return
    }
    openDialog(update, runtime.version)
  } catch (error) {
    if (manual) {
      Message.error(error?.message || '检查更新失败，请稍后重试')
    } else {
      console.warn('[更新] 启动检查失败:', error?.message || error)
    }
  } finally {
    checking = false
  }
}

export function getCurrentVersion() {
  const api = getApi()
  if (!api?.getVersion) return Promise.resolve('')
  return api.getVersion().catch(() => '')
}
