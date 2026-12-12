<template>
  <div class="app-logo" :class="{ 'app-logo--large': large }">
    <img class="app-logo__mark" style="margin-top: -3px" src="@/../public/app-icon.svg" alt="" />
    <span v-if="showText" class="app-logo__text">千音传译</span>
  </div>
</template>

<script>
export default {
  name: 'AppLogo',
  props: {
    showText: { type: Boolean, default: true },
    large: { type: Boolean, default: false }
  }
}
</script>

<style scoped lang="scss">
.app-logo {
  display: flex;
  align-items: center;
  gap: 10px;

  &__mark {
    width: 32px;
    height: 32px;
    flex-shrink: 0;
  }

  &__text {
    font-size: 18px;
    font-weight: 600;
    color: #ff7a00;
    letter-spacing: 1px;
    white-space: nowrap;
  }

  &--large {
    .app-logo__mark {
      width: 56px;
      height: 56px;
    }

    .app-logo__text {
      font-size: 28px;
    }
  }
}
</style>
