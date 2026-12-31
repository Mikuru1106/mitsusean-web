// Never replace a save we haven't read, including one written by another tab.
export class JourneyStore {
  private expected: string | null = null
  private locked = false
  private knownGood = false
  readonly key: string
  constructor(key: string) {
    this.key = key
  }
  get backup() {
    return this.key + '.backup'
  }
  read() {
    this.expected = localStorage.getItem(this.key)
    this.knownGood = false
    return this.expected
  }
  validated() {
    this.knownGood = true
    try {
      if (this.expected && localStorage.getItem(this.backup) === null)
        localStorage.setItem(this.backup, this.expected)
    } catch {
      /* The current save is still intact. */
    }
  }
  save(next: string | null) {
    if (this.locked || this.expected === next) return
    if (localStorage.getItem(this.key) !== this.expected) {
      this.locked = true
      throw Error('Journey has changed in another tab')
    }
    if (this.expected !== null) {
      if (!this.knownGood) return
      localStorage.setItem(this.backup, this.expected)
    }
    if (next === null) localStorage.removeItem(this.key)
    else localStorage.setItem(this.key, next)
    this.expected = next
    this.knownGood = true
  }
  recover(validate: (s: string) => void) {
    this.locked = true
    const original = this.expected!
    let backup: string | null = null
    try {
      const candidate = localStorage.getItem(this.backup)
      if (candidate && candidate !== original) {
        validate(candidate)
        backup = candidate
      }
    } catch {
      /* Don't offer an unreadable fallback. */
    }
    const quarantine = this.key + '.unreadable'
    function archive() {
      if (localStorage.getItem(quarantine) !== original) {
        if (localStorage.getItem(quarantine) !== null)
          localStorage.setItem(quarantine + '.' + Date.now(), localStorage.getItem(quarantine)!)
        localStorage.setItem(quarantine, original)
      }
    }
    try {
      archive()
    } catch {
      /* Still allow export if storage is full. */
    }
    const d = document.createElement('dialog')
    d.id = 'recovery'
    d.setAttribute('aria-labelledby', 'recovery-title')
    d.innerHTML = `<small>圆 桌 厅 堂　／　旅 程 记 录</small><h2 id="recovery-title">旅程暂时无法读取</h2>
      <p>存档可能不完整，或来自其他版本。自动保存已暂停，原始记录仍在本机。关闭页面不会覆盖进度。</p>
      <div><button data-save="export">导出原始存档</button>
      ${backup ? '<button data-save="restore">从上一次有效备份恢复</button>' : ''}
      <button data-save="new">另启旅程</button></div>
      <p aria-live="polite">${backup ? '恢复备份可能回退最近一次操作。' : '未找到可读取的本机备份。'}</p>`
    document.body.appendChild(d)
    d.oncancel = (e) => e.preventDefault()
    const status = d.querySelector('p:last-child')!
    let confirmed = false
    d.onclick = (e) => {
      const button = (e.target as HTMLElement).closest('button')
      if (!button) return
      if (button.dataset.save === 'export') {
        const a = document.createElement('a')
        a.href = URL.createObjectURL(new Blob([original], { type: 'application/json' }))
        a.download = '犬耳褪色者-旅程原文-' + Date.now() + '.json'
        a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 30000)
        return
      }
      const restore = button.dataset.save === 'restore'
      if (!restore && !confirmed) {
        confirmed = true
        status.textContent = '将重新从圆桌出发，保留圆桌成长记录和异常档副本。再按一次确认。'
        button.textContent = '确认另启旅程'
        return
      }
      try {
        if (localStorage.getItem(this.key) !== original) {
          status.textContent = '另一页面已更新存档，请刷新后再试。'
          return
        }
        archive()
        if (restore && backup) localStorage.setItem(this.key, backup)
        else if (!restore) localStorage.removeItem(this.key)
        location.reload()
      } catch {
        status.textContent = '本机空间不足。请导出原文并腾出空间后再试，旅程未被改写。'
      }
    }
    d.showModal()
  }
}
