// 用系统默认浏览器打开外部链接；浏览器调试环境（无 electronAPI）退化为新标签页
export async function openExternalUrl(url) {
  const target = typeof url === 'string' ? url.trim() : ''
  if (!/^https?:\/\//i.test(target)) {
    throw new Error('暂无有效链接')
  }

  const api = window.electronAPI
  if (api?.openExternal) {
    await api.openExternal(target)
    return
  }
  window.open(target, '_blank', 'noopener')
}

export default openExternalUrl
