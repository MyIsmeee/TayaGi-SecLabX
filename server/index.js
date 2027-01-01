import { createServer } from 'node:http'
import { mkdirSync, readFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { openPractice } from './practice.js'

const assets = new Map([
  ['/', 'index.html', 'text/html'], ['/app.js', 'app.js', 'text/javascript'],
  ['/style.css', 'style.css', 'text/css'], ['/folder.svg', 'folder.svg', 'image/svg+xml']
].map(([route, file, type]) => [route, { type, body: readFileSync(new URL('../web/' + file, import.meta.url)) }]))

export function makeServer(practice) {
  const learner = 'local-demo'
  return createServer(async (req, res) => {
    const origin = 'http://127.0.0.1:' + req.socket.localPort
    function send(code, value) {
      res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' })
      res.end(JSON.stringify(value))
    }
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Content-Security-Policy', "default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'")
    if ('http://' + req.headers.host !== origin || (req.headers.origin && req.headers.origin !== origin)) {
      return send(403, { error: '仅限本机访问' })
    }
    try {
      if (req.method === 'GET') {
        const asset = assets.get(req.url)
        if (asset) {
          res.writeHead(200, { 'Content-Type': asset.type + '; charset=utf-8' })
          return res.end(asset.body)
        }
        if (req.url === '/api/practice') return send(200, practice.overview(learner))
      }
      if (req.method !== 'POST' || !['/api/attempts', '/api/favorite'].includes(req.url)) {
        return send(404, { error: '内容不存在' })
      }
      if (req.headers['content-type'] !== 'application/json') return send(415, { error: '需要 JSON' })
      let text = ''
      req.setEncoding('utf8')
      for await (const part of req) {
        text += part
        if (text.length > 4096) return send(413, { error: '输入过长' })
      }
      const body = JSON.parse(text)
      const status = req.url === '/api/attempts'
        ? practice.submit(learner, body?.caseId, body?.questionId, body?.answer)
        : practice.favorite(learner, body?.caseId, body?.value)
      if (status === 'invalid') return send(400, { error: '请检查题目和输入内容' })
      send(200, { status, ...practice.overview(learner) })
    } catch (error) {
      if (error instanceof SyntaxError) return send(400, { error: '格式错误' })
      send(500, { error: '读取练习记录失败' })
    }
  })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dir = new URL('../data/', import.meta.url)
  mkdirSync(dir, { recursive: true })
  const practice = openPractice(fileURLToPath(new URL('practice.sqlite', dir)))
  const server = makeServer(practice)
  server.on('close', practice.close)
  server.listen(Number(process.env.PORT ?? 4173), '127.0.0.1', () => {
    console.log('SecLabX 本地练习 http://127.0.0.1:' + server.address().port)
  })
}
