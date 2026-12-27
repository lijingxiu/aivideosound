/**
 * 生成与成片一致的 ASS 预览文本，交给 libass（JASSUB）渲染。
 *
 * 预览必须和服务端生成 ASS 的规则保持同步，否则会出现“预览一种效果、成片另一种效果”。
 * 这里刻意直接使用 settings.size 作为 ASS Fontsize：服务端目前也是把前端字号原样写入
 * ASS 的 Fontsize，因此预览能如实反映成片（包括 libass 与 CSS font-size 的单位差异）。
 * 如果服务端调整了字号换算（例如按字体 winAscent/unitsPerEm 乘系数），请同步修改
 * ASS_FONT_SIZE_SCALE。
 */

export const PREVIEW_PLAY_RES_Y = 1080
export const ASS_FONT_SIZE_SCALE = 1
const SIDE_MARGIN = 20

function normalizeHexColor(input, fallback) {
    let hex = String(input || '').trim().replace(/^#/, '')
    if (/^[0-9a-f]{3}$/i.test(hex)) {
        hex = hex.split('').map(char => char + char).join('')
    }
    return /^[0-9a-f]{6}$/i.test(hex) ? hex : fallback
}

/**
 * #RRGGBB -> &HAABBGGRR（ASS 颜色是 BGR 顺序，00 表示完全不透明）
 */
export function toAssColor(input, fallback = '#ffffff') {
    const hex = normalizeHexColor(input, fallback.replace(/^#/, ''))
    const rr = hex.slice(0, 2)
    const gg = hex.slice(2, 4)
    const bb = hex.slice(4, 6)
    return `&H00${bb}${gg}${rr}`
}

/**
 * 预览文案是纯文本：换行转成 \N，花括号转义，避免被当成覆盖标签解析。
 */
export function escapeAssText(text) {
    return String(text || '')
        .replace(/\r\n?/g, '\n')
        .replace(/\{/g, '\\{')
        .replace(/\}/g, '\\}')
        .replace(/\n/g, '\\N')
}

function clampNumber(value, min, max, fallback) {
    const number = Number(value)
    if (!Number.isFinite(number)) return fallback
    return Math.min(Math.max(number, min), max)
}

export function buildPreviewAss({settings, text, playResX = 1920, playResY = PREVIEW_PLAY_RES_Y}) {
    const fontSize = Math.max(1, Math.round((Number(settings?.size) || 32) * ASS_FONT_SIZE_SCALE))
    const bold = settings?.bold ? -1 : 0
    const background = settings?.background || 'outline'
    const strokeWidth = Math.max(0, Number(settings?.strokeWidth) || 0)
    const borderStyle = background === 'background' ? 3 : 1
    const outline = background === 'none' ? 0 : strokeWidth
    // 服务端 ASS 的阴影固定为 1，预览保持一致；关闭背景时也不画阴影。
    const shadow = background === 'none' ? 0 : 1
    const primaryColour = toAssColor(settings?.color, '#ffffff')
    const outlineColour = background === 'background'
        ? toAssColor(settings?.bgColor, '#ed6200')
        : toAssColor(settings?.strokeColor, '#000000')
    const fontName = String(settings?.font || '').replace(/[,{}\\]/g, '').trim() || 'Arial'
    // position 与旧 CSS 预览一致：字幕底部距画面底部的百分比（0 贴底，100 贴顶）。
    // 服务端如果按别的方向换算 MarginV，需要和这里同步。
    const position = clampNumber(settings?.position, 0, 100, 10)
    const marginV = Math.round(playResY * position / 100)
    const safePlayResX = Math.max(1, Math.round(Number(playResX) || 1920))
    const safePlayResY = Math.max(1, Math.round(Number(playResY) || PREVIEW_PLAY_RES_Y))
    const textLine = escapeAssText(text)

    return [
        '[Script Info]',
        'ScriptType: v4.00+',
        'Collisions: Normal',
        `PlayResX: ${safePlayResX}`,
        `PlayResY: ${safePlayResY}`,
        'Timer: 100.0000',
        'ScaledBorderAndShadow: Yes',
        'WrapStyle: 0',
        '',
        '[V4+ Styles]',
        'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
        `Style: Default,${fontName},${fontSize},${primaryColour},${primaryColour},${outlineColour},&H00000000,${bold},0,0,0,100,100,0,0,${borderStyle},${outline},${shadow},2,${SIDE_MARGIN},${SIDE_MARGIN},${marginV},1`,
        '',
        '[Events]',
        'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
        `Dialogue: 0,0:00:00.00,9:59:59.99,Default,,0,0,0,,${textLine}`,
        ''
    ].join('\n')
}
