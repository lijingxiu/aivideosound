<template>
  <AgreementDialog
    :visible="visible"
    title="千音传译积分服务协议"
    subtitle="北京熠声科技有限责任公司"
    :content="AGREEMENT_HTML"
    @update:visible="handleVisible"
  />
</template>

<script>
import AgreementDialog from '@/components/user/AgreementDialog.vue'
import { AGREEMENT_HTML } from '@/components/user/agreementContent'

export default {
  name: 'MemberAgreementDialog',
  components: { AgreementDialog },
  props: {
    visible: { type: Boolean, default: false }
  },
  data() {
    return {
      AGREEMENT_HTML
    }
  },
  methods: {
    handleVisible(value) {
      this.$emit('update:visible', value)
    }
  }
}
</script>
