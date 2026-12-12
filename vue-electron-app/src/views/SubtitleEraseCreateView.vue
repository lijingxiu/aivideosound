<template>
  <div class="erase-create">
    <header class="page-head"><button class="back" @click="handleBack">‹</button><h2>字幕与水印擦除-新增</h2></header>
    <input ref="picker" type="file" multiple hidden accept="video/*,.mp4,.avi,.mov,.wmv,.mkv,.flv,.ts" @change="onFiles">
    <div class="workspace" :class="{ 'workspace--empty': !videos.length }">
      <VideoUploadArea v-if="!videos.length" @select="addVideos" />
      <template v-else>
        <VideoListPanel :videos="videos" :active-id="activeId" @upload="openPicker" @select="activeId = $event" @remove="removeVideo" />
        <div class="preview-wrap">
          <VideoPreview :video="activeVideo" :show-select-box="proMode && regions.length > 0" :regions="regions" :selected-region-index="selectedRegionIndex" select-label="擦除区域" @update:regions="regions = $event" @update:selected-region-index="selectedRegionIndex = $event" @remove-region="removeRegion" />
        </div>
      </template>
      <section class="settings">
        <div class="version-head"><a href="https://lcnmuld1uyxt.feishu.cn/wiki/Vm1CwvGAFi7zbMkOF9ucyZaGnwg" target="_blank" rel="noopener">版本使用说明</a></div>
        <div class="version-tabs" role="group" aria-label="擦除版本">
          <el-tooltip :content="standardTooltip" placement="top">
            <button type="button" class="version-tab" :class="{ 'is-active': versionTab === 'standard' }" :aria-pressed="versionTab === 'standard'" @click="changeVersion('standard')">标准版</button>
          </el-tooltip>
          <el-tooltip :content="proTooltip" placement="top">
            <button type="button" class="version-tab" :class="{ 'is-active': versionTab === 'pro' }" :aria-pressed="versionTab === 'pro'" @click="changeVersion('pro')">精细化版</button>
          </el-tooltip>
        </div>
        <div v-if="proMode" class="version-content">
            <p class="setting-note">注：设置对所有视频有效</p>
            <label class="choice"><input v-model="eraseType" type="radio" value="1"> 仅擦除字幕（支持中英文）</label>
            <small>识别并擦除视频下半部分（指定区域）的白色中英文内容</small>
            <label class="choice"><input v-model="eraseType" type="radio" value="2"> 擦除文字、水印及Logo</label>
            <small>识别并擦除视频指定区域的所有文字内容</small>
            <div class="option-buttons">
              <el-tooltip content="通过添加框选区精准控制擦除区域" placement="top">
                <button type="button" @click="addRegion" :disabled="regions.length >= 5"><i class="el-icon-plus" aria-hidden="true" /> 添加框选区 <span class="option-count">{{ regions.length }}/5</span></button>
              </el-tooltip>
              <el-tooltip content="通过添加时间段精准控制擦除范围" placement="top">
                <button type="button" @click="addTime" :disabled="times.length >= 5"><i class="el-icon-plus" aria-hidden="true" /> 添加时间段 <span class="option-count">{{ times.length }}/5</span></button>
              </el-tooltip>
            </div>
            <div v-if="regions.length" class="region-list">
              <div v-for="(region, index) in regions" :key="index" class="region-chip" :class="{ 'is-active': selectedRegionIndex === index }">
                <button type="button" class="region-select" :aria-pressed="selectedRegionIndex === index" @click="selectedRegionIndex = index">框选区 {{ index + 1 }}</button>
                <button type="button" class="region-remove" :aria-label="`删除框选区 ${index + 1}`" @click="removeRegion(index)">×</button>
              </div>
            </div>
            <div v-for="(item, index) in times" :key="item.id" class="time-row">
              <div class="time-row-head">
                <span><i class="el-icon-time" aria-hidden="true" /> 时间段 {{ index + 1 }}</span>
                <button type="button" class="remove-time" :aria-label="`删除时间段 ${index + 1}`" @click="removeTime(index)"><i class="el-icon-delete" aria-hidden="true" /></button>
              </div>
              <div class="time-fields">
                <label class="time-field"><span>开始时间</span><div class="time-input"><input v-model.number="item.start" type="number" min="0" step="0.1" aria-label="开始时间（秒）" @blur="normalizeTime(item, 'start')"><span>秒</span></div></label>
                <span class="time-separator">至</span>
                <label class="time-field"><span>结束时间</span><div class="time-input"><input v-model.number="item.end" type="number" min="0" step="0.1" aria-label="结束时间（秒）" @blur="normalizeTime(item, 'end')"><span>秒</span></div></label>
              </div>
            </div>
        </div>
        <div class="estimate" @click="pointsDetailVisible = true">积分消耗预估：<b>{{ totalPoints }}</b><span>›</span></div>
        <button class="submit" :disabled="!videos.length || submitting || (proMode && !eraseType)" @click="submit">提交</button>
      </section>
    </div>
    <SubmitProgressModal :visible="submitting" :current-step="step" :step-status="status" :items="videos" :completed-items="completedUploads" />
    <div v-if="pointsDetailVisible" class="custom-modal-mask" @click.self="pointsDetailVisible = false">
      <div class="custom-modal points-detail-modal">
        <div class="custom-modal-head">
          <span>积分消耗明细</span>
          <button type="button" class="custom-modal-close" @click="pointsDetailVisible = false">✕</button>
        </div>
        <div class="points-detail-body">
          <div class="points-detail-tip">每个视频单独计费，每30秒为1个计费单位，不足30秒按30秒计算</div>
          <div class="points-detail-divider"></div>
          <div v-for="item in pointDetails" :key="item.name" class="points-detail-row">
            <span>{{ item.name }}</span><b>{{ item.points }}积分</b>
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
import { MAX_VIDEO_COUNT, MAX_VIDEO_SIZE, MIN_VIDEO_DURATION, MAX_VIDEO_DURATION, SUPPORTED_VIDEO_EXT } from '@/constants/project'
import { getFileExt, getBaseName, naturalSort } from '@/utils/videoValidator'
import { fetchSubtitleEraseInfo, submitSubtitleErase } from '@/api/tool'
import { getOriginalUploadPolicy } from '@/api/project'

export default {
  name: 'SubtitleEraseCreateView',
  components: { VideoUploadArea, VideoListPanel, VideoPreview, SubmitProgressModal },
  data() { return { videos: [], activeId: '', proMode: false, versionTab: 'standard', eraseType: '', regions: [], selectedRegionIndex: -1, times: [], information: null, submitting: false, step: 0, status: 'active', completedUploads: 0, pointsDetailVisible: false, standardPoints: 50, proPoints: 100 } },
  computed: {
    activeVideo() { return this.videos.find(item => item.id === this.activeId) || this.videos[0] },
    totalPoints() { return this.videos.reduce((sum, video) => sum + Math.ceil((video.duration || 0) / 30) * (this.proMode ? this.proPoints : this.standardPoints), 0) },
    pointDetails() { return this.videos.map(video => ({ name: video.name, points: Math.ceil((video.duration || 0) / 30) * (this.proMode ? this.proPoints : this.standardPoints) })) },
    standardTooltip() { return `100积分/分钟，自动检测字幕并完成擦除，速度快、效果一般，适合通用场景（字幕为中英文、白色）` },
    proTooltip() { return '200积分/分钟，支持自动检测和指定区域擦除，擦除效果好、速度较慢，适合要求极高的场景' }
  },
  created() { this.loadInfo() },
  beforeDestroy() { this.videos.forEach(video => video.objectUrl && URL.revokeObjectURL(video.objectUrl)) },
  methods: {
    async loadInfo() { try { const response = await fetchSubtitleEraseInfo(); const data = response?.data || response; this.information = data; const config = data?.pointConfig || {}; this.standardPoints = Number(config.VideoErase) || 50; this.proPoints = Number(config.VideoErasePro) || 100 } catch (error) { console.warn('获取字幕擦除配置失败', error) } },
    handleBack() { if (!this.videos.length || this.submitting) return this.$router.push({ name: 'subtitle-erase' }); this.$confirm('已上传的视频和设置尚未提交，确定离开吗？', '提示', { confirmButtonText: '离开', cancelButtonText: '继续编辑', type: 'warning' }).then(() => this.$router.push({ name: 'subtitle-erase' })).catch(() => {}) },
    changeVersion(name) {
      if (name === this.versionTab) return
      const value = name === 'pro'
      if (value && !this.videos.length) { this.$message.warning('请先上传视频'); return }
      this.versionTab = name
      this.proMode = value
      if (!value) { this.eraseType = ''; this.regions = []; this.selectedRegionIndex = -1; this.times = [] }
    },
    openPicker() { this.$refs.picker.value = ''; this.$refs.picker.click() },
    onFiles(event) { this.addVideos(Array.from(event.target.files || [])); event.target.value = '' },
    readDuration(url) { return new Promise(resolve => { const video = document.createElement('video'); video.preload = 'metadata'; video.src = url; video.onloadedmetadata = () => { resolve(Number.isFinite(video.duration) ? video.duration : 0); video.src = '' }; video.onerror = () => resolve(0) }) },
    createThumbnail(url) { return new Promise(resolve => { const video = document.createElement('video'); video.muted = true; video.preload = 'metadata'; video.src = url; video.onloadedmetadata = () => { video.currentTime = 0.1 }; video.onseeked = () => { const canvas = document.createElement('canvas'); canvas.width = video.videoWidth || 320; canvas.height = video.videoHeight || 180; canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height); resolve(canvas.toDataURL('image/jpeg', 0.8)); video.src = '' }; video.onerror = () => resolve('') }) },
    async addVideos(files) {
      if (this.videos.length + files.length > MAX_VIDEO_COUNT) return this.$alert('单次任务不能超过100个视频', '提示', { type: 'warning' })
      const added = []; const invalid = []
      for (const file of files) {
        const ext = getFileExt(file.name); const objectUrl = URL.createObjectURL(file); const duration = await this.readDuration(objectUrl); const errors = []
        if (!SUPPORTED_VIDEO_EXT.includes(ext)) errors.push('格式不支持'); if (file.size > MAX_VIDEO_SIZE) errors.push('已超过1G'); if (duration < MIN_VIDEO_DURATION) errors.push('不足10秒'); if (duration > MAX_VIDEO_DURATION) errors.push('已超过60分钟')
        if (errors.length) { URL.revokeObjectURL(objectUrl); invalid.push(`${file.name} ${errors.join('、')}，请检查修改`); continue }
        added.push({ id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, name: file.name, file, size: file.size, duration, objectUrl, thumbnail: '' })
      }
      if (invalid.length) this.$alert(invalid.join('\n'), '上传校验失败', { type: 'warning' })
      this.videos = [...this.videos, ...added].sort(naturalSort); if (!this.activeId) this.activeId = this.videos[0]?.id || ''; await Promise.all(added.map(async video => { video.thumbnail = await this.createThumbnail(video.objectUrl) }))
    },
    removeVideo(id) { const video = this.videos.find(item => item.id === id); this.videos = this.videos.filter(item => item.id !== id); this.activeId = this.videos[0]?.id || ''; if (video?.objectUrl) URL.revokeObjectURL(video.objectUrl) },
    addRegion() {
      if (this.regions.length >= 5) return
      const positions = [0.7, 0.6, 0.5, 0.4, 0.3]
      const y = positions.find(position => !this.regions.some(region => Math.abs(region.y - position) < 0.04)) ?? positions[this.regions.length]
      this.regions.push({ x: 0.1, y, w: 0.8, h: 0.2 })
      this.selectedRegionIndex = this.regions.length - 1
    },
    removeRegion(index) {
      this.regions.splice(index, 1)
      if (this.selectedRegionIndex === index) this.selectedRegionIndex = Math.min(index, this.regions.length - 1)
      else if (this.selectedRegionIndex > index) this.selectedRegionIndex -= 1
    },
    addTime() {
      if (this.times.length < 5) {
        this.times.push({ id: Date.now(), start: 0, end: Math.floor((this.activeVideo?.duration || 10) * 10) / 10 })
      }
    },
    normalizeTime(item, key) {
      const value = Number(item[key])
      this.$set(item, key, Number.isFinite(value) ? Math.max(0, Number(value.toFixed(1))) : 0)
    },
    removeTime(index) { this.times.splice(index, 1) },
    async uploadFile(file, format, filePath) { const api = window.electronAPI; if (!api?.uploadOssFile) throw new Error('当前应用不支持 OSS 上传，请重新安装桌面客户端'); const response = await getOriginalUploadPolicy(format); const policy = response?.data || response; const path = filePath || api.getFilePath?.(file); if (!path) throw new Error(`无法读取待上传文件：${file.name}`); await api.uploadOssFile({ host: policy.host, policy, filePath: path, fileName: file.name }); return policy.fileKey },
    async firstFrame(video) {
      const api = window.electronAPI
      if (!api?.writeTempFile) throw new Error('当前应用不支持生成首帧图片，请重新安装桌面客户端')
      const el = document.createElement('video')
      el.preload = 'auto'
      el.muted = true
      el.src = video.objectUrl
      try {
        await new Promise((resolve, reject) => {
          el.onloadeddata = resolve
          el.onerror = () => reject(new Error(`读取视频首帧失败：${video.name}`))
        })
        if (!el.videoWidth || !el.videoHeight) throw new Error(`无法获取视频画面尺寸：${video.name}`)
        const canvas = document.createElement('canvas')
        canvas.width = el.videoWidth
        canvas.height = el.videoHeight
        const context = canvas.getContext('2d')
        if (!context) throw new Error('无法创建首帧图片')
        context.drawImage(el, 0, 0, canvas.width, canvas.height)
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.85))
        if (!blob) throw new Error(`生成视频首帧图片失败：${video.name}`)
        const fileName = `${getBaseName(video.name)}.jpg`
        const file = new File([blob], fileName, { type: 'image/jpeg' })
        const bytes = Array.from(new Uint8Array(await blob.arrayBuffer()))
        const path = await api.writeTempFile({ fileName, bytes })
        if (!path) throw new Error(`保存视频首帧图片失败：${video.name}`)
        return { file, path }
      } finally {
        el.removeAttribute('src')
        el.load()
      }
    },
    async uploadVideo(video) {
      if (video.uploaded) return video.uploaded
      const api = window.electronAPI
      let frame
      try {
        frame = await this.firstFrame(video)
        const sourcePath = api?.getFilePath?.(video.file)
        const videoKey = await this.uploadFile(video.file, getFileExt(video.name), sourcePath)
        const thumbKey = await this.uploadFile(frame.file, 'jpg', frame.path)
        const original = { name: video.name, videoUrl: videoKey, thumbUrl: thumbKey, videoDuration: Math.floor(video.duration), videoSize: Math.floor(video.size / 1024 / 1024) }
        this.$set(video, 'uploaded', original)
        return original
      } finally {
        if (frame?.path) await api?.removeTempFiles?.([frame.path])
      }
    },
    async submit() {
      if (!this.videos.length) return this.$message.warning('请上传视频')
      if (this.proMode && !this.eraseType) return this.$message.warning('请选择擦除方式')
      const invalidVideo = this.videos.find(video => {
        const ext = getFileExt(video.name)
        return !SUPPORTED_VIDEO_EXT.includes(ext) || video.size > MAX_VIDEO_SIZE || video.duration < MIN_VIDEO_DURATION || video.duration > MAX_VIDEO_DURATION
      })
      if (invalidVideo) {
        const errors = []
        if (!SUPPORTED_VIDEO_EXT.includes(getFileExt(invalidVideo.name))) errors.push('格式不支持')
        if (invalidVideo.size > MAX_VIDEO_SIZE) errors.push('已超过1G')
        if (invalidVideo.duration < MIN_VIDEO_DURATION) errors.push('不足10秒')
        if (invalidVideo.duration > MAX_VIDEO_DURATION) errors.push('已超过60分钟')
        return this.$alert(`${invalidVideo.name} ${errors.join('、')}，请检查修改`, '视频校验失败', { type: 'warning' })
      }
      this.times.forEach(item => { this.normalizeTime(item, 'start'); this.normalizeTime(item, 'end') })
      if (this.times.some(item => item.start < 0 || item.end <= item.start || this.videos.some(video => item.end > video.duration))) return this.$message.warning('时间段设置不合法，请检查')
      this.submitting = true; this.step = 0; this.status = 'active'; this.completedUploads = 0
      try {
        this.step = 1; const originals = []; for (const video of this.videos) { originals.push(await this.uploadVideo(video)); this.completedUploads += 1 } this.step = 2
        const localPoints = Number(this.$store.state.user?.points || 0); if (localPoints < this.totalPoints) { this.submitting = false; const buy = await this.$confirm('您的积分不足，无法提交此任务，立即购买积分？', '积分不足', { confirmButtonText: '立即购买', cancelButtonText: '取消', type: 'warning' }).then(() => true).catch(() => false); if (buy) this.$message.info('请前往积分购买页面'); return }
        const payload = { type: this.proMode ? Number(this.eraseType) : 3, originalListStr: JSON.stringify(originals), locationListStr: this.proMode ? JSON.stringify(this.regions.map(region => ({ top_left_x: region.x, top_left_y: region.y, bottom_right_x: region.x + region.w, bottom_right_y: region.y + region.h }))) : '', timeListStr: this.proMode ? JSON.stringify(this.times.map(item => ({ start_time: Number(item.start), end_time: Number(item.end) }))) : '' }
        await submitSubtitleErase(payload); this.status = 'done'; this.$message.success('任务提交成功'); setTimeout(() => this.$router.push({ name: 'subtitle-erase' }), 500)
      } catch (error) { this.submitting = false; this.status = 'active'; if (!error.messageShown) this.$alert(error.message || '提交失败，请稍后重试', '提交失败', { type: 'error' }) }
    }
  }
}
</script>

<style scoped lang="scss">
$primary: #ed6200;
.erase-create { position: fixed; inset: 0; z-index: 10; display: flex; flex-direction: column; padding: 10px 20px 20px; background: #fff; color: #333; overflow: hidden; }
.page-head { display: flex; align-items: center; gap: 6px; margin-bottom: 12px; } .page-head h2 { margin: 0; font-size: 18px; } .back { border: 0; background: transparent; font-size: 34px; color: #666; cursor: pointer;padding-bottom: 6px; }
.workspace { display: grid; grid-template-columns: 250px minmax(360px, 1fr) 360px; gap: 16px; flex: 1; min-height: 0; overflow: hidden; } .workspace--empty { grid-template-columns: minmax(0, 4fr) minmax(0, 3fr); }
.preview-wrap { min-width: 0; min-height: 0; } .settings { min-height: 0; overflow-y: auto; padding: 4px 8px; } .version-head { text-align: right; margin-bottom: 14px; } .version-head a { color: $primary; font-size: 12px; }
.version-tabs {
  display: flex;
  gap: 4px;
  margin-bottom: 8px;
  padding: 4px;
  background: #f7f7f9;
}
.version-tab {
  flex: 1;
  min-width: 0;
  height: 30px;
  padding: 0 12px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: #909399;
  font-size: 13px;
  cursor: pointer;
  transition: color .2s ease, background-color .2s ease, box-shadow .2s ease;
}
.version-tab:hover { color: $primary; }
.version-tab:focus-visible { outline: 2px solid $primary; outline-offset: -2px; }
.version-tab.is-active {
  color: $primary;
  background: #fff;
  box-shadow: 0 4px 12px rgba(0, 0, 0, .1);
}
.version-content { padding: 16px 0 12px; }
.setting-note { font-size: 12px; color: #888; margin: 14px 0; }
.choice { display: flex; align-items: center; gap: 6px; padding: 12px 10px 4px; background: #f4f5f7; font-size: 13px; line-height: 20px; cursor: pointer; } .choice input { flex-shrink: 0; width: 14px; height: 14px; margin: 0; accent-color: $primary; } .settings small { display: block; padding: 3px 10px 10px; background: #f4f5f7; color: #999; font-size: 11px; }
.option-buttons { display: flex; gap: 8px; margin-top: 18px; }
.option-buttons > .el-tooltip { display: flex; flex: 1; min-width: 0; }
.option-buttons button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  flex: 1;
  min-width: 0;
  padding: 9px 6px;
  border: 1px solid #ffd4b5;
  border-radius: 7px;
  background: #fff6ef;
  color: $primary;
  font-size: 12px;
  white-space: nowrap;
  transition: background .2s, border-color .2s;
}
.option-buttons button:hover:not(:disabled) { background: #ffeadb; border-color: $primary; }
.option-buttons button:disabled { opacity: .45; cursor: not-allowed; }
.option-count { font-size: 11px; opacity: .75; }
.region-list { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
.region-chip { display: flex; align-items: center; border: 1px solid #e5e7eb; border-radius: 6px; background: #fafafa; }
.region-chip.is-active { border-color: #ffb985; background: #fff6ef; }
.region-select { padding: 6px 8px; color: #606266; font-size: 12px; }
.region-chip.is-active .region-select { color: $primary; }
.region-remove { padding: 3px 7px; color: #909399; font-size: 17px; }
.region-remove:hover { color: #e64545; }
.time-row { padding: 12px; margin-top: 12px; border: 1px solid #ebeef3; border-radius: 9px; background: #fafbfc; font-size: 12px; }
.time-row-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; color: #606266; font-weight: 500; }
.time-row-head > span { display: flex; align-items: center; gap: 6px; }
.time-row-head .el-icon-time { color: $primary; font-size: 14px; }
.remove-time { display: flex; align-items: center; justify-content: center; width: 24px; height: 24px; border-radius: 5px; color: #909399; }
.remove-time:hover { background: #fff0f0; color: #e64545; }
.time-fields { display: flex; align-items: flex-end; gap: 10px; }
.time-field { flex: 1; min-width: 0; color: #909399; }
.time-field > span { display: block; margin-bottom: 6px; font-size: 11px; }
.time-input { display: flex; align-items: center; gap: 4px; padding: 0 8px; border: 1px solid #dcdfe6; border-radius: 6px; background: #fff; }
.time-input:focus-within { border-color: $primary; box-shadow: 0 0 0 2px rgba(237, 98, 0, .08); }
.time-input input { width: 100%; min-width: 0; height: 32px; padding: 0; border: 0; background: transparent; color: #303133; font-size: 12px; }
.time-input > span { flex-shrink: 0; color: #a8abb2; font-size: 11px; }
.time-separator { padding-bottom: 9px; color: #a8abb2; }
.option-buttons button:focus-visible, .region-select:focus-visible, .region-remove:focus-visible, .remove-time:focus-visible { outline: 2px solid $primary; outline-offset: 2px; }
.estimate { display: flex; align-items: center; justify-content: center; width: 100%; margin-top: 120px; border: 0; background: transparent; cursor: pointer; text-align: center; line-height: 1; } .estimate b { display: inline-flex; align-items: center; color: $primary; margin-left: 16px; line-height: 1; } .estimate span {padding-bottom: 4px; display: inline-flex; align-items: center; color: $primary; font-size: 25px; line-height: 1; margin-left: 8px; } .submit { width: 100%; height: 42px; margin-top: 14px; border: 0; border-radius: 4px; background: $primary; color: #fff; cursor: pointer; } .submit:disabled { opacity: .5; cursor: not-allowed; }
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
@media (max-width: 1000px) { .workspace { grid-template-columns: 210px 1fr; } .settings { grid-column: 1 / -1; } } @media (max-width: 760px) { .workspace, .workspace--empty { grid-template-columns: 1fr; overflow-y: auto; } }
</style>
