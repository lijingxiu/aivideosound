<template>
  <AppLayout>
    <div class="profile-page">
      <div class="profile-inner">
        <el-skeleton v-if="loading" class="profile-skeleton" :rows="6" animated />

        <template v-else>
          <section class="hero-card">
            <div class="hero-card__glow" aria-hidden="true"></div>
            <div class="hero-avatar">
              <img v-if="user.headUrl" :src="user.headUrl" alt="用户头像" />
              <span v-else>{{ avatarText }}</span>
            </div>
            <div class="hero-body">
              <div class="hero-name-row">
                <h2 class="hero-name">{{ user.name || '未设置名称' }}</h2>
                <span v-if="levelLabel" class="level-tag">{{ levelLabel }}</span>
                <button class="icon-btn icon-btn--soft" title="修改名称" @click="openNameDialog">
                  <AppIcon name="edit" :size="14" />
                </button>
              </div>
              <div class="hero-meta">
                <div class="meta-item">
                  <span class="meta-label">ID</span>
                  <span class="meta-value">{{ user.id || '—' }}</span>
                </div>
                <span class="meta-divider"></span>
                <div class="meta-item">
                  <span class="meta-label">手机号</span>
                  <span class="meta-value" :class="{ 'meta-value--muted': !user.mobile }">{{ user.mobile || '未绑定' }}</span>
                  <button class="link-btn" @click="openPhoneDialog">{{ user.mobile ? '更换' : '绑定' }}</button>
                </div>
                <span class="meta-divider"></span>
                <div class="meta-item">
                  <span class="meta-label">注册时间</span>
                  <span class="meta-value">{{ formatDate(user.createTime) }}</span>
                </div>
              </div>
            </div>
          </section>

          <section class="card points-card">
            <div class="points-icon">
              <AppIcon name="coin" :size="22" color="#ff7a00" />
            </div>
            <div class="points-body">
              <div class="points-block">
                <span class="card-label">我的积分</span>
                <strong class="points-value">{{ user.pointLeft || 0 }}</strong>
              </div>
              <div class="points-block">
                <span class="card-label">有效期至</span>
                <span class="points-date">{{ formatDate(user.pointExpireDate) }}</span>
              </div>
            </div>
            <div class="points-actions">
              <button class="btn btn--primary" @click="openPurchase">购买积分</button>
              <button class="btn btn--ghost" @click="openPointsDetail">积分明细</button>
            </div>
          </section>

          <section class="card key-card">
            <div class="key-head">
              <div class="key-title">
                <span class="card-label">API 密钥</span>
              </div>
              <span class="key-hint">
                API 接入请参考
                <a class="link" href="#" @click.prevent="openApiDoc">API 文档</a>
              </span>
            </div>
            <div v-if="user.apiKey" class="key-row">
              <code class="key-value">{{ keyVisible ? user.apiKey : maskedKey }}</code>
              <button class="icon-btn" :title="keyVisible ? '隐藏密钥' : '显示密钥'" @click="keyVisible = !keyVisible">
                <AppIcon :name="keyVisible ? 'eye-off' : 'eye'" :size="16" />
              </button>
              <button class="icon-btn" title="复制密钥" @click="copyKey">
                <AppIcon name="copy" :size="16" />
              </button>
            </div>
            <div v-else class="key-row key-row--empty">
              <span class="key-empty">尚未创建 API 密钥</span>
              <button class="btn btn--outline" @click="createKey">创建密钥</button>
            </div>
          </section>

          <div class="danger-zone">
            <button class="danger-link" @click="deleteAccount">
              <AppIcon name="logout" :size="14" />
              注销账号
            </button>
          </div>
        </template>
      </div>
    </div>

    <div class="profile-dialogs">
    <el-dialog title="修改用户名称" :visible.sync="nameDialog" width="440px" custom-class="profile-dialog" :close-on-click-modal="false">
      <div class="dialog-form">
        <div class="name-input-row">
          <el-input v-model.trim="nameDraft" maxlength="10" placeholder="请输入用户名称" />
          <span class="counter">{{ nameDraft.length }}/10</span>
        </div>
        <el-button type="primary" class="dialog-submit theme-button" :loading="savingName" @click="saveName">保存</el-button>
      </div>
    </el-dialog>

    <el-dialog title="绑定手机号" :visible.sync="phoneDialog" width="480px" custom-class="profile-dialog phone-dialog" :close-on-click-modal="false">
      <div class="phone-form">
        <p class="phone-form__intro">绑定手机号后，可用于账号安全验证和接收验证码。</p>

        <label class="phone-field-label" for="profile-mobile">手机号</label>
        <el-input
          id="profile-mobile"
          v-model.trim="phoneDraft"
          class="phone-form__input"
          maxlength="11"
          inputmode="numeric"
          autocomplete="tel"
          placeholder="请输入手机号"
        />

        <label class="phone-field-label" for="profile-sms-code">短信验证码</label>
        <SmsCodeField
          id="profile-sms-code"
          v-model="smsCode"
          :mobile="phoneDraft"
          placeholder="请输入短信验证码"
          @submit="savePhone"
        />
        <p class="form-note">获取验证码前需先完成图形安全验证。</p>

        <el-button
          type="primary"
          class="dialog-submit theme-button phone-form__submit"
          :disabled="!canSubmitPhone"
          :loading="savingPhone"
          @click="savePhone"
        >绑定手机号</el-button>
      </div>
    </el-dialog>
    </div>
  </AppLayout>
</template>

<script>
import AppLayout from '@/components/layout/AppLayout.vue'
import AppIcon from '@/components/common/AppIcon.vue'
import SmsCodeField from '@/components/common/SmsCodeField.vue'
import {
  fetchCurrentUser,
  updateUserName,
  bindMobile,
  createApiKey,
  deleteAccount
} from '@/api/user'
import { openExternalUrl } from '@/utils/external'

export default {
  name: 'UserCenterView',
  components: { AppLayout, AppIcon, SmsCodeField },
  data() {
    return {
      user: {},
      loading: true,
      nameDialog: false,
      nameDraft: '',
      savingName: false,
      phoneDialog: false,
      phoneDraft: '',
      smsCode: '',
      savingPhone: false,
      keyVisible: false
    }
  },
  computed: {
    avatarText() {
      return (this.user.name || '用').slice(0, 1).toUpperCase()
    },
    levelLabel() {
      return { 0: '普通用户', 1: '高级用户', 2: '尊享用户', 3: '至臻用户' }[Number(this.user.level)] ?? ''
    },
    maskedKey() {
      return this.user.apiKey ? `******${this.user.apiKey.slice(-4)}` : ''
    },
    validPhone() {
      return /^1[3-9]\d{9}$/.test(this.phoneDraft)
    },
    canSubmitPhone() {
      return this.validPhone && /^\d{4,6}$/.test(this.smsCode)
    }
  },
  watch: {
    '$route.query.purchase'() {
      this.openPurchaseFromQuery()
    },
    // 购买成功后弹窗由 AppLayout 统一处理，这里同步卡片上的积分数
    '$store.state.user.points'(value) {
      const pointLeft = Number(value || 0)
      if (pointLeft !== Number(this.user.pointLeft || 0)) {
        this.user = { ...this.user, pointLeft }
      }
    }
  },
  async created() {
    this.openPurchaseFromQuery()
    await this.loadUser()
  },
  methods: {
    // API 文档地址由系统-首页信息接口下发，用系统浏览器打开
    async openApiDoc() {
      const url = this.$store.getters.apiDocUrl
      if (!url) {
        this.$message.info('API文档暂未配置')
        return
      }
      try {
        await openExternalUrl(url)
      } catch (error) {
        this.$message.warning(error.message || '打开 API 文档失败')
      }
    },
    // 接口返回 40001（积分不足）时会带上 purchase=1 跳转到个人中心，自动弹出购买积分弹窗
    openPurchaseFromQuery() {
      if (!this.$route.query.purchase) return
      this.$store.commit('SET_PURCHASE_DIALOG', true)
      const query = { ...this.$route.query }
      delete query.purchase
      delete query._
      this.$router.replace({ query }).catch(() => {})
    },
    openPurchase() {
      this.$store.commit('SET_POINTS_DIALOG', false)
      this.$store.commit('SET_PURCHASE_DIALOG', true)
    },
    openPointsDetail() {
      this.$store.commit('SET_POINTS_DIALOG', true)
    },
    async loadUser(silent = false) {
      if (!silent) this.loading = true
      try {
        const result = await fetchCurrentUser()
        this.user = result || {}
        this.syncStoreUser(this.user)
      } catch (error) {
        if (!error.messageShown) this.$message.error(error.message || '获取用户信息失败')
      } finally {
        if (!silent) this.loading = false
      }
    },
    // 把最新拉取到的用户信息（尤其是积分）同步回全局 store，右上角积分即时更新
    syncStoreUser(userInfo) {
      const info = { ...(userInfo || {}) }
      delete info.token
      const pointLeft = Number(info.pointLeft ?? info.points ?? 0)
      this.$store.dispatch('updateUser', {
        ...info,
        pointLeft,
        points: pointLeft
      })
    },
    formatDate(value) {
      if (!value) return '—'
      const date = new Date(value)
      return Number.isNaN(date.getTime()) ? String(value).slice(0, 10) : date.toISOString().slice(0, 10)
    },
    openNameDialog() {
      this.nameDraft = this.user.name || ''
      this.nameDialog = true
    },
    async saveName() {
      if (!this.nameDraft) return this.$message.warning('请输入用户名称')
      this.savingName = true
      try {
        await updateUserName(this.nameDraft)
        this.user = { ...this.user, name: this.nameDraft }
        this.nameDialog = false
        this.$message.success('名称已更新')
      } catch (error) {
        if (!error.messageShown) this.$message.error(error.message || '更新名称失败')
      } finally {
        this.savingName = false
      }
    },
    openPhoneDialog() {
      this.phoneDraft = ''
      this.smsCode = ''
      this.phoneDialog = true
    },
    async savePhone() {
      if (!this.validPhone) return this.$message.warning('请输入正确的手机号')
      if (!/^\d{4,6}$/.test(this.smsCode)) return this.$message.warning('请输入正确的短信验证码')
      this.savingPhone = true
      try {
        await bindMobile({ mobile: this.phoneDraft, smsCode: this.smsCode })
        this.user = { ...this.user, mobile: this.phoneDraft }
        this.phoneDialog = false
        this.$message.success('手机号绑定成功')
        await this.loadUser(true)
      } catch (error) {
        if (!error.messageShown) this.$message.error(error.message || '手机号绑定失败')
      } finally {
        this.savingPhone = false
      }
    },
    async copyKey() {
      try {
        await navigator.clipboard.writeText(this.user.apiKey)
        this.$message.success('API密钥已复制')
      } catch {
        this.$message.error('复制失败，请手动复制')
      }
    },
    async createKey() {
      try {
        await this.$confirm('创建API密钥后，请参考API文档接入，API密钥消耗同账号下的积分，您确定要创建吗？', '提示', {
          confirmButtonText: '确定',
          cancelButtonText: '取消',
          type: 'warning'
        })
        const result = await createApiKey()
        this.user = { ...this.user, ...(result || {}) }
        this.keyVisible = false
        this.$message.success('API密钥创建成功')
      } catch (error) {
        if (error !== 'cancel' && error !== 'close' && !error.messageShown) {
          this.$message.error(error.message || '创建API密钥失败')
        }
      }
    },
    async deleteAccount() {
      try {
        await this.$confirm('此操作将删除您的所有账号数据，请谨慎操作，确定要注销账号？', '注销账号', {
          confirmButtonText: '确定',
          cancelButtonText: '取消',
          type: 'warning'
        })
        await deleteAccount()
        await this.$store.dispatch('logout')
        this.$router.replace({ name: 'login' })
      } catch (error) {
        if (error !== 'cancel' && error !== 'close' && !error.messageShown) {
          this.$message.error(error.message || '注销账号失败')
        }
      }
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
$soft-bg: #f7f8fa;

.profile-page {
  min-height: 100%;
  margin: -10px -28px;
  padding: 24px 0 40px;
  background: linear-gradient(180deg, #fbfbfd 0%, #fff 240px);
}

.profile-inner {
  width: min(820px, calc(100% - 56px));
  margin: 0 auto;
}

.profile-skeleton {
  padding: 28px;
  border: 1px solid $border;
  border-radius: 14px;
}

.card-label {
  color: $text-sub;
  font-size: 13px;
}

.hero-card {
  position: relative;
  display: flex;
  align-items: center;
  gap: 22px;
  padding: 28px 30px;
  overflow: hidden;
  background: #fff;
  border: 1px solid $border;
  border-radius: 14px;
  box-shadow: 0 6px 24px rgba(23, 31, 52, 0.05);
}

.hero-card__glow {
  position: absolute;
  top: -120px;
  right: -60px;
  width: 320px;
  height: 320px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(255, 122, 0, 0.11), rgba(255, 122, 0, 0));
  pointer-events: none;
}

.hero-avatar {
  position: relative;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  width: 72px;
  height: 72px;
  overflow: hidden;
  color: #fff;
  font-size: 28px;
  font-weight: 600;
  border-radius: 50%;
  background: linear-gradient(135deg, #6a9bff, #3a6df0);
  box-shadow: 0 8px 18px rgba(58, 109, 240, 0.28);

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
}

.hero-body {
  flex: 1;
  min-width: 0;
}

.hero-name-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.hero-name {
  margin: 0;
  font-size: 19px;
  font-weight: 600;
  color: $text;
  letter-spacing: 0.2px;
}

.level-tag {
  padding: 2px 9px;
  color: $primary;
  font-size: 12px;
  border-radius: 999px;
  background: #fff3e6;
}

.hero-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
  margin-top: 16px;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}

.meta-label {
  color: $text-muted;
}

.meta-value {
  color: $text;
  font-variant-numeric: tabular-nums;

  &--muted {
    color: $text-muted;
  }
}

.meta-divider {
  width: 1px;
  height: 12px;
  background: $border;
}

.link-btn {
  padding: 0;
  color: $primary;
  font-size: 13px;

  &:hover {
    color: #e56800;
    text-decoration: underline;
  }
}

.icon-btn {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  color: $text-muted;
  border-radius: 8px;
  transition: all 0.15s;

  &:hover {
    color: $primary;
    background: #fff4e9;
  }

  &--soft {
    background: $soft-bg;
  }
}

.card {
  margin-top: 16px;
  padding: 22px 26px;
  background: #fff;
  border: 1px solid $border;
  border-radius: 14px;
  box-shadow: 0 4px 16px rgba(23, 31, 52, 0.04);
}

.points-card {
  display: flex;
  align-items: center;
  gap: 18px;
}

.points-icon {
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  border-radius: 12px;
  background: #fff6ec;
}

.points-body {
  display: flex;
  align-items: center;
  gap: 56px;
  flex: 1;
}

.points-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.points-value {
  color: $primary;
  font-size: 24px;
  font-weight: 600;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}

.points-date {
  color: $text;
  font-size: 15px;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
}

.points-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.btn {
  height: 34px;
  padding: 0 18px;
  font-size: 13px;
  border-radius: 8px;
  transition: all 0.15s;
  white-space: nowrap;

  &--primary {
    color: #fff;
    background: linear-gradient(135deg, #ff9226, $primary);
    box-shadow: 0 6px 14px rgba(255, 122, 0, 0.26);

    &:hover {
      box-shadow: 0 8px 18px rgba(255, 122, 0, 0.34);
      transform: translateY(-1px);
    }
  }

  &--ghost {
    color: $text-sub;
    border: 1px solid $border;

    &:hover {
      color: $primary;
      border-color: #ffd9b8;
      background: #fffaf5;
    }
  }

  &--outline {
    color: $primary;
    border: 1px solid #ffd9b8;
    background: #fffaf5;

    &:hover {
      background: #fff3e6;
    }
  }
}

.key-card {
  margin-top: 16px;
}

.key-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.key-title {
  display: flex;
  align-items: center;
  gap: 8px;
}

.key-hint {
  color: $text-muted;
  font-size: 12px;
}

.link {
  color: $text;
  text-decoration: underline;
  text-underline-offset: 2px;

  &:hover {
    color: $primary;
  }
}

.key-row {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 16px;
  padding: 10px 12px 10px 14px;
  background: $soft-bg;
  border-radius: 10px;

  &--empty {
    gap: 16px;
    background: transparent;
    padding: 0;
    margin-top: 14px;
  }
}

.key-value {
  margin-right: auto;
  color: $text;
  font-family: 'SFMono-Regular', Menlo, Consolas, monospace;
  font-size: 13px;
  letter-spacing: 0.3px;
  word-break: break-all;
}

.key-empty {
  color: $text-muted;
  font-size: 13px;
}

.danger-zone {
  display: flex;
  justify-content: flex-end;
  margin-top: 32px;
}

.danger-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  color: $text-muted;
  font-size: 13px;
  border-radius: 8px;
  transition: all 0.15s;

  &:hover {
    color: #e5484d;
    background: #fff1f1;
  }
}

.dialog-form {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 26px;
  padding: 6px 8px 10px;
}

.name-input-row {
  display: flex;
  align-items: center;
  gap: 14px;
  width: 100%;

  .el-input {
    flex: 1;
  }
}

.counter {
  color: $text-muted;
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}

.dialog-submit {
  width: 168px;
}

.phone-form {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 10px;
  padding: 4px 2px 2px;
}

.phone-form__intro {
  margin: 0 0 6px;
  color: $text-sub;
  font-size: 13px;
  line-height: 1.6;
}

.phone-field-label {
  margin-top: 4px;
  color: $text;
  font-size: 13px;
  font-weight: 500;
}

.phone-form__input {
  width: 100%;

  ::v-deep .el-input__inner {
    height: 46px;
    color: $text;
    border-color: #f2e4d0;
    border-radius: 12px;
    background: #fff;
    transition: border-color 0.18s, box-shadow 0.18s;

    &:hover {
      border-color: #f0c896;
    }

    &:focus {
      border-color: #ffb366;
      box-shadow: 0 0 0 4px rgba(255, 122, 0, 0.08);
    }

    &::placeholder {
      color: #c4b59f;
    }
  }
}

.form-note {
  margin: -2px 0 6px;
  color: $text-muted;
  font-size: 12px;
  line-height: 1.5;
}

.phone-form__submit {
  align-self: center;
  margin-top: 8px;
}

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
    color: $text;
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

.theme-button {
  color: #fff;
  border: 1px solid transparent;
  background: linear-gradient(135deg, #ffa03c, $primary);
  box-shadow: 0 8px 18px rgba(255, 122, 0, 0.24);
  transition: all 0.18s;

  &:hover,
  &:focus {
    color: #fff;
    border-color: transparent;
    background: linear-gradient(135deg, #ffab52, #ef7200);
    box-shadow: 0 10px 22px rgba(255, 122, 0, 0.32);
    transform: translateY(-1px);
  }

  &:active {
    transform: translateY(0);
    box-shadow: 0 6px 14px rgba(255, 122, 0, 0.24);
  }

  &.is-disabled,
  &.is-disabled:hover,
  &.is-disabled:focus {
    color: #fff;
    border-color: transparent;
    background: #ffd3ac;
    box-shadow: none;
    transform: none;
  }
}

@media (max-width: 760px) {
  .hero-card {
    flex-direction: column;
    align-items: flex-start;
    padding: 24px;
  }

  .points-card {
    flex-direction: column;
    align-items: flex-start;
  }

  .points-body {
    gap: 32px;
  }

  .points-actions {
    width: 100%;
  }
}
</style>
