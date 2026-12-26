/*
 * dsh-ru-shi-wo-wen —— DSH 客户端语音插件（自动生成，勿手改）
 *
 * 来源：client/src/**。改完源码跑 npm run build:client。
 * 外部模块走宿主模块表：react, react/jsx-runtime, react-dom, react-dom/client, @deepseek-ai/cordis, @deepseek-ai/dsh-client-ui-slots, @deepseek-ai/dsh-client-ui-primitives, @deepseek-ai/dsh-client-store, @deepseek-ai/dsh-client-ui-dockkit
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
		id: 'dsh-ru-shi-wo-wen',
		factory: function (require) {
			var module = { exports: {} }
			var exports = module.exports
;(function () {
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// client/src/client.tsx
var client_exports = {};
__export(client_exports, {
  apply: () => apply,
  default: () => client_default,
  inject: () => inject
});
module.exports = __toCommonJS(client_exports);

// client/src/styles.css
var styles_default = `/* \u300A\u5982\u662F\u6211\u95FB\u300B\u4EFB\u52A1\u6761\u4E0E\u8BBE\u7F6E\u9762\u677F\u6837\u5F0F\u3002\u6CBF\u7528 DSH \u4EE4\u724C\uFF0C\u5168\u90E8\u5E26\u515C\u5E95\u503C\uFF0C\u72EC\u7ACB\u9884\u89C8\u9875\u540C\u6837\u53EF\u7528\u3002 */

/* ---- \u6DF1\u6D45\u53CC\u4E3B\u9898\u515C\u5E95\u4EE4\u724C ----
 * \u5BBF\u4E3B\uFF08DSH\uFF09\u63D0\u4F9B\u4E86 --dsw-* \u4EE4\u724C\u65F6\u4F18\u5148\u7528\u5BBF\u4E3B\u7684\u503C\uFF08\u8DDF\u968F\u5BBF\u4E3B\u4E3B\u9898\uFF09\uFF1B
 * \u5BBF\u4E3B\u6CA1\u6709\u63D0\u4F9B\u65F6\u9000\u56DE\u8FD9\u91CC\uFF1A\u9ED8\u8BA4\u6D45\u8272\uFF0C\u7CFB\u7EDF\u6DF1\u8272\u6216\u663E\u5F0F data-theme="dark" \u65F6\u5207\u6DF1\u8272\u3002
 * \u9884\u89C8\u9875\u53EF\u5199 <html data-theme="light|dark"> \u5F3A\u5236\u5207\u6362\u4EE5\u6838\u5BF9\u4E24\u5957\u914D\u8272\u3002 */
:root {
	--ts-menu: #ffffff;
	--ts-elevation: 0 6px 20px rgba(15, 17, 21, 0.08);
	--ts-ink-1: #1f2328;
	--ts-ink-2: #59636e;
	--ts-ink-3: #6e7781;
	--ts-line-1: rgba(0, 0, 0, 0.05);
	--ts-line-2: rgba(0, 0, 0, 0.1);
	--ts-line-4: rgba(0, 0, 0, 0.16);
	--ts-fill-1: rgba(0, 0, 0, 0.03);
	--ts-fill-2: rgba(0, 0, 0, 0.06);
	--ts-fill-3: rgba(0, 0, 0, 0.1);
	--ts-brand: #3b82f6;
	--ts-on-brand: #ffffff;
	--ts-ok: #16a34a;
	--ts-warn: #d97706;
	--ts-warn-ink: #b45309;
	--ts-err: #dc2626;
	--ts-err-ink: #b91c1c;
	color-scheme: light;
}
@media (prefers-color-scheme: dark) {
	:root:not([data-theme='light']) {
		--ts-menu: #202124;
		--ts-elevation: 0 6px 22px rgba(0, 0, 0, 0.5);
		--ts-ink-1: #e8eaed;
		--ts-ink-2: #a8b0ba;
		--ts-ink-3: #7d8590;
		--ts-line-1: rgba(255, 255, 255, 0.06);
		--ts-line-2: rgba(255, 255, 255, 0.12);
		--ts-line-4: rgba(255, 255, 255, 0.2);
		--ts-fill-1: rgba(255, 255, 255, 0.04);
		--ts-fill-2: rgba(255, 255, 255, 0.08);
		--ts-fill-3: rgba(255, 255, 255, 0.12);
		--ts-brand: #6ea8fe;
		--ts-on-brand: #0b1220;
		--ts-ok: #34d399;
		--ts-warn: #fbbf24;
		--ts-warn-ink: #fbbf24;
		--ts-err: #f87171;
		--ts-err-ink: #f87171;
		color-scheme: dark;
	}
}
:root[data-theme='dark'] {
	--ts-menu: #202124;
	--ts-elevation: 0 6px 22px rgba(0, 0, 0, 0.5);
	--ts-ink-1: #e8eaed;
	--ts-ink-2: #a8b0ba;
	--ts-ink-3: #7d8590;
	--ts-line-1: rgba(255, 255, 255, 0.06);
	--ts-line-2: rgba(255, 255, 255, 0.12);
	--ts-line-4: rgba(255, 255, 255, 0.2);
	--ts-fill-1: rgba(255, 255, 255, 0.04);
	--ts-fill-2: rgba(255, 255, 255, 0.08);
	--ts-fill-3: rgba(255, 255, 255, 0.12);
	--ts-brand: #6ea8fe;
	--ts-on-brand: #0b1220;
	--ts-ok: #34d399;
	--ts-warn: #fbbf24;
	--ts-warn-ink: #fbbf24;
	--ts-err: #f87171;
	--ts-err-ink: #f87171;
	color-scheme: dark;
}
:root[data-theme='light'] {
	--ts-menu: #ffffff;
	--ts-elevation: 0 6px 20px rgba(15, 17, 21, 0.08);
	--ts-ink-1: #1f2328;
	--ts-ink-2: #59636e;
	--ts-ink-3: #6e7781;
	--ts-line-1: rgba(0, 0, 0, 0.05);
	--ts-line-2: rgba(0, 0, 0, 0.1);
	--ts-line-4: rgba(0, 0, 0, 0.16);
	--ts-fill-1: rgba(0, 0, 0, 0.03);
	--ts-fill-2: rgba(0, 0, 0, 0.06);
	--ts-fill-3: rgba(0, 0, 0, 0.1);
	--ts-brand: #3b82f6;
	--ts-on-brand: #ffffff;
	--ts-ok: #16a34a;
	--ts-warn: #d97706;
	--ts-warn-ink: #b45309;
	--ts-err: #dc2626;
	--ts-err-ink: #b91c1c;
	color-scheme: light;
}

.ts-dock {
	box-sizing: border-box;
	display: flex;
	flex-direction: column;
	gap: 6px;
	/* \u5BF9\u9F50 DSH \u8F93\u5165\u6846\u4E0A\u65B9\u7684\u4EFB\u52A1\u6761\uFF08Todo / Goal / \u961F\u5217\uFF09 */
	width: calc(
		100% -
		var(--dsh-composer-side-clearance, 16px) * 2 -
		var(--dsh-composer-dock-inset, 8px) * 4
	);
	max-width: calc(var(--dsh-composer-card-max-width, 800px) - 4 * var(--dsh-composer-dock-inset, 8px));
	margin: 0 auto;
	min-width: 0;
	padding: 6px 12px;
	border: 0;
	border-radius: var(--dsw-radius-md, 12px);
	background: var(--dsw-specific-menu, var(--bg-1, var(--ts-menu)));
	backdrop-filter: var(--dsw-menu-backdrop-filter, none);
	box-shadow: var(--dsw-elevation-panel, var(--ts-elevation));
	color: var(--dsw-alias-label-primary, var(--ink-1, var(--ts-ink-1)));
	font-size: 12px;
	line-height: 1.5;
	text-align: left;
}
.ts-dock *, .ts-dock *::before, .ts-dock *::after { box-sizing: border-box; }

.ts-row {
	display: flex;
	align-items: center;
	gap: 8px;
	min-width: 0;
	flex-wrap: wrap;
}

.ts-status {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	flex: 0 0 auto;
	min-width: 0;
	font-weight: 600;
	white-space: nowrap;
}
.ts-dot {
	width: 8px;
	height: 8px;
	border-radius: 50%;
	background: var(--dsw-alias-label-tertiary, var(--ink-3, var(--ts-ink-3)));
	flex: 0 0 auto;
}
.ts-dock[data-status="listening"] .ts-dot { background: var(--dsw-alias-state-success-primary, var(--ts-ok)); box-shadow: 0 0 0 3px color-mix(in srgb, var(--dsw-alias-state-success-primary, var(--ts-ok)) 20%, transparent); animation: ts-pulse 1.8s ease-in-out infinite; }
.ts-dock[data-status="hearing"] .ts-dot { background: var(--dsw-alias-brand-primary, var(--ts-brand)); box-shadow: 0 0 0 4px color-mix(in srgb, var(--dsw-alias-brand-primary, var(--ts-brand)) 22%, transparent); animation: ts-pulse 0.8s ease-in-out infinite; }
.ts-dock[data-status="requesting"] .ts-dot,
.ts-dock[data-status="transcribing"] .ts-dot { background: var(--dsw-alias-state-warning-primary, var(--ts-warn)); animation: ts-pulse 1s ease-in-out infinite; }
.ts-dock[data-status="speaking"] .ts-dot { background: var(--dsw-alias-brand-primary, var(--ts-brand)); box-shadow: 0 0 0 3px color-mix(in srgb, var(--dsw-alias-brand-primary, var(--ts-brand)) 20%, transparent); }
.ts-dock[data-status="error"] .ts-dot { background: var(--dsw-alias-state-error-primary, var(--ts-err)); }

@keyframes ts-pulse {
	0%, 100% { opacity: 1; transform: scale(1); }
	50% { opacity: 0.55; transform: scale(0.86); }
}
@media (prefers-reduced-motion: reduce) {
	.ts-dot { animation: none !important; }
	.ts-meter-fill { transition: none !important; }
}

.ts-cap {
	padding: 0 5px;
	border: 1px dashed var(--dsw-alias-border-l4, var(--line-4, var(--ts-line-4)));
	border-radius: 999px;
	color: var(--dsw-alias-label-secondary, var(--ink-2, var(--ts-ink-2)));
	font-size: 10px;
	font-weight: 400;
	line-height: 1.6;
}

.ts-meter {
	position: relative;
	flex: 0 1 72px;
	min-width: 44px;
	height: 6px;
	border-radius: 999px;
	background: var(--dsw-alias-fill-l2, var(--ts-fill-2));
	overflow: hidden;
}
.ts-meter-fill {
	position: absolute;
	inset: 0 auto 0 0;
	width: 0%;
	border-radius: 999px;
	background: linear-gradient(90deg, #16a34a 0%, #65a30d 45%, #d97706 75%, #dc2626 100%);
	background-size: 72px 100%;
	transition: width 70ms linear;
}

.ts-heard {
	flex: 1 1 120px;
	min-width: 0;
	color: var(--dsw-alias-label-secondary, var(--ink-2, var(--ts-ink-2)));
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}
.ts-heard strong { font-weight: 600; color: var(--dsw-alias-label-primary, var(--ink-1, var(--ts-ink-1))); }

/* \u542C\u5230\u7684\u8BDD\u7684\u8BED\u8C03 / \u97F3\u9AD8\u53D8\u5316\uFF1A\u8FF7\u4F60\u8F6E\u5ED3 + \u63CF\u8FF0 */
.ts-prosody {
	display: flex;
	align-items: center;
	gap: 6px;
	min-width: 0;
	padding: 2px 8px;
	border-radius: 8px;
	background: var(--dsw-alias-fill-l1, var(--ts-fill-1));
	color: var(--dsw-alias-label-secondary, var(--ink-2, var(--ts-ink-2)));
	font-size: 11px;
	line-height: 1.5;
}
.ts-prosody-tag {
	flex: 0 0 auto;
	padding: 0 5px;
	border-radius: 999px;
	background: color-mix(in srgb, var(--dsw-alias-brand-primary, var(--ts-brand)) 12%, transparent);
	color: var(--dsw-alias-brand-primary, var(--ts-brand));
	font-size: 10px;
	font-weight: 600;
	line-height: 1.6;
}
.ts-prosody-spark {
	flex: 0 0 72px;
	width: 72px;
	height: 16px;
	color: var(--dsw-alias-brand-primary, var(--ts-brand));
	overflow: visible;
}
.ts-prosody-text {
	flex: 1 1 auto;
	min-width: 0;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.ts-actions {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	margin-left: auto;
	flex: 0 0 auto;
}

.ts-btn {
	display: inline-flex;
	align-items: center;
	gap: 4px;
	height: 24px;
	padding: 0 8px;
	border: 1px solid var(--dsw-alias-border-l2, var(--line-2, var(--ts-line-2)));
	border-radius: 999px;
	background: transparent;
	color: var(--dsw-alias-label-primary, var(--ink-1, var(--ts-ink-1)));
	font: inherit;
	font-size: 12px;
	line-height: 1;
	cursor: pointer;
	white-space: nowrap;
	transition: background-color 120ms ease, border-color 120ms ease, color 120ms ease;
}
.ts-btn:hover:not(:disabled) { background: var(--dsw-alias-fill-l2, var(--ts-fill-2)); }
.ts-btn:active:not(:disabled) { background: var(--dsw-alias-fill-l3, var(--ts-fill-3)); }
.ts-btn:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary, var(--ts-brand)); outline-offset: 1px; }
.ts-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.ts-btn[aria-pressed="true"] {
	border-color: color-mix(in srgb, var(--dsw-alias-brand-primary, var(--ts-brand)) 55%, transparent);
	background: color-mix(in srgb, var(--dsw-alias-brand-primary, var(--ts-brand)) 12%, transparent);
	color: var(--dsw-alias-brand-primary, var(--ts-brand));
}
.ts-btn[data-variant="primary"] {
	border-color: transparent;
	background: var(--dsw-alias-brand-primary, var(--ts-brand));
	color: var(--ts-on-brand);
}
.ts-btn[data-variant="primary"]:hover:not(:disabled) { filter: brightness(1.05); background: var(--dsw-alias-brand-primary, var(--ts-brand)); }
.ts-btn[data-tone="danger"] { color: var(--dsw-alias-state-error-primary, var(--ts-err)); }
.ts-btn svg { width: 13px; height: 13px; flex: 0 0 auto; }

.ts-notice {
	display: flex;
	align-items: flex-start;
	gap: 6px;
	padding: 4px 8px;
	border-radius: 8px;
	font-size: 12px;
	line-height: 1.5;
	color: var(--dsw-alias-label-secondary, var(--ink-2, var(--ts-ink-2)));
	background: var(--dsw-alias-fill-l1, var(--ts-fill-1));
	overflow-wrap: anywhere;
}
.ts-notice[data-tone="warn"] { color: var(--dsw-alias-state-warning-primary, var(--ts-warn-ink)); background: color-mix(in srgb, var(--dsw-alias-state-warning-primary, var(--ts-warn)) 9%, transparent); }
.ts-notice[data-tone="error"] { color: var(--dsw-alias-state-error-primary, var(--ts-err-ink)); background: color-mix(in srgb, var(--dsw-alias-state-error-primary, var(--ts-err)) 8%, transparent); }
.ts-notice button { margin-left: auto; flex: 0 0 auto; border: 0; background: transparent; color: inherit; opacity: 0.7; cursor: pointer; padding: 0 2px; font: inherit; }
.ts-notice button:hover { opacity: 1; }

/* ---- \u8BBE\u7F6E\u9762\u677F ---- */
.ts-panel {
	display: flex;
	flex-direction: column;
	gap: 10px;
	max-height: 340px;
	overflow-y: auto;
	padding: 10px 2px 2px;
	border-top: 1px solid var(--dsw-alias-border-l2, var(--line-2, var(--ts-line-2)));
}
.ts-section { display: flex; flex-direction: column; gap: 6px; }
.ts-section-title {
	display: flex;
	align-items: center;
	gap: 6px;
	font-size: 11px;
	font-weight: 700;
	letter-spacing: 0.02em;
	color: var(--dsw-alias-label-secondary, var(--ink-2, var(--ts-ink-2)));
}
.ts-section-title span[data-role="hint"] { font-weight: 400; opacity: 0.85; }

.ts-field {
	display: flex;
	align-items: center;
	gap: 8px;
	min-height: 26px;
}
.ts-field > label,
.ts-field > .ts-field-label {
	flex: 0 0 96px;
	color: var(--dsw-alias-label-secondary, var(--ink-2, var(--ts-ink-2)));
}
.ts-field select {
	flex: 1 1 auto;
	min-width: 0;
	height: 26px;
	padding: 0 6px;
	border: 1px solid var(--dsw-alias-border-l2, var(--line-2, var(--ts-line-2)));
	border-radius: 7px;
	background: var(--dsw-alias-fill-l1, var(--ts-menu));
	color: var(--dsw-alias-label-primary, var(--ink-1, var(--ts-ink-1)));
	font: inherit;
}
.ts-field select:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary, var(--ts-brand)); outline-offset: 1px; }
.ts-field input[type="range"] { flex: 1 1 auto; min-width: 60px; accent-color: var(--dsw-alias-brand-primary, var(--ts-brand)); }
.ts-value { flex: 0 0 52px; text-align: right; font-variant-numeric: tabular-nums; color: var(--dsw-alias-label-secondary, var(--ink-2, var(--ts-ink-2))); }

.ts-check {
	display: flex;
	align-items: flex-start;
	gap: 6px;
	cursor: pointer;
	color: var(--dsw-alias-label-primary, var(--ink-1, var(--ts-ink-1)));
}
.ts-check input { margin: 2px 0 0; accent-color: var(--dsw-alias-brand-primary, var(--ts-brand)); }
.ts-check small { display: block; color: var(--dsw-alias-label-secondary, var(--ink-2, var(--ts-ink-2))); font-size: 11px; line-height: 1.45; }
.ts-check > span > .ts-soft { display: block; margin-top: 1px; line-height: 1.45; }

.ts-status-card {
	display: flex;
	flex-direction: column;
	gap: 4px;
	padding: 8px 10px;
	border-radius: 9px;
	background: var(--dsw-alias-fill-l1, var(--ts-fill-1));
	border: 1px solid var(--dsw-alias-border-l1, var(--ts-line-1));
}
.ts-status-card[data-kind="ready"] { border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary, var(--ts-ok)) 28%, transparent); }
.ts-status-card[data-kind="failed"] { border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary, var(--ts-err)) 28%, transparent); }
.ts-status-line { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; font-weight: 600; }
.ts-status-line time, .ts-status-line .ts-soft { font-weight: 400; color: var(--dsw-alias-label-secondary, var(--ink-2, var(--ts-ink-2))); }
.ts-soft { font-weight: 400; color: var(--dsw-alias-label-secondary, var(--ink-2, var(--ts-ink-2))); font-size: 11px; line-height: 1.5; overflow-wrap: anywhere; }
.ts-progress { height: 5px; border-radius: 999px; overflow: hidden; background: var(--dsw-alias-fill-l2, var(--ts-fill-2)); }
.ts-progress > span { display: block; height: 100%; border-radius: 999px; background: var(--dsw-alias-brand-primary, var(--ts-brand)); transition: width 200ms linear; }
.ts-inline-actions { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }

.ts-footer { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding-top: 2px; }
.ts-footnote { color: var(--dsw-alias-label-tertiary, var(--ink-3, var(--ts-ink-3))); font-size: 11px; line-height: 1.5; }

/* ---- 0.3+ \u52A9\u624B\u6D88\u606F\u64CD\u4F5C\u680F\u7684\u9010\u6761\u6717\u8BFB\u6309\u94AE ---- */
.ts-action-btn {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 26px;
	height: 26px;
	padding: 0;
	border: 0;
	border-radius: 7px;
	background: transparent;
	color: var(--dsw-alias-label-secondary, var(--ink-2, var(--ts-ink-2)));
	cursor: pointer;
	transition: background-color 120ms ease, color 120ms ease;
}
.ts-action-btn:hover { background: var(--dsw-alias-fill-l2, var(--ts-fill-2)); color: var(--dsw-alias-label-primary, var(--ink-1, var(--ts-ink-1))); }
.ts-action-btn:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary, var(--ts-brand)); outline-offset: 1px; }
.ts-action-btn[data-speaking="true"] { color: var(--dsw-alias-brand-primary, var(--ts-brand)); }
.ts-action-btn svg { width: 15px; height: 15px; }

@media (max-width: 560px) {
	.ts-meter { display: none; }
	.ts-heard { flex-basis: 100%; order: 5; }
	.ts-prosody-text { white-space: normal; }
	.ts-field { flex-wrap: wrap; }
	.ts-field > label, .ts-field > .ts-field-label { flex-basis: 100%; }
}

/* ===== 0.0.3 \u754C\u9762\u6253\u78E8\uFF1A\u9009\u533A\u3001\u6EDA\u52A8\u6761\u3001\u7126\u70B9\u73AF\u3001\u89E6\u63A7\u4E0E\u51CF\u5F31\u52A8\u6548 ===== */
::selection {
	background: color-mix(in srgb, var(--dsw-alias-brand-primary, var(--ts-brand)) 24%, transparent);
}

.ts-dock,
.ts-pop,
.ts-settings {
	scrollbar-width: thin;
	scrollbar-color: var(--dsw-alias-border-l3, var(--ts-line-4)) transparent;
}

.ts-dock::-webkit-scrollbar,
.ts-pop::-webkit-scrollbar,
.ts-settings::-webkit-scrollbar {
	width: 8px;
	height: 8px;
}

.ts-dock::-webkit-scrollbar-thumb,
.ts-pop::-webkit-scrollbar-thumb,
.ts-settings::-webkit-scrollbar-thumb {
	border: 2px solid transparent;
	border-radius: 999px;
	background: var(--dsw-alias-border-l3, var(--ts-line-4));
	background-clip: padding-box;
}

:where(.ts-btn, .ts-action-btn, .ts-tab, .ts-chip, button, a, input, select, textarea, [tabindex]):focus-visible {
	outline: 2px solid var(--dsw-alias-brand-primary, var(--ts-brand));
	outline-offset: 2px;
	box-shadow: 0 0 0 4px color-mix(in srgb, var(--dsw-alias-brand-primary, var(--ts-brand)) 18%, transparent);
}

.ts-btn {
	transition: transform 150ms ease, background-color 150ms ease, border-color 150ms ease, color 150ms ease,
		box-shadow 150ms ease;
}

.ts-btn:hover {
	transform: translateY(-1px);
}

.ts-btn:active {
	transform: translateY(0);
}

@media (pointer: coarse) {
	.ts-btn {
		min-height: 38px;
	}

	.ts-action-btn {
		width: 34px;
		height: 34px;
	}
}

@media (prefers-reduced-motion: reduce) {
	*,
	*::before,
	*::after {
		animation-duration: 0.001ms !important;
		animation-iteration-count: 1 !important;
		transition-duration: 0.001ms !important;
		scroll-behavior: auto !important;
	}

	.ts-btn:hover {
		transform: none;
	}
}`;

// client/src/settings.js
var SETTINGS_KEY = "ru-shi-wo-wen:settings:v1";
var LEGACY_SETTINGS_KEY = "ting-shuo:settings:v1";
var LANGUAGE_CHOICES = ["auto", "zh", "en", "yue", "ja", "ko"];
var DEFAULT_SETTINGS = Object.freeze({
  /** 自动朗读智能体新回复 */
  speakEnabled: true,
  /** 浏览器本地音色的 voiceURI；空串 = 自动挑一个中文本地音色 */
  voiceURI: "",
  /** 语速 0.5–2 */
  rate: 1,
  /** 音调 0–2 */
  pitch: 1,
  /** 音量 0–1 */
  volume: 1,
  /** 说：按句型和句子位置为每句话单独调节音高（关闭后所有句子都用上面的 pitch） */
  autoPitch: true,
  /** 说：逐句音调变化幅度 0–2（0 = 不变化，1 = 自然，2 = 更夸张） */
  pitchRange: 1,
  /** 听：从录音中本地分析音高（F0）变化并在任务条展示 */
  prosodyEnabled: true,
  /** 听：把语调描述附在送进会话的文字后面，让智能体也能感知音高变化 */
  prosodyToMessage: true,
  /** 识别到的话在草稿为空且空闲时自动发送 */
  autoSend: true,
  /** 朗读时检测到用户开口立即停读并录音 */
  bargeIn: true,
  /** 休息段（如《如我所书》休息中）听到的话：'hold' 暂存到醒来放回输入框，'discard' 直接丢弃 */
  restHeardPolicy: "hold",
  /** 识别语言提示 */
  language: "auto",
  /** VAD 起音阈值（dBFS） */
  vadThresholdDb: -45,
  /** 静音多久算一句说完（ms） */
  silenceMs: 900,
  /** 短于此时长视为噪声丢弃（ms） */
  minSpeechMs: 250,
  /** 单句最长录音（ms），实际还会被宿主 catalog.maxDurationSeconds 限制 */
  maxUtteranceMs: 15e3,
  /** 是否列出非本地（云端）系统音色。默认关：只列本地音色，保证离线可用。 */
  showCloudVoices: false
});
function clampNumber(value, min, max, fallback) {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}
function asBool(value, fallback) {
  return typeof value === "boolean" ? value : fallback;
}
function normalizeSettings(raw) {
  const source = raw && typeof raw === "object" ? raw : {};
  const language = typeof source.language === "string" && LANGUAGE_CHOICES.includes(source.language) ? source.language : DEFAULT_SETTINGS.language;
  const restHeardPolicy = source.restHeardPolicy === "discard" ? "discard" : DEFAULT_SETTINGS.restHeardPolicy;
  const d = DEFAULT_SETTINGS;
  return {
    speakEnabled: asBool(source.speakEnabled, d.speakEnabled),
    voiceURI: typeof source.voiceURI === "string" ? source.voiceURI : d.voiceURI,
    rate: clampNumber(source.rate, 0.5, 2, d.rate),
    pitch: clampNumber(source.pitch, 0, 2, d.pitch),
    volume: clampNumber(source.volume, 0, 1, d.volume),
    autoPitch: asBool(source.autoPitch, d.autoPitch),
    pitchRange: clampNumber(source.pitchRange, 0, 2, d.pitchRange),
    prosodyEnabled: asBool(source.prosodyEnabled, d.prosodyEnabled),
    prosodyToMessage: asBool(source.prosodyToMessage, d.prosodyToMessage),
    autoSend: asBool(source.autoSend, d.autoSend),
    bargeIn: asBool(source.bargeIn, d.bargeIn),
    restHeardPolicy,
    language,
    vadThresholdDb: clampNumber(source.vadThresholdDb, -80, -20, d.vadThresholdDb),
    silenceMs: Math.round(clampNumber(source.silenceMs, 300, 3e3, d.silenceMs)),
    minSpeechMs: Math.round(clampNumber(source.minSpeechMs, 100, 1500, d.minSpeechMs)),
    maxUtteranceMs: Math.round(clampNumber(source.maxUtteranceMs, 2e3, 6e4, d.maxUtteranceMs)),
    showCloudVoices: asBool(source.showCloudVoices, d.showCloudVoices)
  };
}
function safeStorage(storage) {
  if (storage) return storage;
  try {
    const candidate = globalThis.localStorage;
    if (candidate && typeof candidate.getItem === "function") return candidate;
  } catch {
  }
  return null;
}
function createSettingsStore(options = {}) {
  const storage = safeStorage(options.storage);
  const explicitKey = typeof options.key === "string" && options.key !== "" ? options.key : null;
  const key = explicitKey ?? SETTINGS_KEY;
  const legacyKey = explicitKey ? explicitKey.startsWith("ru-shi-wo-wen") ? explicitKey.replace("ru-shi-wo-wen", "ting-shuo") : null : LEGACY_SETTINGS_KEY;
  let current = DEFAULT_SETTINGS;
  if (storage) {
    try {
      let raw = storage.getItem(key);
      let migrated = false;
      if (raw == null && legacyKey) {
        raw = storage.getItem(legacyKey);
        migrated = raw != null;
      }
      if (raw != null) {
        current = normalizeSettings(JSON.parse(raw));
        if (migrated) {
          try {
            storage.setItem(key, JSON.stringify(current));
          } catch {
          }
        }
      }
    } catch {
      current = DEFAULT_SETTINGS;
    }
  }
  const listeners = /* @__PURE__ */ new Set();
  const persist = () => {
    if (!storage) return;
    try {
      storage.setItem(key, JSON.stringify(current));
    } catch {
    }
  };
  return {
    get() {
      return current;
    },
    getSnapshot() {
      return current;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    /**
     * 合并补丁并持久化；值未变化时不广播。
     * @param {Partial<typeof DEFAULT_SETTINGS>} patch
     */
    patch(patch) {
      const next = normalizeSettings({ ...current, ...patch });
      let changed = false;
      for (const k of Object.keys(DEFAULT_SETTINGS)) {
        if (next[k] !== current[k]) {
          changed = true;
          break;
        }
      }
      if (!changed) return current;
      current = next;
      persist();
      for (const listener of [...listeners]) {
        try {
          listener(current);
        } catch (error) {
          console.error("[ru-shi-wo-wen] settings listener", error);
        }
      }
      return current;
    },
    reset() {
      current = normalizeSettings({});
      persist();
      for (const listener of [...listeners]) {
        try {
          listener(current);
        } catch (error) {
          console.error("[ru-shi-wo-wen] settings listener", error);
        }
      }
      return current;
    }
  };
}

// client/src/store.js
function createStore(initial) {
  let state = initial;
  const listeners = /* @__PURE__ */ new Set();
  return {
    getSnapshot() {
      return state;
    },
    get() {
      return state;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    /** @param {T | ((prev: T) => T)} next */
    set(next) {
      const value = typeof next === "function" ? next(state) : next;
      if (Object.is(value, state)) return;
      state = value;
      for (const listener of [...listeners]) {
        try {
          listener(state);
        } catch (error) {
          console.error("[ru-shi-wo-wen] store listener", error);
        }
      }
    },
    /** 合并对象字段（仅当快照是对象时） */
    patch(partial) {
      this.set({ ...state, ...partial });
    }
  };
}

// client/src/speech-text.js
var SENTENCE_END = /([。！？!?；;…]+[”’」』）)]*|\.(?=\s|$)\s*|\n+)/u;
var SOFT_BREAK = /([，,、：:]+)/u;
function toSpeechText(input) {
  if (typeof input !== "string") return "";
  let text = input.replace(/\r\n?/g, "\n");
  text = text.replace(/^\s*(```|~~~)[^\n]*\n[\s\S]*?^\s*\1\s*$/gm, " ");
  text = text.replace(/```[\s\S]*?```/g, " ");
  text = text.replace(/`([^`\n]+)`/g, "$1");
  text = text.replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1");
  text = text.replace(/\[([^\]]+)\]\((?:[^()]|\([^()]*\))*\)/g, "$1");
  text = text.replace(/^ {0,3}\[[^\]]+]:\s*\S+.*$/gm, " ");
  text = text.replace(/\[([^\]]+)\]\[[^\]]*\]/g, "$1");
  text = text.replace(/<[^>]+>/g, " ");
  const lines = text.split("\n");
  const out = [];
  let inTable = false;
  for (const rawLine of lines) {
    let line = rawLine.trim();
    if (line === "") {
      inTable = false;
      continue;
    }
    if (/^(=+|-+|\*+|_+)$/.test(line)) {
      continue;
    }
    if (/^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?$/.test(line)) {
      inTable = true;
      continue;
    }
    if (/^\|.*\|$/.test(line) || inTable && line.includes("|")) {
      inTable = true;
      const cells = line.replace(/^\|/, "").replace(/\|$/, "").split("|").map((cell) => cell.trim()).filter((cell) => cell !== "" && !/^:?-{2,}:?$/.test(cell));
      if (cells.length > 0) out.push(cells.join("\uFF0C"));
      continue;
    }
    inTable = false;
    line = line.replace(/^(>\s?)+/, "");
    line = line.replace(/^#{1,6}\s+/, "");
    line = line.replace(/^[-*+]\s+\[[ xX]\]\s+/, "");
    line = line.replace(/^[-*+]\s+/, "");
    line = line.replace(/^\d{1,3}[.)、]\s+/, "");
    line = line.replace(/~~([^~]+)~~/g, "$1");
    line = line.replace(/(\*\*|__)(.+?)\1/g, "$2");
    line = line.replace(/\*([^*\n]+)\*/g, "$1");
    line = line.replace(/(^|[^\w])_([^_\n]+)_(?=[^\w]|$)/g, "$1$2");
    line = line.replace(/\\([\\`*_{}\[\]()#+\-.!>])/g, "$1");
    line = line.replace(/\s+/g, " ").trim();
    if (line !== "") out.push(line);
  }
  let result = out.join("\n");
  result = result.replace(/\n{2,}/g, "\n").trim();
  return result;
}
function chunkForSpeech(text, maxLength = 160, options = {}) {
  const clean = String(text ?? "").replace(/\s+/g, " ").trim();
  if (clean === "") return [];
  const sentences = [];
  let last = 0;
  for (const match of clean.matchAll(new RegExp(SENTENCE_END.source, "gu"))) {
    const end = match.index + match[0].length;
    const piece = clean.slice(last, end).trim();
    if (piece !== "") sentences.push(piece);
    last = end;
  }
  const rest = clean.slice(last).trim();
  if (rest !== "") sentences.push(rest);
  const chunks = [];
  let buffer = "";
  const flush = () => {
    if (buffer.trim() !== "") chunks.push(buffer.trim());
    buffer = "";
  };
  for (const sentence of sentences) {
    if (sentence.length > maxLength) {
      flush();
      chunks.push(...splitLong(sentence, maxLength));
      continue;
    }
    if (options.perSentence) {
      flush();
      chunks.push(sentence);
      continue;
    }
    if (buffer.length + sentence.length > maxLength) flush();
    buffer += sentence;
  }
  flush();
  return chunks;
}
function splitLong(sentence, maxLength) {
  const out = [];
  let rest = sentence;
  while (rest.length > maxLength) {
    const window2 = rest.slice(0, maxLength);
    let cut = -1;
    for (const match of window2.matchAll(new RegExp(SOFT_BREAK.source, "gu"))) {
      cut = match.index + match[0].length;
    }
    if (cut < Math.floor(maxLength * 0.4)) cut = maxLength;
    out.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest !== "") out.push(rest);
  return out;
}

// client/src/tts.js
var PREFERRED_NAMES = ["Xiaoxiao", "Xiaoyi", "Yunxi", "Yunyang", "Huihui", "Yaoyao", "Kangkang", "Tingting", "Meijia", "Sinji", "Ting-Ting"];
function isLocalVoice(voice) {
  return Boolean(voice) && voice.localService === true;
}
function isChineseVoice(voice) {
  if (!voice || typeof voice.lang !== "string") return false;
  return /^(zh|cmn)([-_]|$)/i.test(voice.lang);
}
function filterVoices(voices, settings = {}) {
  const list = Array.isArray(voices) ? voices.filter(Boolean) : [];
  const local = list.filter(isLocalVoice);
  return settings.showCloudVoices ? list : local;
}
function pickVoice(voices, voiceURI) {
  const list = Array.isArray(voices) ? voices : [];
  if (voiceURI) {
    const hit = list.find((voice) => voice.voiceURI === voiceURI);
    if (hit) return hit;
  }
  const chinese = list.filter(isChineseVoice);
  const pool = chinese.length > 0 ? chinese : list;
  if (pool.length === 0) return void 0;
  const mainland = pool.filter((voice) => /^zh[-_]CN/i.test(String(voice.lang || "")) || /^cmn/i.test(String(voice.lang || "")));
  const preferred = mainland.length > 0 ? mainland : pool;
  for (const keyword of PREFERRED_NAMES) {
    const hit = preferred.find((voice) => String(voice.name || "").toLowerCase().includes(keyword.toLowerCase()));
    if (hit) return hit;
  }
  return preferred.find((voice) => voice.default) ?? preferred[0];
}
function describeVoice(voice) {
  if (!voice) return "";
  const lang = String(voice.lang || "").replace("_", "-");
  return lang ? `${voice.name} \xB7 ${lang}` : String(voice.name || "");
}
var SAMPLE_TEXT = "\u4F60\u597D\uFF0C\u6211\u662F\u4F60\u7684\u667A\u80FD\u4F53\u3002\u73B0\u5728\u7528\u8FD9\u4E2A\u97F3\u8272\u548C\u4F60\u8BF4\u8BDD\uFF0C\u542C\u8D77\u6765\u600E\u4E48\u6837\uFF1F";
function clampPitch(value) {
  if (!Number.isFinite(value)) return 1;
  return Math.round(Math.min(2, Math.max(0, value)) * 1e3) / 1e3;
}
function classifySentencePitch(text) {
  const trimmed = String(text ?? "").trim().replace(/[”’」』）)\]】]+$/u, "");
  if (/[?？]$/.test(trimmed)) return "question";
  if (/[!！]$/.test(trimmed)) return "exclamation";
  if (/(…|\.{3})$/.test(trimmed)) return "ellipsis";
  return "statement";
}
function planSentencePitches(chunks, settings = {}) {
  const list = Array.isArray(chunks) ? chunks : [];
  const base = Number.isFinite(settings.pitch) ? settings.pitch : 1;
  const range = Number.isFinite(settings.pitchRange) ? Math.max(0, Math.min(2, settings.pitchRange)) : 1;
  const autoPitch = settings.autoPitch !== false;
  if (!autoPitch || range === 0 || list.length === 0) return list.map(() => clampPitch(base));
  const types = list.map(classifySentencePitch);
  return list.map((_chunk, index) => {
    const type = types[index];
    const position = list.length > 1 ? index / (list.length - 1) : 0.5;
    let offset = 0;
    if (type === "question") offset = 0.12;
    else if (type === "exclamation") offset = 0.16;
    else if (type === "ellipsis") offset = -0.08;
    else offset = 0.04 - 0.08 * position;
    if (index > 0 && types[index - 1] === type) offset += index % 2 === 1 ? 0.035 : -0.035;
    return clampPitch(base + offset * range);
  });
}
function createTts(options = {}) {
  const getSettings = options.getSettings ?? (() => normalizeSettings({}));
  const env = options.env ?? {};
  const getSynth = env.getSynth ?? (() => typeof window !== "undefined" ? window.speechSynthesis : void 0);
  const getUtterance = env.getUtterance ?? (() => globalThis.SpeechSynthesisUtterance);
  const getVoices = env.getVoices ?? (() => {
    const synth = getSynth();
    try {
      return synth && typeof synth.getVoices === "function" ? synth.getVoices() : [];
    } catch {
      return [];
    }
  });
  const setTimer = env.setTimeout ?? ((fn, ms) => setTimeout(fn, ms));
  const clearTimer = env.clearTimeout ?? ((handle) => clearTimeout(handle));
  let state = { phase: "idle", messageId: null, sampling: false, error: null, voiceName: null, chunkCount: 0 };
  let currentRun = null;
  let runSeq = 0;
  const setState = (next) => {
    state = next;
    try {
      options.onChange?.(state);
    } catch (error) {
      console.error("[ru-shi-wo-wen] tts onChange", error);
    }
  };
  function availableVoices() {
    return filterVoices(getVoices(), getSettings());
  }
  function currentVoice(voices = availableVoices()) {
    const s = getSettings();
    return pickVoice(voices, s.voiceURI);
  }
  function finish(run, error = null) {
    if (currentRun !== run) return;
    if (run.timer != null) {
      clearTimer(run.timer);
      run.timer = null;
    }
    currentRun = null;
    setState({ phase: "idle", messageId: null, sampling: false, error, voiceName: run.voiceName, chunkCount: 0 });
  }
  function speak(request) {
    const text = typeof request?.text === "string" ? request.text : "";
    const clean = toSpeechText(text);
    const settings = getSettings();
    const chunks = chunkForSpeech(clean, 160, { perSentence: true });
    const pitches = planSentencePitches(chunks, settings);
    stop("replaced");
    if (chunks.length === 0) {
      setState({ ...state, phase: "idle", messageId: null, sampling: false, error: null });
      return { ok: false, reason: "empty" };
    }
    const synth = getSynth();
    const Utterance = getUtterance();
    if (!synth || typeof synth.speak !== "function" || typeof Utterance !== "function") {
      const error = "\u5F53\u524D\u6D4F\u89C8\u5668\u4E0D\u652F\u6301\u8BED\u97F3\u5408\u6210\uFF08speechSynthesis\uFF09\uFF0C\u65E0\u6CD5\u6717\u8BFB";
      setState({ phase: "idle", messageId: null, sampling: false, error, voiceName: null, chunkCount: 0 });
      return { ok: false, reason: error };
    }
    const voices = availableVoices();
    if (voices.length === 0) {
      const error = settings.showCloudVoices ? "\u5F53\u524D\u73AF\u5883\u6CA1\u6709\u53EF\u7528\u7684\u8BED\u97F3\u5408\u6210\u97F3\u8272" : "\u5F53\u524D\u7CFB\u7EDF\u6CA1\u6709\u53EF\u7528\u7684\u672C\u5730\u97F3\u8272\u3002\u8BF7\u5728\u64CD\u4F5C\u7CFB\u7EDF\u91CC\u5B89\u88C5\u8BED\u97F3\uFF08Windows\uFF1A\u8BBE\u7F6E-\u65F6\u95F4\u548C\u8BED\u8A00-\u8BED\u97F3\uFF1BmacOS\uFF1A\u7CFB\u7EDF\u8BBE\u7F6E-\u8F85\u52A9\u529F\u80FD-\u6717\u8BFB\u5185\u5BB9\uFF09\uFF0C\u6216\u52FE\u9009\u300C\u5217\u51FA\u4E91\u7AEF\u97F3\u8272\u300D\uFF08\u9700\u8981\u8054\u7F51\uFF09";
      setState({ phase: "idle", messageId: null, sampling: false, error, voiceName: null, chunkCount: 0 });
      return { ok: false, reason: error };
    }
    const voice = currentVoice(voices);
    const run = {
      id: ++runSeq,
      messageId: request.messageId ?? null,
      sampling: Boolean(request.sample),
      cancelled: false,
      settled: 0,
      total: chunks.length,
      timer: null,
      voiceName: voice ? describeVoice(voice) : null
    };
    currentRun = run;
    setState({ phase: "speaking", messageId: run.messageId, sampling: run.sampling, error: null, voiceName: run.voiceName, chunkCount: chunks.length });
    const estimatedMs = Math.max(5e3, Math.round(clean.length * 280 / Math.max(0.5, settings.rate)) + 4e3);
    run.timer = setTimer(() => {
      finish(run);
    }, estimatedMs);
    const finishChunk = () => {
      if (currentRun !== run || run.cancelled) return;
      run.settled += 1;
      if (run.settled >= run.total) finish(run);
    };
    try {
      if (typeof synth.cancel === "function") synth.cancel();
      if (typeof synth.resume === "function") synth.resume();
      for (let index = 0; index < chunks.length; index++) {
        const chunk = chunks[index];
        const utterance = new Utterance(chunk);
        utterance.lang = voice?.lang || "zh-CN";
        if (voice) utterance.voice = voice;
        else if (voice === void 0) utterance.lang = "zh-CN";
        utterance.rate = settings.rate;
        utterance.pitch = pitches[index];
        utterance.volume = settings.volume;
        const chunkIndexSeed = run.settled;
        utterance.onend = () => {
          void chunkIndexSeed;
          finishChunk();
        };
        utterance.onerror = (event) => {
          if (currentRun !== run || run.cancelled) return;
          const reason = event?.error || "speech-error";
          if (reason === "interrupted" || reason === "canceled") return;
          finish(run, `\u6717\u8BFB\u5931\u8D25\uFF08${reason}\uFF09`);
        };
        synth.speak(utterance);
      }
    } catch (error) {
      finish(run, error instanceof Error ? error.message : String(error));
      return { ok: false, reason: error instanceof Error ? error.message : String(error) };
    }
    return { ok: true, voiceName: run.voiceName, chunkCount: chunks.length };
  }
  function stop(reason = "user") {
    const run = currentRun;
    if (run == null) {
      const synth2 = getSynth();
      try {
        if (synth2 && typeof synth2.cancel === "function") synth2.cancel();
      } catch {
      }
      return;
    }
    run.cancelled = true;
    currentRun = null;
    if (run.timer != null) {
      clearTimer(run.timer);
      run.timer = null;
    }
    const synth = getSynth();
    try {
      if (synth && typeof synth.cancel === "function") synth.cancel();
    } catch {
    }
    setState({ phase: "idle", messageId: null, sampling: false, error: null, voiceName: run.voiceName, chunkCount: 0 });
    void reason;
  }
  function sample() {
    if (state.phase === "speaking" && state.sampling) {
      stop("sample-stop");
      return { ok: true, stopped: true };
    }
    return speak({ text: SAMPLE_TEXT, messageId: "__sample__", sample: true });
  }
  return {
    speak,
    stop,
    sample,
    availableVoices,
    currentVoice: () => currentVoice(),
    currentVoiceName: () => {
      const v = currentVoice();
      return v ? describeVoice(v) : "";
    },
    getState: () => state,
    isSpeaking: () => state.phase === "speaking"
  };
}

// client/src/stt.js
var LOCAL_PROVIDER_PREFERENCE = "sensevoice-local";
function pickLocalProvider(catalog) {
  const providers = catalog && Array.isArray(catalog.providers) ? catalog.providers : [];
  return providers.find((p) => p && p.id === LOCAL_PROVIDER_PREFERENCE && p.location !== "cloud") ?? providers.find((p) => p && p.location === "host-local");
}
var USABLE_PHASES = /* @__PURE__ */ new Set(["ready", "standby", "waking"]);
var BUSY_PHASES = /* @__PURE__ */ new Set(["downloading", "checking", "loading", "waking", "cancelling"]);
function describePreparation(provider, connected = true) {
  if (!connected) {
    return {
      kind: "disconnected",
      usable: false,
      label: "\u672A\u542F\u7528\u8BED\u97F3\u8F93\u5165 Bundle",
      percent: null,
      detail: "\u8BF7\u5728 DSH \u63D2\u4EF6\u7BA1\u7406\u4E2D\u542F\u7528\u300C\u8BED\u97F3\u8F93\u5165\u300DBundle\uFF08\u542B\u672C\u5730 SenseVoice \u8BC6\u522B\uFF09\uFF0C\u7136\u540E\u5237\u65B0\u6216\u91CD\u65B0\u6253\u5F00\u672C\u9875\u9762\u3002"
    };
  }
  if (!provider) {
    return {
      kind: "missing",
      usable: false,
      label: "\u6CA1\u6709\u672C\u5730\u8BC6\u522B\u5668",
      percent: null,
      detail: "\u5F53\u524D DSH \u914D\u7F6E\u91CC\u6CA1\u6709 location \u4E3A host-local \u7684\u8BED\u97F3\u8BC6\u522B Provider\u3002\u8BF7\u542F\u7528\u300C\u8BED\u97F3\u8F93\u5165\u300DBundle\uFF1B0.2.2-rc.5 \u81EA\u5E26 sensevoice-local\uFF0C0.3.x \u9700\u540C\u65F6\u4FDD\u7559 sensevoice-local Provider\u3002"
    };
  }
  const prep = provider.preparation || { phase: "unprepared" };
  const phase = prep.phase;
  if (USABLE_PHASES.has(phase)) {
    return { kind: "ready", usable: true, label: "\u672C\u5730\u8BC6\u522B\u5C31\u7EEA", percent: null, detail: "SenseVoice \u672C\u5730\u6A21\u578B\u5DF2\u5C31\u7EEA\uFF0C\u65AD\u7F51\u4E5F\u80FD\u8BC6\u522B\u3002\u7B2C\u4E00\u6B21\u5F55\u97F3\u65F6\u624D\u5524\u9192\u8FDB\u7A0B\uFF0C\u53EF\u80FD\u9700\u8981\u4E00\u4E24\u79D2\u3002" };
  }
  if (phase === "downloading") {
    const total = Number(prep.totalBytes) || 0;
    const done = Number(prep.completedBytes) || 0;
    const percent = total > 0 ? Math.min(100, Math.round(done / total * 100)) : null;
    return {
      kind: "busy",
      usable: false,
      percent,
      label: percent == null ? "\u6B63\u5728\u4E0B\u8F7D\u79BB\u7EBF\u6A21\u578B\u2026" : `\u6B63\u5728\u4E0B\u8F7D\u79BB\u7EBF\u6A21\u578B ${percent}%`,
      detail: total > 0 ? `\u8FD9\u662F\u552F\u4E00\u4E00\u6B21\u8054\u7F51\uFF1A\u4E0B\u8F7D\u672C\u5730\u8BC6\u522B\u6A21\u578B\uFF08\u7EA6 ${Math.round(total / 1024 / 1024)} MB\uFF09\uFF0C\u5B8C\u6210\u540E\u5373\u53EF\u79BB\u7EBF\u4F7F\u7528\u3002` : "\u6B63\u5728\u4E0B\u8F7D\u672C\u5730\u8BC6\u522B\u6A21\u578B\uFF0C\u5B8C\u6210\u540E\u5373\u53EF\u79BB\u7EBF\u4F7F\u7528\u3002"
    };
  }
  if (BUSY_PHASES.has(phase)) {
    return { kind: "busy", usable: false, label: "\u6B63\u5728\u51C6\u5907\u672C\u5730\u6A21\u578B\u2026", percent: null, detail: "\u6B63\u5728\u6821\u9A8C\u5E76\u52A0\u8F7D\u672C\u5730\u8BC6\u522B\u6A21\u578B\u3002" };
  }
  if (phase === "failed") {
    return {
      kind: "failed",
      usable: false,
      percent: null,
      label: "\u672C\u5730\u6A21\u578B\u51C6\u5907\u5931\u8D25",
      detail: prep.message ? `\u51C6\u5907\u5931\u8D25\uFF1A${prep.message}` : "\u51C6\u5907\u5931\u8D25\uFF0C\u53EF\u91CD\u8BD5\u3002\u82E5\u5B8C\u5168\u79BB\u7EBF\uFF0C\u8BF7\u9884\u5148\u653E\u7F6E\u6A21\u578B\u76EE\u5F55\u3002"
    };
  }
  if (phase === "unavailable") {
    return { kind: "unavailable", usable: false, label: "\u672C\u5730\u8BC6\u522B\u4E0D\u53EF\u7528", percent: null, detail: "\u672C\u5730\u8BC6\u522B Provider \u62A5\u544A\u4E0D\u53EF\u7528\uFF1B\u8BF7\u68C0\u67E5 DSH \u7684\u8BED\u97F3\u8F93\u5165\u914D\u7F6E\u3002" };
  }
  if (phase === "cancelled") {
    return { kind: "unprepared", usable: false, label: "\u6A21\u578B\u51C6\u5907\u5DF2\u53D6\u6D88", percent: null, detail: "\u70B9\u51FB\u300C\u51C6\u5907\u79BB\u7EBF\u6A21\u578B\u300D\u53EF\u91CD\u65B0\u5F00\u59CB\u4E0B\u8F7D\u3002" };
  }
  return {
    kind: "unprepared",
    usable: false,
    label: "\u672C\u5730\u6A21\u578B\u5C1A\u672A\u51C6\u5907",
    percent: null,
    detail: "\u9996\u6B21\u4F7F\u7528\u9700\u8981\u51C6\u5907\u4E00\u6B21\u79BB\u7EBF\u6A21\u578B\uFF08SenseVoiceSmall int8 \u7EA6 239 MB\uFF0C\u53EA\u4E0B\u8F7D\u4E00\u6B21\uFF09\u3002\u5B8C\u6210\u540E\u65AD\u7F51\u4E5F\u80FD\u8BC6\u522B\u3002"
  };
}
var SpeechBridgeError = class extends Error {
  constructor(code, message) {
    super(message);
    this.name = "SpeechBridgeError";
    this.code = code;
  }
};
function describeTranscribeError(error) {
  if (!error) return "\u8BC6\u522B\u5931\u8D25";
  const code = error.code;
  const details = error.details || {};
  if (code === "speech/invalid-audio") {
    return details.reason === "too-long" ? "\u8FD9\u6BB5\u5F55\u97F3\u8D85\u8FC7\u4E86\u8BC6\u522B\u670D\u52A1\u7684\u65F6\u957F\u4E0A\u9650\uFF0C\u8BF7\u7F29\u77ED\u540E\u518D\u8BF4\u4E00\u6B21" : "\u5F55\u97F3\u683C\u5F0F\u4E0D\u53D7\u652F\u6301\u6216\u8D85\u8FC7\u65F6\u957F\u9650\u5236";
  }
  if (code === "speech/transcription-failed") {
    const inner = details.code;
    const map = {
      "invalid-audio": "\u5F55\u97F3\u683C\u5F0F\u4E0D\u53D7\u652F\u6301\u6216\u8D85\u8FC7\u65F6\u957F\u9650\u5236",
      "timeout": "\u672C\u5730\u8BC6\u522B\u8D85\u65F6\uFF0C\u8BF7\u518D\u8BF4\u4E00\u6B21",
      "service-error": "\u672C\u5730\u8BC6\u522B\u670D\u52A1\u51FA\u9519\uFF0C\u8BF7\u518D\u8BF4\u4E00\u6B21",
      "service-unavailable": "\u672C\u5730\u8BC6\u522B\u670D\u52A1\u6682\u4E0D\u53EF\u7528\uFF0C\u8BF7\u786E\u8BA4\u6A21\u578B\u5DF2\u51C6\u5907\u5B8C\u6210",
      "rate-limited": "\u8BC6\u522B\u8BF7\u6C42\u8FC7\u4E8E\u9891\u7E41\uFF0C\u8BF7\u7A0D\u540E\u518D\u8BD5",
      "sign-in-required": "\u5F53\u524D\u8BC6\u522B\u901A\u9053\u9700\u8981\u767B\u5F55\uFF1B\u672C\u63D2\u4EF6\u53EA\u4F7F\u7528\u672C\u5730\u8BC6\u522B\uFF0C\u8BF7\u786E\u8BA4\u5DF2\u542F\u7528 sensevoice-local",
      "api-key-invalid": "\u8BC6\u522B\u901A\u9053\u51ED\u636E\u65E0\u6548\uFF1B\u672C\u63D2\u4EF6\u53EA\u4F7F\u7528\u672C\u5730\u8BC6\u522B",
      "quota-exceeded": "\u8BC6\u522B\u989D\u5EA6\u5DF2\u7528\u5C3D\uFF1B\u672C\u63D2\u4EF6\u53EA\u4F7F\u7528\u672C\u5730\u8BC6\u522B"
    };
    if (inner && map[inner]) return map[inner];
  }
  if (typeof error.message === "string" && error.message.trim() !== "") return `\u8BC6\u522B\u5931\u8D25\uFF1A${error.message}`;
  return "\u8BC6\u522B\u5931\u8D25";
}
function createSpeechBridge(options = {}) {
  let remote = null;
  let ns = null;
  let stream = null;
  let streamDisposing = null;
  let followGeneration = 0;
  let refreshGeneration = 0;
  let pollTimer = null;
  let state = {
    attached: false,
    connected: false,
    catalog: null,
    error: null,
    preparing: false
  };
  const emit = (next) => {
    state = next;
    try {
      options.onChange?.(state);
    } catch (error) {
      console.error("[ru-shi-wo-wen] speech onChange", error);
    }
  };
  const patch = (partial) => emit({ ...state, ...partial });
  const stopPolling = () => {
    if (pollTimer != null) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  };
  const maybePoll = () => {
    const provider = pickLocalProvider(state.catalog);
    const phase = provider?.preparation?.phase;
    if (BUSY_PHASES.has(phase)) {
      if (pollTimer == null) {
        pollTimer = setInterval(() => {
          void refresh();
        }, 1200);
      }
    } else {
      stopPolling();
    }
  };
  async function refresh() {
    const currentNs = ns;
    if (!currentNs) return;
    const generation = ++refreshGeneration;
    try {
      const result = await currentNs.catalog();
      if (generation !== refreshGeneration || ns !== currentNs) return;
      if (result && result.ok) {
        emit({ ...state, connected: true, catalog: result.value, error: null });
        maybePoll();
      } else if (result && !result.ok) {
        patch({ error: result.error?.message ?? "\u8BFB\u53D6\u8BED\u97F3\u8BC6\u522B\u76EE\u5F55\u5931\u8D25" });
      }
    } catch (error) {
      if (generation !== refreshGeneration || ns !== currentNs) return;
      patch({ connected: false, error: error instanceof Error ? error.message : String(error) });
    }
  }
  function attach(remoteService, speechNamespace) {
    remote = remoteService;
    ns = speechNamespace;
    emit({ ...state, attached: true, connected: true, error: null });
    void refresh();
    if (remote && typeof remote.$stream === "function" && typeof ns.follow === "function") {
      const generation = ++followGeneration;
      try {
        stream = remote.$stream({
          name: "ru-shi-wo-wen speech readiness",
          open: (signal) => ns.follow(signal),
          ended: () => new Error("speech catalog stream ended"),
          carrierFailed: () => {
            patch({ connected: false });
          }
        });
        streamDisposing = (async () => {
          try {
            for await (const item of stream) {
              if (generation !== followGeneration) break;
              const catalog = item && typeof item === "object" && "value" in item ? item.value : item;
              item?.accept?.();
              emit({ ...state, connected: true, catalog, error: null });
              maybePoll();
            }
          } catch {
            if (generation === followGeneration) patch({ connected: false });
          }
        })();
      } catch {
        stream = null;
      }
    }
  }
  async function detach() {
    ++followGeneration;
    stopPolling();
    const disposing = streamDisposing;
    const handle = stream;
    stream = null;
    streamDisposing = null;
    remote = null;
    ns = null;
    try {
      await handle?.dispose?.();
    } catch {
    }
    try {
      await disposing;
    } catch {
    }
    emit({ attached: false, connected: false, catalog: null, error: null, preparing: false });
  }
  function localProvider() {
    return pickLocalProvider(state.catalog);
  }
  function preparation() {
    return describePreparation(localProvider(), state.connected);
  }
  async function prepare() {
    if (!ns) throw new SpeechBridgeError("not-attached", "\u5C1A\u672A\u8FDE\u63A5\u5230 DSH \u8BED\u97F3\u8BC6\u522B\u670D\u52A1\uFF1A\u8BF7\u5148\u542F\u7528\u300C\u8BED\u97F3\u8F93\u5165\u300DBundle");
    const provider = localProvider();
    if (!provider) throw new SpeechBridgeError("no-local-provider", "\u6CA1\u6709\u53EF\u7528\u7684\u672C\u5730\u8BC6\u522B Provider");
    patch({ preparing: true, error: null });
    try {
      const result = await ns.prepare(provider.id, void 0);
      if (result && !result.ok) {
        throw new SpeechBridgeError(result.error?.code ?? "prepare-failed", result.error?.message ?? "\u51C6\u5907\u672C\u5730\u6A21\u578B\u5931\u8D25");
      }
      await refresh();
      maybePoll();
    } catch (error) {
      patch({ preparing: false });
      if (error instanceof SpeechBridgeError) throw error;
      throw new SpeechBridgeError("prepare-failed", error instanceof Error ? error.message : String(error));
    } finally {
      patch({ preparing: false });
    }
  }
  async function cancelPrepare() {
    if (!ns) return;
    const provider = localProvider();
    if (!provider) return;
    try {
      await ns.cancelPreparation?.(provider.id);
    } catch {
    }
    await refresh();
  }
  async function transcribe(audioBase64, opts = {}) {
    if (!ns) throw new SpeechBridgeError("not-attached", "\u672A\u542F\u7528\u8BED\u97F3\u8F93\u5165 Bundle\uFF0C\u6682\u65F6\u65E0\u6CD5\u8BC6\u522B");
    const provider = localProvider();
    if (!provider) throw new SpeechBridgeError("no-local-provider", "\u6CA1\u6709\u53EF\u7528\u7684\u672C\u5730\u8BC6\u522B\u5668");
    const prep = describePreparation(provider, state.connected);
    if (!prep.usable) throw new SpeechBridgeError("not-ready", prep.kind === "busy" ? "\u672C\u5730\u6A21\u578B\u8FD8\u5728\u51C6\u5907\u4E2D\uFF0C\u8BF7\u7A0D\u5019" : prep.label);
    const supported = Array.isArray(provider.languages) ? provider.languages : ["auto"];
    const want = typeof opts.language === "string" ? opts.language : "auto";
    const language = supported.includes(want) ? want : "auto";
    const request = { audioBase64, providerId: provider.id, language };
    let result;
    try {
      result = await ns.transcribe(request, opts.signal);
    } catch (error) {
      if (opts.signal?.aborted) throw error;
      throw new SpeechBridgeError("transport", error instanceof Error ? error.message : String(error));
    }
    if (!result || !result.ok) throw new SpeechBridgeError(result?.error?.code ?? "transcription-failed", describeTranscribeError(result?.error));
    const text = typeof result.value?.text === "string" ? result.value.text.trim() : "";
    return { text };
  }
  return {
    getState: () => state,
    subscribe(listener) {
      return () => {
      };
    },
    attach,
    detach,
    refresh,
    localProvider,
    preparation,
    prepare,
    cancelPrepare,
    transcribe
  };
}

// client/src/vad.js
var VadMachine = class {
  /**
   * @param {{
   *   thresholdDb?: number,
   *   silenceMs?: number,
   *   minSpeechMs?: number,
   *   maxUtteranceMs?: number,
   *   frameMs?: number,
   *   startFrames?: number,
   *   releaseHysteresisDb?: number,
   * }} [options]
   */
  constructor(options = {}) {
    this.frameMs = options.frameMs ?? 50;
    this.cfg = {
      thresholdDb: options.thresholdDb ?? -45,
      silenceMs: options.silenceMs ?? 900,
      minSpeechMs: options.minSpeechMs ?? 250,
      maxUtteranceMs: options.maxUtteranceMs ?? 15e3,
      startFrames: Math.max(1, options.startFrames ?? 2),
      releaseHysteresisDb: options.releaseHysteresisDb ?? 6
    };
    this.inSpeech = false;
    this.aboveCount = 0;
    this.startAt = 0;
    this.lastVoiceAt = 0;
    this.silenceSince = null;
    this.peakDb = -Infinity;
  }
  /** 更新阈值 / 时长参数（正在说话时生效于当前句）。 */
  configure(partial) {
    Object.assign(this.cfg, partial);
    if (this.cfg.startFrames < 1) this.cfg.startFrames = 1;
  }
  /** 回到静默状态（取消当前句）。 */
  reset() {
    this.inSpeech = false;
    this.aboveCount = 0;
    this.startAt = 0;
    this.lastVoiceAt = 0;
    this.silenceSince = null;
    this.peakDb = -Infinity;
  }
  /**
   * @param {number} db 当前帧 dBFS（静音约 -80，正常说话 -35 ~ -10）
   * @param {number} nowMs 单调时间戳（ms）
   * @returns {Array<{type:'speech-start'}|{type:'speech-end',durationMs:number,peakDb:number,truncated?:boolean}|{type:'speech-discard',durationMs:number,reason:'too-short'}>}
   */
  push(db, nowMs) {
    const events = [];
    const cfg = this.cfg;
    if (!this.inSpeech) {
      if (db >= cfg.thresholdDb) {
        this.aboveCount += 1;
        if (this.aboveCount >= cfg.startFrames) {
          this.inSpeech = true;
          this.startAt = nowMs - (cfg.startFrames - 1) * this.frameMs;
          this.lastVoiceAt = nowMs;
          this.silenceSince = null;
          this.peakDb = db;
          events.push({ type: "speech-start" });
        }
      } else {
        this.aboveCount = 0;
      }
      return events;
    }
    if (db > this.peakDb) this.peakDb = db;
    if (db >= cfg.thresholdDb - cfg.releaseHysteresisDb) {
      this.lastVoiceAt = nowMs;
      this.silenceSince = null;
    } else if (this.silenceSince == null) {
      this.silenceSince = nowMs;
    }
    const elapsed = nowMs - this.startAt;
    if (this.silenceSince != null && nowMs - this.silenceSince >= cfg.silenceMs) {
      this.finish(elapsed, nowMs, false, events);
    } else if (elapsed >= cfg.maxUtteranceMs) {
      this.finish(elapsed, nowMs, true, events);
    }
    return events;
  }
  finish(elapsed, nowMs, truncated, events) {
    const voiceDuration = Math.max(0, this.lastVoiceAt - this.startAt);
    if (voiceDuration >= this.cfg.minSpeechMs) {
      events.push({
        type: "speech-end",
        durationMs: Math.min(elapsed, nowMs - this.startAt),
        peakDb: Number.isFinite(this.peakDb) ? this.peakDb : -80,
        ...truncated ? { truncated: true } : {}
      });
    } else {
      events.push({ type: "speech-discard", durationMs: voiceDuration, reason: "too-short" });
    }
    this.reset();
  }
};
function frameLevel(samples) {
  let sum = 0;
  for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
  const rms = Math.sqrt(sum / Math.max(1, samples.length));
  const db = rms <= 1e-7 ? -100 : 20 * Math.log10(rms);
  return { db, rms };
}

// client/src/wav.js
var TARGET_SAMPLE_RATE = 16e3;
function encodeWave(samples, sampleRate = TARGET_SAMPLE_RATE) {
  const bytes = new Uint8Array(44 + samples.length * 2);
  const view = new DataView(bytes.buffer);
  const writeAscii = (at, value) => {
    for (let i = 0; i < value.length; i++) bytes[at + i] = value.charCodeAt(i);
  };
  writeAscii(0, "RIFF");
  view.setUint32(4, bytes.length - 8, true);
  writeAscii(8, "WAVE");
  writeAscii(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(36, "data");
  view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, Math.round(clamped * (clamped < 0 ? 32768 : 32767)), true);
  }
  return bytes;
}
function bytesToBase64(bytes) {
  let binary = "";
  const step = 8192;
  for (let i = 0; i < bytes.length; i += step) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + step));
  }
  return btoa(binary);
}
async function resampleTo16kMono(decoded, context, maxSeconds = 30) {
  const seconds = Math.min(decoded.duration, maxSeconds);
  const frames = Math.max(1, Math.floor(seconds * TARGET_SAMPLE_RATE));
  const OfflineCtor = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
  if (!OfflineCtor) throw new Error("\u5F53\u524D\u6D4F\u89C8\u5668\u4E0D\u652F\u6301\u79BB\u7EBF\u91CD\u91C7\u6837\uFF08OfflineAudioContext\uFF09");
  const offline = new OfflineCtor(1, frames, TARGET_SAMPLE_RATE);
  const source = offline.createBufferSource();
  source.buffer = decoded;
  source.connect(offline.destination);
  source.start(0);
  const rendered = await offline.startRendering();
  return rendered.getChannelData(0);
}

// client/src/pitch.js
var TARGET_RATE = 8e3;
var FRAME_SECONDS = 0.04;
var HOP_SECONDS = 0.02;
var MIN_RMS = 35e-4;
var VOICED_CORR = 0.5;
function round(value, digits = 1) {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}
function median(values) {
  if (!values || values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}
function percentile(sortedValues, p) {
  if (!sortedValues || sortedValues.length === 0) return 0;
  if (sortedValues.length === 1) return sortedValues[0];
  const pos = Math.max(0, Math.min(1, p)) * (sortedValues.length - 1);
  const lower = Math.floor(pos);
  const upper = Math.ceil(pos);
  if (lower === upper) return sortedValues[lower];
  return sortedValues[lower] + (sortedValues[upper] - sortedValues[lower]) * (pos - lower);
}
function downmixAndDownsample(input, sampleRate) {
  const factor = Math.max(1, Math.round(sampleRate / TARGET_RATE));
  const rate = sampleRate / factor;
  if (factor === 1) return { data: input, rate };
  const outLength = Math.floor(input.length / factor);
  const out = new Float32Array(outLength);
  for (let i = 0; i < outLength; i++) {
    let sum = 0;
    const offset = i * factor;
    for (let j = 0; j < factor; j++) sum += input[offset + j] || 0;
    out[i] = sum / factor;
  }
  return { data: out, rate };
}
function analyzePitch(input, sampleRate = 16e3, options = {}) {
  if (!input || input.length === 0) return null;
  if (!Number.isFinite(sampleRate) || sampleRate < 2e3) return null;
  const minHz = options.minHz ?? 65;
  const maxHz = options.maxHz ?? 500;
  if (!(minHz > 20 && maxHz > minHz)) return null;
  if (input.length < Math.floor(sampleRate * 0.15)) return null;
  const { data, rate } = downmixAndDownsample(input, sampleRate);
  const frameLen = Math.round(rate * FRAME_SECONDS);
  const hop = Math.max(1, Math.round(rate * HOP_SECONDS));
  if (data.length < frameLen) return null;
  const minLag = Math.max(2, Math.floor(rate / maxHz));
  const maxLag = Math.min(frameLen - 8, Math.ceil(rate / minHz));
  if (maxLag <= minLag + 1) return null;
  const totalFrames = Math.floor((data.length - frameLen) / hop) + 1;
  const voiced = [];
  const corr = new Float32Array(maxLag + 1);
  for (let f = 0; f < totalFrames; f++) {
    const start = f * hop;
    let mean = 0;
    for (let i = 0; i < frameLen; i++) mean += data[start + i];
    mean /= frameLen;
    let energy = 0;
    for (let i = 0; i < frameLen; i++) {
      const x = data[start + i] - mean;
      energy += x * x;
    }
    if (Math.sqrt(energy / frameLen) < MIN_RMS) continue;
    let bestLag = -1;
    let bestR = 0;
    corr.fill(0);
    for (let lag = minLag; lag <= maxLag; lag++) {
      const n2 = frameLen - lag;
      let num = 0;
      let s0 = 0;
      let s1 = 0;
      for (let i = 0; i < n2; i++) {
        const a = data[start + i] - mean;
        const b = data[start + i + lag] - mean;
        num += a * b;
        s0 += a * a;
        s1 += b * b;
      }
      const r = s0 > 0 && s1 > 0 ? num / Math.sqrt(s0 * s1) : 0;
      corr[lag] = r;
      if (r > bestR) {
        bestR = r;
        bestLag = lag;
      }
    }
    if (bestR < VOICED_CORR || bestLag < 0) continue;
    let chosen = bestLag;
    const strong = Math.max(0.55, bestR * 0.9);
    for (let lag = minLag + 1; lag < maxLag; lag++) {
      if (corr[lag] >= strong && corr[lag] >= corr[lag - 1] && corr[lag] >= corr[lag + 1]) {
        chosen = lag;
        break;
      }
    }
    let precise = chosen;
    if (chosen > minLag && chosen < maxLag) {
      const a = corr[chosen - 1];
      const b = corr[chosen];
      const c = corr[chosen + 1];
      const denom = a - 2 * b + c;
      if (Math.abs(denom) > 1e-9) {
        const delta = 0.5 * (a - c) / denom;
        if (Math.abs(delta) < 1) precise = chosen + delta;
      }
    }
    const hz = rate / precise;
    if (!(hz >= minHz && hz <= maxHz)) continue;
    voiced.push({ t: (start + frameLen / 2) / rate, hz });
  }
  if (voiced.length < 5) return null;
  const smoothed = voiced.map((frame, index) => ({
    ...frame,
    hz: median(voiced.slice(Math.max(0, index - 2), Math.min(voiced.length, index + 3)).map((item) => item.hz))
  }));
  const n = smoothed.length;
  const sorted = smoothed.map((frame) => frame.hz).sort((a, b) => a - b);
  const f0Median = median(sorted);
  const f0Low = percentile(sorted, 0.1);
  const f0High = percentile(sorted, 0.9);
  const rangeSt = 12 * Math.log2(Math.max(1, f0High) / Math.max(1, f0Low));
  const edgeCount = Math.max(1, Math.floor(n / 3));
  const startHz = median(smoothed.slice(0, edgeCount).map((frame) => frame.hz));
  const endHz = median(smoothed.slice(Math.max(0, n - edgeCount)).map((frame) => frame.hz));
  const deltaSt = 12 * Math.log2(Math.max(1, endHz) / Math.max(1, startHz));
  const tailStart = Math.max(0, Math.floor(n * 0.85));
  const tailEnd = Math.max(tailStart + 1, n);
  const prevStart = Math.max(0, Math.floor(n * 0.6));
  const prevEnd = Math.max(prevStart + 1, Math.min(tailStart, n));
  const tailHz = median(smoothed.slice(tailStart, tailEnd).map((frame) => frame.hz));
  const prevHz = median(smoothed.slice(prevStart, prevEnd).map((frame) => frame.hz));
  const tailDeltaSt = 12 * Math.log2(Math.max(1, tailHz) / Math.max(1, prevHz));
  const trendThreshold = options.trendThresholdSt ?? 1.5;
  const tailThreshold = options.tailThresholdSt ?? 2;
  const rangeThreshold = options.rangeThresholdSt ?? 4;
  let trend = "flat";
  if (rangeSt >= rangeThreshold && Math.abs(deltaSt) < rangeSt * 0.38) trend = "wave";
  else if (deltaSt >= trendThreshold) trend = "rising";
  else if (deltaSt <= -trendThreshold) trend = "falling";
  else if (rangeSt >= rangeThreshold) trend = "wave";
  let tail = "flat";
  if (tailDeltaSt >= tailThreshold) tail = "rising";
  else if (tailDeltaSt <= -tailThreshold) tail = "falling";
  const contourPoints = 16;
  const contour = [];
  for (let i = 0; i < contourPoints; i++) {
    const from = Math.floor(i * n / contourPoints);
    const to = Math.max(from + 1, Math.floor((i + 1) * n / contourPoints));
    contour.push(Math.round(median(smoothed.slice(from, Math.min(n, to)).map((frame) => frame.hz))));
  }
  return {
    f0Median: round(f0Median, 1),
    f0Low: round(f0Low, 1),
    f0High: round(f0High, 1),
    startHz: round(startHz, 1),
    endHz: round(endHz, 1),
    rangeSt: round(rangeSt, 2),
    deltaSt: round(deltaSt, 2),
    tailDeltaSt: round(tailDeltaSt, 2),
    trend,
    tail,
    contour,
    voicedRatio: round(voiced.length / Math.max(1, totalFrames), 2),
    voicedFrames: voiced.length
  };
}
var TREND_LABELS = {
  rising: "\u97F3\u9AD8\u4E0A\u626C",
  falling: "\u97F3\u9AD8\u4E0B\u964D",
  wave: "\u97F3\u9AD8\u8D77\u4F0F",
  flat: "\u97F3\u9AD8\u5E73\u7F13"
};
function describeProsody(prosody) {
  if (!prosody || !Number.isFinite(prosody.f0Median) || !Number.isFinite(prosody.rangeSt)) {
    return { label: "", tail: "", summary: "", note: "" };
  }
  const trend = TREND_LABELS[prosody.trend] || "\u97F3\u9AD8\u53D8\u5316";
  let tail = "";
  if (prosody.tail === "rising" && prosody.trend !== "rising") tail = "\u5C3E\u97F3\u4E0A\u626C";
  else if (prosody.tail === "falling" && prosody.trend !== "falling") tail = "\u5C3E\u97F3\u4E0B\u964D";
  const tailSuffix = tail ? `\uFF0C${tail}` : "";
  const hzText = prosody.trend === "flat" ? `\u7EA6 ${Math.round(prosody.f0Median)} Hz` : `${Math.round(prosody.startHz)}\u2192${Math.round(prosody.endHz)} Hz`;
  const rangeText = Number(prosody.rangeSt).toFixed(1);
  return {
    label: `${trend}${tail ? `\xB7${tail}` : ""}`,
    tail,
    summary: `${trend}${tailSuffix} \xB7 ${hzText} \xB7 \u8D77\u4F0F ${rangeText} \u534A\u97F3`,
    note: `\uFF08\u8BED\u8C03\uFF1A${trend}${tailSuffix}\uFF0C${hzText}\uFF0C\u8D77\u4F0F ${rangeText} \u4E2A\u534A\u97F3\uFF09`
  };
}
function withProsodyNote(text, prosody) {
  const clean = String(text ?? "").trim();
  if (!clean) return "";
  const info = describeProsody(prosody);
  if (!info.note) return clean;
  return `${clean} ${info.note}`;
}
function contourPolyline(contour, width = 96, height = 18, padding = 2) {
  if (!Array.isArray(contour) || contour.length === 0) return "";
  const values = contour.filter((v) => Number.isFinite(v));
  if (values.length === 0) return "";
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min;
  const innerW = Math.max(1, width - padding * 2);
  const innerH = Math.max(1, height - padding * 2);
  return values.map((value, index) => {
    const x = values.length === 1 ? width / 2 : padding + index / (values.length - 1) * innerW;
    const ratio = span < 1e-6 ? 0.5 : (value - min) / span;
    const y = padding + (1 - ratio) * innerH;
    return `${round(x, 1)},${round(y, 1)}`;
  }).join(" ");
}

// client/src/listener.js
var TICK_MS = 50;
var ListenerError = class extends Error {
  constructor(code, message) {
    super(message);
    this.name = "ListenerError";
    this.code = code;
  }
};
function micErrorMessage(error) {
  const name = error && error.name;
  if (name === "NotAllowedError" || name === "SecurityError") return "\u9EA6\u514B\u98CE\u6743\u9650\u88AB\u62D2\u7EDD\u3002\u8BF7\u5728\u6D4F\u89C8\u5668\u5730\u5740\u680F\u7684\u7AD9\u70B9\u6743\u9650\u91CC\u5141\u8BB8\u9EA6\u514B\u98CE\u540E\u91CD\u8BD5\u3002";
  if (name === "NotFoundError" || name === "DevicesNotFoundError") return "\u6CA1\u6709\u627E\u5230\u53EF\u7528\u7684\u9EA6\u514B\u98CE\u8BBE\u5907\u3002";
  if (name === "NotReadableError" || name === "TrackStartError") return "\u9EA6\u514B\u98CE\u6B63\u88AB\u5176\u4ED6\u7A0B\u5E8F\u5360\u7528\uFF0C\u6216\u8BBE\u5907\u6682\u65F6\u4E0D\u53EF\u7528\u3002";
  if (name === "OverconstrainedError") return "\u5F53\u524D\u9EA6\u514B\u98CE\u4E0D\u6EE1\u8DB3\u91C7\u96C6\u53C2\u6570\u3002";
  return error instanceof Error ? `\u65E0\u6CD5\u6253\u5F00\u9EA6\u514B\u98CE\uFF1A${error.message}` : "\u65E0\u6CD5\u6253\u5F00\u9EA6\u514B\u98CE";
}
function pickRecorderMime(Recorder) {
  const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"];
  try {
    if (typeof Recorder.isTypeSupported === "function") {
      for (const mime of candidates) if (Recorder.isTypeSupported(mime)) return mime;
    }
  } catch {
  }
  return "";
}
function createListener(options) {
  const getSettings = options.getSettings;
  const bridge = options.bridge;
  const tts = options.tts;
  const env = options.env ?? {};
  const now = env.now ?? (() => Date.now());
  const setIntervalFn = env.setInterval ?? ((fn, ms) => setInterval(fn, ms));
  const clearIntervalFn = env.clearInterval ?? ((handle) => clearInterval(handle));
  let state = { phase: "off", error: null };
  const setState = (next) => {
    if (state.phase === next.phase && state.error === next.error) return;
    state = next;
    try {
      options.onState?.(state);
    } catch (error) {
      console.error("[ru-shi-wo-wen] listener onState", error);
    }
  };
  const notice = (tone, text) => {
    try {
      options.onNotice?.({ tone, text });
    } catch (error) {
      console.error("[ru-shi-wo-wen] listener onNotice", error);
    }
  };
  let stream = null;
  let audioCtx = null;
  let analyser = null;
  let timer = null;
  let vad = new VadMachine();
  let samples = null;
  let uiDb = -100;
  let suspended = false;
  let recorder = null;
  let chunks = [];
  let recording = false;
  let recordingStartedAt = 0;
  let transcribeAbort = null;
  let disposed = false;
  let trackEndedHandler = null;
  const effectiveMaxSeconds = () => {
    const catalog = bridge?.getState?.().catalog;
    const hostMax = Number(catalog?.maxDurationSeconds);
    return Number.isFinite(hostMax) && hostMax > 0 ? hostMax : 30;
  };
  const syncVadConfig = () => {
    const s = getSettings();
    const maxMs = Math.max(2e3, Math.min(s.maxUtteranceMs, effectiveMaxSeconds() * 1e3 - 150));
    vad.configure({
      thresholdDb: s.vadThresholdDb,
      silenceMs: s.silenceMs,
      minSpeechMs: s.minSpeechMs,
      maxUtteranceMs: maxMs
    });
  };
  const stopRecorder = (active) => {
    if (!active) return Promise.resolve();
    if (active.__stopPromise) return active.__stopPromise;
    active.__stopPromise = new Promise((resolve, reject) => {
      if (active.state !== "recording") {
        resolve(void 0);
        return;
      }
      active.onstop = () => resolve(void 0);
      active.onerror = () => reject(new Error("recorder-error"));
      try {
        active.stop();
      } catch {
        resolve(void 0);
      }
    });
    return active.__stopPromise;
  };
  const startRecording = () => {
    if (recording || !stream) return;
    const Recorder = env.MediaRecorder ?? globalThis.MediaRecorder;
    if (typeof Recorder !== "function") return;
    try {
      const mime = pickRecorderMime(Recorder);
      const next = mime ? new Recorder(stream, { mimeType: mime }) : new Recorder(stream);
      const sessionChunks = [];
      recorder = next;
      chunks = sessionChunks;
      recording = true;
      recordingStartedAt = now();
      next.ondataavailable = (event) => {
        if (event?.data && event.data.size > 0) sessionChunks.push(event.data);
      };
      next.onerror = (event) => {
        console.error("[ru-shi-wo-wen] MediaRecorder error", event);
        notice("error", "\u5F55\u97F3\u8FC7\u7A0B\u4E2D\u51FA\u9519\uFF0C\u8BF7\u518D\u8BD5\u4E00\u6B21");
      };
      next.start();
    } catch (error) {
      recording = false;
      recorder = null;
      chunks = [];
      console.error("[ru-shi-wo-wen] startRecording failed", error);
    }
  };
  const discardRecording = async () => {
    const active = recorder;
    const oldChunks = chunks;
    recording = false;
    recorder = null;
    if (!active) {
      if (chunks === oldChunks) chunks = [];
      return;
    }
    try {
      await stopRecorder(active);
    } catch {
    }
    if (chunks === oldChunks) chunks = [];
  };
  const finishRecording = async (truncated) => {
    const active = recorder;
    if (!active || !recording) return null;
    recording = false;
    recorder = null;
    const capturedChunks = chunks;
    try {
      await stopRecorder(active);
    } catch (error) {
      console.error("[ru-shi-wo-wen] stop recorder failed", error);
      if (chunks === capturedChunks) chunks = [];
      return null;
    }
    if (chunks === capturedChunks) chunks = [];
    if (disposed || state.phase === "off") return null;
    const BlobCtor = env.Blob ?? globalThis.Blob;
    const blob = new BlobCtor(capturedChunks, { type: active.mimeType || "audio/webm" });
    if (blob.size === 0) return null;
    syncVadConfig();
    const maxSeconds = Math.max(1, Math.min(effectiveMaxSeconds(), getSettings().maxUtteranceMs / 1e3));
    const ctx = audioCtx;
    if (!ctx) return null;
    const arrayBuffer = await blob.arrayBuffer();
    if (disposed || state.phase === "off") return null;
    const decoded = await ctx.decodeAudioData(arrayBuffer);
    if (disposed || state.phase === "off") return null;
    const resampled = await resampleTo16kMono(decoded, ctx, maxSeconds);
    if (disposed || state.phase === "off") return null;
    const wave = encodeWave(resampled, TARGET_SAMPLE_RATE);
    const durationMs = Math.round(resampled.length / TARGET_SAMPLE_RATE * 1e3);
    let prosody = null;
    if (getSettings().prosodyEnabled !== false) {
      try {
        prosody = analyzePitch(resampled, TARGET_SAMPLE_RATE);
      } catch (error) {
        console.warn("[ru-shi-wo-wen] pitch analysis failed", error);
      }
    }
    void truncated;
    return { wave, durationMs, prosody };
  };
  const transcribeAndEmit = async (recordingResult) => {
    if (disposed || state.phase === "off") return;
    if (!recordingResult) {
      vad.reset();
      suspended = false;
      setState({ phase: "listening", error: null });
      return;
    }
    suspended = true;
    setState({ phase: "transcribing", error: null });
    const settings = getSettings();
    transcribeAbort = new AbortController();
    try {
      const base64 = bytesToBase64(recordingResult.wave);
      const result = await bridge.transcribe(base64, { language: settings.language, signal: transcribeAbort.signal });
      if (disposed || state.phase === "off") return;
      const text = (result?.text ?? "").trim();
      if (text === "") {
        notice("info", "\u6CA1\u542C\u6E05\uFF0C\u518D\u8BF4\u4E00\u6B21\u5427");
      } else {
        options.onUtterance?.({ text, durationMs: recordingResult.durationMs, heardAt: now(), prosody: recordingResult.prosody ?? null });
      }
    } catch (error) {
      if (disposed || state.phase === "off") return;
      if (error?.name === "AbortError") return;
      notice("error", error instanceof Error ? error.message : String(error));
    } finally {
      transcribeAbort = null;
      if (!disposed && state.phase !== "off") {
        vad.reset();
        suspended = false;
        setState({ phase: "listening", error: null });
      }
    }
  };
  const tick = () => {
    if (!analyser || state.phase === "off") return;
    try {
      if (!samples || samples.length !== analyser.fftSize) samples = new Float32Array(analyser.fftSize);
      analyser.getFloatTimeDomainData(samples);
    } catch {
      return;
    }
    const { db, rms } = frameLevel(samples);
    uiDb = uiDb <= -99 ? db : uiDb * 0.78 + db * 0.22;
    try {
      options.onLevel?.(uiDb, rms);
    } catch {
    }
    if (suspended) return;
    syncVadConfig();
    const events = vad.push(db, now());
    for (const event of events) {
      if (event.type === "speech-start") {
        const settings = getSettings();
        let stoppedSpeaking = false;
        if (settings.bargeIn && tts && typeof tts.isSpeaking === "function" && tts.isSpeaking()) {
          tts.stop("barge-in");
          stoppedSpeaking = true;
          try {
            options.onBargeIn?.();
          } catch {
          }
        }
        void stoppedSpeaking;
        startRecording();
        setState({ phase: "hearing", error: null });
      } else if (event.type === "speech-end") {
        suspended = true;
        setState({ phase: "transcribing", error: null });
        const truncated = Boolean(event.truncated);
        void (async () => {
          let result = null;
          try {
            result = await finishRecording(truncated);
          } catch (error) {
            console.error("[ru-shi-wo-wen] finishRecording failed", error);
            if (!disposed && state.phase !== "off") notice("error", "\u8FD9\u6BB5\u5F55\u97F3\u5904\u7406\u5931\u8D25\uFF0C\u8BF7\u518D\u8BF4\u4E00\u6B21");
          }
          await transcribeAndEmit(result);
        })();
      } else if (event.type === "speech-discard") {
        void discardRecording();
        if (!disposed) setState({ phase: "listening", error: null });
      }
    }
  };
  async function start() {
    if (state.phase !== "off" && state.phase !== "error") return;
    disposed = false;
    const prep = bridge?.preparation?.();
    if (!prep || !prep.usable) {
      const message = prep ? prep.kind === "busy" ? prep.label : `${prep.label}\uFF1A${prep.detail}` : "\u8BED\u97F3\u8BC6\u522B\u670D\u52A1\u4E0D\u53EF\u7528";
      setState({ phase: "error", error: message });
      throw new ListenerError(prep?.kind ?? "not-ready", message);
    }
    setState({ phase: "requesting", error: null });
    const getMedia = env.getUserMedia ?? (() => {
      const devices = globalThis.navigator?.mediaDevices;
      if (!devices || typeof devices.getUserMedia !== "function") throw new Error("\u5F53\u524D\u9875\u9762\u65E0\u6CD5\u8BBF\u95EE\u9EA6\u514B\u98CE\uFF08\u9700\u8981 localhost \u6216 HTTPS\uFF09");
      return devices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false, channelCount: 1 },
        video: false
      });
    });
    try {
      stream = await getMedia();
    } catch (error) {
      const message = micErrorMessage(error);
      setState({ phase: "error", error: message });
      throw new ListenerError("mic", message);
    }
    if (disposed) {
      stopTracks();
      setState({ phase: "off", error: null });
      return;
    }
    try {
      const AudioCtor = env.AudioContext ?? globalThis.AudioContext ?? globalThis.webkitAudioContext;
      if (!AudioCtor) throw new Error("\u5F53\u524D\u6D4F\u89C8\u5668\u4E0D\u652F\u6301 Web Audio");
      audioCtx = new AudioCtor();
      if (audioCtx.state === "suspended" && typeof audioCtx.resume === "function") {
        try {
          await audioCtx.resume();
        } catch {
        }
      }
      const source = audioCtx.createMediaStreamSource(stream);
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.2;
      source.connect(analyser);
    } catch (error) {
      await teardownCapture();
      const message = error instanceof Error ? error.message : "\u97F3\u9891\u521D\u59CB\u5316\u5931\u8D25";
      setState({ phase: "error", error: message });
      throw new ListenerError("audio", message);
    }
    const track = stream?.getAudioTracks?.()[0];
    if (track && typeof track.addEventListener === "function") {
      trackEndedHandler = () => {
        if (state.phase === "off" || disposed) return;
        notice("warn", "\u9EA6\u514B\u98CE\u5DF2\u65AD\u5F00\uFF0C\u8046\u542C\u5DF2\u505C\u6B62");
        void stop().then(() => {
          if (state.phase === "off") setState({ phase: "error", error: "\u9EA6\u514B\u98CE\u5DF2\u65AD\u5F00" });
        });
      };
      track.addEventListener("ended", trackEndedHandler);
    }
    vad = new VadMachine();
    syncVadConfig();
    uiDb = -100;
    suspended = false;
    recording = false;
    recorder = null;
    chunks = [];
    setState({ phase: "listening", error: null });
    timer = setIntervalFn(tick, TICK_MS);
  }
  function stopTracks() {
    try {
      stream?.getTracks?.().forEach((track) => track.stop());
    } catch {
    }
    stream = null;
  }
  async function teardownCapture() {
    if (timer != null) {
      clearIntervalFn(timer);
      timer = null;
    }
    try {
      transcribeAbort?.abort();
    } catch {
    }
    transcribeAbort = null;
    const activeRecorder = recorder;
    recording = false;
    recorder = null;
    chunks = [];
    if (activeRecorder) {
      try {
        await stopRecorder(activeRecorder);
      } catch {
      }
    }
    const ctx = audioCtx;
    audioCtx = null;
    analyser = null;
    samples = null;
    stopTracks();
    try {
      if (ctx && ctx.state !== "closed") await ctx.close();
    } catch {
    }
  }
  async function stop() {
    disposed = true;
    suspended = true;
    await teardownCapture();
    uiDb = -100;
    try {
      options.onLevel?.(-100, 0);
    } catch {
    }
    setState({ phase: "off", error: null });
  }
  return {
    start,
    stop,
    getState: () => state,
    isActive: () => state.phase !== "off" && state.phase !== "error",
    /** 设置变更后立即让 VAD 生效（不重启采集）。 */
    refreshSettings: () => {
      if (state.phase !== "off") syncVadConfig();
    }
  };
}

// client/src/session.js
function blocksToText(blocks) {
  if (!Array.isArray(blocks)) return "";
  return blocks.filter((block) => block && block.kind === "text" && typeof block.text === "string").map((block) => block.text).join("\n").trim();
}
function nodeAt(snapshot, key) {
  const nodes = snapshot?.nodes;
  if (!nodes) return void 0;
  if (nodes instanceof Map) return nodes.get(key);
  if (typeof nodes.get === "function") return nodes.get(key);
  return nodes[key];
}
function orderedNodes(snapshot) {
  const order = Array.isArray(snapshot?.order) ? snapshot.order : [];
  const out = [];
  for (const key of order) {
    const node = nodeAt(snapshot, key);
    if (node) out.push(node);
  }
  if (out.length === 0 && snapshot?.nodes && typeof snapshot.nodes.values === "function") {
    for (const node of snapshot.nodes.values()) out.push(node);
  }
  return out;
}
function replyFromAssistantData(data) {
  if (!data) return null;
  const messageId = data.finalNode?.messageId ?? data.messageId ?? null;
  const text = blocksToText(data.blocks) || blocksToText(data.finalNode?.blocks);
  if (!text) return null;
  return { messageId, text };
}
function latestAssistantReply(snapshot) {
  if (!snapshot) return null;
  const nodes = orderedNodes(snapshot);
  for (let i = nodes.length - 1; i >= 0; i--) {
    const node = nodes[i];
    if (!node || node.kind !== "turn-tail") continue;
    const closing = node.data?.closing;
    const reply = replyFromAssistantData(closing);
    if (reply) return reply;
  }
  for (let i = nodes.length - 1; i >= 0; i--) {
    const node = nodes[i];
    if (!node || node.kind !== "assistant-step") continue;
    const data = node.data;
    if (!data || data.status === "running") continue;
    const reply = replyFromAssistantData(data);
    if (reply) return reply;
  }
  return null;
}
function findAssistantText(snapshot, messageId) {
  if (!snapshot || !messageId) return "";
  const nodes = orderedNodes(snapshot);
  for (let i = nodes.length - 1; i >= 0; i--) {
    const node = nodes[i];
    if (!node) continue;
    if (node.kind === "turn-tail") {
      const closing = node.data?.closing;
      if (closing && (closing.finalNode?.messageId === messageId || closing.messageId === messageId)) {
        const text = blocksToText(closing.blocks) || blocksToText(closing.finalNode?.blocks);
        if (text) return text;
      }
    }
    if (node.kind === "assistant-step") {
      const data = node.data;
      if (data && (data.finalNode?.messageId === messageId || data.messageId === messageId)) {
        const text = blocksToText(data.blocks) || blocksToText(data.finalNode?.blocks);
        if (text) return text;
      }
    }
  }
  return "";
}
function joinDraft(draft, spoken) {
  const base = typeof draft === "string" ? draft : "";
  const add = typeof spoken === "string" ? spoken.trim() : "";
  if (add === "") return base;
  if (base.trim() === "") return add;
  if (/\s$/.test(base)) return base + add;
  return `${base} ${add}`;
}
function decideHeardAction(input) {
  const text = typeof input?.text === "string" ? input.text.trim() : "";
  if (text === "") return { action: "none", reason: "empty" };
  if (input.autoSend === false) return { action: "append", reason: "auto-send-off" };
  const draft = typeof input.draft === "string" ? input.draft : "";
  if (draft.trim() !== "") return { action: "append", reason: "draft-not-empty" };
  const phase = typeof input.phase === "string" ? input.phase : "plain";
  if (phase !== "plain") return { action: "append", reason: "input-busy" };
  return { action: "send" };
}
function shortenText(text, max = 32) {
  const clean = String(text ?? "").replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, Math.max(1, max - 1))}\u2026`;
}
function replyKey(reply) {
  if (!reply) return "";
  if (reply.messageId) return `id:${reply.messageId}`;
  let hash = 5381;
  for (let i = 0; i < reply.text.length; i++) hash = (hash << 5) + hash + reply.text.charCodeAt(i) | 0;
  return `t:${reply.text.length}:${hash}`;
}

// client/src/perception.js
var PERCEPTION_SCHEMA = "dsh.perception.v1";
var PERCEPTION_INBOX_LIMIT = 16;
var observationSeq = 0;
function nextObservationId(prefix) {
  observationSeq += 1;
  return `${prefix}-${Date.now().toString(36)}-${observationSeq.toString(36)}`;
}
function trimString(value) {
  return typeof value === "string" ? value.trim() : "";
}
function createObservation(input = {}) {
  const content = trimString(input.content);
  if (content === "") return null;
  const prefix = input.modality === "visual" ? "vis" : "obs";
  const at = Number.isFinite(input.at) ? Number(input.at) : Date.now();
  return {
    schema: PERCEPTION_SCHEMA,
    id: trimString(input.id) || nextObservationId(prefix),
    modality: trimString(input.modality) || "auditory",
    kind: trimString(input.kind) || "speech",
    source: trimString(input.source) || "ru-shi-wo-wen",
    content,
    metadata: input.metadata && typeof input.metadata === "object" ? { ...input.metadata } : {},
    occurredAt: trimString(input.occurredAt) || new Date(at).toISOString(),
    sessionId: trimString(input.sessionId) || null
  };
}
function matchesSession(observation, sessionId) {
  if (sessionId === void 0) return true;
  return observation.sessionId === sessionId || observation.sessionId == null;
}
function createPerceptionInbox(options = {}) {
  const limit = Number.isFinite(options.limit) && options.limit > 0 ? Math.floor(options.limit) : PERCEPTION_INBOX_LIMIT;
  let items = [];
  return {
    get limit() {
      return limit;
    },
    enqueue(observation) {
      if (!observation || trimString(observation.content) === "") return null;
      items.push(observation);
      if (items.length > limit) items = items.slice(items.length - limit);
      return observation;
    },
    /** 不传 sessionId 返回全部；传 null 只返回未绑定会话的暂存。 */
    list(sessionId) {
      if (sessionId === void 0) return [...items];
      return items.filter((item) => item.sessionId === sessionId).map((item) => ({ ...item }));
    },
    /** 不传 sessionId 统计全部；传具体会话时，未绑定会话的暂存也归它。 */
    size(sessionId) {
      if (sessionId === void 0) return items.length;
      return items.filter((item) => matchesSession(item, sessionId)).length;
    },
    /** 取出某个会话（含未绑定会话的暂存）的观察；不传 sessionId 取出全部。 */
    drain(sessionId) {
      if (sessionId === void 0) {
        const drained2 = items;
        items = [];
        return drained2;
      }
      const drained = [];
      const kept = [];
      for (const item of items) {
        if (matchesSession(item, sessionId)) drained.push(item);
        else kept.push(item);
      }
      items = kept;
      return drained;
    },
    /** 写入草稿失败时按原顺序放回队首。 */
    restore(observations) {
      if (!Array.isArray(observations) || observations.length === 0) return;
      items = [...observations, ...items];
      if (items.length > limit) items = items.slice(items.length - limit);
    },
    clear(sessionId) {
      if (sessionId === void 0) {
        const count = items.length;
        items = [];
        return count;
      }
      const before = items.length;
      items = items.filter((item) => !matchesSession(item, sessionId));
      return before - items.length;
    }
  };
}
function decideObservationRoute(input = {}) {
  if (input.sleeping) {
    return input.policy === "discard" ? { action: "discard", reason: "resting" } : { action: "hold", reason: "resting" };
  }
  if (input.autoSend === false) return { action: "draft", reason: "auto-send-off" };
  const draft = typeof input.input?.draft === "string" ? input.input.draft : "";
  if (draft.trim() !== "") return { action: "draft", reason: "draft-not-empty" };
  const phase = typeof input.input?.phase === "string" ? input.input.phase : "plain";
  if (phase !== "plain") return { action: "draft", reason: "input-busy" };
  return { action: "send", reason: "idle" };
}

// client/src/companion.js
var HUB_NAMESPACE = "shengWuZhong";
var COMPANION_NAMESPACE = "ruWoSuShu";
var COMPANION_POLL_MS = 15e3;
function initialCompanionState() {
  return {
    attached: false,
    connected: false,
    resting: false,
    mainSessionId: null,
    since: null,
    until: null,
    window: "",
    fetchedAt: 0,
    error: null
  };
}
function normalizeClockPoint(value) {
  if (!value || typeof value !== "object") return null;
  const date = typeof value.date === "string" ? value.date.trim() : "";
  const time = typeof value.time === "string" ? value.time.trim() : "";
  if (date === "" && time === "") return null;
  return { date, time };
}
function normalizeRestState(raw) {
  if (!raw || typeof raw !== "object") return null;
  return {
    resting: raw.resting === true,
    mainSessionId: typeof raw.mainSessionId === "string" && raw.mainSessionId.trim() !== "" ? raw.mainSessionId.trim() : null,
    since: normalizeClockPoint(raw.since),
    until: normalizeClockPoint(raw.until),
    window: typeof raw.window === "string" ? raw.window.trim() : ""
  };
}
function unwrapRemoteResult(result) {
  if (result && typeof result === "object" && Object.prototype.hasOwnProperty.call(result, "ok")) {
    if (result.ok === false) {
      const error = result.error;
      return { ok: false, error: typeof error === "string" ? error : error?.message || "restState \u8C03\u7528\u5931\u8D25" };
    }
    return { ok: true, value: result.value };
  }
  return { ok: true, value: result };
}
function formatCompanionWindow(companion) {
  if (!companion?.resting) return "";
  if (connectionText(companion.window) !== "") return companion.window;
  const start = companion.since?.time;
  const end = companion.until?.time;
  return start && end ? `${start}\u2013${end}` : "";
}
function connectionText(value) {
  return typeof value === "string" ? value.trim() : "";
}

// client/src/organ.js
var ORGAN_NAMESPACE = "ruShiWoWen";
var ORGAN_POLL_MS = 15e3;
function initialOrganState() {
  return {
    attached: false,
    connected: false,
    version: "",
    slot: "",
    registered: false,
    gate: "unknown",
    activeRecords: null,
    dailyCloseCount: 0,
    lastClose: null,
    lastSchedule: null,
    lastConnection: null,
    fetchedAt: 0,
    error: null
  };
}
function textOrNull(value) {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
}
function countOrNull(value) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}
function normalizeClose(raw) {
  if (!raw || typeof raw !== "object") return null;
  return {
    at: textOrNull(raw.at),
    day: textOrNull(raw.day),
    runId: textOrNull(raw.runId),
    flushedRecords: countOrNull(raw.flushedRecords),
    keptRecords: countOrNull(raw.keptRecords),
    archiveFiles: countOrNull(raw.archiveFiles),
    clearedCaches: countOrNull(raw.clearedCaches)
  };
}
function normalizeOrganStatus(raw) {
  if (!raw || typeof raw !== "object") return null;
  const gate = raw.gate === "paused" || raw.gate === "active" ? raw.gate : "unknown";
  return {
    version: textOrNull(raw.version) ?? "",
    slot: textOrNull(raw.slot) ?? "",
    registered: raw.registered === true,
    gate,
    activeRecords: countOrNull(raw.activeRecords),
    dailyCloseCount: countOrNull(raw.dailyCloseCount) ?? 0,
    lastClose: normalizeClose(raw.lastClose),
    lastSchedule: raw.lastSchedule && typeof raw.lastSchedule === "object" ? {
      at: textOrNull(raw.lastSchedule.at),
      event: textOrNull(raw.lastSchedule.event),
      day: textOrNull(raw.lastSchedule.day),
      time: textOrNull(raw.lastSchedule.time)
    } : null,
    lastConnection: raw.lastConnection && typeof raw.lastConnection === "object" ? { state: textOrNull(raw.lastConnection.state), at: textOrNull(raw.lastConnection.at) } : null
  };
}
function unwrapOrganResult(result) {
  if (result && typeof result === "object" && Object.prototype.hasOwnProperty.call(result, "ok")) {
    if (result.ok === false) {
      const error = result.error;
      return { ok: false, error: typeof error === "string" ? error : error?.message || "organStatus \u8C03\u7528\u5931\u8D25" };
    }
    return { ok: true, value: result.value };
  }
  return { ok: true, value: result };
}
function formatOrganTime(iso) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
function briefErrorText(value, max = 28) {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text) return "\u672A\u77E5\u9519\u8BEF";
  return text.length > max ? `${text.slice(0, max)}\u2026` : text;
}
function organStatusOf(organ) {
  const close = organ?.lastClose;
  if (organ?.connected) {
    if (close?.day) {
      const time = formatOrganTime(close.at);
      const flushed = typeof close.flushedRecords === "number" ? close.flushedRecords : 0;
      const kept = typeof close.keptRecords === "number" ? close.keptRecords : 0;
      return {
        kind: "ready",
        title: organ.registered ? "\u5668\u5B98\u8D26\u672C\u5728\u7EBF \xB7 \u5DF2\u63A5\u6536\u65E5\u7EC8\u4FE1\u53F7" : "\u5668\u5B98\u8D26\u672C\u53EF\u8BFB \xB7 \u5F53\u524D\u672A\u767B\u8BB0\u5230\u4E2D\u67A2",
        detail: `${close.day}${time ? ` ${time}` : ""} \u843D\u76D8 ${flushed} \u6761\u533A\u95F4\u8FD0\u884C\u8BB0\u5F55\uFF0C\u6D3B\u8DC3\u8D26\u672C\u4FDD\u7559 ${kept} \u6761\uFF1B\u57FA\u7840\u8BBE\u7F6E\u3001\u672A\u53D1\u9001\u8349\u7A3F\u548C\u4F11\u606F\u6536\u4EF6\u7BB1\u4E0D\u4F1A\u88AB\u6E05\u7A7A\u3002`
      };
    }
    return {
      kind: "ready",
      title: organ.registered ? "\u5668\u5B98\u8D26\u672C\u5728\u7EBF \xB7 \u7B49\u5F85 rofm \u65E5\u7EC8\u4FE1\u53F7" : "\u5668\u5B98\u8D26\u672C\u53EF\u8BFB \xB7 \u5F53\u524D\u672A\u767B\u8BB0\u5230\u4E2D\u67A2",
      detail: "\u771F\u5B9E rofm \u6210\u529F\u540E\uFF0C\u4E2D\u67A2\u4F1A\u53D1\u9001 daily-close\uFF1B\u6536\u5230\u540E\u624D\u843D\u76D8\u672C\u6B21 rofm \u533A\u95F4\u7684\u8FD0\u884C\u65E5\u5FD7\u5E76\u538B\u7F29\u6D3B\u8DC3\u8D26\u672C\u3002"
    };
  }
  if (organ?.attached) {
    if (organ?.error) {
      return {
        kind: "failed",
        title: "\u5668\u5B98\u8FD0\u884C\u72B6\u6001\u6682\u65F6\u8BFB\u53D6\u5931\u8D25",
        detail: `\u6700\u8FD1\u4E00\u6B21\u8BFB\u53D6\u5931\u8D25\uFF08${briefErrorText(organ.error)}\uFF09\uFF1B\u65E5\u7EC8\u843D\u76D8\u4ECD\u7531\u5BBF\u4E3B\u5668\u5B98\u6267\u884C\uFF0C\u7A0D\u540E\u81EA\u52A8\u91CD\u8BD5\u3002`
      };
    }
    return { kind: "idle", title: "\u6B63\u5728\u8BFB\u53D6\u5668\u5B98\u8FD0\u884C\u72B6\u6001\u2026", detail: "\u65E5\u7EC8\u843D\u76D8\u7531 DSH \u5BBF\u4E3B\u4E2D\u7684\u5668\u5B98\u63D2\u4EF6\u6267\u884C\uFF1B\u6D4F\u89C8\u5668\u53EA\u663E\u793A\u53BB\u6B63\u6587\u540E\u7684\u8BA1\u6570\u3002" };
  }
  return {
    kind: "idle",
    title: "\u65E5\u7EC8\u6536\u5C3E\u8DDF\u968F\u57FA\u5EA7 rofm",
    detail: organ?.error ? `\u5668\u5B98\u72B6\u6001\u63A5\u53E3\u6682\u4E0D\u53EF\u8BFB\uFF08${briefErrorText(organ.error, 24)}\uFF09\uFF1B\u4E0D\u5F71\u54CD\u5BBF\u4E3B\u63A5\u6536 daily-close \u548C\u5199\u79C1\u6709\u8FD0\u884C\u8D26\u3002` : "\u5BBF\u4E3B\u5668\u5B98\u6536\u5230 daily-close \u540E\u843D\u76D8\u533A\u95F4\u8FD0\u884C\u8D26\uFF1B\u672C\u9875\u8349\u7A3F\u4E0E\u4F11\u606F\u6682\u5B58\u6309\u4F60\u7684\u786E\u8BA4\u4FDD\u7559\u3002"
  };
}

// client/src/runtime.js
var SAMPLE_NOTICE_MS = 8e3;
var sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
function initialPrep(speech) {
  return describePreparation(pickLocalProvider(speech.catalog), speech.connected);
}
function createRuntime(options = {}) {
  const settings = createSettingsStore(options.settingsOptions);
  const env = options.env ?? {};
  const initialSpeech = { attached: false, connected: false, catalog: null, error: null, preparing: false };
  const initialSettings = settings.get();
  const store = createStore({
    settings: initialSettings,
    speech: initialSpeech,
    preparation: initialPrep(initialSpeech),
    listen: { phase: "off", error: null, levelDb: -100, lastHeard: null },
    tts: { phase: "idle", messageId: null, sampling: false, error: null, voiceName: null, chunkCount: 0 },
    voices: [],
    notice: null,
    companion: initialCompanionState(),
    organ: initialOrganState(),
    perception: { inboxCount: 0, lastRoute: null }
  });
  const getState = () => store.getSnapshot();
  const patch = (partial) => store.set({ ...store.getSnapshot(), ...partial });
  const inbox = createPerceptionInbox();
  const companionEnv = {
    pollMs: options.companionEnv?.pollMs ?? COMPANION_POLL_MS,
    setInterval: options.companionEnv?.setInterval ?? ((fn, ms) => setInterval(fn, ms)),
    clearInterval: options.companionEnv?.clearInterval ?? ((id) => clearInterval(id)),
    now: options.companionEnv?.now ?? (() => Date.now())
  };
  const organEnv = {
    pollMs: options.organEnv?.pollMs ?? ORGAN_POLL_MS,
    setInterval: options.organEnv?.setInterval ?? ((fn, ms) => setInterval(fn, ms)),
    clearInterval: options.organEnv?.clearInterval ?? ((id) => clearInterval(id)),
    now: options.organEnv?.now ?? (() => Date.now())
  };
  let companionService = null;
  let companionSource = "";
  let companionPollTimer = null;
  let companionSeq = 0;
  let organService = null;
  let organPollTimer = null;
  let organSeq = 0;
  let organRequestSerial = 0;
  let organActiveRequest = 0;
  let restGateActive = false;
  let gateChain = Promise.resolve();
  let disposed = false;
  let noticeTimer = null;
  const syncPerceptionState = (extra = {}) => {
    const prev = getState().perception;
    patch({ perception: { ...prev, inboxCount: inbox.size(), ...extra } });
  };
  const setNotice = (notice) => {
    const value = notice ? { ...notice, at: Date.now() } : null;
    patch({ notice: value });
    if (noticeTimer != null) {
      clearTimeout(noticeTimer);
      noticeTimer = null;
    }
    if (value) {
      noticeTimer = setTimeout(() => {
        const current = getState().notice;
        if (current && current.at === value.at) patch({ notice: null });
      }, SAMPLE_NOTICE_MS);
      try {
        options.onNotice?.(value);
      } catch {
      }
    }
  };
  const bridge = createSpeechBridge({
    onChange(speech) {
      const state = getState();
      if (state.listen.phase !== "off" && !speech.connected) {
        void listener.stop().catch(() => void 0);
      }
      patch({
        speech,
        preparation: initialPrep(speech)
      });
    }
  });
  const tts = createTts({
    getSettings: settings.get,
    env: env.ttsEnv,
    onChange(ttsState) {
      patch({ tts: ttsState });
    }
  });
  const listener = createListener({
    getSettings: settings.get,
    bridge,
    tts,
    env: env.listenerEnv,
    onState(listenState) {
      const prev = getState().listen;
      patch({ listen: { ...prev, phase: listenState.phase, error: listenState.error } });
    },
    onLevel(db) {
      const prev = getState().listen;
      patch({ listen: { ...prev, levelDb: db } });
    },
    onUtterance(utterance) {
      void handleHeard(utterance);
    },
    onNotice(notice) {
      setNotice(notice);
    },
    onBargeIn() {
      setNotice({ tone: "info", text: "\u542C\u89C1\u4F60\u8BF4\u8BDD\u4E86\uFF0C\u5DF2\u505C\u4E0B\u6717\u8BFB" });
    }
  });
  settings.subscribe((next) => {
    patch({ settings: next });
    listener.refreshSettings();
    refreshVoices();
  });
  function refreshVoices() {
    const list = tts.availableVoices().map((voice) => ({
      voiceURI: voice.voiceURI,
      name: voice.name,
      lang: String(voice.lang || "").replace("_", "-"),
      localService: voice.localService === true,
      default: Boolean(voice.default),
      label: describeVoice(voice)
    }));
    patch({ voices: list });
  }
  function startVoiceWatch() {
    const synth = env.ttsEnv?.getSynth ? env.ttsEnv.getSynth() : typeof window !== "undefined" ? window.speechSynthesis : void 0;
    const disposers = [];
    if (synth && typeof synth.addEventListener === "function") {
      const onChanged = () => {
        refreshVoices();
      };
      synth.addEventListener("voiceschanged", onChanged);
      disposers.push(() => {
        try {
          synth.removeEventListener("voiceschanged", onChanged);
        } catch {
        }
      });
    }
    refreshVoices();
    for (const delay of [50, 300, 1e3, 2500]) {
      const timer = setTimeout(() => {
        refreshVoices();
        if (getState().settings.voiceURI) refreshVoices();
      }, delay);
      disposers.push(() => clearTimeout(timer));
    }
    return () => {
      for (const dispose2 of disposers) {
        try {
          dispose2();
        } catch {
        }
      }
    };
  }
  let sessionBridge = null;
  let conversationService = null;
  const blockSubscriptions = /* @__PURE__ */ new Set();
  let sessionBlockStore = null;
  let unsubscribeSessionBlock = null;
  function rebindSessionBlock() {
    const next = sessionBridge?.sessionId && conversationService ? conversationService.blocks?.storeFor?.(sessionBridge.sessionId) : null;
    const store2 = next && typeof next.subscribe === "function" ? next : null;
    if (store2 === sessionBlockStore) return;
    if (typeof unsubscribeSessionBlock === "function") {
      try {
        unsubscribeSessionBlock();
      } catch {
      }
    }
    sessionBlockStore = store2;
    unsubscribeSessionBlock = store2 ? store2.subscribe(() => {
      void applyAttentionGate();
    }) : null;
  }
  function notifyBlockSubscriptions() {
    rebindSessionBlock();
    for (const entry of [...blockSubscriptions]) {
      try {
        entry.rebind();
      } catch {
      }
    }
  }
  function attachConversation(conversation) {
    if (!conversation || typeof conversation.blocks?.storeFor !== "function") {
      conversationService = null;
      notifyBlockSubscriptions();
      void applyAttentionGate();
      return;
    }
    conversationService = conversation;
    notifyBlockSubscriptions();
    void applyAttentionGate();
  }
  function detachConversation(conversation) {
    if (!conversation || conversationService === conversation) {
      conversationService = null;
      notifyBlockSubscriptions();
      void applyAttentionGate();
    }
  }
  function subscribeComposerBlock(sessionId, listener2) {
    if (typeof listener2 !== "function") return () => {
    };
    let currentStore = null;
    let unsubscribeStore = null;
    let bound = false;
    const rebind = () => {
      const first = !bound;
      bound = true;
      const store2 = sessionId ? conversationService?.blocks?.storeFor?.(sessionId) : null;
      const next = store2 && typeof store2.subscribe === "function" ? store2 : null;
      if (next === currentStore) return;
      if (typeof unsubscribeStore === "function") {
        try {
          unsubscribeStore();
        } catch {
        }
      }
      currentStore = next;
      unsubscribeStore = next ? next.subscribe(() => {
        try {
          listener2();
        } catch {
        }
      }) : null;
      if (!first) {
        try {
          listener2();
        } catch {
        }
      }
    };
    const entry = { rebind };
    blockSubscriptions.add(entry);
    rebind();
    return () => {
      blockSubscriptions.delete(entry);
      if (typeof unsubscribeStore === "function") {
        try {
          unsubscribeStore();
        } catch {
        }
      }
      currentStore = null;
      unsubscribeStore = null;
    };
  }
  function blockReasonFor(sessionId) {
    if (!sessionId) return "";
    try {
      const reason = conversationService?.blocks?.storeFor?.(sessionId)?.getSnapshot?.()?.reason;
      return typeof reason === "string" ? reason.trim() : "";
    } catch {
      return "";
    }
  }
  function restGateFor(sessionId) {
    const id = sessionId || sessionBridge?.sessionId || "";
    const blockReason = blockReasonFor(id);
    const companion = getState().companion;
    const mainMatches = !companion.mainSessionId || !id || companion.mainSessionId === id;
    const companionResting = Boolean(companion.connected && companion.resting && mainMatches);
    if (blockReason) {
      return { resting: true, source: "block", reason: blockReason, companionResting, temporaryAwake: false };
    }
    if (!conversationService && companionResting) {
      return {
        resting: true,
        source: "companion",
        reason: formatCompanionWindow(companion) || "\u4F11\u606F\u6BB5",
        companionResting: true,
        temporaryAwake: false
      };
    }
    return {
      resting: false,
      source: null,
      reason: "",
      companionResting,
      temporaryAwake: Boolean(conversationService && companionResting)
    };
  }
  function applyAttentionGate() {
    const run = async () => {
      if (disposed) return;
      const sessionId = sessionBridge?.sessionId ?? "";
      const gate = restGateFor(sessionId);
      if (gate.resting) {
        if (!restGateActive) {
          restGateActive = true;
          if (listener.isActive()) {
            try {
              await listener.stop();
            } catch {
            }
          }
          if (tts.isSpeaking()) {
            try {
              tts.stop("resting");
            } catch {
            }
          }
        }
        return;
      }
      restGateActive = false;
      flushInbox(sessionId, { silent: false });
    };
    gateChain = gateChain.then(run, run).catch(() => {
    });
    return gateChain;
  }
  function registerSession(next) {
    if (!next || !next.sessionId) return;
    const changed = !sessionBridge || sessionBridge.sessionId !== next.sessionId;
    sessionBridge = next;
    if (changed) restGateActive = false;
    rebindSessionBlock();
    void applyAttentionGate();
  }
  function unregisterSession(sessionId) {
    if (sessionBridge && sessionBridge.sessionId === sessionId) {
      sessionBridge = null;
      restGateActive = false;
      rebindSessionBlock();
    }
  }
  function stopCompanionPoll() {
    if (companionPollTimer != null) {
      try {
        companionEnv.clearInterval(companionPollTimer);
      } catch {
      }
      companionPollTimer = null;
    }
  }
  function startCompanionPoll() {
    if (companionPollTimer != null) return;
    const every = Number(companionEnv.pollMs);
    if (!Number.isFinite(every) || every <= 0) return;
    companionPollTimer = companionEnv.setInterval(() => {
      void refreshCompanion();
    }, every);
    try {
      companionPollTimer?.unref?.();
    } catch {
    }
  }
  function attachCompanion(service, source = "ruWoSuShu") {
    if (!service || typeof service.restState !== "function") return false;
    if (companionService === service) {
      void refreshCompanion();
      return true;
    }
    if (companionSource === "shengWuZhong" && source !== "shengWuZhong") return false;
    stopCompanionPoll();
    companionSeq += 1;
    companionService = service;
    companionSource = source;
    patch({ companion: { ...initialCompanionState(), attached: true } });
    startCompanionPoll();
    void refreshCompanion();
    return true;
  }
  function detachCompanion(service) {
    if (service && companionService && service !== companionService) return false;
    stopCompanionPoll();
    companionSeq += 1;
    companionService = null;
    companionSource = "";
    patch({ companion: initialCompanionState() });
    void applyAttentionGate();
    return true;
  }
  async function refreshCompanion() {
    const service = companionService;
    if (!service) return { ok: false, error: "not-attached" };
    const seq = ++companionSeq;
    try {
      const raw = await service.restState();
      if (seq !== companionSeq || service !== companionService || disposed) return { ok: false, stale: true };
      const unwrapped = unwrapRemoteResult(raw);
      if (!unwrapped.ok) throw new Error(unwrapped.error || "restState \u8C03\u7528\u5931\u8D25");
      const normalized = normalizeRestState(unwrapped.value);
      if (!normalized) throw new Error("restState \u8FD4\u56DE\u4E3A\u7A7A");
      patch({
        companion: {
          ...initialCompanionState(),
          attached: true,
          connected: true,
          ...normalized,
          fetchedAt: companionEnv.now(),
          error: null
        }
      });
      await applyAttentionGate();
      return { ok: true, state: normalized };
    } catch (error) {
      if (seq !== companionSeq || service !== companionService || disposed) return { ok: false, stale: true };
      const message = error instanceof Error ? error.message : String(error);
      patch({
        companion: {
          ...initialCompanionState(),
          attached: true,
          connected: false,
          fetchedAt: companionEnv.now(),
          error: message
        }
      });
      await applyAttentionGate();
      return { ok: false, error: message };
    }
  }
  function stopOrganPoll() {
    if (organPollTimer != null) {
      try {
        organEnv.clearInterval(organPollTimer);
      } catch {
      }
      organPollTimer = null;
    }
  }
  function startOrganPoll() {
    if (organPollTimer != null) return;
    const every = Number(organEnv.pollMs);
    if (!Number.isFinite(every) || every <= 0) return;
    organPollTimer = organEnv.setInterval(() => {
      if (organActiveRequest === 0) void refreshOrgan();
    }, every);
    try {
      organPollTimer?.unref?.();
    } catch {
    }
  }
  function attachOrgan(service) {
    if (!service || typeof service.organStatus !== "function") return false;
    if (organService === service) {
      void refreshOrgan();
      return true;
    }
    stopOrganPoll();
    organSeq += 1;
    organActiveRequest = 0;
    organService = service;
    patch({ organ: { ...initialOrganState(), attached: true } });
    startOrganPoll();
    void refreshOrgan();
    return true;
  }
  function detachOrgan(service) {
    if (service && organService && service !== organService) return false;
    stopOrganPoll();
    organSeq += 1;
    organActiveRequest = 0;
    organService = null;
    patch({ organ: initialOrganState() });
    return true;
  }
  async function refreshOrgan() {
    const service = organService;
    if (!service) return { ok: false, error: "not-attached" };
    const requestId = ++organRequestSerial;
    organActiveRequest = requestId;
    const seq = ++organSeq;
    try {
      const raw = await service.organStatus();
      if (seq !== organSeq || service !== organService || disposed) return { ok: false, stale: true };
      const unwrapped = unwrapOrganResult(raw);
      if (!unwrapped.ok) throw new Error(unwrapped.error || "organStatus \u8C03\u7528\u5931\u8D25");
      const normalized = normalizeOrganStatus(unwrapped.value);
      if (!normalized) throw new Error("organStatus \u8FD4\u56DE\u4E3A\u7A7A");
      patch({
        organ: {
          ...initialOrganState(),
          attached: true,
          connected: true,
          ...normalized,
          fetchedAt: organEnv.now(),
          error: null
        }
      });
      return { ok: true, state: normalized };
    } catch (error) {
      if (seq !== organSeq || service !== organService || disposed) return { ok: false, stale: true };
      const message = error instanceof Error ? error.message : String(error);
      patch({
        organ: {
          ...initialOrganState(),
          attached: true,
          connected: false,
          fetchedAt: organEnv.now(),
          error: message
        }
      });
      return { ok: false, error: message };
    } finally {
      if (organActiveRequest === requestId) organActiveRequest = 0;
    }
  }
  async function deliverText(text, meta = {}) {
    const trimmed = String(text ?? "").trim();
    const displayText = typeof meta.rawText === "string" && meta.rawText.trim() !== "" ? meta.rawText.trim() : trimmed;
    const current = getState();
    const bridgeState = sessionBridge;
    const input = bridgeState?.getInput?.() ?? { draft: "", phase: "plain" };
    const decision = decideHeardAction({
      text: trimmed,
      draft: input.draft,
      phase: input.phase,
      autoSend: current.settings.autoSend
    });
    if (decision.action === "none") return { action: "none", ok: false };
    if (!bridgeState) {
      setNotice({ tone: "warn", text: `\u542C\u5230\u4E86\u300C${shortenText(displayText, 24)}\u300D\uFF0C\u4F46\u5F53\u524D\u6CA1\u6709\u53EF\u7528\u7684\u4F1A\u8BDD\u8F93\u5165\u6846` });
      return { action: decision.action, ok: false, error: "no-session" };
    }
    const blockReason = blockReasonFor(bridgeState.sessionId);
    if (decision.action === "send" && blockReason !== "") {
      const nextDraft = joinDraft(input.draft ?? "", trimmed);
      try {
        bridgeState.inputActions.setDraft(nextDraft);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        setNotice({ tone: "error", text: `\u6CA1\u80FD\u5199\u5165\u8F93\u5165\u6846\uFF1A${message}` });
        return { action: "append", ok: false, error: message };
      }
      setNotice({ tone: "info", text: `\u5F53\u524D\u4F1A\u8BDD\u5728\u4F11\u606F\uFF08${shortenText(blockReason, 18)}\uFF09\uFF0C\u6CA1\u6709\u81EA\u52A8\u53D1\u9001\uFF0C\u5DF2\u628A\u542C\u5230\u7684\u8BDD\u653E\u8FDB\u8F93\u5165\u6846` });
      return { action: "append", ok: true, blocked: true };
    }
    if (decision.action === "append") {
      const nextDraft = joinDraft(input.draft ?? "", trimmed);
      try {
        bridgeState.inputActions.setDraft(nextDraft);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        setNotice({ tone: "error", text: `\u6CA1\u80FD\u5199\u5165\u8F93\u5165\u6846\uFF1A${message}` });
        return { action: "append", ok: false, error: message };
      }
      const reasonText = decision.reason === "draft-not-empty" ? "\u8F93\u5165\u6846\u91CC\u5DF2\u6709\u8349\u7A3F\uFF0C\u5DF2\u628A\u542C\u5230\u7684\u8BDD\u63A5\u5728\u540E\u9762\uFF0C\u6CA1\u6709\u81EA\u52A8\u53D1\u9001" : decision.reason === "input-busy" ? "\u4E0A\u4E00\u6761\u6D88\u606F\u8FD8\u5728\u53D1\u9001\u4E2D\uFF0C\u5DF2\u628A\u542C\u5230\u7684\u8BDD\u653E\u8FDB\u8F93\u5165\u6846" : "\u81EA\u52A8\u53D1\u9001\u5DF2\u5173\u95ED\uFF0C\u5DF2\u628A\u542C\u5230\u7684\u8BDD\u653E\u8FDB\u8F93\u5165\u6846";
      setNotice({ tone: "info", text: reasonText });
      return { action: "append", ok: true };
    }
    try {
      bridgeState.inputActions.setDraft(trimmed);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setNotice({ tone: "error", text: `\u6CA1\u80FD\u628A\u542C\u5230\u7684\u8BDD\u653E\u8FDB\u8F93\u5165\u6846\uFF1A${message}` });
      return { action: "send", ok: false, error: message };
    }
    let synced = false;
    for (let attempt = 0; attempt < 16; attempt++) {
      await sleep(attempt === 0 ? 60 : 50);
      const fresh = bridgeState.getInput?.() ?? {};
      if (String(fresh.draft ?? "").trim() === trimmed && (!fresh.phase || fresh.phase === "plain")) {
        synced = true;
        break;
      }
      if (fresh.phase && fresh.phase !== "plain" && attempt >= 6) break;
    }
    if (!synced) {
      setNotice({ tone: "warn", text: "\u542C\u5230\u7684\u8BDD\u5DF2\u653E\u8FDB\u8F93\u5165\u6846\uFF0C\u4F46\u8F93\u5165\u6846\u6682\u65F6\u4E0D\u80FD\u53D1\u9001\uFF0C\u8BF7\u624B\u52A8\u6309\u56DE\u8F66" });
      return { action: "send", ok: false, error: "not-synced" };
    }
    try {
      const maybePromise = bridgeState.inputActions.submit();
      if (maybePromise && typeof maybePromise.then === "function") await maybePromise;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setNotice({ tone: "error", text: `\u53D1\u9001\u5931\u8D25\uFF1A${message}` });
      return { action: "send", ok: false, error: message };
    }
    setNotice({ tone: "info", text: `${meta.source === "voice" ? "\u5DF2\u628A\u542C\u5230\u7684\u8BDD\u9001\u51FA" : "\u5DF2\u9001\u51FA"}\uFF1A${shortenText(displayText, 30)}` });
    return { action: "send", ok: true };
  }
  function flushInbox(sessionId = sessionBridge?.sessionId ?? "", options2 = {}) {
    const target = sessionBridge;
    if (!sessionId || !target || target.sessionId !== sessionId) return { count: 0, ok: false, error: "no-session" };
    if (restGateFor(sessionId).resting) return { count: 0, ok: false, resting: true };
    const pending = inbox.drain(sessionId);
    if (pending.length === 0) return { count: 0, ok: true, action: "none" };
    const current = getState();
    const texts = pending.map((observation) => {
      const prosody = current.settings.prosodyEnabled !== false && observation.metadata?.prosody && typeof observation.metadata.prosody === "object" ? observation.metadata.prosody : null;
      return prosody && current.settings.prosodyToMessage !== false ? withProsodyNote(observation.content, prosody) : observation.content;
    });
    const input = target.getInput?.() ?? {};
    let nextDraft = typeof input.draft === "string" ? input.draft : "";
    for (const text of texts) nextDraft = joinDraft(nextDraft, text);
    try {
      if (typeof target.inputActions?.setDraft !== "function") throw new Error("\u5F53\u524D\u4F1A\u8BDD\u6CA1\u6709\u53EF\u7528\u7684\u8F93\u5165\u6846");
      target.inputActions.setDraft(nextDraft);
    } catch (error) {
      inbox.restore(pending);
      const message = error instanceof Error ? error.message : String(error);
      syncPerceptionState();
      setNotice({ tone: "error", text: `\u4F11\u606F\u65F6\u6536\u4E0B\u7684\u8BDD\u6CA1\u80FD\u653E\u56DE\u8F93\u5165\u6846\uFF1A${message}` });
      return { count: pending.length, ok: false, error: message };
    }
    syncPerceptionState({
      lastRoute: {
        action: "flush",
        reason: "awake",
        source: "inbox",
        at: Date.now(),
        count: pending.length,
        observationIds: pending.map((item) => item.id)
      }
    });
    if (!options2.silent) {
      setNotice({ tone: "info", text: `\u9192\u6765\u540E\u5DF2\u628A\u4F11\u606F\u65F6\u6536\u4E0B\u7684 ${pending.length} \u6761\u653E\u56DE\u8F93\u5165\u6846\uFF08\u6CA1\u6709\u81EA\u52A8\u53D1\u9001\uFF09` });
    }
    return { count: pending.length, ok: true, action: "append" };
  }
  function clearInbox() {
    const count = inbox.clear();
    syncPerceptionState(count > 0 ? {
      lastRoute: { action: "clear", reason: "user", at: Date.now(), count }
    } : {});
    if (count > 0) setNotice({ tone: "info", text: `\u5DF2\u6E05\u7A7A\u611F\u77E5\u6536\u4EF6\u7BB1\u91CC\u7684 ${count} \u6761\u6682\u5B58` });
    return count;
  }
  async function handleHeard(utterance) {
    const text = typeof utterance?.text === "string" ? utterance.text.trim() : "";
    if (text === "") return { action: "none", ok: false };
    const state = getState();
    const now = Date.now();
    const prosodyEnabled = state.settings.prosodyEnabled !== false;
    const prosody = prosodyEnabled && utterance?.prosody && typeof utterance.prosody === "object" ? utterance.prosody : null;
    const sessionId = sessionBridge?.sessionId ?? null;
    patch({
      listen: {
        ...state.listen,
        lastHeard: {
          text,
          at: now,
          durationMs: utterance.durationMs ?? null,
          prosody
        }
      }
    });
    const observation = createObservation({
      modality: "auditory",
      kind: "speech",
      source: "ru-shi-wo-wen",
      content: text,
      metadata: { prosody, durationMs: utterance.durationMs ?? null },
      at: now,
      sessionId
    });
    const gate = restGateFor(sessionId ?? "");
    const route = decideObservationRoute({
      sleeping: gate.resting,
      policy: state.settings.restHeardPolicy,
      input: sessionBridge?.getInput?.() ?? { draft: "", phase: "plain" },
      autoSend: state.settings.autoSend
    });
    if (route.action === "hold") {
      inbox.enqueue(observation);
      syncPerceptionState({
        lastRoute: {
          action: "hold",
          reason: "resting",
          source: gate.source || "companion",
          at: now,
          observationId: observation.id
        }
      });
      setNotice({
        tone: "info",
        text: `\u5B83\u5728\u4F11\u606F\uFF0C\u8FD9\u53E5\u8BDD\u5148\u6536\u8FDB\u611F\u77E5\u6536\u4EF6\u7BB1\uFF08\u5171 ${inbox.size()} \u6761\uFF09\uFF0C\u9192\u6765\u540E\u518D\u653E\u56DE\u8F93\u5165\u6846`
      });
      return { action: "hold", ok: true, resting: true, observationId: observation.id };
    }
    if (route.action === "discard") {
      syncPerceptionState({
        lastRoute: {
          action: "discard",
          reason: "resting",
          source: gate.source || "companion",
          at: now,
          observationId: observation.id
        }
      });
      setNotice({ tone: "info", text: "\u5B83\u5728\u4F11\u606F\uFF0C\u8FD9\u53E5\u8BDD\u6309\u5F53\u524D\u8BBE\u7F6E\u6CA1\u6709\u9001\u8FDB\u4F1A\u8BDD" });
      return { action: "discard", ok: true, resting: true, observationId: observation.id };
    }
    if (sessionId && inbox.size(sessionId) > 0) {
      flushInbox(sessionId, { silent: true });
    }
    const outbound = prosody && state.settings.prosodyToMessage !== false ? withProsodyNote(text, prosody) : text;
    const result = await deliverText(outbound, { source: "voice", rawText: text, prosody });
    syncPerceptionState({
      lastRoute: {
        action: result.action === "send" ? "send" : result.action === "append" ? "draft" : "none",
        reason: result.blocked ? "blocked" : route.reason || result.error || "open",
        source: result.blocked ? "block" : "session",
        at: now,
        observationId: observation.id
      }
    });
    return { ...result, observationId: observation.id };
  }
  async function startListening() {
    const gate = restGateFor(sessionBridge?.sessionId ?? "");
    if (gate.resting) {
      const message = `\u5B83\u5728\u4F11\u606F\uFF08${shortenText(gate.reason, 18)}\uFF09\uFF0C\u6682\u65F6\u4E0D\u80FD\u5F00\u59CB\u8046\u542C`;
      setNotice({ tone: "info", text: message });
      return { ok: false, error: "resting", message };
    }
    const state = getState();
    const prep = state.preparation;
    if (!prep.usable) {
      const message = prep.kind === "busy" ? `${prep.label}\uFF0C\u8BF7\u7A0D\u5019` : `${prep.label}\uFF1A${prep.detail}`;
      setNotice({ tone: "warn", text: message });
      return { ok: false, error: prep.kind, message };
    }
    if (tts.isSpeaking()) tts.stop("listen-start");
    try {
      await listener.start();
      return { ok: true };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setNotice({ tone: "error", text: message });
      return { ok: false, error: error?.code ?? "error", message };
    }
  }
  async function stopListening() {
    await listener.stop();
  }
  async function toggleListening() {
    if (listener.isActive()) {
      await stopListening();
      return { ok: true, active: false };
    }
    const result = await startListening();
    return { ...result, active: listener.isActive() };
  }
  function speakReply(reply) {
    if (!reply || typeof reply.text !== "string" || reply.text.trim() === "") {
      setNotice({ tone: "info", text: "\u8FD8\u6CA1\u6709\u53EF\u4EE5\u6717\u8BFB\u7684\u56DE\u590D" });
      return { ok: false, reason: "empty" };
    }
    if (restGateFor(sessionBridge?.sessionId ?? "").resting) {
      return { ok: false, reason: "resting" };
    }
    const result = tts.speak({ text: reply.text, messageId: reply.messageId ?? null });
    if (!result.ok && result.reason !== "empty") setNotice({ tone: "warn", text: result.reason ?? "\u65E0\u6CD5\u6717\u8BFB" });
    return result;
  }
  function toggleSpeakMessage(reply) {
    const ttsState = getState().tts;
    if (ttsState.phase === "speaking" && !ttsState.sampling && reply?.messageId && ttsState.messageId === reply.messageId) {
      tts.stop("toggle");
      return { ok: true, stopped: true };
    }
    return speakReply(reply);
  }
  function stopSpeaking() {
    tts.stop("user");
  }
  function previewVoice() {
    const result = tts.sample();
    if (!result.ok && result.reason && !result.stopped) setNotice({ tone: "warn", text: result.reason });
    return result;
  }
  function updateSettings(patchObject) {
    const next = settings.patch(patchObject);
    return next;
  }
  function resetSettings() {
    return settings.reset();
  }
  async function prepareLocalModel() {
    try {
      await bridge.prepare();
      return { ok: true };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setNotice({ tone: "error", text: message });
      return { ok: false, error: message };
    }
  }
  function attachSpeech(remoteService, speechNamespace) {
    bridge.attach(remoteService, speechNamespace);
  }
  async function detachSpeech() {
    if (listener.isActive()) await listener.stop();
    await bridge.detach();
  }
  async function dispose() {
    disposed = true;
    companionSeq += 1;
    organSeq += 1;
    stopCompanionPoll();
    stopOrganPoll();
    companionService = null;
    organService = null;
    if (typeof unsubscribeSessionBlock === "function") {
      try {
        unsubscribeSessionBlock();
      } catch {
      }
    }
    sessionBlockStore = null;
    unsubscribeSessionBlock = null;
    blockSubscriptions.clear();
    if (noticeTimer != null) {
      clearTimeout(noticeTimer);
      noticeTimer = null;
    }
    try {
      await listener.stop();
    } catch {
    }
    try {
      tts.stop("dispose");
    } catch {
    }
    try {
      await bridge.detach();
    } catch {
    }
    sessionBridge = null;
    inbox.clear();
  }
  function clearNotice() {
    if (noticeTimer != null) {
      clearTimeout(noticeTimer);
      noticeTimer = null;
    }
    patch({ notice: null });
  }
  return {
    store,
    subscribe: store.subscribe,
    getState,
    settings,
    tts,
    bridge,
    listener,
    registerSession,
    unregisterSession,
    attachConversation,
    detachConversation,
    subscribeComposerBlock,
    blockReasonFor,
    restGateFor,
    flushInbox,
    clearInbox,
    attachCompanion,
    detachCompanion,
    refreshCompanion,
    attachOrgan,
    detachOrgan,
    refreshOrgan,
    deliverText,
    handleHeard,
    startListening,
    stopListening,
    toggleListening,
    speakReply,
    toggleSpeakMessage,
    stopSpeaking,
    previewVoice,
    updateSettings,
    resetSettings,
    prepareLocalModel,
    attachSpeech,
    detachSpeech,
    refreshVoices,
    startVoiceWatch,
    setNotice,
    clearNotice,
    dispose
  };
}

// client/src/ui/Dock.tsx
var import_react = require("react");
var import_jsx_runtime = require("react/jsx-runtime");
var selectDraft = (input) => input && typeof input.draft === "string" ? input.draft : "";
var selectPhase = (input) => input && typeof input.phase === "string" ? input.phase : "plain";
var selectLatestId = (snapshot) => latestAssistantReply(snapshot)?.messageId ?? "";
var selectLatestText = (snapshot) => latestAssistantReply(snapshot)?.text ?? "";
var LANGUAGE_LABELS = {
  auto: "\u81EA\u52A8\u68C0\u6D4B",
  zh: "\u4E2D\u6587",
  en: "English",
  yue: "\u7CA4\u8BED",
  ja: "\u65E5\u672C\u8A9E",
  ko: "\uD55C\uAD6D\uC5B4"
};
function levelPercent(db) {
  if (!Number.isFinite(db) || db <= -60) return 0;
  return Math.max(0, Math.min(100, (db + 60) / 55 * 100));
}
function statusOf(state) {
  const { listen, tts, preparation } = state;
  if (listen.phase === "requesting") return { key: "requesting", text: "\u6B63\u5728\u6253\u5F00\u9EA6\u514B\u98CE\u2026" };
  if (listen.phase === "hearing") return { key: "hearing", text: "\u542C\u89C1\u4F60\u8BF4\u8BDD\u4E86\u2026" };
  if (listen.phase === "transcribing") return { key: "transcribing", text: "\u6B63\u5728\u8BC6\u522B\u2026" };
  if (listen.phase === "error") return { key: "error", text: `\u8046\u542C\u51FA\u9519\uFF1A${shortenText(listen.error || "\u672A\u77E5\u9519\u8BEF", 20)}` };
  if (tts.phase === "speaking" && !tts.sampling) return { key: "speaking", text: "\u6B63\u5728\u6717\u8BFB\u56DE\u590D\u2026" };
  if (listen.phase === "listening") return { key: "listening", text: "\u6B63\u5728\u8046\u542C\u2026" };
  if (!preparation.usable) return { key: "idle", text: preparation.label };
  return { key: "idle", text: "\u5F85\u547D" };
}
function routingStatusOf(companion, blockReason, sessionId) {
  const connected = Boolean(companion?.connected);
  const resting = connected && companion.resting;
  const windowText = companion?.window || [companion?.since?.time, companion?.until?.time].filter(Boolean).join("\u2013");
  if (!connected) {
    if (companion?.error) {
      return { kind: "idle", title: "\u672A\u8FDE\u63A5\u5230\u300A\u5982\u6211\u6240\u4E66\u300B\u4E2D\u67A2", detail: `\u6700\u8FD1\u4E00\u6B21\u8BFB\u53D6\u5931\u8D25\uFF08${shortenText(companion.error, 28)}\uFF09\uFF1B\u4F1A\u8BDD\u8F6F\u9501\u4ECD\u7136\u6709\u6548\uFF0C\u7A0D\u540E\u4F1A\u81EA\u52A8\u91CD\u8BD5\u3002` };
    }
    if (companion?.attached) {
      return { kind: "idle", title: "\u6B63\u5728\u8BFB\u53D6\u300A\u5982\u6211\u6240\u4E66\u300B\u4E2D\u67A2\u72B6\u6001\u2026", detail: "\u7B49\u5F85 restState \u8FD4\u56DE\uFF1B\u672A\u8FDE\u63A5\u65F6\u4ECD\u6309 DSH \u4F1A\u8BDD\u8F6F\u9501\u8054\u52A8\u3002" };
    }
    return { kind: "idle", title: "\u672A\u8FDE\u63A5\u5230\u300A\u5982\u6211\u6240\u4E66\u300B\u4E2D\u67A2", detail: "\u672A\u68C0\u6D4B\u5230\u8FDC\u7A0B\u72B6\u6001\u63A5\u53E3\uFF08remote.shengWuZhong.restState\uFF0C\u6216\u65E7\u7248 remote.ruWoSuShu.restState\uFF09\uFF1B\u4ECD\u53EF\u6309 DSH \u4F1A\u8BDD\u8F6F\u9501\u8054\u52A8\u3002" };
  }
  if (!resting) {
    return { kind: "ready", title: "\u5DF2\u8FDE\u63A5\u300A\u5982\u6211\u6240\u4E66\u300B\u4E2D\u67A2", detail: "\u5F53\u524D\u4E0D\u5728\u4F11\u606F\u6BB5\uFF0C\u542C\u5230\u7684\u8BDD\u6309\u6B63\u5E38\u8DEF\u7531\u9001\u8FDB\u4F1A\u8BDD\u3002" };
  }
  const segment = `\u4F11\u606F\u6BB5${windowText ? ` ${windowText}` : ""}`;
  const mainMatches = !sessionId || !companion.mainSessionId || companion.mainSessionId === sessionId;
  if (blockReason) {
    return { kind: "ready", title: "\u5DF2\u8FDE\u63A5\u300A\u5982\u6211\u6240\u4E66\u300B\u4E2D\u67A2", detail: `${segment}\uFF1B\u672C\u4F1A\u8BDD\u6B63\u5728\u4F11\u606F\uFF0C\u4EFB\u52A1\u6761\u4E0E\u6717\u8BFB\u5DF2\u6682\u505C\uFF0C\u542C\u5230\u7684\u8BDD\u6309\u4E0B\u65B9\u7B56\u7565\u5904\u7406\u3002` };
  }
  if (!mainMatches) {
    return { kind: "ready", title: "\u5DF2\u8FDE\u63A5\u300A\u5982\u6211\u6240\u4E66\u300B\u4E2D\u67A2", detail: `${segment}\uFF08\u4E3B\u684C\u4F11\u606F\u4E2D\uFF09\uFF1B\u5F53\u524D\u4F1A\u8BDD\u4E0D\u662F\u4F11\u606F\u4E2D\u7684\u4E3B\u684C\uFF0C\u4E0D\u53D7\u5F71\u54CD\u3002` };
  }
  return { kind: "ready", title: "\u5DF2\u8FDE\u63A5\u300A\u5982\u6211\u6240\u4E66\u300B\u4E2D\u67A2", detail: `${segment}\uFF1B\u672C\u4F1A\u8BDD\u5F53\u524D\u672A\u88AB\u8F6F\u9501\uFF08\u4E34\u65F6\u53EB\u9192\u6216\u5C1A\u672A\u540C\u6B65\uFF09\uFF0C\u4EFB\u52A1\u6761\u4FDD\u6301\u53EF\u7528\u3002` };
}
function routeText(route) {
  if (!route) return "";
  if (route.action === "hold") return "\u6700\u8FD1\u8DEF\u7531\uFF1A\u4F11\u606F\u4E2D\u6682\u5B58\u5230\u611F\u77E5\u6536\u4EF6\u7BB1";
  if (route.action === "discard") return "\u6700\u8FD1\u8DEF\u7531\uFF1A\u4F11\u606F\u4E2D\u6309\u7B56\u7565\u4E22\u5F03";
  if (route.action === "flush") return `\u6700\u8FD1\u8DEF\u7531\uFF1A\u9192\u6765\u540E\u628A ${route.count ?? 0} \u6761\u6682\u5B58\u653E\u56DE\u8F93\u5165\u6846`;
  if (route.action === "clear") return `\u6700\u8FD1\u8DEF\u7531\uFF1A\u624B\u52A8\u6E05\u7A7A ${route.count ?? 0} \u6761\u6682\u5B58`;
  if (route.action === "send") return "\u6700\u8FD1\u8DEF\u7531\uFF1A\u9001\u8FDB\u5F53\u524D\u4F1A\u8BDD";
  if (route.action === "draft") return route.reason === "blocked" ? "\u6700\u8FD1\u8DEF\u7531\uFF1A\u4F1A\u8BDD\u88AB\u8F6F\u9501\uFF0C\u53EA\u653E\u8FDB\u8349\u7A3F" : "\u6700\u8FD1\u8DEF\u7531\uFF1A\u53EA\u653E\u8FDB\u8F93\u5165\u6846\uFF0C\u672A\u81EA\u52A8\u53D1\u9001";
  if (route.action === "none") return "\u6700\u8FD1\u8DEF\u7531\uFF1A\u6CA1\u6709\u53EF\u7528\u7684\u4F1A\u8BDD\u8F93\u5165\u6846";
  return "";
}
function MicIcon({ active }) {
  return active ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: "1.4", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "5.5", y: "1.8", width: "5", height: "7.4", rx: "2.5" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M3.4 7.4a4.6 4.6 0 0 0 9.2 0M8 12v2.4M5.4 14.4h5.2" })
  ] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: "1.4", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "5.5", y: "1.8", width: "5", height: "7.4", rx: "2.5" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M3.4 7.4a4.6 4.6 0 0 0 9.2 0M8 12v2.4M5.4 14.4h5.2" })
  ] });
}
function SpeakerIcon({ off }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: "1.4", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M2.2 6.2h2.3L7.4 3.6v8.8L4.5 9.8H2.2z" }),
    off ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "m10.2 6.2 3.6 3.6m0-3.6-3.6 3.6" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M9.6 6.1a2.9 2.9 0 0 1 0 3.8M11.4 4.5a5.3 5.3 0 0 1 0 7" })
  ] });
}
function PlayIcon({ stop }) {
  return stop ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("svg", { viewBox: "0 0 16 16", fill: "currentColor", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "3.8", y: "3.8", width: "8.4", height: "8.4", rx: "1.4" }) }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: "1.4", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M2.2 6.2h2.3L7.4 3.6v8.8L4.5 9.8H2.2z" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M9.6 6.1a2.9 2.9 0 0 1 0 3.8M11.4 4.5a5.3 5.3 0 0 1 0 7" })
  ] });
}
function GearIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: "1.3", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "8", cy: "8", r: "2.1" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M8 1.8v1.4m0 9v1.4M1.8 8h1.4m9 0h1.4M3.6 3.6l1 1m5.8 5.8 1 1m0-7.8-1 1m-5.8 5.8-1 1" })
  ] });
}
function Dock(props) {
  const { sessionId, useConversation, useInput, inputActions, runtime } = props;
  const state = (0, import_react.useSyncExternalStore)(runtime.subscribe, runtime.getState);
  const { settings, preparation, listen, tts, speech, voices, notice, companion, organ, perception } = state;
  const [expanded, setExpanded] = (0, import_react.useState)(false);
  const useConv = typeof useConversation === "function" ? useConversation : (selector) => selector(null);
  const useInp = typeof useInput === "function" ? useInput : (selector) => selector(null);
  const latestId = useConv(selectLatestId);
  const latestText = useConv(selectLatestText);
  const draft = useInp(selectDraft);
  const inputPhase = useInp(selectPhase);
  const subscribeBlock = (0, import_react.useCallback)((listener) => runtime.subscribeComposerBlock(sessionId, listener), [runtime, sessionId]);
  const getBlockReason = (0, import_react.useCallback)(() => runtime.blockReasonFor(sessionId), [runtime, sessionId]);
  const blockReason = (0, import_react.useSyncExternalStore)(subscribeBlock, getBlockReason, getBlockReason);
  const restingNow = Boolean(runtime.restGateFor(sessionId)?.resting);
  (0, import_react.useEffect)(() => {
    if (restingNow) {
      const phase = runtime.getState().listen.phase;
      if (phase !== "off" && phase !== "error") {
        void runtime.stopListening();
      }
      if (runtime.getState().tts.phase === "speaking") runtime.stopSpeaking();
      return;
    }
    runtime.flushInbox(sessionId);
  }, [restingNow, sessionId, runtime]);
  const draftRef = (0, import_react.useRef)("");
  const phaseRef = (0, import_react.useRef)("plain");
  draftRef.current = draft ?? "";
  phaseRef.current = inputPhase ?? "plain";
  const actionsRef = (0, import_react.useRef)(inputActions);
  actionsRef.current = inputActions;
  (0, import_react.useEffect)(() => {
    if (!sessionId) return void 0;
    runtime.registerSession({
      sessionId,
      inputActions: {
        setDraft: (...args) => actionsRef.current?.setDraft?.(...args),
        submit: (...args) => actionsRef.current?.submit?.(...args)
      },
      getInput: () => ({ draft: draftRef.current, phase: phaseRef.current })
    });
    return () => {
      runtime.unregisterSession(sessionId);
    };
  }, [runtime, sessionId]);
  const baselineRef = (0, import_react.useRef)(null);
  (0, import_react.useEffect)(() => {
    const reply = latestId || latestText ? { messageId: latestId || null, text: latestText } : null;
    const key = replyKey(reply);
    if (!baselineRef.current || baselineRef.current.sessionId !== sessionId) {
      baselineRef.current = { sessionId, key };
      return;
    }
    if (key === baselineRef.current.key) return;
    baselineRef.current.key = key;
    if (!reply) return;
    if (restingNow) return;
    if (!runtime.getState().settings.speakEnabled) return;
    runtime.speakReply(reply);
  }, [runtime, sessionId, latestId, latestText, restingNow]);
  const status = statusOf(state);
  const listeningActive = listen.phase === "listening" || listen.phase === "hearing" || listen.phase === "transcribing" || listen.phase === "requesting";
  const speaking = tts.phase === "speaking";
  const speakingReply = speaking && !tts.sampling;
  const percent = levelPercent(listen.levelDb);
  const latestReply = (0, import_react.useMemo)(() => latestId || latestText ? { messageId: latestId || null, text: latestText } : null, [latestId, latestText]);
  const heardText = listen.lastHeard?.text ?? "";
  const heardProsody = listen.lastHeard?.prosody ?? null;
  const prosodyInfo = (0, import_react.useMemo)(() => heardProsody ? describeProsody(heardProsody) : null, [heardProsody]);
  const prosodyPoints = (0, import_react.useMemo)(() => heardProsody ? contourPolyline(heardProsody.contour, 96, 18, 2) : "", [heardProsody]);
  const onMic = (0, import_react.useCallback)(() => {
    const current = runtime.getState();
    if (current.listen.phase === "off" && !current.preparation.usable) setExpanded(true);
    void runtime.toggleListening();
  }, [runtime]);
  const onSpeakToggle = (0, import_react.useCallback)(() => {
    const next = !runtime.getState().settings.speakEnabled;
    runtime.updateSettings({ speakEnabled: next });
    if (!next && runtime.tts.isSpeaking()) runtime.stopSpeaking();
  }, [runtime]);
  const onReadLatest = (0, import_react.useCallback)(() => {
    const current = runtime.getState();
    if (current.tts.phase === "speaking" && !current.tts.sampling) {
      runtime.stopSpeaking();
      return;
    }
    if (latestReply) runtime.toggleSpeakMessage(latestReply);
    else runtime.setNotice({ tone: "info", text: "\u8FD8\u6CA1\u6709\u53EF\u4EE5\u6717\u8BFB\u7684\u56DE\u590D" });
  }, [runtime, latestReply]);
  const effectiveVoiceName = voices.length > 0 ? runtime.tts.currentVoiceName?.() || "" : "";
  const selectedVoiceLabel = (0, import_react.useMemo)(() => {
    if (settings.voiceURI) {
      const hit = voices.find((voice) => voice.voiceURI === settings.voiceURI);
      if (hit) return hit.label;
    }
    return effectiveVoiceName || "\u65E0\u53EF\u7528\u672C\u5730\u97F3\u8272";
  }, [settings.voiceURI, voices, effectiveVoiceName]);
  const languageOptions = (0, import_react.useMemo)(() => {
    const catalog = speech.catalog;
    const local = catalog?.providers?.find?.((p) => p && (p.id === "sensevoice-local" || p.location === "host-local"));
    const languages = Array.isArray(local?.languages) && local.languages.length > 0 ? local.languages : ["auto"];
    return languages.map((code) => ({ code, label: LANGUAGE_LABELS[code] ?? code }));
  }, [speech.catalog]);
  const maxRecordSeconds = (0, import_react.useMemo)(() => {
    const hostMax = Number(speech.catalog?.maxDurationSeconds);
    return Number.isFinite(hostMax) && hostMax > 0 ? Math.min(30, hostMax) : 15;
  }, [speech.catalog]);
  const set = (0, import_react.useCallback)((patch) => runtime.updateSettings(patch), [runtime]);
  const previewing = speaking && tts.sampling;
  const companionStatus = (0, import_react.useMemo)(() => routingStatusOf(companion, blockReason, sessionId), [companion, blockReason, sessionId]);
  const organStatus = (0, import_react.useMemo)(() => organStatusOf(organ), [organ]);
  const lastRouteText = (0, import_react.useMemo)(() => routeText(perception?.lastRoute), [perception?.lastRoute]);
  if (restingNow) return null;
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ts-dock", "data-status": status.key, "data-companion": companion?.connected ? "connected" : companion?.attached ? "connecting" : "standalone", "data-testid": "ru-shi-wo-wen-dock", role: "region", "aria-label": "\u5982\u662F\u6211\u95FB\uFF1A\u8BED\u97F3\u542C\u4E0E\u8BF4", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ts-row", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ts-status", title: `\u8BC6\u522B\u4E0E\u6717\u8BFB\u90FD\u5728\u672C\u673A\u5B8C\u6210\uFF1B\u5F53\u524D\u8BC6\u522B\uFF1A${preparation.label}`, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "ts-dot", "aria-hidden": "true" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "ts-status-text", children: status.text }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "ts-cap", children: "\u672C\u5730" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "ts-meter", "aria-hidden": "true", title: `\u97F3\u91CF ${Math.round(listen.levelDb)} dBFS`, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "ts-meter-fill", style: { width: `${percent.toFixed(1)}%` } }) }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "ts-heard", title: heardText || void 0, children: heardText ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "\u542C\u5230\uFF1A" }),
        "\u201C",
        shortenText(heardText, 22),
        "\u201D"
      ] }) : speaking && tts.voiceName ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "\u97F3\u8272\uFF1A" }),
        tts.voiceName
      ] }) : settings.speakEnabled ? "\u667A\u80FD\u4F53\u56DE\u590D\u4F1A\u81EA\u52A8\u6717\u8BFB" : "\u81EA\u52A8\u6717\u8BFB\u5DF2\u5173\u95ED" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ts-actions", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", { type: "button", className: "ts-btn", "aria-pressed": listeningActive, onClick: onMic, title: listeningActive ? "\u505C\u6B62\u8046\u542C\u5E76\u91CA\u653E\u9EA6\u514B\u98CE" : "\u5F00\u59CB\u8046\u542C\uFF08\u672C\u5730\u8BC6\u522B\uFF09", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MicIcon, { active: listeningActive }),
          listeningActive ? "\u505C\u6B62\u8046\u542C" : "\u5F00\u59CB\u8046\u542C"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", { type: "button", className: "ts-btn", "aria-pressed": settings.speakEnabled, onClick: onSpeakToggle, title: "\u81EA\u52A8\u6717\u8BFB\u667A\u80FD\u4F53\u7684\u65B0\u56DE\u590D", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SpeakerIcon, { off: !settings.speakEnabled }),
          settings.speakEnabled ? "\u6717\u8BFB\uFF1A\u5F00" : "\u6717\u8BFB\uFF1A\u5173"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", { type: "button", className: "ts-btn", onClick: onReadLatest, disabled: !latestReply, title: speakingReply ? "\u505C\u6B62\u6717\u8BFB" : "\u91CD\u8BFB\u4E0A\u4E00\u6761\u667A\u80FD\u4F53\u56DE\u590D", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PlayIcon, { stop: speakingReply }),
          speakingReply ? "\u505C\u6B62" : "\u91CD\u8BFB"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", { type: "button", className: "ts-btn", "aria-expanded": expanded, onClick: () => setExpanded((value) => !value), title: "\u97F3\u8272\u3001\u8BC6\u522B\u6A21\u578B\u4E0E\u8046\u542C\u53C2\u6570", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)(GearIcon, {}),
          "\u8BBE\u7F6E"
        ] })
      ] })
    ] }),
    heardProsody && prosodyInfo ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ts-prosody", "data-testid": "ru-shi-wo-wen-prosody", title: `\u8BF4\u8BDD\u65F6\u7684\u97F3\u9AD8\u53D8\u5316\uFF1A${prosodyInfo.summary}`, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "ts-prosody-tag", children: "\u97F3\u8C03" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("svg", { className: "ts-prosody-spark", viewBox: "0 0 96 18", preserveAspectRatio: "none", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("polyline", { points: prosodyPoints, fill: "none", stroke: "currentColor", strokeWidth: "1.4", strokeLinecap: "round", strokeLinejoin: "round" }) }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "ts-prosody-text", "data-testid": "ru-shi-wo-wen-prosody-text", children: prosodyInfo.summary })
    ] }) : null,
    notice ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ts-notice", "data-tone": notice.tone, role: "status", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: notice.text }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: () => runtime.clearNotice(), "aria-label": "\u5173\u95ED\u63D0\u793A", children: "\xD7" })
    ] }) : null,
    tts.error && !notice ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "ts-notice", "data-tone": "warn", role: "status", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: tts.error }) }) : null,
    expanded ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ts-panel", "data-testid": "ru-shi-wo-wen-panel", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ts-section", "data-testid": "section-listen", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ts-section-title", children: [
          "\u542C \xB7 \u672C\u5730\u8BED\u97F3\u8BC6\u522B ",
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { "data-role": "hint", children: "\uFF08DSH \u672C\u5730 SenseVoice\uFF0C\u4E0D\u8054\u7F51\uFF09" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ts-status-card", "data-kind": preparation.kind, "data-testid": "prep-card", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ts-status-line", children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: preparation.label }),
            preparation.kind === "busy" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "ts-soft", children: "\u8BF7\u7A0D\u5019\u2026" }) : null
          ] }),
          preparation.kind === "busy" && preparation.percent != null ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "ts-progress", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { style: { width: `${preparation.percent}%` } }) }) : null,
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "ts-soft", children: preparation.detail }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ts-inline-actions", children: [
            preparation.kind === "unprepared" || preparation.kind === "failed" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
              "button",
              {
                type: "button",
                className: "ts-btn",
                "data-variant": "primary",
                "data-testid": "prepare-model",
                disabled: speech.preparing || listen.phase !== "off",
                onClick: () => {
                  void runtime.prepareLocalModel();
                },
                children: speech.preparing ? "\u6B63\u5728\u51C6\u5907\u2026" : "\u51C6\u5907\u79BB\u7EBF\u6A21\u578B\uFF08\u7EA6 239 MB\uFF0C\u4E00\u6B21\u4E0B\u8F7D\uFF09"
              }
            ) : null,
            preparation.kind === "busy" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "ts-btn", onClick: () => {
              void runtime.bridge.cancelPrepare();
            }, children: "\u53D6\u6D88\u51C6\u5907" }) : null,
            preparation.kind === "ready" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "ts-soft", children: "\u2713 \u53EF\u79BB\u7EBF\u8BC6\u522B" }) : null
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ts-field", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", { htmlFor: "ts-language", children: "\u8BC6\u522B\u8BED\u8A00" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", { id: "ts-language", value: settings.language, onChange: (event) => set({ language: event.target.value }), children: languageOptions.map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: item.code, children: item.label }, item.code)) })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { className: "ts-check", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "checkbox", checked: settings.autoSend, onChange: (event) => set({ autoSend: event.target.checked }) }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
            "\u542C\u5230\u7684\u8BDD\u81EA\u52A8\u53D1\u9001",
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "ts-soft", children: "\u8349\u7A3F\u4E3A\u7A7A\u4E14\u8F93\u5165\u6846\u7A7A\u95F2\u65F6\u4F5C\u4E3A\u7528\u6237\u6D88\u606F\u53D1\u51FA\uFF1B\u5DF2\u6709\u8349\u7A3F\u65F6\u53EA\u63A5\u5728\u8349\u7A3F\u672B\u5C3E" })
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { className: "ts-check", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "checkbox", checked: settings.bargeIn, onChange: (event) => set({ bargeIn: event.target.checked }) }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
            "\u8BF4\u8BDD\u65F6\u6253\u65AD\u6717\u8BFB",
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "ts-soft", children: "\u6717\u8BFB\u4E2D\u68C0\u6D4B\u5230\u4F60\u5F00\u53E3\uFF0C\u7ACB\u5373\u505C\u4E0B\u5E76\u542C\u4F60\u8BF4\uFF08\u9700\u8981\u5F00\u9EA6\uFF09" })
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { className: "ts-check", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { id: "ts-prosody-enabled", type: "checkbox", checked: settings.prosodyEnabled, onChange: (event) => set({ prosodyEnabled: event.target.checked }) }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
            "\u542C\u51FA\u97F3\u8C03\u97F3\u9AD8\u7684\u53D8\u5316",
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "ts-soft", children: "\u672C\u5730\u5206\u6790\u6BCF\u53E5\u8BDD\u7684\u97F3\u9AD8\uFF08F0\uFF09\u3001\u5347\u964D\u4E0E\u5C3E\u97F3\uFF0C\u5728\u4EFB\u52A1\u6761\u663E\u793A\u97F3\u9AD8\u66F2\u7EBF\u4E0E\u63CF\u8FF0" })
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { className: "ts-check", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { id: "ts-prosody-to-message", type: "checkbox", checked: settings.prosodyEnabled && settings.prosodyToMessage, disabled: !settings.prosodyEnabled, onChange: (event) => set({ prosodyToMessage: event.target.checked }) }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
            "\u628A\u8BED\u8C03\u544A\u8BC9\u667A\u80FD\u4F53",
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "ts-soft", children: "\u5728\u9001\u8FDB\u4F1A\u8BDD\u7684\u8BDD\u540E\u9762\u9644\u300C\u8BED\u8C03\uFF1A\u97F3\u9AD8\u4E0A\u626C\uFF0C\u7EA6 165\u2192238 Hz\uFF0C\u8D77\u4F0F 7.1 \u4E2A\u534A\u97F3\u300D\uFF0C\u8BA9\u667A\u80FD\u4F53\u611F\u77E5\u4F60\u7684\u97F3\u9AD8\u53D8\u5316" })
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ts-field", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", { htmlFor: "ts-vad", children: "\u8D77\u97F3\u9608\u503C" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { id: "ts-vad", type: "range", min: "-70", max: "-25", step: "1", value: settings.vadThresholdDb, onChange: (event) => set({ vadThresholdDb: Number(event.target.value) }) }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "ts-value", children: [
            settings.vadThresholdDb,
            " dB"
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ts-field", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", { htmlFor: "ts-silence", children: "\u9759\u97F3\u6536\u53E5" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { id: "ts-silence", type: "range", min: "300", max: "2500", step: "50", value: settings.silenceMs, onChange: (event) => set({ silenceMs: Number(event.target.value) }) }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "ts-value", children: [
            (settings.silenceMs / 1e3).toFixed(2),
            " s"
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ts-field", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", { htmlFor: "ts-max", children: "\u6700\u957F\u4E00\u53E5" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { id: "ts-max", type: "range", min: "2", max: maxRecordSeconds, step: "1", value: Math.min(maxRecordSeconds, Math.round(settings.maxUtteranceMs / 1e3)), onChange: (event) => set({ maxUtteranceMs: Number(event.target.value) * 1e3 }) }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "ts-value", children: [
            Math.min(maxRecordSeconds, Math.round(settings.maxUtteranceMs / 1e3)),
            " s"
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "ts-soft", children: "\u5F55\u97F3\u53EA\u4EA4\u7ED9\u672C\u673A\u7684 DSH \u8BED\u97F3\u8BC6\u522B\u670D\u52A1\uFF08\u5BBF\u4E3B\u7684 speech remote \u2192 \u672C\u5730 sensevoice-local\uFF09\uFF0C\u4E0D\u4E0A\u4F20\u4E91\u7AEF\u3002" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ts-section", "data-testid": "section-speak", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ts-section-title", children: [
          "\u8BF4 \xB7 \u6717\u8BFB\u97F3\u8272 ",
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { "data-role": "hint", children: "\uFF08\u7CFB\u7EDF\u672C\u5730\u97F3\u8272\uFF0C\u4E0D\u8054\u7F51\uFF09" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ts-field", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", { htmlFor: "ts-voice", children: "\u97F3\u8272" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", { id: "ts-voice", value: voices.some((voice) => voice.voiceURI === settings.voiceURI) ? settings.voiceURI : "", onChange: (event) => set({ voiceURI: event.target.value }), children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "", children: "\u81EA\u52A8\u9009\u62E9\uFF08\u672C\u5730\u4E2D\u6587\u97F3\u8272\uFF09" }),
            voices.map((voice) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("option", { value: voice.voiceURI, children: [
              voice.label,
              voice.localService ? "" : "\uFF08\u4E91\u7AEF\uFF0C\u9700\u8054\u7F51\uFF09"
            ] }, voice.voiceURI || voice.name))
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ts-inline-actions", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", { type: "button", className: "ts-btn", "data-testid": "preview-voice", onClick: () => runtime.previewVoice(), title: "\u7528\u5F53\u524D\u97F3\u8272\u8BD5\u542C\u4E00\u53E5", children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PlayIcon, { stop: previewing }),
            previewing ? "\u505C\u6B62\u8BD5\u542C" : "\u8BD5\u542C"
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "ts-btn", onClick: () => runtime.refreshVoices(), title: "\u91CD\u65B0\u8BFB\u53D6\u7CFB\u7EDF\u97F3\u8272", children: "\u5237\u65B0\u97F3\u8272" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "ts-soft", children: [
            "\u5F53\u524D\uFF1A",
            selectedVoiceLabel
          ] })
        ] }),
        voices.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "ts-notice", "data-tone": "warn", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "\u5F53\u524D\u7CFB\u7EDF\u6CA1\u6709\u53EF\u7528\u7684\u672C\u5730\u97F3\u8272\u3002\u53EF\u5728\u7CFB\u7EDF\u8BBE\u7F6E\u91CC\u5B89\u88C5\u8BED\u97F3\u5305\uFF0C\u6216\u52FE\u9009\u4E0B\u9762\u7684\u300C\u5217\u51FA\u4E91\u7AEF\u97F3\u8272\u300D\uFF08\u9700\u8981\u8054\u7F51\uFF09\u3002" }) }) : null,
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ts-field", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", { htmlFor: "ts-rate", children: "\u8BED\u901F" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { id: "ts-rate", type: "range", min: "0.5", max: "2", step: "0.05", value: settings.rate, onChange: (event) => set({ rate: Number(event.target.value) }) }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "ts-value", children: [
            settings.rate.toFixed(2),
            "\xD7"
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ts-field", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", { htmlFor: "ts-pitch", children: "\u97F3\u8C03" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { id: "ts-pitch", type: "range", min: "0", max: "2", step: "0.05", value: settings.pitch, onChange: (event) => set({ pitch: Number(event.target.value) }) }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "ts-value", children: settings.pitch.toFixed(2) })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { className: "ts-check", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { id: "ts-auto-pitch", type: "checkbox", checked: settings.autoPitch, onChange: (event) => set({ autoPitch: event.target.checked }) }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
            "\u9010\u53E5\u81EA\u9002\u5E94\u97F3\u8C03",
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "ts-soft", children: "\u6309\u53E5\u578B\uFF08\u9648\u8FF0 / \u7591\u95EE / \u611F\u53F9\uFF09\u548C\u53E5\u5B50\u4F4D\u7F6E\uFF0C\u4E3A\u6BCF\u53E5\u8BDD\u5355\u72EC\u8C03\u8282\u97F3\u9AD8\uFF1B\u4E0A\u9762\u7684\u300C\u97F3\u8C03\u300D\u662F\u57FA\u51C6" })
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ts-field", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", { htmlFor: "ts-pitch-range", children: "\u97F3\u8C03\u8D77\u4F0F" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { id: "ts-pitch-range", type: "range", min: "0", max: "2", step: "0.05", value: settings.pitchRange, disabled: !settings.autoPitch, onChange: (event) => set({ pitchRange: Number(event.target.value) }) }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "ts-value", children: settings.pitchRange.toFixed(2) })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ts-field", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", { htmlFor: "ts-volume", children: "\u97F3\u91CF" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { id: "ts-volume", type: "range", min: "0", max: "1", step: "0.05", value: settings.volume, onChange: (event) => set({ volume: Number(event.target.value) }) }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "ts-value", children: [
            Math.round(settings.volume * 100),
            "%"
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { className: "ts-check", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { id: "ts-cloud-voices", type: "checkbox", checked: settings.showCloudVoices, onChange: (event) => set({ showCloudVoices: event.target.checked }) }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
            "\u5217\u51FA\u4E91\u7AEF\u97F3\u8272",
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "ts-soft", children: "\u53D6\u6D88\u52FE\u9009\u65F6\u53EA\u5217\u51FA\u672C\u5730\u97F3\u8272\uFF0C\u4FDD\u8BC1\u79BB\u7EBF\u53EF\u7528" })
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "ts-soft", children: "\u6717\u8BFB\u4F7F\u7528\u6D4F\u89C8\u5668 / \u64CD\u4F5C\u7CFB\u7EDF\u7684\u8BED\u97F3\u5408\u6210\uFF0C\u4E0D\u8BF7\u6C42\u7F51\u7EDC\u3002\u53EF\u8C03\u97F3\u8272\u3001\u8BED\u901F\u3001\u97F3\u8C03\u3001\u97F3\u91CF\uFF1B\u9ED8\u8BA4\u9010\u53E5\u81EA\u9002\u5E94\u97F3\u8C03\uFF1A\u7591\u95EE\u53E5\u66F4\u9AD8\u3001\u611F\u53F9\u53E5\u66F4\u4EAE\u3001\u9648\u8FF0\u53E5\u968F\u7BC7\u5E45\u8F7B\u5FAE\u4E0B\u964D\u3002\u97F3\u8272\u5217\u8868\u53D6\u51B3\u4E8E\u7CFB\u7EDF\u5DF2\u5B89\u88C5\u7684\u8BED\u97F3\u3002" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ts-section", "data-testid": "section-routing", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ts-section-title", children: [
          "\u611F\u77E5\u8DEF\u7531 ",
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { "data-role": "hint", children: "\uFF08\u4E0E\u300A\u5982\u6211\u6240\u4E66\u300B\u4E2D\u67A2\u4F5C\u606F\u72B6\u6001\u5BF9\u63A5\uFF09" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ts-status-card", "data-kind": companionStatus.kind, "data-testid": "ru-shi-wo-wen-companion-status", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "ts-status-line", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: companionStatus.title }) }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "ts-soft", "data-testid": "companion-status-detail", children: companionStatus.detail })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ts-status-card", "data-kind": organStatus.kind, "data-testid": "ru-shi-wo-wen-organ-status", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ts-status-line", children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: organStatus.title }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "ts-cap", children: "daily-close" }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "ts-cap", children: "\u79C1\u6709\u8FD0\u884C\u8D26" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "ts-soft", "data-testid": "organ-status-detail", children: organStatus.detail }),
          organ?.connected ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ts-inline-actions", children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "ts-soft", children: organ.gate === "paused" ? "\u4F5C\u606F\u95E8\u63A7\uFF1A\u4F11\u606F\u6682\u505C\u4E2D" : organ.gate === "active" ? "\u4F5C\u606F\u95E8\u63A7\uFF1A\u53EF\u63A5\u6536\u4F5C\u606F\u4E8B\u4EF6" : "\u4F5C\u606F\u95E8\u63A7\uFF1A\u7B49\u5F85\u5BBF\u4E3B\u72B6\u6001" }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "ts-soft", "data-testid": "organ-record-count", children: [
              "\u6D3B\u8DC3\u8D26\u672C ",
              organ.activeRecords ?? "\u2014",
              " \u6761"
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "ts-soft", children: [
              "\u65E5\u7EC8\u843D\u76D8 ",
              organ.dailyCloseCount ?? 0,
              " \u6B21"
            ] })
          ] }) : null
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ts-field", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", { htmlFor: "ts-rest-policy", children: "\u4F11\u606F\u4E2D\u542C\u5230\u7684\u8BDD" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", { id: "ts-rest-policy", value: settings.restHeardPolicy, onChange: (event) => set({ restHeardPolicy: event.target.value }), children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "hold", children: "\u6682\u5B58\uFF0C\u9192\u6765\u540E\u653E\u56DE\u8F93\u5165\u6846\uFF08\u4E0D\u81EA\u52A8\u53D1\u9001\uFF09" }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "discard", children: "\u76F4\u63A5\u4E22\u5F03" })
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ts-inline-actions", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "ts-soft", "data-testid": "ru-shi-wo-wen-inbox", children: [
            "\u611F\u77E5\u6536\u4EF6\u7BB1\uFF1A\u6682\u5B58 ",
            perception?.inboxCount ?? 0,
            " \u6761"
          ] }),
          perception?.inboxCount > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "ts-btn", "data-testid": "clear-inbox", onClick: () => runtime.clearInbox(), children: "\u6E05\u7A7A\u6682\u5B58" }) : null
        ] }),
        lastRouteText ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "ts-soft", "data-testid": "ru-shi-wo-wen-last-route", children: lastRouteText }) : null,
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "ts-soft", children: "\u754C\u9762\u53EA\u8BFB\u53D6\u4E2D\u67A2\u516C\u5F00\u4F5C\u606F\u72B6\u6001\u4E0E\u5668\u5B98\u81EA\u5DF1\u7684\u53BB\u6807\u8BC6\u8FD0\u884C\u8BA1\u6570\uFF1B\u4E0D\u8BFB\u53D6\u4EBA\u683C\u3001\u8BB0\u5FC6\u3001\u7559\u8A00\u6216\u8BED\u97F3\u6B63\u6587\u3002\u5BBF\u4E3B\u5728\u771F\u5B9E rofm \u6210\u529F\u540E\u63A5\u6536 daily-close\uFF0C\u5E76\u628A\u5BF9\u5E94\u533A\u95F4\u8FD0\u884C\u8D26\u5199\u5165\u5668\u5B98\u79C1\u6709\u76EE\u5F55\uFF1B\u6D4F\u89C8\u5668\u8349\u7A3F\u548C\u4F11\u606F\u6682\u5B58\u4E0D\u4F1A\u88AB\u65E5\u7EC8\u6E05\u7406\uFF1B\u4F11\u606F\u6682\u5B58\u4ECD\u53EA\u4FDD\u5B58\u5728\u672C\u9875\u5185\u5B58\uFF0C\u5237\u65B0\u9875\u9762\u4F1A\u6E05\u7A7A\u3002\u82E5\u672A\u8FDE\u63A5\uFF0C\u4F1A\u8BDD\u8F6F\u9501\u4ECD\u4F1A\u751F\u6548\u3002" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "ts-footer", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "ts-footnote", children: "\u8BBE\u7F6E\u4FDD\u5B58\u5728\u672C\u6D4F\u89C8\u5668\uFF1B\u8BED\u97F3\u8BC6\u522B\u4E0E\u6717\u8BFB\u90FD\u5728\u672C\u673A\u5B8C\u6210\u3002" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "ts-btn", "data-tone": "danger", onClick: () => runtime.resetSettings(), children: "\u6062\u590D\u9ED8\u8BA4" })
      ] })
    ] }) : null
  ] });
}

// client/src/ui/ReadAloudAction.tsx
var import_react2 = require("react");
var import_jsx_runtime2 = require("react/jsx-runtime");
function SpeakerGlyph({ stop }) {
  return stop ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("svg", { viewBox: "0 0 16 16", fill: "currentColor", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("rect", { x: "3.8", y: "3.8", width: "8.4", height: "8.4", rx: "1.4" }) }) : /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("svg", { viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: "1.4", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M2.2 6.2h2.3L7.4 3.6v8.8L4.5 9.8H2.2z" }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M9.6 6.1a2.9 2.9 0 0 1 0 3.8M11.4 4.5a5.3 5.3 0 0 1 0 7" })
  ] });
}
function ReadAloudAction(props) {
  const { sessionId, messageId, useConversation, runtime } = props;
  const state = (0, import_react2.useSyncExternalStore)(runtime.subscribe, runtime.getState);
  const useConv = typeof useConversation === "function" ? useConversation : (selector) => selector(null);
  const selectText = (0, import_react2.useCallback)((snapshot) => findAssistantText(snapshot, messageId), [messageId]);
  const text = useConv(selectText);
  const speakingThis = state.tts.phase === "speaking" && !state.tts.sampling && state.tts.messageId === messageId;
  const onClick = (0, import_react2.useCallback)(() => {
    if (!text) return;
    if (!runtime.getState().settings.speakEnabled && !speakingThis) {
    }
    runtime.toggleSpeakMessage({ messageId, text });
  }, [runtime, messageId, text, speakingThis]);
  if (!text) return null;
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
    "button",
    {
      type: "button",
      className: "ts-action-btn",
      "data-speaking": speakingThis ? "true" : void 0,
      "data-action-ongoing": speakingThis ? "" : void 0,
      "aria-label": speakingThis ? "\u505C\u6B62\u6717\u8BFB\u8FD9\u6761\u56DE\u590D" : "\u6717\u8BFB\u8FD9\u6761\u56DE\u590D",
      title: speakingThis ? "\u505C\u6B62\u6717\u8BFB" : "\u7528\u672C\u5730\u97F3\u8272\u6717\u8BFB\u8FD9\u6761\u56DE\u590D",
      onClick,
      children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(SpeakerGlyph, { stop: speakingThis })
    }
  );
}

// client/src/client.tsx
var PLUGIN_ID = "ru-shi-wo-wen";
var DOCK_SLOT = "conversation.input.dock";
var ACTIONS_SLOT = "conversation.chat.assistant-actions";
var styleEl = null;
function injectStyles() {
  if (styleEl || typeof document === "undefined" || !document.head) return;
  const el = document.createElement("style");
  el.setAttribute("data-ru-shi-wo-wen", "");
  el.textContent = styles_default;
  document.head.appendChild(el);
  styleEl = el;
}
var inject = ["slots"];
function apply(ctx) {
  injectStyles();
  const runtime = createRuntime();
  const disposeVoiceWatch = runtime.startVoiceWatch();
  ctx.effect?.(() => () => {
    try {
      disposeVoiceWatch?.();
    } catch {
    }
    void runtime.dispose();
  });
  try {
    ctx.inject(["remote", "remote.speech"], (scope) => {
      runtime.attachSpeech(scope.remote, scope.remote.speech);
      scope.effect?.(() => () => {
        void runtime.detachSpeech();
      });
    });
  } catch (error) {
    console.warn("[ru-shi-wo-wen] speech remote unavailable; continue without local STT", error);
  }
  try {
    ctx.inject?.(["remote", `remote.${HUB_NAMESPACE}`], (scope) => {
      const namespace = scope?.remote?.[HUB_NAMESPACE];
      if (!namespace || typeof namespace.restState !== "function") return;
      runtime.attachCompanion(namespace, HUB_NAMESPACE);
      scope.effect?.(() => () => {
        runtime.detachCompanion(namespace);
      });
    });
  } catch (error) {
    console.debug("[ru-shi-wo-wen] hub restState unavailable; will fall back to companion namespace", error);
  }
  try {
    ctx.inject?.(["remote", `remote.${COMPANION_NAMESPACE}`], (scope) => {
      const namespace = scope?.remote?.[COMPANION_NAMESPACE];
      if (!namespace || typeof namespace.restState !== "function") return;
      runtime.attachCompanion(namespace, COMPANION_NAMESPACE);
      scope.effect?.(() => () => {
        runtime.detachCompanion(namespace);
      });
    });
  } catch (error) {
    console.debug("[ru-shi-wo-wen] companion restState unavailable; continue without companion status", error);
  }
  try {
    ctx.inject?.(["remote", `remote.${ORGAN_NAMESPACE}`], (scope) => {
      const namespace = scope?.remote?.[ORGAN_NAMESPACE];
      if (!namespace || typeof namespace.organStatus !== "function") return;
      runtime.attachOrgan(namespace);
      scope.effect?.(() => () => {
        runtime.detachOrgan(namespace);
      });
    });
  } catch (error) {
    console.debug("[ru-shi-wo-wen] organ status unavailable; continue without host ledger UI", error);
  }
  try {
    ctx.inject?.(["conversation"], (scope) => {
      const conversation = scope?.conversation;
      if (!conversation || typeof conversation.blocks?.storeFor !== "function") return;
      runtime.attachConversation(conversation);
      scope.effect?.(() => () => {
        runtime.detachConversation(conversation);
      });
    });
  } catch (error) {
    console.debug("[ru-shi-wo-wen] conversation blocks unavailable; continue without block awareness", error);
  }
  try {
    ctx.slots.inject(DOCK_SLOT, () => ctx.slots.register({
      name: DOCK_SLOT,
      id: "ru-shi-wo-wen-dock",
      order: 60,
      inject: () => ({ runtime })
    }, Dock));
  } catch (error) {
    console.error("[ru-shi-wo-wen] failed to register dock slot", error);
  }
  try {
    ctx.slots.inject(ACTIONS_SLOT, () => ctx.slots.register({
      name: ACTIONS_SLOT,
      id: "ru-shi-wo-wen-read",
      order: 30,
      inject: () => ({ runtime })
    }, ReadAloudAction));
  } catch (error) {
    if (typeof console.debug === "function") console.debug("[ru-shi-wo-wen] assistant-actions slot unavailable", error);
  }
}
var client_default = { name: PLUGIN_ID, apply, inject };

})()
			return module.exports
		},
	})
})()
