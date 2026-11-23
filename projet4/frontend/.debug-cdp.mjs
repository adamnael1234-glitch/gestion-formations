const targets = await (await fetch('http://127.0.0.1:9222/json/list')).json()
const page = targets.find(target => target.type === 'page' && target.url === 'about:blank')
if (!page) throw new Error('Debug page not found')

const socket = new WebSocket(page.webSocketDebuggerUrl)
const pending = new Map()
const events = []
let nextId = 0

socket.addEventListener('message', event => {
  const message = JSON.parse(event.data)
  if (message.id) {
    const task = pending.get(message.id)
    if (task) {
      pending.delete(message.id)
      if (message.error) task.reject(message.error)
      else task.resolve(message.result)
    }
    return
  }

  const params = message.params || {}
  if (message.method === 'Runtime.exceptionThrown') {
    const details = params.exceptionDetails || {}
    events.push({ type: 'exception', text: details.text, exception: details.exception?.description, stack: details.stackTrace?.callFrames?.slice(0, 3) })
  } else if (message.method === 'Runtime.consoleAPICalled') {
    events.push({ type: `console.${params.type}`, args: (params.args || []).map(arg => arg.value ?? arg.description) })
  } else if (message.method === 'Network.loadingFailed') {
    events.push({ type: 'network-failed', url: params.request?.url, error: params.errorText })
  } else if (message.method === 'Network.responseReceived' && params.response.status >= 400) {
    events.push({ type: 'http-error', status: params.response.status, url: params.response.url })
  }
})

await new Promise((resolve, reject) => {
  socket.addEventListener('open', resolve, { once: true })
  socket.addEventListener('error', reject, { once: true })
})

function send(method, params = {}) {
  const id = ++nextId
  socket.send(JSON.stringify({ id, method, params }))
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }))
}

await send('Runtime.enable')
await send('Log.enable')
await send('Network.enable')
await send('Page.enable')
await send('Page.navigate', { url: 'http://127.0.0.1:5173/' })
await new Promise(resolve => setTimeout(resolve, 7000))

const state = await send('Runtime.evaluate', {
  expression: "JSON.stringify({url:location.href, readyState:document.readyState, rootText:document.querySelector('#root')?.innerText, rootHtml:document.querySelector('#root')?.innerHTML.slice(0,1800), bodyText:document.body.innerText.slice(0,1800)})",
  returnByValue: true,
})
console.log(JSON.stringify({ state: JSON.parse(state.result.value), events }, null, 2))
socket.close()
