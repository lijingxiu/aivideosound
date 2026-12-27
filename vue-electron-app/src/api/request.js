import { API_BASE_URL } from '@/config'
import { Message, MessageBox } from 'element-ui'
import store from '@/store'

const LOGIN_ENDPOINTS = ['/User/LoginMobile', '/User/LoginWxWeb']

const CODE_SUCCESS = 200
const CODE_NOT_LOGIN = 40100
const CODE_POINTS_NOT_ENOUGH = 40001
const CODE_SUBMIT_TOO_FREQUENT = 40600
const CODE_RISK_CONTROL = 40601
const CODE_SERVER_ERROR = 50000
const AUTH_FAILED_START = 40300
const AUTH_FAILED_END = 40399
const BUSINESS_ERROR_START = 40000
const BUSINESS_ERROR_END = 40099

class ApiError extends Error {
  constructor(message, code, status, data) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
    this.data = data
  }
}

function isLoginEndpoint(url) {
  return LOGIN_ENDPOINTS.some(endpoint => url.startsWith(endpoint))
}

function isAuthFailedCode(code) {
  return code >= AUTH_FAILED_START && code <= AUTH_FAILED_END
}

function isBusinessErrorCode(code) {
  return code >= BUSINESS_ERROR_START && code <= BUSINESS_ERROR_END
}

function defaultMessage(code, httpStatus) {
  if (code === CODE_NOT_LOGIN) return '请先登录'
  if (isAuthFailedCode(code)) return '登录状态已失效，请重新登录'
  if (code === CODE_POINTS_NOT_ENOUGH) return '积分不足，请先购买积分'
  if (code === CODE_SUBMIT_TOO_FREQUENT) return '提交太频繁，请稍后再试'
  if (code === CODE_RISK_CONTROL) return '请求过于频繁，请稍后再试'
  if (code === CODE_SERVER_ERROR) return '服务异常，请稍后重试'
  if (httpStatus >= 500) return '服务异常，请稍后重试'
  return httpStatus ? `请求失败 (${httpStatus})` : '请求失败'
}

// 相同错误短时间内只提示一次，避免并发请求同时失败时刷屏
let lastToastMessage = ''
let lastToastTime = 0

function toastError(message) {
  const now = Date.now()
  if (message === lastToastMessage && now - lastToastTime < 1500) return
  lastToastMessage = message
  lastToastTime = now
  Message.error(message)
}

// 登录态失效：清理本地登录信息并回到登录页，避免继续携带过期凭据
function redirectToLogin() {
  if (store.getters.isLoggedIn) store.dispatch('logout')
  if (!window.location.hash.startsWith('#/login')) {
    window.location.hash = '#/login'
  }
}

let pointsDialogVisible = false

// 40001 积分不足：引导用户前往个人中心购买积分
function promptBuyPoints() {
  if (pointsDialogVisible) return
  pointsDialogVisible = true
  MessageBox.confirm('您的积分不足，请先购买积分', '积分不足', {
    confirmButtonText: '立即购买',
    cancelButtonText: '取消',
    type: 'warning'
  }).then(() => {
    window.location.hash = `#/user-center?purchase=1&_=${Date.now()}`
  }, () => {}).then(() => {
    pointsDialogVisible = false
  })
}

function resolveCode(body, httpStatus) {
  const raw = body?.code
  if (raw !== undefined && raw !== null && raw !== '') {
    const code = Number(raw)
    if (Number.isFinite(code)) return code
  }
  if (httpStatus === 401) return CODE_NOT_LOGIN
  if (httpStatus === 403) return AUTH_FAILED_START
  if (httpStatus === 429) return CODE_RISK_CONTROL
  if (httpStatus >= 500) return CODE_SERVER_ERROR
  if (httpStatus >= 200 && httpStatus < 300) return CODE_SUCCESS
  return -1
}

function handleError(error, url) {
  // 登录相关接口的错误由登录页自行展示
  if (isLoginEndpoint(url)) return

  const { code } = error

  if (code === CODE_NOT_LOGIN || isAuthFailedCode(code)) {
    error.messageShown = true
    toastError(error.message)
    redirectToLogin()
    return
  }

  if (code === CODE_POINTS_NOT_ENOUGH) {
    error.messageShown = true
    promptBuyPoints()
    return
  }

  if (code === CODE_SUBMIT_TOO_FREQUENT || code === CODE_RISK_CONTROL || code === CODE_SERVER_ERROR) {
    error.messageShown = true
    toastError(error.message)
    return
  }

  // 其它 400xx 业务错误码由具体接口的调用方按业务含义处理
  if (isBusinessErrorCode(code)) return

  error.messageShown = true
  toastError(error.message)
}

// silent: 不弹统一错误提示，由调用方自行处理（如启动时的静默检查更新）
async function request(url, options = {}) {
  const { headers, silent = false, baseUrl = API_BASE_URL, ...rest } = options
  let response
  try {
    response = await fetch(`${baseUrl}${url}`, {
      ...rest,
      headers: {
        'Content-Type': 'application/json',
        ...(headers || {})
      }
    })
  } catch (networkError) {
    const error = new ApiError('网络异常，请检查网络后重试', undefined, 0)
    error.messageShown = true
    if (!silent) toastError(error.message)
    throw error
  }

  let body = null
  try {
    body = await response.json()
  } catch {
    body = null
  }

  const code = resolveCode(body, response.status)
  const serverMessage = typeof body?.message === 'string' && body.message
    ? body.message
    : (typeof body?.error === 'string' ? body.error : body?.error?.message || '')

  // 正常响应：统一解析 data 返回给调用方
  if (response.ok && code === CODE_SUCCESS) {
    return body?.data
  }

  const errorCode = code === CODE_SUCCESS ? -1 : code
  const error = new ApiError(
    serverMessage || defaultMessage(errorCode, response.status),
    errorCode,
    response.status,
    body?.data
  )
  if (silent) error.messageShown = true
  else handleError(error, url)
  throw error
}

export { request, ApiError }
