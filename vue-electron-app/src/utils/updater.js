import Vue from 'vue'
import { Message } from 'element-ui'
import UpdateDialog from '@/components/common/UpdateDialog.vue'
import { fetchAppUpdate } from '@/api/version'
import store from '@/store'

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

function toBoolean(value) {
  if (typeof value === 'string') {
    const text = value.trim().toLowerCase()
    return text === 'true' || text === '1'
  }
  return Boolean(value)
}

function normalizeUpdate(payload, currentVersion, runtime) {
  const data = payload && typeof payload === 'object' ? payload : {}
  const latestVersion = String(data.latestVersion || '').trim()
  // 不依赖服务端 hasUpdate 字段，完全按版本号判断是否需要更新
  const hasUpdate = Boolean(latestVersion && compareVersion(latestVersion, currentVersion) > 0)
  return {
    hasUpdate,
    latestVersion,
    // 更新包信息（下载地址 / 文件名 / 大小 / 安装方式）在点击更新时通过 GetDownloadUrl 获取
    uuid: String(data.uuid || '').trim(),
    // forceUpdate 为 true 时弹窗不显示关闭按钮和「稍后再说」，强制用户完成更新
    forceUpdate: toBoolean(data.forceUpdate),
    releaseDate: String(data.releaseDate || ''),
    releaseNotes: data.releaseNotes || '',
    platform: runtime.platform,
    arch: runtime.arch || 'x64',
    // 服务端未下发安装方式时按平台兜底：Windows 静默安装，macOS 自动替换安装
    installMode: runtime.platform === 'win32' ? 'silent' : 'open'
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

  const token = store.getters.token
  if (!token) {
    // 更新检查接口需要登录态：启动时的静默检查直接跳过，登录后再触发
    if (manual) Message.warning('请先登录后再检查更新')
    return
  }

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
        token,
        version: runtime.version,
        platform: runtime.platform,
        arch: runtime.arch || 'x64'
      }),
      REQUEST_TIMEOUT
    )
    const update = normalizeUpdate(payload, runtime.version, runtime)
    update.token = token
    if (!update.hasUpdate) {
      if (manual) Message.success(`当前已是最新版本 V${runtime.version}`)
      return
    }
    if (!update.uuid) {
      // 缺少 uuid 时无法向后端换取下载地址
      if (manual) Message.error('检查更新失败，请稍后重试')
      else console.warn('[更新] 服务端未返回 uuid，无法下载更新包')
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

export function resetAutoUpdateCheck() {
  autoChecked = false
}

export function getCurrentVersion() {
  const api = getApi()
  if (!api?.getVersion) return Promise.resolve('')
  return api.getVersion().catch(() => '')
}
