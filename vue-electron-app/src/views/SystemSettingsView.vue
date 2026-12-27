<template>
  <AppLayout>
    <div class="settings-page">
      <div class="settings-inner">
        <section class="hero-card">
          <div class="hero-card__glow" aria-hidden="true"></div>
          <span class="hero-card__logo">
            <AppIcon name="video" :size="22" color="#fff" />
          </span>
          <div class="hero-card__text">
            <div class="hero-card__name-row">
              <h2>千音传译</h2>
              <span class="hero-card__badge">{{ appVersion }}</span>
            </div>
            <p>一站式视频译制创作平台</p>
          </div>
          <button type="button" class="hero-card__action" @click="checkUpdate">
            <AppIcon name="refresh" :size="13" />
            检查新版本
          </button>
        </section>

        <section class="settings-block">
          <header class="block-head">
            <h3>协议与条款</h3>
            <span>使用前请阅读并同意以下条款</span>
          </header>
          <div class="doc-grid">
            <button type="button" class="doc-card" @click="openDoc('user')">
              <span class="doc-card__icon">
                <AppIcon name="edit" :size="17" color="#ff7a00" />
              </span>
              <span class="doc-card__body">
                <span class="doc-card__title">用户协议</span>
                <span class="doc-card__desc">许可范围与免责</span>
              </span>
              <AppIcon name="arrow-right" :size="12" color="#c9ced6" class="doc-card__arrow" />
            </button>
            <button type="button" class="doc-card" @click="openDoc('privacy')">
              <span class="doc-card__icon">
                <AppIcon name="eye" :size="17" color="#ff7a00" />
              </span>
              <span class="doc-card__body">
                <span class="doc-card__title">隐私政策</span>
                <span class="doc-card__desc">信息收集与保护</span>
              </span>
              <AppIcon name="arrow-right" :size="12" color="#c9ced6" class="doc-card__arrow" />
            </button>
          </div>
        </section>

        <section class="settings-block">
          <header class="block-head">
            <h3>账户与登录</h3>
            <span>退出后需要重新登录才能继续使用</span>
          </header>
          <div class="account-card">
            <div class="account-card__info">
              <span class="account-card__avatar">
                <AppIcon name="user" :size="16" color="#fff" />
              </span>
              <div class="account-card__text">
                <strong>{{ accountName }}</strong>
                <span>{{ accountMobile }}</span>
              </div>
            </div>
            <button type="button" class="account-card__logout" @click="handleLogout">
              <AppIcon name="logout" :size="14" />
              退出登录
            </button>
          </div>
        </section>

        <div class="settings-meta">
          <p class="settings-meta__version">软件当前版本 {{ appVersion }}</p>
          <p class="settings-meta__org">北京熠声科技有限责任公司 版权所有</p>
          <p class="settings-meta__copyright">Copyright © 2026 Beijing Yisheng Technology Co., Ltd.</p>
        </div>
      </div>
    </div>

    <AgreementDialog
      :visible.sync="userDocVisible"
      title="千音传译用户协议"
      subtitle="北京熠声科技有限责任公司"
      :content="USER_AGREEMENT_HTML"
    />
    <AgreementDialog
      :visible.sync="privacyDocVisible"
      title="千音传译隐私政策"
      subtitle="北京熠声科技有限责任公司"
      :content="PRIVACY_POLICY_HTML"
    />
  </AppLayout>
</template>

<script>
import AppLayout from '@/components/layout/AppLayout.vue'
import AppIcon from '@/components/common/AppIcon.vue'
import AgreementDialog from '@/components/user/AgreementDialog.vue'
import { checkForUpdate, getCurrentVersion } from '@/utils/updater'
import { USER_AGREEMENT_HTML, PRIVACY_POLICY_HTML } from '@/components/user/legalContent'

export default {
  name: 'SystemSettingsView',
  components: { AppLayout, AppIcon, AgreementDialog },
  data() {
    return {
      appVersion: 'V1.4',
      userDocVisible: false,
      privacyDocVisible: false,
      checkingUpdate: false,
      USER_AGREEMENT_HTML,
      PRIVACY_POLICY_HTML
    }
  },
  async mounted() {
    // 从主进程读取真实版本号，作为设置页与更新检查的唯一数据源
    try {
      const version = await getCurrentVersion()
      if (version) this.appVersion = `V${version}`
    } catch {
      // 保持默认占位，不影响页面展示
    }
  },
  computed: {
    user() {
      return this.$store.state.user || {}
    },
    accountName() {
      return this.user.name || '已登录账号'
    },
    accountMobile() {
      if (this.user.mobile) {
        return String(this.user.mobile).replace(/^(\d{3})\d{4}(\d{4})$/, '$1****$2')
      }
      return this.user.id ? `ID ${this.user.id}` : '千音传译账号'
    }
  },
  methods: {
    async checkUpdate() {
      if (this.checkingUpdate) return
      this.checkingUpdate = true
      try {
        await checkForUpdate({ manual: true })
      } catch {
        // checkForUpdate 内部已做提示，此处只兜底
      } finally {
        this.checkingUpdate = false
      }
    },
    openDoc(type) {
      if (type === 'user') {
        this.userDocVisible = true
        return
      }
      this.privacyDocVisible = true
    },
    async handleLogout() {
      try {
        await this.$confirm('退出后需要重新登录才能继续使用，确定退出吗？', '退出登录', {
          confirmButtonText: '退出登录',
          cancelButtonText: '取消',
          type: 'warning'
        })
      } catch {
        return
      }
      this.$store.dispatch('logout')
      this.$router.replace({ name: 'login' })
    }
  }
}
</script>

<style scoped lang="scss">
$primary: #ff7a00;
$text: #1f2329;
$text-sub: #4e5969;
$text-muted: #9aa1a9;
$border: #eef0f3;

.settings-page {
  padding: 2px 0 20px;
}

.settings-inner {
  display: flex;
  flex-direction: column;
  gap: 16px;
  max-width: 920px;
  margin: 0 auto;
}

.hero-card {
  position: relative;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 22px 24px;
  overflow: hidden;
  background: linear-gradient(120deg, #fff6ec 0%, #fffaf5 45%, #fff 100%);
  border: 1px solid #fbe6d2;
  border-radius: 16px;
}

.hero-card__glow {
  position: absolute;
  top: -70px;
  right: -40px;
  width: 200px;
  height: 200px;
  background: radial-gradient(circle, rgba(255, 122, 0, 0.16) 0%, rgba(255, 122, 0, 0) 70%);
  pointer-events: none;
}

.hero-card__logo {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  flex-shrink: 0;
  background: linear-gradient(135deg, #ffa03c, $primary);
  border-radius: 13px;
  box-shadow: 0 8px 18px rgba(255, 122, 0, 0.26);
}

.hero-card__text {
  flex: 1;
  min-width: 0;
}

.hero-card__name-row {
  display: flex;
  align-items: center;
  gap: 10px;

  h2 {
    margin: 0;
    color: $text;
    font-size: 17px;
    font-weight: 600;
    letter-spacing: 0.2px;
  }
}

.hero-card__badge {
  padding: 2px 9px;
  color: $primary;
  font-size: 11.5px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  background: #fff;
  border: 1px solid #ffdcbb;
  border-radius: 999px;
}

.hero-card__text p {
  margin: 5px 0 0;
  color: $text-muted;
  font-size: 12.5px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.hero-card__action {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 8px 16px;
  color: $text-sub;
  font-family: inherit;
  font-size: 13px;
  background: #fff;
  border: 1px solid #f0dccb;
  border-radius: 9px;
  cursor: pointer;
  transition: all 0.16s;

  &:hover {
    color: $primary;
    border-color: #ffc899;
    box-shadow: 0 6px 14px rgba(255, 122, 0, 0.14);
  }

  &:active {
    transform: translateY(1px);
  }
}

.settings-block {
  padding: 18px 22px 20px;
  background: #fff;
  border: 1px solid $border;
  border-radius: 16px;
  box-shadow: 0 8px 24px rgba(23, 31, 52, 0.035);
}

.block-head {
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin-bottom: 14px;

  h3 {
    margin: 0;
    color: $text;
    font-size: 14px;
    font-weight: 600;
  }

  span {
    color: $text-muted;
    font-size: 12px;
  }
}

.doc-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.doc-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  text-align: left;
  background: #fcfcfd;
  border: 1px solid $border;
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.18s;

  &:hover {
    background: #fffaf5;
    border-color: #ffd3a8;
    box-shadow: 0 10px 22px rgba(255, 122, 0, 0.1);
    transform: translateY(-2px);

    .doc-card__arrow {
      transform: translateX(3px);
      color: $primary;
    }
  }
}

.doc-card__icon {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  flex-shrink: 0;
  background: #fff6ed;
  border: 1px solid #ffe3c7;
  border-radius: 10px;
}

.doc-card__body {
  display: flex;
  flex-direction: column;
  gap: 3px;
  flex: 1;
  min-width: 0;
}

.doc-card__title {
  color: $text;
  font-size: 13.5px;
  font-weight: 600;
}

.doc-card__desc {
  color: $text-muted;
  font-size: 11.5px;
  line-height: 1.5;
}

.doc-card__arrow {
  flex-shrink: 0;
  transition: all 0.18s;
}

.account-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 16px;
  background: #fcfcfd;
  border: 1px solid $border;
  border-radius: 12px;
}

.account-card__info {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.account-card__avatar {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  flex-shrink: 0;
  background: linear-gradient(135deg, #ffb066, $primary);
  border-radius: 10px;
}

.account-card__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;

  strong {
    color: $text;
    font-size: 13.5px;
    font-weight: 600;
  }

  span {
    color: $text-muted;
    font-size: 12px;
    font-variant-numeric: tabular-nums;
  }
}

.account-card__logout {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  padding: 8px 16px;
  color: $text-sub;
  font-family: inherit;
  font-size: 13px;
  background: #fff;
  border: 1px solid #dfe3e8;
  border-radius: 9px;
  cursor: pointer;
  transition: all 0.16s;

  &:hover {
    color: #d9534f;
    border-color: #f3c9c7;
    background: #fff8f8;
  }

  &:active {
    transform: translateY(1px);
  }
}

.settings-meta {
  margin-top: 6px;
  text-align: center;

  p {
    margin: 0;
    line-height: 1.9;
  }

  .settings-meta__version {
    color: #b6bcc4;
    font-size: 12px;
    font-variant-numeric: tabular-nums;
  }

  .settings-meta__org {
    margin-top: 6px;
    color: $text-muted;
    font-size: 12.5px;
  }

  .settings-meta__copyright {
    color: #b6bcc4;
    font-size: 12px;
  }
}

@media (max-width: 640px) {
  .doc-grid {
    grid-template-columns: 1fr;
  }

  .hero-card {
    flex-wrap: wrap;
  }

  .hero-card__action {
    margin-left: 58px;
  }
}
</style>
