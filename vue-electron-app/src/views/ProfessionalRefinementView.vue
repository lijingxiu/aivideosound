<template>
  <AppLayout>
    <section class="coming-soon">
      <div class="coming-soon__glow coming-soon__glow--top" />
      <div class="coming-soon__glow coming-soon__glow--bottom" />
      <div class="coming-soon__content">
        <div class="coming-soon__visual" aria-hidden="true">
          <div class="coming-soon__orbit coming-soon__orbit--outer" />
          <div class="coming-soon__orbit coming-soon__orbit--inner" />
          <div class="coming-soon__spark coming-soon__spark--one">✦</div>
          <div class="coming-soon__spark coming-soon__spark--two">✧</div>
          <div class="coming-soon__icon">精</div>
        </div>
        <span class="coming-soon__eyebrow">PROFESSIONAL REFINEMENT</span>
        <h2>专业精调，即将上线</h2>
        <p>功能正在开发中，敬请期待</p>
        <div class="coming-soon__progress" aria-label="功能开发中">
          <span />
        </div>
        <span class="coming-soon__caption">更细致的控制，更出色的译制效果</span>
      </div>
    </section>
  </AppLayout>
</template>

<script>
import AppLayout from '@/components/layout/AppLayout.vue'

export default {
  name: 'ProfessionalRefinementView',
  components: { AppLayout }
}
</script>

<style scoped lang="scss">
.coming-soon {
  position: relative;
  display: grid;
  min-height: 100%;
  overflow: hidden;
  place-items: center;
  border: 1px solid #f1eee9;
  border-radius: 16px;
  background:
    radial-gradient(ellipse at 50% 42%, rgba(255, 242, 225, .72), transparent 42%),
    linear-gradient(145deg, #fffdfa, #fff 58%, #fffaf4);
}

.coming-soon__content {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  flex-direction: column;
  padding: 48px 24px;
  text-align: center;
}

.coming-soon__visual {
  position: relative;
  display: grid;
  width: 142px;
  height: 142px;
  margin-bottom: 30px;
  place-items: center;
}

.coming-soon__orbit {
  position: absolute;
  border: 1px solid rgba(255, 122, 0, .18);
  border-radius: 50%;

  &--outer {
    inset: 0;
  }

  &--inner {
    inset: 13px;
    border-style: dashed;
    animation: orbit 24s linear infinite;
  }
}

.coming-soon__icon {
  display: grid;
  width: 76px;
  height: 76px;
  place-items: center;
  border: 1px solid rgba(255, 122, 0, .2);
  border-radius: 24px;
  background: linear-gradient(145deg, #fff, #fff2e5);
  box-shadow: 0 12px 36px rgba(255, 122, 0, .16);
  color: #f07808;
  font-size: 34px;
  font-weight: 600;
}

.coming-soon__spark {
  position: absolute;
  color: #ff9b3f;

  &--one {
    top: 7px;
    right: 12px;
    font-size: 20px;
  }

  &--two {
    bottom: 13px;
    left: 7px;
    font-size: 24px;
  }
}

.coming-soon__eyebrow {
  color: #e89a55;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: .2em;
}

h2 {
  margin: 14px 0 8px;
  color: #292522;
  font-size: 28px;
  font-weight: 600;
}

p {
  margin: 0;
  color: #89837d;
  font-size: 15px;
}

.coming-soon__progress {
  width: 120px;
  height: 4px;
  margin: 28px 0 14px;
  overflow: hidden;
  border-radius: 4px;
  background: #f4e8dc;

  span {
    display: block;
    width: 42%;
    height: 100%;
    border-radius: inherit;
    background: linear-gradient(90deg, #ffc17e, #ff7a00);
    animation: progress 2.4s ease-in-out infinite alternate;
  }
}

.coming-soon__caption {
  color: #aaa39d;
  font-size: 12px;
  letter-spacing: .04em;
}

.coming-soon__glow {
  position: absolute;
  width: 260px;
  height: 260px;
  border-radius: 50%;
  background: rgba(255, 197, 137, .11);
  filter: blur(2px);

  &--top {
    top: -170px;
    right: -100px;
  }

  &--bottom {
    bottom: -190px;
    left: -120px;
  }
}

@keyframes orbit {
  to { transform: rotate(360deg); }
}

@keyframes progress {
  to { transform: translateX(140%); }
}

@media (prefers-reduced-motion: reduce) {
  .coming-soon__orbit--inner,
  .coming-soon__progress span {
    animation: none;
  }
}
</style>
