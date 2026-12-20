<template>
  <el-dialog
    :visible="visible"
    :width="dialogWidth"
    top="5vh"
    :show-close="false"
    :close-on-click-modal="false"
    append-to-body
    custom-class="agreement-dialog"
    @close="close"
  >
    <div class="agreement">
      <header class="agreement-head">
        <div class="agreement-head__main">
          <h3 class="agreement-head__title">{{ title }}</h3>
          <p v-if="subtitle" class="agreement-head__sub">{{ subtitle }}</p>
        </div>
        <button type="button" class="agreement-head__close" title="关闭" @click="close">
          <AppIcon name="close" :size="18" color="#9aa1a9" />
        </button>
      </header>

      <div class="agreement-body" v-html="content"></div>

      <footer class="agreement-foot">
        <span class="agreement-foot__hint">请阅读并确认以上条款内容</span>
        <el-button type="primary" class="theme-button agreement-foot__btn" @click="close">我知道了</el-button>
      </footer>
    </div>
  </el-dialog>
</template>

<script>
import AppIcon from '@/components/common/AppIcon.vue'

export default {
  name: 'AgreementDialog',
  components: { AppIcon },
  props: {
    visible: { type: Boolean, default: false },
    title: { type: String, default: '协议' },
    subtitle: { type: String, default: '' },
    content: { type: String, default: '' }
  },
  computed: {
    dialogWidth() {
      // 避免窄窗口下弹窗溢出，留出左右安全边距
      return 'min(760px, calc(100vw - 96px))'
    }
  },
  methods: {
    close() {
      this.$emit('update:visible', false)
    }
  }
}
</script>

<style lang="scss">
$agreement-primary: #ff7a00;

.agreement-dialog {
  border-radius: 16px;
  overflow: hidden;
  box-shadow: 0 24px 60px rgba(23, 31, 52, 0.18);

  .el-dialog__header {
    display: none;
  }

  .el-dialog__body {
    padding: 0;
    overflow-x: hidden;
  }
}

.agreement {
  display: flex;
  flex-direction: column;
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  max-height: 88vh;
  background: #fff;
  overflow-x: hidden;
}

.agreement-head {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 16px;
  padding: 22px 26px 18px;
  background: linear-gradient(135deg, #fff8f1 0%, #fffdfb 65%, #fff 100%);
  border-bottom: 1px solid #f2f4f7;

  &::before {
    content: '';
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 3px;
    background: linear-gradient(90deg, #ffa03c, $agreement-primary 55%, #ffd9b3);
  }
}

.agreement-head__main {
  flex: 1;
  min-width: 0;
}

.agreement-head__title {
  margin: 0;
  color: #1f2329;
  font-size: 17px;
  font-weight: 600;
  letter-spacing: 0.2px;
}

.agreement-head__sub {
  margin: 5px 0 0;
  color: #9aa1a9;
  font-size: 12.5px;
}

.agreement-head__close {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  flex-shrink: 0;
  background: transparent;
  border: 0;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.15s;

  &:hover {
    background: #fff2e4;
  }
}

.agreement-body {
  flex: 1;
  min-height: 0;
  min-width: 0;
  box-sizing: border-box;
  padding: 18px 26px 8px;
  overflow-y: auto;
  overflow-x: hidden;
  word-break: break-word;
  overflow-wrap: break-word;
  color: #4e5969;
  font-size: 13.5px;
  line-height: 1.9;
  scrollbar-width: thin;

  &::-webkit-scrollbar {
    width: 6px;
  }

  &::-webkit-scrollbar-thumb {
    background: #f0d8c2;
    border-radius: 3px;
  }

  &::-webkit-scrollbar-track {
    background: transparent;
  }

  h2 {
    margin: 22px 0 8px;
    padding-left: 10px;
    color: #1f2329;
    font-size: 14.5px;
    font-weight: 600;
    line-height: 1.6;
    border-left: 3px solid $agreement-primary;
  }

  h3 {
    margin: 16px 0 6px;
    color: #1f2329;
    font-size: 13.5px;
    font-weight: 600;
  }

  p {
    margin: 8px 0 0;
    color: #4e5969;
    text-align: justify;
  }

  ul {
    margin: 8px 0 0;
    padding-left: 20px;
    list-style: none;
  }

  li {
    position: relative;
    margin: 4px 0;
    padding-left: 12px;

    &::before {
      content: '';
      position: absolute;
      top: 12px;
      left: 0;
      width: 4px;
      height: 4px;
      background: #d6dbe1;
      border-radius: 50%;
    }
  }

  strong {
    color: #1f2329;
    font-weight: 600;
  }

  .agreement-meta {
    margin-top: 22px;
    padding-top: 14px;
    color: #9aa1a9;
    font-size: 12.5px;
    border-top: 1px dashed #eef0f3;
    text-align: right;
  }
}

.agreement-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 26px 18px;
  background: #fcfcfd;
  border-top: 1px solid #f2f4f7;
}

.agreement-foot__hint {
  color: #9aa1a9;
  font-size: 12.5px;
}

.agreement-foot__btn {
  width: 120px;
  height: 36px;
  padding: 0;
  color: #fff !important;
  font-size: 13px;
  font-weight: 500;
  border: 1px solid transparent !important;
  border-radius: 9px;
  background: linear-gradient(135deg, #ffa03c, $agreement-primary) !important;
  box-shadow: 0 8px 18px rgba(255, 122, 0, 0.24);
  transition: all 0.18s;

  &:hover,
  &:focus {
    background: linear-gradient(135deg, #ffab52, #ef7200) !important;
    box-shadow: 0 10px 22px rgba(255, 122, 0, 0.32);
    transform: translateY(-1px);
  }

  &:active {
    box-shadow: 0 6px 14px rgba(255, 122, 0, 0.24);
    transform: translateY(0);
  }
}
</style>
