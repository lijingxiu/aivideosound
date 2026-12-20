// 后端部分接口会在 data 内再包一层 data（如 { data: { list, adTip }, page }），
// 这里把两层对象合并成一层，避免业务字段读取不到。
export function getBizData(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return payload || {}
  }

  const inner = payload.data
  if (!inner || typeof inner !== 'object' || Array.isArray(inner)) {
    return payload
  }

  return { ...payload, ...inner }
}

export default getBizData
