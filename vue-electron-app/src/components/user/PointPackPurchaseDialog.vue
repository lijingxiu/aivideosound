<template>
  <div class="point-pack-entry">
    <el-dialog
    :visible="visible"
    title="购买积分"
    width="760px"
    top="6vh"
    custom-class="profile-dialog point-pack-dialog"
    :close-on-click-modal="false"
    @close="handleClose"
  >
    <div class="purchase">
      <div class="purchase-head">
        <div class="purchase-head__title">
          积分包购买
          <span class="purchase-head__sub">积分可用于视频译制、字幕处理等全部功能</span>
        </div>
        <div class="purchase-head__balance">
          当前积分
          <strong>{{ pointLeft || 0 }}</strong>
        </div>
      </div>

      <div v-loading="productsLoading" class="pack-grid">
        <button
          v-for="pack in products"
          :key="pack.id"
          type="button"
          class="pack-card"
          :class="{ 'is-selected': selectedId === pack.id }"
          @click="selectPack(pack)"
        >
          <span v-if="pack.tag" class="pack-tag">{{ pack.tag }}</span>
          <span v-if="selectedId === pack.id" class="pack-check">✓</span>
          <span class="pack-name">{{ pack.name }}</span>
          <div class="pack-price">
            <span class="pack-price__now">{{ pack.priceShow || formatPrice(pack.price) }}</span>
            <s v-if="pack.priceShowOrigin" class="pack-price__origin">{{ pack.priceShowOrigin }}</s>
          </div>
          <span class="pack-descr">{{ pack.descr || '—' }}</span>
        </button>
        <el-empty
          v-if="!productsLoading && !products.length"
          class="pack-empty"
          description="暂无可购买的积分包"
          :image-size="80"
        />
      </div>

      <div v-if="payState === 'success'" class="pay-result">
        <span class="pay-result__badge">✓</span>
        <h3>支付成功</h3>
        <p>积分已到账，感谢您的购买</p>
        <el-button class="pay-result__btn" @click="finish">完成</el-button>
      </div>

      <template v-else-if="selectedPack">
        <div class="pay-area">
          <div class="pay-left">
            <div class="pay-tabs">
              <button
                v-for="channel in channels"
                :key="channel.value"
                type="button"
                class="pay-tab"
                :class="{ 'is-active': payChannel === channel.value }"
                @click="switchChannel(channel.value)"
              >
                <span :class="['pay-logo', `pay-logo--${channel.value}`]">{{ channel.logo }}</span>
                {{ channel.label }}
              </button>
            </div>

            <div class="qr-panel">
              <div v-if="alipayFrameUrl" class="alipay-viewport">
                <iframe
                  :key="orderSeq"
                  class="alipay-frame"
                  :style="alipayFrameStyle"
                  :src="alipayFrameUrl"
                  scrolling="no"
                  title="支付宝支付二维码"
                  sandbox="allow-forms allow-scripts allow-same-origin"
                  referrerpolicy="no-referrer"
                ></iframe>
              </div>
              <img v-else-if="qrDataUrl" class="qr-image" :src="qrDataUrl" :alt="`${channelLabel}支付二维码`" />
              <div v-else-if="payState === 'failed'" class="qr-state qr-state--error">
                <span>二维码获取失败</span>
                <button type="button" class="qr-retry" @click="createOrder">重新获取</button>
              </div>
              <div v-else class="qr-state">
                <AppIcon name="reload" :size="22" color="#ff7a00" class="qr-state__icon--spinning" />
                <span>正在生成二维码…</span>
              </div>
            </div>

            <button v-if="hasPaymentCode" type="button" class="qr-refresh" @click="createOrder">刷新二维码</button>
          </div>

          <div class="pay-right">
            <div class="pay-title">
              {{ channelLabel }}扫码，支付：
              <span class="pay-title__price">{{ selectedPack.priceShow || formatPrice(selectedPack.price) }}</span>
            </div>
            <p class="pay-desc">
              已选 {{ selectedPack.name }}，请使用{{ channelLabel }}扫描左侧二维码完成支付
            </p>

            <div v-if="payState === 'failed' && hasPaymentCode" class="pay-failed">
              <span>订单已过期，请刷新二维码后重新支付</span>
              <el-button size="mini" class="pay-failed__btn" @click="createOrder">刷新二维码</el-button>
            </div>
            <div v-else-if="polling" class="pay-polling">
              <span class="pay-polling__dot"></span>
              正在确认支付结果，支付完成后积分将自动到账
            </div>

            <div v-if="payTipText" class="pay-tip">
              <h4>购买须知</h4>
              <p>{{ payTipText }}</p>
            </div>
          </div>
        </div>

        <p class="agreement">
          支付即代表您阅读并同意
          <a href="#" @click.prevent="showAgreement">《积分服务协议》</a>
        </p>
      </template>
    </div>
  </el-dialog>

  <MemberAgreementDialog
    :visible.sync="agreementDialog"
  />
  </div>
</template>

<script>
import QRCode from 'qrcode'
import AppIcon from '@/components/common/AppIcon.vue'
import MemberAgreementDialog from '@/components/user/MemberAgreementDialog.vue'
import { getBizData } from '@/utils/apiResult'
import {
  fetchPointPackProducts,
  createPointPackWxOrder,
  createPointPackAliOrder,
  fetchPointPackOrder
} from '@/api/user'

const POLL_INTERVAL = 2500

// 微信支付标识（SVG 绘制，避免依赖图片资源）
const WECHAT_LOGO_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
  '<rect width="64" height="64" rx="18" fill="#07c160"/>' +
  '<path fill="#fff" d="M27 12c-11 0-20 7-20 16 0 5 3 10 8 13l-2 8 9-4c2 .5 4 .8 6 .8 11 0 20-7 20-16S38 12 27 12zm-7 18a3 3 0 1 1 0-6 3 3 0 0 1 0 6zm14 0a3 3 0 1 1 0-6 3 3 0 0 1 0 6z"/>' +
  '<path fill="#fff" d="M45 31c8 0 14 5 14 12 0 4-2 7-6 9l1 6-7-3-3 .3c-8 0-14-5-14-12s7-12 15-12zm-5 14a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4zm10 0a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4z"/>' +
  '</svg>'

const CJK_FONT_STACK =
  '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", "Source Han Sans SC", sans-serif'

export default {
  name: 'PointPackPurchaseDialog',
  components: { AppIcon, MemberAgreementDialog },
  props: {
    visible: { type: Boolean, default: false },
    pointLeft: { type: Number, default: 0 }
  },
  data() {
    return {
      products: [],
      payTip: '',
      productsLoading: false,
      selectedId: null,
      payChannel: 'ali',
      channels: [
        { value: 'ali', label: '支付宝', logo: '支' },
        { value: 'wx', label: '微信支付', logo: '微' }
      ],
      qrDataUrl: '',
      alipayFrameUrl: '',
      orderUuid: '',
      payState: 'idle',
      polling: false,
      pollTimer: null,
      orderSeq: 0,
      agreementDialog: false
    }
  },
  computed: {
    selectedPack() {
      return this.products.find(pack => pack.id === this.selectedId) || null
    },
    hasPaymentCode() {
      return Boolean(this.alipayFrameUrl || this.qrDataUrl)
    },
    alipayFrameStyle() {
      // 支付宝页面内容跨域，隐藏 iframe 滚动条后按原始码宽缩放，避免显示区域出现额外留白。
      let codeWidth = 100
      try {
        const gateway = new URL(this.alipayFrameUrl)
        const bizContent = JSON.parse(gateway.searchParams.get('biz_content') || '{}')
        const configuredWidth = Number(bizContent.qrcode_width)
        if (Number(bizContent.qr_pay_mode) === 4 && configuredWidth > 0 && Number.isFinite(configuredWidth)) {
          codeWidth = configuredWidth
        }
      } catch (error) {
        // 未提供自定义码宽时，按支付宝当前默认的 100px 二维码展示。
      }
      return {
        width: `${codeWidth}px`,
        height: `${codeWidth}px`,
        transform: `scale(${288 / codeWidth})`
      }
    },
    channelLabel() {
      return this.payChannel === 'ali' ? '支付宝' : '微信'
    },
    payTipText() {
      return String(this.payTip || '').replace(/^购买须知\s*[:：]\s*/, '')
    }
  },
  watch: {
    visible(value) {
      if (value) {
        this.reset()
        this.loadProducts()
      } else {
        this.orderSeq += 1
        this.alipayFrameUrl = ''
        this.stopPolling()
      }
    }
  },
  mounted() {
    if (this.visible) {
      this.reset()
      this.loadProducts()
    }
  },
  beforeDestroy() {
    this.stopPolling()
  },
  methods: {
    reset() {
      this.products = []
      this.payTip = ''
      this.selectedId = null
      this.payChannel = 'ali'
      this.qrDataUrl = ''
      this.alipayFrameUrl = ''
      this.orderUuid = ''
      this.payState = 'idle'
      this.orderSeq += 1
      this.stopPolling()
    },
    async loadProducts() {
      this.productsLoading = true
      try {
        const response = await fetchPointPackProducts()
        const result = getBizData(response)
        this.products = Array.isArray(result.list) ? result.list : []
        this.payTip = result.payTip || ''
        if (this.products.length) {
          this.selectedId = this.products[0].id
          await this.createOrder()
        }
      } catch (error) {
        this.products = []
        this.payTip = ''
      } finally {
        this.productsLoading = false
      }
    },
    selectPack(pack) {
      if (this.payState === 'success') return
      if (this.selectedId === pack.id && this.hasPaymentCode) return
      this.selectedId = pack.id
      if (this.products.length) this.createOrder()
    },
    switchChannel(channel) {
      if (this.payState === 'success') return
      if (this.payChannel === channel) return
      this.payChannel = channel
      if (this.selectedPack) this.createOrder()
    },
    async createOrder() {
      if (!this.selectedPack) return
      const seq = ++this.orderSeq
      this.stopPolling()
      this.qrDataUrl = ''
      this.alipayFrameUrl = ''
      this.orderUuid = ''
      this.payState = 'idle'
      try {
        const orderChannel = this.payChannel
        const action = orderChannel === 'ali' ? createPointPackAliOrder : createPointPackWxOrder
        const response = await action(this.selectedPack.id)
        if (seq !== this.orderSeq) return
        const result = getBizData(response)
        const payContent = orderChannel === 'ali'
          ? this.buildAlipayFrameUrl(result.payParams)
          : result.payCodeUrl
        if (!payContent) {
          this.payState = 'failed'
          return
        }
        if (orderChannel === 'ali') {
          this.alipayFrameUrl = payContent
        } else {
          let qrDataUrl = await QRCode.toDataURL(String(payContent), {
            margin: 2,
            width: 1024,
            errorCorrectionLevel: 'H',
            color: { dark: '#1f2329', light: '#ffffff' }
          })
          qrDataUrl = await this.addPaymentLogo(qrDataUrl, orderChannel)
          if (seq !== this.orderSeq) return
          this.qrDataUrl = qrDataUrl
        }
        this.orderUuid = result?.orderUuid || ''
        this.payState = 'paying'
        if (this.orderUuid) this.startPolling()
      } catch (error) {
        if (seq !== this.orderSeq) return
        this.payState = 'failed'
      }
    },
    buildAlipayFrameUrl(payParams) {
      if (typeof payParams !== 'string' || !payParams.trim()) return ''
      const html = new DOMParser().parseFromString(payParams, 'text/html')
      const form = html.querySelector('form[name="punchout_form"]')
      const action = form?.getAttribute('action')
      if (!action) return ''

      const gateway = new URL(action)
      if (gateway.origin !== 'https://openapi.alipay.com' || gateway.pathname !== '/gateway.do' ||
          gateway.username || gateway.password || !gateway.searchParams.get('sign') ||
          gateway.searchParams.get('method') !== 'alipay.trade.page.pay') return ''

      const fields = new URLSearchParams()
      for (const input of form.querySelectorAll('input[type="hidden"][name]:not([disabled])')) {
        fields.append(input.name, input.value)
      }
      if (!fields.get('biz_content')) return ''

      // 后端需在签名前设置 qr_pay_mode=4、qrcode_width=240，原样保留已签名参数供 iframe 请求。
      gateway.hash = ''
      return `${gateway.href}&${fields.toString()}`
    },
    addPaymentLogo(qrDataUrl, channel) {
      return new Promise((resolve, reject) => {
        const qrImage = new Image()
        qrImage.onload = () => {
          const canvas = document.createElement('canvas')
          const context = canvas.getContext('2d')
          if (!context) {
            reject(new Error('无法绘制支付二维码'))
            return
          }

          canvas.width = qrImage.naturalWidth
          canvas.height = qrImage.naturalHeight
          context.drawImage(qrImage, 0, 0)

          const size = Math.round(canvas.width * 0.18)
          const x = (canvas.width - size) / 2
          const y = (canvas.height - size) / 2
          const padding = Math.round(size * 0.12)
          const backgroundSize = size + padding * 2
          const backgroundX = (canvas.width - backgroundSize) / 2
          const backgroundY = (canvas.height - backgroundSize) / 2
          const radius = Math.round(backgroundSize * 0.2)

          context.fillStyle = '#ffffff'
          context.beginPath()
          context.roundRect(backgroundX, backgroundY, backgroundSize, backgroundSize, radius)
          context.fill()

          const logoSvg = channel === 'wx' ? WECHAT_LOGO_SVG : null
          if (!logoSvg) {
            // 支付宝标识：用系统 CJK 字体直接绘制“支”字，字形才是标准写法
            const size2 = Math.round(canvas.width * 0.18)
            const x2 = (canvas.width - size2) / 2
            const y2 = (canvas.height - size2) / 2
            const padding = Math.round(size2 * 0.12)
            const backgroundSize = size2 + padding * 2
            const backgroundX = (canvas.width - backgroundSize) / 2
            const backgroundY = (canvas.height - backgroundSize) / 2
            const radius = Math.round(backgroundSize * 0.2)

            context.fillStyle = '#ffffff'
            context.beginPath()
            context.roundRect(backgroundX, backgroundY, backgroundSize, backgroundSize, radius)
            context.fill()
            context.fillStyle = '#1677ff'
            context.beginPath()
            context.roundRect(x2, y2, size2, size2, Math.round(size2 * 0.18))
            context.fill()
            context.fillStyle = '#ffffff'
            context.font = `700 ${Math.round(size2 * 0.62)}px ${CJK_FONT_STACK}`
            context.textAlign = 'center'
            context.textBaseline = 'middle'
            context.fillText('支', canvas.width / 2, canvas.height / 2 + size2 * 0.02)
            resolve(canvas.toDataURL('image/png'))
            return
          }

          const logo = new Image()
          logo.onload = () => {
            context.drawImage(logo, x, y, size, size)
            resolve(canvas.toDataURL('image/png'))
          }
          logo.onerror = reject
          logo.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(logoSvg)}`
        }
        qrImage.onerror = reject
        qrImage.src = qrDataUrl
      })
    },
    startPolling() {
      this.stopPolling()
      this.polling = true
      this.pollTimer = setTimeout(this.checkOrder, POLL_INTERVAL)
    },
    stopPolling() {
      if (this.pollTimer) clearTimeout(this.pollTimer)
      this.pollTimer = null
      this.polling = false
    },
    async checkOrder() {
      if (!this.orderUuid || this.payState !== 'paying') {
        this.stopPolling()
        return
      }
      const seq = this.orderSeq
      try {
        const response = await fetchPointPackOrder(this.orderUuid)
        if (seq !== this.orderSeq || !this.visible) return
        const result = getBizData(response)
        const state = Number(result.state)
        if (state === 1) {
          this.stopPolling()
          this.payState = 'success'
          this.$emit('success', result)
          return
        }
        if (state === 2) {
          this.stopPolling()
          this.payState = 'failed'
          return
        }
      } catch (error) {
        // 轮询失败不打断流程，继续等待下一轮
      }
      if (seq === this.orderSeq && this.polling && this.visible) {
        this.pollTimer = setTimeout(this.checkOrder, POLL_INTERVAL)
      }
    },
    formatPrice(price) {
      const value = Number(price || 0) / 100
      return `¥${Number.isInteger(value) ? value : value.toFixed(2)}`
    },
    handleClose() {
      this.stopPolling()
      this.$emit('update:visible', false)
    },
    showAgreement() {
      this.agreementDialog = true
    },
    finish() {
      this.stopPolling()
      this.$emit('update:visible', false)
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

.purchase {
  display: flex;
  flex-direction: column;
  max-height: calc(100vh - 160px);
  padding-right: 4px;
  overflow-y: auto;
  scrollbar-width: thin;
}

.purchase::-webkit-scrollbar {
  width: 5px;
}

.purchase::-webkit-scrollbar-thumb {
  background: #f2d9c2;
  border-radius: 3px;
}

.purchase-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 12px;
  flex: 0 0 auto;
}

.purchase-head__title {
  display: flex;
  align-items: baseline;
  gap: 10px;
  color: $text;
  font-size: 15px;
  font-weight: 600;
}

.purchase-head__sub {
  color: $text-muted;
  font-size: 12px;
  font-weight: 400;
}

.purchase-head__balance {
  color: $text-sub;
  font-size: 13px;
  white-space: nowrap;

  strong {
    margin-left: 6px;
    color: $primary;
    font-size: 18px;
    font-variant-numeric: tabular-nums;
  }
}

.pack-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  min-height: 120px;
}

.pack-empty {
  flex: 1 0 100%;
}

.pack-card {
  position: relative;
  flex: 0 0 calc((100% - 24px) / 3);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 20px 12px 12px;
  overflow: hidden;
  font-family: inherit;
  background: #fff;
  border: 1px solid $border;
  border-radius: 14px;
  cursor: pointer;
  transition: all 0.18s;

  &:hover {
    border-color: #ffcfa6;
    box-shadow: 0 10px 24px rgba(255, 122, 0, 0.1);
    transform: translateY(-2px);
  }

  &.is-selected {
    border-color: $primary;
    background: linear-gradient(180deg, #fff8f1 0%, #fff 78%);
    box-shadow: 0 10px 24px rgba(255, 122, 0, 0.16);
  }
}

.pack-tag {
  position: absolute;
  top: 0;
  right: 0;
  padding: 3px 10px 4px;
  color: #fff;
  font-size: 12px;
  line-height: 1.2;
  border-radius: 0 14px 0 12px;
  background: linear-gradient(135deg, #ffa03c, $primary);
}

.pack-check {
  position: absolute;
  top: 10px;
  left: 10px;
  display: grid;
  place-items: center;
  width: 18px;
  height: 18px;
  color: #fff;
  font-size: 11px;
  line-height: 1;
  border-radius: 50%;
  background: $primary;
  box-shadow: 0 4px 10px rgba(255, 122, 0, 0.3);
}

.pack-name {
  color: $text;
  font-size: 14px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.pack-price {
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.pack-price__now {
  color: $primary;
  font-size: 19px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.pack-price__origin {
  color: $text-muted;
  font-size: 12px;
  text-decoration: line-through;
}

.pack-descr {
  color: $text-muted;
  font-size: 11.5px;
}

.pay-area {
  display: flex;
  gap: 18px;
  margin-top: 12px;
  padding: 14px 16px;
  background: #fbfbfd;
  border: 1px solid $border;
  border-radius: 14px;
}

.pay-left {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 292px;
}

.pay-tabs {
  display: flex;
  width: 100%;
  padding: 3px;
  background: #f1f2f5;
  border-radius: 10px;
}

.pay-tab {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 30px;
  color: $text-sub;
  font-family: inherit;
  font-size: 13px;
  background: transparent;
  border: 0;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.15s;

  &.is-active {
    color: $text;
    font-weight: 600;
    background: #fff;
    box-shadow: 0 2px 8px rgba(23, 31, 52, 0.08);
  }
}

.pay-logo {
  display: grid;
  place-items: center;
  width: 16px;
  height: 16px;
  color: #fff;
  font-size: 10px;
  font-weight: 600;
  line-height: 1;
  border-radius: 4px;

  &--ali {
    background: #1677ff;
  }

  &--wx {
    background: #07c160;
  }
}

.qr-panel {
  display: grid;
  place-items: center;
  width: 268px;
  height: 268px;
  margin-top: 10px;
  background: #fff;
  border: 1px solid $border;
  border-radius: 12px;
}

.qr-image {
  width: 240px;
  height: 240px;
  display: block;
}

.alipay-viewport {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 240px;
  height: 240px;
  overflow: hidden;
}

.alipay-frame {
  display: block;
  flex: none;
  max-width: none;
  max-height: none;
  margin: 0;
  padding: 0;
  border: 0;
  background: #fff;
  overflow: hidden;
  transform-origin: center;
}

.qr-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  color: $text-muted;
  font-size: 12px;
  text-align: center;
}

.qr-state__icon--spinning {
  animation: qr-spin 0.9s linear infinite;
}

@keyframes qr-spin {
  to { transform: rotate(360deg); }
}

.qr-state--error {
  color: $text-sub;
}

.qr-retry {
  padding: 4px 12px;
  color: $primary;
  font-family: inherit;
  font-size: 12px;
  border: 1px solid #ffd9b8;
  border-radius: 8px;
  background: #fffaf5;
  cursor: pointer;
  transition: all 0.15s;

  &:hover {
    background: #fff3e6;
  }
}

.qr-refresh {
  margin-top: 10px;
  padding: 0;
  color: $text-muted;
  font-family: inherit;
  font-size: 12px;
  background: transparent;
  border: 0;
  cursor: pointer;

  &:hover {
    color: $primary;
  }
}

.agreement {
  margin: 10px 0 0;
  color: $text-muted;
  font-size: 12px;
  text-align: center;

  a {
    color: $text-sub;
    text-decoration: underline;
    text-underline-offset: 2px;

    &:hover {
      color: $primary;
    }
  }
}

.pay-right {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  padding: 2px 2px 0;
}

.pay-title {
  color: $text;
  font-size: 15px;

  &__price {
    color: $primary;
    font-size: 20px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
}

.pay-desc {
  margin: 6px 0 0;
  color: $text-sub;
  font-size: 12px;
  line-height: 1.7;
}

.pay-polling {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
  color: $text-muted;
  font-size: 12px;
}

.pay-polling__dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: $primary;
  animation: polling-pulse 1.2s ease-in-out infinite;
}

@keyframes polling-pulse {
  0%,
  100% {
    opacity: 0.35;
    transform: scale(0.85);
  }
  50% {
    opacity: 1;
    transform: scale(1);
  }
}

.pay-failed {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 12px;
  color: #d9691a;
  font-size: 12px;
}

.pay-failed__btn {
  color: $primary;
  border-color: #ffd9b8;
  background: #fffaf5;
}

.pay-tip {
  margin-top: 12px;
  padding-top: 10px;
  max-height: 162px;
  overflow-y: auto;
  border-top: 1px dashed #e7e2db;
  color: $text-sub;
  font-size: 12px;
  line-height: 1.85;
  scrollbar-width: thin;

  &::-webkit-scrollbar {
    width: 4px;
  }

  &::-webkit-scrollbar-thumb {
    background: #ecdfd1;
    border-radius: 2px;
  }

  h4 {
    margin: 0 0 4px;
    color: $text;
    font-size: 13px;
    font-weight: 600;
  }

  p {
    margin: 0;
    white-space: pre-line;
  }
}

.pay-result {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 34px 20px 30px;
  margin-top: 18px;
  background: linear-gradient(180deg, #fff8f1, #fff);
  border: 1px solid #ffeedd;
  border-radius: 14px;

  h3 {
    margin: 14px 0 0;
    color: $text;
    font-size: 18px;
    font-weight: 600;
  }

  p {
    margin: 6px 0 0;
    color: $text-sub;
    font-size: 13px;
  }
}

.pay-result__badge {
  display: grid;
  place-items: center;
  width: 52px;
  height: 52px;
  color: #fff;
  font-size: 26px;
  border-radius: 50%;
  background: linear-gradient(135deg, #ffb066, $primary);
  box-shadow: 0 10px 24px rgba(255, 122, 0, 0.28);
}

.pay-result__btn {
  width: 148px;
  margin-top: 22px;
  color: #fff;
  border: 1px solid transparent;
  background: linear-gradient(135deg, #ffa03c, $primary);
  box-shadow: 0 8px 18px rgba(255, 122, 0, 0.24);

  &:hover,
  &:focus {
    color: #fff;
    border-color: transparent;
    background: linear-gradient(135deg, #ffab52, #ef7200);
    box-shadow: 0 10px 22px rgba(255, 122, 0, 0.32);
  }
}

@media (max-width: 820px) {
  .pack-grid {
    grid-template-columns: 1fr;
  }

  .pay-area {
    flex-direction: column;
    align-items: center;
  }

  .pay-right {
    width: 100%;
  }
}
</style>
