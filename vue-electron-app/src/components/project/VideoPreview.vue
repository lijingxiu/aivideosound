<template>
  <div class="video-preview">
    <div ref="previewRef" class="video-preview__screen">
      <video
        v-if="video?.objectUrl"
        ref="videoRef"
        :src="video.objectUrl"
        class="video-preview__video"
        @loadedmetadata="onLoaded"
        @loadeddata="onLoadedData"
        @seeked="onSeeked"
        @timeupdate="onTimeUpdate"
      />
      <div v-else class="video-preview__empty">暂无预览</div>

      <template v-if="showSelectBox && videoRect">
        <div v-for="(item, index) in displayedRegions" :key="index" class="video-preview__overlay" :style="[overlayStyle, { zIndex: index === selectedRegionIndex ? 2 : 1 }]">
          <SubtitleSelectBox :value="item" :label="`${selectLabel} ${index + 1}`" :removable="regions !== null" @activate="$emit('update:selected-region-index', index)" @remove="$emit('remove-region', index)" @input="updateRegion(index, $event)" />
        </div>
      </template>
      <!-- JASSUB 尚未就绪或不可用时，保留旧的 CSS 预览作为兜底 -->
      <div v-if="subtitlePreview && videoRect && !assSubtitleReady" class="video-preview__subtitle-layer" :style="subtitleLayerStyle">
        <span class="video-preview__subtitle" :style="subtitleTextStyle">{{ subtitlePreview.text }}</span>
      </div>
    </div>

    <div class="video-preview__controls">
      <button class="video-preview__play" @click="togglePlay">
        {{ playing ? '⏸' : '▶' }}
      </button>
      <div class="video-preview__progress" @click="seek">
        <div class="video-preview__progress-bar" :style="{ width: progressPercent + '%' }" />
      </div>
      <span class="video-preview__time">
        {{ formatDuration(currentTime) }} / {{ formatDuration(duration) }}
      </span>
    </div>
  </div>
</template>

<script>
import JASSUB from 'jassub'
import SubtitleSelectBox from './SubtitleSelectBox.vue'
import { formatDuration } from '@/utils/videoValidator'
import { buildPreviewAss, PREVIEW_PLAY_RES_Y } from '@/utils/assPreview'

export default {
  name: 'VideoPreview',
  components: { SubtitleSelectBox },
  props: {
    video: { type: Object, default: null },
    showSelectBox: { type: Boolean, default: false },
    selectLabel: { type: String, default: '' },
    region: {
      type: Object,
      default: () => ({ x: 0.1, y: 0.65, w: 0.8, h: 0.2 })
    },
    subtitlePreview: { type: Object, default: null },
    regions: { type: Array, default: null },
    selectedRegionIndex: { type: Number, default: -1 }
  },
  emits: ['update:region', 'update:regions', 'video-rect', 'update:selected-region-index', 'remove-region'],
  data() {
    return {
      playing: false,
      currentTime: 0,
      duration: 0,
      videoRect: null,
      assSubtitleReady: false
    }
  },
  computed: {
    localRegion: {
      get() { return this.region },
      set(val) { this.$emit('update:region', val) }
    },
    overlayStyle() {
      if (!this.videoRect) return {}
      const { left, top, width, height } = this.videoRect
      return { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px` }
    },
    displayedRegions() {
      return this.regions || [this.localRegion]
    },
    regionOverlayStyle(region) {
      if (!this.videoRect) return {}
      const { left, top, width, height } = this.videoRect
      return { left: `${left + region.x * width}px`, top: `${top + region.y * height}px`, width: `${region.w * width}px`, height: `${region.h * height}px` }
    },
    progressPercent() {
      if (!this.duration) return 0
      return (this.currentTime / this.duration) * 100
    },
    subtitleLayerStyle() {
      if (!this.videoRect) return {}
      return {
        left: `${this.videoRect.left}px`,
        top: `${this.videoRect.top}px`,
        width: `${this.videoRect.width}px`,
        height: `${this.videoRect.height}px`
      }
    },
    subtitleTextStyle() {
      const settings = this.subtitlePreview || {}
      const scale = this.videoRect?.height ? this.videoRect.height / 1080 : 1
      const fontSize = (Number(settings.size) || 32) * scale
      const style = {
        fontFamily: settings.font ? `'${settings.font}'` : 'sans-serif',
        fontSize: `${fontSize}px`,
        color: settings.color || '#fff',
        fontWeight: settings.bold ? 'bold' : 'normal'
      }
      if (settings.background === 'outline') {
        const width = Math.max(1, (Number(settings.strokeWidth) || 1) * scale)
        const color = settings.strokeColor || '#000'
        style.textShadow = Array.from({ length: 16 }, (_, index) => {
          const angle = (Math.PI * 2 * index) / 16
          return `${Math.cos(angle) * width}px ${Math.sin(angle) * width}px 0 ${color}`
        }).join(', ')
      } else if (settings.background === 'background') {
        style.backgroundColor = settings.bgColor
        style.padding = `${4 * scale}px ${8 * scale}px`
      }
      // position 表示字幕底部距画面底部的百分比距离。
      const position = Math.min(Math.max(Number(settings.position) || 0, 0), 100)
      const offset = (this.videoRect?.height || 0) * (position / 100)
      style.marginBottom = `${Math.min(offset, Math.max(0, (this.videoRect?.height || 0) - fontSize * 1.5))}px`
      return style
    }
  },
  watch: {
    video() {
      this.playing = false
      this.currentTime = 0
      this.duration = this.video?.duration || 0
      this.videoRect = null
      this.assSubtitleReady = false
      this.disposeAssRenderer()
      this.$nextTick(this.updateVideoRect)
    },
    subtitlePreview: {
      deep: true,
      handler() {
        this.scheduleAssSubtitle()
      }
    }
  },
  created() {
    // 这些字段不参与响应式，避免 Vue 深度观察 JASSUB 实例/字体缓存。
    this._assRenderer = null
    this._assUpdateTimer = null
    this._assToken = 0
    this._assLoadedFontKey = ''
    this._assLoadedFonts = null
    this._previewFontCache = new Map()
  },
  mounted() {
    window.addEventListener('resize', this.updateVideoRect)
    if (this.$refs.videoRef?.readyState >= 1) {
      this.updateVideoRect()
      this.scheduleAssSubtitle(0)
    }
  },
  beforeDestroy() {
    window.removeEventListener('resize', this.updateVideoRect)
    if (this._assUpdateTimer) clearTimeout(this._assUpdateTimer)
    this.disposeAssRenderer()
  },
  methods: {
    formatDuration,
    scheduleAssSubtitle(delay = 60) {
      if (this._assUpdateTimer) clearTimeout(this._assUpdateTimer)
      if (!this.subtitlePreview?.text) {
        this.disposeAssRenderer()
        return
      }
      this._assUpdateTimer = setTimeout(() => {
        this._assUpdateTimer = null
        this.applyAssSubtitle()
      }, delay)
    },
    buildPreviewPlayRes() {
      const video = this.$refs.videoRef
      const ratio = video?.videoWidth && video?.videoHeight ? video.videoWidth / video.videoHeight : 16 / 9
      return {
        x: Math.max(1, Math.round(PREVIEW_PLAY_RES_Y * ratio)),
        y: PREVIEW_PLAY_RES_Y
      }
    },
    fontFileBases(settings) {
      const bases = []
      // 优先使用接口 font.url 的文件名，能覆盖 -Regular / 特殊下划线命名等本地字体文件。
      const urlName = String(settings?.fontUrl || '').split('/').pop().split(/[?#]/)[0]
      if (urlName) {
        bases.push(urlName.replace(/\.(ttf|otf|woff2?|eot|ttc)$/i, ''))
      }
      const key = String(settings?.font || '').trim()
      if (key) {
        bases.push(
          key.replace(/\s+/g, ''),
          key.replace(/\s+/g, '_'),
          key,
          key.replace(/\s+/g, '-')
        )
      }
      return [...new Set(bases.filter(Boolean))]
    },
    assetUrl(path) {
      const base = new URL(process.env.BASE_URL || './', document.baseURI)
      return new URL(path.split('/').map(encodeURIComponent).join('/'), base).href
    },
    async fetchPreviewFont(fileBase) {
      if (this._previewFontCache.has(fileBase)) return this._previewFontCache.get(fileBase)
      const task = (async () => {
        for (const extension of ['ttf', 'otf', 'woff2', 'woff']) {
          try {
            const response = await fetch(this.assetUrl(`fonts/${fileBase}.${extension}`))
            if (!response.ok) continue
            const bytes = new Uint8Array(await response.arrayBuffer())
            const signature = bytes.length >= 4
              ? String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3])
              : ''
            // devServer 的 history fallback 会把不存在的文件返回成 index.html，用字体签名过滤掉。
            if (signature === 'OTTO' || signature === 'true' || signature === 'ttcf' ||
              signature === 'wOFF' || signature === 'wOF2' ||
              signature === '\u0000\u0001\u0000\u0000') {
              return bytes
            }
          } catch (error) {
            // 文件不存在时继续尝试下一个扩展名/候选名。
          }
        }
        return null
      })()
      this._previewFontCache.set(fileBase, task)
      return task
    },
    async loadPreviewFonts(settings) {
      const fontKey = `${settings?.font || ''}|${settings?.fontUrl || ''}`
      if (this._assLoadedFontKey === fontKey && this._assLoadedFonts?.length) {
        return this._assLoadedFonts
      }
      for (const fileBase of this.fontFileBases(settings)) {
        const regular = await this.fetchPreviewFont(fileBase)
        if (!regular) continue
        const bold = await this.fetchPreviewFont(`${fileBase}-Bold`)
        const fonts = bold ? [regular, bold] : [regular]
        this._assLoadedFontKey = fontKey
        this._assLoadedFonts = fonts
        return fonts
      }
      this._assLoadedFontKey = fontKey
      this._assLoadedFonts = []
      return []
    },
    async applyAssSubtitle() {
      const preview = this.subtitlePreview
      const video = this.$refs.videoRef
      if (!preview?.text || !video || !video.videoWidth || !video.videoHeight) return
      const token = ++this._assToken
      const playRes = this.buildPreviewPlayRes()
      const assText = buildPreviewAss({
        settings: preview,
        text: preview.text,
        playResX: playRes.x,
        playResY: playRes.y
      })
      try {
        if (!this._assRenderer) {
          const fonts = await this.loadPreviewFonts(preview)
          if (token !== this._assToken) return
          // wasm/胶水脚本放在 public/jassub 下原样加载，避免被 webpack/Babel 改写。
          const wasmBase = 'jassub/wasm/'
          const options = {
            video,
            subContent: assText,
            fonts,
            queryFonts: false,
            workerUrl: this.assetUrl('jassub/worker.js'),
            wasmUrl: this.assetUrl(`${wasmBase}jassub-worker.wasm`),
            modernWasmUrl: this.assetUrl(`${wasmBase}jassub-worker-modern.wasm`),
            wasmWorkerUrl: this.assetUrl(`${wasmBase}jassub-worker.js`),
            modernWasmWorkerUrl: this.assetUrl(`${wasmBase}jassub-worker-modern.js`)
          }
          if (fonts.length) options.defaultFont = preview.font
          const renderer = new JASSUB(options)
          this._assRenderer = renderer
          await renderer.ready
          if (token !== this._assToken) return
          // 视频暂停时 JASSUB 不会收到新的视频帧，需要主动画一帧，
          // 否则要等用户点播放后预览字幕才出现。
          await this.drawAssSubtitleFrame(true)
          if (token !== this._assToken) return
          this.assSubtitleReady = true
        } else {
          const renderer = this._assRenderer
          await renderer.ready
          if (token !== this._assToken) return
          if (this._assLoadedFontKey !== `${preview.font || ''}|${preview.fontUrl || ''}`) {
            const fonts = await this.loadPreviewFonts(preview)
            if (fonts.length) await renderer.renderer.addFonts(fonts)
            if (token !== this._assToken) return
          }
          await renderer.renderer.setTrack(assText)
          this.assSubtitleReady = true
          await this.drawAssSubtitleFrame(true)
        }
      } catch (error) {
        console.warn('[VideoPreview] JASSUB 字幕渲染失败，回退到 CSS 预览:', error)
        this.disposeAssRenderer()
      }
    },
    drawAssSubtitleFrame(repaint = true) {
      const renderer = this._assRenderer
      const video = this.$refs.videoRef
      if (!renderer || !video || !video.videoWidth || !video.videoHeight) return Promise.resolve()
      return Promise.resolve(renderer.manualRender({
        expectedDisplayTime: performance.now(),
        width: video.videoWidth,
        height: video.videoHeight,
        mediaTime: video.currentTime || 0
      }, repaint)).catch(error => {
        console.warn('[VideoPreview] JASSUB 绘制字幕失败:', error)
      })
    },
    async disposeAssRenderer() {
      this._assToken++
      const renderer = this._assRenderer
      this._assRenderer = null
      this._assLoadedFontKey = ''
      this._assLoadedFonts = null
      this.assSubtitleReady = false
      if (renderer) {
        try {
          await renderer.destroy()
        } catch (error) {
          // 已经销毁或 worker 已退出时忽略。
        }
      }
    },
    updateRegion(index, value) {
      if (this.regions) {
        const regions = this.regions.map(region => ({ ...region }))
        regions[index] = value
        this.$emit('update:regions', regions)
      } else {
        this.$emit('update:region', value)
      }
    },
    onLoaded() {
      this.duration = this.$refs.videoRef?.duration || this.video?.duration || 0
      this.updateVideoRect()
      this.scheduleAssSubtitle(0)
    },
    onLoadedData() {
      this.updateVideoRect()
      if (this.$refs.videoRef?.paused) this.drawAssSubtitleFrame()
    },
    onSeeked() {
      if (this.$refs.videoRef?.paused) this.drawAssSubtitleFrame()
    },
    updateVideoRect() {
      const video = this.$refs.videoRef
      const screen = this.$refs.previewRef
      if (!video || !screen || !video.videoWidth || !video.videoHeight) {
        this.videoRect = null
        return
      }
      const screenRect = screen.getBoundingClientRect()
      const videoRect = video.getBoundingClientRect()
      // 视频在容器内以等比缩放居中显示，用实际渲染尺寸作为选择框的边界。
      this.videoRect = {
        left: videoRect.left - screenRect.left,
        top: videoRect.top - screenRect.top,
        width: videoRect.width,
        height: videoRect.height
      }
      this.$emit('video-rect', this.videoRect)
    },
    onTimeUpdate() {
      this.currentTime = this.$refs.videoRef?.currentTime || 0
      if (this.$refs.videoRef?.paused) this.drawAssSubtitleFrame()
    },
    togglePlay() {
      const el = this.$refs.videoRef
      if (!el) return
      if (el.paused) {
        el.play()
        this.playing = true
      } else {
        el.pause()
        this.playing = false
      }
    },
    seek(e) {
      const el = this.$refs.videoRef
      if (!el || !this.duration) return
      const rect = e.currentTarget.getBoundingClientRect()
      const ratio = (e.clientX - rect.left) / rect.width
      el.currentTime = ratio * this.duration
    }
  }
}
</script>

<style scoped lang="scss">
.video-preview {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: #fff;
  border: 1px solid #eee;
  border-radius: 8px;
  overflow: hidden;

  &__screen {
    position: relative;
    flex: 1;
    background: #1a1a1a;
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 360px;
  }

  &__video {
    max-width: 100%;
    max-height: 100%;
    display: block;
  }

  // JASSUB 会把 canvas 插到 video 后面，按视频实际渲染区域定位。
  &__screen ::v-deep canvas.JASSUB {
    position: absolute;
    z-index: 1;
    pointer-events: none;
  }

  &__overlay {
    position: absolute;
    overflow: hidden;
    // 透明的视频尺寸容器不能拦截其他区域框的鼠标事件。
    pointer-events: none;
  }

  &__subtitle-layer {
    position: absolute;
    display: flex;
    justify-content: center;
    align-items: flex-end;
    pointer-events: none;
  }

  &__subtitle {
    max-width: 90%;
    padding: 2px 4px;
    line-height: 1.3;
    text-align: center;
    white-space: nowrap;
    align-self: flex-end;
  }

  &__region {
    width: 100%;
    height: 100%;
    border: 2px dashed #ff7a00;
    background: rgba(255, 122, 0, 0.15);
    box-sizing: border-box;
  }

  &__empty {
    color: #666;
    font-size: 14px;
  }

  &__controls {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 12px;
    border-top: 1px solid #eee;
    background: #fafafa;
  }

  &__play {
    width: 28px;
    height: 28px;
    font-size: 12px;
    color: #ff7a00;
  }

  &__progress {
    flex: 1;
    height: 4px;
    background: #e8e8e8;
    border-radius: 2px;
    cursor: pointer;
    position: relative;
  }

  &__progress-bar {
    height: 100%;
    background: #ff7a00;
    border-radius: 2px;
  }

  &__time {
    font-size: 12px;
    color: #666;
    white-space: nowrap;
  }
}
</style>
