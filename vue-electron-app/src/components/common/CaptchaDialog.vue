<template>
  <el-dialog
    :visible="visible"
    title="安全验证"
    width="460px"
    custom-class="captcha-dialog"
    append-to-body
    :close-on-click-modal="false"
    @close="close"
    @opened="loadCaptcha"
  >
    <div class="captcha-dialog__body">
      <p class="captcha-dialog__tip">
        请完成图形验证，通过后会向
        <strong>{{ maskedMobile }}</strong>
        发送短信验证码
      </p>

      <div class="captcha-dialog__image-row">
        <div class="captcha-dialog__image" @click="loadCaptcha">
          <img v-if="captchaImage" :src="captchaImage" alt="图形验证码" />
          <span v-else>{{ loadingCaptcha ? '验证码加载中…' : '点击重新加载' }}</span>
        </div>
        <button type="button" class="captcha-dialog__refresh" title="换一张" :disabled="loadingCaptcha" @click="loadCaptcha">
          <AppIcon name="reload" :size="16" :class="{ 'captcha-dialog__icon--spin': loadingCaptcha }" />
        </button>
      </div>

      <el-input
        v-model.trim="captchaValue"
        maxlength="6"
        placeholder="请输入计算结果"
        class="captcha-dialog__input"
        @keyup.enter.native="submit"
      />

      <div class="captcha-dialog__actions">
        <el-button @click="close">取消</el-button>
        <el-button class="captcha-dialog__confirm" type="primary" :loading="sending" :disabled="!captchaValue" @click="submit">确定并发送</el-button>
      </div>
    </div>
  </el-dialog>
</template>

<script>
import AppIcon from '@/components/common/AppIcon.vue'
import { fetchCaptcha, sendSmsCode } from '@/api/user'
import { getBizData } from '@/utils/apiResult'

export default {
  name: 'CaptchaDialog',
  components: { AppIcon },
  props: {
    visible: { type: Boolean, default: false },
    mobile: { type: String, default: '' }
  },
  data() {
    return {
      captchaUuid: '',
      captchaImage: '',
      captchaValue: '',
      loadingCaptcha: false,
      sending: false
    }
  },
  computed: {
    maskedMobile() {
      return this.mobile ? this.mobile.replace(/^(\d{3})\d{4}(\d{4})$/, '$1****$2') : ''
    }
  },
  methods: {
    close() {
      this.$emit('update:visible', false)
    },
    async loadCaptcha() {
      if (this.loadingCaptcha) return
      this.loadingCaptcha = true
      try {
        const result = await fetchCaptcha()
        const data = getBizData(result)
        this.captchaUuid = data.uuid
        this.captchaImage = data.picContent
          ? (data.picContent.startsWith('data:') ? data.picContent : `data:image/png;base64,${data.picContent}`)
          : ''
        this.captchaValue = ''
      } catch (error) {
        if (!error.messageShown) this.$message.error(error.message || '获取图形验证码失败')
      } finally {
        this.loadingCaptcha = false
      }
    },
    async submit() {
      if (!this.captchaValue) return this.$message.warning('请输入图形验证码')
      this.sending = true
      try {
        const result = await sendSmsCode({
          captchaUuid: this.captchaUuid,
          captchaValue: this.captchaValue,
          mobile: this.mobile
        })
        const data = result || {}
        this.$message.success(data.message || '短信验证码已发送')
        this.close()
        this.$emit('sent')
      } catch (error) {
        if (!error.messageShown) this.$message.error(error.message || '短信验证码发送失败')
        await this.loadCaptcha()
      } finally {
        this.sending = false
      }
    }
  }
}
</script>

<style scoped lang="scss">
.captcha-dialog__body {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.captcha-dialog__tip {
  margin: 0;
  font-size: 13px;
  color: #7a6650;
  line-height: 1.7;

  strong {
    color: #2e2114;
    font-weight: 600;
  }
}

.captcha-dialog__image-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.captcha-dialog__image {
  flex: 1;
  height: 64px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #fdf6ea;
  border: 1px solid #f2e5d3;
  border-radius: 10px;
  overflow: hidden;
  cursor: pointer;
  font-size: 12.5px;
  color: #b09e88;

  img {
    height: 100%;
    object-fit: contain;
  }
}

.captcha-dialog__refresh {
  width: 48px;
  height: 64px;
  display: grid;
  place-items: center;
  color: #ff7a00;
  background: #fff6ee;
  border: 1px solid #ffe2c8;
  border-radius: 10px;
  transition: all 0.18s;

  &:hover:not(:disabled) {
    background: #ffeedd;
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }
}

.captcha-dialog__icon--spin {
  animation: captcha-spin 0.9s linear infinite;
}

.captcha-dialog__actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 2px;
}

// 「确定并发送」使用主题橙色
.captcha-dialog__confirm.el-button--primary {
  color: #fff;
  background: linear-gradient(120deg, #ff9a3c 0%, #ff7a00 55%, #f26100 100%);
  border-color: #ff7a00;
  box-shadow: 0 8px 18px rgba(255, 116, 0, 0.26);

  &:hover,
  &:focus {
    color: #fff;
    background: linear-gradient(120deg, #ffab5c 0%, #ff8a1f 55%, #ff6f10 100%);
    border-color: #ff8a1f;
  }

  &:active {
    background: #f26100;
    border-color: #f26100;
  }

  &.is-disabled,
  &.is-disabled:hover,
  &.is-disabled:focus {
    color: #fff;
    background: #ffd3ad;
    border-color: #ffd3ad;
    box-shadow: none;
  }
}

@keyframes captcha-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
