// Defensores do Castelo de Areia — Teste de fumaça no navegador (Etapa 1 + 2).
// Serve uma página com <iframe> carregando o app (dist/index.html) no Chrome
// headless e verifica, via beacon, que a ArenaScene renderizou o grid/castelo
// sem erro (window.__dca_arena_ready === true + canvas em #arena-host).
// Executar: node tests/smoke-runner.mjs

import { execSync, spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'

const CWD = process.cwd()
const DIST = join(CWD, 'dist')
const PORT = 8765
const CHROME_EXE = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'

let chromeProc
let server
let userDataDir
let reportResult = null

function smokePageHtml(serverPort) {
  return `<!doctype html>
<html><head><meta charset="utf-8"><title>DCA Smoke</title></head>
<body>
<iframe id="app" src="http://localhost:${serverPort}/index.html" style="width:720px;height:840px;border:none;background:#bde0fe"></iframe>
<script>
(function(){
  const PORT = ${serverPort};
  const iframe = document.getElementById('app');
  let reported = false;
  const start = Date.now();
  function report(ok, diag){
    if(reported) return;
    reported = true;
    try {
      fetch('http://localhost:'+PORT + '/__report', {
        method:'POST', headers:{'Content-Type':'application/json'},
        body: JSON.stringify({ok, diag})
      }).catch(()=>{});
    } catch(e){}
  }
  function check(){
    try {
      const cd = (iframe.contentDocument || iframe.contentWindow.document);
      const ah = cd.querySelector('#arena-host');
      const canvas = cd.querySelector('#arena-host canvas');
      const ready = iframe.contentWindow.__dca_arena_ready === true;
      if (ready && canvas && canvas.width > 0) {
        report(true, {ready:true, canvas:true, width:canvas.width, height:canvas.height, readyState: cd.readyState});
      } else if (Date.now() - start > 15000) {
        report(false, {ready:!!ready, canvas:!!canvas, readyState: cd && cd.readyState, hasArenaHost:!!ah, title: cd.title});
      } else {
        setTimeout(check, 200);
      }
    } catch(e){
      if (Date.now() - start > 15000) report(false, {error: String(e)});
      else setTimeout(check, 200);
    }
  }
  iframe.onload = () => setTimeout(check, 500);
  setTimeout(check, 500);
})();
</script>
</body></html>`;
}

async function main() {
  let failures = []

  // 1. Build de produção
  console.log('>> build de produção...')
  try {
    execSync('npm run build', { stdio: 'pipe', cwd: CWD })
  } catch (e) {
    failures.push('build falhou: ' + (e.stderr ? e.stderr.toString().slice(0, 300) : e.message))
    report(failures)
    return
  }

  // 2. Servidor estático para dist/ + rota __report + rota smoke-page
  server = createServer(async (req, res) => {
    try {
      const url = req.url.split('?')[0]
      if (url === '/__report' && req.method === 'POST') {
        let body = ''
        for await (const chunk of req) body += chunk
        try { reportResult = JSON.parse(body) } catch (e) { reportResult = { ok: false, body } }
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ status: 'ok' }))
        return
      }
      if (url === '/smoke-page.html') {
        res.writeHead(200, { 'Content-Type': 'text/html' })
        res.end(smokePageHtml(PORT))
        return
      }
      const filePath = join(DIST, url === '/' ? 'index.html' : url.slice(1))
      const body = await readFile(filePath)
      const ext = filePath.split('.').pop()
      const types = { html: 'text/html', js: 'application/javascript', css: 'text/css', webp: 'image/webp', m4a: 'audio/mp4', mp3: 'audio/mpeg', svg: 'image/svg+xml', json: 'application/json' }
      res.writeHead(200, { 'Content-Type': types[ext] || 'application/octet-stream' })
      res.end(body)
    } catch (e) {
      res.writeHead(404)
      res.end('not found')
    }
  })
  await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve))
  console.log(`>> servidor estático em http://127.0.0.1:${PORT}/`)

  // 3. Chrome headless (sem CDP necessário — a página reporta via beacon)
  userDataDir = await mkdtemp(join(tmpdir(), 'dca-chrome-'))
  const chromeFlags = [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--disable-software-rasterizer',
    '--disable-dev-shm-usage',
    '--window-size=720,840',
    `http://127.0.0.1:${PORT}/smoke-page.html`,
  ]
  chromeProc = spawn(CHROME_EXE, chromeFlags, { stdio: 'ignore' })
  console.log('>> Chrome headless iniciado...')

  // 4. Aguardar beacon (max 20s)
  const start = Date.now()
  while (Date.now() - start < 20000) {
    if (reportResult) break
    await new Promise((res) => setTimeout(res, 300))
  }

  cleanup()

  if (!reportResult) {
    console.log('FAIL: teste de fumaça no navegador — nenhum beacon recebido (Chrome não relatou resultado)')
    process.exit(1)
    return
  }
  if (reportResult.ok) {
    console.log('PASS: teste de fumaça no navegador — ' + JSON.stringify(reportResult.diag || {}))
    process.exit(0)
  } else {
    console.log('FAIL: teste de fumaça no navegador — ' + JSON.stringify(reportResult.diag || {}))
    process.exit(1)
  }
}

function cleanup() {
  try {
    if (chromeProc) chromeProc.kill('SIGKILL')
  } catch (e) { /* ignore */ }
  try {
    if (server) server.close()
  } catch (e) { /* ignore */ }
  try {
    if (userDataDir) rm(userDataDir, { recursive: true, force: true })
  } catch (e) { /* ignore */ }
}

function report(failures) {
  cleanup()
  console.log('FAIL: teste de fumaça no navegador')
  for (const f of failures) console.log(' -', f)
  process.exit(1)
}

main().catch((err) => {
  cleanup()
  console.error('ERRO no runner:', err)
  process.exit(1)
})
