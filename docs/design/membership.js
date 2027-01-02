// 仅用于本地稿件的虚构身份和邀请。真实的身份、准入和核销均由服务端处理。
const accounts = [
  { id: 'lin', name: '林溪' },
  { id: 'zhou', name: '周遥' }
]
const defaultInvitationDays = 7
const accessKey = 'seclabx.preview.membership'
const themeKey = 'seclabx.preview.dark'
const practiceKey = id => id === 'lin' ? 'seclabx.design' : 'seclabx.design.' + id

// file: 禁用存储时退回单页预览。
const memory = new Map()
let volatile = false
function readExample(key) {
  if (volatile) return memory.get(key)
  try { return JSON.parse(localStorage.getItem(key)) } catch { return memory.get(key) }
}
function writeExample(key, value) {
  memory.set(key, value)
  if (!volatile) {
    try { localStorage.setItem(key, JSON.stringify(value)) } catch { volatile = true }
  }
}

function issueExample(id, mode = 'valid', days = defaultInvitationDays) {
  const now = Date.now()
  return {
    recipient: mode === 'mismatch' ? accounts.find(a => a.id !== id).id : id,
    issuedAt: now,
    expiresAt: mode === 'expired' ? now - 1 : now + days * 86400000,
    status: ['cancelled','used','none'].includes(mode) ? mode : 'valid'
  }
}
function initialMembership() {
  return {
    active: null,
    lin: { member: true, revoked: false, invite: null },
    zhou: { member: false, revoked: false, invite: issueExample('zhou') }
  }
}
function loadMembership() {
  const saved = readExample(accessKey)
  if (!saved || !accounts.every(({id}) => typeof saved[id]?.member === 'boolean' &&
      typeof saved[id].revoked === 'boolean' && !(saved[id].member && saved[id].revoked))) {
    return initialMembership()
  }
  if (!accounts.some(a => a.id === saved.active)) saved.active = null
  return saved
}
let membership = loadMembership()
function canPractice(id = membership.active) {
  const account = membership[id]
  return account?.member === true && !account.revoked
}
function canAdmin(id = membership.active) {
  return canPractice(id) && membership[id].admin === true
}
// 预览工具只改当前学员的角色。撤销资格与重新加入均重建记录，不继承角色。
function setAdminExample(enabled) {
  const latest = loadMembership()
  const id = membership.active
  if (!id || id !== latest.active || !latest[id].member || latest[id].revoked) return false
  membership = latest
  membership[id].admin = enabled
  saveMembership()
  return true
}
function invitationFor(id, now = Date.now()) {
  const invite = membership[id]?.invite
  if (!invite || !Number.isFinite(new Date(invite.expiresAt).valueOf())) return {status:'none'}
  if (invite.status !== 'valid') return invite
  if (invite.recipient !== id) return {...invite, status:'mismatch'}
  if (!(invite.expiresAt > now)) return {...invite, status:'expired'}
  return invite
}
function saveMembership() {
  writeExample(accessKey, membership)
}
function issueForCurrent(mode, days = defaultInvitationDays) {
  if (!membership.active || canPractice()) return
  membership[membership.active].invite = issueExample(membership.active, mode, days)
  saveMembership()
}
function revokeCurrent() {
  if (!canPractice()) return
  membership[membership.active] = { member:false, revoked:true, invite:null }
  saveMembership()
}
function redeemExample(id, shown) {
  // 在确认时重新读取，过期、被替换或已核销的邀请不再可用。
  membership = loadMembership()
  if (membership.active !== id || canPractice()) return false
  const invite = invitationFor(id)
  if (invite.status !== 'valid' || invite.issuedAt !== shown.issuedAt) return false
  membership[id] = { member:true, revoked:false, invite:{...invite, status:'used'} }
  saveMembership()
  return true
}

function resetExamples() {
  for (const {id} of accounts) {
    const key = practiceKey(id)
    const previous = readExample(key)
    writeExample(key, {reset:(Number(previous?.reset) || 0)+1})
  }
  membership = initialMembership()
  saveMembership()
}
