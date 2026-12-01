import { spawn } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

const clockWarning = 'THREE.Clock: This module has been deprecated. Please use THREE.Timer instead.'

export function recordConsole(level, message, warnings, errors) {
  if (level === 'warning') {
    warnings.push(message)
    if (message === clockWarning) return
  }
  errors.push(message)
}

export async function launch() {
  const profile = await mkdtemp(join(tmpdir(), 'bench-chrome-'))
  const chrome = spawn(process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
    '--headless=new', '--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check',
    '--disable-background-networking', '--user-data-dir=' + profile, 'about:blank',
  ], { stdio: 'ignore' })
  const closed = new Promise(resolve => chrome.once('exit', resolve))
  let error
  chrome.on('error', cause => { error = cause })
  try {
    let port
    for (let i = 0; i < 200 && !port; i++) {
      if (error || chrome.exitCode !== null) throw error || Error('Chrome exited')
      port = await readFile(join(profile, 'DevToolsActivePort'), 'utf8').then(s => s.split('\n')[0], () => null)
      if (!port) await delay(50)
    }
    const tabs = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json()
    const tab = tabs.find(t => t.type === 'page')
    const ws = new WebSocket(tab.webSocketDebuggerUrl)
    await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject })
    const pending = new Map(), errors = [], warnings = []
    let seq = 0
    ws.onmessage = ({ data }) => {
      const { id, result, error, method, params } = JSON.parse(data)
      if (id) {
        const call = pending.get(id)
        pending.delete(id)
        if (error) call.reject(Error(error.message))
        else call.resolve(result)
      } else if (method === 'Runtime.exceptionThrown') errors.push(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text)
      else if (method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(params.type)) {
        const message = params.args.map(a => a.value ?? a.description).join(' ')
        recordConsole(params.type, message, warnings, errors)
      }
      else if (method === 'Log.entryAdded' && ['error', 'warning'].includes(params.entry.level)) {
        recordConsole(params.entry.level, params.entry.text, warnings, errors)
      }
    }
    const send = (method, params = {}) => new Promise((resolve, reject) => {
      pending.set(++seq, { resolve, reject })
      ws.send(JSON.stringify({ id: seq, method, params }))
    })
    async function evaluate(expression) {
      const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
      if (exceptionDetails) throw Error(exceptionDetails.exception?.description ?? exceptionDetails.text)
      return result.value
    }
    for (const domain of ['Page', 'Network', 'Runtime', 'Log']) await send(domain + '.enable')
    return { send, evaluate, errors, warnings, close: async () => {
      ws.close()
      chrome.kill()
      await closed
      await rm(profile, { recursive: true, force: true, maxRetries: 5 })
    } }
  } catch (cause) {
    chrome.kill()
    await rm(profile, { recursive: true, force: true })
    throw cause
  }
}
