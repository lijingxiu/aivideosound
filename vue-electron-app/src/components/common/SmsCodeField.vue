<template>
  <div :id="id" class="sms-field" :class="{ 'sms-field--focus': focused }">
    <input
      class="sms-field__input"
      type="text"
      inputmode="numeric"
      autocomplete="one-time-code"
      maxlength="6"
      :value="value"
      :placeholder="placeholder"
      @input="$emit('input', $event.target.value.replace(/\D/g, ''))"
      @focus="focused = true"
      @blur="focused = false"
      @keyup.enter="$emit('submit')"
    />
    <span class="sms-field__divider" />
    <button type="button" class="sms-field__btn" :disabled="countdown > 0 || !mobileValid" @click="openCaptcha">
      {{ countdown > 0 ? `${countdown}s 后重发` : '获取验证码' }}
    </button>

    <CaptchaDialog :visible.sync="captchaVisible" :mobile="mobile" @sent="handleSent" />
  </div>
</template>

<script>
import CaptchaDialog from '@/components/common/CaptchaDialog.vue'

const COUNTDOWN_SECONDS = 60

export default {
  name: 'SmsCodeField',
  components: { CaptchaDialog },
  props: {
    id: { type: String, default: '' },
    value: { type: String, default: '' },
    mobile: { type: String, default: '' },
    placeholder: { type: String, default: '请输入验证码' }
  },
  data() {
    return {
      focused: false,
      countdown: 0,
      countdownTimer: null,
      captchaVisible: false
    }
  },
  computed: {
    mobileValid() {
      return /^1[3-9]\d{9}$/.test(this.mobile)
    }
  },
  beforeDestroy() {
    this.stopCountdown()
  },
  methods: {
    openCaptcha() {
      if (!this.mobileValid) {
        this.$message.warning('请先输入正确的手机号')
        return
      }
      this.captchaVisible = true
    },
    handleSent() {
      this.startCountdown()
      this.$emit('sent')
    },
    startCountdown() {
      this.stopCountdown()
      this.countdown = COUNTDOWN_SECONDS
      this.countdownTimer = setInterval(() => {
        this.countdown -= 1
        if (this.countdown <= 0) this.stopCountdown()
      }, 1000)
    },
    stopCountdown() {
      if (this.countdownTimer) clearInterval(this.countdownTimer)
      this.countdownTimer = null
      this.countdown = 0
    },
    reset() {
      this.stopCountdown()
    }
  }
}
</script>

<style scoped lang="scss">
.sms-field {
  display: flex;
  align-items: center;
  height: 48px;
  padding: 0 6px 0 16px;
  background: #fff;
  border: 1px solid #f2e4d0;
  border-radius: 12px;
  transition: border-color 0.18s, background 0.18s, box-shadow 0.18s;

  &:hover {
    border-color: #f0c896;
  }

  &--focus {
    background: #fff;
    border-color: #ffb366;
    box-shadow: 0 0 0 4px rgba(255, 122, 0, 0.08);
  }

  &__input {
    flex: 1;
    min-width: 0;
    height: 100%;
    color: #2e2114;
    font-size: 15px;
    letter-spacing: 1px;
    background: transparent;
    border: 0;

    &::placeholder {
      color: #c4b59f;
      letter-spacing: normal;
    }
  }

  &__divider {
    width: 1px;
    height: 18px;
    margin: 0 12px;
    background: #f0e2cd;
  }

  &__btn {
    flex-shrink: 0;
    padding: 0 4px;
    color: #ff7a00;
    font-size: 13.5px;
    font-weight: 500;
    white-space: nowrap;
    background: transparent;
    border: 0;

    &:hover:not(:disabled) {
      color: #ff9a3c;
    }

    &:disabled {
      color: #c4b59f;
      cursor: not-allowed;
    }
  }
}
</style>
