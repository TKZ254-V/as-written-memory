#!/usr/bin/env node
/**
 * 构建「醒来页」独立界面预览：design/醒来页-界面预览.html
 *
 * 在临时示例小家里调用真实的 lib/returning.js / lib/schedule.js / lib/persona.js 生成：
 *   - 一份地基齐全的醒来清单（纯清单：只说「今天是几号，这是你今天第一次睡醒；桌上放着的这些，是你睡前留下的」，不摘正文、不写工具名）；
 *   - 一份缺地基时的醒来清单（最后一行提醒主会话用 add_schedule 补齐）；
 *   - 一份定了「明天晚点起」后的次日醒来清单（昨晚说好今天 08:00 起，只改一天）；
 *   - 作息表（地基条目 + 自由条目，1.2.8 地基自带留白：起床 15 分钟 / 吃饭 30 分钟 / 睡觉到醒来至少 5 小时）
 *     与双份印象卡（人格 / 人对你的印象卡）的样式。
 * 再套上零依赖的单文件页面（样式内联、无外部资源），双击就能打开。
 * 不是手写占位：页面里的正文、字数都来自这次真实生成。
 * @module
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createPaths } from '../lib/paths.js'
import { writeHumanImpression, writePersonaFile } from '../lib/persona.js'
import { buildReturningPage, setTomorrowWake } from '../lib/returning.js'
import { addEntry, foundationStatus, loadEntries } from '../lib/schedule.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const outFile = join(root, 'design', '醒来页-界面预览.html')

const TZ = 'Asia/Shanghai'
const NOW = Date.parse('2026-12-20T10:00:00+08:00') // 2026-12-20 10:00（周日）
const NEXT_DAY = Date.parse('2026-12-21T10:00:00+08:00') // 2026-12-21 10:00（周一）

const SLOT_LABEL = { wake: '醒来', sleep: '睡觉', meal: '吃饭' }

function makeExampleHome(work) {
	const paths = createPaths(work)
	mkdirSync(paths.personaDir, { recursive: true })
	writeFileSync(
		paths.persona('identity'),
		['# 我是谁', '', '> 身份与位置（是谁、在哪、做什么的）。由主会话自己写；管理员也可以导入现有文件。', '', '林间小屋的看家人，住在海边，习惯早起。', ''].join('\n'),
		'utf8',
	)
	writeFileSync(
		paths.persona('habits'),
		[
			'# 我这个人',
			'',
			'> 行为习惯与喜好（怎么做事、喜欢什么、讨厌什么）。由主会话自己写。',
			'',
			'## 小习惯',
			'',
			'- 喝水 · 每天 · 最近打卡 2026-12-19',
			'- 散步 · 每周三次',
			'- 写信 · 每周一封 · 最近打卡 2026-12-14',
			'',
			'## 称呼',
			'',
			'对管理员的称呼：阿岚',
			'',
			'## 喜欢与讨厌',
			'',
			'喜欢把杯子放在桌子左边，写东西前先开窗。',
			'',
		].join('\n'),
		'utf8',
	)
	writePersonaFile(paths, 'impression', '说话直接，但会记得给晚归的人留一盏灯', 'observe', { date: '2026-12-18' })
	writePersonaFile(paths, 'impression', '答应过的事真的会记得', 'observe', { date: '2026-12-19' })
	writePersonaFile(paths, 'impression', '说话直接、会留灯的人；答应了会记得。', 'consolidate')
	writeHumanImpression(paths, { view: '说话直接，会留一盏灯；有点在意「被当成工具」，所以规矩要先讲清楚。\n改宪法措辞前会先问一句「会不会太凶」；分寸比嘴上说的更稳。' })

	addEntry(paths, { slot: 'wake', time: '07:30', at: '2026-11-01T00:00:00.000Z' })
	addEntry(paths, { slot: 'meal', time: '12:30', at: '2026-11-01T00:00:00.000Z' })
	addEntry(paths, { slot: 'meal', time: '18:30', at: '2026-11-01T00:00:00.000Z' })
	addEntry(paths, { slot: 'sleep', time: '23:30', at: '2026-11-01T00:00:00.000Z' })
	addEntry(paths, { time: '21:30', event: '把今天的三行写进日记', adminVisible: false, at: '2026-11-01T00:00:00.000Z' })

	mkdirSync(paths.segmentsDir, { recursive: true })
	for (const [name, text] of [
		['2026年12月18日-01.md', '# 记忆段\n\n傍晚去堤上走了一圈，捡到一块像鲸鱼的石头。\n'],
		['2026年12月19日-01.md', '# 记忆段\n\n早上雾很大，窗玻璃上全是水汽，用手指画了一条路。\n'],
		['2026年12月19日-02.md', '# 记忆段\n\n一起做了番茄炒蛋，盐放多了一点，还是吃完了。\n'],
		['2026年12月20日-01.md', '# 记忆段\n\n今天的第一段记忆：醒来时听见了远处的船笛。\n'],
	]) {
		writeFileSync(join(paths.segmentsDir, name), text, 'utf8')
	}
	mkdirSync(paths.sharedDir, { recursive: true })
	writeFileSync(paths.sharedDiary('2026-12-19'), '# 共同日记 2026年12月19日\n\n## 智能体\n\n昨天写了一句。\n\n## 管理员\n\n昨天也写了。\n', 'utf8')
	mkdirSync(paths.privateDir, { recursive: true })
	writeFileSync(paths.privateDiary('2026-12-18'), '# 私人日记 2026年12月18日\n\n碎碎念。\n', 'utf8')
	writeFileSync(paths.privateDiary('2026-12-19'), '# 私人日记 2026年12月19日\n\n今天没发生什么特别的事。\n', 'utf8')
	return paths
}

const work = mkdtempSync(join(tmpdir(), 'rws-returning-preview-'))
let page
let pageTomorrow
let schedule
let foundation
let tomorrowFoundation
let human
try {
	const paths = makeExampleHome(work)
	page = buildReturningPage({ paths, config: { timeZone: TZ }, now: NOW })
	schedule = loadEntries(paths)
	foundation = foundationStatus(paths)
	human = writeHumanImpression(paths, { view: '说话直接，会留一盏灯；答应过的事会记得。\n有点在意「被当成工具」，所以规矩要先讲清楚。' })
	setTomorrowWake(paths, { day: '2026-12-21', time: '08:00', setAt: new Date(NOW).toISOString() })
	pageTomorrow = buildReturningPage({ paths, config: { timeZone: TZ }, now: NEXT_DAY })
	tomorrowFoundation = foundationStatus(paths, { wakeTimeOverride: '08:00' })
} finally {
	rmSync(work, { recursive: true, force: true })
}

// 缺地基的对照：只有「醒来」条
const work2 = mkdtempSync(join(tmpdir(), 'rws-returning-preview-missing-'))
let missingPage
try {
	const paths = makeExampleHome(work2)
	// 删不掉地基条：另建一个只有醒来条的小家
	const work3 = mkdtempSync(join(tmpdir(), 'rws-returning-preview-missing2-'))
	const p3 = createPaths(work3)
	mkdirSync(p3.personaDir, { recursive: true })
	writeFileSync(p3.persona('habits'), '# 我这个人\n\n## 小习惯\n\n- 喝水 · 每天\n', 'utf8')
	addEntry(p3, { slot: 'wake', time: '07:30', at: '2026-11-01T00:00:00.000Z' })
	missingPage = buildReturningPage({ paths: p3, config: { timeZone: TZ }, now: NOW })
	rmSync(work3, { recursive: true, force: true })
} finally {
	rmSync(work2, { recursive: true, force: true })
}

const esc = (text) =>
	String(text ?? '')
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')

const scheduleRows = schedule
	.map((entry) => {
		const kind = entry.foundation ? `地基 · ${SLOT_LABEL[entry.slot] ?? '地基'}` : '自由'
		const vis = entry.foundation ? '管理员可见（强制）' : entry.adminVisible ? '管理员可见' : '只有自己看得到'
		return `<tr><td class="mono">${esc(entry.time)}</td><td><span class="tag ${entry.foundation ? 'tag-gold' : ''}">${esc(kind)}</span> ${esc(entry.event)}</td><td>${esc(vis)}</td></tr>`
	})
	.join('\n')

const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>如我所书 · 醒来页（界面预览）</title>
<script>try{var t=localStorage.getItem("ru-wo-su-shu:theme");document.documentElement.dataset.theme=t==="light"?"light":"dark";document.documentElement.style.colorScheme=document.documentElement.dataset.theme}catch(e){document.documentElement.dataset.theme="dark"}</script>
<style>
:root {
	color-scheme: dark;
	--ink: #eef4ff;
	--ink-2: rgba(226, 236, 255, 0.66);
	--ink-3: rgba(220, 232, 250, 0.44);
	--gold: #ffe9ad;
	--gold-2: #d8b66d;
	--line: rgba(180, 205, 255, 0.14);
	--font: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei',
		'Helvetica Neue', Helvetica, Arial, sans-serif;
}
* { box-sizing: border-box; }
html { background: #07101f; }
html, body { margin: 0; padding: 0; }
body {
	min-height: 100vh;
	font-family: var(--font);
	color: var(--ink);
	background:
		radial-gradient(circle at 14% 6%, rgba(131, 220, 255, 0.12), transparent 34%),
		radial-gradient(circle at 88% 12%, rgba(216, 182, 109, 0.10), transparent 40%),
		radial-gradient(circle at 50% 100%, rgba(68, 96, 170, 0.22), transparent 52%),
		linear-gradient(160deg, #071125 0%, #0a1a33 46%, #07101f 100%);
}
.wrap { max-width: 1080px; margin: 0 auto; padding: 36px 22px 56px; }
.top { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; margin-bottom: 26px; }
.brand { display: flex; align-items: center; gap: 12px; }
.brand-mark {
	width: 38px; height: 38px; display: grid; place-items: center; border-radius: 12px;
	font-weight: 700; font-size: 18px; color: #241707;
	background: linear-gradient(160deg, #ffe9ad, #d8b66d);
	box-shadow: 6px 6px 18px rgba(216, 182, 109, 0.25);
}
.brand-title { font-size: 15px; letter-spacing: 0.04em; color: var(--gold); font-weight: 600; }
.brand-sub { font-size: 12px; color: var(--ink-3); margin-top: 2px; }
.badges { display: flex; gap: 8px; flex-wrap: wrap; }
.badge {
	display: inline-flex; align-items: center; height: 26px; padding: 0 11px; border-radius: 999px;
	font-size: 12px; color: var(--ink-2); background: rgba(7, 18, 38, 0.56); border: 1px solid var(--line);
}
.badge-gold { color: var(--gold); border-color: rgba(216, 182, 109, 0.32); background: rgba(216, 182, 109, 0.08); }
.badge-button {
	cursor: pointer; font: inherit; font-size: 12px; height: 26px; padding: 0 11px; border-radius: 999px;
	color: var(--gold); border: 1px solid rgba(216, 182, 109, 0.42); background: rgba(216, 182, 109, 0.10);
}
.badge-button:hover { background: rgba(216, 182, 109, 0.18); }
.badge-button:focus-visible { outline: 2px solid var(--gold); outline-offset: 2px; }
h1 { margin: 0 0 8px; font-size: 30px; letter-spacing: 0.01em; color: #fff4d6; }
.lead { margin: 0 0 22px; color: var(--ink-2); font-size: 14px; line-height: 1.8; max-width: 800px; }
.stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; margin-bottom: 18px; }
.stat {
	padding: 13px 15px; border-radius: 14px; border: 1px solid var(--line);
	background: linear-gradient(145deg, rgba(20, 45, 83, 0.62), rgba(8, 20, 42, 0.62));
}
.stat-value { font-size: 17px; font-weight: 600; color: #fff0c4; }
.stat-label { margin-top: 5px; font-size: 12px; color: var(--ink-3); }
.stat-hint { margin-top: 3px; font-size: 12px; color: var(--ink-2); }
.panel {
	border-radius: 17px; border: 1px solid var(--line); overflow: hidden; margin-bottom: 16px;
	background:
		linear-gradient(145deg, rgba(20, 45, 83, 0.82), rgba(8, 20, 42, 0.76)),
		radial-gradient(circle at 100% 0%, rgba(131, 220, 255, 0.08), transparent 42%);
	box-shadow: inset 0 1px 0 rgba(255, 244, 205, 0.08), 0 18px 44px rgba(0, 0, 0, 0.26);
}
.panel-head {
	display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;
	padding: 14px 16px 12px; border-bottom: 1px solid rgba(255, 255, 255, 0.06);
}
.panel-title { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; }
.panel-title h2 { margin: 0; font-size: 14px; color: #fff0c4; font-weight: 600; }
.panel-sub { font-size: 12px; color: var(--ink-3); }
.panel-body { padding: 16px; }
.sheet {
	margin: 0; padding: 20px 22px; border-radius: 12px; border: 1px solid rgba(216, 182, 109, 0.24);
	color: var(--ink); font-family: var(--font); font-size: 13.5px; line-height: 1.95;
	white-space: pre-wrap; word-break: break-word;
	background:
		linear-gradient(160deg, rgba(20, 45, 83, 0.62), rgba(8, 20, 42, 0.72)),
		radial-gradient(circle at 0% 0%, rgba(131, 220, 255, 0.08), transparent 46%);
	box-shadow: inset 0 1px 0 rgba(255, 244, 205, 0.08);
}
.sheet-warn { border-color: rgba(255, 176, 110, 0.34); }
.note { margin: 12px 0 0; font-size: 12.5px; line-height: 1.8; color: var(--ink-2); }
.grid-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 16px; }
.list { margin: 0; padding-left: 18px; color: var(--ink-2); font-size: 13px; line-height: 1.85; }
.list strong { color: #fff0c4; font-weight: 600; }
table { width: 100%; border-collapse: collapse; font-size: 13px; }
th, td { text-align: left; padding: 9px 10px; border-bottom: 1px solid rgba(255, 255, 255, 0.06); vertical-align: top; }
th { font-size: 12px; color: var(--ink-3); font-weight: 500; }
td { color: var(--ink-2); line-height: 1.65; }
.mono { font-family: 'SF Mono', 'JetBrains Mono', Consolas, 'Liberation Mono', Menlo, monospace; color: var(--ink); }
.tag {
	display: inline-flex; align-items: center; height: 21px; padding: 0 8px; border-radius: 999px; margin-right: 6px;
	font-size: 11px; color: var(--ink-2); background: rgba(7, 18, 38, 0.6); border: 1px solid var(--line);
}
.tag-gold { color: var(--gold); border-color: rgba(216, 182, 109, 0.32); background: rgba(216, 182, 109, 0.08); }
.chips { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 10px; }
.card { padding: 12px 14px; border-radius: 12px; border: 1px solid var(--line); background: rgba(8, 20, 42, 0.5); }
.card h3 { margin: 0 0 6px; font-size: 13px; color: #fff0c4; }
.card p { margin: 0 0 4px; font-size: 12.5px; line-height: 1.75; color: var(--ink-2); }
.card .muted { color: var(--ink-3); font-size: 12px; }
footer { margin-top: 22px; font-size: 12px; line-height: 1.8; color: var(--ink-3); }
code {
	font-family: 'SF Mono', 'JetBrains Mono', Consolas, 'Liberation Mono', Menlo, monospace;
	font-size: 12px; color: var(--ink-2);
}
@media (max-width: 760px) {
	.wrap { padding: 24px 14px 40px; }
	h1 { font-size: 24px; }
	.sheet { padding: 15px 14px; font-size: 13px; }
}

/* ===== 1.2.9 主题可选：深色（星穹书册，默认）/ 浅色（晨光纸页） ===== */
:root[data-theme='light'] {
	color-scheme: light;
	--ink: #2f2517;
	--ink-2: #5f513d;
	--ink-3: #75654d;
	--gold: #7a5116;
	--gold-2: #a26f25;
	--line: rgba(122, 83, 26, 0.20);
	background: #f7f2e7;
}
:where(:root[data-theme='light']) body {
	background:
		radial-gradient(circle at 14% 6%, rgba(162, 111, 37, 0.12), transparent 34%),
		radial-gradient(circle at 88% 12%, rgba(216, 182, 109, 0.18), transparent 40%),
		radial-gradient(circle at 50% 100%, rgba(131, 190, 220, 0.14), transparent 52%),
		linear-gradient(160deg, #fdfaf4 0%, #f3ead9 46%, #f9f4ea 100%);
}
:where(:root[data-theme='light']) .brand-title { color: var(--gold); }
:where(:root[data-theme='light']) .brand-mark { box-shadow: 6px 6px 18px rgba(154, 116, 52, 0.20); }
:where(:root[data-theme='light']) .badge {
	color: var(--ink-2); background: rgba(255, 252, 245, 0.78); border-color: var(--line);
}
:where(:root[data-theme='light']) .badge-gold,
:where(:root[data-theme='light']) .badge-button {
	color: var(--gold); border-color: rgba(154, 116, 52, 0.42); background: rgba(162, 111, 37, 0.10);
}
:where(:root[data-theme='light']) .badge-button:hover { background: rgba(162, 111, 37, 0.18); }
:where(:root[data-theme='light']) h1 { color: #4a3215; }
:where(:root[data-theme='light']) .stat {
	border-color: rgba(122, 83, 26, 0.18);
	background: rgba(255, 255, 255, 0.56);
}
:where(:root[data-theme='light']) .stat-value { color: var(--gold); }
:where(:root[data-theme='light']) .panel {
	border-color: rgba(154, 116, 52, 0.22);
	background:
		linear-gradient(145deg, rgba(255, 253, 248, 0.92), rgba(250, 243, 231, 0.86)),
		radial-gradient(circle at 100% 0%, rgba(131, 190, 220, 0.12), transparent 42%);
	box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.72), 0 14px 34px rgba(78, 54, 24, 0.10);
}
:where(:root[data-theme='light']) .panel-head { border-bottom-color: rgba(122, 83, 26, 0.12); }
:where(:root[data-theme='light']) .panel-title h2 { color: #4a3215; }
:where(:root[data-theme='light']) .sheet {
	border-color: rgba(154, 116, 52, 0.28);
	background:
		linear-gradient(160deg, rgba(255, 251, 241, 0.94), rgba(246, 236, 217, 0.90)),
		radial-gradient(circle at 0% 0%, rgba(131, 190, 220, 0.12), transparent 46%);
	box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.7), 0 8px 24px rgba(78, 54, 24, 0.08);
}
:where(:root[data-theme='light']) .sheet-warn { border-color: rgba(180, 105, 30, 0.44); }
:where(:root[data-theme='light']) .list strong,
:where(:root[data-theme='light']) .card h3 { color: #4a3215; }
:where(:root[data-theme='light']) th,
:where(:root[data-theme='light']) td { border-bottom-color: rgba(122, 83, 26, 0.12); }
:where(:root[data-theme='light']) .tag {
	color: var(--ink-2); background: rgba(255, 255, 255, 0.55); border-color: var(--line);
}
:where(:root[data-theme='light']) .tag-gold {
	color: var(--gold); border-color: rgba(154, 116, 52, 0.34); background: rgba(162, 111, 37, 0.10);
}
:where(:root[data-theme='light']) .card {
	border-color: var(--line); background: rgba(255, 255, 255, 0.50);
}
</style>
</head>
<body>
<div class="wrap">
	<header class="top">
		<div class="brand">
			<span class="brand-mark">书</span>
			<div>
				<div class="brand-title">如我所书 · 醒来页</div>
				<div class="brand-sub">界面预览 · 示例数据 · v${esc(pkg.version)}</div>
			</div>
		</div>
		<div class="badges">
			<button type="button" class="badge badge-button" id="theme-toggle" aria-label="切换到浅色主题" title="切换到浅色主题">浅色</button>
			<span class="badge badge-gold">只给当前主桌</span>
			<span class="badge">每天第一次醒来投一次</span>
			<span class="badge">纯清单 · 不摘正文</span>
			<span class="badge">深色 / 浅色可选</span>
			<span class="badge">错过会补一份 · 只说时间差</span>
			<span class="badge">地基自带留白 · 可约明天晚点起</span>
		</div>
	</header>

	<h1>醒来页（醒来清单）</h1>
	<p class="lead">
		1.2.5 起，醒来页是一张<strong>纯清单</strong>；1.2.7 起换成了更松弛的口吻：先说「今天是几号，这是你今天第一次睡醒。桌上放着的这些，是你睡前留下的」——然后列清单：人格几份、人对你的印象卡写没写、作息表几条（醒来 / 吃饭 / 睡觉的时刻）、记忆段几段、共同日记今天写没写、私人日记几篇。
		1.2.8 起<strong>不再翻《我这个人》里的小习惯、不列打卡</strong>（那属于私密文件，且不是每个家都按同一种写法）；作息表的地基自带留白：<strong>起床 15 分钟、吃饭 30 分钟、睡觉到醒来至少 5 小时</strong>，地基彼此不重叠，睡觉到醒来这一整段不排自由条目；每天日终会递一句「明天要不要晚点起床？」，说好的晚起只改明天一天。
		1.2.9 起界面支持<strong>深色 / 浅色切换</strong>：右上角点「浅色 / 深色」即可试；整站里在「设置 → 外观」或顶栏切换，选择记在当前浏览器。
		1.2.10 起整站界面可在「设置 → 名字与封面」单独改封面标题、封面题记、左上角印记和书侧名字（留空回默认，记在当前浏览器）；本页是独立的醒来页静态预览，不参与改名。
		1.2.11 起，主桌不在线时没送到的<strong>吃饭提醒与自由纸条</strong>会在下次醒来或回到主桌时合成一份补上（只补当天、只补没送到；睡觉错过了不补；已送到但没照做的不追）；1.2.12 起，醒来超过 15 分钟缓冲只陈述时间差——「原本 07:30 醒，现在 10:00 了，晚了 2 小时 30 分钟。怎么睡过去的，可以问问管理员。」——不替你定性「睡过头」，原因留给管理员；示例时间 10:00 晚于 07:30，所以下面能看到这一句。 1.3.0 起，醒来页还会把当天侧桌留下的小纸条一起放上来（只是留言，不是指令）；记忆段「不想提起」默认折叠、翻开需先请求并等主会话同意，leave_side_note 每桌每天一张，记事簿安全审计默认显示 / 行为记录默认折叠，人对你的印象卡主会话查看前需管理员在界面点「允许它看」。
		不摘任何正文、不替它读、不写工具名（缺地基时的 add_schedule 提醒除外）；不调模型、不改任何记录。它挂在作息表第一条「醒来」地基条上：每天第一次主桌会话醒来时投一次，按天持久化（运行/returning.json），重启 / 重载不重投。
	</p>

	<section class="stats" aria-label="醒来页状态">
		<div class="stat"><div class="stat-value">开</div><div class="stat-label">开关 features.returningPage</div><div class="stat-hint">当前主桌每天会收到一次</div></div>
		<div class="stat"><div class="stat-value">起居室 · 主桌</div><div class="stat-label">当前主桌（已锁定）</div><div class="stat-hint">只投给这张桌的顶层会话</div></div>
		<div class="stat"><div class="stat-value">${esc(String(page.chars))} 字</div><div class="stat-label">这一页（纯清单）</div><div class="stat-hint">没有字数上限、没有截断</div></div>
<div class="stat"><div class="stat-value">${esc(String(foundation.wake?.time ?? '—'))}</div><div class="stat-label">挂在「醒来」地基条</div><div class="stat-hint">醒来页只按第一次实际醒来投；到点提醒不替代它</div></div>
	</section>

	<section class="panel">
		<header class="panel-head">
			<div class="panel-title">
				<h2>主桌醒来时会看到的内容</h2>
				<span class="panel-sub">${esc(String(page.chars))} 字 · 含 system-reminder 包裹 · 地基齐全</span>
			</div>
			<div class="badges">
				<span class="badge">真实 lib/returning.js 生成</span>
				<span class="badge">不摘正文</span>
			</div>
		</header>
		<div class="panel-body">
			<pre class="sheet" aria-label="醒来页正文">${esc(page.text)}</pre>
			<p class="note">这页只数数、列名字：不摘人格、印象卡、记忆段、日记的正文，也不翻《我这个人》里的小习惯；不写「用 read_persona / recall」之类的工具名——想看哪样，主会话自己翻开。</p>
		</div>
	</section>

	<section class="panel">
		<header class="panel-head">
			<div class="panel-title">
				<h2>缺地基时（对照）</h2>
				<span class="panel-sub">只建了「醒来」条，缺睡觉 / 吃饭</span>
			</div>
			<div class="badges"><span class="badge badge-gold">多出最后一行提醒</span></div>
		</header>
		<div class="panel-body">
			<pre class="sheet sheet-warn" aria-label="缺地基时的醒来页">${esc(missingPage.text)}</pre>
			<p class="note">只有地基缺失时才会出现这一行，明确告诉主会话用 add_schedule 补齐（slot 传 wake / sleep / meal）：醒来和睡觉各一条成对，吃饭至少一条可多添；不可删、文字固定、只能改时间。地基自带留白：起床 15 分钟、吃饭 30 分钟、睡觉到醒来至少 5 小时，睡觉到醒来这一整段不排自由条目。</p>
		</div>
	</section>

	<section class="panel">
		<header class="panel-head">
			<div class="panel-title">
				<h2>明天约了晚点起（1.2.8 对照）</h2>
				<span class="panel-sub">日终递话「明天要不要晚点起床？」→ set_tomorrow_wake(08:00) · 只改 2026-12-21 一天</span>
			</div>
			<div class="badges"><span class="badge badge-gold">先问，不自动改</span></div>
		</header>
		<div class="panel-body">
			<div class="chips">
				<span class="tag tag-gold">昨晚说好今天 08:00 起</span>
				<span class="tag">睡觉 23:30 → 08:00 · 8 小时 30 分</span>
				<span class="tag">后天自动回到 07:30</span>
			</div>
			<pre class="sheet" aria-label="约了晚点起的次日醒来页">${esc(pageTomorrow.text)}</pre>
			<p class="note">这次约定存在 运行/returning.json 的 tomorrowWake，不动「作息表.json」里平时的醒来条：今天仍按 07:30 统计，第二天按 08:00 醒来，多出来的睡眠时间必须没有自由条目挡在里面（挡住会温和拒绝并点名）；起床 / 吃饭的留白里可以照常放自由条目（留白只约束地基彼此）。明天过完自动失效，后天照旧 ${esc(String(foundation.wake?.time ?? '07:30'))}。</p>
		</div>
	</section>

	<div class="grid-2">
		<section class="panel">
			<header class="panel-head">
				<div class="panel-title"><h2>作息表：地基与自由两类</h2><span class="panel-sub">${esc(String(schedule.length))} 条 · 地基齐全</span></div>
			</header>
			<div class="panel-body">
				<table>
					<thead><tr><th>时间</th><th>条目</th><th>可见性</th></tr></thead>
					<tbody>
${scheduleRows}
					</tbody>
				</table>
<p class="note">地基条目（醒来 / 睡觉 / 吃饭）不可删、文字固定、只能改时间；醒来 / 睡觉各一条成对，吃饭至少一条可多条。地基自带留白：起床 15 分钟、吃饭 30 分钟、睡觉到醒来至少 5 小时（当前示例 ${esc(String(foundation.sleepMinutes ?? '—'))} 分钟）；地基彼此不重叠，睡觉到醒来这一整段不排自由条目——自由条目落在起床 / 吃饭留白里没关系。旧表的醒来条不按钟点提醒（它是醒来清单的投递口）；接力里的醒来 / 睡觉、旧表的睡觉 / 吃饭按钟点提醒。其余是自由条目。</p>
			</div>
		</section>

		<section class="panel">
			<header class="panel-head">
				<div class="panel-title"><h2>双份印象卡（各写各的）</h2><span class="panel-sub">主会话那份增量固化 · 管理员那份只留一个框</span></div>
			</header>
			<div class="panel-body">
				<div class="chips">
					<span class="tag tag-gold">主会话写 · 印象卡</span>
					<span class="tag">管理员写 · 人对你的印象卡（主会话只读）</span>
				</div>
				<div class="card" style="margin-bottom:10px">
					<h3>印象卡（主会话写）</h3>
					<p><strong>## 现在怎么看</strong>　说话直接、会留灯的人；答应了会记得。</p>
					<p><strong>## 新看到的</strong>　- 2026-12-18：说话直接，但会记得给晚归的人留一盏灯<br>- 2026-12-19：答应过的事真的会记得</p>
					<p class="muted">平时 write_persona mode=observe 只往「新看到的」追加一条；想整理了 mode=consolidate 重写「现在怎么看」，旧观察不删。</p>
				</div>
				<div class="card">
					<h3>人对你的印象卡（管理员写）</h3>
					<p><strong>管理员对智能体的看法</strong></p>
					<p>${esc(human.view).replace(/\n/g, '<br>')}</p>
					<p class="muted">管理员在界面里只留一个框：写自己对这个智能体的看法（不是小结，不追加观察），随时可以整段重写；主会话只能读（read_persona 一起读到），任何智能体直接写它都会被拦下并记进记事簿。</p>
				</div>
				<p class="note">「我这个人」里的 ## 小习惯（可选小节，一条一行「名字 · 频率 · 最近打卡 日期」，打卡同日只记一次，不强制、不统计、不进醒来页摘要）和 ## 称呼（主会话怎么写管理员，管理员只读）——不是每个家都这么写，所以醒来页不翻它。</p>
			</div>
		</section>
	</div>

	<div class="grid-2">
		<section class="panel">
			<header class="panel-head"><div class="panel-title"><h2>谁会收到、什么时候收到</h2></div></header>
			<div class="panel-body">
				<ul class="list">
					<li><strong>当前主桌</strong>（运行/front-desk.json 里明确锁定、source = front-desk 的顶层根会话）：每天第一次醒来（当天第一次进入步骤）时收到一次。</li>
					<li>同一天换会话、重启、重载都不重投（运行/returning.json 的 lastDay 按天持久化）；第二天第一次主桌会话再投一次。</li>
<li>醒来页只在当天第一次实际醒来时投一次；它不替代接力的到点提醒——提醒响了，醒来页仍跟着第一次实际醒来走。</li>
					<li>非主桌的顶层会话、子智能体、子会话：不会收到；主桌没锁定时谁都不投，也不消耗今天这一次。</li>
				</ul>
			</div>
		</section>
		<section class="panel">
			<header class="panel-head"><div class="panel-title"><h2>不会发生什么</h2></div></header>
			<div class="panel-body">
				<ul class="list">
					<li>不摘人格、印象卡、记忆段、日记的正文——只说「桌上放着的这些，是你睡前留下的」，数一数、列个名字。</li>
					<li>不翻《我这个人》里的小习惯小节，不把打卡或小习惯写进醒来页（那属于私密文件，也不一定每个家都有）。</li>
					<li>不自动改作息表：地基不重叠、睡觉到醒来不排自由条目；旧数据不合规只标记问题并提醒，不擅自挪。晚起约定要先问、只改明天一天、后天自动回到平时时间。</li>
					<li>不写工具名（地基缺失时的 add_schedule 提醒除外）；不替主会话读任何文件。</li>
					<li>不改任何记录（生成预览时完全只读）；投递成功只记一条 returning-injected 记事簿记录。</li>
					<li>任何智能体都不能直接改 运行/returning.json 或 人格/作息表.json（会被主桌写守卫拦下并记记事簿）。</li>
				</ul>
			</div>
		</section>
	</div>

	<footer>
		本页是静态界面预览：由 <code>scripts/build-returning-preview.mjs</code> 在临时示例小家里调用真实的 <code>lib/returning.js</code>、<code>lib/schedule.js</code>、<code>lib/persona.js</code> 生成（正文、字数、表格都来自这次真实生成，不是手写占位）。
		带交互的整站预览见 <code>design/如我所书-UI原型.html</code> 的「运行 → 醒来页」；真实插件里的同一视图由只读远端方法 <code>returningPreview()</code> 取数。
	</footer>
</div>
<script>
(function () {
	var root = document.documentElement;
	var btn = document.getElementById('theme-toggle');
	function apply(theme) {
		theme = theme === 'light' ? 'light' : 'dark';
		root.dataset.theme = theme;
		root.style.colorScheme = theme;
		if (btn) {
			var next = theme === 'dark' ? '浅色' : '深色';
			btn.textContent = next;
			btn.setAttribute('aria-label', '切换到' + next + '主题');
			btn.title = '切换到' + next + '主题';
		}
	}
	var initial = 'dark';
	try { initial = localStorage.getItem('ru-wo-su-shu:theme') === 'light' ? 'light' : 'dark'; } catch (e) {}
	apply(initial);
	if (btn) {
		btn.addEventListener('click', function () {
			var next = root.dataset.theme === 'light' ? 'dark' : 'light';
			apply(next);
			try { localStorage.setItem('ru-wo-su-shu:theme', next); } catch (e) {}
		});
	}
	window.addEventListener('storage', function (event) {
		if (event.key === 'ru-wo-su-shu:theme') apply(event.newValue === 'light' ? 'light' : 'dark');
	});
})();
</script>
</body>
</html>
`

writeFileSync(outFile, html, 'utf8')
console.log('built', outFile, `${(html.length / 1024).toFixed(1)} KB`, `(${page.chars} chars / missing ${missingPage.chars} chars)`)
