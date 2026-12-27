import { request } from './request'
import { UPDATE_API_BASE_URL } from '@/config'

// 检查客户端更新（无需登录）
export function fetchAppUpdate({ platform, arch, version } = {}) {
  const params = new URLSearchParams({
    platform: String(platform || ''),
    arch: String(arch || ''),
    version: String(version || '')
  })
  return request(`/App/CheckUpdate?${params.toString()}`, {
    silent: true,
    baseUrl: UPDATE_API_BASE_URL
  })
}
