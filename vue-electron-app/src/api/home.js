import { request } from './request'

// 联系我们-帮助信息（无需登录）
export function fetchHelpInfo() {
  return request('/Home/GetHelpInfo')
}
