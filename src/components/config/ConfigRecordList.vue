<template>
  <ul v-if="records.length > 0" class="config-record-list">
    <li v-for="record in records" :key="recordKey(record)" class="config-record">
      <div class="config-record-title">
        <slot name="title" :record="record" />
      </div>
      <dl class="config-record-fields">
        <slot name="fields" :record="record" />
      </dl>
      <div class="config-record-actions">
        <slot name="actions" :record="record" />
      </div>
    </li>
  </ul>
  <el-empty v-else :image-size="60" />
</template>

<script setup lang="ts" generic="TRecord">
/**
 * A settings table's rows as one card each, for the xs tier, where the table's
 * columns do not fit. The table keeps rendering at sm and up; the view chooses
 * which one by the layout tier. Each card is a title, label/value fields
 * (ConfigRecordField) and a row of action buttons that wraps.
 */
defineProps<{
  records: readonly TRecord[]
  /** A key unique among `records`, as the table's rows would be keyed. */
  recordKey: (record: TRecord) => string
}>()

defineSlots<{
  title(props: { record: TRecord }): unknown
  fields(props: { record: TRecord }): unknown
  actions(props: { record: TRecord }): unknown
}>()
</script>

<style scoped>
.config-record-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.config-record {
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
  padding: 12px;
  min-width: 0;
}
.config-record-title {
  font-weight: 600;
  color: var(--el-text-color-primary);
  overflow-wrap: anywhere;
}
.config-record-fields {
  margin: 8px 0 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.config-record-actions {
  margin-top: 12px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
/* Element Plus spaces adjacent buttons with a left margin; the gap above does that here. */
.config-record-actions :deep(.el-button + .el-button) {
  margin-left: 0;
}
</style>
