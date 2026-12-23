/**
 * The content of the confirmation shown before a configured network is deleted.
 *
 * Everything here is built as VNodes with text children, never as an HTML
 * string: an SSID is operator- or neighbour-supplied text and must reach the
 * screen as text, so the message box is never asked to parse markup.
 *
 * I4: nothing here reads `network_id`. The rows are described by what the
 * operator can see -- SSID, priority, enabled and current.
 */
import { h, type VNode } from 'vue'
import type { AccessPath } from '@/composables/useAccessPath'
import type { WiFiConfiguredNetwork } from '@/services/wifi'

/** The caller's vue-i18n `t`. */
type Translate = (key: string, named?: Record<string, unknown>) => string

/** The SSID exactly as listed, or the placeholder for one that is exactly `""`. */
export const displaySsid = (ssid: string, t: Translate): string =>
  ssid === '' ? t('wifi.configuredNetworks.blankSsid') : ssid

export interface DeleteConfirmation {
  message: VNode
  confirmButtonText: string
  /** Danger styling for deleting the network in use; absent otherwise. */
  confirmButtonClass: string | undefined
}

/**
 * The sentence saying how the gateway gets back onto a network once the one it
 * is using is gone. Rescue rows are the factory-default rows in list order,
 * which is the order Talos's watchdog reads them in.
 *
 * - Some rescue row is enabled: wpa_supplicant can select it directly, so every
 *   enabled one is named.
 * - Rescue rows exist and none is enabled: the watchdog re-enables only the
 *   FIRST one, so that one is named and no other.
 * - No rescue row: nothing will bring the gateway back on its own.
 */
const recoverySentence = (rows: WiFiConfiguredNetwork[], t: Translate): string => {
  const rescue = rows.filter((row) => row.is_factory_default)
  const enabled = rescue.filter((row) => row.enabled)
  if (enabled.length > 0) {
    return t('wifi.configuredNetworks.deleteConfirmRecoveryRescueEnabled', {
      rescue: enabled
        .map((row) => displaySsid(row.ssid, t))
        .join(t('wifi.configuredNetworks.listSeparator')),
    })
  }
  const first = rescue[0]
  if (first) {
    return t('wifi.configuredNetworks.deleteConfirmRecoveryRescueDisabled', {
      rescue: displaySsid(first.ssid, t),
    })
  }
  return t('wifi.configuredNetworks.deleteConfirmRecoveryNoRescue')
}

/**
 * What deleting the current network does to this page, from how the page was
 * reached. None for `other-ip`: a page opened at another address keeps working.
 */
const accessHint = (access: AccessPath, t: Translate): string | null => {
  const url = access.url ?? t('wifi.configuredNetworks.deleteHintUrlUnknown')
  switch (access.kind) {
    case 'wifi-ip':
      return t('wifi.configuredNetworks.deleteHintWifiIp', { ip: access.ip ?? '', url })
    case 'hostname':
      return t('wifi.configuredNetworks.deleteHintHostname', { host: access.host })
    case 'ip-unknown':
      return t('wifi.configuredNetworks.deleteHintIpUnknown', { url })
    default:
      return null
  }
}

/** `white-space: pre-wrap` so leading, trailing and repeated spaces in an SSID stay visible. */
const line = (className: string, text: string): VNode =>
  h('p', { class: className, style: 'white-space: pre-wrap; margin: 0 0 8px' }, text)

/**
 * @param target  the row about to be deleted, from the most recent successful load
 * @param rows    every row of that same load
 * @param deleteLabel  the ordinary confirm-button label
 * @param access  how the page was reached; read only when `target` is current
 */
export const buildDeleteConfirmation = (
  target: WiFiConfiguredNetwork,
  rows: WiFiConfiguredNetwork[],
  t: Translate,
  deleteLabel: string,
  access: AccessPath | null,
): DeleteConfirmation => {
  const ssid = displaySsid(target.ssid, t)
  const parts: VNode[] = []

  if (target.current) {
    parts.push(
      line(
        'delete-confirm-current',
        t('wifi.configuredNetworks.deleteConfirmCurrentHeading', { ssid }),
      ),
      line('delete-confirm-recovery', recoverySentence(rows, t)),
    )
    const hint = access === null ? null : accessHint(access, t)
    if (hint !== null) parts.push(line('delete-confirm-page-warning', hint))
  } else {
    parts.push(
      line('delete-confirm-lead', t('wifi.configuredNetworks.deleteConfirmLead', { ssid })),
    )
  }

  // Same-named rows differ only in what the operator can see, so the one being
  // deleted is told apart by exactly that.
  const sameName = rows.filter((row) => row.ssid === target.ssid).length
  if (sameName > 1) {
    const yesNo = (value: boolean) =>
      value ? t('wifi.configuredNetworks.yes') : t('wifi.configuredNetworks.no')
    parts.push(
      line(
        'delete-confirm-duplicate',
        t('wifi.configuredNetworks.deleteConfirmDuplicate', {
          count: sameName,
          ssid,
          priority:
            target.priority === null || target.priority === undefined
              ? t('wifi.configuredNetworks.priorityUnknown')
              : String(target.priority),
          enabled: yesNo(target.enabled),
          current: yesNo(target.current),
        }),
      ),
    )
  }

  parts.push(line('delete-confirm-scope', t('wifi.configuredNetworks.deleteConfirmScope')))

  return {
    message: h('div', { class: 'delete-network-confirmation' }, parts),
    confirmButtonText: target.current
      ? t('wifi.configuredNetworks.deleteConfirmCurrentButton')
      : deleteLabel,
    confirmButtonClass: target.current ? 'el-button--danger' : undefined,
  }
}
