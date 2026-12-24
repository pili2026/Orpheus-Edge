import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'
import i18n from '@/i18n'
import { useDeviceTypeLabel } from '@/composables/useDeviceTypeLabel'

// The types are Talos's ModbusDeviceType (modbus_device_type_enum.py), its aliases vfd and
// io_module, and `other`, which its driver list sends for a driver without a type.
const NAMES = [
  ['inverter', '變頻器', 'Inverter'],
  ['vfd', '變頻器', 'Inverter'],
  ['power_meter', '電表', 'Power Meter'],
  ['flow_meter', '流量計', 'Flow Meter'],
  ['di_module', '數位輸入模組', 'DI Module'],
  ['io_module', 'I/O 模組', 'I/O Module'],
  ['ai_module', '類比輸入模組', 'AI Module'],
  ['sensor', '感測器', 'Sensor'],
  ['panel_meter', '面板錶', 'Panel Meter'],
  ['chiller', '冰機', 'Chiller'],
  ['other', '其他', 'Other'],
] as const

const Label = defineComponent({
  props: { type: { type: String, required: true } },
  setup(props) {
    const { getDeviceTypeLabel } = useDeviceTypeLabel()
    return () => h('span', getDeviceTypeLabel(props.type))
  },
})

describe('useDeviceTypeLabel', () => {
  it.each(NAMES)('names %s in both languages', async (type, zh, en) => {
    const wrapper = mount(Label, { props: { type } })
    expect(wrapper.text()).toBe(zh)

    i18n.global.locale.value = 'en'
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toBe(en)
  })

  it.each(['zh-TW', 'en'] as const)('shows the code of an unknown type (%s)', (language) => {
    i18n.global.locale.value = language
    expect(mount(Label, { props: { type: 'heat_pump' } }).text()).toBe('heat_pump')
  })
})
