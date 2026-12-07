import { request } from './request'
import { getProjectToken } from './project'

// 94、工具-字幕提取与翻译-获取列表
export function fetchSubtitleRecognizeList({ pageOffset = 0, pageLimit = 10, state = '', name = '' } = {}) {
  const params = new URLSearchParams({
    token: getProjectToken(),
    pageOffset: String(pageOffset),
    pageLimit: String(pageLimit)
  })
  if (state !== '' && state !== null && state !== undefined) params.set('state', String(state))
  if (name) params.set('name', name)
  return request(`/ToolSubtitleRecognize/GetList?${params.toString()}`)
}

// 工具-字幕提取与翻译-获取项目信息（语言列表、积分消耗配置）
export function fetchSubtitleRecognizeInfo() {
  return request(`/ToolSubtitleRecognize/GetInfo?token=${encodeURIComponent(getProjectToken())}`)
}

// 工具-字幕提取与翻译-提交
export function submitSubtitleRecognize(payload) {
  return request(`/ToolSubtitleRecognize/Submit?token=${encodeURIComponent(getProjectToken())}`, {
    method: 'POST',
    body: JSON.stringify(payload)
  })
}

// 工具-字幕提取与翻译-更新备注
export function updateSubtitleRecognizeInfo(payload) {
  return request(`/ToolSubtitleRecognize/UpdateInfo?token=${encodeURIComponent(getProjectToken())}`, {
    method: 'POST',
    body: JSON.stringify(payload)
  })
}

// 工具-字幕提取与翻译-重试
export function retrySubtitleRecognize(id) {
  return request(`/ToolSubtitleRecognize/Retry?token=${encodeURIComponent(getProjectToken())}`, {
    method: 'POST',
    body: JSON.stringify({ id })
  })
}

// 工具-字幕提取与翻译-删除
export function deleteSubtitleRecognize(id) {
  return request(`/ToolSubtitleRecognize/Delete?token=${encodeURIComponent(getProjectToken())}`, {
    method: 'POST',
    body: JSON.stringify({ id })
  })
}

// 工具-去除背景音-获取项目信息
export function fetchAudioRemoveInfo() {
  return request(`/ToolAudioRemove/GetInfo?token=${encodeURIComponent(getProjectToken())}`)
}

// 工具-去除背景音-提交
export function submitAudioRemove(payload) {
  return request(`/ToolAudioRemove/Submit?token=${encodeURIComponent(getProjectToken())}`, {
    method: 'POST',
    body: JSON.stringify(payload)
  })
}

// 工具-去除背景音-获取列表
export function fetchAudioRemoveList({ pageOffset = 0, pageLimit = 10, state = '', name = '' } = {}) {
  const params = new URLSearchParams({
    token: getProjectToken(),
    pageOffset: String(pageOffset),
    pageLimit: String(pageLimit)
  })
  if (state !== '' && state !== null && state !== undefined) params.set('state', String(state))
  if (name) params.set('name', name)
  return request(`/ToolAudioRemove/GetList?${params.toString()}`)
}

export function updateAudioRemoveInfo(payload) {
  return request(`/ToolAudioRemove/UpdateInfo?token=${encodeURIComponent(getProjectToken())}`, {
    method: 'POST',
    body: JSON.stringify(payload)
  })
}

export function deleteAudioRemove(id) {
  return request(`/ToolAudioRemove/Delete?token=${encodeURIComponent(getProjectToken())}`, {
    method: 'POST',
    body: JSON.stringify({ id })
  })
}

export function retryAudioRemove(id) {
  return request(`/ToolAudioRemove/Retry?token=${encodeURIComponent(getProjectToken())}`, {
    method: 'POST',
    body: JSON.stringify({ id })
  })
}

// 工具-字幕与水印擦除-获取项目信息
export function fetchSubtitleEraseInfo() {
  return request(`/ToolSubtitleErase/GetInfo?token=${encodeURIComponent(getProjectToken())}`)
}

// 工具-字幕与水印擦除-提交任务
export function submitSubtitleErase(payload) {
  return request(`/ToolSubtitleErase/Submit?token=${encodeURIComponent(getProjectToken())}`, {
    method: 'POST',
    body: JSON.stringify(payload)
  })
}

// 工具-字幕与水印擦除-获取列表
export function fetchSubtitleEraseList({ pageOffset = 0, pageLimit = 10, state = '', name = '' } = {}) {
  const params = new URLSearchParams({
    token: getProjectToken(),
    pageOffset: String(pageOffset),
    pageLimit: String(pageLimit)
  })
  if (state !== '' && state !== null && state !== undefined) params.set('state', String(state))
  if (name) params.set('name', name)
  return request(`/ToolSubtitleErase/GetList?${params.toString()}`)
}

// 工具-字幕与水印擦除-更新备注
export function updateSubtitleEraseInfo(payload) {
  return request(`/ToolSubtitleErase/UpdateInfo?token=${encodeURIComponent(getProjectToken())}`, {
    method: 'POST',
    body: JSON.stringify(payload)
  })
}

// 工具-字幕与水印擦除-重试
export function retrySubtitleErase(id) {
  return request(`/ToolSubtitleErase/Retry?token=${encodeURIComponent(getProjectToken())}`, {
    method: 'POST',
    body: JSON.stringify({ id })
  })
}

// 工具-字幕与水印擦除-删除
export function deleteSubtitleErase(id) {
  return request(`/ToolSubtitleErase/Delete?token=${encodeURIComponent(getProjectToken())}`, {
    method: 'POST',
    body: JSON.stringify({ id })
  })
}

