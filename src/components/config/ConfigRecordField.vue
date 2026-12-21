<template>
  <div class="config-record-field">
    <dt>{{ label }}</dt>
    <dd><slot /></dd>
  </div>
</template>

<script setup lang="ts">
/** One label/value line of a ConfigRecordList card; the value is the default slot. */
defineProps<{ label: string }>()
</script>

<style scoped>
.config-record-field {
  display: grid;
  grid-template-columns: minmax(80px, 40%) minmax(0, 1fr);
  gap: 8px;
  font-size: 14px;
}
dt {
  color: var(--el-text-color-secondary);
}
dd {
  margin: 0;
  color: var(--el-text-color-regular);
  overflow-wrap: anywhere;
}
</style>
