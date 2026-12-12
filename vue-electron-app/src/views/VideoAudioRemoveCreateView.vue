<template>
  <div class="audio-remove-create">
    <header class="page-head"><button class="back" style="padding-bottom: 6px;" aria-label="返回" @click="handleBack">‹</button><h2>视频去背景音-新增</h2></header>
    <input ref="videoPicker" type="file" multiple accept="video/*,.mp4,.avi,.mov,.wmv,.mkv,.flv,.ts" hidden @change="handleVideoInput">
    <div class="workspace" :class="{ 'workspace--empty': !videos.length }">
      <VideoUploadArea v-if="!videos.length" @select="addVideos" />
      <template v-else>
        <VideoListPanel :videos="videos" :active-id="activeId" @upload="openVideoPicker" @select="activeId = $event" @remove="removeVideo" />
        <VideoPreview :video="activeVideo" />
      </template>
      <section class="settings">
        <div class="setting-block">
          <div class="setting-label">去除选项</div>
          <el-radio-group v-model="removeType">
            <el-radio :label="1">仅去除背景音</el-radio>
            <el-radio :label="2">去除背景音及音效</el-radio>
          </el-radio-group>
        </div>
        <div class="point-summary">
          <button type="button" class="estimate" :disabled="!videos.length" @click="pointsDetailVisible = true">
            <span>积分消耗预估：<b>{{ totalPoints || '--' }}</b></span><span v-if="videos.length" class="estimate-arrow">›</span>
          </button>
          <button class="submit" :disabled="!videos.length || submitting" @click="submit">提交</button>
        </div>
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
          <div v-for="item in pointDetails" :key="item.label" class="points-detail-row"><span>{{ item.label }}</span><b>{{ item.points }}积分</b></div>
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
import { MAX_VIDEO_COUNT, SUPPORTED_CODECS, SUPPORTED_VIDEO_EXT, MAX_VIDEO_SIZE, MIN_VIDEO_DURATION, MAX_VIDEO_DURATION } from '@/constants/project'
import { naturalSort, getFileExt, getBaseName } from '@/utils/videoValidator'
import { fetchAudioRemoveInfo, submitAudioRemove } from '@/api/tool'
import { fetchProjectInfo, getOriginalUploadPolicy } from '@/api/project'

export default {
  name: 'VideoAudioRemoveCreateView',
  components: { VideoUploadArea, VideoListPanel, VideoPreview, SubmitProgressModal },
  data: () => ({ videos: [], activeId: '', removeType: 1, information: null, submitting: false, step: 0, status: 'active', pointsDetailVisible: false }),
  computed: {
    activeVideo() { return this.videos.find(video => video.id === this.activeId) || this.videos[0] },
    pointPerUnit() { return Number(this.information?.pointConfig?.removeBgAudio) || 10 },
    pointDetails() { return this.videos.length ? [{ label: '人声背景音分离', points: this.totalPoints }] : [] },
    totalPoints() { return this.videos.reduce((sum, video) => sum + Math.ceil((Number(video.duration) || 0) / 30) * this.pointPerUnit, 0) },
    hasDraftContent() { return this.videos.length > 0 }
  },
  created() { this.loadInformation() },
  beforeDestroy() { this.videos.forEach(video => { if (video.objectUrl?.startsWith('blob:')) URL.revokeObjectURL(video.objectUrl) }) },
  methods: {
    async loadInformation() {
      try { const response = await fetchAudioRemoveInfo(); this.information = response?.data || response } catch (error) { console.warn('获取去背景音配置失败', error) }
    },
    async handleBack() {
      if (this.submitting) return
      if (!this.hasDraftContent) return this.$router.push({ name: 'video-audio-remove' })
      try { await this.$confirm('你填写的内容尚未提交，离开后将无法保留。确定要离开吗？', '离开当前页面？', { confirmButtonText: '放弃并离开', cancelButtonText: '继续编辑', type: 'warning' }); this.$router.push({ name: 'video-audio-remove' }) } catch (error) { /* keep editing */ }
    },
    openVideoPicker() { const picker = this.$refs.videoPicker; if (picker) { picker.value = ''; picker.click() } },
    handleVideoInput(event) { const files = Array.from(event.target.files || []); if (files.length) this.addVideos(files); event.target.value = '' },
    readVideoDuration(url) { return new Promise(resolve => { const video = document.createElement('video'); video.preload = 'metadata'; video.src = url; video.onloadedmetadata = () => { resolve(Number.isFinite(video.duration) ? video.duration : 0); video.src = '' }; video.onerror = () => resolve(0) }) },
    createThumbnail(url) { return new Promise(resolve => { const video = document.createElement('video'); video.preload = 'metadata'; video.muted = true; video.src = url; video.onloadedmetadata = () => { video.currentTime = Math.min(1, video.duration || 0) }; video.onseeked = () => { const canvas = document.createElement('canvas'); canvas.width = video.videoWidth || 320; canvas.height = video.videoHeight || 180; canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height); resolve(canvas.toDataURL('image/jpeg', 0.75)); video.src = '' }; video.onerror = () => resolve('') }) },
    async readVideoCodec(file) { const api = window.electronAPI; let path = file.path || ''; try { path = api?.getFilePath?.(file) || path } catch (error) { console.warn('获取视频路径失败', error) } if (!api?.getVideoCodec || !path) return ''; try { return String(await api.getVideoCodec(path) || '').trim().toLowerCase() } catch (error) { return '' } },
    validateVideo(file, duration, codec) {
      const errors = []
      if (!SUPPORTED_VIDEO_EXT.includes(getFileExt(file.name))) errors.push('格式不支持')
      if (Number(file.size) > MAX_VIDEO_SIZE) errors.push('已超过1G')
      if (duration < MIN_VIDEO_DURATION) errors.push('时长不能短于10秒')
      if (duration > MAX_VIDEO_DURATION) errors.push('已超过60分钟')
      if (codec && !SUPPORTED_CODECS.includes(codec)) errors.push('编码格式不支持')
      return errors
    },
    async addVideos(files) {
      if (this.videos.length + files.length > MAX_VIDEO_COUNT) return this.$alert('单次任务不能超过100个视频', '提示', { type: 'warning' })
      const next = []; const invalid = []
      for (const [index, file] of files.entries()) {
        const objectUrl = URL.createObjectURL(file); const duration = await this.readVideoDuration(objectUrl); const codec = await this.readVideoCodec(file); const errors = this.validateVideo(file, duration, codec)
        if (errors.length) { URL.revokeObjectURL(objectUrl); invalid.push(`${file.name}：${errors.join('，')}`); continue }
        next.push({ id: `${Date.now()}-${index}-${Math.random().toString(36).slice(2, 8)}`, name: file.name, size: file.size, duration, codec, objectUrl, thumbnail: '', file })
      }
      if (invalid.length) this.$alert(`${invalid.join('\n')}，请检查修改`, '上传校验失败', { type: 'warning' })
      this.videos = [...this.videos, ...next].sort(naturalSort); if (!this.activeId) this.activeId = this.videos[0]?.id || ''
      await Promise.all(next.map(async video => { video.thumbnail = await this.createThumbnail(video.objectUrl) }))
    },
    removeVideo(id) { const video = this.videos.find(item => item.id === id); this.videos = this.videos.filter(item => item.id !== id); this.activeId = this.videos[0]?.id || ''; if (video?.objectUrl?.startsWith('blob:')) URL.revokeObjectURL(video.objectUrl) },
    async uploadFileWithPolicy(file, extension, filePath) {
      const api = window.electronAPI; if (!api?.uploadOssFile) throw new Error('当前应用不支持 OSS 上传，请重新安装桌面客户端')
      const policyResponse = await getOriginalUploadPolicy(extension); const policy = policyResponse?.data || policyResponse; const resolvedPath = filePath || api.getFilePath?.(file); if (!resolvedPath) throw new Error(`无法读取待上传文件：${file?.name || extension}`)
      await api.uploadOssFile({ host: policy.host, policy, filePath: resolvedPath, fileName: file?.name || extension }); return policy.fileKey
    },
    async splitVideo(video) {
      const api = window.electronAPI; if (!api?.splitVideoAudio || !api?.readTempFile) throw new Error('当前应用不支持 FFmpeg 音视频拆分，请重新安装桌面客户端')
      const sourcePath = api.getFilePath?.(video.file) || video.path; if (!sourcePath) throw new Error(`无法读取视频文件：${video.name}`)
      const paths = await api.splitVideoAudio({ sourcePath, id: video.id, extension: getFileExt(video.name) }); const muteBytes = await api.readTempFile(paths.mutePath); const audioBytes = await api.readTempFile(paths.audioPath)
      return { paths, muteFile: new File([muteBytes], 'video-mute.mp4', { type: 'video/mp4' }), audioFile: new File([audioBytes], `${getBaseName(video.name)}.m4a`, { type: 'audio/mp4' }) }
    },
    async createFirstFrameFile(video) {
      const element = document.createElement('video'); element.preload = 'auto'; element.muted = true; element.src = video.objectUrl
      await new Promise((resolve, reject) => { element.onloadeddata = resolve; element.onerror = () => reject(new Error(`读取视频首帧失败：${video.name}`)) })
      const canvas = document.createElement('canvas'); canvas.width = element.videoWidth || 320; canvas.height = element.videoHeight || 180; canvas.getContext('2d').drawImage(element, 0, 0, canvas.width, canvas.height); const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.85)); element.src = ''
      const api = window.electronAPI; if (!blob || !api?.writeTempFile) throw new Error('无法生成视频缩略图')
      const tempPath = await api.writeTempFile({ fileName: `${getBaseName(video.name)}.jpg`, bytes: Array.from(new Uint8Array(await blob.arrayBuffer())) }); return { file: new File([blob], `${getBaseName(video.name)}.jpg`, { type: 'image/jpeg' }), tempPath }
    },
    async uploadVideo(video) {
      if (video.uploadedOriginal) return { ...video.uploadedOriginal }; const media = await this.splitVideo(video)
      try {
        const videoKey = await this.uploadFileWithPolicy(media.muteFile, getFileExt(video.name), media.paths.mutePath); const audioKey = await this.uploadFileWithPolicy(media.audioFile, 'm4a', media.paths.audioPath); const thumb = await this.createFirstFrameFile(video); let thumbKey
        try { thumbKey = await this.uploadFileWithPolicy(thumb.file, 'jpg', thumb.tempPath) } finally { await window.electronAPI?.removeTempFiles?.([thumb.tempPath]) }
        const original = { name: video.name, videoMuteUrl: videoKey, audioUrl: audioKey, thumbUrl: thumbKey, videoDuration: Math.floor(video.duration), videoSize: Math.floor(video.size / (1024 * 1024)) }; this.$set(video, 'uploadedOriginal', original); return original
      } finally { await window.electronAPI?.removeTempFiles?.([media.paths.mutePath, media.paths.audioPath]) }
    },
    async getLatestPoints() {
      const response = await fetchProjectInfo(); const data = response?.data || response; return Number(data?.points ?? data?.point ?? data?.userPoints ?? data?.balance ?? this.$store.state.user?.points ?? 0)
    },
    async submit() {
      if (!this.videos.length) return this.$alert('请上传视频', '提示', { type: 'warning' })
      const latestPoints = await this.getLatestPoints().catch(() => Number(this.$store.state.user?.points || 0))
      if (latestPoints < this.totalPoints) {
        try { await this.$confirm('您的积分不足，无法提交此任务，立即购买积分？', '提示', { confirmButtonText: '立即购买', cancelButtonText: '取消', type: 'warning' }); this.$message.info('积分购买功能即将开放') } catch (error) { /* cancelled */ }
        return
      }
      this.submitting = true; this.step = 1; this.status = 'active'
      try { const originalList = []; for (const video of this.videos) originalList.push(await this.uploadVideo(video)); this.step = 2; await submitAudioRemove({ type: this.removeType, originalListStr: JSON.stringify(originalList) }); this.status = 'done'; setTimeout(() => this.$router.push({ name: 'video-audio-remove' }), 700) } catch (error) { this.submitting = false; this.status = 'active'; if (!error.messageShown) this.$alert(error.message || '提交失败，请稍后重试', '提交失败', { type: 'error' }) }
    }
  }
}
</script>

<style scoped lang="scss">
$primary: #ed6200;
.audio-remove-create { position: fixed; inset: 0; z-index: 10; box-sizing: border-box; padding: 20px 36px; background: #fff; overflow: hidden; display: flex; flex-direction: column; color: #202733; }
.page-head { display: flex; align-items: center; gap: 8px; min-height: 36px; margin-bottom: 14px; } .page-head h2 { margin: 0; font-size: 18px; font-weight: 600; line-height: 36px; } .back { display: inline-flex; align-items: center; justify-content: center; width: 30px; height: 36px; padding: 0; border: 0; background: transparent; color: #666; font-size: 34px; line-height: 1; cursor: pointer; }
.workspace { display: grid; grid-template-columns: 170px minmax(360px, 1fr) 340px; gap: 24px; flex: 1; min-height: 0; overflow: hidden; } .workspace--empty { grid-template-columns: minmax(0, 1.35fr) minmax(280px, .9fr); }
.video-side { min-width: 0; overflow: auto; } .upload-button { margin-bottom: 6px; width: 100px; } .upload-button:hover { border-color: $primary; color: $primary; } .side-tip { margin: 0 0 12px; color: #555; font-size: 12px; }
.settings { padding-top: 34px; min-width: 0; position: relative; } .setting-block { margin-bottom: 24px; } .setting-label { margin-bottom: 16px; font-size: 14px; } .setting-block ::v-deep .el-radio { margin-right: 22px; } .setting-block ::v-deep .el-radio__input.is-checked .el-radio__inner { border-color: $primary; background: $primary; } .setting-block ::v-deep .el-radio__input.is-checked + .el-radio__label { color: #333; }
.point-summary { position: absolute; right: 0; bottom: 32px; width: 100%; text-align: center; } .estimate { display: block; width: 100%; padding: 10px 0; border: 0; background: transparent; color: #333; cursor: pointer; } .estimate b { color: $primary; font-weight: 600; } .estimate-arrow { margin-left: 10px; color: $primary; font-size: 20px; } .submit { width: 220px; height: 38px; border: 0; border-radius: 4px; background: $primary; color: #fff; font-size: 14px; cursor: pointer; } .submit:disabled { background: #f2b58d; cursor: not-allowed; }
.custom-modal-mask { position: fixed; inset: 0; z-index: 9999; display: flex; align-items: center; justify-content: center; background: rgba(0, 0, 0, .5); }
.custom-modal { width: 620px; max-width: calc(100vw - 40px); max-height: calc(100vh - 60px); display: flex; flex-direction: column; background: #fff; border-radius: 8px; overflow: hidden; box-shadow: 0 8px 30px rgba(0, 0, 0, .25); }
.custom-modal-head { display: flex; align-items: center; justify-content: space-between; padding: 16px 20px; color: #333; font-size: 16px; font-weight: 500; }
.custom-modal-close { border: 0; background: transparent; color: #999; font-size: 16px; cursor: pointer; }
.points-detail-modal { width: 420px; }
.points-detail-body { padding: 0 24px 24px; }
.points-detail-tip { color: #222; font-size: 16px; line-height: 1.55; }
.points-detail-divider { height: 1px; margin: 14px 0 20px; background: #222; }
.points-detail-row { display: flex; justify-content: space-between; padding: 9px 16px; color: #222; font-size: 15px; }
.points-detail-row b { font-weight: 400; }
.points-detail-note, .points-detail-empty { padding: 8px 16px 0; color: #999; font-size: 13px; }
.points-detail-empty { text-align: center; }
@media (max-width: 900px) { .audio-remove-create { padding: 16px; } .workspace { grid-template-columns: 150px minmax(300px, 1fr) 280px; gap: 12px; } .submit { width: 100%; } }
</style>
