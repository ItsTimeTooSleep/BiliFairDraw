import { t } from './ui'
export async function challenge(site: string, action: string): Promise<string> {
  const sitekey = import.meta.env.VITE_TURNSTILE_SITE_KEY
  if (!sitekey) return ''
  const modal = document.createElement('dialog')
  const frame = document.createElement('iframe')
  frame.title = t('人机验证', 'Verify you are human')
  frame.style.cssText = 'width:min(320px,76vw);height:95px;border:none'
  const cancel = document.createElement('button')
  cancel.textContent = t('取消', 'Cancel')
  modal.append(frame, cancel)
  document.body.append(modal)
  const params = new URLSearchParams({
    action,
    sitekey,
    parent: location.origin,
  })
  frame.src = site + '/turnstile.html#' + params
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => finish(''), 90000)
    function finish(token: string) {
      window.removeEventListener('message', receive)
      clearTimeout(timer)
      modal.close()
      modal.remove()
      if (token) resolve(token)
      else reject(Error('challenge'))
    }
    function receive(ev: MessageEvent) {
      if (
        ev.origin === site &&
        ev.source === frame.contentWindow &&
        ev.data?.type === 'bfd-verified' &&
        typeof ev.data.token === 'string'
      )
        finish(ev.data.token)
    }
    window.addEventListener('message', receive)
    cancel.onclick = () => finish('')
    modal.oncancel = () => finish('')
    modal.showModal()
  })
}
