#!/usr/bin/env node
/**
 * 构建独立预览页：design/如我所书-UI原型.html
 *
 * 产物是零依赖的单文件页面：样式内联、脚本内联、示例数据内联，
 * 双击就能在浏览器里打开；被本机回环桥托管时，同一份文件会换成真实数据。
 * @module
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const entry = join(root, 'client', 'src', 'preview.tsx')
const cssFile = join(root, 'client', 'src', 'styles.css')
const outFile = join(root, 'design', '如我所书-UI原型.html')

const result = await build({
	entryPoints: [entry],
	bundle: true,
	write: false,
	format: 'iife',
	target: ['es2020'],
	jsx: 'automatic',
	loader: { '.css': 'text' },
	define: { 'process.env.NODE_ENV': '"production"', __RU_WO_VERSION__: JSON.stringify(String(pkg.version)) },
	logLevel: 'warning',
})

const js = (result.outputFiles.find((f) => f.path.endsWith('.js')) ?? result.outputFiles[0])?.text ?? ''
const css = readFileSync(cssFile, 'utf8')

const boot = '<script type="application/json" id="ru-wo-su-shu-boot">{"mode":"mock","api":"/api","token":""}</script>'

// 首屏前先按记住的主题写好 <html data-theme>，避免浅色用户先闪一下深色。
const themeBoot = `<script>try{var t=localStorage.getItem("ru-wo-su-shu:theme");t=t==="light"?"light":"dark";document.documentElement.dataset.theme=t;document.documentElement.style.colorScheme=t}catch(e){document.documentElement.dataset.theme="dark"}</script>`

const html = `<!doctype html>
<html lang="zh-CN" data-canvas-width="1440" data-canvas-height="900">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>如我所书 · 插件 UI</title>
${themeBoot}
<style>
${css}
</style>
</head>
<body>
<div id="root"></div>
${boot}
<script>
${js}
</script>
</body>
</html>
`

writeFileSync(outFile, html, 'utf8')
console.log('built', outFile, (html.length / 1024).toFixed(1) + ' KB')
