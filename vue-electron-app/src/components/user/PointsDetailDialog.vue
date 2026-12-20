<template>
  <el-dialog
    :visible="visible"
    width="640px"
    top="8vh"
    custom-class="profile-dialog points-detail-dialog"
    :close-on-click-modal="false"
    @close="$emit('update:visible', false)"
  >
    <template slot="title">
      <div class="points-heading">
        <span class="points-heading__title">积分明细</span>
        <p v-if="adTip" class="points-heading__promo">{{ adTip }}</p>
      </div>
    </template>

    <div class="points-detail">
      <div class="points-summary">
        <div class="points-summary__info">
          <div class="points-summary__item">
            <span class="summary-label">我的积分</span>
            <strong class="summary-value">{{ pointLeft || 0 }}</strong>
          </div>
          <span class="summary-divider"></span>
          <div class="points-summary__item">
            <span class="summary-label">有效期至</span>
            <span class="summary-date">{{ expireDate || '—' }}</span>
          </div>
        </div>
        <button type="button" class="points-summary__buy" @click="handlePurchase">立即购买</button>
      </div>

      <el-table v-loading="loading" :data="list" size="small" :max-height="tableMaxHeight" class="points-table">
        <el-table-column label="业务场景" min-width="200" align="center">
          <template #default="scope">{{ scope.row.bizTypeName || scope.row.bizType || '—' }}</template>
        </el-table-column>
        <el-table-column label="积分" min-width="110" align="center">
          <template #default="scope">
            <span :class="['point-value', pointClass(scope.row.usePoint)]">{{ formatPoint(scope.row.usePoint) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="时间" min-width="160" align="center">
          <template #default="scope">{{ formatDateTime(scope.row.createTime || scope.row.time) }}</template>
        </el-table-column>
        <template slot="empty">
          <el-empty description="暂无积分明细" :image-size="80" />
        </template>
      </el-table>

      <div v-if="total > 0" class="pagination">
        <el-pagination
          :current-page="currentPage"
          :page-size="pageSize"
          :total="total"
          layout="prev, pager, next"
          :disabled="loading"
          @current-change="handleCurrentChange"
        />
      </div>
    </div>
  </el-dialog>
</template>

<script>
import { fetchPointUsedList } from '@/api/user'
import { getBizData } from '@/utils/apiResult'

export default {
  name: 'PointsDetailDialog',
  props: {
    visible: { type: Boolean, default: false },
    pointLeft: { type: Number, default: 0 },
    expireDate: { type: String, default: '' }
  },
  data() {
    return {
      list: [],
      total: 0,
      currentPage: 1,
      pageSize: 10,
      loading: false,
      adTip: ''
    }
  },
  computed: {
    tableMaxHeight() {
      return this.list.length > 6 ? 300 : null
    }
  },
  watch: {
    visible(value) {
      if (value) {
        this.currentPage = 1
        this.loadList()
      }
    }
  },
  mounted() {
    if (this.visible) {
      this.currentPage = 1
      this.loadList()
    }
  },
  methods: {
    async loadList() {
      this.loading = true
      try {
        const response = await fetchPointUsedList({
          pageOffset: (this.currentPage - 1) * this.pageSize,
          pageLimit: this.pageSize
        })
        const result = getBizData(response)
        this.list = Array.isArray(result.list) ? result.list : []
        this.adTip = result.adTip || ''
        this.total = Number(result.page?.recordCount ?? this.list.length)
      } catch (error) {
        this.list = []
        this.total = 0
      } finally {
        this.loading = false
      }
    },
    handlePurchase() {
      this.$emit('purchase')
      this.$emit('update:visible', false)
    },
    handleCurrentChange(page) {
      this.currentPage = page
      this.loadList()
    },
    formatPoint(value) {
      const point = Number(value || 0)
      return point > 0 ? `+${point}` : String(point)
    },
    pointClass(value) {
      return Number(value || 0) > 0 ? 'point-value--income' : 'point-value--expense'
    },
    formatDateTime(value) {
      if (!value) return '—'
      const time = Number(value) < 1e12 ? Number(value) * 1000 : Number(value)
      const date = new Date(Number.isFinite(time) ? time : value)
      if (Number.isNaN(date.getTime())) return '—'
      const pad = n => String(n).padStart(2, '0')
      return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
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

.points-detail {
  display: flex;
  flex-direction: column;
}

.points-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 14px;
  padding-right: 40px;
}

.points-heading__promo {
  margin: 0;
  color: $primary;
  font-size: 14px;
  font-weight: 600;
  line-height: 1.4;
}

.points-heading__title {
  position: relative;
  padding-left: 13px;
  color: $text;
  font-size: 17px;
  font-weight: 600;
  line-height: 1.2;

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

.points-summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 18px;
  margin-bottom: 16px;
  background: linear-gradient(135deg, #fff8f1, #fff);
  border: 1px solid #ffeedd;
  border-radius: 12px;
}

.points-summary__info {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
  min-width: 0;
}

.points-summary__item {
  display: flex;
  align-items: center;
  gap: 10px;
  white-space: nowrap;
}

.summary-label {
  color: $text-sub;
  font-size: 13px;
}

.summary-value {
  color: $primary;
  font-size: 22px;
  font-weight: 600;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}

.summary-date {
  color: $text;
  font-size: 15px;
  font-variant-numeric: tabular-nums;
}

.summary-divider {
  width: 1px;
  height: 14px;
  background: $border;
}

.points-summary__buy {
  flex-shrink: 0;
  height: 34px;
  padding: 0 18px;
  color: #fff;
  font-family: inherit;
  font-size: 14px;
  font-weight: 500;
  border: 0;
  border-radius: 8px;
  background: linear-gradient(135deg, #ffa03c, $primary);
  box-shadow: 0 6px 14px rgba(255, 122, 0, 0.24);
  white-space: nowrap;
  cursor: pointer;
  transition: all 0.15s;

  &:hover {
    background: linear-gradient(135deg, #ffab52, #ef7200);
    box-shadow: 0 8px 18px rgba(255, 122, 0, 0.3);
  }
}

.points-table {
  width: 100%;
  color: $text;
  font-size: 13px;

  &::v-deep th {
    background: #fff6ec;
    color: #8a5a2b;
    font-weight: 500;
  }

  &::v-deep td,
  &::v-deep th {
    padding: 10px 0;
    border-right: 0;
  }

  &::v-deep .el-table__row:hover > td {
    background: #fffaf5;
  }

  &::v-deep .el-table--border::after,
  &::v-deep .el-table--group::after,
  &::v-deep .el-table::before {
    display: none;
  }

  &::v-deep .cell {
    line-height: 22px;
  }
}

.point-value {
  font-weight: 600;
  font-variant-numeric: tabular-nums;

  &--income {
    color: $primary;
  }

  &--expense {
    color: #4e5969;
  }
}

.pagination {
  display: flex;
  justify-content: center;
  padding-top: 16px;

  ::v-deep .el-pagination {
    margin-top: 4px;
  }

  ::v-deep .el-pagination .el-pager li {
    color: $text;
  }

  ::v-deep .el-pagination .el-pager li.active {
    background: $primary;
    color: #fff;
  }

  ::v-deep .el-pagination .el-pager li:hover,
  ::v-deep .el-pagination .btn-prev:hover,
  ::v-deep .el-pagination .btn-next:hover {
    color: $primary;
    border-color: $primary;
  }

  ::v-deep .el-pagination .btn-prev,
  ::v-deep .el-pagination .btn-next {
    color: $text;
  }
}
</style>
