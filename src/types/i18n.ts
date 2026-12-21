export type Locale = 'zh-TW' | 'en'

export interface I18nMessages {
  common: {
    confirm: string
    cancel: string
    save: string
    delete: string
    edit: string
    close: string
    refresh: string
    search: string
    loading: string
    success: string
    error: string
    warning: string
    info: string
    yes: string
    no: string
    ok: string
    back: string
    next: string
    submit: string
    reset: string
    clear: string
    export: string
    import: string
    download: string
    upload: string
    selectAll: string
    clearAll: string
    invert: string
    rebootNow: string
    later: string
    view: string
  }

  connection: {
    title: string
    deviceId: string
    deviceIdPlaceholder: string
    interval: string
    intervalUnit: string
    autoReconnect: string
    parameters: string
    parametersPlaceholder: string
    connect: string
    disconnect: string
    reconnect: string
    status: string
    connectionTime: string
    messagesReceived: string
    connecting: string
    connected: string
    disconnected: string
    connectionSuccess: string
    connectionFailed: string
    disconnectSuccess: string
    deviceConstraints: string
    min: string
    max: string
    noConstraints: string
  }

  dataDisplay: {
    title: string
    lastUpdate: string
    noData: string
    connectDeviceHint: string
    parameterCount: string
    updateRate: string
    updateRateUnit: string
    dataFreshness: string
    fresh: string
    stale: string
    expired: string
    on: string
    off: string
    normal: string
    rising: string
    falling: string
    stable: string
  }

  deviceControl: {
    title: string
    noDevice: string
    connectHint: string
    digitalOutput: string
    analogOutput: string
    customParameter: string
    quickActions: string
    parameterName: string
    parameterPlaceholder: string
    writeValue: string
    forceWrite: string
    forceWriteHint: string
    write: string
    allOn: string
    allOff: string
    resetAll: string
    operationHistory: string
    noHistory: string
    writeSuccess: string
    writeFailed: string
    readOnlyDevice: string
    readOnlyDeviceHint: string
    inverterControl: string
    frequency: string
    setFrequency: string
    runControl: string
    start: string
    stop: string
    reset: string
    resetInverter: string
    power: string
    voltage: string
    current: string
    status: string
  }

  deviceSelector: {
    title: string
    reload: string
    loading: string
    loadFailed: string
    retry: string
    noDevices: string
    select: string
    selected: string
    deviceId: string
    model: string
    port: string
    slaveAddress: string
    description: string
    selectedDevice: string
    loadSuccess: string
  }

  logViewer: {
    title: string
    export: string
    clear: string
    logType: string
    all: string
    debug: string
    info: string
    success: string
    warn: string
    error: string
    searchPlaceholder: string
    autoScroll: string
    totalLogs: string
    logsUnit: string
    noLogs: string
    details: string
    exportPromptTitle: string
    exportPromptMessage: string
    exportPromptPlaceholder: string
    exportSuccess: string
    clearConfirmTitle: string
    clearConfirmMessage: string
    clearSuccess: string
  }

  parameterSelector: {
    title: string
    selected: string
    selectedUnit: string
    selectAll: string
    clear: string
    digitalParameters: string
    analogParameters: string
    invert: string
    searchPlaceholder: string
    allParameters: string
    digitalCount: string
    analogCount: string
    parametersUnit: string
  }

  logExporter: {
    title: string
    exportFormat: string
    json: string
    csv: string
    txt: string
    timeRange: string
    all: string
    last1hour: string
    last6hours: string
    last24hours: string
    custom: string
    startTime: string
    endTime: string
    includeDetails: string
    export: string
    exportSuccess: string
    exportFailed: string
    invalidTimeRange: string
  }

  wifi: {
    title: string
    noNetworks: string
    scanFailed: string
    connectTo: string
    password: string
    passwordPlaceholder: string
    connect: string
    connectSuccess: string
    connectFailed: string
    /** The header selector's status-only refresh control. */
    refreshStatus: string

    configuredNetworks: {
      title: string
      /** Precedes the interface name the list came from; the name itself is data. */
      interface: string
      ssid: string
      priority: string
      priorityUnknown: string
      enabled: string
      current: string
      /** Shared by both boolean columns, so they read the same way. */
      yes: string
      no: string
      factoryDefault: string
      empty: string
      loadError: string
      unavailable: string
      /** The panel's refresh control, which reloads this list only. */
      refreshList: string

      /*
       * Deleting a stored network. `{name}` tokens are filled with data at the
       * call site; SSIDs are shown exactly as listed.
       */
      /** The column header over the per-row delete control. */
      actions: string
      /** In place of the control on a factory-default row, which Talos refuses to delete. */
      deleteUnavailable: string
      /** Stands in for an SSID that is exactly `""`. */
      blankSsid: string
      /** Joins the names of several rescue networks in one sentence. */
      listSeparator: string
      deleteConfirmTitle: string
      /** `{ssid}` */
      deleteConfirmLead: string
      deleteConfirmScope: string
      /** `{count}`, `{ssid}`, `{priority}`, `{enabled}`, `{current}` */
      deleteConfirmDuplicate: string
      /** `{ssid}` */
      deleteConfirmCurrentHeading: string
      /** `{rescue}`: every enabled rescue network, in list order. */
      deleteConfirmRecoveryRescueEnabled: string
      /** `{rescue}`: the first rescue network in the list, the one the gateway re-enables. */
      deleteConfirmRecoveryRescueDisabled: string
      deleteConfirmRecoveryNoRescue: string
      /** `{ip}`, `{url}`: what deleting the current network does to a page opened at the Wi-Fi IP. */
      deleteHintWifiIp: string
      /** `{host}` */
      deleteHintHostname: string
      /** `{url}` */
      deleteHintIpUnknown: string
      /** Stands in for `{url}` when the gateway's hostname is not known. */
      deleteHintUrlUnknown: string
      deleteConfirmCurrentButton: string
      deleteListUnreadable: string
      deleteStateChanged: string
      /** `{ssid}` in each of the outcomes below. */
      deleteSucceeded: string
      deleteFailed: string
      deleteNotPersisted: string
      deleteOutcomeUnknown: string
      /** `{requested}`, `{actual}` */
      deleteMismatch: string
      deleteNotFound: string
      deleteRefused: string
      deleteInvalid: string
      deleteNoResponse: string
      deleteNoResponseCurrent: string
    }

    /**
     * Saving a network without connecting. `{name}` tokens are filled with data
     * at the call site; the five security values are wire values and have no key.
     */
    addNetwork: {
      /** The panel control that opens the dialog. */
      open: string
      title: string
      intro: string
      ssid: string
      security: string
      passphrase: string
      submit: string
      /** Shown when the panel has no loaded list to check against. */
      storedCheckUnavailable: string
      ssidRequired: string
      /** `{bytes}`, `{max}` */
      ssidTooLong: string
      ssidNonPrintable: string
      ssidWhitespace: string
      /** `{ssid}`. Security other than OPEN: saving overwrites the stored passphrase. */
      ssidExists: string
      /** `{ssid}`. OPEN: saving makes it an open network and removes its passphrase. */
      ssidExistsOpen: string
      /** `{ssid}` */
      factoryDefault: string
      passphraseLength: string
      passphraseNonPrintable: string
      passphraseNonAscii: string
      passphraseOnOpen: string
      /** `{ssid}`, `{interface}` */
      savedCreated: string
      /** `{ssid}`, `{interface}`. An existing entry saved with security other than OPEN. */
      savedUpdated: string
      /** `{ssid}`, `{interface}`. An existing entry saved as OPEN: its passphrase is removed. */
      savedUpdatedOpen: string
      unknownInterface: string
      saveFailed: string
      notPersisted: string
      refused: string
      invalid: string
      timedOut: string
      timedOutDetail: string
      outcomeUnknown: string
    }
  }

  debugNetwork: {
    title: string
    subtitle: string
    interface: string
    availableNetworks: string
    total: string
    currentSsid: string
    scanError: string
    connect: string
    connectResult: string
    noConnectResult: string
    selectNetworkHint: string
    saveConfig: string
    advanced: string
    autoRefresh: string
    pollPolling: string
    pollConnected: string
    pollConnectedNoIp: string
    pollTimeout: string

    /** The toolbar control, which reloads both the status and the scan. */
    refreshStatusAndScan: string
    /** xs: the label on the one-line connection summary at the top of the page. */
    currentConnection: string
    /** xs network list: the marker on the network the interface is using. */
    networkInUse: string
    /** xs network list: the accessible name of the lock icon on a secured network. */
    networkSecured: string
    /** xs network list: the marker on a network that cannot be selected. */
    networkInvalid: string
    /*
     * The confirmation before a connect. `{name}` tokens are filled with data at
     * the call site; SSIDs are shown exactly as scanned.
     */
    /** `{ssid}` */
    connectConfirmTitle: string
    connectConfirmDisablesOthers: string
    /** `{ip}`, `{ssid}`, `{url}` */
    connectHintWifiIp: string
    /** `{ssid}`, `{host}` */
    connectHintHostname: string
    /** `{ssid}`, `{url}` */
    connectHintIpUnknown: string
    /** Stands in for `{url}` when the gateway's hostname is not known. */
    connectHintUrlUnknown: string
    /** The result badge when the connect got no response at all. */
    connectResultUnknown: string
    connectResultNoResponse: string
    /** Talos's `RESCUE_SSID_MISSING` warning code. */
    connectWarningRescueMissing: string
    /** Talos's `RESCUE_SSID_CREDENTIAL_UNCHANGED` warning code. */
    connectWarningRescueCredentialUnchanged: string

    /** The one Wi-Fi status card. `{name}` tokens are filled at the call site. */
    wifiStatus: {
      title: string
      /** The badge, by verdict. */
      badge: { ok: string; l1: string; l2: string; l3: string; unknown: string }
      /** The three layers, in order. */
      layers: { l1: string; l2: string; l3: string }
      /** The icon's label, by layer state. */
      layerState: { pass: string; fail: string; unknown: string; skipped: string }
      layerDetail: {
        /** `{ifname}` */
        l1Pass: string
        /** `{ifname}` */
        l1PassDefault: string
        /** `{ssid}`, `{keyMgmt}` */
        l2Pass: string
        /** `{ssid}` */
        l2PassNoKeyMgmt: string
        /** `{state}` */
        l2Fail: string
        /** `{ip}` */
        l3Pass: string
      }
      summary: {
        /** `{ifname}`, `{ssid}`, `{ip}` */
        ok: string
        /** `{ifname}` */
        l1: string
        /** `{ifname}` */
        l2: string
        /** `{ifname}`, `{ssid}` */
        l3: string
        unknown: string
      }
      nextStep: {
        l1: string
        /** `{state}` */
        l2: string
        l3: string
        /** `{error}` */
        unknownError: string
        unknownLoading: string
      }
      /** Grouped by SSID, so these count networks, not access points. */
      scanHint: {
        /** `{n}` */
        some: string
        none: string
      }
      detailLabel: {
        bssid: string
        band: string
        wpaState: string
        mac: string
        driverPhy: string
        ifaceState: string
      }
      detailValue: {
        /** `{channel}` */
        band24: string
        /** `{channel}` */
        band5: string
        /** `{freq}` */
        freqOther: string
        up: string
        down: string
      }
    }
  }

  dashboard: {
    title: string
    totalDevices: string
    onlineDevices: string
    offlineDevices: string
    online: string
    offline: string
    noDevices: string
    filterByStatus: string
    showing: string
  }

  nav: {
    deviceMonitoring: string
    deviceDetail: string
    parameterTesting: string
    singleDeviceMonitor: string
    wifiInfo: string
    connected: string
    disconnected: string
    provision: string
    configuration: string
    monitoringGroup: string
    toolsGroup: string
    configGroup: string
    systemGroup: string
    modbusConfig: string
    alertConfig: string
    controlConfig: string
    instanceConfig: string
    toggleMenu: string
    expandMenu: string
    collapseMenu: string
    navigationMenu: string
    systemConfig: string
    timeControlConfig: string
  }

  parameterTool: {
    title: string
    subtitle: string
    refresh: string
    deviceSelection: string
    selectDevice: string
    selectDeviceFirst: string
    online: string
    offline: string
    devicesLoaded: string
    loadDevicesFailed: string
    deviceSelected: string
    loadDeviceDetailsFailed: string
    readSingle: string
    selectParameter: string
    read: string
    readSuccess: string
    readFailed: string
    readError: string
    readMultiple: string
    selectParameters: string
    readResults: string
    partialSuccess: string
    write: string
    enterValue: string
    forceWrite: string
    forceWriteTooltip: string
    writeSuccess: string
    writeError: string
    parameter: string
    previousValue: string
    newValue: string
    forcedWrite: string
  }

  provision: {
    title: string
    description: string
    currentConfig: string
    editConfig: string
    systemReboot: string
    hostname: string
    reversePort: string
    portSource: string
    hostnamePlaceholder: string
    unsavedChanges: string
    hostnameChangeWarning: string
    rebootWarning: string
    rebootSystem: string
    dangerZone: string
    confirmReboot: string
    rebootDialogWarning: string
    rebootDialogMessage: string
    confirmRebootButton: string
    loadError: string
    saveSuccess: string
    rebootSuccess: string
    rebootInitiated: string
    rebootRequiredTitle: string
    rebootRequiredMessage: string
    waitingForSystem: string
    systemRebooting: string
    reconnecting: string
    reconnectSuccess: string
    reconnectFailed: string
    checkingConnection: string

    mqttRegistration: {
      title: string
      registrationStatus: string
      registered: string
      notRegistered: string
      unknown: string
      gatewayId: string
      mqttUsername: string
      password: string
      configured: string
      missing: string
      mqttEnabled: string
      enabled: string
      disabled: string
      orionConnectivity: string
      reachable: string
      unreachable: string
      mqttRuntime: string
      connected: string
      disconnected: string
      testOrionConnection: string
      registerGateway: string
      openMqttConfig: string
      notRegisteredWarning: string
      registeredSuccess: string
      orionTestTitle: string
      lastMqttConnectionError: string
      registrationReviewHint: string
      restartGuidance: string
      reregisterConfirmTitle: string
      reregisterConfirmMessage: string
      reregisterConfirmButton: string
      reregisterCancelButton: string
      testError: string
      registerError: string
      registerSuccessFallback: string
      refreshWarning: string
      connectingTitle: string
      connectingDescription: string
      timeoutWarning: string
      reregisterGateway: string
      alreadyRegisteredTooltip: string
    }
  }

  config: {
    title: string
    refresh: string
    mqtt: {
      title: string
      back: string
      refresh: string
      save: string
      loadFailed: string
      restartRequired: string
      restartTalos: string
      mqttEnabled: string
      brokerHost: string
      brokerPort: string
      tlsEnabled: string
      caCertPath: string
      tlsInsecureSkipVerify: string
      username: string
      passwordConfigured: string
      missing: string
      configured: string
      clientId: string
      cleanSession: string
      keepaliveSeconds: string
      baseTopicPrefix: string
      eventEnabled: string
      telemetryEnabled: string
      telemetryNotice: string
      loadToEdit: string
    }
    backups: string
    generation: string

    exportConfig: string
    importConfig: string
    importSuccess: string
    importFailed: string

    metadata: {
      title: string
      generation: string
      source: string
      lastModified: string
      modifiedBy: string
      checksum: string
    }

    tabs: {
      buses: string
      devices: string
    }

    bus: {
      addBus: string
      editBus: string
      name: string
      port: string
      baudrate: string
      timeout: string
      devices: string
      actions: string
      edit: string
      delete: string
      deleteConfirm: string
      namePlaceholder: string
      portPlaceholder: string
      nameRequired: string
      portRequired: string
      baudrateRequired: string
      timeoutRequired: string
      saveSuccess: string
      deleteSuccess: string
      saveFailed: string
      deleteFailed: string
    }

    device: {
      addDevice: string
      editDevice: string
      selectDriver: string
      selectDriverPlaceholder: string
      selectDriverRequired: string
      basicInfo: string
      connectionSettings: string
      displayName: string
      model: string
      type: string
      slaveId: string
      bus: string
      purpose: string
      driverFile: string
      modelPlaceholder: string
      driverPlaceholder: string
      modelRequired: string
      typeRequired: string
      driverRequired: string
      slaveIdRequired: string
      busRequired: string
      deleteConfirm: string
      saveSuccess: string
      deleteSuccess: string
      saveFailed: string
      deleteFailed: string
      selectType: string
      selectTypePlaceholder: string
      selectTypeRequired: string
      selectTypeFirst: string
      selectModel: string
      selectModelPlaceholder: string
      autoFilled: string
      manualInput: string
      willAutoFill: string
      duplicateSlaveId: string
      duplicateSlaveIdDetail: string
      duplicateSlaveIdError: string

      types: {
        vfd: string
        inverter: string
        powerMeter: string
        power_meter: string
        analogInput: string
        ai_module: string
        di_module: string
        io_module: string
        sensor: string
        panel_meter: string
        other: string
        [key: string]: string
      }

      modes: {
        title: string
        name: string
        namePlaceholder: string
        nameTip: string
        purpose: string
        purposePlaceholder: string
        purposeTip: string
        customFields: string
        customPlaceholder: string
        customTip: string
        invalidJson: string
      }
    }

    backup: {
      title: string
      filename: string
      generation: string
      created: string
      size: string
      actions: string
      restore: string
      restoreConfirm: string
      restoreSuccess: string
      restoreFailed: string
      loadFailed: string
      preview: string
      previewTitle: string
      previewMeta: string
      previewConfig: string
    }

    common: {
      save: string
      cancel: string
      loading: string
      noData: string
      loadFailed: string
    }

    talos: {
      restartService: string

      restartTitle: string

      alertTitle: string

      confirmRestartMessage: string

      restartingTitle: string
      restartingMessage: string
      restartingSubtext: string

      restartSuccess: string
      restartWarning: string
      restartFailed: string
    }
  }

  comingSoon: {
    title: string
    description: string
    plannedFeatures: string

    alert: {
      title: string
      description: string
      features: string[]
    }

    control: {
      title: string
      description: string
      features: string[]
    }

    constraint: {
      title: string
      description: string
      features: string[]
    }
  }
  systemConfig: {
    title: string
    editableSettings: string
    readOnlySection: string
    monitorInterval: string
    monitorIntervalTip: string
    monitorIntervalRequired: string
    monitorIntervalRange: string

    controlInterval: string
    controlIntervalTip: string
    alertInterval: string
    alertIntervalTip: string
    intervalValidationMsg: string

    seconds: string
    deviceIdSeries: string
    deviceIdSeriesTip: string
    deviceIdSeriesRequired: string
    deviceIdSeriesRange: string
    reverseSshPort: string
    reverseSshPortTip: string
    reverseSshPortManaged: string
    goToProvision: string
    saveSuccess: string
    saveFailed: string
  }

  instanceConfig: {
    title: string
    inverters: string
    aiModules: string
    diModules: string
    model: string
    slaveId: string
    startupFreq: string
    autoTurnOn: string
    constraint: string
    enableConstraint: string
    minHz: string
    maxHz: string
    pinName: string
    pinRemark: string
    editPins: string
    saveSuccess: string
    saveFailed: string
    useGlobal: string
    pins: string
    tabInstance: string
    addInstance: string
    noInstance: string
    applyAllTemplates: string
    applyTemplate: string
    edit: string
    /** List: no RW_HZ limit applies (Talos has no floor beneath it). */
    constraintNone: string
    /** List: tag beside a range that comes from the model default. */
    constraintDefaultTag: string
    /** Dialog, limit switched off, model default applies. `{min}`, `{max}`: Hz. */
    constraintHintDefault: string
    /** Dialog, limit switched off, no limit applies. */
    constraintHintNone: string
    /** Read-only time-window limits (Talos `scheduled_constraints`). */
    timeWindows: {
      title: string
      /** `{n}`: number of windows. */
      tag: string
      /** `{n}`: number of findings. */
      findingsTag: string
      lockedTag: string
      unreadableTag: string
      /** `{n}`: the window's 1-based position. */
      window: string
      managedNotice: string
      locked: string
      /** `{n}`: number of findings. */
      findings: string
      unreadable: string
      /** A state this build does not know (a newer Talos): list tag and dialog headline. */
      unrecognisedState: string
      everyDay: string
      /** Monday .. Sunday (ISO 1 .. 7). */
      weekdays: string[]
      listSeparator: string
      overnight: string
    }
  }
}
