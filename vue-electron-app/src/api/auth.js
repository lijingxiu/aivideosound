import { request } from './request'

// 用户-手机号登录（未注册手机号验证通过后由后端自动注册）
export function loginByMobile({ mobile, smsCode }) {
  return request('/User/LoginMobile', {
    method: 'POST',
    body: JSON.stringify({ mobile, smsCode })
  })
}

// 用户管理-web扫码登录-获取参数
export function fetchWxLoginParams() {
  return request('/User/LoginWxGetParams')
}

// 用户管理-web扫码登录（用微信回调带回的 code 换取登录态）
export function loginByWxWeb({ code, state }) {
  return request('/User/LoginWxWeb', {
    method: 'POST',
    body: JSON.stringify({ code, state })
  })
}

// 把 LoginResponseAO 规整为应用内统一使用的用户结构
export function normalizeLoginResult(result) {
  const payload = result && result.data ? result.data : result || {}
  const token = payload.token || ''
  if (!token) {
    throw new Error(payload.message || '登录失败，请重试')
  }

  const user = payload.user || {}
  return {
    ...user,
    token,
    name: user.name || '',
    nickname: user.name || '',
    mobile: user.mobile || '',
    headUrl: user.headUrl || '',
    avatar: user.headUrl || '',
    level: Number(user.level) || 0,
    sex: Number(user.sex) || 0,
    isAdmin: Number(user.isAdmin) || 0,
    pointLeft: Number(user.pointLeft) || 0,
    points: Number(user.pointLeft) || 0,
    pointExpireDate: user.pointExpireDate || null,
    createTime: user.createTime || null
  }
}
