// 轻量 MD5 实现，用于生成接口签名（输入按 UTF-8 编码，输出 32 位小写十六进制）

const SHIFT = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
  5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
  4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
  6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21
]

const K = []
for (let i = 0; i < 64; i += 1) {
  K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000) >>> 0
}

function toUtf8Bytes(text) {
  const value = String(text ?? '')
  if (typeof TextEncoder !== 'undefined') return Array.from(new TextEncoder().encode(value))
  return Array.from(unescape(encodeURIComponent(value)), ch => ch.charCodeAt(0))
}

function toWord(bytes, offset) {
  return (
    bytes[offset] |
    (bytes[offset + 1] << 8) |
    (bytes[offset + 2] << 16) |
    (bytes[offset + 3] << 24)
  ) >>> 0
}

function wordToHex(word) {
  let out = ''
  for (let i = 0; i < 4; i += 1) {
    out += ((word >>> (i * 8)) & 0xff).toString(16).padStart(2, '0')
  }
  return out
}

export function md5(text) {
  const bytes = toUtf8Bytes(text)
  const bitLength = bytes.length * 8

  bytes.push(0x80)
  while (bytes.length % 64 !== 56) bytes.push(0)

  let lenLow = bitLength >>> 0
  let lenHigh = Math.floor(bitLength / 0x100000000) >>> 0
  for (let i = 0; i < 4; i += 1) bytes.push((lenLow >>> (i * 8)) & 0xff)
  for (let i = 0; i < 4; i += 1) bytes.push((lenHigh >>> (i * 8)) & 0xff)

  let a0 = 0x67452301
  let b0 = 0xefcdab89
  let c0 = 0x98badcfe
  let d0 = 0x10325476

  const words = new Array(16)
  for (let chunk = 0; chunk < bytes.length; chunk += 64) {
    for (let i = 0; i < 16; i += 1) words[i] = toWord(bytes, chunk + i * 4)

    let A = a0
    let B = b0
    let C = c0
    let D = d0

    for (let i = 0; i < 64; i += 1) {
      let F
      let g
      if (i < 16) {
        F = (B & C) | (~B & D)
        g = i
      } else if (i < 32) {
        F = (D & B) | (~D & C)
        g = (5 * i + 1) % 16
      } else if (i < 48) {
        F = B ^ C ^ D
        g = (3 * i + 5) % 16
      } else {
        F = C ^ (B | ~D)
        g = (7 * i) % 16
      }

      const sum = (((A + F) >>> 0) + K[i] + words[g]) >>> 0
      const rotated = ((sum << SHIFT[i]) | (sum >>> (32 - SHIFT[i]))) >>> 0

      const next = (B + rotated) >>> 0
      A = D
      D = C
      C = B
      B = next
    }

    a0 = (a0 + A) >>> 0
    b0 = (b0 + B) >>> 0
    c0 = (c0 + C) >>> 0
    d0 = (d0 + D) >>> 0
  }

  return wordToHex(a0) + wordToHex(b0) + wordToHex(c0) + wordToHex(d0)
}
