'use strict'

// 仅由房间列表里的手动备份/恢复触发。清缓存后的新档不会自动上传。
module.exports = function cloudStorage(wx, model, restoreLocal) {
  let initialized = false
  let busy = false
  const notify = title => wx.showToast({ title, icon: 'none', duration: 2600 })
  const confirm = (title, content) => new Promise((resolve, reject) => {
    wx.showModal({ title, content, success: res => resolve(res.confirm), fail: reject })
  })

  async function call(data) {
    const response = await wx.cloud.callFunction({ name: 'ratHome', data })
    if (!response.result) throw new Error('云端未返回存档状态')
    return response.result
  }

  return async function sync(action, state) {
    if (busy) return notify('正在连接云存档')
    if (!wx.cloud) return notify('当前微信版本暂不支持云存档')
    busy = true
    try {
      if (!initialized) {
        wx.cloud.init({ traceUser: false })
        initialized = true
      }
      const backup = await call({ action: 'read' })
      const exists = backup.revision > 0
      if (!exists && action === 'load') return notify('还没有云存档')
      const previous = exists && model.restore(backup.raw, Date.now(), true)
      if (exists && !previous) return notify('云存档异常或版本不兼容')
      const summary = previous ? '云端为第' + previous.clock.day + '天，' + previous.rats.length + '只鼠鼠，硬币 ' + previous.coins + '，开心便便 ' + previous.happyPoop + '。' : ''
      if (action === 'load') {
        if (!await confirm('恢复小家', summary + '恢复会覆盖本机当前进度，继续吗？')) return
        return notify(restoreLocal(backup.raw) ? '已恢复云存档' : '本机保存失败，恢复已取消')
      }
      const question = exists ? '用当前小家替换这份云存档吗？' : '将本机进度和回忆录备份到当前微信账号吗？'
      if (!await confirm('备份小家', summary + question)) return
      const raw = JSON.stringify(state)
      if (!model.restore(raw, Date.now(), true)) return notify('本机存档异常，备份已取消')
      const result = await call({ action: 'write', raw, revision: backup.revision })
      notify(result.ok ? '已备份到云端' : '云存档已变化，请重新备份')
    } catch (error) {
      console.warn('云存档连接失败', error)
      notify('云存档暂不可用，请稍后再试')
    } finally {
      busy = false
    }
  }
}
