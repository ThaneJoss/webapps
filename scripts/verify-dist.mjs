import { readdir, readFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { gzipSync } from 'node:zlib'

const distDirectory = new URL('../dist/', import.meta.url)

const assert = (condition, message) => {
  if (!condition) {
    throw new Error(message)
  }
}

const readDistFile = (file) => readFile(new URL(file, distDirectory), 'utf8')

const [indexHtml, contactHtml, notFoundHtml, sitemap, robots] = await Promise.all([
  readDistFile('index.html'),
  readDistFile('contact.html'),
  readDistFile('404.html'),
  readDistFile('sitemap.xml'),
  readDistFile('robots.txt')
])

const vercelConfig = JSON.parse(
  await readFile(new URL('../vercel.json', import.meta.url), 'utf8')
)
const headerLines = (await readDistFile('_headers')).trim().split(/\r?\n/)
assert(headerLines.shift() === '/*', 'Cloudflare 安全响应头必须匹配所有路径。')
const cloudflareHeaders = headerLines.map((line) => {
  const match = line.match(/^\s+([^:]+):\s*(.+)$/)
  assert(match, `Cloudflare 响应头格式不正确：${line}`)
  return [match[1], match[2]]
})

const pages = [
  ['index.html', indexHtml],
  ['contact.html', contactHtml],
  ['404.html', notFoundHtml]
]

assert(indexHtml.includes('data-page-ready="home"'), '首页缺少静态渲染的语义内容。')
assert(contactHtml.includes('data-page-ready="contact"'), '联系页缺少静态渲染的语义内容。')
assert(notFoundHtml.includes('data-page-ready="not-found"'), '404 页面缺少静态渲染的语义内容。')

assert(indexHtml.includes('<title>应用与开源项目 | Thane Joss</title>'), '首页 title 不正确。')
assert(contactHtml.includes('<title>联系 | Thane Joss</title>'), '联系页 title 不正确。')
assert(notFoundHtml.includes('<title>页面未找到 | Thane Joss</title>'), '404 title 不正确。')
assert(indexHtml.includes('href="https://thanejoss.com/"'), '首页 canonical 缺失。')
assert(contactHtml.includes('href="https://thanejoss.com/contact"'), '联系页 canonical 缺失。')
assert(!/rel=["']canonical["']/i.test(notFoundHtml), '404 不应包含 canonical。')
assert(/name=["']robots["'] content=["']noindex, nofollow["']/i.test(notFoundHtml), '404 缺少 noindex。')

assert(sitemap.includes('<loc>https://thanejoss.com/</loc>'), 'sitemap 缺少首页。')
assert(sitemap.includes('<loc>https://thanejoss.com/contact</loc>'), 'sitemap 缺少联系页。')
assert(!sitemap.toLowerCase().includes('404'), 'sitemap 不得包含 404。')
assert(robots.includes('Sitemap: https://thanejoss.com/sitemap.xml'), 'robots.txt 缺少 sitemap 地址。')

const expectedExternalAppUrls = [
  'https://cast.thanejoss.com',
  'https://github.com/ThaneJoss/ccfa',
  'https://title2doi.thanejoss.com',
  'https://cf-speed-test.thanejoss.com',
  'https://file.thanejoss.com',
  'https://chat.thanejoss.com',
  'https://cloudflare.thanejoss.com',
  'https://t3.thanejoss.com',
  'https://codex.thanejoss.com',
  'https://uptime.thanejoss.com',
  'https://portainer.thanejoss.com',
  'https://ssh.thanejoss.com',
  'https://vnc.thanejoss.com',
  'https://card.thanejoss.com',
  'https://fast.thanejoss.com',
  'https://bgp.thanejoss.com',
  'https://epub.thanejoss.com',
  'https://dify.thanejoss.com',
  'https://flow.thanejoss.com',
  'https://manifold.thanejoss.com'
]

for (const url of expectedExternalAppUrls) {
  assert(indexHtml.includes(`href="${url}"`), `首页缺少已核实应用或项目链接：${url}`)
}

assert(!indexHtml.includes('https://ha.thanejoss.com'), '首页不应展示 Home Assistant。')

const vercelHeaders = new Map(
  (vercelConfig.headers?.[0]?.headers ?? []).map(({ key, value }) => [key, value])
)
const configuredHeaders = new Map(cloudflareHeaders)
const requiredHeaderNames = [
  'Content-Security-Policy',
  'Referrer-Policy',
  'Permissions-Policy',
  'X-Content-Type-Options',
  'X-Frame-Options',
  'Cross-Origin-Opener-Policy'
]

for (const headerName of requiredHeaderNames) {
  assert(configuredHeaders.has(headerName), `dist/_headers 缺少 ${headerName}。`)
  assert(
    configuredHeaders.get(headerName) === vercelHeaders.get(headerName),
    `Cloudflare 与 Vercel 的 ${headerName} 不一致。`
  )
}

const contentSecurityPolicy = configuredHeaders.get('Content-Security-Policy') ?? ''
assert(contentSecurityPolicy.includes("default-src 'self'"), 'CSP 缺少 default-src self。')
assert(contentSecurityPolicy.includes("frame-ancestors 'none'"), 'CSP 缺少 frame-ancestors 限制。')
assert(!contentSecurityPolicy.includes("'unsafe-inline'"), 'CSP 不应允许 unsafe-inline。')
assert(
  cloudflareHeaders.every(([name]) => name.toLowerCase() !== 'strict-transport-security'),
  'Cloudflare 静态资源不得覆盖全局 HSTS 设置。'
)
assert(
  (vercelConfig.headers ?? []).every(({ headers = [] }) => (
    headers.every(({ key }) => key.toLowerCase() !== 'strict-transport-security')
  )),
  'Vercel 配置不得覆盖全局 HSTS 设置。'
)

for (const [file, html] of pages) {
  assert(/<link\b[^>]*rel=["']stylesheet["'][^>]*>/i.test(html), `${file} 缺少外链样式表。`)
  assert(!/<style\b/i.test(html), `${file} 意外内联了样式表。`)

  const scriptTags = html.match(/<script\b[^>]*>[\s\S]*?<\/script>/gi) ?? []

  for (const script of scriptTags) {
    assert(/\ssrc=/i.test(script), `${file} 包含不符合 CSP 的内联脚本。`)

    if (/\btype=["']module["']/i.test(script)) {
      const dataAttributeIndex = script.search(/\bdata-cfasync=["']false["']/i)
      const sourceIndex = script.search(/\bsrc=/i)
      assert(dataAttributeIndex >= 0 && dataAttributeIndex < sourceIndex, `${file} 的模块脚本没有正确排除 Rocket Loader。`)
    }
  }

  const internalAnchorPaths = [...html.matchAll(/<a\b[^>]*href=["'](\/[^"'#?]*)/gi)]
    .map((match) => match[1].replace(/\/$/, '') || '/')
  const allowedInternalPaths = new Set(['/', '/contact'])

  for (const path of internalAnchorPaths) {
    assert(allowedInternalPaths.has(path), `${file} 包含未实现的内部链接：${path}`)
  }
}

const assetDirectory = new URL('assets/', distDirectory)
const assets = await readdir(assetDirectory)
const measuredAssets = assets.filter((file) => /\.(?:css|js)$/.test(file))
let totalGzipBytes = 0

for (const asset of measuredAssets) {
  const content = await readFile(join(assetDirectory.pathname, asset))
  const gzipBytes = gzipSync(content).byteLength
  totalGzipBytes += gzipBytes

  const perAssetBudget = asset.endsWith('.css') ? 50_000 : 120_000
  assert(gzipBytes <= perAssetBudget, `${basename(asset)} 超出单文件 gzip 预算。`)
}

assert(totalGzipBytes <= 220_000, '首版静态资源总 gzip 体积超出 220 KB 预算。')
console.log(`构建产物验证通过：${measuredAssets.length} 个 CSS/JS 资源，gzip 合计 ${totalGzipBytes} 字节。`)
