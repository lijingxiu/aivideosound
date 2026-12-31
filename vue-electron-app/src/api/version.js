import { request } from './request'
import { md5 } from '@/utils/md5'

function toQuery(params) {
  return new URLSearchParams(params).toString()
}

// 检查客户端更新（需登录）
export function fetchAppUpdate({ token, version, platform, arch } = {}) {
  const query = toQuery({
    token: String(token || ''),
    version: String(version || ''),
    platform: String(platform || ''),
    arch: String(arch || 'x64')
  })
  return request(`/Version/CheckUpdate?${query}`, { silent: true })
}

// 获取版本下载链接，sign = lower(md5(uuid + ":" + token))
export function fetchUpdateDownloadUrl({ token, uuid, silent = false } = {}) {
  const sign = md5(`${uuid}:${token}`)
  const query = toQuery({
    token: String(token || ''),
    uuid: String(uuid || ''),
    sign
  })
  return request(`/Version/GetDownloadUrl?${query}`, { silent })
}
