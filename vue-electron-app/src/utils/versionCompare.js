// 语义化版本比较，兼容 "v1.2.3"、"1.2.3-beta.1"、"1.2.3+build.5" 等写法。
function parseVersion(input) {
  const text = String(input === undefined || input === null ? '' : input).trim().replace(/^v/i, '')
  if (!text) return null

  const dashIndex = text.indexOf('-')
  const corePart = dashIndex === -1 ? text : text.slice(0, dashIndex)
  const prePart = dashIndex === -1 ? '' : text.slice(dashIndex + 1)

  const numbers = corePart.split('.').map(part => {
    const digits = part.split('+')[0].replace(/[^\d].*$/, '')
    return digits ? Number(digits) : 0
  })

  return {
    numbers,
    prerelease: prePart.split('+')[0]
  }
}

// 返回值：1 表示 a 更新，-1 表示 b 更新，0 表示相同
export function compareVersion(a, b) {
  const left = parseVersion(a)
  const right = parseVersion(b)
  if (!left && !right) return 0
  if (!left) return -1
  if (!right) return 1

  const length = Math.max(left.numbers.length, right.numbers.length)
  for (let index = 0; index < length; index += 1) {
    const x = left.numbers[index] || 0
    const y = right.numbers[index] || 0
    if (x !== y) return x > y ? 1 : -1
  }

  // 主版本相同：带预发布标记（beta/rc）的版本低于正式版
  if (left.prerelease === right.prerelease) return 0
  if (!left.prerelease) return 1
  if (!right.prerelease) return -1
  return left.prerelease > right.prerelease ? 1 : -1
}

export function isNewerVersion(latest, current) {
  return compareVersion(latest, current) > 0
}
