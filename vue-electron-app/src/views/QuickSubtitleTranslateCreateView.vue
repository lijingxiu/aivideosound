<template>
  <div class="subtitle-create subtitle-create--fullscreen">
    <header class="page-head">
        <button class="back" aria-label="返回" title="返回" @click="handleBack">‹</button>
        <h2>字幕提取与翻译-新增</h2>
      </header>

      <input ref="videoPicker" type="file" multiple accept="video/*,.mp4,.avi,.mov,.wmv,.mkv,.flv,.ts" hidden
             @change="handleVideoInput">

      <div class="workspace" :class="{ 'workspace--empty': !videos.length }">
        <VideoUploadArea v-if="!videos.length" @select="addVideos" />
        <template v-else>
          <VideoListPanel :videos="videos" :active-id="activeId" @upload="openVideoPicker"
                          @select="activeId = $event" @remove="removeVideo" />
          <VideoPreview :video="activeVideo" />
        </template>

        <section class="settings">
          <div class="setting-block language-row">
            <div class="setting-label">源语言</div>
            <el-select v-model="sourceLanguage" placeholder="请选择" class="full-select">
              <el-option v-for="language in sourceLanguages" :key="language.code" :label="language.name"
                         :value="language.code" :disabled="translateEnabled && language.code === targetLanguage" />
            </el-select>
          </div>

          <div class="setting-block">
            <div class="setting-label">字幕获取</div>
            <el-tabs v-model="subtitleType" type="border-card" class="subtitle-tabs">
              <el-tab-pane name="asr">
                <span slot="label">
                  <el-tooltip :content="asrTooltip" placement="top"><span>语音识别<small>（推荐）</small></span></el-tooltip>
                </span>
              </el-tab-pane>
              <el-tab-pane name="ocr">
                <span slot="label">
                  <el-tooltip :content="ocrTooltip" placement="top"><span>画面识别</span></el-tooltip>
                </span>
              </el-tab-pane>
            </el-tabs>
          </div>

          <div class="setting-block">
            <div class="switch-title">
              <span>翻译设置</span>
              <el-tooltip content="10积分/分钟，使用AI大模型智能翻译字幕" placement="top">
                <el-switch v-model="translateEnabled" active-color="#ed6200" inactive-color="#d9d9d9" />
              </el-tooltip>
            </div>
            <template v-if="translateEnabled">
              <div class="language-row">
                <div class="setting-label">目标语言</div>
                <el-select v-model="targetLanguage" placeholder="请选择" class="full-select">
                  <el-option v-for="language in destLanguageList" :key="language.code" :label="language.name"
                             :value="language.code" :disabled="language.code === sourceLanguage" />
                </el-select>
              </div>
              <div class="dictionary-wrap">
                <TranslationDictionary :source-language="sourceLanguage" :target-language="targetLanguage"
                                       :languages="languages" :shared-state="dictionarySettings" />
              </div>
            </template>
          </div>

          <button type="button" class="estimate" @click="pointsDetailVisible = true">
            <span>积分消耗预估：<b>{{ totalPoints }}</b></span>
            <span class="estimate-arrow" aria-hidden="true">›</span>
          </button>
          <button class="submit" :disabled="!videos.length || submitting" @click="submit">提交</button>
        </section>
      </div>

      <SubmitProgressModal :visible="submitting" :current-step="step" :step-status="status" />

      <div v-if="pointsDetailVisible" class="custom-modal-mask" @click.self="pointsDetailVisible = false">
        <div class="custom-modal points-detail-modal">
          <div class="custom-modal-head">
            <span>积分消耗明细</span>
            <button type="button" class="custom-modal-close" @click="pointsDetailVisible = false">✕</button>
          </div>
          <div class="points-detail-body">
            <div class="points-detail-tip">每个视频单独计费，每30秒为1个计费单位，不足30秒按30秒计算</div>
            <div class="points-detail-divider"></div>
            <div v-for="item in pointDetails" :key="item.label" class="points-detail-row">
              <span>{{ item.label }}</span><b>{{ item.points }}积分</b>
            </div>
            <div v-if="!pointDetails.length" class="points-detail-empty">请先上传视频</div>
            <div class="points-detail-note">当前积分消耗仅为预估，最终以实际消耗为准</div>
          </div>
        </div>
      </div>
  </div>
</template>

<script>
import VideoUploadArea from '@/components/project/VideoUploadArea.vue'
import VideoListPanel from '@/components/project/VideoListPanel.vue'
import VideoPreview from '@/components/project/VideoPreview.vue'
import SubmitProgressModal from '@/components/project/SubmitProgressModal.vue'
import TranslationDictionary from '@/components/project/TranslationDictionary.vue'
import { MAX_VIDEO_COUNT, SUPPORTED_CODECS, SUPPORTED_VIDEO_EXT, MAX_VIDEO_SIZE, MIN_VIDEO_DURATION, MAX_VIDEO_DURATION } from '@/constants/project'
import { naturalSort, getFileExt, getBaseName } from '@/utils/videoValidator'
import { fetchSubtitleRecognizeInfo, submitSubtitleRecognize } from '@/api/tool'
import { getOriginalUploadPolicy } from '@/api/project'

export default {
  name: 'QuickSubtitleTranslateCreateView',
  components: {
    VideoUploadArea,
    VideoListPanel,
    VideoPreview,
    SubmitProgressModal,
    TranslationDictionary
  },
  data: () => ({
    sourceLanguage: '',
    targetLanguage: '',
    subtitleType: 'asr',
    translateEnabled: false,
    videos: [],
    activeId: '',
    information: null,
    sourceLanguages: [],
    destLanguageList: [],
    dictionarySettings: { enabled: false, entries: [], selected: [] },
    pointsDetailVisible: false,
    submitting: false,
    step: 0,
    status: 'active'
  }),
  computed: {
    pointConfig() {
      const config = this.information?.pointConfig || {}
      return {
        transAI: Number(config.transAI) || 0,
        subtitleAsr: Number(config.subtitleAsr) || 0,
        subtitleOcr: Number(config.subtitleOcr) || 0
      }
    },
    asrTooltip() {
      return '8积分/分钟，ASR语音内容识别，适合有声音的视频'
    },
    ocrTooltip() {
      return '80积分/分钟，OCR提取字幕，速度慢，适合仅有画面的视频'
    },
    languages() {
      return [...this.sourceLanguages, ...this.destLanguageList]
        .filter((language, index, list) => list.findIndex(item => item.code === language.code) === index)
    },
    activeVideo() {
      return this.videos.find(video => video.id === this.activeId) || this.videos[0]
    },
    totalPoints() {
      return this.pointDetails.reduce((sum, item) => sum + item.points, 0)
    },
    pointDetails() {
      const recognized = this.subtitleType === 'asr' ? this.pointConfig.subtitleAsr : this.pointConfig.subtitleOcr
      const summary = []
      this.videos.forEach(video => {
        const units = Math.ceil((Number(video.duration) || 0) / 30)
        if (!units) return
        const recognizePoints = units * recognized
        if (recognizePoints > 0) this.mergeDetail(summary, this.subtitleType === 'asr' ? '语音识别' : '画面识别', recognizePoints)
        if (this.translateEnabled && this.pointConfig.transAI > 0) {
          this.mergeDetail(summary, '智能翻译', units * this.pointConfig.transAI)
        }
      })
      return summary
    },
    hasDraftContent() {
      return Boolean(this.videos.length || this.sourceLanguage || this.targetLanguage)
    },
  },
  watch: {
    translateEnabled(value) {
      if (!value) {
        this.targetLanguage = ''
        this.dictionarySettings = { enabled: false, entries: [], selected: [] }
      }
    }
  },
  created() {
    this.loadInformation()
  },
  beforeDestroy() {
    this.videos.forEach(video => {
      if (video.objectUrl && video.objectUrl.startsWith('blob:')) URL.revokeObjectURL(video.objectUrl)
    })
  },
  methods: {
    mergeDetail(summary, label, points) {
      const existing = summary.find(item => item.label === label)
      if (existing) existing.points += points
      else summary.push({ label, points })
    },
    async loadInformation() {
      try {
        const response = await fetchSubtitleRecognizeInfo()
        const data = response?.data || {}
        this.information = data
        this.sourceLanguages = data.fromLanguageList || []
        this.destLanguageList = data.destLanguageList || []
      } catch (error) {
        console.error('获取字幕提取配置失败', error)
      }
    },
    async handleBack() {
      if (this.submitting) return
      if (!this.hasDraftContent) return this.$router.push({ name: 'subtitle-translate' })
      try {
        await this.$confirm(
          '你填写的内容尚未提交，离开后将无法保留，已上传的视频和各项设置都会丢失。确定要离开吗？',
          '离开当前页面？',
          {
            confirmButtonText: '放弃并离开',
            cancelButtonText: '继续编辑',
            type: 'warning'
          }
        )
        this.$router.push({ name: 'subtitle-translate' })
      } catch (error) {
        // 用户选择继续编辑，停留在当前页面
      }
    },
    openVideoPicker() {
      const picker = this.$refs.videoPicker
      if (!picker) return
      picker.value = ''
      picker.click()
    },
    handleVideoInput(event) {
      const files = Array.from(event.target.files || [])
      if (files.length) this.addVideos(files)
      event.target.value = ''
    },
    readVideoDuration(objectUrl) {
      return new Promise(resolve => {
        const video = document.createElement('video')
        video.preload = 'metadata'
        video.src = objectUrl
        video.onloadedmetadata = () => {
          resolve(Number.isFinite(video.duration) ? video.duration : 0)
          video.src = ''
        }
        video.onerror = () => resolve(0)
      })
    },
    createThumbnail(objectUrl) {
      return new Promise(resolve => {
        const video = document.createElement('video')
        video.preload = 'metadata'
        video.muted = true
        video.src = objectUrl
        video.onloadedmetadata = () => {
          video.currentTime = Math.min(1, video.duration || 0)
        }
        video.onseeked = () => {
          const canvas = document.createElement('canvas')
          canvas.width = video.videoWidth || 320
          canvas.height = video.videoHeight || 180
          canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height)
          resolve(canvas.toDataURL('image/jpeg', 0.75))
          video.src = ''
        }
        video.onerror = () => resolve('')
      })
    },
    async readVideoCodec(file) {
      const api = window.electronAPI
      let filePath = file.path || ''
      try {
        filePath = api?.getFilePath?.(file) || filePath
      } catch (error) {
        console.warn('获取视频路径失败', error)
      }
      if (!api?.getVideoCodec || !filePath) return ''
      try {
        const codec = await api.getVideoCodec(filePath)
        return typeof codec === 'string' ? codec.trim().toLowerCase() : ''
      } catch (error) {
        console.warn('读取视频编码失败', error)
        return ''
      }
    },
    async cacheVideo(video) {
      const api = window.electronAPI
      if (!api?.cacheVideo || !video.file) return
      try {
        const sourcePath = api.getFilePath?.(video.file)
        const cached = await api.cacheVideo({
          id: video.id,
          name: video.name,
          size: video.size,
          duration: video.duration,
          sourcePath,
          thumbnail: video.thumbnail
        })
        this.$set(video, 'cachedPath', cached.path)
      } catch (error) {
        console.error('缓存视频失败', error)
      }
    },
    validateVideo(file, duration, codec) {
      const errors = []
      if (!SUPPORTED_VIDEO_EXT.includes(getFileExt(file.name))) errors.push('格式不支持')
      if (Number(file.size) > MAX_VIDEO_SIZE) errors.push('已超过1G')
      if (!Number.isFinite(duration) || duration <= 0) errors.push('无法读取视频时长')
      else if (duration < MIN_VIDEO_DURATION) errors.push('时长不能少于10秒')
      else if (duration > MAX_VIDEO_DURATION) errors.push('时长不能超过1小时')
      if (codec && !SUPPORTED_CODECS.includes(codec)) errors.push('编码格式不支持')
      return errors
    },
    async addVideos(files) {
      if (this.videos.length + files.length > MAX_VIDEO_COUNT) {
        return this.$alert('单次任务不能超过100个视频', '提示', { type: 'warning' })
      }
      const next = []
      const invalid = []
      for (const [index, file] of files.entries()) {
        const codec = await this.readVideoCodec(file)
        const objectUrl = URL.createObjectURL(file)
        const duration = await this.readVideoDuration(objectUrl)
        const errors = this.validateVideo(file, duration, codec)
        if (errors.length) {
          URL.revokeObjectURL(objectUrl)
          invalid.push(`${file.name}${errors.join('，')}，请检查修改`)
          continue
        }
        next.push({
          id: `${Date.now()}-${index}-${Math.random().toString(36).slice(2, 8)}`,
          name: file.name,
          size: file.size,
          duration,
          codec,
          objectUrl,
          thumbnail: '',
          file
        })
      }
      if (invalid.length) this.$alert(invalid.join('\n'), '上传校验失败', { type: 'warning' })
      this.videos = [...this.videos, ...next].sort(naturalSort)
      if (!this.activeId) this.activeId = this.videos[0]?.id || ''

      await Promise.all(next.map(async video => {
        video.thumbnail = await this.createThumbnail(video.objectUrl)
        await this.cacheVideo(video)
      }))
    },
    async removeVideo(id) {
      const video = this.videos.find(item => item.id === id)
      this.videos = this.videos.filter(item => item.id !== id)
      this.activeId = this.videos[0]?.id || ''
      if (video?.objectUrl?.startsWith('blob:')) URL.revokeObjectURL(video.objectUrl)
      if (window.electronAPI?.removeCachedVideo) {
        try {
          await window.electronAPI.removeCachedVideo(id)
        } catch (error) {
          console.error('删除视频缓存失败', error)
        }
      }
    },
    async uploadFileWithPolicy(file, extension, filePath) {
      const api = window.electronAPI
      if (!api?.uploadOssFile) throw new Error('当前应用不支持 OSS 上传，请重新安装桌面客户端')
      const policyResponse = await getOriginalUploadPolicy(extension)
      const policy = policyResponse?.data || policyResponse
      const resolvedPath = filePath || api.getFilePath?.(file)
      if (!resolvedPath) throw new Error(`无法读取待上传文件：${file?.name || extension}`)
      await api.uploadOssFile({
        host: policy.host,
        policy,
        filePath: resolvedPath,
        fileName: file?.name || extension
      })
      return policy.fileKey
    },
    async splitVideo(video) {
      const api = window.electronAPI
      if (!api?.splitVideoAudio || !api?.readTempFile) {
        throw new Error('当前应用不支持 FFmpeg 音视频拆分，请重新安装桌面客户端')
      }
      const sourcePath = video.file ? api.getFilePath?.(video.file) : video.path
      if (!sourcePath) throw new Error(`无法读取视频文件：${video.name}`)
      const paths = await api.splitVideoAudio({
        sourcePath,
        id: video.id,
        extension: getFileExt(video.name)
      })
      const muteBytes = await api.readTempFile(paths.mutePath)
      const audioBytes = await api.readTempFile(paths.audioPath)
      const muteFile = new File([muteBytes], 'video-mute.mp4', { type: 'video/mp4' })
      const audioFile = new File([audioBytes], `${getBaseName(video.name)}.m4a`, { type: 'audio/mp4' })
      return { paths, muteFile, audioFile }
    },
    async createFirstFrameFile(video) {
      const source = video.objectUrl
      if (!source) throw new Error(`无法读取视频首帧：${video.name}`)
      const element = document.createElement('video')
      element.preload = 'auto'
      element.muted = true
      element.playsInline = true
      element.src = source
      try {
        await new Promise((resolve, reject) => {
          element.onloadeddata = resolve
          element.onerror = () => reject(new Error(`读取视频首帧失败：${video.name}`))
        })
        const canvas = document.createElement('canvas')
        canvas.width = element.videoWidth || 320
        canvas.height = element.videoHeight || 180
        const context = canvas.getContext('2d')
        if (!context) throw new Error(`无法生成视频缩略图：${video.name}`)
        context.drawImage(element, 0, 0, canvas.width, canvas.height)
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.85))
        if (!blob) throw new Error(`生成视频缩略图失败：${video.name}`)
        const file = new File([blob], `${getBaseName(video.name)}.jpg`, { type: 'image/jpeg' })
        const api = window.electronAPI
        if (!api?.writeTempFile) throw new Error('当前应用不支持写入缩略图临时文件，请重新安装桌面客户端')
        const bytes = new Uint8Array(await blob.arrayBuffer())
        const tempPath = await api.writeTempFile({
          fileName: file.name,
          bytes: Array.from(bytes)
        })
        return { file, tempPath }
      } finally {
        element.src = ''
      }
    },
    async uploadVideo(video) {
      if (video.uploadedOriginal) return { ...video.uploadedOriginal }
      const media = await this.splitVideo(video)
      try {
        const videoKey = await this.uploadFileWithPolicy(media.muteFile, getFileExt(video.name), media.paths.mutePath)
        const audioKey = await this.uploadFileWithPolicy(media.audioFile, 'm4a', media.paths.audioPath)
        const thumb = await this.createFirstFrameFile(video)
        let thumbUrl
        try {
          thumbUrl = await this.uploadFileWithPolicy(thumb.file, 'jpg', thumb.tempPath)
        } finally {
          await window.electronAPI?.removeTempFiles?.([thumb.tempPath])
        }
        const uploadedOriginal = {
          name: video.name,
          videoMuteUrl: videoKey,
          audioUrl: audioKey,
          thumbUrl,
          videoDuration: Math.floor(Number(video.duration) || 0),
          videoSize: Math.floor((Number(video.size) || media.muteFile.size || 0) / (1024 * 1024))
        }
        this.$set(video, 'uploadedOriginal', uploadedOriginal)
        return { ...uploadedOriginal }
      } finally {
        await window.electronAPI?.removeTempFiles?.([media.paths.mutePath, media.paths.audioPath])
      }
    },
    async submit() {
      if (!this.videos.length) return this.$alert('请上传视频', '提示', { type: 'warning' })
      if (!this.sourceLanguage) return this.$alert('请选择源语言', '提示', { type: 'warning' })
      if (this.translateEnabled) {
        if (!this.targetLanguage) return this.$alert('请选择目标语言', '提示', { type: 'warning' })
        if (this.sourceLanguage === this.targetLanguage) {
          return this.$alert('源语言和目标语言不能相同', '提示', { type: 'warning' })
        }
      }
      this.submitting = true
      this.status = 'active'
      this.step = 0
      try {
        const originalList = []
        this.step = 1
        for (const video of this.videos) {
          originalList.push(await this.uploadVideo(video))
        }
        this.step = 2
        const payload = {
          fromLangCode: this.sourceLanguage,
          type: this.subtitleType === 'asr' ? 1 : 2,
          originalListStr: JSON.stringify(originalList)
        }
        if (this.translateEnabled) {
          payload.destLangCode = this.targetLanguage
          payload.transDictType = this.dictionarySettings.enabled ? 1 : 0
        }
        await submitSubtitleRecognize(payload)
        this.status = 'done'
        setTimeout(() => this.$router.push({ name: 'subtitle-translate' }), 700)
      } catch (error) {
        this.submitting = false
        this.status = 'active'
        if (!error.messageShown) this.$alert(error.message || '提交失败，请稍后重试', '提交失败', { type: 'error' })
      }
    }
  }
}
</script>

<style scoped lang="scss">
.subtitle-create {
  position: fixed;
  inset: 0;
  z-index: 10;
  box-sizing: border-box;
  padding: 10px 20px 20px;
  background: #fff;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  min-height: 0;
  width: 100vw;
  height: 100vh;
  color: #202733;
}

.page-head {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 12px;
  flex-shrink: 0;

  h2 {
    margin: 0;
    font-size: 18px;
    font-weight: 600;
    color: #333;
  }
}

.back {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  padding: 0 0 4px;
  border: 0;
  background: transparent;
  color: #666;
  font-size: 34px;
  line-height: 1;
  cursor: pointer;
  border-radius: 50%;

  &:hover {
    background: #f4f6f8;
  }
}

.workspace {
  display: grid;
  grid-template-columns: 250px minmax(360px, 1fr) 480px;
  gap: 16px;
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.workspace--empty {
  grid-template-columns: minmax(0, 4fr) minmax(0, 3fr);
}

.settings {
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 4px 8px 16px 2px;
}

.setting-block {
  margin-bottom: 18px;
}

.setting-label {
  margin-bottom: 8px;
  color: #333;
  font-size: 14px;
}

.full-select {
  width: 100%;

  ::v-deep .el-input__inner {
    height: 34px;
    line-height: 34px;
    border-radius: 6px;
  }

  ::v-deep .el-input__suffix,
  ::v-deep .el-input__suffix-inner {
    display: flex;
    align-items: center;
    height: 34px;
  }

  ::v-deep .el-input__icon {
    height: 34px;
    line-height: 34px;
  }
}

.switch-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
  color: #333;
  font-size: 14px;
}

.language-row {
  display: flex;
  align-items: center;
  gap: 12px;

  .setting-label {
    flex-shrink: 0;
    margin-bottom: 0;
  }

  .full-select {
    flex: 1;
    min-width: 0;
    width: auto;
  }
}

.dictionary-wrap {
  margin-top: 12px;
  padding: 4px 2px;

  ::v-deep .dict-toggle > span {
    font-size: 14px;
  }
}

.subtitle-tabs {
  display: inline-block;
  width: auto;
  vertical-align: top;
  overflow: hidden;

  ::v-deep .el-tabs__header {
    margin: 0;
    background: #f7f7f9;
    border: 0;
  }

  ::v-deep .el-tabs__nav-wrap::after {
    display: none;
  }

  ::v-deep .el-tabs__nav {
    border: 0;
  }

  ::v-deep .el-tabs__item {
    height: 36px;
    min-width: 112px;
    padding: 0 14px;
    border: 0;
    color: #888;
    line-height: 36px;
    text-align: center;
  }

  ::v-deep .el-tabs__item.is-active {
    border: 0;
    border-radius: 6px;
    background: #fff;
    box-shadow: 0 2px 8px rgba(0, 0, 0, .1);
    color: #333;
  }

  ::v-deep .el-tabs__content {
    display: none;
  }

  small {
    font-size: 12px;
  }
}

.estimate {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  padding: 0;
  margin-top: 22px;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;

  b {
    color: #ff7a00;
    margin-left: 6px;
  }
}

.estimate-arrow {
  display: inline-flex;
  align-items: center;
  height: 26px;
  color: #ed6200;
  font-size: 28px;
  font-weight: 600;
  line-height: 26px;
  transform: translateY(-3px);
}

.submit {
  width: 100%;
  height: 48px;
  margin-top: 12px;
  background: #ed6200;
  color: #fff;
  border: 0;
  border-radius: 6px;
  font-size: 18px;
  cursor: pointer;

  &:disabled {
    opacity: .45;
    cursor: not-allowed;
  }
}

.custom-modal-mask {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, .5);
}

.custom-modal {
  display: flex;
  flex-direction: column;
  max-width: calc(100vw - 40px);
  background: #fff;
  border-radius: 8px;
  overflow: hidden;
  box-shadow: 0 8px 30px rgba(0, 0, 0, .25);
}

.custom-modal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  font-size: 16px;
  color: #333;
  font-weight: 500;
}

.custom-modal-close {
  border: 0;
  background: transparent;
  font-size: 16px;
  color: #999;
  cursor: pointer;
}

.points-detail-modal {
  width: 420px;
}

.points-detail-body {
  padding: 0 24px 24px;
}

.points-detail-tip {
  color: #222;
  font-size: 15px;
  line-height: 1.55;
}

.points-detail-divider {
  height: 1px;
  margin: 14px 0 20px;
  background: #222;
}

.points-detail-row {
  display: flex;
  justify-content: space-between;
  padding: 9px 16px;
  color: #222;
  font-size: 15px;
}

.points-detail-row b {
  font-weight: 400;
}

.points-detail-note,
.points-detail-empty {
  padding: 8px 16px 0;
  color: #999;
  font-size: 13px;
}

.points-detail-empty {
  text-align: center;
}

@media (max-width: 1100px) {
  .workspace {
    grid-template-columns: 210px 1fr;
  }

  .workspace--empty {
    grid-template-columns: 210px 1fr;
  }

  .settings {
    grid-column: 1 / -1;
  }
}

@media (max-width: 800px) {
  .workspace,
  .workspace--empty {
    grid-template-columns: 1fr;
  }

  .settings {
    grid-column: auto;
  }
}
</style>
