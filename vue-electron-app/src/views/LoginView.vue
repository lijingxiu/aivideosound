<template>
  <div class="login-page">
    <div class="login-page__canvas" aria-hidden="true">
      <span class="glow glow--a" />
      <span class="glow glow--b" />
      <span class="glow glow--c" />
      <span class="login-page__grid" />
      <span class="login-page__noise" />
    </div>

    <div class="login-page__shell">
      <section class="login-page__brand">
        <LoginBrandPanel />
      </section>

      <section class="login-page__main">
        <div class="login-card">
          <div class="login-tabs">
            <span class="login-tabs__pill" :class="{ 'login-tabs__pill--phone': loginMode === 'phone' }" aria-hidden="true" />
            <button type="button" class="login-tabs__item" :class="{ 'login-tabs__item--active': loginMode === 'wechat' }" @click="switchMode('wechat')">
              <AppIcon name="wechat" :size="15" />
              微信扫码
            </button>
            <button type="button" class="login-tabs__item" :class="{ 'login-tabs__item--active': loginMode === 'phone' }" @click="switchMode('phone')">
              <AppIcon name="phone" :size="15" />
              手机号登录
            </button>
          </div>

          <transition name="panel-fade" mode="out-in">
            <div v-if="loginMode === 'wechat'" key="wechat" class="wechat-panel">
              <header class="panel-head">
                <h2>扫码登录</h2>
                <p>打开手机微信扫一扫，确认后自动登录</p>
              </header>

              <div class="qr-wrap" :class="{ 'qr-wrap--ready': qrState === 'ready' }">
                <span class="qr-wrap__corner qr-wrap__corner--tl" aria-hidden="true" />
                <span class="qr-wrap__corner qr-wrap__corner--tr" aria-hidden="true" />
                <span class="qr-wrap__corner qr-wrap__corner--bl" aria-hidden="true" />
                <span class="qr-wrap__corner qr-wrap__corner--br" aria-hidden="true" />

                <div class="qr-frame" :class="{ 'qr-frame--quick': wxFrameState === 'quick' }">
                  <div id="wechat-login-container" class="qr-frame__inner" />
                </div>

                <span v-if="qrState === 'ready' && wxFrameState !== 'quick'" class="qr-scan" aria-hidden="true" />

                <div v-if="qrState === 'loading' || qrState === 'verifying'" class="qr-mask">
                  <span class="qr-mask__spinner" />
                  <span>{{ qrState === 'verifying' ? '扫码成功，正在登录…' : '二维码生成中…' }}</span>
                </div>
                <div v-else-if="qrState === 'expired' || qrState === 'error'" class="qr-mask">
                  <span class="qr-mask__icon"><AppIcon name="reload" :size="20" color="#ff7a00" /></span>
                  <p>{{ wechatError || '二维码已过期' }}</p>
                  <button type="button" class="btn-ghost" @click="initWechatLogin">重新获取二维码</button>
                </div>
              </div>

              <p class="panel-tip">扫码即视为同意下方协议，新用户扫码后自动注册</p>
            </div>

            <div v-else key="phone" class="phone-panel">
              <header class="panel-head">
                <h2>手机号登录 / 注册</h2>
                <p>未注册的手机号验证通过后将自动创建账号</p>
              </header>

              <div class="phone-field" :class="{ 'phone-field--focus': phoneFocused }">
                <span class="phone-field__area">+86</span>
                <span class="phone-field__divider" />
                <input
                  v-model="phone"
                  class="phone-field__input"
                  type="tel"
                  inputmode="numeric"
                  maxlength="11"
                  placeholder="请输入手机号"
                  @input="phone = phone.replace(/\D/g, '')"
                  @focus="phoneFocused = true"
                  @blur="phoneFocused = false"
                />
              </div>

              <SmsCodeField ref="smsField" v-model="code" :mobile="phone" @submit="handlePhoneLogin" />

              <p v-if="errorMsg" class="login-error">{{ errorMsg }}</p>

              <button type="button" class="login-submit" :disabled="loading || !canSubmitPhone" @click="handlePhoneLogin">
                <AppIcon v-if="loading" name="refresh" :size="15" color="#fff" spin />
                {{ loading ? '登录中…' : '登录 / 注册' }}
              </button>

              <p class="panel-tip">未收到验证码？请检查手机拦截信息或稍后重发</p>
            </div>
          </transition>

          <footer class="login-legal">
            <span>登录即代表你已阅读并同意</span>
            <button type="button" class="login-legal__link" @click="userDocVisible = true">《用户协议》</button>
            <span>与</span>
            <button type="button" class="login-legal__link" @click="privacyDocVisible = true">《隐私政策》</button>
          </footer>
        </div>

        <p class="login-page__copyright">© {{ year }} 北京熠声科技有限责任公司</p>
      </section>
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
  </div>
</template>

<script>
import LoginBrandPanel from '@/components/login/LoginBrandPanel.vue'
import AppIcon from '@/components/common/AppIcon.vue'
import AgreementDialog from '@/components/user/AgreementDialog.vue'
import SmsCodeField from '@/components/common/SmsCodeField.vue'
import { USER_AGREEMENT_HTML, PRIVACY_POLICY_HTML } from '@/components/user/legalContent'
import { fetchWxLoginParams, loginByWxWeb, loginByMobile, normalizeLoginResult } from '@/api/auth'
import { getWxRedirectUri, renderWxLogin, waitForWxCode, clearWxLoginContainer } from '@/utils/wechatLogin'
import { getBizData } from '@/utils/apiResult'

const WECHAT_CONTAINER_ID = 'wechat-login-container'

export default {
  name: 'LoginView',
  components: { LoginBrandPanel, AppIcon, AgreementDialog, SmsCodeField },
  data() {
    return {
      loginMode: 'wechat',
      phone: '',
      phoneFocused: false,
      code: '',
      loading: false,
      errorMsg: '',
      qrState: 'idle',
      wechatError: '',
      wechatState: '',
      wechatSessionId: 0,
      wxFrameState: 'qr',
      userDocVisible: false,
      privacyDocVisible: false,
      year: new Date().getFullYear(),
      USER_AGREEMENT_HTML,
      PRIVACY_POLICY_HTML
    }
  },
  computed: {
    isPhoneValid() {
      return /^1[3-9]\d{9}$/.test(this.phone)
    },
    canSubmitPhone() {
      return this.isPhoneValid && /^\d{4,6}$/.test(this.code)
    }
  },
  mounted() {
    this.disposeWxFrameState = window.electronAPI?.onWechatFrameState?.((state) => {
      this.wxFrameState = state === 'quick' ? 'quick' : 'qr'
    })
    if (this.loginMode === 'wechat') this.initWechatLogin()
  },  beforeDestroy() {
    this.stopWechatLogin()
    if (this.disposeWxFrameState) this.disposeWxFrameState()
  },
  methods: {
    switchMode(mode) {
      if (this.loginMode === mode) return
      this.loginMode = mode
      this.errorMsg = ''
      if (mode === 'wechat') {
        this.initWechatLogin()
      } else {
        this.stopWechatLogin()
      }
    },
    stopWechatLogin() {
      this.wechatSessionId += 1
      this.qrState = 'idle'
      this.wxFrameState = 'qr'
      window.electronAPI?.watchWechatFrame?.(false)
      clearWxLoginContainer(WECHAT_CONTAINER_ID)
    },
    async initWechatLogin() {
      this.stopWechatLogin()
      const sessionId = this.wechatSessionId
      this.wechatError = ''
      this.wechatState = ''
      this.qrState = 'loading'

      const redirectUri = getWxRedirectUri()
      if (!redirectUri) {
        this.qrState = 'error'
        this.wechatError = '未配置微信登录回调地址，请检查应用配置'
        return
      }

      try {
        const result = await fetchWxLoginParams()
        const params = getBizData(result)
        const { appId, scope, state } = params
        if (!appId || !state) throw new Error('微信登录参数获取失败，请稍后重试')
        if (sessionId !== this.wechatSessionId) return

        this.wechatState = state

        const api = window.electronAPI
        if (api && api.setWechatRedirectUri) {
          await api.setWechatRedirectUri(redirectUri)
        }

        await this.$nextTick()
        await renderWxLogin({
          containerId: WECHAT_CONTAINER_ID,
          appId,
          scope: scope || 'snsapi_login',
          redirectUri,
          state
        })

        if (sessionId !== this.wechatSessionId) return
        this.qrState = 'ready'
        window.electronAPI?.watchWechatFrame?.(true)
        this.waitWechatCallback(state, sessionId)
      } catch (error) {
        if (sessionId !== this.wechatSessionId) return
        this.qrState = 'error'
        this.wechatError = error.message || '微信登录初始化失败，请稍后重试'
      }
    },
    async waitWechatCallback(state, sessionId) {
      try {
        const result = await waitForWxCode({ containerId: WECHAT_CONTAINER_ID, state })
        if (sessionId !== this.wechatSessionId) return
        await this.completeWechatLogin(result.code, state)
      } catch (error) {
        if (sessionId !== this.wechatSessionId) return
        this.qrState = 'expired'
        this.wechatError = error.message || '二维码已过期，请刷新后重试'
      }
    },
    async completeWechatLogin(code, state) {
      this.qrState = 'verifying'
      this.wechatError = ''
      try {
        const result = await loginByWxWeb({ code, state })
        await this.doLogin(normalizeLoginResult(result))
      } catch (error) {
        this.qrState = 'expired'
        this.wechatError = error.message || '微信登录失败，请重新扫码'
      }
    },
    async handlePhoneLogin() {
      if (!this.canSubmitPhone) {
        this.errorMsg = '请填写正确的手机号和验证码'
        return
      }
      this.loading = true
      this.errorMsg = ''
      try {
        const result = await loginByMobile({ mobile: this.phone, smsCode: this.code })
        await this.doLogin(normalizeLoginResult(result))
      } catch (error) {
        this.errorMsg = error.message || '登录失败，请稍后重试'
      } finally {
        this.loading = false
      }
    },
    async doLogin(user) {
      await this.$store.dispatch('login', user)
      this.$router.replace({ name: 'home' })
    }
  }
}
</script>

<style scoped lang="scss">
$primary: #ff7a00;
$primary-light: #ff9a3c;
$ease: cubic-bezier(0.22, 1, 0.36, 1);

.login-page {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: 100%;
  padding: 48px;
  overflow: auto;
  background:
    radial-gradient(860px 540px at 10% -8%, rgba(255, 255, 255, 0.8) 0%, rgba(255, 255, 255, 0) 62%),
    radial-gradient(820px 620px at 96% 106%, rgba(255, 168, 38, 0.5) 0%, rgba(255, 168, 38, 0) 66%),
    linear-gradient(150deg, #fff7dc 0%, #ffecb4 30%, #ffdc84 60%, #ffcb60 100%);

  &__canvas {
    position: absolute;
    inset: 0;
    overflow: hidden;
    pointer-events: none;
  }

  &__grid {
    position: absolute;
    inset: -1px;
    background-image:
      linear-gradient(rgba(206, 148, 62, 0.13) 1px, transparent 1px),
      linear-gradient(90deg, rgba(206, 148, 62, 0.13) 1px, transparent 1px);
    background-size: 46px 46px;
    -webkit-mask-image: radial-gradient(circle at 26% 18%, #000 0%, transparent 72%);
    mask-image: radial-gradient(circle at 26% 18%, #000 0%, transparent 72%);
  }

  &__noise {
    position: absolute;
    inset: 0;
    opacity: 0.028;
    background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3'/></filter><rect width='120' height='120' filter='url(%23n)'/></svg>");
  }

  &__shell {
    position: relative;
    z-index: 2;
    display: flex;
    align-items: center;
    gap: 60px;
    width: 100%;
    max-width: 1120px;
  }

  &__brand {
    flex: 1.06;
    min-width: 0;
  }

  &__main {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-width: 380px;
  }

  &__copyright {
    margin-top: 22px;
    font-size: 12px;
    letter-spacing: 0.3px;
    color: rgba(150, 112, 62, 0.62);
  }
}

.glow {
  position: absolute;
  border-radius: 50%;
  filter: blur(8px);
  animation: drift 18s ease-in-out infinite;

  &--a {
    top: -220px;
    left: -140px;
    width: 620px;
    height: 620px;
    background: radial-gradient(circle, rgba(255, 255, 255, 0.9) 0%, rgba(255, 255, 255, 0) 68%);
  }

  &--b {
    bottom: -260px;
    right: -180px;
    width: 680px;
    height: 680px;
    background: radial-gradient(circle, rgba(255, 188, 66, 0.55) 0%, rgba(255, 188, 66, 0) 70%);
    animation-delay: -6s;
  }

  &--c {
    top: 44%;
    left: 46%;
    width: 460px;
    height: 460px;
    background: radial-gradient(circle, rgba(255, 226, 160, 0.6) 0%, rgba(255, 226, 160, 0) 70%);
    animation-delay: -11s;
  }
}

.login-card {
  position: relative;
  width: 100%;
  max-width: 404px;
  padding: 26px 30px 20px;
  background: #fff;
  border-radius: 26px;
  box-shadow:
    0 32px 70px rgba(198, 138, 52, 0.24),
    0 6px 18px rgba(198, 138, 52, 0.12),
    0 0 0 1px rgba(255, 255, 255, 0.8);
  animation: card-in 0.72s $ease 0.08s both;

  &::before {
    content: '';
    position: absolute;
    top: 0;
    left: 12%;
    right: 12%;
    height: 1px;
    background: linear-gradient(90deg, transparent, rgba(255, 154, 60, 0.85), transparent);
  }
}

.login-tabs {
  position: relative;
  display: flex;
  gap: 4px;
  padding: 4px;
  background: #f8f1e5;
  border-radius: 13px;

  &__pill {
    position: absolute;
    top: 4px;
    left: 4px;
    width: calc(50% - 6px);
    height: 36px;
    background: #fff;
    border-radius: 10px;
    box-shadow: 0 6px 16px rgba(198, 138, 52, 0.14);
    transition: transform 0.34s $ease;

    &--phone {
      transform: translateX(calc(100% + 4px));
    }
  }

  &__item {
    position: relative;
    z-index: 1;
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    height: 36px;
    font-size: 13.5px;
    color: #a3907a;
    border-radius: 10px;
    transition: color 0.24s, font-weight 0.24s;

    &--active {
      color: $primary;
      font-weight: 600;
    }

    &:not(&--active):hover {
      color: #6b5640;
    }
  }
}

.panel-head {
  margin-top: 24px;

  h2 {
    font-size: 20px;
    font-weight: 600;
    color: #2e2114;
    letter-spacing: 0.2px;
  }

  p {
    margin-top: 8px;
    font-size: 12.5px;
    line-height: 1.7;
    color: #a5947f;
  }
}

.wechat-panel {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 2px;

  .panel-head {
    align-self: stretch;
  }
}

.qr-wrap {
  position: relative;
  margin: 20px 0 4px;
  padding: 12px;
  border-radius: 20px;
  background: linear-gradient(165deg, #fffaf2 0%, #fff 62%);
  border: 1px solid #ffe7d1;
  transition: box-shadow 0.3s, border-color 0.3s;

  &--ready {
    border-color: #ffd9b8;
    box-shadow: 0 12px 28px rgba(255, 122, 0, 0.12);
  }

  &__corner {
    position: absolute;
    width: 18px;
    height: 18px;
    border: 2px solid rgba(255, 122, 0, 0.55);
    border-radius: 3px;

    &--tl {
      top: 6px;
      left: 6px;
      border-right: none;
      border-bottom: none;
    }

    &--tr {
      top: 6px;
      right: 6px;
      border-left: none;
      border-bottom: none;
    }

    &--bl {
      bottom: 6px;
      left: 6px;
      border-right: none;
      border-top: none;
    }

    &--br {
      right: 6px;
      bottom: 6px;
      border-left: none;
      border-top: none;
    }
  }
}

// 微信 iframe 原始尺寸 300×508，等比缩放 0.72。
// 容器为正方形 216×216，两种视图按实测坐标分别居中：
// - 二维码视图：二维码图片在 iframe 内 y=47..329（高 282），偏移 -27px 后显示在 6.8..209.9，上下留白一致
// - 授权视图（quick）：面板 y=0..186（高 186），偏移 41px 后显示在 41..175，上下各留 41px
.qr-frame {
  position: relative;
  width: 216px;
  height: 216px;
  overflow: hidden;
  background: linear-gradient(180deg, #ffffff 0%, #fdfcfa 100%);
  border-radius: 12px;

  &__inner {
    position: relative;
    width: 100%;
    height: 100%;

    :deep(iframe) {
      position: absolute;
      top: -27px;
      left: 50%;
      width: 300px !important;
      height: 508px !important;
      margin-left: -150px;
      border: none;
      transform: scale(0.72);
      transform-origin: top center;
      transition: top 0.26s ease;
    }
  }

  &.qr-frame--quick {
    :deep(iframe) {
      top: 41px;
    }
  }
}

.qr-scan {
  position: absolute;
  top: 12px;
  left: 12px;
  right: 12px;
  height: 2px;
  background: linear-gradient(90deg, transparent, rgba(255, 122, 0, 0.85), transparent);
  box-shadow: 0 0 12px rgba(255, 122, 0, 0.6);
  border-radius: 2px;
  animation: qr-scan 2.6s ease-in-out infinite;
  pointer-events: none;
}

.qr-mask {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 22px;
  font-size: 12.5px;
  color: #8d7a63;
  text-align: center;
  background: rgba(255, 255, 255, 0.96);
  border-radius: 20px;

  p {
    margin: 0;
    line-height: 1.7;
    color: #7a6650;
  }

  &__spinner {
    width: 26px;
    height: 26px;
    border: 2px solid rgba(255, 122, 0, 0.18);
    border-top-color: $primary;
    border-radius: 50%;
    animation: spin 0.8s linear infinite;
  }

  &__icon {
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    background: #fff6ee;
    border-radius: 50%;
  }
}

.btn-ghost {
  padding: 7px 16px;
  font-size: 12.5px;
  color: $primary;
  background: #fff6ee;
  border: 1px solid #ffd9b8;
  border-radius: 999px;
  transition: all 0.2s;

  &:hover {
    background: #ffeede;
    transform: translateY(-1px);
  }
}

.phone-panel {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding-top: 2px;

  .panel-head {
    margin-bottom: 6px;
  }
}

.phone-field {
  display: flex;
  align-items: center;
  height: 50px;
  padding: 0 16px;
  background: #fff;
  border: 1px solid #f2e4d0;
  border-radius: 13px;
  transition: border-color 0.2s, background 0.2s, box-shadow 0.2s;

  &:hover {
    border-color: #f0c896;
  }

  &--focus {
    background: #fff;
    border-color: #ffb366;
    box-shadow: 0 0 0 4px rgba(255, 122, 0, 0.09);
  }

  &__area {
    font-size: 15px;
    color: #2e2114;
  }

  &__divider {
    width: 1px;
    height: 18px;
    margin: 0 12px;
    background: #f0e2cd;
  }

  &__input {
    flex: 1;
    min-width: 0;
    height: 100%;
    font-size: 15px;
    letter-spacing: 1px;
    color: #2e2114;
    background: transparent;
    border: 0;

    &::placeholder {
      color: #c4b59f;
      letter-spacing: normal;
    }
  }
}

.login-submit {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
  height: 48px;
  margin-top: 2px;
  overflow: hidden;
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 0.5px;
  color: #fff;
  background: linear-gradient(120deg, #ff9a3c 0%, #ff7a00 52%, #f26100 100%);
  border-radius: 13px;
  box-shadow: 0 12px 26px rgba(255, 116, 0, 0.32);
  transition: box-shadow 0.24s, transform 0.18s;

  &::after {
    content: '';
    position: absolute;
    top: 0;
    left: -60%;
    width: 45%;
    height: 100%;
    background: linear-gradient(100deg, transparent, rgba(255, 255, 255, 0.42), transparent);
    transform: skewX(-18deg);
    transition: left 0.62s ease;
  }

  &:hover:not(:disabled) {
    box-shadow: 0 16px 32px rgba(255, 116, 0, 0.38);
    transform: translateY(-1px);

    &::after {
      left: 120%;
    }
  }

  &:active:not(:disabled) {
    transform: translateY(0);
  }

  &:disabled {
    color: #fff;
    background: #ffd3ad;
    box-shadow: none;
    cursor: not-allowed;

    &::after {
      display: none;
    }
  }
}

.login-error {
  font-size: 12.5px;
  color: #f0453a;
  line-height: 1.6;
}

.panel-tip {
  margin-top: 10px;
  font-size: 12px;
  color: #bfb09b;
  line-height: 1.7;
  text-align: center;
}

.login-legal {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 2px;
  margin-top: 20px;
  padding-top: 16px;
  font-size: 12px;
  color: #b3a390;
  border-top: 1px solid #f6eee1;

  &__link {
    padding: 0;
    font-size: 12px;
    color: $primary;
    background: none;
    border: 0;
    transition: color 0.2s;

    &:hover {
      color: $primary-light;
      text-decoration: underline;
    }
  }
}

.panel-fade-enter-active,
.panel-fade-leave-active {
  transition: opacity 0.22s ease, transform 0.22s ease;
}

.panel-fade-enter,
.panel-fade-leave-to {
  opacity: 0;
  transform: translateY(6px);
}

@keyframes card-in {
  from {
    opacity: 0;
    transform: translateY(22px) scale(0.985);
  }

  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

@keyframes drift {
  0%,
  100% {
    transform: translate3d(0, 0, 0) scale(1);
  }

  50% {
    transform: translate3d(26px, -30px, 0) scale(1.06);
  }
}

@keyframes qr-scan {
  0% {
    top: 14px;
    opacity: 0;
  }

  12% {
    opacity: 1;
  }

  88% {
    opacity: 1;
  }

  100% {
    top: calc(100% - 16px);
    opacity: 0;
  }
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 1000px) {
  .login-page {
    padding: 32px;

    &__brand {
      display: none;
    }

    &__shell {
      max-width: 424px;
    }
  }
}
</style>
