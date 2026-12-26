#!/usr/bin/env node
/**
 * 构建 DSH 浏览器端插件包：lib/client.js
 *
 * 产物与 DSH 仓库同形：一个注册到 window.__ModuleLoader__ 的工厂，
 * 外部模块（react / react-dom / cordis / dsh-client-*）走宿主的模块表，
 * 不打进包里。
 * @module
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const entry = join(root, 'client', 'src', 'client.tsx')
const outFile = join(root, 'lib', 'client.js')

/** 宿主模块表提供的基线外部模块。 */
const EXTERNALS = [
	'react',
	'react/jsx-runtime',
	'react-dom',
	'react-dom/client',
	'@deepseek-ai/cordis',
	'@deepseek-ai/dsh-client-ui-slots',
	'@deepseek-ai/dsh-client-ui-primitives',
	'@deepseek-ai/dsh-client-store',
	'@deepseek-ai/dsh-client-ui-dockkit',
]

const result = await build({
	entryPoints: [entry],
	bundle: true,
	write: false,
	format: 'cjs',
	target: ['es2020'],
	jsx: 'automatic',
	external: EXTERNALS,
	loader: { '.css': 'text' },
	define: {
		'process.env.NODE_ENV': '"production"',
		__RU_SHI_WO_WEN_VERSION__: JSON.stringify(String(pkg.version)),
	},
	logLevel: 'warning',
})

const body = (result.outputFiles.find((f) => f.path.endsWith('.js')) ?? result.outputFiles[0])?.text ?? ''

const bundle = `/*
 * dsh-ru-shi-wo-wen —— DSH 客户端语音插件（自动生成，勿手改）
 *
 * 来源：client/src/**。改完源码跑 npm run build:client。
 * 外部模块走宿主模块表：${EXTERNALS.join(', ')}
 */
;(function () {
	'use strict'
	if (typeof window === 'undefined') return
	var loader = window.__ModuleLoader__
	if (!loader || typeof loader.load !== 'function') {
		console.error('dsh-ru-shi-wo-wen: window.__ModuleLoader__ 不可用，客户端插件未注册')
		return
	}
	loader.load({
		id: '${pkg.name}',
		factory: function (require) {
			var module = { exports: {} }
			var exports = module.exports
;(function () {
${body}
})()
			return module.exports
		},
	})
})()
`

writeFileSync(outFile, bundle, 'utf8')
console.log('built', outFile, (bundle.length / 1024).toFixed(1) + ' KB')