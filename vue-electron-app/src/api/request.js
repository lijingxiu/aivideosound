import { API_BASE_URL } from '@/config'
import { Message } from 'element-ui'
import store from '@/store'

const LOGIN_ENDPOINTS = ['/User/LoginMobile', '/User/LoginWxWeb']

class ApiError extends Error {
  constructor(message, code, status) {
    super(message)
    this.code = code
    this.status = status
  }
}

function isLoginEndpoint(url) {
  return LOGIN_ENDPOINTS.some(endpoint => url.startsWith(endpoint))
}

// token 失效时清理登录态并回到登录页，避免继续用过期凭据请求
function handleUnauthorized(url) {
  if (isLoginEndpoint(url)) return
  if (store.getters.isLoggedIn) store.dispatch('logout')
  if (!window.location.hash.startsWith('#/login')) {
    window.location.hash = '#/login'
  }
}

async function request(url, options = {}) {
  const response = await fetch(`${API_BASE_URL}${url}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    },
    ...options
  })

  let data = null
  try {
    data = await response.json()
  } catch {
    data = null
  }

  const responseError = data?.error
  const responseMessage = typeof responseError === 'string'
    ? responseError
    : responseError?.message || data?.message

  if (!response.ok) {
    const error = new ApiError(
      responseMessage || `请求失败 (${response.status})`,
      data?.code,
      response.status
    )
    Message.error(error.message)
    error.messageShown = true
    if (response.status === 401) handleUnauthorized(url)
    throw error
  }

  if (data?.code !== 200) {
    const error = new ApiError(
      responseMessage || '请求失败',
      data?.code,
      response.status
    )
    Message.error(error.message)
    error.messageShown = true
    if (Number(data?.code) === 401) handleUnauthorized(url)
    throw error
  }

  return data
}

export { request, ApiError }
