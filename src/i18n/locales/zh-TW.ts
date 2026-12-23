/**
 * 繁體中文語言檔
 */

const zhTW = {
  common: {
    confirm: '確認',
    cancel: '取消',
    save: '儲存',
    delete: '刪除',
    edit: '編輯',
    close: '關閉',
    refresh: '重新整理',
    search: '搜尋',
    loading: '載入中...',
    success: '成功',
    error: '錯誤',
    warning: '警告',
    info: '資訊',
    yes: '是',
    no: '否',
    ok: '確定',
    back: '返回',
    next: '下一步',
    submit: '送出',
    reset: '重設',
    clear: '清除',
    export: '匯出',
    import: '匯入',
    download: '下載',
    upload: '上傳',
    selectAll: '全選',
    clearAll: '清空',
    invert: '反選',
    rebootNow: '立即重啟',
    later: '稍後',
    view: '檢視',
  },

  connection: {
    title: '🔌 連線控制',
    deviceId: '設備 ID',
    deviceIdPlaceholder: '例如:IMA_C_5',
    interval: '輪詢間隔',
    intervalUnit: '秒',
    autoReconnect: '自動重連',
    parameters: '參數選擇',
    parametersPlaceholder: '選擇要監控的參數（空白表示全部）',
    connect: '連線',
    disconnect: '斷線',
    reconnect: '重新連線',
    status: '連線狀態',
    connectionTime: '連線時間',
    messagesReceived: '已接收訊息',
    connecting: '連線中...',
    connected: '已連線',
    disconnected: '未連線',
    connectionSuccess: '連線成功',
    connectionFailed: '連線失敗',
    disconnectSuccess: '已斷線',
    deviceConstraints: '設備約束',
    min: '最小值',
    max: '最大值',
    noConstraints: '此設備沒有設定約束條件',
  },

  dataDisplay: {
    title: '📊 即時數據',
    lastUpdate: '最後更新',
    noData: '無資料',
    connectDeviceHint: '請連接設備以開始接收數據',
    parameterCount: '參數數量',
    updateRate: '更新頻率',
    updateRateUnit: '筆/秒',
    dataFreshness: '數據新鮮度',
    fresh: '新鮮',
    stale: '過期',
    expired: '逾時',
    on: '開啟',
    off: '關閉',
    normal: '正常',
    rising: '上升',
    falling: '下降',
    stable: '穩定',
  },

  deviceControl: {
    title: '🎮 設備控制',
    noDevice: '未選擇設備',
    connectHint: '請先選擇並連接設備',
    digitalOutput: '數位輸出',
    analogOutput: '類比輸出',
    customParameter: '自訂參數',
    quickActions: '快速操作',
    parameterName: '參數名稱',
    parameterPlaceholder: '例如:DO_1, AO_1',
    writeValue: '寫入值',
    forceWrite: '強制寫入',
    forceWriteHint: '即使當前值相同也強制寫入',
    write: '寫入',
    allOn: '全部開啟',
    allOff: '全部關閉',
    resetAll: '重設全部',
    operationHistory: '操作記錄',
    noHistory: '暫無操作記錄',
    writeSuccess: '寫入成功',
    writeFailed: '寫入失敗',
    readOnlyDevice: '此設備為只讀設備，無需控制面板',
    readOnlyDeviceHint: '設備僅支持數據監控，不支持參數寫入',

    // Inverter 控制相關
    inverterControl: '⚡ 變頻器控制',
    frequency: '頻率',
    setFrequency: '設定頻率',
    runControl: '運轉控制',
    start: '啟動',
    stop: '停止',
    reset: '重置',
    resetInverter: '重置變頻器',
    power: '功率',
    voltage: '電壓',
    current: '電流',
    status: '狀態',
  },

  deviceSelector: {
    title: '📱 設備選擇器',
    reload: '重新載入',
    loading: '載入中...',
    loadFailed: '載入失敗',
    retry: '重試',
    noDevices: '找不到可用設備',
    select: '選擇',
    selected: '已選擇',
    deviceId: '設備 ID',
    model: '型號',
    port: '連接埠',
    slaveAddress: 'Slave 位址',
    description: '描述',
    selectedDevice: '已選擇設備',
    loadSuccess: '設備列表載入成功',
  },

  logViewer: {
    title: '📝 日誌查看器',
    export: '匯出',
    clear: '清空',
    logType: '日誌類型',
    all: '全部',
    debug: '除錯',
    info: '資訊',
    success: '成功',
    warn: '警告',
    error: '錯誤',
    searchPlaceholder: '搜尋日誌...',
    autoScroll: '自動捲動',
    totalLogs: '總計',
    logsUnit: '筆日誌',
    noLogs: '暫無日誌',
    details: '詳細資訊',
    exportPromptTitle: '匯出日誌',
    exportPromptMessage: '請輸入檔案名稱',
    exportPromptPlaceholder: '例如：modbus_logs',
    exportSuccess: '日誌已匯出',
    clearConfirmTitle: '清空日誌',
    clearConfirmMessage: '確定要清空所有日誌嗎？此操作無法復原。',
    clearSuccess: '日誌已清空',
  },

  parameterSelector: {
    title: '⚙️ 參數選擇器',
    selected: '已選擇',
    selectedUnit: '個',
    selectAll: '全選',
    clear: '清除',
    digitalParameters: '數位參數',
    analogParameters: '類比參數',
    invert: '反選',
    searchPlaceholder: '搜尋參數...',
    allParameters: '全部參數',
    digitalCount: '數位參數',
    analogCount: '類比參數',
    parametersUnit: '個參數',
  },

  logExporter: {
    title: '📤 日誌匯出',
    exportFormat: '匯出格式',
    json: 'JSON',
    csv: 'CSV',
    txt: '文字檔',
    timeRange: '時間範圍',
    all: '全部',
    last1hour: '最近 1 小時',
    last6hours: '最近 6 小時',
    last24hours: '最近 24 小時',
    custom: '自訂',
    startTime: '開始時間',
    endTime: '結束時間',
    includeDetails: '包含詳細資訊',
    export: '匯出',
    exportSuccess: '匯出成功',
    exportFailed: '匯出失敗',
    invalidTimeRange: '時間範圍無效',
  },

  wifi: {
    title: 'WiFi 網絡',
    noNetworks: '未找到可用網絡',
    scanFailed: '掃描失敗',
    connectTo: '連接到',
    password: '密碼',
    passwordPlaceholder: '請輸入WiFi密碼',
    connect: '連線',
    connectSuccess: '連線成功',
    connectFailed: '連線失敗',
    /** The header selector's status-only refresh control. */
    refreshStatus: '重新整理狀態',

    configuredNetworks: {
      title: '已設定的 Wi-Fi 網路',
      /** Precedes the interface name the list came from; the name itself is data. */
      interface: '介面',
      ssid: 'SSID',
      priority: '優先順序',
      priorityUnknown: '未知',
      enabled: '啟用',
      current: '目前',
      /** Shared by both boolean columns, so they read the same way. */
      yes: '是',
      no: '否',
      factoryDefault: '救援',
      empty: '此閘道尚未儲存任何 Wi-Fi 網路',
      loadError: '無法載入已設定的 Wi-Fi 網路',
      unavailable: '無法讀取已設定的 Wi-Fi 網路',
      /** The panel's refresh control, which reloads this list only. */
      refreshList: '重新整理清單',

      /*
       * Deleting a stored network. `{name}` tokens are filled with data at the
       * call site; SSIDs are shown exactly as listed.
       */
      /** The column header over the per-row delete control. */
      actions: '操作',
      /** In place of the control on a factory-default row, which Talos refuses to delete. */
      deleteUnavailable: '出廠網路，無法刪除',
      /** Stands in for an SSID that is exactly `""`. */
      blankSsid: '（空白 SSID）',
      /** Joins the names of several rescue networks in one sentence. */
      listSeparator: '、',
      deleteConfirmTitle: '刪除已儲存的網路',
      /** `{ssid}` */
      deleteConfirmLead: '將刪除 gateway 儲存的網路「{ssid}」。',
      deleteConfirmScope: '刪除的是 gateway 儲存的設定；附近仍在廣播的網路還是會出現在掃描清單中。',
      /** `{count}`, `{ssid}`, `{priority}`, `{enabled}`, `{current}` */
      deleteConfirmDuplicate:
        '清單中有 {count} 筆名為「{ssid}」的網路。將刪除的是：優先權 {priority}・啟用 {enabled}・使用中 {current}',
      /** `{ssid}` */
      deleteConfirmCurrentHeading: '⚠️「{ssid}」是目前使用中的網路',
      /** `{rescue}`: every enabled rescue network, in list order. */
      deleteConfirmRecoveryRescueEnabled:
        '刪除後 gateway 會立刻中斷這個連線，改連其他仍啟用的已儲存網路，包括出廠網路「{rescue}」。如果都不在範圍內，gateway 會離線。',
      /** `{rescue}`: the first rescue network in the list, the one the gateway re-enables. */
      deleteConfirmRecoveryRescueDisabled:
        '刪除後 gateway 會立刻中斷這個連線，改連其他仍啟用的已儲存網路。若仍未連上，約 10–20 秒後（有時更久）gateway 會重新啟用出廠網路「{rescue}」。如果都不在範圍內，gateway 會離線。',
      deleteConfirmRecoveryNoRescue:
        '刪除後 gateway 會立刻中斷這個連線。清單中沒有出廠網路，gateway 可能無法自動恢復連線。',
      /** `{ip}`, `{url}`: what deleting the current network does to a page opened at the Wi-Fi IP. */
      deleteHintWifiIp:
        '你目前用 {ip} 開啟這個頁面，刪除後這個位址會失效。請把你的裝置連到 gateway 接下來連上的網路，再開啟 {url}',
      /** `{host}` */
      deleteHintHostname:
        '刪除後，請把你的裝置連到 gateway 接下來連上的網路，再重新整理此頁（{host} 不變）。',
      /** `{url}` */
      deleteHintIpUnknown:
        '如果你是用 gateway 的 Wi-Fi 位址開啟這個頁面，刪除後此頁會失效。請把裝置連到 gateway 接下來連上的網路，再開啟 {url}',
      /** Stands in for `{url}` when the gateway's hostname is not known. */
      deleteHintUrlUnknown: 'gateway 的主機名稱（<名稱>.local）',
      deleteConfirmCurrentButton: '仍要刪除並中斷連線',
      deleteListUnreadable: '無法讀取最新清單；沒有刪除任何網路。',
      deleteStateChanged: '這個網路的狀態已變更；請依更新後的清單操作。',
      /** `{ssid}` in each of the outcomes below. */
      deleteSucceeded: '已刪除「{ssid}」。',
      deleteFailed: '刪除「{ssid}」失敗。',
      deleteNotPersisted:
        '「{ssid}」已從執行中的設定移除，但沒有寫入磁碟。重新開機後可能會再出現；不過之後任何一次儲存（新增網路、連線，或 gateway 自身的復原）都會讓這次刪除變成永久。',
      deleteOutcomeUnknown: '刪除「{ssid}」的結果不明，請查看清單。',
      /** `{requested}`, `{actual}` */
      deleteMismatch:
        '清單已過時：要刪除的是「{requested}」，但該項目現在是「{actual}」。沒有刪除任何網路。',
      deleteNotFound: '「{ssid}」已不存在；清單已重新載入。',
      deleteRefused: 'gateway 拒絕刪除「{ssid}」。',
      deleteInvalid: '刪除「{ssid}」的要求格式不正確，已被拒絕。',
      deleteNoResponse: '刪除「{ssid}」沒有收到回應，結果不明。請查看清單。',
      deleteNoResponseCurrent:
        '刪除「{ssid}」沒有收到回應。刪除使用中的網路時失去回應是預期的：gateway 已中斷這個連線，並會依確認視窗所說的方式恢復；等 gateway 可以連上後再查看清單。',
    },

    /**
     * Saving a network without connecting. `{name}` tokens are filled with data
     * at the call site; the five security values are wire values and have no key.
     */
    addNetwork: {
      /** The panel control that opens the dialog. */
      open: '新增網路',
      title: '新增 Wi-Fi 網路',
      intro: '將網路儲存在閘道上，供現場使用。不會嘗試連線，目前的連線維持不變。',
      ssid: 'SSID',
      security: '加密方式',
      passphrase: '密碼',
      submit: '儲存網路',
      /** Shown when the panel has no loaded list to check against. */
      storedCheckUnavailable:
        '無法檢查已儲存的網路，因此本表單無法提醒該網路已存在或為原廠預設網路。閘道仍會拒絕原廠預設網路。',
      ssidRequired: '請輸入 SSID。',
      /** `{bytes}`, `{max}` */
      ssidTooLong: 'SSID 以 UTF-8 編碼為 {bytes} 位元組，上限為 {max} 位元組。',
      ssidNonPrintable: 'SSID 含有無法顯示的字元。',
      ssidWhitespace: 'SSID 開頭或結尾有空白，將依輸入內容原樣儲存。',
      /** `{ssid}`. Security other than OPEN: saving overwrites the stored passphrase. */
      ssidExists: '「{ssid}」已儲存在此閘道上，儲存後將取代其密碼。',
      /** `{ssid}`. OPEN: saving makes it an open network and removes its passphrase. */
      ssidExistsOpen: '「{ssid}」已儲存在此閘道上，儲存後將改為開放網路並移除其密碼。',
      /** `{ssid}` */
      factoryDefault: '「{ssid}」是閘道的原廠預設網路，無法在此變更。',
      passphraseLength: '密碼長度須為 8 至 63 個字元。',
      passphraseNonPrintable: '密碼含有無法顯示的字元。',
      passphraseNonAscii: '密碼含有非 ASCII 字元，部分裝置可能無法使用，將依輸入內容原樣儲存。',
      passphraseOnOpen: '開放網路不需要密碼。',
      /** `{ssid}`, `{interface}` */
      savedCreated: '已在 {interface} 新增「{ssid}」。未嘗試連線。',
      /** `{ssid}`, `{interface}`. An existing entry saved with security other than OPEN. */
      savedUpdated: '「{ssid}」已存在於 {interface}，已更新其密碼。未嘗試連線。',
      /** `{ssid}`, `{interface}`. An existing entry saved as OPEN: its passphrase is removed. */
      savedUpdatedOpen:
        '「{ssid}」已存在於 {interface}，已改為開放網路並移除其儲存的密碼。未嘗試連線。',
      unknownInterface: '未回報的介面',
      saveFailed: '閘道無法儲存此網路。',
      notPersisted: '網路已存於執行中的工作階段，但未寫入磁碟，重新開機後將會遺失。',
      refused: '閘道拒絕了此網路。',
      invalid: '閘道拒絕了此請求。',
      timedOut: '儲存逾時。',
      timedOutDetail: 'Talos 可能已完成儲存。請先查看已設定的網路清單，再決定是否重試。',
      outcomeUnknown: '無法確定網路是否已儲存。請先查看已設定的網路清單，再決定是否重試。',
    },
  },

  debugNetwork: {
    title: '除錯 / 網路',
    subtitle: '現場 Wi-Fi 診斷與連線工具',

    interface: '介面',

    availableNetworks: '可用 Wi-Fi 列表',
    total: '總數',
    currentSsid: '目前 SSID',
    scanError: '掃描失敗',

    connect: '連線',
    connectResult: '連線結果',
    noConnectResult: '尚未進行連線',
    selectNetworkHint: '請先從列表選擇要連線的 Wi-Fi',
    saveConfig: '保存設定',
    advanced: '進階設定',
    autoRefresh: '自動更新',

    pollPolling: '正在連線到「{ssid}」…（輪詢狀態中）',
    pollConnected: '已連線到「{ssid}」（已取得 IP)',
    pollConnectedNoIp: '已連線到「{ssid}」，但未取得 IP(可能是 DHCP 問題）',
    pollTimeout: '連線「{ssid}」逾時',

    /** The toolbar control, which reloads both the status and the scan. */
    refreshStatusAndScan: '重新整理狀態與掃描',
    /** xs: the label on the one-line connection summary at the top of the page. */
    currentConnection: '目前連線',
    /** xs network list: the marker on the network the interface is using. */
    networkInUse: '使用中',
    /** xs network list: the accessible name of the lock icon on a secured network. */
    networkSecured: '已加密',
    /** xs network list: the marker on a network that cannot be selected. */
    networkInvalid: '無法使用',
    /*
     * The confirmation before a connect. `{name}` tokens are filled with data at
     * the call site; SSIDs are shown exactly as scanned.
     */
    /** `{ssid}` */
    connectConfirmTitle: '連線到「{ssid}」',
    connectConfirmDisablesOthers: '連線後，其他已儲存的網路都會被停用，包括出廠網路。',
    /** `{ip}`, `{ssid}`, `{url}` */
    connectHintWifiIp:
      '你目前用 {ip}（gateway 的 Wi-Fi 位址）開啟這個頁面。連線後這個位址會改變，此頁會失效。請把你的裝置連到「{ssid}」，再開啟 {url}',
    /** `{ssid}`, `{host}` */
    connectHintHostname: '連線後，請把你的裝置也連到「{ssid}」，再重新整理此頁（{host} 不變）。',
    /** `{ssid}`, `{url}` */
    connectHintIpUnknown:
      '如果你是用 gateway 的 Wi-Fi 位址開啟這個頁面，連線後此頁會失效。請把裝置連到「{ssid}」，再開啟 {url}',
    /** Stands in for `{url}` when the gateway's hostname is not known. */
    connectHintUrlUnknown: 'gateway 的主機名稱（<名稱>.local）',
    /** The result badge when the connect got no response at all. */
    connectResultUnknown: '結果未知',
    connectResultNoResponse:
      '沒有收到回應。如果你是經由 gateway 的 Wi-Fi 開啟此頁，連線切換後失去回應是預期的；請依確認視窗的說明重新開啟頁面，再檢查連線狀態。',
    /** Talos's `RESCUE_SSID_MISSING` warning code. */
    connectWarningRescueMissing:
      'gateway 上沒有出廠網路的設定；若現場網路失效，將無法透過熱點自動復原。',
    /** Talos's `RESCUE_SSID_CREDENTIAL_UNCHANGED` warning code. */
    connectWarningRescueCredentialUnchanged:
      '這是出廠網路，gateway 沿用已儲存的密碼；這次輸入的密碼與 BSSID 鎖定沒有套用。',

    /** The one Wi-Fi status card. `{name}` tokens are filled at the call site. */
    wifiStatus: {
      title: 'Wi-Fi 狀態',
      /** The badge, by verdict. */
      badge: {
        ok: '正常',
        l1: '介面異常',
        l2: '未連上 AP',
        l3: '沒有 IP',
        unknown: '狀態未知',
      },
      /** The three layers, in order. */
      layers: { l1: '介面', l2: '已連上 AP', l3: '已取得 IP' },
      /** The icon's label, by layer state. */
      layerState: { pass: '通過', fail: '失敗', unknown: '未知', skipped: '略過' },
      layerDetail: {
        /** `{ifname}` */
        l1Pass: '{ifname}',
        /** `{ifname}` */
        l1PassDefault: '{ifname} · 預設介面',
        /** `{ssid}`, `{keyMgmt}` */
        l2Pass: '{ssid} · {keyMgmt}',
        /** `{ssid}` */
        l2PassNoKeyMgmt: '{ssid}',
        /** `{state}` */
        l2Fail: 'wpa_state: {state}',
        /** `{ip}` */
        l3Pass: '{ip}',
      },
      summary: {
        /** `{ifname}`, `{ssid}`, `{ip}` */
        ok: '{ifname} 已連上「{ssid}」，IP {ip}',
        /** `{ifname}` */
        l1: '找不到無線介面 {ifname}',
        /** `{ifname}` */
        l2: '{ifname} 沒有連上 AP',
        /** `{ifname}`, `{ssid}` */
        l3: '{ifname} 已連上「{ssid}」，但沒有取得 IP',
        unknown: '無法判定 Wi-Fi 狀態',
      },
      nextStep: {
        l1: '請確認網卡已接上',
        /** `{state}` */
        l2: 'gateway 沒有連上任何 AP（wpa_state: {state}）。請確認現場網路已存入且在範圍內',
        l3: '請檢查現場 AP 的 DHCP',
        /** `{error}` */
        unknownError: '無法讀取 Wi-Fi 狀態：{error}',
        unknownLoading: '讀取中…',
      },
      /** Grouped by SSID, so these count networks, not access points. */
      scanHint: {
        /** `{n}` */
        some: '附近偵測到 {n} 個 Wi-Fi 網路',
        none: '附近沒有偵測到任何 Wi-Fi 網路',
      },
      detailLabel: {
        bssid: 'BSSID',
        band: '頻段 / 頻道',
        wpaState: 'wpa_state',
        mac: 'MAC',
        driverPhy: 'Driver · phy',
        ifaceState: '介面狀態',
      },
      detailValue: {
        /** `{channel}` */
        band24: '2.4 GHz · 頻道 {channel}',
        /** `{channel}` */
        band5: '5 GHz · 頻道 {channel}',
        /** `{freq}` */
        freqOther: '{freq} MHz',
        up: '啟用',
        down: '停用',
      },
    },
  },

  dashboard: {
    title: 'Dashboard',
    totalDevices: '總設備數',
    onlineDevices: '在線設備',
    offlineDevices: '離線設備',
    online: '在線',
    offline: '離線',
    noDevices: '目前沒有設備',
    filterByStatus: '篩選狀態',
    showing: '顯示',
  },
  parameterTool: {
    title: '參數測試工具',
    subtitle: '手動讀寫操作',
    refresh: '重新整理設備列表',
    deviceSelection: '設備選擇',
    selectDevice: '請選擇設備',
    selectDeviceFirst: '請先選擇設備開始測試',
    online: '線上',
    offline: '離線',
    devicesLoaded: '設備載入成功',
    loadDevicesFailed: '設備載入失敗',
    deviceSelected: '已選擇設備 {device}',
    loadDeviceDetailsFailed: '載入設備詳細資訊失敗',

    // Read Single
    readSingle: '讀取單一參數',
    selectParameter: '選擇或輸入參數名稱',
    read: '讀取',
    readSuccess: '讀取成功',
    readFailed: '讀取失敗',
    readError: '讀取參數時發生錯誤',

    // Read Multiple
    readMultiple: '讀取多個參數',
    selectParameters: '選擇多個參數',
    readResults: '結果',
    partialSuccess: '{success}/{total} 個參數讀取成功',

    // Write
    write: '寫入參數',
    enterValue: '輸入數值',
    forceWrite: '強制寫入(忽略限制)',
    forceWriteTooltip: '強制寫入會暫時覆蓋限制條件。請謹慎使用。',
    writeSuccess: '寫入成功',
    writeError: '寫入參數時發生錯誤',
    parameter: '參數',
    previousValue: '原始值',
    newValue: '新數值',
    forcedWrite: '強制寫入',
  },
  nav: {
    deviceMonitoring: '設備監控',
    deviceDetail: '設備詳情',
    parameterTesting: '參數測試',
    singleDeviceMonitor: '指定設備監控',
    wifiInfo: 'WiFi 資訊',
    connected: '已連接',
    disconnected: '未連接',
    provision: '系統佈建',
    configuration: '配置管理',

    monitoringGroup: '監控',
    toolsGroup: '工具',
    configGroup: '配置',
    systemGroup: '系統',

    modbusConfig: 'Modbus 配置',
    alertConfig: '告警配置',
    controlConfig: '控制策略',
    instanceConfig: '裝置實例配置',
    timeControlConfig: '時間控制配置',

    toggleMenu: '收合選單',
    expandMenu: '展開選單',
    collapseMenu: '收合選單',
    navigationMenu: '導覽選單',
    systemConfig: '監控設定',
  },
  provision: {
    title: '系統佈建',
    description: '配置系統主機名稱和反向 SSH 連接埠',
    currentConfig: '目前配置',
    editConfig: '編輯配置',
    systemReboot: '系統重啟',
    hostname: '主機名稱',
    reversePort: '反向 SSH 連接埠',
    portSource: '連接埠來源',
    hostnamePlaceholder: '輸入主機名稱(12 個英數字元）',
    unsavedChanges: '未儲存的變更',
    hostnameChangeWarning: '注意：變更主機名稱需要重啟系統才能生效。',
    rebootWarning: '警告：此操作將立即重啟系統並中斷所有活動連線。',
    rebootSystem: '重啟系統',
    dangerZone: '危險區域',
    confirmReboot: '確認系統重啟',
    rebootDialogWarning: '此操作無法復原',
    rebootDialogMessage: '系統將立即重啟，所有活動連線都會中斷。您確定要繼續嗎?',
    confirmRebootButton: '是的，立即重啟',
    loadError: '無法載入配置',
    saveSuccess: '配置儲存成功',
    rebootSuccess: '系統重啟已啟動',
    rebootInitiated: '重啟命令已發送，系統將在幾秒鐘內重啟。',
    rebootRequiredTitle: '需要重啟',
    rebootRequiredMessage: '配置已成功更新。主機名稱變更需要重啟系統才能生效。您現在要重啟嗎？',
    waitingForSystem: '等待系統重新上線...',
    systemRebooting: '系統正在重啟...',
    reconnecting: '重新連線到系統',
    reconnectSuccess: '系統已重新上線',
    reconnectFailed: '無法重新連線。請手動重新整理頁面。',
    checkingConnection: '檢查連線狀態...',

    mqttRegistration: {
      title: 'MQTT 閘道註冊',
      registrationStatus: '註冊狀態',
      registered: '已註冊',
      notRegistered: '未註冊',
      unknown: '未知',
      gatewayId: 'Gateway ID',
      mqttUsername: 'MQTT 使用者名稱',
      password: '密碼',
      configured: '已設定',
      missing: '缺少',
      mqttEnabled: 'MQTT 啟用狀態',
      enabled: '已啟用',
      disabled: '已停用',
      orionConnectivity: 'Orion 連通性',
      reachable: '可連通',
      unreachable: '不可連通',
      mqttRuntime: 'MQTT 執行狀態',
      connected: '已連線',
      disconnected: '未連線',
      testOrionConnection: '測試 Orion 連線',
      registerGateway: '註冊閘道',
      openMqttConfig: '開啟 MQTT 設定',
      notRegisteredWarning: '閘道尚未註冊到 Orion',
      registeredSuccess: '閘道已註冊到 Orion',
      orionTestTitle: 'Orion 測試：{status}',
      lastMqttConnectionError: '上次 MQTT 連線錯誤',
      registrationReviewHint: '請到 /config/mqtt 檢查 MQTT 設定。',
      restartGuidance: '在執行期連線恢復前，可能需要重啟或重新連線 MQTT。',
      reregisterConfirmTitle: '確認重新註冊',
      reregisterConfirmMessage: '此閘道已註冊。重新註冊可能覆寫本地 MQTT 憑證，是否繼續？',
      reregisterConfirmButton: '繼續',
      reregisterCancelButton: '取消',
      testError: '無法測試 Orion 連通性',
      registerError: '閘道註冊失敗，請再試一次。',
      registerSuccessFallback: '閘道註冊成功',
      refreshWarning: '閘道已註冊，但無法重新整理 MQTT 狀態',
      connectingTitle: '正在連線 MQTT...',
      connectingDescription: '確認閘道上線中，最多 30 秒',
      timeoutWarning: 'MQTT 上線可能需要更久；請重新整理頁面確認狀態',
      reregisterGateway: '重新註冊',
      alreadyRegisteredTooltip: '已註冊；如需重發 MQTT 密碼請改用「重新註冊」',
    },
  },
  config: {
    title: 'Modbus 配置管理',
    refresh: '重新整理',
    mqtt: {
      title: 'MQTT 設定',
      back: '返回',
      refresh: '重新整理',
      save: '儲存',
      loadFailed: 'MQTT 設定載入失敗。在設定成功載入前禁止儲存。',
      restartRequired: '套用 MQTT 設定變更需要重新啟動。',
      restartTalos: '重新啟動 Talos',
      mqttEnabled: '啟用 MQTT',
      brokerHost: 'Broker 主機',
      brokerPort: 'Broker 連接埠',
      tlsEnabled: '啟用 TLS',
      caCertPath: 'CA 憑證路徑',
      tlsInsecureSkipVerify: 'TLS 略過不安全驗證',
      username: '使用者名稱',
      passwordConfigured: '密碼是否已設定',
      missing: '未設定',
      configured: '已設定',
      clientId: 'Client ID',
      cleanSession: '乾淨會話',
      keepaliveSeconds: 'Keepalive 秒數',
      baseTopicPrefix: '主題前綴',
      eventEnabled: '啟用事件',
      telemetryEnabled: '啟用遙測',
      telemetryNotice: '遙測目前僅為設定項目，發布器尚未實作。',
      loadToEdit: '請先載入 MQTT 設定後再編輯。',
    },
    backups: '備份',
    generation: '版本',

    exportConfig: '匯出設定',
    importConfig: '匯入設定',
    importSuccess: '設定匯入成功，請重啟服務以套用變更',
    importFailed: '設定匯入失敗，請確認檔案格式正確',

    metadata: {
      title: '配置資訊',
      generation: '版本',
      source: '來源',
      lastModified: '最後修改',
      modifiedBy: '修改者',
      checksum: '校驗碼',
    },

    tabs: {
      buses: '匯流排',
      devices: '設備',
    },

    bus: {
      addBus: '新增匯流排',
      editBus: '編輯匯流排',
      name: '名稱',
      port: '串口',
      baudrate: '鮑率',
      timeout: '超時 (秒)',
      devices: '設備數',
      actions: '操作',
      edit: '編輯',
      delete: '刪除',
      deleteConfirm: '確定要刪除此匯流排嗎？',
      namePlaceholder: '例如:rtu0',
      portPlaceholder: '/dev/ttyUSB0',
      nameRequired: '請輸入匯流排名稱',
      portRequired: '請輸入串口路徑',
      baudrateRequired: '請輸入鮑率',
      timeoutRequired: '請輸入超時時間',
      saveSuccess: '匯流排保存成功',
      deleteSuccess: '匯流排刪除成功',
      saveFailed: '保存匯流排失敗',
      deleteFailed: '刪除匯流排失敗',
    },

    device: {
      addDevice: '新增設備',
      editDevice: '編輯設備',
      selectDriver: '選擇驅動',
      selectDriverPlaceholder: '從列表選擇設備型號',
      selectDriverRequired: '請選擇驅動',
      basicInfo: '基本資訊',
      connectionSettings: '連線設定',
      displayName: '顯示名稱',
      model: '型號',
      type: '類型',
      slaveId: '從站地址',
      bus: '匯流排',
      purpose: '用途',
      driverFile: '驅動檔案',
      modelPlaceholder: '例如:TECO_VFD',
      driverPlaceholder: 'driver/teco_vfd.yml',
      modelRequired: '請輸入型號',
      typeRequired: '請選擇類型',
      driverRequired: '請輸入驅動檔案路徑',
      slaveIdRequired: '請輸入從站地址',
      busRequired: '請選擇匯流排',
      deleteConfirm: '確定要刪除此設備嗎？',
      saveSuccess: '設備保存成功',
      deleteSuccess: '設備刪除成功',
      saveFailed: '保存設備失敗',
      deleteFailed: '刪除設備失敗',

      selectType: '選擇類型',
      selectTypePlaceholder: '按設備類型篩選',
      selectTypeRequired: '請選擇設備類型',
      selectTypeFirst: '請先選擇類型以篩選驅動',

      selectModel: '選擇型號',
      selectModelPlaceholder: '從篩選後的列表選擇',

      autoFilled: '自動填入資訊',
      manualInput: '手動輸入',
      willAutoFill: '選擇型號後自動填入',

      duplicateSlaveId: '從站地址重複',
      duplicateSlaveIdDetail: '匯流排 "{bus}" 上已有設備使用從站地址 {slaveId}:{device}',
      duplicateSlaveIdError: '無法使用此從站地址。設備 "{device}" 已在此匯流排上使用。',

      types: {
        vfd: '變頻器',
        inverter: '變頻器',
        powerMeter: '電表',
        power_meter: '電表',
        analogInput: '類比輸入',
        ai_module: '類比輸入模組',
        di_module: '數位輸入模組',
        io_module: 'I/O 模組',
        sensor: '傳感器',
        panel_meter: '面板錶',
        other: '其他',
      },

      modes: {
        title: 'Modes(選填)',
        name: '顯示名稱',
        namePlaceholder: '例如：攪拌馬達',
        nameTip: '用於顯示的友善名稱',
        purpose: '用途',
        purposePlaceholder: '例如:cooling_fan',
        purposeTip: '設備用途或功能',
        customFields: '自訂欄位',
        // vue-i18n reads { } as syntax, so the literal braces are escaped.
        customPlaceholder: `{'{'}"max_rpm": 3600, "tank_id": "tank_01"{'}'}`,
        customTip: 'JSON 格式的額外欄位',
        invalidJson: '自訂欄位的 JSON 格式無效',
      },
    },

    backup: {
      title: '備份',
      filename: '檔案名稱',
      generation: '版本',
      created: '建立時間',
      size: '大小',
      actions: '操作',
      restore: '還原',
      restoreConfirm: '確定要還原此備份嗎？',
      restoreSuccess: '配置還原成功',
      restoreFailed: '還原備份失敗',
      loadFailed: '載入備份清單失敗',
      preview: '預覽',
      previewTitle: '備份預覽',
      previewMeta: '版本資訊',
      previewConfig: '設定內容',
    },

    common: {
      save: '儲存',
      cancel: '取消',
      loading: '載入中...',
      noData: '無資料',
      loadFailed: '載入配置失敗',
    },

    talos: {
      restartService: '重啟服務',

      restartTitle: '重啟 Talos 服務',

      alertTitle: '配置已更新但尚未生效，請重啟 Talos 服務',

      confirmRestartMessage: '確定要重啟 Talos 服務嗎？',

      restartingTitle: '正在重啟服務',
      restartingMessage: '正在重啟 Talos 服務，請稍候...',
      restartingSubtext: '服務重啟後新配置將自動生效',

      restartSuccess: 'Talos 服務已重啟，新配置已生效',
      restartWarning: 'Talos 服務已重啟，但可能未完全啟動，請檢查服務狀態',
      restartFailed: '重啟 Talos 服務失敗,請手動執行:sudo systemctl restart talos.service',
    },
  },
  comingSoon: {
    title: '功能開發中',
    description: '即將推出，敬請期待！',
    plannedFeatures: '預計功能',

    alert: {
      title: '功能開發中',
      description: '告警配置功能即將推出，敬請期待！',
      features: [
        '設備離線告警',
        '參數超限告警',
        '告警規則配置',
        '告警通知設定(Email, SMS, Webhook)',
        '告警歷史記錄',
      ],
    },

    control: {
      title: '功能開發中',
      description: '控制策略配置功能即將推出，敬請期待！',
      features: [
        'PID 控制參數配置',
        '自動控制策略設定',
        '聯動控制規則',
        '時間排程控制',
        '條件觸發控制',
        '手動/自動模式切換',
      ],
    },

    constraint: {
      title: '功能開發中',
      description: '約束條件配置功能即將推出，敬請期待！',
      features: [
        '參數上下限設定',
        '操作權限管理',
        '設備互鎖條件',
        '安全防護設定',
        '操作頻率限制',
        '強制約束規則',
      ],
    },
  },
  systemConfig: {
    title: '監控設定',
    editableSettings: '可編輯設定',
    readOnlySection: '唯讀資訊（由 系統佈建 管理）',
    monitorInterval: '監控輪詢間隔',
    monitorIntervalTip: '每次輪詢所有裝置的間隔時間，建議 5~30 秒',
    monitorIntervalRequired: '請輸入監控間隔',
    monitorIntervalRange: '間隔需介於 0.1 ~ 3600 秒',
    seconds: '秒',
    deviceIdSeries: 'Device ID Series',
    deviceIdSeriesTip: '裝置 ID 的序列號,用於多站點部署時區分站點(0~9)',
    deviceIdSeriesRequired: '請輸入 Series',
    deviceIdSeriesRange: 'Series 需介於 0 ~ 9',
    reverseSshPort: 'Reverse SSH Port',
    reverseSshPortTip: '此值由 connectserver.service 管理，請至 系統佈建 頁面修改',
    reverseSshPortManaged: '此設定由 系統佈建 頁面管理',
    goToProvision: '前往設定',
    saveSuccess: '系統設定已儲存，請重啟服務以套用變更',
    saveFailed: '儲存系統設定失敗',
    controlInterval: '控制評估週期',
    controlIntervalTip: '留空表示自動繼承監控輪詢週期。',
    alertInterval: '告警評估週期',
    alertIntervalTip: '留空表示自動繼承監控輪詢週期。',
    intervalValidationMsg: '評估週期必須大於或等於監控週期',
  },

  instanceConfig: {
    title: '裝置實例配置',
    inverters: '變頻器',
    aiModules: 'AI 模組',
    diModules: 'DI/IO 模組',
    model: '型號',
    slaveId: 'Slave ID',
    startupFreq: '啟動頻率 (Hz)',
    autoTurnOn: '自動啟動',
    constraint: '頻率限制',
    enableConstraint: '啟用限制',
    minHz: '最小 Hz',
    maxHz: '最大 Hz',
    pinName: '腳位',
    pinRemark: '備註',
    editPins: '編輯腳位',
    saveSuccess: '儲存成功，重啟後生效',
    saveFailed: '儲存失敗',
    useGlobal: '(全域預設)',
    pins: '腳位設定',
    tabInstance: '實例',
    addInstance: '新增實例',
    noInstance: '尚未配置任何實例',
    applyAllTemplates: '全部套用預設',
    applyTemplate: '套用預設',
    edit: '編輯',
    /** List: no RW_HZ limit applies (Talos has no floor beneath it). */
    constraintNone: '無頻率限制',
    /** List: tag beside a range that comes from the model default. */
    constraintDefaultTag: '型號預設',
    /** Dialog, limit switched off, model default applies. `{min}`, `{max}`: Hz. */
    constraintHintDefault: '未設定個別限制，將套用型號預設 {min} ~ {max} Hz。',
    /** Dialog, limit switched off, no limit applies. */
    constraintHintNone: '未設定個別限制，且此實例不使用型號預設：不套用任何頻率限制。',
    /** Read-only time-window limits (Talos `scheduled_constraints`). */
    timeWindows: {
      title: '時段限制',
      /** `{n}`: number of windows. */
      tag: '時段限制 ×{n}',
      /** `{n}`: number of findings. */
      findingsTag: '{n} 項問題',
      lockedTag: '鎖定中',
      unreadableTag: '時段限制無法讀取',
      /** `{n}`: the window's 1-based position. */
      window: '時段 {n}',
      managedNotice:
        '此實例的時段限制由雲端 Orpheus 管理，此處僅供檢視。在此儲存只會變更基礎限制，時段限制會保留。',
      locked: '頻率鎖定中，時段限制不生效',
      /** `{n}`: number of findings. */
      findings: '時段限制設定有 {n} 項問題',
      unreadable: '時段限制設定無法讀取',
      /** A state this build does not know (a newer Talos): list tag and dialog headline. */
      unrecognisedState: '時段限制狀態無法辨識',
      everyDay: '每天',
      /** Monday .. Sunday (ISO 1 .. 7). */
      weekdays: ['週一', '週二', '週三', '週四', '週五', '週六', '週日'],
      listSeparator: '、',
      overnight: '（隔日）',
    },
  },
}

export default zhTW
