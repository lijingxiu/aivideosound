import { request } from './request'

// 联系我们-帮助信息（无需登录）
export function fetchHelpInfo() {
  return request('/Home/GetHelpInfo')
}

// 系统-首页获取信息（无需登录）：公告、产品介绍文档地址、API 文档地址
// 首页展示型接口，失败时不弹统一错误提示，避免影响主流程
export function fetchHomeInfo() {
  return request('/Home/GetInfo', { silent: true })
}
