'use strict'

const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

exports.main = async event => {
  const { OPENID } = cloud.getWXContext()
  if (!OPENID) throw new Error('需要微信身份')
  const homes = cloud.database().collection('rat_homes')
  if (event.action === 'read') {
    const { data } = await homes.where({ _id: OPENID }).limit(1).get()
    return data.length ? { raw: data[0].raw, revision: data[0].revision } : { revision: 0 }
  }
  const { raw, revision } = event
  if (event.action !== 'write' || typeof raw !== 'string' || Buffer.byteLength(raw) > 800000 ||
      !Number.isSafeInteger(revision) || revision < 0) throw new Error('备份参数异常')
  const snapshot = JSON.parse(raw)
  if (snapshot.version !== 4 || !Array.isArray(snapshot.rats) || !snapshot.rats.length) throw new Error('存档格式异常')
  // 首次写入依赖唯一主键。后续写入须匹配玩家确认时看到的版本。
  if (revision === 0) {
    await homes.add({ data: { _id: OPENID, raw, revision: 1 } })
    return { ok: true }
  }
  const { stats } = await homes.where({ _id: OPENID, revision }).update({ data: { raw, revision: revision + 1 } })
  return { ok: stats.updated === 1 }
}
