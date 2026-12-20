export const API_BASE_URL = process.env.VUE_APP_API_BASE_URL || '/api'

// 微信开放平台「网站应用」授权回调地址，需与开放平台后台配置的授权回调域一致。
// 应用内会拦截该地址的跳转并从中取出 code / state，因此该地址本身无需真实可访问。
export const WECHAT_REDIRECT_URI = process.env.VUE_APP_WECHAT_REDIRECT_URI || ''
