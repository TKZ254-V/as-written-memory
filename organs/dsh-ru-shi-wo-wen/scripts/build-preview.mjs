#!/usr/bin/env node
/**
 * 构建独立预览页：design/如是我闻-界面预览.html（单文件，内联 JS / CSS，无外部请求）。
 * 预览页模拟一个 DSH 会话并真实渲染插件 Dock 组件；仅用于演示与界面走查。
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))

const result = await build({
	entryPoints: [join(root, 'client', 'src', 'mock', 'preview.tsx')],
	bundle: true,
	write: false,
	format: 'iife',
	target: ['es2020'],
	jsx: 'automatic',
	loader: { '.css': 'text' },
	minify: true,
	define: {
		'process.env.NODE_ENV': '"production"',
		__RU_SHI_WO_WEN_VERSION__: JSON.stringify(String(pkg.version)),
	},
	logLevel: 'warning',
})

const js = result.outputFiles[0].text
const pluginCss = readFileSync(join(root, 'client', 'src', 'styles.css'), 'utf8')
const previewCss = readFileSync(join(root, 'client', 'src', 'mock', 'preview.css'), 'utf8')

const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>如是我闻 · 界面预览（dsh-ru-shi-wo-wen ${pkg.version}）</title>
<style>
${previewCss}
${pluginCss}
</style>
</head>
<body>
<div id="root"></div>
<script>
${js.replace(/<\/script/gi, '<\\/script')}
</script>
</body>
</html>
`

mkdirSync(join(root, 'design'), { recursive: true })
const out = join(root, 'design', '如是我闻-界面预览.html')
writeFileSync(out, html, 'utf8')
console.log('built', out, (html.length / 1024).toFixed(1) + ' KB')