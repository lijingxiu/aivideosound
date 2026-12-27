<template>
  <transition name="home-notice">
    <div v-if="visible" class="home-notice" :class="{ 'home-notice--lifted': ballVisible }" role="alert">
      <span class="home-notice__icon">
        <AppIcon name="notice" :size="16" color="#ff7a00" />
      </span>
      <div class="home-notice__body">
        <p class="home-notice__label">公告</p>
        <p class="home-notice__text">{{ notice }}</p>
      </div>
      <button type="button" class="home-notice__close" aria-label="关闭公告" @click="closeNotice">
        <AppIcon name="close" :size="12" color="#b3a296" />
      </button>
    </div>
  </transition>
</template>

<script>
import { mapGetters } from 'vuex'
import AppIcon from '@/components/common/AppIcon.vue'

export default {
  name: 'HomeNotice',
  components: { AppIcon },
  data() {
    return { ballVisible: false }
  },
  computed: {
    ...mapGetters(['notice', 'noticeVisible']),
    visible() {
      return this.noticeVisible
    }
  },
  mounted() {
    this.syncBallVisible()
    window.addEventListener('qvt-export-state-change', this.syncBallVisible)
    window.addEventListener('storage', this.syncBallVisible)
  },
  beforeDestroy() {
    window.removeEventListener('qvt-export-state-change', this.syncBallVisible)
    window.removeEventListener('storage', this.syncBallVisible)
  },
  methods: {
    // 右下角的导出浮球和公告都贴右下角，浮球出现时把公告抬高一截避让
    syncBallVisible() {
      try {
        const state = JSON.parse(localStorage.getItem('qvt_export_floating_state') || '{}')
        this.ballVisible = state.floating === true
      } catch (error) {
        this.ballVisible = false
      }
    },
    closeNotice() {
      this.$store.commit('SET_NOTICE_CLOSED', this.notice)
    }
  }
}
</script>

<style scoped lang="scss">
$orange: #ff7a00;

.home-notice {
  position: fixed;
  right: 24px;
  bottom: 24px;
  z-index: 2100;
  display: flex;
  align-items: flex-start;
  gap: 10px;
  width: 320px;
  max-width: calc(100vw - 48px);
  padding: 14px 36px 14px 14px;
  box-sizing: border-box;
  border: 1px solid #ffe3c7;
  border-radius: 12px;
  background: linear-gradient(180deg, #fffaf4 0%, #fff 120%);
  box-shadow: 0 16px 38px rgba(23, 31, 52, 0.16), 0 2px 6px rgba(255, 122, 0, 0.08);
  transition: bottom 0.3s ease;
}

.home-notice--lifted {
  bottom: 108px;
}

.home-notice__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 26px;
  height: 26px;
  border-radius: 8px;
  background: rgba(255, 122, 0, 0.12);
}

.home-notice__body {
  flex: 1;
  min-width: 0;
}

.home-notice__label {
  margin: 0 0 4px;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: $orange;
}

.home-notice__text {
  margin: 0;
  max-height: 132px;
  overflow-y: auto;
  font-size: 13px;
  line-height: 1.7;
  color: #5b6472;
  word-break: break-word;
  white-space: pre-wrap;
}

.home-notice__close {
  position: absolute;
  top: 8px;
  right: 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  cursor: pointer;
  transition: background 0.2s ease, transform 0.2s ease, color 0.2s ease;

  &:hover {
    background: rgba(255, 122, 0, 0.1);
    transform: rotate(90deg);
  }
}

// Vue 2 transition 类名：enter/leave-to 表示起始与结束状态
.home-notice-enter-active {
  transition: opacity 0.32s ease, transform 0.42s cubic-bezier(0.22, 1.2, 0.36, 1);
}

.home-notice-leave-active {
  transition: opacity 0.2s ease, transform 0.24s ease;
}

.home-notice-enter,
.home-notice-leave-to {
  opacity: 0;
  transform: translateY(16px) scale(0.94);
}
</style>
