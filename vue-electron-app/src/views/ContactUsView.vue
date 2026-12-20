<template>
  <AppLayout>
    <div class="contact-page">
      <div class="contact-inner">
        <el-skeleton v-if="loading" class="contact-skeleton" :rows="8" animated />

        <el-alert
          v-else-if="errorMessage"
          :title="errorMessage"
          type="error"
          show-icon
          :closable="false"
          class="contact-alert"
        >
          <el-button type="text" @click="loadHelpInfo">重新加载</el-button>
        </el-alert>

        <template v-else>
          <section class="contact-card">
            <header class="section-head">
              <span class="section-head__icon">
                <AppIcon name="phone" :size="18" color="#ff7a00" />
              </span>
              <div class="section-head__text">
                <h2>扫码联系我们</h2>
                <p>添加官方客服或商务合作微信，我们会尽快为您解答</p>
              </div>
            </header>

            <div v-if="qrList.length" class="qr-grid">
              <article v-for="(item, index) in qrList" :key="`${index}-${item.url}`" class="qr-card">
                <div class="qr-card__frame">
                  <img
                    v-if="!failedQr[item.url]"
                    :key="`${item.url}-${retryToken[item.url] || 0}`"
                    :src="item.url"
                    :alt="item.title"
                    class="qr-card__img"
                    referrerpolicy="no-referrer"
                    @error="handleQrError(item.url)"
                  />
                  <div v-else class="qr-card__fallback">
                    <AppIcon name="reload" :size="20" color="#c9ced6" />
                    <span>二维码加载失败</span>
                    <button type="button" class="qr-card__retry" @click="retryQr(item.url)">重新加载</button>
                  </div>
                  <span class="qr-card__scan">微信扫一扫</span>
                </div>
                <p class="qr-card__title">{{ item.title }}</p>
              </article>
            </div>
            <el-empty v-else description="暂无联系方式" :image-size="72" />
          </section>

          <section class="contact-card">
            <header class="section-head">
              <span class="section-head__icon">
                <AppIcon name="contact" :size="18" color="#ff7a00" />
              </span>
              <div class="section-head__text">
                <h2>常见问题</h2>
                <p>关于积分、算力与译制流程的高频疑问</p>
              </div>
            </header>

            <div v-if="questionList.length" class="faq-list">
              <div
                v-for="(item, index) in questionList"
                :key="`${index}-${item.ask}`"
                class="faq-item"
                :class="{ 'is-open': openIndex === index }"
              >
                <button type="button" class="faq-question" @click="toggle(index)">
                  <span class="faq-question__mark">Q</span>
                  <span class="faq-question__text">{{ item.ask }}</span>
                  <AppIcon name="arrow-down" :size="12" class="faq-question__arrow" />
                </button>
                <el-collapse-transition>
                  <div v-show="openIndex === index" class="faq-answer">{{ item.answer }}</div>
                </el-collapse-transition>
              </div>
            </div>
            <el-empty v-else description="暂无常见问题" :image-size="72" />
          </section>
        </template>
      </div>
    </div>
  </AppLayout>
</template>

<script>
import AppLayout from '@/components/layout/AppLayout.vue'
import AppIcon from '@/components/common/AppIcon.vue'
import { fetchHelpInfo } from '@/api/home'

export default {
  name: 'ContactUsView',
  components: { AppLayout, AppIcon },
  data() {
    return {
      loading: false,
      errorMessage: '',
      qrList: [],
      questionList: [],
      openIndex: 0,
      failedQr: {},
      retryToken: {}
    }
  },
  created() {
    this.loadHelpInfo()
  },
  methods: {
    async loadHelpInfo() {
      this.loading = true
      this.errorMessage = ''
      try {
        const response = await fetchHelpInfo()
        const envelope = response?.data || response
        const result = envelope?.data || envelope
        this.qrList = Array.isArray(result?.qrcode) ? result.qrcode : []
        this.questionList = Array.isArray(result?.question) ? result.question : []
        this.openIndex = this.questionList.length ? 0 : -1
      } catch (error) {
        this.qrList = []
        this.questionList = []
        this.errorMessage = error?.message || '获取帮助信息失败，请稍后重试'
      } finally {
        this.loading = false
      }
    },
    toggle(index) {
      this.openIndex = this.openIndex === index ? -1 : index
    },
    handleQrError(url) {
      this.failedQr = { ...this.failedQr, [url]: true }
    },
    retryQr(url) {
      // 清掉失败标记并换 key，强制浏览器重新发起图片请求
      const next = { ...this.failedQr }
      delete next[url]
      this.failedQr = next
      this.retryToken = { ...this.retryToken, [url]: (this.retryToken[url] || 0) + 1 }
    }
  }
}
</script>

<style scoped lang="scss">
$primary: #ff7a00;
$text: #1f2329;
$text-sub: #6b7280;
$text-muted: #9aa1a9;
$border: #eef0f3;

.contact-page {
  padding: 4px 0 24px;
}

.contact-inner {
  display: flex;
  flex-direction: column;
  gap: 16px;
  max-width: 860px;
  margin: 0 auto;
}

.contact-skeleton {
  padding: 24px;
  background: #fff;
  border: 1px solid $border;
  border-radius: 16px;
}

.contact-alert {
  border-radius: 12px;
}

.contact-card {
  padding: 22px 24px 24px;
  background: #fff;
  border: 1px solid $border;
  border-radius: 16px;
  box-shadow: 0 8px 24px rgba(23, 31, 52, 0.04);
}

.section-head {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 18px;
}

.section-head__icon {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  flex-shrink: 0;
  background: #fff6ed;
  border: 1px solid #ffe3c7;
  border-radius: 10px;
}

.section-head__text {
  h2 {
    margin: 0;
    color: $text;
    font-size: 16px;
    font-weight: 600;
  }

  p {
    margin: 4px 0 0;
    color: $text-muted;
    font-size: 12.5px;
    line-height: 1.6;
  }
}

.qr-grid {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 20px;
}

.qr-card {
  flex: 0 0 176px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 12px 10px 10px;
  background: linear-gradient(180deg, #fffaf5 0%, #fff 70%);
  border: 1px solid #f3ece4;
  border-radius: 14px;
  transition: all 0.2s;

  &:hover {
    border-color: #ffd3a8;
    box-shadow: 0 12px 26px rgba(255, 122, 0, 0.12);
    transform: translateY(-3px);
  }
}

.qr-card__frame {
  position: relative;
  display: grid;
  place-items: center;
  width: 150px;
  height: 150px;
  background: #fff;
  border: 1px solid $border;
  border-radius: 12px;
  overflow: hidden;

  &::after {
    content: '';
    position: absolute;
    inset: 5px;
    border: 1px dashed #f2ddd0;
    border-radius: 8px;
    pointer-events: none;
  }
}

.qr-card__img {
  width: 100%;
  height: 100%;
  padding: 8px;
  box-sizing: border-box;
  object-fit: contain;
  display: block;
}

.qr-card__retry {
  padding: 3px 10px;
  color: $primary;
  font-family: inherit;
  font-size: 12px;
  background: #fff6ed;
  border: 1px solid #ffe3c7;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.15s;

  &:hover {
    background: #ffeeda;
    border-color: #ffcf9e;
  }
}

.qr-card__fallback {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  color: $text-muted;
  font-size: 12px;
}

.qr-card__scan {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  padding: 3px 0;
  color: $primary;
  font-size: 11px;
  text-align: center;
  letter-spacing: 0.5px;
  background: rgba(255, 246, 237, 0.92);
  opacity: 0;
  transition: opacity 0.2s;
}

.qr-card:hover .qr-card__scan {
  opacity: 1;
}

.qr-card__title {
  margin: 0;
  color: $text-sub;
  font-size: 13px;
  text-align: center;
}

.faq-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.faq-item {
  overflow: hidden;
  border: 1px solid $border;
  border-radius: 12px;
  background: #fff;
  transition: border-color 0.2s, box-shadow 0.2s;

  &.is-open {
    border-color: #ffdcbb;
    box-shadow: 0 8px 20px rgba(255, 122, 0, 0.08);
  }
}

.faq-question {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 13px 16px;
  font-family: inherit;
  text-align: left;
  background: transparent;
  border: 0;
  cursor: pointer;
}

.faq-question__mark {
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  flex-shrink: 0;
  color: $primary;
  font-size: 12px;
  font-weight: 700;
  background: #fff6ed;
  border: 1px solid #ffe3c7;
  border-radius: 6px;
}

.faq-question__text {
  flex: 1;
  color: $text;
  font-size: 14px;
  font-weight: 600;
  line-height: 1.6;
}

.faq-question__arrow {
  color: $text-muted;
  transition: transform 0.2s;

  .is-open & {
    color: $primary;
    transform: rotate(180deg);
  }
}

.faq-answer {
  padding: 0 16px 14px 46px;
  color: $text-sub;
  font-size: 13px;
  line-height: 1.9;
  white-space: pre-line;
}

@media (max-width: 720px) {
  .qr-grid {
    gap: 14px;
  }

  .qr-card {
    flex: 0 0 160px;
    padding: 12px 10px;
  }

  .qr-card__frame {
    width: 140px;
    height: 140px;
  }
}
</style>
