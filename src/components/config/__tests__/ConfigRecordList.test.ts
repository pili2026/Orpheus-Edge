import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'
import ConfigRecordField from '@/components/config/ConfigRecordField.vue'
import ConfigRecordList from '@/components/config/ConfigRecordList.vue'

type Bus = { name: string; port: string }

const ElEmptyStub = defineComponent({
  setup: () => () => h('div', { 'data-testid': 'empty' }),
})

const mountList = (records: Bus[]) =>
  mount(ConfigRecordList<Bus>, {
    props: { records, recordKey: (bus: Bus) => bus.name },
    slots: {
      title: ({ record }: { record: Bus }) => record.name,
      fields: ({ record }: { record: Bus }) =>
        h(ConfigRecordField, { label: 'Port' }, () => record.port),
      actions: ({ record }: { record: Bus }) => h('button', `Edit ${record.name}`),
    },
    global: { stubs: { 'el-empty': ElEmptyStub } },
  })

describe('ConfigRecordList', () => {
  it('renders one card per record: title, label/value fields, actions', () => {
    const wrapper = mountList([
      { name: 'bus1', port: '/dev/ttyUSB0' },
      { name: 'bus2', port: '/dev/ttyUSB1' },
    ])

    const cards = wrapper.findAll('li.config-record')
    expect(cards).toHaveLength(2)
    expect(cards[1]!.find('.config-record-title').text()).toBe('bus2')
    expect(cards[1]!.find('dl dt').text()).toBe('Port')
    expect(cards[1]!.find('dl dd').text()).toBe('/dev/ttyUSB1')
    expect(cards[1]!.find('.config-record-actions button').text()).toBe('Edit bus2')
    expect(wrapper.find('[data-testid="empty"]').exists()).toBe(false)
  })

  it('shows the empty state for no records, as the table does', () => {
    const wrapper = mountList([])

    expect(wrapper.find('li').exists()).toBe(false)
    expect(wrapper.find('[data-testid="empty"]').exists()).toBe(true)
  })
})
