<template>
  <div class="brand-panel">
    <header class="brand-panel__head">
      <img class="brand-panel__mark" src="@/../public/app-icon.svg" alt="" />
      <span class="brand-panel__name">千音传译</span>
      <span class="brand-panel__badge">AI译制平台</span>
    </header>

    <div class="brand-panel__body">
      <h1 class="brand-panel__slogan">视频翻译 · 配音 · 压制<br />一站式解决方案</h1>
      <p class="brand-panel__desc">从字幕识别、智能翻译到 AI 配音与压制导出，让每个视频低成本跨越语言边界。</p>

      <ul class="brand-panel__features">
        <li v-for="(item, index) in features" :key="item.title" class="feature" :style="{ animationDelay: `${0.22 + index * 0.09}s` }">
          <span class="feature__icon">
            <AppIcon :name="item.icon" :size="17" color="#fff" />
          </span>
          <div class="feature__text">
            <strong>{{ item.title }}</strong>
            <span>{{ item.desc }}</span>
          </div>
          <span class="feature__arrow"><AppIcon name="arrow-right" :size="12" color="rgba(170,120,60,.5)" /></span>
        </li>
      </ul>
    </div>

    <footer class="brand-panel__foot">
      <div class="wave" aria-hidden="true">
        <span v-for="n in 9" :key="n" :style="{ animationDelay: `${n * 0.08}s` }" />
      </div>
      <span>北京熠声科技有限责任公司</span>
    </footer>
  </div>
</template>

<script>
import AppIcon from '@/components/common/AppIcon.vue'

export default {
  name: 'LoginBrandPanel',
  components: { AppIcon },
  data() {
    return {
      features: [
        { icon: 'video', title: '视频翻译', desc: '多语种字幕识别，整句翻译润色更自然' },
        { icon: 'voice', title: 'AI 配音', desc: '音色与情感还原，配音真实自然' },
        { icon: 'captions', title: '压制导出', desc: '字幕擦除、音画同步、合并导出一次完成' }
      ]
    }
  }
}
</script>

<style scoped lang="scss">
.brand-panel {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  width: 100%;
  gap: 48px;
  color: #4a2f14;

  &__head {
    display: flex;
    align-items: center;
    gap: 12px;
    animation: fade-up 0.7s cubic-bezier(0.22, 1, 0.36, 1) both;
  }

  &__mark {
    width: 40px;
    height: 40px;
    filter: drop-shadow(0 8px 16px rgba(255, 130, 20, 0.34));
  }

  &__name {
    font-size: 21px;
    font-weight: 600;
    letter-spacing: 4px;
    color: #3d2510;
  }

  &__badge {
    margin-left: 4px;
    padding: 4px 10px;
    font-size: 11px;
    letter-spacing: 0.5px;
    color: #c46200;
    background: linear-gradient(120deg, rgba(255, 214, 140, 0.72), rgba(255, 176, 64, 0.42));
    border: 1px solid rgba(255, 164, 48, 0.5);
    border-radius: 999px;
  }

  &__body {
    position: relative;
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: center;
    padding: 4px 0;
  }

  &__slogan {
    font-size: clamp(28px, 2.6vw, 42px);
    font-weight: 700;
    line-height: 1.36;
    letter-spacing: 1px;
    background: linear-gradient(96deg, #3f2610 6%, #8a4a0c 48%, #ff7a00 96%);
    -webkit-background-clip: text;
    background-clip: text;
    -webkit-text-fill-color: transparent;
    animation: fade-up 0.7s cubic-bezier(0.22, 1, 0.36, 1) 0.06s both;
  }

  &__desc {
    margin-top: 16px;
    max-width: 430px;
    font-size: 14px;
    line-height: 1.95;
    color: #8a6a44;
    animation: fade-up 0.7s cubic-bezier(0.22, 1, 0.36, 1) 0.12s both;
  }

  &__features {
    display: flex;
    flex-direction: column;
    gap: 10px;
    margin-top: 34px;
    list-style: none;
  }

  &__foot {
    display: flex;
    align-items: center;
    gap: 12px;
    font-size: 12px;
    color: #a98b62;
    animation: fade-up 0.7s cubic-bezier(0.22, 1, 0.36, 1) 0.5s both;
  }
}

.feature {
  position: relative;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 13px 16px;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.88);
  border: 1px solid rgba(255, 214, 158, 0.9);
  border-radius: 16px;
  box-shadow: 0 6px 16px rgba(206, 148, 62, 0.08);
  transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.28s, background 0.28s, box-shadow 0.28s;
  animation: fade-up 0.7s cubic-bezier(0.22, 1, 0.36, 1) both;

  &::before {
    content: '';
    position: absolute;
    top: 0;
    left: -40%;
    width: 40%;
    height: 100%;
    background: linear-gradient(100deg, transparent, rgba(255, 178, 80, 0.28), transparent);
    opacity: 0;
    transition: opacity 0.3s;
  }

  &:hover {
    transform: translateX(6px);
    border-color: rgba(255, 172, 62, 0.95);
    background: #fff;
    box-shadow: 0 12px 26px rgba(206, 148, 62, 0.16);

    &::before {
      opacity: 1;
      animation: sheen 0.9s ease;
    }

    .feature__arrow {
      opacity: 1;
      transform: translateX(2px);
    }
  }

  &__icon {
    display: grid;
    place-items: center;
    width: 36px;
    height: 36px;
    flex-shrink: 0;
    background: linear-gradient(140deg, #ffb547, #ff7a00);
    border-radius: 11px;
    box-shadow: 0 8px 18px rgba(255, 130, 20, 0.28);
  }

  &__text {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;

    strong {
      font-size: 14px;
      font-weight: 600;
      color: #432a10;
    }

    span {
      font-size: 12.5px;
      color: #957a58;
    }
  }

  &__arrow {
    margin-left: auto;
    opacity: 0.45;
    transition: opacity 0.24s, transform 0.24s;
  }
}

.wave {
  display: flex;
  align-items: center;
  gap: 3px;
  height: 15px;

  span {
    width: 3px;
    height: 100%;
    background: linear-gradient(180deg, rgba(255, 150, 40, 0.95), rgba(255, 196, 110, 0.5));
    border-radius: 2px;
    transform-origin: center;
    animation: wave 1.5s ease-in-out infinite;
  }
}

@keyframes wave {
  0%,
  100% {
    transform: scaleY(0.32);
    opacity: 0.5;
  }

  50% {
    transform: scaleY(1);
    opacity: 1;
  }
}

@keyframes fade-up {
  from {
    opacity: 0;
    transform: translateY(16px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes sheen {
  from {
    left: -40%;
  }

  to {
    left: 110%;
  }
}

@media (max-height: 760px) {
  .brand-panel {
    gap: 26px;
    padding: 28px 30px;

    &__features {
      margin-top: 24px;
    }

    &__desc {
      margin-top: 12px;
    }
  }
}
</style>
