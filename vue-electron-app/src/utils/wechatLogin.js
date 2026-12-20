import { WECHAT_REDIRECT_URI } from '@/config'

const WX_LOGIN_SCRIPT = 'https://res.wx.qq.com/connect/zh_CN/htmledition/js/wxLogin.js'
const POLL_INTERVAL_MS = 600

let loadingPromise = null

export function loadWxLoginScript() {
  if (window.WxLogin) {
    return Promise.resolve()
  }

  if (loadingPromise) {
    return loadingPromise
  }

  loadingPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${WX_LOGIN_SCRIPT}"]`)
    if (existing) {
      existing.addEventListener('load', () => resolve())
      existing.addEventListener('error', () => reject(new Error('微信登录脚本加载失败，请检查网络')))
      return
    }

    const script = document.createElement('script')
    script.src = WX_LOGIN_SCRIPT
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => reject(new Error('微信登录脚本加载失败，请检查网络'))
    document.body.appendChild(script)
  })

  return loadingPromise
}

// 微信回调地址：优先取环境变量配置（需与开放平台授权回调域一致）。
// 浏览器环境下可退化为当前页面地址，桌面端（file 协议）必须显式配置。
export function getWxRedirectUri() {
  if (WECHAT_REDIRECT_URI) return WECHAT_REDIRECT_URI

  const { protocol, origin, pathname } = window.location
  if (protocol === 'http:' || protocol === 'https:') {
    return `${origin}${pathname}`
  }
  return ''
}

// 登录方式切换使用 out-in 过渡，新面板会在旧面板退场动画结束后才插入 DOM，
// 这里轮询等待容器真正挂载后再渲染二维码，避免误报「容器不存在」。
function waitForContainer(containerId, timeout = 2000) {
  return new Promise((resolve, reject) => {
    const existing = document.getElementById(containerId)
    if (existing) {
      resolve(existing)
      return
    }

    const startAt = Date.now()
    const timer = setInterval(() => {
      const container = document.getElementById(containerId)
      if (container) {
        clearInterval(timer)
        resolve(container)
        return
      }
      if (Date.now() - startAt >= timeout) {
        clearInterval(timer)
        reject(new Error('微信登录容器不存在'))
      }
    }, 30)
  })
}

export async function renderWxLogin({ containerId, appId, scope = 'snsapi_login', redirectUri, state, style = 'white' }) {
  await loadWxLoginScript()

  const container = await waitForContainer(containerId)

  container.innerHTML = ''

  // eslint-disable-next-line no-new
  new window.WxLogin({
    self_redirect: true,
    id: containerId,
    appid: appId,
    scope,
    redirect_uri: encodeURIComponent(redirectUri),
    state,
    style,
    href: ''
  })
}

function parseCallbackUrl(url) {
  if (!url || url.indexOf('code=') === -1) return null
  try {
    const query = url.split('#')[0]
    const search = query.indexOf('?') === -1 ? '' : query.slice(query.indexOf('?') + 1)
    const params = new URLSearchParams(search)
    const code = params.get('code')
    if (!code) return null
    return { code, state: params.get('state') || '' }
  } catch {
    return null
  }
}

/**
 * 等待微信授权回调带回 code。
 * 两条通道互为兜底：
 * 1. 桌面端（Electron）由主进程拦截回调地址跳转，通过 IPC 推送 code / state；
 * 2. 浏览器环境下若回调地址与页面同源，直接轮询 iframe 地址。
 */
export function waitForWxCode({ containerId, state, timeout = 5 * 60 * 1000 }) {
  return new Promise((resolve, reject) => {
    let timer = null
    let timeoutTimer = null
    let disposeIpc = null
    let settled = false

    const cleanup = () => {
      settled = true
      if (timer) clearInterval(timer)
      if (timeoutTimer) clearTimeout(timeoutTimer)
      if (disposeIpc) disposeIpc()
      timer = null
      timeoutTimer = null
      disposeIpc = null
    }

    const succeed = payload => {
      if (settled || !payload || !payload.code) return
      if (state && payload.state && payload.state !== state) {
        cleanup()
        reject(new Error('登录校验失败，请刷新二维码后重试'))
        return
      }
      cleanup()
      resolve({ code: payload.code, state: payload.state || state })
    }

    const readFrame = () => {
      const container = document.getElementById(containerId)
      const iframe = container && container.querySelector('iframe')
      if (!iframe) return
      try {
        succeed(parseCallbackUrl(iframe.contentWindow.location.href))
      } catch {
        // 跨域时无法读取 iframe 地址，交由主进程通道处理
      }
    }

    const api = window.electronAPI
    if (api && api.onWechatLoginCode) {
      disposeIpc = api.onWechatLoginCode(succeed)
    }

    timer = setInterval(readFrame, POLL_INTERVAL_MS)
    timeoutTimer = setTimeout(() => {
      if (settled) return
      cleanup()
      reject(new Error('二维码已过期，请刷新后重试'))
    }, timeout)
  })
}

export function clearWxLoginContainer(containerId) {
  const container = document.getElementById(containerId)
  if (container) {
    container.innerHTML = ''
  }
}
