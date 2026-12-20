import { request } from './request'
import store from '@/store'

// 统一取当前登录用户的 token（登录成功后由 store 持有，未登录时为空）
export function getProjectToken() {
  return store.state.user?.token || ''
}

export function fetchProjectInfo() {
  return request(`/DubFastProject/GetInfo?token=${encodeURIComponent(getProjectToken())}`)
}

export function fetchProjectList({ pageOffset = 0, pageLimit = 10, name = '' } = {}) {
  const params = new URLSearchParams({
    token: getProjectToken(),
    pageOffset: String(pageOffset),
    pageLimit: String(pageLimit)
  })
  if (name) params.set('name', name)
  return request(`/DubFastProject/GetList?${params.toString()}`)
}

export function fetchOriginalList({ projectId, name = '', state = '', checkState = '', orderType = 0 } = {}) {
  const params = new URLSearchParams({
    token: getProjectToken(),
    projectId: String(projectId),
    name,
    state: String(state),
    checkState: String(checkState),
    orderType: String(orderType)
  })
  return request(`/DubOriginal/GetListByProjectId?${params.toString()}`)
}

export function submitOriginal({ projectId, originalListStr }) {
  return request(`/DubOriginal/DubOriginal?token=${encodeURIComponent(getProjectToken())}`, {
    method: 'POST',
    body: JSON.stringify({ projectId, originalListStr })
  })
}

export function getOriginalUploadPolicy(fileFormat) {
  return request(`/Oss/GetPolicyForOriginal?fileFormat=${encodeURIComponent(fileFormat)}&token=${encodeURIComponent(getProjectToken())}`)
}

export function submitProjectTask(payload) {
  return request(`/DubFastProject/Submit?token=${encodeURIComponent(getProjectToken())}`, {
    method: 'POST',
    body: JSON.stringify(payload)
  })
}

export function fetchTranslationDictionaryList({ fromLangCode, destLangCode, keyword = '' }) {
  const params = new URLSearchParams({
    token: getProjectToken(),
    fromLangCode,
    destLangCode,
    keyword
  })
  return request(`/DubLocalizeTransDict/GetList?${params.toString()}`)
}

export function addTranslationDictionary({ fromLangCode, destLangCode, termListStr }) {
  return request(`/DubLocalizeTransDict/Add?token=${encodeURIComponent(getProjectToken())}`, {
    method: 'POST',
    body: JSON.stringify({ fromLangCode, destLangCode, termListStr })
  })
}

export function updateTranslationDictionary(payload) {
  return request(`/DubLocalizeTransDict/Update?token=${encodeURIComponent(getProjectToken())}`, {
    method: 'POST',
    body: JSON.stringify(payload)
  })
}

export function deleteTranslationDictionary(ids) {
  return request(`/DubLocalizeTransDict/Delete?token=${encodeURIComponent(getProjectToken())}`, {
    method: 'POST',
    body: JSON.stringify({ids})
  })
}

export function fetchDubFastList({ projectId, name = '', state = '', orderType = '' } = {}) {
  const params = new URLSearchParams({
    token: getProjectToken(),
    projectId: String(projectId)
  })
  if (name) params.set('name', name)
  if (state !== '') params.set('state', String(state))
  if (orderType !== '') params.set('orderType', String(orderType))
  return request(`/DubFast/GetListByProjectId?${params.toString()}`)
}

export function deleteDubFast(ids) {
  const idStr = Array.isArray(ids) ? ids.join(',') : String(ids)
  return request(`/DubFast/Delete?token=${encodeURIComponent(getProjectToken())}`, {
    method: 'POST',
    body: JSON.stringify({ ids: idStr })
  })
}

export function retryDubFast(id) {
  return request(`/DubFast/Retry?token=${encodeURIComponent(getProjectToken())}`, {
    method: 'POST',
    body: JSON.stringify({ id })
  })
}

export function updateFastProjectInfo(payload) {
  return request(`/DubFastProject/UpdateInfo?token=${encodeURIComponent(getProjectToken())}`, {
    method: 'POST',
    body: JSON.stringify(payload)
  })
}

export function deleteFastProject(id) {
  return request(`/DubFastProject/Delete?token=${encodeURIComponent(getProjectToken())}`, {
    method: 'POST',
    body: JSON.stringify({ id })
  })
}

export function deleteProject(id) {
  return request(`/DubProject/Delete?token=${encodeURIComponent(getProjectToken())}`, {
    method: 'POST',
    body: JSON.stringify({ id })
  })
}
