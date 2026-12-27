<template>
  <div class="app-layout">
    <aside class="sidebar">
      <div class="sidebar__header">
        <AppLogo />
      </div>

      <nav class="sidebar__nav">
        <div class="nav-group">
          <button class="nav-group__title" @click="toggleGroup('scenarios')">
            <span>视频翻译</span>
            <AppIcon
              name="arrow-down"
              :size="14"
              :class="{ 'nav-group__arrow--collapsed': !expanded.scenarios }"
              class="nav-group__arrow"
            />
          </button>
          <ul v-show="expanded.scenarios" class="nav-group__list">
            <li
              v-for="item in scenarioMenus"
              :key="item.key"
              class="nav-item"
              :class="{ 'nav-item--active': activeMenu === item.key && !isFooterRoute }"
              @click="selectMenu(item)"
            >
              <AppIcon :name="item.icon" :size="16" />
              {{ item.label }}
            </li>
          </ul>
        </div>

        <div class="nav-group">
          <button class="nav-group__title" @click="toggleGroup('tools')">
            <span>应用工具</span>
            <AppIcon
              name="arrow-down"
              :size="12"
              :class="{ 'nav-group__arrow--collapsed': !expanded.tools }"
              class="nav-group__arrow"
            />
          </button>
          <ul v-show="expanded.tools" class="nav-group__list">
            <li
              v-for="item in toolMenus"
              :key="item.key"
              class="nav-item"
              :class="{ 'nav-item--active': activeMenu === item.key && !isFooterRoute }"
              @click="selectMenu(item)"
            >
              <AppIcon :name="item.icon" :size="16" />
              {{ item.label }}
            </li>
          </ul>
        </div>
      </nav>

      <div class="sidebar__footer">
        <a v-for="item in footerLinks" :key="item.key" href="#" class="footer-link" :class="{ 'footer-link--active': isFooterActive(item) }" @click.prevent="selectFooter(item)">
          <AppIcon :name="item.icon" :size="16" />
          {{ item.label }}
        </a>
      </div>
    </aside>

    <div class="main-area">
      <header class="top-header">
        <div class="top-header__left">
          <h1 class="top-header__title">{{ pageTitle }}</h1>
          <p class="top-header__subtitle">{{ headerSubtitle }}</p>
        </div>
        <div class="top-header__right">
          <button type="button" class="btn-outline" @click="openTutorial">使用教程</button>
          <button type="button" class="points-badge" @click="openPointsDetail">
            <AppIcon name="coin" :size="16" color="#ff7a00" />
            积分 {{ userPoints }}
          </button>
        </div>
      </header>

      <main class="main-content">
        <slot />
      </main>
    </div>

    <div class="profile-dialogs">
      <PointsDetailDialog
        :visible="pointsDialogVisible"
        :point-left="pointLeft"
        :expire-date="pointsExpireDate"
        @update:visible="setPointsDialog"
        @purchase="openPurchase"
      />

      <PointPackPurchaseDialog
        :visible="purchaseDialogVisible"
        :point-left="pointLeft"
        @update:visible="setPurchaseDialog"
        @success="handlePurchaseSuccess"
      />
    </div>

    <!-- 系统公告浮窗（右下角，可关闭） -->
    <HomeNotice />
  </div>
</template>

<script>
import AppLogo from '@/components/common/AppLogo.vue'
import AppIcon from '@/components/common/AppIcon.vue'
import HomeNotice from '@/components/common/HomeNotice.vue'
import PointsDetailDialog from '@/components/user/PointsDetailDialog.vue'
import PointPackPurchaseDialog from '@/components/user/PointPackPurchaseDialog.vue'
import { fetchCurrentUser } from '@/api/user'
import { openExternalUrl } from '@/utils/external'

export default {
  name: 'AppLayout',
  components: { AppLogo, AppIcon, HomeNotice, PointsDetailDialog, PointPackPurchaseDialog },
  data() {
    return {
      activeMenu: 'quick-video-translate',
      expanded: { scenarios: true, tools: true },
      scenarioMenus: [
        { key: 'quick-video-translate', label: '一键快译', icon: 'video' },
        { key: 'professional-refinement', label: '专业精调', icon: 'sliders' }
      ],
      toolMenus: [
        { key: 'subtitle-translate', label: '字幕提取与翻译', icon: 'captions' },
        { key: 'subtitle-erase', label: '字幕与水印擦除', icon: 'video-erase' },
        { key: 'video-audio-remove', label: '视频去背景音', icon: 'voice' }
      ],
      footerLinks: [
        { key: 'profile', label: '个人中心', icon: 'user' },
        { key: 'settings', label: '系统设置', icon: 'settings' },
        { key: 'contact', label: '联系我们', icon: 'contact' }
      ],
      menuRoutes: {
        'quick-video-translate': 'quick-video-translate',
        'professional-refinement': 'professional-refinement',
        'subtitle-translate': 'subtitle-translate',
        'subtitle-erase': 'subtitle-erase',
        'video-audio-remove': 'video-audio-remove',
        'video-audio-remove-create': 'video-audio-remove-create'
      }
    }
  },
  computed: {
    isFooterRoute() {
      return ['user-center', 'contact-us', 'system-settings'].includes(this.$route.name)
    },
    pointsDialogVisible() {
      return this.$store.state.pointsDialog
    },
    purchaseDialogVisible() {
      return this.$store.state.purchaseDialog
    },
    pointLeft() {
      return this.$store.getters.pointLeft
    },
    pointsExpireDate() {
      return this.formatDate(this.$store.getters.pointExpireDate)
    },
    pageTitle() {
      const all = [...this.scenarioMenus, ...this.toolMenus]
      if (this.$route.name === 'user-center') return '个人中心'
      if (this.$route.name === 'contact-us') return '联系我们'
      if (this.$route.name === 'system-settings') return '系统设置'
      return all.find(m => m.key === this.activeMenu)?.label || '视频译制'
    },
    userPoints() {
      return this.$store.getters.pointLeft
    },
    headerSubtitle() {
      if (this.$route.name === 'user-center') return '管理账号资料、积分余额与 API 密钥'
      if (this.$route.name === 'contact-us') return '扫码联系官方客服，查看常见问题'
      if (this.$route.name === 'system-settings') return '查看软件版本信息与服务协议'
      if (['subtitle-translate', 'subtitle-translate-create'].includes(this.$route.name)) return '提取视频字幕并自动翻译，生成字幕文件'
      if (this.$route.name === 'subtitle-erase') return '去除视频中的字幕与水印，生成无字幕视频'
      if (['video-audio-remove', 'video-audio-remove-create'].includes(this.$route.name)) return '一键去除视频中的背景音和音效'
      return '视频翻译 / 配音 / 压制 一站式解决方案'
    },
    introUrl() {
      return this.$store.getters.introUrl || ''
    },
    apiDocUrl() {
      return this.$store.getters.apiDocUrl || ''
    }
  },
  watch: {
    '$route'() {
      this.syncActiveMenu()
      this.fetchHomeInfoIfNeeded()
    }
  },
  created() {
    this.syncActiveMenu()
    this.fetchHomeInfoIfNeeded()
  },
  methods: {
    // 首页（各主功能页）每次进入都要拉取最新公告/教程/API 文档地址；
    // 其余页面只在本次运行还没拿到过时补拉一次，保证个人中心能拿到 API 文档链接
    fetchHomeInfoIfNeeded() {
      const force = this.isHomeRoute(this.$route.name)
      if (!force && this.$store.state.homeInfoLoaded) return
      this.$store.dispatch('fetchHomeInfo', { force })
    },
    isHomeRoute(name) {
      return [
        'home',
        'quick-video-translate',
        'quick-video-translate-new',
        'professional-refinement',
        'subtitle-translate',
        'subtitle-erase',
        'video-audio-remove'
      ].includes(name)
    },
    async openTutorial() {
      if (!this.introUrl) {
        this.$message.info('使用教程暂未配置')
        return
      }
      try {
        await openExternalUrl(this.introUrl)
      } catch (error) {
        this.$message.warning(error.message || '打开教程失败')
      }
    },
    syncActiveMenu() {
      const routeToMenu = {
        'quick-video-translate': 'quick-video-translate',
        'quick-video-translate-new': 'quick-video-translate',
        'professional-refinement': 'professional-refinement',
        'subtitle-translate': 'subtitle-translate',
        'subtitle-translate-create': 'subtitle-translate',
        'subtitle-erase': 'subtitle-erase',
        'video-audio-remove': 'video-audio-remove',
        'video-audio-remove-create': 'video-audio-remove'
      }
      const matched = routeToMenu[this.$route.name]
      if (matched) this.activeMenu = matched
    },
    isFooterActive(item) {
      return (item.key === 'profile' && this.$route.name === 'user-center') ||
        (item.key === 'contact' && this.$route.name === 'contact-us') ||
        (item.key === 'settings' && this.$route.name === 'system-settings')
    },
    selectFooter(item) {
      if (item.key === 'profile') {
        this.$router.push({ name: 'user-center' })
        return
      }
      if (item.key === 'contact') {
        this.$router.push({ name: 'contact-us' })
        return
      }
      if (item.key === 'settings') {
        this.$router.push({ name: 'system-settings' })
        return
      }
      this.$message && this.$message.info('功能开发中，敬请期待')
    },
    selectMenu(item) {
      const routeName = this.menuRoutes[item.key]
      if (routeName) {
        this.activeMenu = item.key
        if (this.$route.name !== routeName) this.$router.push({ name: routeName })
      } else {
        this.$message && this.$message.info('功能开发中，敬请期待')
      }
    },
    toggleGroup(key) {
      this.expanded[key] = !this.expanded[key]
    },
    openPointsDetail() {
      this.setPointsDialog(true)
      if (this.$store.getters.isLoggedIn) this.refreshUser()
    },
    setPointsDialog(visible) {
      this.$store.commit('SET_POINTS_DIALOG', visible)
    },
    setPurchaseDialog(visible) {
      this.$store.commit('SET_PURCHASE_DIALOG', visible)
    },
    // 积分明细里的“立即购买”就地切到购买弹窗，路由不发生跳转
    openPurchase() {
      this.setPointsDialog(false)
      this.setPurchaseDialog(true)
    },
    async handlePurchaseSuccess() {
      this.$message.success('支付成功，积分已到账')
      await this.refreshUser()
    },
    async refreshUser() {
      try {
        const result = await fetchCurrentUser()
        const info = { ...(result || {}) }
        delete info.token
        const pointLeft = Number(info.pointLeft ?? info.points ?? 0)
        await this.$store.dispatch('updateUser', { ...info, pointLeft, points: pointLeft })
      } catch (error) {
        if (!error.messageShown) this.$message.error(error.message || '获取用户信息失败')
      }
    },
    formatDate(value) {
      if (!value) return '—'
      const date = new Date(value)
      return Number.isNaN(date.getTime()) ? String(value).slice(0, 10) : date.toISOString().slice(0, 10)
    }
  }
}
</script>

<style scoped lang="scss">
$primary: #ff7a00;
$sidebar-bg: #fafafa;
$border: #eee;

.app-layout {
  display: flex;
  width: 100%;
  height: 100%;
  overflow: hidden;
}

.sidebar {
  width: 224px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  background: linear-gradient(180deg, #fcfcfd 0%, #f7f8fa 100%);
  border-right: 1px solid #f0f1f3;

  &__header {
    padding: 20px 16px;
    border-bottom: 1px solid $border;
  }

  &__nav {
    flex: 1;
    overflow-y: auto;
    padding: 12px 0 8px;
  }

  &__footer {
    padding: 12px 10px;
    border-top: 1px solid $border;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
}

.nav-group {
  & + & {
    margin-top: 10px;
  }

  &__title {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    width: 100%;
    padding: 14px 18px 8px;
    font-size: 15px;
    font-weight: 600;
    line-height: 22px;
    letter-spacing: 0.01em;
    color: #7c828b;
    background: transparent;
    border: none;
    cursor: pointer;
    transition: color 0.18s ease;

    &:hover {
      color: #575d66;
    }
  }

  &__arrow {
    color: #bcc1c8;
    transition: transform 0.2s ease, color 0.18s ease;

    &--collapsed {
      transform: rotate(-90deg);
    }
  }

  &__list {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 0 10px;
  }
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 12px;
  border-radius: 8px;
  font-size: 14px;
  line-height: 20px;
  color: #454a52;
  cursor: pointer;
  user-select: none;
  transition: background 0.18s ease, color 0.18s ease, box-shadow 0.18s ease;

  :deep(.app-icon) {
    color: #9aa0a8;
    transition: color 0.18s ease;
  }

  &:hover {
    background: rgba(17, 24, 39, 0.045);
    color: #1f2328;

    :deep(.app-icon) {
      color: #6b7280;
    }
  }

  &--active {
    background: linear-gradient(90deg, rgba(255, 122, 0, 0.14) 0%, rgba(255, 122, 0, 0.06) 100%);
    color: $primary;
    font-weight: 500;
    box-shadow: inset 2px 0 0 0 $primary;

    :deep(.app-icon) {
      color: $primary;
    }
  }
}

.footer-link {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 12px;
  border-radius: 8px;
  font-size: 13px;
  line-height: 18px;
  color: #71767e;
  text-decoration: none;
  transition: background 0.18s ease, color 0.18s ease;

  :deep(.app-icon) {
    color: #a3a8b0;
    transition: color 0.18s ease;
  }

  &:hover {
    color: #2f333a;
    background: rgba(17, 24, 39, 0.045);

    :deep(.app-icon) {
      color: #6b7280;
    }
  }

  &--active {
    color: $primary;
    font-weight: 500;
    background: linear-gradient(90deg, rgba(255, 122, 0, 0.14) 0%, rgba(255, 122, 0, 0.06) 100%);

    :deep(.app-icon) {
      color: $primary;
    }
  }
}

.main-area {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: #fff;
}

.top-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px 32px 15px;
  border-bottom: 1px solid $border;
  flex-shrink: 0;

  &__left {
    display: flex;
    align-items: baseline;
    gap: 16px;
  }

  &__title {
    font-size: 22px;
    font-weight: 600;
    color: #333;
  }

  &__subtitle {
    font-size: 13px;
    color: #999;
  }

  &__right {
    display: flex;
    align-items: center;
    gap: 16px;
  }
}

.btn-outline {
  padding: 6px 16px;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 13px;
  color: #666;
  background: #fff;

  &:hover {
    border-color: $primary;
    color: $primary;
  }
}

.points-badge {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  border: 1px solid #ffe0c2;
  border-radius: 4px;
  font-family: inherit;
  font-size: 13px;
  color: $primary;
  background: #fff8f0;
  cursor: pointer;
  transition: all 0.15s;

  &:hover {
    border-color: $primary;
    background: #fff1e2;
  }
}

.main-content {
  flex: 1;
  overflow: auto;
  padding: 10px 28px;
}

// 全局积分弹窗外壳（与个人中心内的 profile-dialog 保持一致）
.profile-dialogs {
  ::v-deep .el-dialog {
    position: relative;
    overflow: hidden;
    border-radius: 16px;
    background:
      radial-gradient(circle at 100% 0, rgba(255, 122, 0, 0.1), rgba(255, 122, 0, 0) 55%),
      linear-gradient(180deg, #fffaf3 0%, #fff 170px);
    box-shadow: 0 30px 70px rgba(23, 31, 52, 0.2);

    &::before {
      content: '';
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      height: 3px;
      background: linear-gradient(90deg, #ffb066, $primary 45%, #ffe2c7);
    }
  }

  ::v-deep .el-dialog__header {
    padding: 24px 26px 0;
  }

  ::v-deep .el-dialog__title {
    position: relative;
    padding-left: 13px;
    color: #1f2329;
    font-size: 17px;
    font-weight: 600;

    &::before {
      content: '';
      position: absolute;
      top: 50%;
      left: 0;
      width: 4px;
      height: 15px;
      margin-top: -8px;
      border-radius: 2px;
      background: linear-gradient(180deg, #ffa03c, $primary);
    }
  }

  ::v-deep .el-dialog__headerbtn {
    top: 20px;
    right: 18px;
    width: 30px;
    height: 30px;
    border-radius: 8px;
    transition: background 0.15s;

    &:hover {
      background: #fff1e3;
    }
  }

  ::v-deep .el-dialog__body {
    padding: 18px 26px 26px;
  }
}
</style>
