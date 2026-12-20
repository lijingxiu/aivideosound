import { request } from './request'
import { getProjectToken } from './project'

// 个人中心-积分包-获取使用明细
export function fetchPointUsedList({ pageOffset = 0, pageLimit = 10 } = {}) {
  const params = new URLSearchParams({
    token: getProjectToken(),
    pageOffset: String(pageOffset),
    pageLimit: String(pageLimit)
  })
  return request(`/PointPackUsed/GetList?${params.toString()}`)
}

// 积分包-获取商品列表
export function fetchPointPackProducts() {
  return request(`/PointPackOrder/GetProducts?token=${encodeURIComponent(getProjectToken())}`)
}

// 积分包-微信下单
export function createPointPackWxOrder(productId) {
  return request(`/PointPackOrder/CreateOrderWx?token=${encodeURIComponent(getProjectToken())}&productId=${encodeURIComponent(productId)}`)
}

// 积分包-支付宝下单
export function createPointPackAliOrder(productId) {
  return request(`/PointPackOrder/CreateOrderAli?token=${encodeURIComponent(getProjectToken())}&productId=${encodeURIComponent(productId)}`)
}

// 积分包-获取订单状态
export function fetchPointPackOrder(orderUuid) {
  return request(`/PointPackOrder/GetOrderByUuid?token=${encodeURIComponent(getProjectToken())}&orderUuid=${encodeURIComponent(orderUuid)}`)
}

// 当前登录用户信息
export function fetchCurrentUser(token = getProjectToken()) {
  return request(`/User/GetInfo?token=${encodeURIComponent(token)}`)
}

// 图形验证码（发送短信前必填）
export function fetchCaptcha() {
  return request('/Captcha/GetCaptcha')
}

// 发送短信验证码
export function sendSmsCode({ captchaUuid, captchaValue, mobile }) {
  return request('/Sms/Send', {
    method: 'POST',
    body: JSON.stringify({ captchaUuid, captchaValue, mobile })
  })
}

// 绑定 / 更换手机号
export function bindMobile({ mobile, smsCode }) {
  return request(`/User/BindMobile?token=${encodeURIComponent(getProjectToken())}`, {
    method: 'POST',
    body: JSON.stringify({ mobile, smsCode })
  })
}

// 修改用户名称
export function updateUserName(name) {
  return request(`/User/UpdateName?token=${encodeURIComponent(getProjectToken())}`, {
    method: 'POST',
    body: JSON.stringify({ name })
  })
}

// 创建 / 重新生成 API 密钥
export function createApiKey() {
  return request(`/User/CreateApiKey?token=${encodeURIComponent(getProjectToken())}`)
}

// 注销账号
export function deleteAccount() {
  return request(`/User/Delete?token=${encodeURIComponent(getProjectToken())}`)
}
