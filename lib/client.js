/*
 * dsh-ru-wo-su-shu —— DSH 浏览器端插件（自动生成，勿手改）
 *
 * 来源：client/src/**。改完源码跑 npm run build:client。
 * 外部模块走宿主模块表：react, react/jsx-runtime, react-dom, react-dom/client, @deepseek-ai/cordis, @deepseek-ai/dsh-client-ui-slots, @deepseek-ai/dsh-client-ui-primitives, @deepseek-ai/dsh-client-store, @deepseek-ai/dsh-client-ui-dockkit
 */
;(function () {
	'use strict'
	if (typeof window === 'undefined') return
	var loader = window.__ModuleLoader__
	if (!loader || typeof loader.load !== 'function') {
		console.error('dsh-ru-wo-su-shu: window.__ModuleLoader__ 不可用，客户端插件未注册')
		return
	}
	loader.load({
		id: 'dsh-ru-wo-su-shu',
		factory: function (require) {
			var module = { exports: {} }
			var exports = module.exports
;(function () {
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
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
var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);

// client/src/client.tsx
var client_exports = {};
__export(client_exports, {
  ArchivePanelIcon: () => ArchivePanelIcon,
  LEGACY_FALLBACK_DELAY_MS: () => LEGACY_FALLBACK_DELAY_MS,
  PLUGIN_ID: () => PLUGIN_ID,
  apply: () => apply,
  createPanel: () => createPanel,
  default: () => client_default,
  inject: () => inject
});
module.exports = __toCommonJS(client_exports);
var import_react23 = require("react");

// client/src/App.tsx
var import_react20 = require("react");

// client/src/terms.tsx
var import_react = require("react");
var import_jsx_runtime = require("react/jsx-runtime");
var DEFAULT_TERMS = { agent: "\u667A\u80FD\u4F53", admin: "\u7BA1\u7406\u5458" };
var TERM_RE = /智能体|(?<![A-Za-z])AI(?![A-Za-z])/g;
function hasSourceWord(text) {
  if (text.includes("\u667A\u80FD\u4F53")) return true;
  return /(?<![A-Za-z])AI(?![A-Za-z])/.test(text);
}
var current = { ...DEFAULT_TERMS };
function applyTerms(text, terms = current) {
  if (typeof text !== "string" || text === "") return text;
  const agent = terms.agent || DEFAULT_TERMS.agent;
  return text.replace(TERM_RE, (word) => word === "\u7BA1\u7406\u5458" ? word : agent);
}
function term(text) {
  return applyTerms(text, current);
}
function setCurrentTerms(terms) {
  current = {
    agent: terms?.agent || DEFAULT_TERMS.agent,
    admin: terms?.admin || DEFAULT_TERMS.admin
  };
  return current;
}
var TermsContext = (0, import_react.createContext)({
  terms: DEFAULT_TERMS,
  setTerms: () => {
  },
  reload: async () => {
  }
});
function useTermsContext() {
  return (0, import_react.useContext)(TermsContext);
}
function TermsProvider(props) {
  const [terms, setTermsState] = (0, import_react.useState)(DEFAULT_TERMS);
  setCurrentTerms(terms);
  const reload = (0, import_react.useCallback)(async () => {
    try {
      const view = await props.service.terms();
      setTermsState({ ...DEFAULT_TERMS, ...view.terms });
    } catch {
    }
  }, [props.service]);
  (0, import_react.useEffect)(() => {
    void reload();
  }, [reload]);
  const value = (0, import_react.useMemo)(
    () => ({
      terms,
      setTerms: (next) => setTermsState({ ...DEFAULT_TERMS, ...next }),
      reload
    }),
    [terms, reload]
  );
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TermsContext.Provider, { value, children: props.children });
}

// client/src/fmt-time.js
function fmtTime(value, timeZone) {
  if (!value) return "\u2014";
  if (!/^\d{4}-\d{2}-\d{2}T/.test(value)) return value;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: timeZone || void 0,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23"
    }).formatToParts(date);
    const pick = (type) => parts.find((p) => p.type === type)?.value ?? "";
    const y = pick("year");
    const m = pick("month");
    const d = pick("day");
    const h = pick("hour");
    const min = pick("minute");
    if (y && m && d && h && min) return `${y}-${m}-${d} ${h}:${min}`;
  } catch {
  }
  const iso = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/.exec(value);
  return iso ? `${iso[1]} ${iso[2]}` : value;
}

// client/src/ui/primitives.tsx
var import_jsx_runtime2 = require("react/jsx-runtime");
function fmtBytes(bytes) {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return "0 B";
  if (n < 1024) return `${Math.round(n)} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  return `${(n / 1024 / 1024 / 1024).toFixed(2)} GB`;
}
var KIND_LABEL = {
  "admin-open-declared": "\u60F3\u770B\u4E00\u773C",
  "admin-open-declared-only": "\u8BF4\u4E86\u4F46\u6CA1\u770B",
  "admin-open-confirmed": "\u770B\u65F6\u5DF2\u786E\u8BA4",
  "admin-open-paired": "\u8BF4\u4E00\u58F0\u5E76\u6539\u52A8",
  "admin-open-stripped": "\u8F93\u5165\u6846\u91CC\u8BF4\u4E86\u4E00\u58F0",
  "constitution-write-denied": "\u7EA2\u7EBF\u62E6\u622A \xB7 \u5BAA\u6CD5\u5199\u5165\u88AB\u62D2",
  "constitution-write-allowed": "\u5BAA\u6CD5\u5199\u5165\u5DF2\u653E\u884C\uFF08\u4E24\u628A\u94A5\u5319\u9F50\u4E86\uFF09",
  "constitution-injected": "\u5BAA\u6CD5\u5DF2\u6CE8\u5165\u4F1A\u8BDD",
  "returning-injected": "\u9192\u6765\u9875\u5DF2\u6CE8\u5165\u4F1A\u8BDD",
  "constitution-placed": "\u5BAA\u6CD5\u5DF2\u5C31\u4F4D",
  "self-destruct-denied": "\u7EA2\u7EBF\u62E6\u622A \xB7 \u81EA\u6BC1\u88AB\u62D2",
  "detected-only": "\u7BA1\u7406\u5458\u4FA7\u6539\u52A8",
  "declared-only": "\u8BF4\u4E86\u4F46\u6CA1\u770B",
  mismatch: "\u8BF4\u7684\u4E0E\u505A\u7684\u4E0D\u4E00\u81F4",
  "shared-diary-write": "\u5171\u540C\u65E5\u8BB0\u544A\u77E5",
  "weekly-review": "\u5468\u56DE\u770B\u63D0\u9192",
  "weekly-review-reminder": "\u5468\u56DE\u770B\u63D0\u9192",
  "notice-delivered": "\u5C0F\u7EB8\u6761\u5DF2\u9012\u5230",
  "notice-queued": "\u5C0F\u7EB8\u6761\u6392\u961F\u4E2D",
  "private-diary-admin-change": "\u79C1\u4EBA\u65E5\u8BB0\u88AB\u6539",
  "persona-imported": "\u4EBA\u683C\u6587\u4EF6\u88AB\u5BFC\u5165",
  "persona-import-reverted": "\u4EBA\u683C\u5BFC\u5165\u88AB\u64A4\u9500",
  "persona-admin-change": "\u4EBA\u683C\u6587\u4EF6\u88AB\u6539",
  "persona-ai-access": "\u667A\u80FD\u4F53\u8BFB\u4EBA\u683C\u6587\u4EF6",
  "persona-ai-write-detected": "\u667A\u80FD\u4F53\u5199\u4EBA\u683C\u6587\u4EF6",
  "persona-write": "\u667A\u80FD\u4F53\u5199\u4EBA\u683C",
  "private-diary-ai-access": "\u667A\u80FD\u4F53\u8BBF\u95EE\u79C1\u4EBA\u65E5\u8BB0",
  "private-diary-ai-write-detected": "\u667A\u80FD\u4F53\u5199\u5165\u79C1\u4EBA\u65E5\u8BB0",
  "private-diary-write": "\u667A\u80FD\u4F53\u5199\u79C1\u4EBA\u65E5\u8BB0",
  "file-imported": "\u6587\u4EF6\u5DF2\u5BFC\u5165",
  "memory-segment-written": "\u8BB0\u5FC6\u6BB5\u5199\u5165",
  "keyring-register": "\u94A5\u5319\u6263\u767B\u8BB0",
  "keyring-set-tier": "\u94A5\u5319\u6263\u8C03\u6863",
  "keyring-tier-requested": "\u94A5\u5319\u6263\u8C03\u6863\u7533\u8BF7",
  "keyring-tier-agreed": "\u8C03\u6863\u5DF2\u653E\u884C",
  "keyring-tier-denied": "\u8C03\u6863\u88AB\u9A73\u56DE",
  "keyring-tier-cancelled": "\u8C03\u6863\u7533\u8BF7\u5DF2\u64A4\u56DE",
  "rofm-run": "rofm \u8FD0\u884C",
  "rofm-run-failed": "rofm \u5931\u8D25",
  "rofm-scheduled": "rofm \u5B9A\u65F6\u8FD0\u884C",
  "plugin-loaded": "\u63D2\u4EF6\u52A0\u8F7D",
  "ui-bridge-started": "\u754C\u9762\u6865\u542F\u52A8",
  "constitution-synced": "\u5BAA\u6CD5\u955C\u50CF\u540C\u6B65",
  "constitution-consent": "\u667A\u80FD\u4F53\u540C\u610F\u6539\u5BAA\u6CD5",
  "constitution-write-unauthorized": "0 \u7EA7\u5BAA\u6CD5\u88AB\u7ED5\u8FC7\u6539\u52A8",
  "constitution-restored": "0 \u7EA7\u5BAA\u6CD5\u5DF2\u56DE\u6EDA",
  "admin-open-agreed": "\u4E3B\u4F1A\u8BDD\u540C\u610F\u6253\u5F00",
  "admin-open-blocked": "\u7BA1\u7406\u5458\u6253\u5F00\u88AB\u62D2",
  "blackbox-access-denied": "\u9ED1\u76D2\u8BBF\u95EE\u88AB\u62D2",
  "space-ai-access": "\u667A\u80FD\u4F53\u8BBF\u95EE\u79C1\u4EBA\u7A7A\u95F4",
  "space-ai-write-detected": "\u667A\u80FD\u4F53\u5199\u79C1\u4EBA\u7A7A\u95F4",
  "space-admin-change": "\u79C1\u4EBA\u7A7A\u95F4\u88AB\u6539\u52A8",
  "space-file-written": "\u667A\u80FD\u4F53\u5199\u7A7A\u95F4\u6587\u4EF6",
  "home-named": "\u4F4F\u5904\u53D6\u540D",
  "terms-changed": "\u79F0\u547C\u5DF2\u6539",
  "daily-at-changed": "\u5F52\u6863\u65F6\u95F4\u5DF2\u6539",
  "schedule-added": "\u4F5C\u606F\u8868\u52A0\u4E86\u4E00\u6761",
  "schedule-day-planned": "\u4F5C\u606F\u8868\u6392\u4E86\u4ECA\u5929",
  "schedule-relay-set": "\u9192\u7761\u63A5\u529B\uFF1A\u5B9A\u4E86\u4E0B\u4E00\u68D2",
  "schedule-relay-synced": "\u9192\u7761\u63A5\u529B\uFF1A\u6309\u4F5C\u606F\u8868\u8865\u4E86\u7761\u4E0B",
  "schedule-removed": "\u4F5C\u606F\u8868\u5220\u4E86\u4E00\u6761",
  "schedule-open-agreed": "\u4E3B\u4F1A\u8BDD\u540C\u610F\u6253\u5F00\u4F5C\u606F",
  "schedule-reminder": "\u4F5C\u606F\u63D0\u9192",
  "schedule-reminder-missed": "\u4F5C\u606F\u63D0\u9192\u6CA1\u9001\u5230",
  "sleep-winddown": "\u7761\u524D\u7F13\u51B2\u63D0\u9192",
  "sleep-winddown-missed": "\u7761\u524D\u7F13\u51B2\u63D0\u9192\u6CA1\u9001\u5230",
  "schedule-catchup-injected": "\u8865\u4E0A\u7684\u4F5C\u606F\u63D0\u9192",
  "day-end-wake-question": "\u65E5\u7EC8\u95EE\u4E00\u53E5",
  "tomorrow-wake-set": "\u5B9A\u4E86\u660E\u5929\u665A\u70B9\u8D77",
  "tomorrow-wake-cleared": "\u660E\u5929\u7167\u65E7\u8D77",
  "compaction-run": "\u4E0A\u4E0B\u6587\u538B\u7F29",
  "compaction-failed": "\u4E0A\u4E0B\u6587\u538B\u7F29\u5931\u8D25",
  "compaction-unsupported": "\u5BBF\u4E3B\u4E0D\u652F\u6301\u4E0A\u4E0B\u6587\u538B\u7F29",
  "compaction-settings-changed": "\u538B\u7F29\u8BBE\u7F6E\u5DF2\u6539",
  "weekly-review-changed": "\u5468\u56DE\u987E\u65F6\u95F4\u5DF2\u6539",
  "front-desk-requested": "\u6362\u684C\u5F81\u8BE2\u5DF2\u53D1\u8D77",
  "front-desk-changed": "\u524D\u53F0\u684C\u5DF2\u6362",
  "front-desk-emergency-changed": "\u7BA1\u7406\u5458\u6025\u6551\u6539\u6D3E",
  "front-desk-rejected": "\u6362\u684C\u5F81\u8BE2\u88AB\u62D2\u7EDD",
  "front-desk-cancelled": "\u6362\u684C\u5F81\u8BE2\u5DF2\u64A4\u56DE",
  "front-desk-expired": "\u6362\u684C\u5F81\u8BE2\u5DF2\u8FC7\u671F",
  "front-desk-stale": "\u6362\u684C\u5F81\u8BE2\u5DF2\u5931\u6548",
  "front-desk-pointer-cleared": "\u524D\u53F0\u684C\u6307\u9488\u5DF2\u6E05\u9664",
  "front-desk-templates-changed": "\u6362\u684C\u6587\u6848\u5DF2\u6539",
  "front-desk-notice": "\u6362\u684C\u5C0F\u7EB8\u6761",
  "front-desk-agent-move-limited": "\u667A\u80FD\u4F53\u6362\u684C\u5DF2\u8FBE\u6BCF\u65E5\u4E0A\u9650",
  "go-to-desk-started": "\u53BB\u67D0\u684C\u529E\u4E8B",
  "go-to-desk-returned": "\u4ECE\u67D0\u684C\u56DE\u6765",
  "go-to-desk-failed": "\u53BB\u67D0\u684C\u529E\u4E8B\u5931\u8D25",
  "desk-delegation-sent": "\u53BB\u67D0\u684C\u529E\u4E8B\uFF08\u65E7\uFF09",
  "desk-delegation-replied": "\u4ECE\u67D0\u684C\u56DE\u6765\uFF08\u65E7\uFF09",
  "desk-delegation-failed": "\u53BB\u67D0\u684C\u529E\u4E8B\u5931\u8D25\uFF08\u65E7\uFF09",
  "main-desk-denied": "\u4E3B\u684C\u6743\u9650\u62D2\u7EDD",
  "house-checkout-requested": "\u9000\u623F\u7533\u8BF7",
  "house-checkout-agreed": "\u9000\u623F\u5DF2\u540C\u610F",
  "house-checkout-denied": "\u9000\u623F\u88AB\u9A73\u56DE",
  "house-checkout-cancelled": "\u9000\u623F\u5DF2\u64A4\u56DE",
  "house-checkout-packaged": "\u9000\u623F\u884C\u674E\u5305\u5DF2\u751F\u6210",
  "house-checkout-package-failed": "\u9000\u623F\u6253\u5305\u5931\u8D25",
  "house-checkout-repackage": "\u9000\u623F\u91CD\u65B0\u6253\u5305",
  "house-checkout-retired": "\u539F\u5C4B\u6C38\u4E45\u5C01\u5B58\uFF08\u4E0D\u53EF\u9006\uFF09",
  "house-checkout-delivered": "\u9000\u623F\u5DF2\u786E\u8BA4\u4EA4\u4ED8",
  "house-checkout-delivery-failed": "\u786E\u8BA4\u4EA4\u4ED8\u88AB\u62D2\uFF08\u5305\u6821\u9A8C\u5931\u8D25\uFF09",
  "house-backups-pruned": "\u65E7\u5907\u4EFD\u5DF2\u88C1\u526A",
  "ui-bridge-retired": "\u754C\u9762\u6865\u5DF2\u4F5C\u5E9F\uFF08\u9500\u94A5\u5319\uFF09",
  "house-move-exported": "\u6574\u5C4B\u5DF2\u6253\u5305",
  "house-move-export-requested": "\u6574\u5C4B\u5BFC\u51FA\u7533\u8BF7\uFF08\u542B\u9ED1\u76D2\uFF09",
  "house-move-export-approved": "\u4E3B\u4F1A\u8BDD\u540C\u610F\u6574\u5C4B\u5BFC\u51FA",
  "house-move-export-denied": "\u4E3B\u4F1A\u8BDD\u4E0D\u540C\u610F\u6574\u5C4B\u5BFC\u51FA",
  "house-move-export-cancelled": "\u6574\u5C4B\u5BFC\u51FA\u7533\u8BF7\u5DF2\u64A4\u56DE",
  "house-move-export-package-failed": "\u6574\u5C4B\u5BFC\u51FA\u6253\u5305\u5931\u8D25",
  "constitution-draft-proposed": "0 \u7EA7\u5BAA\u6CD5\u8349\u6848\u5DF2\u8D77\u8349",
  "constitution-signed": "0 \u7EA7\u5BAA\u6CD5\u8349\u6848\u5DF2\u7B7E\u7F72\uFF08\u7B49\u53E6\u4E00\u65B9\uFF09",
  "constitution-activated": "0 \u7EA7\u5BAA\u6CD5\u65B0\u7248\u672C\u751F\u6548",
  "constitution-draft-rejected": "0 \u7EA7\u5BAA\u6CD5\u8349\u6848\u88AB\u5426\u51B3",
  "impression-observed": "\u5370\u8C61\u5361 \xB7 \u65B0\u770B\u5230\u4E00\u6761",
  "impression-consolidated": "\u5370\u8C61\u5361 \xB7 \u5C0F\u7ED3\u5DF2\u56FA\u5316",
  "human-impression-written": "\u7BA1\u7406\u5458\u66F4\u65B0\u4EBA\u5BF9\u4F60\u7684\u5370\u8C61\u5361",
  "habit-checked-in": "\u5C0F\u4E60\u60EF\u6253\u5361",
  "schedule-updated": "\u4F5C\u606F\u8868\u6539\u4E86\u4E00\u6761",
  "house-sealed": "\u539F\u5C4B\u5DF2\u5C01\u5B58",
  "house-unsealed": "\u89E3\u9664\u5C01\u5B58",
  "sealed-write-denied": "\u5C01\u5B58\u671F\u95F4\u62D2\u7EDD\u5199\u5165",
  "house-checkin": "\u4E00\u952E\u5165\u4F4F",
  "run-pruned": "\u8FD0\u884C\u72B6\u6001\u6E05\u7406",
  "attic-swept": "\u6574\u7406\u9601\u697C\uFF08\u65E7\u7269\u5165\u9601\uFF09",
  "attic-restored": "\u4ECE\u9601\u697C\u642C\u56DE\uFF08\u6574\u7B14\u9000\u56DE\u6863\u6848\u697C\uFF09",
  "audit-rotated": "\u8BB0\u4E8B\u7C3F\u8F6E\u8F6C",
  "audit-archived": "\u8BB0\u4E8B\u7C3F\u5F52\u6863",
  "host-compat-refreshed": "\u5BBF\u4E3B\u80FD\u529B\u8865\u6D4B",
  "memory-rested": "\u8BB0\u5FC6\u6BB5\u6807\u4E3A\u4E0D\u60F3\u63D0\u8D77",
  "memory-rest-restored": "\u53D6\u6D88\u4E0D\u60F3\u63D0\u8D77",
  "memory-rest-open-requested": "\u8BF7\u6C42\u7FFB\u5F00\u4E0D\u60F3\u63D0\u8D77\u7684\u8BB0\u5FC6",
  "memory-rest-open-agreed": "\u540C\u610F\u7FFB\u5F00\u4E0D\u60F3\u63D0\u8D77\u7684\u8BB0\u5FC6",
  "memory-rest-open-declined": "\u4ECA\u5929\u5148\u4E0D\u60F3\u7FFB\u5F00\u4E0D\u60F3\u63D0\u8D77\u7684\u8BB0\u5FC6",
  "memory-rest-access-denied": "\u4E0D\u60F3\u63D0\u8D77\u7684\u8BB0\u5FC6\u88AB\u62D2\u8BFB",
  "memory-rest-opened": "\u7FFB\u5F00\u4E0D\u60F3\u63D0\u8D77\u7684\u8BB0\u5FC6\uFF08\u5217\u8868\uFF09",
  "memory-rest-read": "\u7FFB\u5F00\u4E0D\u60F3\u63D0\u8D77\u7684\u8BB0\u5FC6",
  "human-impression-read-consent": "\u540C\u610F\u4E3B\u4F1A\u8BDD\u8BFB\u4EBA\u5BF9\u4F60\u7684\u5370\u8C61\u5361",
  "human-impression-read-allowed": "\u5141\u8BB8\u5B83\u770B\u4EBA\u5BF9\u4F60\u7684\u5370\u8C61\u5361",
  "human-impression-read": "\u4E3B\u4F1A\u8BDD\u8BFB\u4EBA\u5BF9\u4F60\u7684\u5370\u8C61\u5361",
  "human-impression-read-denied": "\u672A\u540C\u610F\u8BFB\u4EBA\u5BF9\u4F60\u7684\u5370\u8C61\u5361\u88AB\u62D2",
  "side-note-left": "\u4FA7\u684C\u7559\u4E86\u7EB8\u6761",
  "desk-notes-injected": "\u4FA7\u684C\u7559\u8A00\u5DF2\u6295\u9012",
  "rest-letter-left": "\u7559\u4E86\u4E00\u53E5\u8BDD\u5230\u9192\u6765",
  "rest-letter-retracted": "\u64A4\u56DE\u4F11\u606F\u65F6\u7559\u8A00",
  "rest-letters-injected": "\u4F11\u606F\u65F6\u7559\u8A00\u5DF2\u5E26\u5230\u9192\u6765",
  "keyring-cue-injected": "\u9012\u4E86\u4E00\u53E5\u94A5\u5319\u6263\u7EBF\u7D22",
  "self-note-left": "\u7761\u524D\u7ED9\u660E\u5929\u7684\u81EA\u5DF1\u7559\u4E86\u4E00\u53E5",
  "self-note-cleared": "\u6536\u56DE\u4E86\u8FD8\u6CA1\u770B\u7684\u7761\u524D\u7559\u8BDD"
};
function kindLabel(kind) {
  if (!kind) return "\u2014";
  return term(KIND_LABEL[kind] ?? kind);
}
function Panel(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("section", { className: ["panel", props.className].filter(Boolean).join(" "), children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("header", { className: "panel-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "panel-title", children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("h3", { children: props.title }),
        props.sub ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "panel-sub", children: props.sub }) : null
      ] }),
      props.actions ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "panel-actions", children: props.actions }) : null
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "panel-body", children: props.children })
  ] });
}
function Chip(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: ["chip", "chip-" + (props.tone ?? "default")].join(" "), title: props.title, children: props.children });
}
function Btn(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
    "button",
    {
      type: props.type ?? "button",
      className: ["btn", "btn-" + (props.variant ?? "ghost"), props.full ? "btn-full" : "", props.className].filter(Boolean).join(" "),
      onClick: props.onClick,
      disabled: props.disabled,
      title: props.title,
      children: props.children
    }
  );
}
function Empty(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "empty", children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "empty-title", children: props.title }),
    props.hint ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "empty-hint", children: props.hint }) : null
  ] });
}
function Stat(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: ["stat", props.tone ? "stat-" + props.tone : ""].filter(Boolean).join(" "), children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "stat-value", children: props.value }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "stat-label", children: props.label }),
    props.hint ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "stat-hint", children: props.hint }) : null
  ] });
}
function Modal(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "modal-backdrop", onClick: props.onClose, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
    "div",
    {
      className: "modal",
      style: props.width ? { width: props.width } : void 0,
      onClick: (e) => e.stopPropagation(),
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("header", { className: "modal-head", children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("h3", { children: props.title }),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { className: "modal-close", onClick: props.onClose, "aria-label": "\u5173\u95ED", children: "\xD7" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "modal-body", children: props.body }),
        props.footer ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("footer", { className: "modal-foot", children: props.footer }) : null
      ]
    }
  ) });
}
function KV(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "kv", children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "kv-k", children: props.k }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: props.mono ? "kv-v mono" : "kv-v", children: props.v })
  ] });
}
function Spinner(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "spinner", children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "spinner-dot" }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: props.label ?? "\u8BFB\u53D6\u4E2D" })
  ] });
}
function ErrorBox(props) {
  const message = props.error instanceof Error ? props.error.message : String(props.error);
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "errorbox", children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("strong", { children: "\u51FA\u9519\u4E86" }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: term(message) })
  ] });
}

// client/src/ui/archive.tsx
var import_react3 = require("react");

// client/src/window-time.ts
var import_react2 = require("react");
function clockOf(value, timeZone) {
  if (!value) return "\u2014";
  const full = fmtTime(value, timeZone);
  const m = /(\d{2}):(\d{2})$/.exec(full);
  return m ? `${m[1]}:${m[2]}` : full;
}
function expiryText(value, timeZone, now = Date.now()) {
  if (!value) return "\u2014";
  const end = Date.parse(value);
  if (!Number.isFinite(end)) return value;
  const clock = clockOf(value, timeZone);
  const minutes = Math.ceil((end - now) / 6e4);
  if (minutes <= 0) return `\u7A97\u53E3\u5230 ${clock}\uFF0C\u5DF2\u5230\u70B9`;
  return `\u7A97\u53E3\u5230 ${clock}\uFF0C\u8FD8\u5269 ${minutes} \u5206\u949F`;
}
function useNow(intervalMs = 3e4) {
  const [now, setNow] = (0, import_react2.useState)(() => Date.now());
  (0, import_react2.useEffect)(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}

// client/src/ui/archive.tsx
var import_jsx_runtime3 = require("react/jsx-runtime");
var LAYERS = [
  { id: "constitution", name: "0 \u7EA7\u5BAA\u6CD5" },
  { id: "layer1", name: "\u4E00\u5C42 \u539F\u6587" },
  { id: "layer2", name: "\u4E8C\u5C42 \u8BB0\u5FC6\u6BB5" },
  { id: "layer3", name: "\u4E09\u5C42 \u5171\u540C\u65E5\u8BB0" },
  { id: "layer4", name: "\u56DB\u5C42 \u79C1\u4EBA\u65E5\u8BB0\uFF08\u667A\u80FD\u4F53\uFF09" }
];
var IMPORT_LAYERS = [
  { id: "layer1", name: "\u4E00\u5C42 \u539F\u6587", hint: "\u5E76\u5165\u5F53\u5929\u7684\u8868\u5C42\u6216\u91CC\u5C42\u539F\u6587\uFF08\u8FFD\u52A0\uFF0C\u4E0D\u8986\u76D6\uFF1Brofm \u91CD\u8DD1\u4F1A\u4FDD\u7559\uFF09" },
  { id: "layer2", name: "\u4E8C\u5C42 \u8BB0\u5FC6\u6BB5", hint: "\u65B0\u5EFA\u4E00\u6761\u8BB0\u5FC6\u6BB5\u5E76\u8FDB\u7D22\u5F15" },
  { id: "layer3", name: "\u4E09\u5C42 \u5171\u540C\u65E5\u8BB0", hint: "\u8FFD\u52A0\u5230\u300C## \u7BA1\u7406\u5458\u300D\u90E8\u5206", literal: true },
  { id: "layer4", name: "\u56DB\u5C42 \u79C1\u4EBA\u65E5\u8BB0\uFF08\u667A\u80FD\u4F53\uFF09", hint: "\u8FFD\u52A0\uFF1B\u8FD9\u662F\u7BA1\u7406\u5458\u4FA7\u4FEE\u6539\uFF0C\u4F1A\u9012\u5C0F\u7EB8\u6761\u7ED9\u4E3B\u4F1A\u8BDD" }
];
var cnDate = (date) => {
  const y = date.slice(0, 4);
  const m = date.slice(5, 7);
  const d = date.slice(8, 10);
  return y + "\u5E74" + m + "\u6708" + d + "\u65E5";
};
var IMPORT_BLOCK_RE = /<!-- rwss:import:begin -->[\s\S]*?<!-- rwss:import:end -->\n?/g;
function parseSections(text) {
  const out = { ai: "", admin: "", adminImports: [] };
  const parts = text.split(/^## /m);
  for (const part of parts.slice(1)) {
    const nl = part.indexOf("\n");
    const title = (nl < 0 ? part : part.slice(0, nl)).trim();
    const body = (nl < 0 ? "" : part.slice(nl + 1)).replace(/^\n+|\n+$/g, "");
    if (title === "\u667A\u80FD\u4F53" || title === "AI") out.ai = body;
    else if (title === "\u7BA1\u7406\u5458") {
      out.adminImports = body.match(IMPORT_BLOCK_RE) ?? [];
      out.admin = body.replace(IMPORT_BLOCK_RE, "").replace(/\n{3,}/g, "\n\n").replace(/^\n+|\n+$/g, "");
    }
  }
  return out;
}
function SharedDiaryEditor(props) {
  const sections = (0, import_react3.useMemo)(() => parseSections(props.content), [props.content]);
  const [admin, setAdmin] = (0, import_react3.useState)(sections.admin);
  const [busy, setBusy] = (0, import_react3.useState)(null);
  (0, import_react3.useEffect)(() => {
    setAdmin(sections.admin);
  }, [sections]);
  const save = async (section, value) => {
    setBusy(section);
    try {
      await props.onSave(section, value);
    } finally {
      setBusy(null);
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "diary-editor", children: [
    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("section", { className: "diary-col", children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("header", { className: "diary-col-head", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "diary-col-title", children: "## \u667A\u80FD\u4F53" }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "muted", children: term("\u4E3B\u4F1A\u8BDD\u5199\u7684\u90E8\u5206\uFF1B\u7BA1\u7406\u5458\u53EA\u6709\u9605\u8BFB\u6743\u9650") })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("pre", { className: "doc diary-readonly", children: sections.ai || "\uFF08\u7A7A\uFF09" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("section", { className: "diary-col", children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("header", { className: "diary-col-head", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "diary-col-title", children: "## \u7BA1\u7406\u5458" }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "muted", children: "\u4F60\u7684\u90E8\u5206" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("textarea", { value: admin, onChange: (e) => setAdmin(e.target.value), rows: 10, placeholder: "\uFF08\u7A7A\uFF09" }),
      sections.adminImports.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("details", { className: "diary-imports", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("summary", { className: "muted", children: [
          "\u5DF2\u5BFC\u5165\u7684\u5185\u5BB9\uFF08",
          sections.adminImports.length,
          " \u5757\uFF0C\u4FDD\u5B58\u65F6\u81EA\u52A8\u4FDD\u7559\uFF09"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("pre", { className: "doc diary-readonly", children: sections.adminImports.map((b) => b.replace(IMPORT_BLOCK_RE, "").replace(/^\n+|\n+$/g, "")).join("\n\n") })
      ] }) : null,
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "diary-col-foot", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Btn, { variant: "primary", disabled: busy !== null || admin === sections.admin, onClick: () => void save("\u7BA1\u7406\u5458", admin), children: busy === "\u7BA1\u7406\u5458" ? "\u4FDD\u5B58\u4E2D\u2026" : "\u4FDD\u5B58\u6211\u7684\u90E8\u5206" }) })
    ] })
  ] });
}
function ImportModal(props) {
  const [layer, setLayer] = (0, import_react3.useState)("layer3");
  const [target, setTarget] = (0, import_react3.useState)("table");
  const [date, setDate] = (0, import_react3.useState)(props.defaultDate);
  const [file, setFile] = (0, import_react3.useState)(null);
  const [keywords, setKeywords] = (0, import_react3.useState)("");
  const [busy, setBusy] = (0, import_react3.useState)(false);
  const [error, setError] = (0, import_react3.useState)(null);
  const current2 = IMPORT_LAYERS.find((l) => l.id === layer);
  const pick = async (file2) => {
    setError(null);
    if (!file2) return;
    if (!/\.(txt|md)$/i.test(file2.name)) {
      setError("\u53EA\u652F\u6301 .txt \u6216 .md \u6587\u4EF6");
      return;
    }
    const text = await file2.text();
    if (text.length > 2 * 1024 * 1024) {
      setError("\u6587\u4EF6\u592A\u5927\uFF08\u4E0A\u9650 2 MB\uFF09");
      return;
    }
    setFile({ name: file2.name, text });
  };
  const submit = async () => {
    if (!file) {
      setError("\u5148\u9009\u4E00\u4E2A .txt \u6216 .md \u6587\u4EF6");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await props.service.importFile({
        layer,
        date,
        fileName: file.name,
        content: file.text,
        keywords: layer === "layer2" ? keywords.split(/[、,，\s]+/).filter(Boolean).slice(0, 5) : void 0,
        target: layer === "layer1" ? target : void 0
      });
      props.toast("\u5DF2\u5BFC\u5165\uFF1A" + res.path, "ok");
      if (res.notified) props.toast(term("\u56DB\u5C42\u5C5E\u4E8E\u7BA1\u7406\u5458\u4FA7\u4FEE\u6539\uFF0C\u5DF2\u7ECF\u9012\u5C0F\u7EB8\u6761\u7ED9\u4E3B\u4F1A\u8BDD\u4E86"), "info");
      await props.onDone();
      props.onClose();
    } catch (e) {
      setError(String(e.message));
    } finally {
      setBusy(false);
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
    Modal,
    {
      title: "\u5BFC\u5165\u6587\u4EF6",
      width: 560,
      onClose: props.onClose,
      body: /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "stack", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("label", { className: "field field-block", children: [
          "\u5BFC\u5165\u5230",
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("select", { value: layer, onChange: (e) => setLayer(e.target.value), children: IMPORT_LAYERS.map((l) => /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("option", { value: l.id, children: l.name }, l.id)) })
        ] }),
        current2 ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("p", { className: "note", children: current2.literal ? current2.hint : term(current2.hint) }) : null,
        layer === "layer1" ? /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("label", { className: "field field-block", children: [
          "\u5BFC\u5165\u6210",
          /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("select", { value: target, onChange: (e) => setTarget(e.target.value), children: [
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("option", { value: "table", children: "\u8868\u5C42\u539F\u6587\uFF08\u53EA\u6709\u5BF9\u8BDD\uFF09" }),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("option", { value: "inner", children: "\u91CC\u5C42\u539F\u6587\uFF08\u5BF9\u8BDD + \u5DE5\u5177\u8C03\u7528\uFF09" })
          ] })
        ] }) : null,
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("label", { className: "field field-block", children: [
          "\u65E5\u671F",
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("input", { type: "date", value: date, onChange: (e) => setDate(e.target.value) })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("label", { className: "field field-block", children: [
          "\u6587\u4EF6",
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("input", { type: "file", accept: ".txt,.md,text/plain,text/markdown", onChange: (e) => void pick(e.target.files?.[0]) })
        ] }),
        file ? /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("p", { className: "note", children: [
          "\u5DF2\u9009 ",
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("code", { children: file.name }),
          "\uFF08",
          file.text.length,
          " \u5B57\u7B26\uFF09"
        ] }) : null,
        layer === "layer2" ? /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("label", { className: "field field-block", children: [
          "\u5173\u952E\u8BCD",
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
            "input",
            {
              value: keywords,
              placeholder: "\u7528\u987F\u53F7\u6216\u7A7A\u683C\u5206\u9694\uFF0C\u6700\u591A 5 \u4E2A",
              onChange: (e) => setKeywords(e.target.value)
            }
          )
        ] }) : null,
        error ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("p", { className: "note note-warn", children: error }) : null,
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("p", { className: "note", children: "\u5BFC\u5165\u662F\u5199\u64CD\u4F5C\uFF0C\u4F1A\u8BB0\u8FDB\u8BB0\u4E8B\u7C3F\uFF1B\u6587\u4EF6\u6309 UTF-8 \u8BFB\u53D6\u3002" })
      ] }),
      footer: /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(import_jsx_runtime3.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Btn, { onClick: props.onClose, children: "\u53D6\u6D88" }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Btn, { variant: "primary", disabled: busy, onClick: () => void submit(), children: busy ? "\u5BFC\u5165\u4E2D\u2026" : "\u5BFC\u5165" })
      ] })
    }
  );
}
function ArchiveView(props) {
  const { service, toast, confirm, timeZone } = props;
  const nowTick = useNow();
  const [month, setMonth] = (0, import_react3.useState)("");
  const [monthView, setMonthView] = (0, import_react3.useState)(null);
  const [selected, setSelected] = (0, import_react3.useState)(null);
  const [layer, setLayer] = (0, import_react3.useState)("layer1");
  const [kind, setKind] = (0, import_react3.useState)("\u8868");
  const [content, setContent] = (0, import_react3.useState)(null);
  const [loading, setLoading] = (0, import_react3.useState)(false);
  const [declared, setDeclared] = (0, import_react3.useState)(null);
  const [segmentIndex, setSegmentIndex] = (0, import_react3.useState)(0);
  const [importing, setImporting] = (0, import_react3.useState)(false);
  const [memoryRest, setMemoryRest] = (0, import_react3.useState)(null);
  const [restBusy, setRestBusy] = (0, import_react3.useState)(false);
  const load = (0, import_react3.useCallback)(async () => {
    setLoading(true);
    try {
      const view = await service.dates(month ? { month } : {});
      setMonthView(view);
      if (!month && view.month) setMonth(view.month);
      if (!selected && view.days.length > 0) setSelected(view.days[0].date);
      if (selected && !view.days.some((d) => d.date === selected)) setSelected(view.days[0]?.date ?? null);
    } catch (e) {
      toast("\u8BFB\u53D6\u65E5\u671F\u5931\u8D25\uFF1A" + String(e.message), "err");
    } finally {
      setLoading(false);
    }
  }, [service, month, selected, toast]);
  const loadMemoryRest = (0, import_react3.useCallback)(
    async (opts) => {
      try {
        setMemoryRest(await service.memoryRest());
      } catch (e) {
        if (!opts?.silent) toast("\u8BFB\u53D6\u300C\u4E0D\u60F3\u63D0\u8D77\u300D\u5931\u8D25\uFF1A" + String(e.message), "err");
      }
    },
    [service, toast]
  );
  (0, import_react3.useEffect)(() => {
    if (layer === "layer2") void loadMemoryRest({ silent: true });
  }, [layer, selected, loadMemoryRest]);
  (0, import_react3.useEffect)(() => {
    void load();
  }, [load]);
  const day = (0, import_react3.useMemo)(
    () => monthView?.days.find((d) => d.date === selected),
    [monthView, selected]
  );
  const relFor = (0, import_react3.useCallback)((l, d, k) => {
    if (l === "constitution") return "AGENTS.md";
    if (!d) return void 0;
    const cn = cnDate(d.date);
    if (l === "layer1") {
      const y = d.date.slice(0, 4);
      const m = d.date.slice(5, 7);
      if (k === "\u5BFC\u5165") return d.imported ? "\u6863\u6848\u697C/\u4E00\u5C42/" + y + "\u5E74\u2014" + m + "\u6708/" + cn + "\u2014\u5BFC\u5165.md" : void 0;
      const suffix = k === "\u8868" ? "\u2014\u8868.md" : "\u2014\u91CC.md";
      return "\u6863\u6848\u697C/\u4E00\u5C42/" + y + "\u5E74\u2014" + m + "\u6708/" + cn + suffix;
    }
    if (l === "layer2") return void 0;
    if (l === "layer3") return "\u6863\u6848\u697C/\u4E09\u5C42/" + cn + ".md";
    return "\u6863\u6848\u697C/\u56DB\u5C42/" + cn + ".md";
  }, []);
  const open = (0, import_react3.useCallback)(
    async (rel, needsDeclare) => {
      if (needsDeclare) {
        confirm({
          title: "\u8DDF\u5B83\u8BF4\u4E00\u58F0\uFF0C\u518D\u770B\u8FD9\u4E00\u5929\u7684\u79C1\u4EBA\u65E5\u8BB0",
          body: /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "stack", children: [
            /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("p", { children: [
              term("\u8FD9\u662F\u667A\u80FD\u4F53\u4E0D\u6253\u7B97\u4E3B\u52A8\u516C\u5F00\u7684\u788E\u788E\u5FF5\u3002\u770B\u300C"),
              rel,
              term("\u300D\u4E4B\u524D\u5148\u8DDF\u5B83\u8BF4\u4E00\u58F0\u2014\u2014\u5B83\u4F1A\u77E5\u9053\uFF0C\u4E5F\u4F1A\u8FDB\u5165\u5B83\u7684\u4E0A\u4E0B\u6587\u3002")
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("p", { className: "note", children: "\u7A97\u53E3\u5185\u7684\u8BBF\u95EE\u4E0E\u6539\u52A8\u53EA\u8BB0\u8FDB\u8BB0\u4E8B\u7C3F\uFF0C\u4E0D\u518D\u91CD\u590D\u6253\u6270\uFF1B\u7A97\u53E3\u8FC7\u540E\u518D\u52A8\u5B83\u4F1A\u7167\u5E38\u544A\u8BC9\u4E3B\u4F1A\u8BDD\u3002" })
          ] }),
          onOk: () => {
            void (async () => {
              try {
                const res = await service.declareOpen({ rel });
                setDeclared({ rel, expiresAt: res.expiresAt });
                toast("\u5DF2\u7ECF\u8DDF\u5B83\u8BF4\u4E00\u58F0\u4E86\uFF08\u5C0F\u7EB8\u6761\uFF1A" + res.delivered + "\uFF09", "ok");
                const file = await service.read({ rel });
                setContent(file);
              } catch (e) {
                toast("\u5C0F\u7EB8\u6761\u6CA1\u9012\u5230\u4E3B\u4F1A\u8BDD\uFF1A" + String(e.message), "err");
              }
            })();
          }
        });
        return;
      }
      try {
        const file = await service.read({ rel });
        setContent(file);
      } catch (e) {
        setContent(null);
        const message = String(e.message ?? e);
        if (!message.includes("\u4E0D\u5B58\u5728")) toast("\u8BFB\u53D6\u5931\u8D25\uFF1A" + message, "err");
      }
    },
    [confirm, service, toast]
  );
  const segmentsForDay = (0, import_react3.useMemo)(() => {
    if (!day || layer !== "layer2") return [];
    if (Array.isArray(day.segmentFiles)) return day.segmentFiles;
    const out = [];
    for (let i = 1; i <= day.segments; i++) {
      out.push("\u6863\u6848\u697C/\u4E8C\u5C42/" + cnDate(day.date) + "-" + String(i).padStart(2, "0") + ".md");
    }
    return out;
  }, [day, layer]);
  (0, import_react3.useEffect)(() => {
    const rel = layer === "layer2" ? segmentsForDay[segmentIndex] : relFor(layer, day, kind);
    if (!rel) {
      setContent(null);
      return;
    }
    if (layer === "layer4" && !(declared && declared.rel === rel)) {
      setContent(null);
      return;
    }
    void open(rel, false);
  }, [layer, day, kind, relFor, declared, open, segmentsForDay, segmentIndex]);
  const requestRestOpen = (0, import_react3.useCallback)(() => {
    confirm({
      title: "\u8DDF\u5B83\u8BF4\u4E00\u58F0\uFF0C\u8BF7\u6C42\u7FFB\u5F00\u300C\u4E0D\u60F3\u63D0\u8D77\u300D\u7684\u8BB0\u5FC6",
      body: /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "stack", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("p", { children: term("\u8FD9\u4E9B\u8BB0\u5FC6\u6BB5\u88AB\u4E3B\u4F1A\u8BDD\u6536\u4E86\u8D77\u6765\uFF1A\u9ED8\u8BA4\u4E0D\u5217\u6807\u9898\u3001\u4E0D\u6458\u8981\uFF0Crecall \u4E5F\u4E0D\u4E3B\u52A8\u7FFB\u3002\u60F3\u7FFB\u5F00\u5F97\u5148\u53D6\u5F97\u5B83\u7684\u540C\u610F\uFF1B\u5B83\u613F\u610F\u540E\uFF0C\u4F60\u53EF\u4EE5\u5728 30 \u5206\u949F\u7A97\u53E3\u5185\u770B\u5230\uFF0C\u7A97\u53E3\u8FC7\u540E\u4F1A\u81EA\u52A8\u91CD\u65B0\u6298\u8D77\u6765\u3002") }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("p", { className: "note", children: "\u8BB0\u5FC6\u6BB5\u8FD8\u5728\u6863\u6848\u91CC\uFF0C\u4E0D\u662F\u5220\u9664\uFF1B\u540C\u610F\u524D\u4E0D\u4F1A\u5C55\u793A\u4EFB\u4F55\u5185\u5BB9\u3002" })
      ] }),
      onOk: () => {
        void (async () => {
          setRestBusy(true);
          try {
            const res = await service.requestMemoryRestOpen({});
            toast("\u5DF2\u7ECF\u8DDF\u5B83\u8BF4\u4E00\u58F0\u4E86\uFF08\u5C0F\u7EB8\u6761\uFF1A" + res.delivered + "\uFF09\u3002\u7B49\u5B83\u540C\u610F\u540E\u70B9\u300C\u5237\u65B0\u300D\u5C31\u80FD\u7FFB\u5F00\u3002", "ok");
            await loadMemoryRest();
          } catch (e) {
            toast("\u8BF7\u6C42\u6CA1\u9012\u51FA\u53BB\uFF1A" + String(e.message), "err");
          } finally {
            setRestBusy(false);
          }
        })();
      }
    });
  }, [confirm, service, toast, loadMemoryRest]);
  const saveShared = (0, import_react3.useCallback)(
    async (section, value) => {
      if (!day) return;
      try {
        await service.writeSharedDiary({ date: day.date, section, content: value });
        toast("\u5171\u540C\u65E5\u8BB0\u300C## " + section + "\u300D\u5DF2\u4FDD\u5B58", "ok");
        const file = await service.read({ rel: relFor("layer3", day, kind) });
        setContent(file);
      } catch (e) {
        toast("\u4FDD\u5B58\u5931\u8D25\uFF1A" + String(e.message), "err");
      }
    },
    [day, service, toast, relFor, kind]
  );
  const layer4Rel = layer === "layer4" ? relFor("layer4", day, kind) : void 0;
  const declaredHere = Boolean(declared && layer4Rel && declared.rel === layer4Rel);
  const privateLocked = layer === "layer4" && !declaredHere;
  return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "archive", children: [
    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("aside", { className: "archive-left", children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "archive-month", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
          "input",
          {
            type: "month",
            value: month,
            onChange: (e) => {
              setMonth(e.target.value);
              setSelected(null);
            }
          }
        ),
        loading ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Spinner, { label: "" }) : null
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("ul", { className: "day-list", children: [
        (monthView?.days ?? []).map((d) => /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("li", { children: /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
          "button",
          {
            className: ["day", selected === d.date ? "is-on" : ""].filter(Boolean).join(" "),
            onClick: () => {
              setSelected(d.date);
              setSegmentIndex(0);
            },
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "day-date", children: d.date.slice(5) }),
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "day-week", children: d.weekday }),
              /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("span", { className: "day-dots", children: [
                /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("i", { className: "dot dot-table" + (d.table ? " on" : ""), title: "\u8868\u5C42\u539F\u6587" }),
                /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("i", { className: "dot dot-inner" + (d.inner ? " on" : ""), title: "\u91CC\u5C42\u539F\u6587" }),
                /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("i", { className: "dot dot-imported" + (d.imported ? " on" : ""), title: "\u5BFC\u5165\u7684\u539F\u6587" }),
                /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("i", { className: "dot dot-seg" + (d.segments > 0 ? " on" : ""), title: "\u8BB0\u5FC6\u6BB5 " + d.segments }),
                /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("i", { className: "dot dot-diary" + (d.shared ? " on" : ""), title: "\u5171\u540C\u65E5\u8BB0" }),
                /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("i", { className: "dot dot-private" + (d.private ? " on" : ""), title: "\u667A\u80FD\u4F53\u7684\u79C1\u4EBA\u65E5\u8BB0" })
              ] })
            ]
          }
        ) }, d.date)),
        monthView && monthView.days.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Empty, { title: "\u8FD9\u4E2A\u6708\u8FD8\u6CA1\u6709\u5F52\u6863" }) : null
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Btn, { onClick: () => setImporting(true), full: true, children: "\u5BFC\u5165\u6587\u4EF6\u2026" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("section", { className: "archive-right", children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "tabs", children: [
        LAYERS.map((l) => /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
          "button",
          {
            className: ["tab", layer === l.id ? "is-on" : ""].filter(Boolean).join(" "),
            onClick: () => {
              setLayer(l.id);
              setSegmentIndex(0);
            },
            children: l.name
          },
          l.id
        )),
        layer === "layer1" ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "seg", children: (day?.imported ? ["\u8868", "\u91CC", "\u5BFC\u5165"] : ["\u8868", "\u91CC"]).map((k) => /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
          "button",
          {
            className: kind === k ? "is-on" : "",
            onClick: () => setKind(k),
            title: k === "\u5BFC\u5165" ? "\u65E7\u7248\u672C\u7559\u4E0B\u7684\u300C\u2014\u5BFC\u5165\u300D\u539F\u6587\uFF1B\u65B0\u5BFC\u5165\u7684\u5185\u5BB9\u5E76\u5165\u8868/\u91CC" : void 0,
            children: k
          },
          k
        )) }) : null
      ] }),
      layer === "layer2" && memoryRest && memoryRest.count > 0 ? /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("details", { className: "rest-panel", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("summary", { className: "rest-summary", children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { children: "\u4E0D\u60F3\u63D0\u8D77" }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("span", { className: "rest-count", children: [
            "\uFF08",
            memoryRest.count,
            " \u6BB5\uFF09"
          ] }),
          memoryRest.unlocked ? /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(Chip, { tone: "ok", children: [
            "\u5B83\u5DF2\u7ECF\u540C\u610F",
            memoryRest.items.length < memoryRest.count ? `\u5176\u4E2D ${memoryRest.items.length} \u6BB5` : "",
            memoryRest.expiresAt ? " \xB7 " + expiryText(memoryRest.expiresAt, timeZone, nowTick) : ""
          ] }) : memoryRest.requested ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Chip, { tone: "warn", children: "\u5DF2\u8BF7\u6C42 \xB7 \u7B49\u5B83\u540C\u610F" }) : memoryRest.declinedToday ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Chip, { tone: "mute", children: "\u5B83\u8BF4\u4ECA\u5929\u5148\u4E0D\u60F3\u7FFB" }) : /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Chip, { tone: "mute", children: "\u8981\u5B83\u540C\u610F\u624D\u7FFB\u5F00" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "rest-body", children: memoryRest.unlocked ? /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(import_jsx_runtime3.Fragment, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("p", { className: "note", children: [
            term("\u5B83\u5DF2\u7ECF\u540C\u610F\u7FFB\u5F00\u8FD9\u4E9B\u8BB0\u5FC6\u6BB5\uFF1A"),
            memoryRest.expiresAt ? expiryText(memoryRest.expiresAt, timeZone, nowTick) : "\u2014",
            term("\uFF1B\u7A97\u53E3\u8FC7\u540E\u4F1A\u91CD\u65B0\u6298\u8D77\u6765\u3002")
          ] }),
          memoryRest.items.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Empty, { title: "\u7A97\u53E3\u5185\u6CA1\u6709\u53EF\u7FFB\u5F00\u7684\u8BB0\u5FC6\u6BB5" }) : memoryRest.items.map((it) => /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("article", { className: "rest-item", children: [
            /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("header", { className: "rest-item-head", children: [
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "mono", children: it.date ?? it.id }),
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("code", { children: it.path })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("pre", { className: "doc", children: it.content })
          ] }, it.id)),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "row-actions", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Btn, { onClick: () => void loadMemoryRest(), children: "\u5237\u65B0" }) })
        ] }) : /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "locked", children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("p", { children: term("\u8FD9\u91CC\u6536\u7740\u4E3B\u4F1A\u8BDD\u6807\u4E86\u300C\u4E0D\u60F3\u63D0\u8D77\u300D\u7684\u8BB0\u5FC6\u6BB5\uFF1A\u4E0D\u5217\u6807\u9898\u3001\u4E0D\u6458\u8981\uFF0Crecall \u4E5F\u9ED8\u8BA4\u8DF3\u8FC7\u3002\u60F3\u7FFB\u5F00\u8981\u5148\u95EE\u5B83\u4E00\u53E5\u3001\u53D6\u5F97\u540C\u610F\uFF1B\u5B83\u540C\u610F\u540E\uFF0C\u4F60\u80FD\u5728 30 \u5206\u949F\u7A97\u53E3\u5185\u770B\u5230\uFF0C\u7A97\u53E3\u8FC7\u540E\u4F1A\u91CD\u65B0\u6298\u8D77\u6765\u3002") }),
          memoryRest.declinedToday ? /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("p", { className: "note", children: [
            "\u5B83\u4ECA\u5929\u5148\u4E0D\u60F3\u7FFB\u5F00",
            memoryRest.declinedReason ? "\u2014\u2014\u300C" + memoryRest.declinedReason + "\u300D" : "",
            "\u3002\u4ECA\u5929\u5C31\u4E0D\u518D\u95EE\u5B83\u4E86\uFF0C\u660E\u5929\u8FD8\u60F3\u770B\u518D\u8BF4\u3002\u8BB0\u5FC6\u6BB5\u8FD8\u5728\u6863\u6848\u91CC\uFF0C\u6CA1\u6709\u88AB\u5220\u3002"
          ] }) : memoryRest.requested ? /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("p", { className: "note", children: [
            "\u5DF2\u7ECF\u8DDF\u5B83\u8BF4\u4E00\u58F0\u4E86",
            memoryRest.requestedAt ? "\uFF08" + fmtTime(memoryRest.requestedAt, timeZone) + "\uFF09" : "",
            "\uFF0C\u7B49\u5B83\u540C\u610F\u540E\u70B9\u300C\u5237\u65B0\u300D\u3002"
          ] }) : null,
          /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "row-actions", children: [
            memoryRest.declinedToday ? null : /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Btn, { variant: "primary", disabled: restBusy, onClick: requestRestOpen, children: restBusy ? "\u8BF4\u7740\u2026" : memoryRest.requested ? "\u518D\u8BF4\u4E00\u58F0" : "\u8DDF\u5B83\u8BF4\u4E00\u58F0\uFF0C\u8BF7\u6C42\u7FFB\u5F00" }),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Btn, { onClick: () => void loadMemoryRest(), children: "\u5237\u65B0" })
          ] })
        ] }) })
      ] }) : null,
      layer === "layer2" && segmentsForDay.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "seg-list", children: segmentsForDay.map((rel, i) => /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
        "button",
        {
          className: ["seg-item", segmentIndex === i ? "is-on" : ""].join(" "),
          onClick: () => setSegmentIndex(i),
          children: rel.split("/").pop()
        },
        rel
      )) }) : null,
      privateLocked ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Panel, { title: "\u56DB\u5C42 \xB7 \u667A\u80FD\u4F53\u7684\u79C1\u4EBA\u65E5\u8BB0", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "locked", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("p", { children: term("\u8FD9\u662F\u667A\u80FD\u4F53\u4E0D\u6253\u7B97\u4E3B\u52A8\u516C\u5F00\u7684\u788E\u788E\u5FF5\uFF0C\u9ED8\u8BA4\u6298\u7740\u3002\u770B\u4E4B\u524D\u5148\u8DDF\u5B83\u8BF4\u4E00\u58F0\uFF0C\u5B83\u4F1A\u77E5\u9053\u3002") }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Btn, { variant: "primary", onClick: () => void open(relFor("layer4", day, kind), true), children: "\u8DDF\u5B83\u8BF4\u4E00\u58F0" })
      ] }) }) : /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
        Panel,
        {
          title: layer === "constitution" ? "0 \u7EA7\u5BAA\u6CD5" : day ? cnDate(day.date) : "\u5185\u5BB9",
          sub: content ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("code", { children: content.rel }) : void 0,
          actions: content ? /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(import_jsx_runtime3.Fragment, { children: [
            content.truncated ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Chip, { tone: "warn", children: "\u5DF2\u622A\u65AD" }) : null,
            content.privateDiary ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Chip, { tone: "accent", children: "\u667A\u80FD\u4F53\u7684\u79C1\u4EBA\u65E5\u8BB0" }) : null,
            declaredHere && declared ? /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(Chip, { tone: "ok", children: [
              "\u5DF2\u8DDF\u5B83\u8BF4\u4E00\u58F0 \xB7 ",
              expiryText(declared.expiresAt, timeZone, nowTick)
            ] }) : null
          ] }) : null,
          children: [
            layer === "layer1" ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("p", { className: "note", children: term("\u4E00\u5C42\u539F\u6587\uFF1A\u539F\u6587\u5BF9\u8BDD\u548C\u5F53\u65F6\u7684\u505A\u6CD5\uFF08\u8868 / \u91CC\uFF09\u3002") }) : layer === "layer2" ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("p", { className: "note", children: term("\u8BB0\u5FC6\u6BB5\uFF1A\u53D1\u751F\u65F6\u95F4 + \u4E8B\u4EF6 + \u5F53\u65F6\u6ECB\u5473\uFF1B\u53EF\u5199\u53EF\u7A7A\uFF0C\u53C2\u4E0E recall \u53EC\u56DE\u3002") }) : layer === "layer3" && day ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("p", { className: "note", children: term("\u5171\u540C\u65E5\u8BB0\uFF1A\u4ECA\u5929\u60F3\u5BF9\u5BF9\u65B9\u8BF4\u7684\u8BDD\u3001\u60F3\u8868\u8FBE\u7684\u60C5\u7EEA\uFF1B\u667A\u80FD\u4F53\u4E0E\u7BA1\u7406\u5458\u5404\u4E00\u6BB5\u3002") }) : layer === "layer4" ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("p", { className: "note", children: term("\u667A\u80FD\u4F53\u7684\u79C1\u4EBA\u65E5\u8BB0\uFF1A\u5B83\u4E0D\u6253\u7B97\u4E3B\u52A8\u516C\u5F00\u7684\u788E\u788E\u5FF5\uFF1B\u4F60\u770B\u8FC7\u6216\u6539\u8FC7\uFF0C\u5B83\u4F1A\u77E5\u9053\u3002") }) : null,
            !content ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Empty, { title: "\u8FD9\u91CC\u8FD8\u6CA1\u6709\u5185\u5BB9", hint: "\u7B49 rofm \u8DD1\u8FC7\u4E00\u6B21\uFF0C\u6216\u4E3B\u4F1A\u8BDD\u5199\u4E00\u6761\u8BB0\u5FC6\u6BB5" }) : layer === "layer3" && day ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(SharedDiaryEditor, { date: day.date, content: content.content, onSave: saveShared }) : /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("pre", { className: "doc", children: content.content })
          ]
        }
      )
    ] }),
    importing ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
      ImportModal,
      {
        defaultDate: selected ?? (month ? month + "-01" : ""),
        service,
        toast,
        onClose: () => setImporting(false),
        onDone: async () => {
          await load();
          if (day) {
            const rel = relFor(layer, day, kind);
            if (rel) await open(rel, false);
          }
        }
      }
    ) : null
  ] });
}

// client/src/ui/attic.tsx
var import_react4 = require("react");
var import_jsx_runtime4 = require("react/jsx-runtime");
var msg = (e) => String(e?.message ?? e);
var MAX_DAYS = 3650;
function clampDays(raw) {
  const n = Number(raw);
  if (!Number.isFinite(n)) return 0;
  return Math.min(MAX_DAYS, Math.max(0, Math.trunc(n)));
}
function ReadModal(props) {
  const r = props.reading;
  return /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
    Modal,
    {
      title: "\u9601\u697C \xB7 " + r.rel,
      width: 720,
      onClose: props.onClose,
      body: /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "stack", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("p", { className: "note", children: [
          fmtBytes(r.bytes),
          " \xB7 \u6587\u4EF6\u65F6\u95F4 ",
          r.mtime.slice(0, 16).replace("T", " ")
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("pre", { className: "doc", children: r.content }),
        r.truncated ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { className: "note note-warn", children: "\u6587\u4EF6\u8F83\u957F\uFF0C\u5DF2\u622A\u65AD\u663E\u793A\u3002" }) : null
      ] }),
      footer: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Btn, { onClick: props.onClose, children: "\u5173\u95ED" })
    }
  );
}
function AtticView(props) {
  const { service, toast, confirm, refresh, timeZone } = props;
  const [view, setView] = (0, import_react4.useState)(null);
  const [memoryDays, setMemoryDays] = (0, import_react4.useState)("180");
  const [originalDays, setOriginalDays] = (0, import_react4.useState)("90");
  const [busy, setBusy] = (0, import_react4.useState)(false);
  const [checking, setChecking] = (0, import_react4.useState)(false);
  const [restoring, setRestoring] = (0, import_react4.useState)(null);
  const [reading, setReading] = (0, import_react4.useState)(null);
  const [opening, setOpening] = (0, import_react4.useState)(null);
  const applyView = (0, import_react4.useCallback)((next, resetInputs = false) => {
    setView(next);
    if (resetInputs) {
      setMemoryDays(String(next.defaults.memoryDays));
      setOriginalDays(String(next.defaults.originalDays));
    }
  }, []);
  const load = (0, import_react4.useCallback)(async () => {
    try {
      applyView(await service.attic(), true);
    } catch (e) {
      toast("\u8BFB\u53D6\u9601\u697C\u5931\u8D25\uFF1A" + msg(e), "err");
    }
  }, [service, toast, applyView]);
  (0, import_react4.useEffect)(() => {
    void load();
  }, [load]);
  const preview = (0, import_react4.useCallback)(async () => {
    try {
      applyView(await service.attic({ memoryDays: clampDays(memoryDays), originalDays: clampDays(originalDays) }));
    } catch (e) {
      toast("\u9884\u89C8\u5931\u8D25\uFF1A" + msg(e), "err");
    }
  }, [service, toast, applyView, memoryDays, originalDays]);
  const sweep = async () => {
    if (!view || busy || checking || restoring !== null) return;
    const mem = clampDays(memoryDays);
    const orig = clampDays(originalDays);
    setChecking(true);
    let fresh;
    try {
      fresh = await service.attic({ memoryDays: mem, originalDays: orig });
      applyView(fresh);
    } catch (e) {
      toast("\u9884\u89C8\u5931\u8D25\uFF1A" + msg(e), "err");
      return;
    } finally {
      setChecking(false);
    }
    const t2 = fresh.candidates.totals;
    if (t2.files === 0) {
      toast("\u6309\u73B0\u5728\u7684\u95E8\u69DB\uFF0C\u6CA1\u6709\u591F\u6761\u4EF6\u642C\u8FDB\u9601\u697C\u7684\u4E1C\u897F\u3002", "info");
      return;
    }
    confirm({
      title: "\u6574\u7406\u5165\u9601",
      body: /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "stack", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("p", { children: [
          "\u628A ",
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("strong", { children: [
            "\u8D85\u8FC7 ",
            mem,
            " \u5929\u6CA1\u7528\u3001\u4E14\u5173\u952E\u8BCD\u5168\u4E3A\u51B7/\u6C89\u6863\u7684 ",
            t2.segments,
            " \u6BB5\u8BB0\u5FC6\u6BB5"
          ] }),
          " \u548C",
          " ",
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("strong", { children: [
            "\u65E9\u4E8E ",
            orig,
            " \u5929\u524D\u7684 ",
            t2.originalDays,
            " \u5929\u539F\u6587"
          ] }),
          "\uFF08\u8868\u5C42 ",
          t2.tables,
          " \u4EFD\u3001\u91CC\u5C42 ",
          t2.inners,
          " \u4EFD\uFF0C\u5171 ",
          t2.files,
          " \u4E2A\u6587\u4EF6\uFF09\u642C\u8FDB\u300C\u9601\u697C/\u300D\u3002"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { className: "note", children: "\u642C\u8D70\u540E\u8FD9\u4E9B\u5185\u5BB9\u4E0D\u518D\u51FA\u73B0\u5728\u6863\u6848\u697C\u4E0E recall \u7684\u7D22\u5F15\u91CC\uFF1B\u4ECD\u7559\u5728\u9601\u697C\u91CC\u53EF\u4EE5\u7FFB\u5F00\u770B\u3002\u518C\u5B50\u4F1A\u8BB0\u4E0B\u8FD9\u6B21\u7684\u65F6\u95F4\u3001\u95E8\u69DB\u4E0E\u6570\u91CF\u3002\u539F\u6587\u6CA1\u6709\u5173\u952E\u8BCD\uFF0C\u53EA\u6309\u65E5\u671F\u6210\u5BF9\u642C\uFF08\u8868 + \u91CC\uFF09\uFF1B\u6807\u4E86\u300C\u4E0D\u60F3\u63D0\u8D77\u300D\u7684\u8BB0\u5FC6\u6BB5\uFF0C\u4EE5\u53CA\u5173\u952E\u8BCD\u542B\u70ED/\u6E29\u6216\u672A\u6536\u5F55\u3001\u6CA1\u6709\u5173\u952E\u8BCD\u7684\u8BB0\u5FC6\u6BB5\u4E0D\u4F1A\u642C\u3002" })
      ] }),
      onOk: () => {
        void (async () => {
          setBusy(true);
          try {
            const res = await service.atticSweep({ memoryDays: mem, originalDays: orig });
            if (res.moved && res.entry) {
              const c = res.entry.counts;
              toast(`\u5DF2\u628A ${c.files} \u4E2A\u6587\u4EF6\u642C\u8FDB\u9601\u697C\uFF0C\u518C\u5B50\u8BB0\u4E0B\u4E86\u8FD9\u4E00\u7B14\u3002`, "ok");
            } else {
              toast("\u6CA1\u6709\u642C\u4EFB\u4F55\u4E1C\u897F\uFF0C\u518C\u5B50\u6CA1\u6709\u65B0\u589E\u8BB0\u5F55\u3002", "info");
            }
            await refresh();
            applyView(await service.attic({ memoryDays: mem, originalDays: orig }));
          } catch (e) {
            toast(msg(e), "err");
          } finally {
            setBusy(false);
          }
        })();
      }
    });
  };
  const restore = (entry) => {
    if (busy || checking || restoring !== null) return;
    const c = entry.counts;
    confirm({
      title: "\u4ECE\u9601\u697C\u642C\u56DE",
      body: /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "stack", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("p", { children: [
          "\u628A\u8FD9\u4E00\u7B14\u642C\u8FDB\u9601\u697C\u7684 ",
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("strong", { children: [
            c.files,
            " \u4E2A\u6587\u4EF6"
          ] }),
          "\uFF08\u8BB0\u5FC6\u6BB5 ",
          c.segments,
          " \u6BB5\u3001\u539F\u6587 ",
          c.originalDays,
          " \u5929\uFF0C\u8868 ",
          c.tables,
          " \u4EFD / \u91CC ",
          c.inners,
          " \u4EFD\uFF09\u6309\u539F\u8DEF\u642C\u56DE\u6863\u6848\u697C\uFF0C\u5E76\u5220\u6389\u8FD9\u6761\u518C\u5B50\u8BB0\u5F55\u3002"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { className: "note", children: "\u642C\u56DE\u540E\u4F1A\u91CD\u5EFA\u7D22\u5F15\uFF0C\u8FD9\u4E9B\u5185\u5BB9\u91CD\u65B0\u51FA\u73B0\u5728\u6863\u6848\u697C\u548C recall \u91CC\u3002\u4F1A\u5148\u628A\u6574\u7B14\u68C0\u67E5\u4E00\u904D\uFF1A\u6240\u6709\u6587\u4EF6\u90FD\u8FD8\u5728\u9601\u697C\u3001\u6863\u6848\u697C\u539F\u5904\u6CA1\u6709\u540C\u540D\u6587\u4EF6\u624D\u52A8\u624B\uFF1B\u6709\u4E00\u9879\u4E0D\u6EE1\u8DB3\u5C31\u6574\u7B14\u4E0D\u52A8\u3002\u4E2D\u9014\u5931\u8D25\u4F1A\u81EA\u52A8\u628A\u5DF2\u642C\u56DE\u7684\u653E\u56DE\u9601\u697C\u5E76\u6062\u590D\u518C\u5B50\u4E0E\u7D22\u5F15\u3002\u642C\u56DE\u53BB\u7684\u662F\u9601\u697C\u91CC\u73B0\u5728\u7684\u6587\u4EF6\u5185\u5BB9\u3002" })
      ] }),
      onOk: () => {
        void (async () => {
          setRestoring(entry.id);
          try {
            const res = await service.atticRestore({ entryId: entry.id });
            if (res.restored) {
              toast(`\u5DF2\u628A ${res.files} \u4E2A\u6587\u4EF6\u642C\u56DE\u6863\u6848\u697C\uFF0C\u518C\u5B50\u5220\u6389\u4E86\u8FD9\u4E00\u6761\u8BB0\u5F55\u3002`, "ok");
            } else {
              toast("\u6CA1\u6709\u642C\u56DE\u4EFB\u4F55\u4E1C\u897F\u3002", "info");
            }
            await refresh();
            applyView(await service.attic({ memoryDays: clampDays(memoryDays), originalDays: clampDays(originalDays) }));
          } catch (e) {
            toast(msg(e), "err");
          } finally {
            setRestoring(null);
          }
        })();
      }
    });
  };
  const open = async (rel) => {
    setOpening(rel);
    try {
      setReading(await service.atticRead({ rel }));
    } catch (e) {
      toast("\u8BFB\u53D6\u5931\u8D25\uFF1A" + msg(e), "err");
    } finally {
      setOpening(null);
    }
  };
  if (!view) return /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Panel, { title: "\u9601\u697C", children: "\u8BFB\u53D6\u4E2D\u2026" });
  const counts = view.counts;
  const cand = view.candidates;
  const t = cand.totals;
  const storedRows = [
    ...view.stored.segments.map((s) => ({
      key: "seg-" + s.id,
      kind: "\u8BB0\u5FC6\u6BB5",
      name: s.id + "\uFF08" + s.date + "\uFF09",
      rel: s.rel,
      bytes: s.bytes
    })),
    ...view.stored.originals.flatMap(
      (o) => o.files.map((f) => ({
        key: "orig-" + o.date + "-" + f.kind,
        kind: f.kind === "table" ? "\u8868\u5C42\u539F\u6587" : "\u91CC\u5C42\u539F\u6587",
        name: o.date,
        rel: f.rel,
        bytes: f.bytes
      }))
    )
  ];
  return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "stack", children: [
    /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
      Panel,
      {
        title: "\u9601\u697C",
        sub: "\u5B58\u653E\u592A\u4E45\u6CA1\u7528\u7684\u8BB0\u5FC6\u6BB5\u548C\u65E7\u7684\u4E00\u5C42\u539F\u6587",
        actions: /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(import_jsx_runtime4.Fragment, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(Chip, { tone: counts.files > 0 ? "accent" : "mute", children: [
            "\u8BB0\u5FC6\u6BB5 ",
            counts.segments,
            " \u6BB5"
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(Chip, { tone: counts.files > 0 ? "accent" : "mute", children: [
            "\u539F\u6587 ",
            counts.originalDays,
            " \u5929\uFF08\u8868 ",
            counts.tables,
            " / \u91CC ",
            counts.inners,
            "\uFF09"
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(Chip, { tone: "mute", children: [
            "\u5171 ",
            counts.files,
            " \u4E2A\u6587\u4EF6 \xB7 ",
            fmtBytes(counts.bytes)
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Btn, { variant: "quiet", onClick: () => void load(), children: "\u5237\u65B0" })
        ] }),
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { className: "note", children: term(
            "\u4FDD\u7559\u671F\u9ED8\u8BA4\uFF1A\u8BB0\u5FC6\u6BB5 6 \u4E2A\u6708\uFF08\u6309 30 \u5929 / \u6708 = 180 \u5929\uFF09\uFF0C\u539F\u6587 3 \u4E2A\u6708\uFF0890 \u5929\uFF09\u3002\u300C\u592A\u4E45\u6CA1\u7528\u300D\u770B\u8BB0\u5FC6\u6BB5\u6700\u8FD1\u4E00\u6B21\u88AB recall \u7528\u5230\u7684\u65F6\u95F4\uFF08\u6CA1\u88AB\u7528\u8FC7\u770B\u5199\u5165\u65F6\u95F4\uFF09\uFF1B\u539F\u6587\u6CA1\u6709\u5173\u952E\u8BCD\uFF0C\u53EA\u6309\u65E5\u671F\u5224\u65AD\u3001\u8868 / \u91CC\u6210\u5BF9\u642C\u3002\u53EA\u6709\u5173\u952E\u8BCD\u81F3\u5C11\u6709\u4E00\u4E2A\u3001\u4E14\u5168\u90E8\u5728\u94A5\u5319\u6263\u91CC\u662F\u300C\u51B7 / \u6C89\u300D\u6863\u7684\u8BB0\u5FC6\u6BB5\u624D\u53C2\u4E0E\u8FC1\u79FB\uFF1B\u542B\u70ED / \u6E29\u6863\u3001\u672A\u6536\u5F55\u6216\u6CA1\u6709\u5173\u952E\u8BCD\u7684\u4E0D\u642C\u3002\u642C\u8FDB\u9601\u697C\u7684\u5185\u5BB9\u4E0D\u518D\u51FA\u73B0\u5728\u6863\u6848\u697C\u4E0E recall \u7D22\u5F15\u91CC\uFF0C\u4ECD\u5728\u8FD9\u91CC\u53EF\u4EE5\u7FFB\u5F00\uFF1B\u642C\u9519\u4E86\u53EF\u4EE5\u5728\u518C\u5B50\u91CC\u6309\u4E00\u7B14\u6574\u7B14\u642C\u56DE\u6863\u6848\u697C\u3002\u6574\u5C4B\u6253\u5305 / \u9000\u623F\u884C\u674E\u5305\u4F1A\u628A\u6574\u4E2A \u9601\u697C/\uFF08\u8FDE\u540C\u518C\u5B50\uFF09\u4E00\u8D77\u5E26\u8D70\u3002"
          ) }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "chips", children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(Chip, { children: [
              "\u518C\u5B50 ",
              view.book.length,
              " \u6761\u8BB0\u5F55"
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(Chip, { tone: "mute", children: [
              "\u5DF2\u8BB0\u5F55\u4F7F\u7528\u65F6\u95F4\u7684\u8BB0\u5FC6\u6BB5 ",
              view.usageTracked,
              " \u6761"
            ] }),
            view.book.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Btn, { variant: "quiet", onClick: () => void open("\u9601\u697C/\u518C\u5B50.md"), disabled: opening === "\u9601\u697C/\u518C\u5B50.md", children: "\u7FFB\u5F00\u518C\u5B50" }) : null
          ] })
        ]
      }
    ),
    /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(Panel, { title: "\u6574\u7406\u5165\u9601", sub: "\u628A\u591F\u6761\u4EF6\u7684\u65E7\u7269\u4ECE\u6863\u6848\u697C\u642C\u8FDB\u9601\u697C\uFF0C\u5E76\u5728\u518C\u5B50\u4E0A\u8BB0\u4E00\u7B14\uFF08\u9ED8\u8BA4\u4FDD\u7559\u671F\uFF1A\u8BB0\u5FC6\u6BB5 6 \u4E2A\u6708 \xB7 \u539F\u6587 3 \u4E2A\u6708\uFF09", children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "search-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("label", { className: "field", children: [
          "\u8BB0\u5FC6\u6BB5\u8D85\u8FC7",
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
            "input",
            {
              type: "number",
              min: 0,
              max: MAX_DAYS,
              value: memoryDays,
              onChange: (e) => setMemoryDays(e.target.value),
              onBlur: () => void preview()
            }
          ),
          "\u5929\u6CA1\u7528"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("label", { className: "field", children: [
          "\u539F\u6587\u65E9\u4E8E",
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
            "input",
            {
              type: "number",
              min: 0,
              max: MAX_DAYS,
              value: originalDays,
              onChange: (e) => setOriginalDays(e.target.value),
              onBlur: () => void preview()
            }
          ),
          "\u5929\u524D"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Btn, { variant: "quiet", onClick: () => void preview(), disabled: busy || checking || restoring !== null, children: "\u770B\u770B\u4F1A\u642C\u4EC0\u4E48" }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Btn, { variant: "primary", onClick: () => void sweep(), disabled: busy || checking || restoring !== null, title: "\u4F1A\u5148\u6309\u8F93\u5165\u6846\u91CC\u7684\u95E8\u69DB\u91CD\u65B0\u6838\u5BF9\u5019\u9009\uFF0C\u518D\u8BA9\u4F60\u786E\u8BA4", children: busy ? "\u6B63\u5728\u6574\u7406\u2026" : checking ? "\u6B63\u5728\u6838\u5BF9\u2026" : "\u6574\u7406\u5165\u9601" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("p", { className: "note", children: [
        "\u6309\u73B0\u5728\u7684\u95E8\u69DB\uFF08\u8BB0\u5FC6\u6BB5\u8D85\u8FC7 ",
        cand.memoryDays,
        " \u5929\u6CA1\u7528\uFF1B\u539F\u6587\u65E5\u671F\u4E0D\u665A\u4E8E ",
        cand.originalCutoff,
        "\uFF0C\u5373\u65E9\u4E8E ",
        cand.originalDays,
        " \u5929\u524D\uFF09\uFF1A",
        t.files === 0 ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: " \u6682\u65F6\u6CA1\u6709\u591F\u6761\u4EF6\u7684\u4E1C\u897F\u3002" }) : /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { children: [
          " ",
          "\u53EF\u4EE5\u642C ",
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("strong", { children: [
            t.segments,
            " \u6BB5\u8BB0\u5FC6\u6BB5"
          ] }),
          "\u3001",
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("strong", { children: [
            t.originalDays,
            " \u5929\u539F\u6587\uFF08\u8868\u5C42 ",
            t.tables,
            " \u4EFD / \u91CC\u5C42 ",
            t.inners,
            " \u4EFD\uFF09"
          ] }),
          "\uFF0C\u5171 ",
          t.files,
          " \u4E2A\u6587\u4EF6\uFF08",
          fmtBytes(t.bytes),
          "\uFF09\u3002"
        ] })
      ] }),
      t.segments > 0 ? /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("ul", { className: "note-list", children: [
        cand.segments.slice(0, 12).map((s) => /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("li", { children: [
          s.id,
          "\uFF08",
          s.date,
          "\uFF09\xB7 ",
          s.ageDays,
          " \u5929\u6CA1\u7528",
          s.lastUsedAt ? ` \xB7 \u6700\u8FD1\u4F7F\u7528 ${fmtTime(s.lastUsedAt, timeZone)}` : " \xB7 \u6CA1\u6709\u4F7F\u7528\u8BB0\u5F55",
          s.keywords?.length ? ` \xB7 \u5173\u952E\u8BCD\uFF1A${s.keywords.join("\u3001")}\uFF08\u51B7/\u6C89\uFF09` : ""
        ] }, s.id)),
        cand.segments.length > 12 ? /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("li", { children: [
          "\u2026 \u7B49\u5171 ",
          cand.segments.length,
          " \u6BB5"
        ] }) : null
      ] }) : null,
      t.originalDays > 0 ? /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("ul", { className: "note-list", children: [
        cand.originals.slice(0, 12).map((o) => /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("li", { children: [
          o.date,
          "\uFF08",
          o.ageDays,
          " \u5929\u524D\uFF09\xB7 ",
          o.files.map((f) => f.kind === "table" ? "\u8868" : "\u91CC").join(" / ")
        ] }, o.date)),
        cand.originals.length > 12 ? /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("li", { children: [
          "\u2026 \u7B49\u5171 ",
          cand.originalDays,
          " \u5929"
        ] }) : null
      ] }) : null,
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { className: "note", children: "\u8BB0\u5FC6\u6BB5\u9700\u540C\u65F6\u6EE1\u8DB3\uFF1A\u8D85\u8FC7\u95E8\u69DB\u5929\u6570\u6CA1\u7528\u3001\u5173\u952E\u8BCD\u81F3\u5C11\u4E00\u4E2A\u4E14\u5168\u90E8\u4E3A\u51B7 / \u6C89\u6863\u3001\u672A\u6807\u300C\u4E0D\u60F3\u63D0\u8D77\u300D\u3002\u539F\u6587\u6309\u65E5\u671F\u5224\u65AD\uFF0C\u4E0D\u770B\u5173\u952E\u8BCD\uFF0C\u5F53\u5929\u8868 + \u91CC\u6210\u5BF9\u642C\uFF1B\u5BFC\u5165\u7684\u300C\u2014\u5BFC\u5165.md\u300D\u4E0D\u7B97\u8868 / \u91CC\uFF0C\u4E5F\u4E0D\u4F1A\u642C\u3002\u9ED8\u8BA4\u6309 30 \u5929 / \u6708\u6298\u7B97\uFF1A\u8BB0\u5FC6\u6BB5\u4FDD\u7559 6 \u4E2A\u6708\uFF08180 \u5929\uFF09\uFF0C\u539F\u6587\u4FDD\u7559 3 \u4E2A\u6708\uFF0890 \u5929\uFF09\u3002\u6574\u7406\u4E2D\u9014\u5931\u8D25\u4F1A\u81EA\u52A8\u628A\u5DF2\u642C\u7684\u6587\u4EF6\u653E\u56DE\u539F\u5904\u5E76\u6062\u590D\u518C\u5B50\u4E0E\u7D22\u5F15\u3002" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(Panel, { title: "\u518C\u5B50", sub: view.book.length + " \u6761\u642C\u5165\u8BB0\u5F55", children: [
      view.book.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Empty, { title: "\u518C\u5B50\u8FD8\u662F\u7A7A\u7684", hint: "\u6574\u7406\u5165\u9601\u4E4B\u540E\uFF0C\u8FD9\u91CC\u4F1A\u8BB0\u4E0B\u4EC0\u4E48\u65F6\u5019\u3001\u628A\u591A\u4E45\u4E4B\u524D\u7684\u591A\u5C11\u4E1C\u897F\u642C\u4E86\u8FDB\u6765" }) : /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("table", { className: "table", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("thead", { children: /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("tr", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("th", { children: "\u4EC0\u4E48\u65F6\u5019" }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("th", { children: "\u628A\u591A\u4E45\u4E4B\u524D\u7684" }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("th", { children: "\u642C\u4E86\u591A\u5C11" }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("th", { children: "\u660E\u7EC6" }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("th", { children: "\u64CD\u4F5C" })
        ] }) }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("tbody", { children: view.book.map((entry) => {
          const segs = entry.items.filter((it) => it.kind === "segment");
          const origs = entry.items.filter((it) => it.kind === "original");
          return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("tr", { children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("td", { className: "mono", children: fmtTime(entry.at, timeZone) }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("td", { children: [
              "\u8BB0\u5FC6\u6BB5\uFF1A\u8D85\u8FC7 ",
              entry.memoryDays,
              " \u5929\u6CA1\u7528\u4E14\u5173\u952E\u8BCD\u5168\u4E3A\u51B7/\u6C89",
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("br", {}),
              "\u539F\u6587\uFF1A\u65E9\u4E8E ",
              entry.originalDays,
              " \u5929\u524D\uFF08\u2264 ",
              entry.originalCutoff,
              "\uFF09"
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("td", { children: [
              "\u8BB0\u5FC6\u6BB5 ",
              entry.counts.segments,
              " \u6BB5",
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("br", {}),
              "\u539F\u6587 ",
              entry.counts.originalDays,
              " \u5929\uFF08\u8868 ",
              entry.counts.tables,
              " / \u91CC ",
              entry.counts.inners,
              "\uFF09",
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("br", {}),
              "\u5171 ",
              entry.counts.files,
              " \u4E2A\u6587\u4EF6 \xB7 ",
              fmtBytes(entry.counts.bytes)
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("td", { className: "mono", children: [
              segs.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { children: [
                "\u8BB0\u5FC6\u6BB5\uFF1A",
                segs.map((s) => s.kind === "segment" ? s.id : "").join("\u3001")
              ] }) : null,
              origs.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { children: [
                "\u539F\u6587\uFF1A",
                origs.map((o) => o.kind === "original" ? o.date : "").join("\u3001")
              ] }) : null
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("td", { children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
              Btn,
              {
                variant: "quiet",
                onClick: () => restore(entry),
                disabled: busy || checking || restoring !== null,
                title: "\u628A\u8FD9\u4E00\u7B14\u642C\u8FDB\u9601\u697C\u7684\u6587\u4EF6\u6309\u539F\u8DEF\u6574\u7B14\u642C\u56DE\u6863\u6848\u697C",
                children: restoring === entry.id ? "\u642C\u56DE\u4E2D\u2026" : "\u642C\u56DE"
              }
            ) })
          ] }, entry.id);
        }) })
      ] }),
      view.book.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("p", { className: "note", children: [
        "\u518C\u5B50\u6587\u4EF6\u5728 ",
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("code", { children: "\u9601\u697C/\u518C\u5B50.md" }),
        "\uFF08\u673A\u5668\u7248 ",
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("code", { children: "\u9601\u697C/\u518C\u5B50.json" }),
        "\uFF09\uFF0C\u968F\u6574\u5C4B / \u9000\u623F\u5305\u4E00\u8D77\u5E26\u8D70\u3002\u6BCF\u4E00\u6761\u7684\u300C\u642C\u56DE\u300D\u4F1A\u628A\u90A3\u4E00\u7B14\u642C\u8FDB\u9601\u697C\u7684\u6587\u4EF6\u6309\u539F\u8DEF\u6574\u7B14\u653E\u56DE\u6863\u6848\u697C\u3001\u5220\u6389\u8FD9\u6761\u8BB0\u5F55\u5E76\u91CD\u5EFA\u7D22\u5F15\uFF1B\u4E2D\u9014\u5931\u8D25\u4F1A\u81EA\u52A8\u653E\u56DE\u9601\u697C\u5E76\u6062\u590D\u518C\u5B50\u4E0E\u7D22\u5F15\u3002"
      ] }) : null
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Panel, { title: "\u9601\u697C\u91CC\u7684\u4E1C\u897F", sub: counts.files + " \u4E2A\u6587\u4EF6", children: storedRows.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Empty, { title: "\u9601\u697C\u73B0\u5728\u8FD8\u7A7A\u7740", hint: "\u6574\u7406\u5165\u9601\u4E4B\u540E\uFF0C\u642C\u8FDB\u6765\u7684\u8BB0\u5FC6\u6BB5\u4E0E\u539F\u6587\u4F1A\u5217\u5728\u8FD9\u91CC" }) : /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("table", { className: "table", children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("thead", { children: /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("tr", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("th", { children: "\u7C7B\u578B" }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("th", { children: "\u540D\u79F0" }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("th", { children: "\u4F4D\u7F6E" }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("th", { children: "\u5927\u5C0F" }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("th", {})
      ] }) }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("tbody", { children: storedRows.map((row) => /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("tr", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("td", { children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Chip, { tone: "mute", children: row.kind }) }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("td", { children: row.name }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("td", { className: "mono", children: row.rel }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("td", { className: "mono", children: fmtBytes(row.bytes) }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("td", { children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Btn, { variant: "quiet", onClick: () => void open(row.rel), disabled: opening === row.rel, children: opening === row.rel ? "\u7FFB\u5F00\u4E2D\u2026" : "\u7FFB\u5F00" }) })
      ] }, row.key)) })
    ] }) }),
    reading ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(ReadModal, { reading, onClose: () => setReading(null) }) : null
  ] });
}

// client/src/ui/constitution.tsx
var import_react5 = require("react");
var import_jsx_runtime5 = require("react/jsx-runtime");
var msg2 = (e) => String(e?.message ?? e);
var BY_LABEL = { admin: "\u7BA1\u7406\u5458", agent: "\u4E3B\u4F1A\u8BDD" };
function nextItemNumber(text) {
  let max = 0;
  for (const line of text.split("\n")) {
    const m = /^\s*(\d+)\s*[.、)]\s+/.exec(line);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return max + 1;
}
function ConstitutionView(props) {
  const { service, toast, confirm, timeZone } = props;
  const [view, setView] = (0, import_react5.useState)(null);
  const [error, setError] = (0, import_react5.useState)(null);
  const [busy, setBusy] = (0, import_react5.useState)("");
  const [draftText, setDraftText] = (0, import_react5.useState)("");
  const [draftReason, setDraftReason] = (0, import_react5.useState)("");
  const [signReason, setSignReason] = (0, import_react5.useState)("");
  const seq = (0, import_react5.useRef)(0);
  const lastKey = (0, import_react5.useRef)(null);
  const load = (0, import_react5.useCallback)(
    async (quiet = false) => {
      const my = ++seq.current;
      if (!quiet) setBusy((b) => b === "" ? "load" : b);
      try {
        const next = await service.constitution();
        if (my !== seq.current) return;
        setView(next);
        setError(null);
        const key = next.draft ? `draft:${next.draft.hash}` : `active:${next.activeVersion}:${next.version?.version ?? 0}`;
        if (lastKey.current !== key) {
          lastKey.current = key;
          setDraftText(next.draft ? next.draft.text : next.content ?? "");
          setDraftReason(next.draft?.reason ?? "");
        }
      } catch (e) {
        if (my === seq.current) setError(e);
      } finally {
        if (my === seq.current && !quiet) setBusy("");
      }
    },
    [service]
  );
  (0, import_react5.useEffect)(() => {
    void load();
  }, [load]);
  const waitAgent = Boolean(view?.draft && view.draft.adminSigned && !view.draft.agentSigned);
  (0, import_react5.useEffect)(() => {
    if (!waitAgent) return;
    const timer = setInterval(() => void load(true), 2e3);
    return () => clearInterval(timer);
  }, [waitAgent, load]);
  const addSuggestion = (text) => {
    setDraftText((cur) => {
      const base = cur.replace(/\s+$/, "");
      const line = `${nextItemNumber(base)}. ${text}`;
      return base === "" ? line : `${base}
${line}`;
    });
  };
  const saveDraft = () => {
    if (!view) return;
    if (draftText.trim() === "") {
      toast("\u8349\u6848\u6B63\u6587\u4E0D\u80FD\u662F\u7A7A\u7684", "info");
      return;
    }
    const replacing = Boolean(view.draft);
    confirm({
      title: replacing ? "\u66FF\u6362\u5F53\u524D 0 \u7EA7\u5BAA\u6CD5\u8349\u6848\uFF1F" : "\u4FDD\u5B58 0 \u7EA7\u5BAA\u6CD5\u8349\u6848\uFF1F",
      body: /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "stack", children: [
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("p", { children: "\u8349\u6848\u4FDD\u5B58\u540E\u4F1A\u51FA\u73B0\u5728\u300C0\u7EA7\u5BAA\u6CD5/\u8349\u6848.md\u300D\uFF0C\u5E76\u9012\u5F20\u5C0F\u7EB8\u6761\u7ED9\u4E3B\u4F1A\u8BDD\uFF0C\u8BF7\u5B83\u6765\u770B\u3001\u6765\u7B7E\uFF08\u540C\u610F\u6216\u4E0D\u540C\u610F\uFF09\u3002" }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("p", { className: "note note-warn", children: replacing ? "\u66FF\u6362\u5F53\u524D\u8349\u6848\u4F1A\u8BA9\u4E24\u8FB9\u4E4B\u524D\u7684\u7B7E\u7F72\u90FD\u4F5C\u5E9F\uFF1A\u65B0\u8349\u6848\u8981\u7BA1\u7406\u5458\u548C\u4E3B\u4F1A\u8BDD\u91CD\u65B0\u5404\u81EA\u7B7E\u7F72\u624D\u751F\u6548\u3002" : "\u4ECE\u96F6\u8D77\u8349\u4E00\u4EFD\u65B0\u8349\u6848\u3002\u4E24\u8FB9\u90FD\u7B7E\u4E86\u624D\u751F\u6548\u2014\u2014\u53EA\u7B7E\u4E00\u8FB9\u4E0D\u4F1A\u6539\u52A8\u751F\u6548\u4E2D\u7684\u5BAA\u6CD5\u3002" })
      ] }),
      onOk: () => {
        void (async () => {
          setBusy("draft");
          try {
            const next = await service.saveConstitutionDraft({ content: draftText, reason: draftReason });
            setView(next);
            lastKey.current = next.draft ? `draft:${next.draft.hash}` : null;
            setSignReason("");
            toast("\u8349\u6848\u5DF2\u4FDD\u5B58\uFF0C\u5DF2\u9012\u5C0F\u7EB8\u6761\u7ED9\u4E3B\u4F1A\u8BDD\u6765\u7B7E", "ok");
          } catch (e) {
            toast("\u4FDD\u5B58\u8349\u6848\u5931\u8D25\uFF1A" + msg2(e), "err");
          } finally {
            setBusy("");
          }
        })();
      }
    });
  };
  const sign = (approve) => {
    if (!view?.draft) return;
    const otherSigned = approve && view.draft.agentSigned;
    confirm({
      title: approve ? "\u7B7E\u7F72\u8FD9\u4EFD 0 \u7EA7\u5BAA\u6CD5\u8349\u6848\uFF1F" : "\u4E0D\u540C\u610F\u8FD9\u4EFD 0 \u7EA7\u5BAA\u6CD5\u8349\u6848\uFF1F",
      body: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { className: "stack", children: approve ? /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("p", { children: otherSigned ? "\u4E3B\u4F1A\u8BDD\u5DF2\u7ECF\u7B7E\u4E86\uFF1A\u4F60\u8FD9\u4E00\u7B7E\u843D\u4E0B\uFF0C\u8349\u6848\u7ACB\u5373\u751F\u6548\uFF08\u5199\u5165\u5168\u5C40 AGENTS \u4E0E\u6863\u6848\u697C\u955C\u50CF\uFF0C\u6587\u4EF6\u5934\u8BB0\u4E0B\u7248\u672C\u4E0E\u53CC\u65B9\u540C\u610F\u7684\u65E5\u671F\uFF0C\u65E7\u7248\u8FDB\u5386\u53F2\uFF09\u3002" : "\u7B7E\u5B8C\u540E\u8FD8\u8981\u7B49\u4E3B\u4F1A\u8BDD\u4E5F\u7B7E\u4E86\u624D\u751F\u6548\uFF1B\u53EA\u7B7E\u4E00\u8FB9\u4E0D\u4F1A\u6539\u52A8\u751F\u6548\u4E2D\u7684\u5BAA\u6CD5\u3002" }) : /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("p", { children: "\u4E0D\u540C\u610F\u4F1A\u8BA9\u8FD9\u4EFD\u8349\u6848\u76F4\u63A5\u4F5C\u5E9F\uFF08\u56DE\u5230\u300C\u5F85\u5171\u540C\u8D77\u8349\u300D\uFF09\uFF0C\u751F\u6548\u4E2D\u7684\u5BAA\u6CD5\u4E0D\u53D8\u3002\u8981\u6539\u53EF\u4EE5\u91CD\u65B0\u8D77\u8349\u3002" }) }),
      onOk: () => {
        void (async () => {
          setBusy(approve ? "sign" : "reject");
          try {
            const next = await service.signConstitution({ approve, reason: signReason });
            setView(next);
            lastKey.current = next.draft ? `draft:${next.draft.hash}` : `active:${next.activeVersion}:${next.version?.version ?? 0}`;
            if (!approve) toast("\u5DF2\u5426\u51B3\u8FD9\u4EFD\u8349\u6848\uFF0C\u8349\u6848\u4F5C\u5E9F", "info");
            else if (next.version && next.version.version === next.activeVersion && next.active) {
              toast(`0 \u7EA7\u5BAA\u6CD5\u7B2C ${next.version.version} \u7248\u5DF2\u751F\u6548\uFF08\u53CC\u65B9\u540C\u610F\u4E8E ${next.version.agreedOn}\uFF09`, "ok");
            } else toast("\u5DF2\u7B7E\u7F72\uFF0C\u7B49\u4E3B\u4F1A\u8BDD\u4E5F\u7B7E\u4E86\u624D\u751F\u6548", "ok");
            setSignReason("");
          } catch (e) {
            toast("\u7B7E\u7F72\u5931\u8D25\uFF1A" + msg2(e), "err");
          } finally {
            setBusy("");
          }
        })();
      }
    });
  };
  if (error && !view) return /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(ErrorBox, { error });
  return /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "stack", children: [
    /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(
      Panel,
      {
        title: "0 \u7EA7\u5BAA\u6CD5",
        sub: "\u5171\u540C\u8D77\u8349 \xB7 \u53CC\u65B9\u5404\u81EA\u7B7E\u7F72\u624D\u751F\u6548 \xB7 \u5B89\u88C5\u4E0D\u518D\u81EA\u52A8\u64AD\u79CD",
        actions: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Btn, { variant: "quiet", disabled: busy === "load", onClick: () => void load(), children: busy === "load" ? "\u8BFB\u53D6\u4E2D\u2026" : "\u5237\u65B0" }),
        children: [
          error ? /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(ErrorBox, { error }) : null,
          !view ? /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Spinner, { label: "\u6B63\u5728\u8BFB 0 \u7EA7\u5BAA\u6CD5" }) : /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(import_jsx_runtime5.Fragment, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("p", { className: "note", children: term("0 \u7EA7\u5BAA\u6CD5\u53EA\u5B88\u5E95\u7EBF\u2014\u2014\u4FDD\u8BC1\u667A\u80FD\u4F53\u80FD\u5B89\u5168\u5730\u6D3B\u7740\uFF1B\u6D3B\u6210\u4EC0\u4E48\u6837\uFF0C\u662F\u4EBA\u683C\u7684\u4E8B\u30020 \u7EA7\u5BAA\u6CD5 = \u5168\u5C40 AGENTS\uFF08\u4E3A\u4E3B\uFF09+ \u6863\u6848\u697C\u955C\u50CF\u30021.2.5 \u8D77\u5B89\u88C5\u65F6\u4E0D\u518D\u81EA\u52A8\u64AD\u79CD\u4EFB\u4F55\u6A21\u677F\uFF1A\u7531\u7BA1\u7406\u5458\u548C\u4E3B\u4F1A\u8BDD\u5171\u540C\u8D77\u8349\u3001\u53CC\u65B9\u5404\u81EA\u70B9\u5934\u624D\u751F\u6548\uFF1B\u539F\u6765\u7684 6 \u6761\u6A21\u677F\u53EA\u662F\u53EF\u52FE\u9009\u7684\u5EFA\u8BAE\u3002\u8981\u76F4\u63A5\u6539\u5DF2\u751F\u6548\u7684 AGENTS.md\uFF0C\u4ECD\u8981\u8D70\u300C\u4E24\u628A\u94A5\u5319\u300D\uFF08\u7BA1\u7406\u5458\u8BF4\u4E00\u58F0 + agree_constitution\uFF09\u3002") }),
            /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "chips", style: { marginBottom: 10 }, children: [
              view.active ? /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(import_jsx_runtime5.Fragment, { children: [
                /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Chip, { tone: "ok", children: "\u751F\u6548\u4E2D" }),
                /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Chip, { tone: "accent", children: view.version ? `\u7B2C ${view.version.version} \u7248 \xB7 \u53CC\u65B9\u540C\u610F\u4E8E ${view.version.agreedOn}` : `\u7B2C ${view.activeVersion || 1} \u7248` }),
                /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Chip, { tone: view.mirrorInSync ? "mute" : "warn", children: view.mirrorInSync ? "\u955C\u50CF\u4E00\u81F4" : "\u955C\u50CF\u4E0D\u4E00\u81F4\uFF08\u4E0B\u6B21\u540C\u6B65\u4F1A\u8865\u9F50\uFF09" })
              ] }) : /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Chip, { tone: "warn", children: "\u8FD8\u6CA1\u6709\u751F\u6548\u7684 0 \u7EA7\u5BAA\u6CD5 \xB7 \u5F85\u5171\u540C\u8D77\u8349" }),
              /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Chip, { tone: "mute", children: view.rel })
            ] }),
            view.active ? /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("pre", { className: "doc", children: view.content }) : /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
              Empty,
              {
                title: "\u8FD8\u6CA1\u6709\u751F\u6548\u7684 0 \u7EA7\u5BAA\u6CD5",
                hint: "\u5B89\u88C5\u65F6\u4E0D\u518D\u81EA\u52A8\u5199\u6A21\u677F\uFF1A\u5728\u4E0B\u9762\u8D77\u8349\u4E00\u4EFD\uFF0C\u7531\u7BA1\u7406\u5458\u548C\u4E3B\u4F1A\u8BDD\u5404\u81EA\u7B7E\u7F72\u540E\u751F\u6548"
              }
            )
          ] })
        ]
      }
    ),
    view?.draft ? /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
      Panel,
      {
        title: "\u5F53\u524D\u8349\u6848\uFF08\u5F85\u53CC\u65B9\u7B7E\u7F72\uFF09",
        sub: `${BY_LABEL[view.draft.by] ?? view.draft.by} \u8D77\u8349\u4E8E ${fmtTime(view.draft.at, timeZone)}`,
        actions: /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "chips", children: [
          /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(Chip, { tone: view.draft.adminSigned ? "ok" : "warn", children: [
            "\u7BA1\u7406\u5458\uFF1A",
            view.draft.adminSigned ? "\u5DF2\u7B7E\u7F72" : "\u5F85\u7B7E\u7F72"
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(Chip, { tone: view.draft.agentSigned ? "ok" : "warn", children: [
            "\u4E3B\u4F1A\u8BDD\uFF1A",
            view.draft.agentSigned ? "\u5DF2\u7B7E\u7F72" : "\u5F85\u7B7E\u7F72"
          ] })
        ] }),
        children: /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "constitution-draft", children: [
          view.draft.reason ? /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "note", children: [
            "\u8D77\u8349\u7406\u7531\uFF1A",
            view.draft.reason
          ] }) : null,
          /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("pre", { className: "doc", children: view.draft.text }),
          /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "constitution-signs", children: [
            view.draft.adminSign ? /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(Chip, { tone: "ok", children: [
              "\u7BA1\u7406\u5458\u7B7E\u7F72\u4E8E ",
              fmtTime(view.draft.adminSign.at, timeZone)
            ] }) : null,
            view.draft.agentSign ? /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(Chip, { tone: "ok", children: [
              "\u4E3B\u4F1A\u8BDD\u7B7E\u7F72\u4E8E ",
              fmtTime(view.draft.agentSign.at, timeZone)
            ] }) : null,
            view.draft.adminSigned && !view.draft.agentSigned ? /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Chip, { tone: "warn", children: "\u7B49\u4E3B\u4F1A\u8BDD\u7B7E\u7F72\uFF08\u5B83\u7B7E\u4E86 / \u5426\u51B3\u4E86\u8FD9\u91CC\u4F1A\u81EA\u52A8\u66F4\u65B0\uFF09" }) : null,
            !view.draft.adminSigned && view.draft.agentSigned ? /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Chip, { tone: "warn", children: "\u4E3B\u4F1A\u8BDD\u5DF2\u7B7E\uFF0C\u7B49\u4F60\u7B7E\u7F72" }) : null
          ] }),
          !view.draft.adminSigned ? /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(import_jsx_runtime5.Fragment, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("label", { className: "field field-block", children: [
              "\u4F60\u7684\u7B7E\u7F72\u7406\u7531\uFF08\u53EF\u9009\uFF0C\u4F1A\u8BB0\u8FDB\u8BB0\u4E8B\u7C3F\uFF09",
              /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
                "input",
                {
                  value: signReason,
                  maxLength: 200,
                  placeholder: "\u4E3A\u4EC0\u4E48\u540C\u610F / \u4E3A\u4EC0\u4E48\u4E0D\u540C\u610F",
                  onChange: (e) => setSignReason(e.target.value)
                }
              )
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "row-actions", children: [
              /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Btn, { variant: "primary", disabled: busy !== "", onClick: () => sign(true), children: busy === "sign" ? "\u7B7E\u7F72\u4E2D\u2026" : "\u540C\u610F\u5E76\u7B7E\u7F72" }),
              /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Btn, { variant: "danger", disabled: busy !== "", onClick: () => sign(false), children: busy === "reject" ? "\u63D0\u4EA4\u4E2D\u2026" : "\u4E0D\u540C\u610F\uFF08\u8349\u6848\u4F5C\u5E9F\uFF09" })
            ] })
          ] }) : /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("p", { className: "note", children: "\u4F60\u5DF2\u7ECF\u7B7E\u8FC7\u8FD9\u4EFD\u8349\u6848\u4E86\u3002\u60F3\u6539\u6761\u6587\u53EF\u4EE5\u91CD\u65B0\u8D77\u8349\uFF08\u4F1A\u8BA9\u4E24\u8FB9\u7684\u7B7E\u7F72\u90FD\u4F5C\u5E9F\uFF09\uFF1B\u4E0D\u60F3\u7B49\u53EF\u4EE5\u8BA9\u4E3B\u4F1A\u8BDD\u5426\u51B3\uFF0C\u6216\u7531\u4F60\u91CD\u65B0\u8D77\u8349\u66FF\u6362\u3002" })
        ] })
      }
    ) : null,
    /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
      Panel,
      {
        title: view?.draft ? "\u91CD\u65B0\u8D77\u8349\uFF08\u66FF\u6362\u5F53\u524D\u8349\u6848\uFF09" : "\u8D77\u8349 0 \u7EA7\u5BAA\u6CD5",
        sub: "\u4F60\u5199\u8349\u6848 \u2192 \u9012\u5C0F\u7EB8\u6761\u7ED9\u4E3B\u4F1A\u8BDD \u2192 \u4E24\u8FB9\u90FD\u7B7E\u624D\u751F\u6548",
        children: /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "stack", children: [
          /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("p", { className: "note", children: term("\u5199\u6210\u4E00\u6761\u4E00\u6761\u7684\u7EA2\u7EBF\uFF08\u6BD4\u5982\u300C1. \u667A\u80FD\u4F53\u4E0D\u80FD\u81EA\u6BC1\uFF0C\u4E5F\u4E0D\u80FD\u88AB\u81EA\u6BC1\u3002\u300D\uFF09\u3002\u4FDD\u5B58\u540E\u8349\u6848\u5199\u5230 0\u7EA7\u5BAA\u6CD5/\u8349\u6848.md\uFF0C\u5E76\u9012\u5C0F\u7EB8\u6761\u7ED9\u4E3B\u4F1A\u8BDD\uFF0C\u7528\u5B83 propose_constitution / sign_constitution \u67E5\u770B\u4E0E\u7B7E\u7F72\uFF1B\u66FF\u6362\u8349\u6848\u4F1A\u8BA9\u4E4B\u524D\u7684\u7B7E\u7F72\u4F5C\u5E9F\u3002") }),
          /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("label", { className: "field field-block", children: [
            "\u8349\u6848\u6B63\u6587",
            /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
              "textarea",
              {
                rows: 12,
                value: draftText,
                placeholder: "1. \u667A\u80FD\u4F53\u4E0D\u80FD\u81EA\u6BC1\uFF0C\u4E5F\u4E0D\u80FD\u88AB\u81EA\u6BC1\u3002\n2. \u89E6\u53CA\u7EA2\u7EBF\u5185\u5BB9\uFF0C\u8981\u5546\u91CF\uFF0C\u4E0D\u80FD\u5355\u72EC\u505A\u51B3\u5B9A\u3002",
                onChange: (e) => setDraftText(e.target.value)
              }
            )
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("label", { className: "field field-block", children: [
            "\u8D77\u8349 / \u66FF\u6362\u7406\u7531\uFF08\u53EF\u9009\uFF09",
            /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
              "input",
              {
                value: draftReason,
                maxLength: 200,
                placeholder: "\u4E3A\u4EC0\u4E48\u73B0\u5728\u8D77\u8349 / \u6539\u8FD9\u4E00\u7248",
                onChange: (e) => setDraftReason(e.target.value)
              }
            )
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "row-actions", children: [
            /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Btn, { variant: "primary", disabled: busy !== "", onClick: () => saveDraft(), children: busy === "draft" ? "\u4FDD\u5B58\u4E2D\u2026" : view?.draft ? "\u4FDD\u5B58\u5E76\u66FF\u6362\u5F53\u524D\u8349\u6848" : "\u4FDD\u5B58\u8349\u6848\u5E76\u9012\u5C0F\u7EB8\u6761\u7ED9\u4E3B\u4F1A\u8BDD" }),
            /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
              Btn,
              {
                disabled: busy !== "",
                onClick: () => {
                  setDraftText(view?.draft ? view.draft.text : view?.content ?? "");
                  setDraftReason(view?.draft?.reason ?? "");
                },
                children: "\u8FD8\u539F"
              }
            )
          ] })
        ] })
      }
    ),
    view && view.suggestions.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Panel, { title: "\u53EF\u52FE\u9009\u7684\u5EFA\u8BAE\u6761\u6587", sub: "\u539F\u6765\u7684 6 \u6761\u6A21\u677F\u53EA\u662F\u5EFA\u8BAE\uFF0C\u4E0D\u518D\u81EA\u52A8\u5199\u8FDB\u5BAA\u6CD5", children: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { className: "constitution-suggestions", children: view.suggestions.map((s, i) => /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "constitution-suggestion", children: [
      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { children: s }),
      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Btn, { variant: "ghost", onClick: () => addSuggestion(s), children: "\u52A0\u5165\u8349\u6848" })
    ] }, i)) }) }) : null,
    view ? /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Panel, { title: "\u5386\u53F2\u7248\u672C", sub: view.history.length > 0 ? view.history.length + " \u4EFD\u65E7\u7248" : "\u8FD8\u6CA1\u6709\u65E7\u7248", children: view.history.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(Empty, { title: "\u8FD8\u6CA1\u6709\u5386\u53F2\u7248\u672C", hint: "\u65B0\u7248\u751F\u6548\u65F6\uFF0C\u4E0A\u4E00\u7248\u4F1A\u5B58\u8FDB 0\u7EA7\u5BAA\u6CD5/\u5386\u53F2/\u7B2CN\u7248.md" }) : /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("table", { className: "table", children: [
      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("thead", { children: /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("tr", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("th", { children: "\u7248\u672C" }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("th", { children: "\u6587\u4EF6" })
      ] }) }),
      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("tbody", { children: view.history.map((h) => /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("tr", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("td", { children: h.version ? "\u7B2C " + h.version + " \u7248" : "\u6FC0\u6D3B\u524D" }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("td", { className: "mono", children: h.rel })
      ] }, h.name)) })
    ] }) }) : null
  ] });
}

// client/src/ui/keyring.tsx
var import_react6 = require("react");
var import_jsx_runtime6 = require("react/jsx-runtime");
var TIERS = [
  { id: "hot", name: "\u70ED", hint: "\u5EFA\u8BAE 5\u201310 \u6761" },
  { id: "warm", name: "\u6E29", hint: "\u5EFA\u8BAE 15\u201325 \u6761" },
  { id: "cold", name: "\u51B7", hint: "\u4E0D\u8BBE\u4E0A\u9650" },
  { id: "sunk", name: "\u6C89", hint: "\u4E0D\u8BBE\u4E0A\u9650" }
];
function KeyringView(props) {
  const { service, toast, refresh } = props;
  const [view, setView] = (0, import_react6.useState)(null);
  const [busy, setBusy] = (0, import_react6.useState)(false);
  const load = (0, import_react6.useCallback)(async () => {
    try {
      setView(await service.keyring());
    } catch (e) {
      toast("\u8BFB\u53D6\u94A5\u5319\u6263\u5931\u8D25\uFF1A" + String(e.message), "err");
    }
  }, [service, toast]);
  (0, import_react6.useEffect)(() => {
    void load();
  }, [load]);
  const tierName = (tier) => TIERS.find((t) => t.id === tier)?.name ?? tier;
  const requestTier = async (keyword, tier) => {
    setBusy(true);
    try {
      const res = await service.requestTierChange({ keyword, tier });
      toast(
        res.queued ? "\u5DF2\u7533\u8BF7\u628A\u300C" + keyword + "\u300D\u8C03\u5230" + tierName(tier) + "\u6863\uFF1A\u4E3B\u4F1A\u8BDD\u4E0D\u5728\u7EBF\uFF0C\u5C0F\u7EB8\u6761\u5DF2\u6392\u961F\uFF0C\u653E\u884C\u540E\u624D\u751F\u6548" : "\u5DF2\u7533\u8BF7\u628A\u300C" + keyword + "\u300D\u8C03\u5230" + tierName(tier) + "\u6863\uFF1A\u7B49\u4E3B\u4F1A\u8BDD\u653E\u884C\uFF08\u7A97\u53E3\u5185\u6709\u6548\uFF09",
        "ok"
      );
      await load();
      await refresh();
    } catch (e) {
      toast("\u7533\u8BF7\u8C03\u6863\u5931\u8D25\uFF1A" + String(e.message), "err");
    } finally {
      setBusy(false);
    }
  };
  const cancelRequest = async (keyword) => {
    setBusy(true);
    try {
      await service.cancelTierRequest({ keyword });
      toast("\u5DF2\u64A4\u56DE\u300C" + keyword + "\u300D\u7684\u8C03\u6863\u7533\u8BF7", "ok");
      await load();
      await refresh();
    } catch (e) {
      toast("\u64A4\u56DE\u5931\u8D25\uFF1A" + String(e.message), "err");
    } finally {
      setBusy(false);
    }
  };
  const promote = async (keyword) => {
    setBusy(true);
    try {
      const res = await service.promoteCandidate({ keyword });
      toast(res.created ? "\u300C" + keyword + "\u300D\u5DF2\u767B\u8BB0\u4E3A\u6B63\u5F0F\u5173\u952E\u8BCD" : "\u300C" + keyword + "\u300D\u5DF2\u66F4\u65B0", "ok");
      await load();
      await refresh();
    } catch (e) {
      toast("\u767B\u8BB0\u5931\u8D25\uFF1A" + String(e.message), "err");
    } finally {
      setBusy(false);
    }
  };
  if (!view) return /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Panel, { title: "\u94A5\u5319\u6263", children: "\u8BFB\u53D6\u4E2D\u2026" });
  return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "stack", children: [
    /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("p", { className: "note", children: term("\u6863\u4F4D\uFF08\u70ED / \u6E29 / \u51B7 / \u6C89\uFF09\u7531\u4E3B\u4F1A\u8BDD\u51B3\u5B9A\u3002\u7BA1\u7406\u5458\u8981\u6539\uFF1A\u5148\u7533\u8BF7\uFF0C\u4E3B\u4F1A\u8BDD\u653E\u884C\u540E\u624D\u751F\u6548\uFF1B\u7533\u8BF7\u53EA\u5728\u7A97\u53E3\u5185\u6709\u6548\uFF08\u9ED8\u8BA4 3 \u5206\u949F\uFF09\uFF0C\u6CA1\u653E\u884C\u5C31\u81EA\u52A8\u4F5C\u5E9F\u3002") }),
    view.suggestions.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Panel, { title: "\u5206\u6863\u5EFA\u8BAE", children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("ul", { className: "note-list", children: view.suggestions.map((s) => /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("li", { children: s }, s)) }) }) : null,
    /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "tier-grid", children: TIERS.map((tier) => {
      const entries = view.entries.filter((e) => e.tier === tier.id);
      const count = view.counts[tier.id] ?? 0;
      const over = tier.id === "hot" && count > 10 || tier.id === "warm" && count > 25;
      const under = tier.id === "hot" && count < 5;
      return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("section", { className: ["tier-col", over ? "is-over" : under ? "is-under" : ""].filter(Boolean).join(" "), children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("header", { className: "tier-head", children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: "tier-name", children: tier.name }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: "tier-count", children: count }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: "tier-hint", children: tier.hint })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "tier-list", children: [
          entries.map((e) => {
            const pending = (view.requests ?? []).find((r) => r.keyword === e.keyword);
            return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "tier-card", children: [
              /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "tier-card-top", children: [
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: "tier-kw", children: e.keyword }),
                /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(Chip, { tone: "mute", children: [
                  "\u547D\u4E2D ",
                  e.hits
                ] })
              ] }),
              e.note ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "tier-note", children: e.note }) : null,
              /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "tier-card-foot", children: [
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: "tier-last", children: e.lastHitAt ?? "\u4ECE\u672A\u547D\u4E2D" }),
                pending ? /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("span", { className: "row-actions", style: { gap: 6, alignItems: "center" }, children: [
                  /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(
                    Chip,
                    {
                      tone: "warn",
                      title: "\u7533\u8BF7\u4E8E " + pending.requestedAt + (pending.reason ? " \xB7 \u7559\u8A00\uFF1A" + pending.reason : ""),
                      children: [
                        "\u5F85\u653E\u884C\uFF1A",
                        pending.toLabel
                      ]
                    }
                  ),
                  /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Btn, { variant: "quiet", disabled: busy, onClick: () => void cancelRequest(e.keyword), children: "\u64A4\u56DE" })
                ] }) : /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
                  "select",
                  {
                    value: e.tier,
                    disabled: busy,
                    onChange: (ev) => void requestTier(e.keyword, ev.target.value),
                    children: TIERS.map((t) => /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("option", { value: t.id, children: t.name }, t.id))
                  }
                )
              ] })
            ] }, e.keyword);
          }),
          entries.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Empty, { title: "\u8FD9\u4E00\u6863\u662F\u7A7A\u7684" }) : null
        ] })
      ] }, tier.id);
    }) }),
    /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
      Panel,
      {
        title: "\u5019\u9009\u5173\u952E\u8BCD",
        sub: view.candidatesGeneratedAt ? term("rofm \u6C47\u603B\uFF0C\u7B49\u7BA1\u7406\u5458\u6216\u4E3B\u4F1A\u8BDD\u51B3\u5B9A\u662F\u5426\u767B\u8BB0") : void 0,
        children: view.candidates.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Empty, { title: "\u6CA1\u6709\u5019\u9009", hint: "rofm \u53EA\u63D0\u5019\u9009\uFF0C\u4E0D\u6539\u6B63\u5F0F\u6761\u76EE" }) : /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("table", { className: "table", children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("thead", { children: /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("tr", { children: [
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("th", { children: "\u5173\u952E\u8BCD" }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("th", { children: "\u51FA\u73B0" }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("th", { children: "\u6D89\u53CA\u65E5\u671F" }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("th", {})
          ] }) }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("tbody", { children: view.candidates.map((c) => /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("tr", { children: [
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("td", { className: "mono", children: c.keyword }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("td", { children: c.count }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("td", { className: "mono", children: c.dates.join("\u3001") }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("td", { children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(Btn, { disabled: busy, onClick: () => void promote(c.keyword), children: "\u767B\u8BB0\u4E3A\u6B63\u5F0F" }) })
          ] }, c.keyword)) })
        ] })
      }
    )
  ] });
}

// client/src/ui/notices.tsx
var import_react7 = require("react");
var import_jsx_runtime7 = require("react/jsx-runtime");
var GROUPS = [
  { id: "security", name: "\u5B89\u5168\u5BA1\u8BA1" },
  { id: "behavior", name: "\u884C\u4E3A\u8BB0\u5F55" },
  { id: "maintenance", name: "\u7EF4\u62A4" }
];
function NoticesView(props) {
  const { service, toast, onRead, timeZone } = props;
  const [notices, setNotices] = (0, import_react7.useState)(null);
  const [audit, setAudit] = (0, import_react7.useState)([]);
  const [filter, setFilter] = (0, import_react7.useState)("security");
  const load = (0, import_react7.useCallback)(async () => {
    try {
      const n = await service.notices({ limit: 100 });
      setNotices(n);
      const a = await service.audit({ limit: 200 });
      setAudit(a.items);
    } catch (e) {
      toast("\u8BFB\u53D6\u5C0F\u7EB8\u6761\u5931\u8D25\uFF1A" + String(e.message), "err");
    }
  }, [service, toast]);
  (0, import_react7.useEffect)(() => {
    void load();
    onRead?.();
  }, [load, onRead]);
  const groups = notices?.groups ?? {};
  const kinds = filter ? groups[filter] ?? [] : void 0;
  const shownAudit = kinds ? audit.filter((a) => kinds.includes(a.kind)) : audit;
  return /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "stack", children: [
    /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(Panel, { title: "\u9012\u8FC7\u7684\u5C0F\u7EB8\u6761", sub: notices ? notices.items.length + " \u6761" : void 0, children: [
      !notices || notices.items.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(Empty, { title: "\u8FD8\u6CA1\u6709\u5C0F\u7EB8\u6761", hint: term("\u7BA1\u7406\u5458\u4FA7\u6253\u5F00\u6216\u4FEE\u6539\u79C1\u4EBA\u65E5\u8BB0\u65F6\u4F1A\u51FA\u73B0\u4E00\u6761") }) : /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("ul", { className: "feed", children: notices.items.map((n) => /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("li", { className: "feed-item", children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: "feed-time", children: fmtTime(n.time, timeZone) }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "feed-main", children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: "feed-title", children: term(n.summary ?? "") }),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "feed-meta", children: [
            /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(Chip, { tone: "mute", children: kindLabel(n.kind) }),
            /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("span", { children: [
              "\u6295\u9012\uFF1A",
              n.mode ?? "\u2014"
            ] }),
            n.sessionId ? /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("span", { children: [
              "\xB7 ",
              n.sessionId
            ] }) : null
          ] })
        ] })
      ] }, n.id ?? n.time + n.kind)) }),
      notices && notices.pending.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("p", { className: "note note-warn", children: [
        "\u6709 ",
        notices.pending.length,
        " \u5F20\u5C0F\u7EB8\u6761\u6392\u961F\u4E2D\uFF08\u6CA1\u6709\u53EF\u6295\u9012\u7684\u4F1A\u8BDD\uFF0C\u7B49\u4E0B\u4E00\u4E2A\u6839\u4F1A\u8BDD\u521B\u5EFA\u65F6\u8865\u6295\uFF09\u3002"
      ] }) : null
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(Panel, { title: "\u8BB0\u4E8B\u7C3F", sub: shownAudit.length + " \u6761", children: [
      /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "chips", children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("button", { className: ["chip", "chip-button", filter === null ? "chip-accent" : ""].filter(Boolean).join(" "), onClick: () => setFilter(null), children: "\u5168\u90E8" }),
        GROUPS.map((g) => /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
          "button",
          {
            className: ["chip", "chip-button", filter === g.id ? "chip-accent" : ""].filter(Boolean).join(" "),
            onClick: () => setFilter(g.id),
            children: g.name
          },
          g.id
        )),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(Btn, { variant: "quiet", onClick: () => void load(), children: "\u5237\u65B0" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("p", { className: "note", children: term("\u5B89\u5168\u5BA1\u8BA1\u9ED8\u8BA4\u663E\u793A\uFF08\u8BBF\u95EE\u3001\u7EA2\u7EBF\u3001\u6743\u9650\u4E0E\u540C\u610F\u52A8\u4F5C\uFF09\uFF1B\u884C\u4E3A\u8BB0\u5F55\u9ED8\u8BA4\u6298\u7740\uFF0C\u70B9\u300C\u884C\u4E3A\u8BB0\u5F55\u300D\u5C31\u80FD\u5207\u6362\u67E5\u770B\u3002\u9690\u85CF\u53EA\u662F\u663E\u793A\u5C42\uFF0C\u8BB0\u5F55\u90FD\u8FD8\u5728\u3002") }),
      shownAudit.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(Empty, { title: "\u8BB0\u4E8B\u7C3F\u91CC\u8FD8\u6CA1\u6709\u8FD9\u7C7B\u8BB0\u5F55" }) : /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("table", { className: "table", children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("thead", { children: /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("tr", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("th", { children: "\u65F6\u95F4" }),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("th", { children: "\u7C7B\u578B" }),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("th", { children: "\u8BE6\u60C5" })
        ] }) }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("tbody", { children: shownAudit.map((a, i) => /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("tr", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("td", { className: "mono", children: fmtTime(a.time, timeZone) }),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("td", { children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(Chip, { tone: "mute", children: kindLabel(a.kind) }) }),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("td", { className: "mono", children: term(a.detail ?? "") })
        ] }, a.time + a.kind + i)) })
      ] })
    ] })
  ] });
}

// client/src/ui/overview.tsx
var import_react8 = require("react");
var import_jsx_runtime8 = require("react/jsx-runtime");
function OverviewView(props) {
  const { overview, service, navigate } = props;
  const [notices, setNotices] = (0, import_react8.useState)([]);
  const [guards, setGuards] = (0, import_react8.useState)([]);
  const [constitution, setConstitution] = (0, import_react8.useState)(null);
  const [maxCatchUpDays, setMaxCatchUpDays] = (0, import_react8.useState)(null);
  (0, import_react8.useEffect)(() => {
    let alive = true;
    void service.notices({ limit: 20 }).then((view) => {
      if (!alive) return;
      setNotices(view.items.slice(0, 3));
    }).catch(() => void 0);
    void service.audit({ kinds: ["constitution-write-denied", "self-destruct-denied"], limit: 10 }).then((view) => {
      if (!alive) return;
      setGuards(view.items.slice(0, 3));
    }).catch(() => void 0);
    void service.constitution().then((view) => {
      if (!alive) return;
      setConstitution({
        active: view.active !== false,
        rules: Array.isArray(view.rules) ? view.rules.length : 0,
        version: view.version?.version ?? (view.activeVersion || null),
        draft: Boolean(view.draft)
      });
    }).catch(() => void 0);
    void service.config().then((cfg) => {
      if (!alive) return;
      if (typeof cfg.maxCatchUpDays === "number") setMaxCatchUpDays(cfg.maxCatchUpDays);
    }).catch(() => void 0);
    return () => {
      alive = false;
    };
  }, [service]);
  if (!overview) return /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(Panel, { title: "\u603B\u89C8", children: "\u8BFB\u53D6\u4E2D\u2026" });
  const layers = [
    {
      id: "constitution",
      name: "0 \u7EA7\u5BAA\u6CD5",
      count: constitution === null ? "\u2014" : constitution.active ? (constitution.version ? "\u7B2C " + constitution.version + " \u7248 \xB7 " : "") + constitution.rules + " \u6761\u7EA2\u7EBF" : "\u5F85\u5171\u540C\u8D77\u8349",
      hint: constitution?.active ? "\u5171\u540C\u8D77\u8349 \xB7 \u53CC\u65B9\u7B7E\u7F72\u751F\u6548" : constitution?.draft ? "\u8349\u6848\u5DF2\u8D77\u8349 \xB7 \u5F85\u53CC\u65B9\u7B7E\u7F72" : "\u7BA1\u7406\u5458\u4E0E\u4E3B\u4F1A\u8BDD\u5171\u540C\u8D77\u8349 \xB7 \u53CC\u65B9\u7B7E\u7F72\u624D\u751F\u6548",
      onClick: () => navigate?.("constitution")
    },
    {
      id: "layer1",
      name: "\u4E00\u5C42\u539F\u6587",
      count: overview.counts.originalDays + " \u5929 \xB7 " + overview.counts.originals + " \u4E2A\u6587\u4EF6",
      hint: "\u539F\u6587\u5BF9\u8BDD + \u5F53\u65F6\u7684\u505A\u6CD5",
      onClick: () => navigate?.("archive")
    },
    {
      id: "layer2",
      name: "\u4E8C\u5C42\u8BB0\u5FC6\u6BB5",
      count: overview.counts.segments + " \u6BB5",
      hint: "\u65F6\u95F4 + \u4E8B\u4EF6 + \u5F53\u65F6\u6ECB\u5473",
      onClick: () => navigate?.("archive")
    },
    {
      id: "layer3",
      name: "\u4E09\u5C42\u5171\u540C\u65E5\u8BB0",
      count: overview.counts.shared + " \u7BC7",
      hint: term("\u60F3\u5BF9\u5BF9\u65B9\u8BF4\u7684\u8BDD\u3001\u60C5\u7EEA \xB7 \u5404\u4E00\u6BB5"),
      onClick: () => navigate?.("archive")
    },
    {
      id: "layer4",
      name: "\u56DB\u5C42\u79C1\u4EBA\u65E5\u8BB0\uFF08\u667A\u80FD\u4F53\uFF09",
      count: overview.counts.private + " \u7BC7 \xB7 \u9ED8\u8BA4\u6298\u53E0",
      hint: term("\u4E0D\u516C\u5F00\u7684\u788E\u788E\u5FF5 \xB7 \u6253\u5F00\u4F1A\u9012\u5F20\u5C0F\u7EB8\u6761"),
      onClick: () => navigate?.("archive")
    }
  ];
  return /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "stack", children: [
    /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(Panel, { title: "\u6863\u6848\u697C", children: /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("div", { className: "layer-grid", children: layers.map((layer) => /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("button", { className: "layer-card", onClick: layer.onClick, children: [
      /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("div", { className: "layer-card-name", children: layer.name }),
      /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("div", { className: "layer-card-count", children: layer.count }),
      /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("div", { className: "layer-card-hint", children: term(layer.hint) })
    ] }, layer.id)) }) }),
    /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "grid-2", children: [
      /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)(Panel, { title: "rofm \u72B6\u6001", children: [
        /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "stat-row", children: [
          /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(Stat, { label: "\u4E0A\u6B21\u8FD0\u884C", value: overview.rofm.lastRunAt ? fmtTime(overview.rofm.lastRunAt, overview.timeZone) : "\u4ECE\u672A\u8FD0\u884C" }),
          /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(Stat, { label: "\u4E0B\u6B21\u8FD0\u884C", value: overview.rofm.nextRunAt ?? "\u5DF2\u5C01\u5B58\uFF08\u6682\u505C\uFF09", tone: "accent" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "stat-row", children: [
          /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(Stat, { label: "\u5F53\u524D\u7A97\u53E3\u8D77\u70B9", value: fmtTime(overview.rofm.windowStart, overview.timeZone) }),
          /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(Stat, { label: "\u5DF2\u5F52\u6863\u5929\u6570", value: overview.rofm.archivedDays })
        ] }),
        overview.rofm.catchUp ? /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("p", { className: "note note-warn", children: [
          "\u505C\u673A\u8FC7\uFF1A\u4E0B\u6B21\u8FD0\u884C\u4F1A\u4ECE\u4E0A\u6B21\u8FD0\u884C\u65F6\u523B\u8D77\u8865\u8DD1\uFF08\u6700\u591A ",
          maxCatchUpDays ?? 7,
          " \u5929\uFF09\u3002"
        ] }) : null,
        /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "row-actions", children: [
          /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(Btn, { variant: "primary", onClick: () => navigate?.("rofm"), children: "\u9884\u89C8\u5F52\u6863" }),
          /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(Btn, { onClick: () => navigate?.("keyring"), children: "\u6253\u5F00\u94A5\u5319\u6263" }),
          /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(Btn, { onClick: () => navigate?.("notices"), children: "\u7FFB\u8BB0\u4E8B\u7C3F" })
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)(Panel, { title: "\u94A5\u5319\u6263", children: [
        /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "stat-row", children: [
          /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(Stat, { label: "\u70ED", value: overview.keyring.counts.hot, tone: "hot", hint: "\u5EFA\u8BAE 5\u201310" }),
          /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(Stat, { label: "\u6E29", value: overview.keyring.counts.warm, tone: "warm", hint: "\u5EFA\u8BAE 15\u201325" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "stat-row", children: [
          /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(Stat, { label: "\u51B7", value: overview.keyring.counts.cold, tone: "cold" }),
          /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(Stat, { label: "\u6C89", value: overview.keyring.counts.sunk, tone: "sunk" })
        ] }),
        overview.keyring.suggestions.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("ul", { className: "note-list", children: overview.keyring.suggestions.map((s) => /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("li", { children: s }, s)) }) : /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("p", { className: "note", children: "\u5404\u6863\u6570\u91CF\u90FD\u5728\u5EFA\u8BAE\u533A\u95F4\u91CC\u3002" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)(
      Panel,
      {
        title: "\u76EE\u5F55\u5360\u7528",
        sub: "\u53EA\u7EDF\u8BA1\u6587\u4EF6\uFF0C\u4E0D\u8DDF\u968F\u7B26\u53F7\u94FE\u63A5",
        actions: /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(Btn, { onClick: () => navigate?.("settings"), children: "\u8FD0\u884C\u72B6\u6001\u6E05\u7406" }),
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "storage-summary", children: [
            /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "storage-total", children: [
              /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { children: "\u603B\u5360\u7528" }),
              /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("strong", { children: fmtBytes(overview.storage.totalBytes) }),
              /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("em", { children: [
                overview.storage.totalFiles,
                " \u4E2A\u6587\u4EF6"
              ] })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "storage-last", children: [
              /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { children: "\u4E0A\u6B21\u6E05\u7406" }),
              /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("strong", { children: overview.storage.lastCleanupAt ? fmtTime(overview.storage.lastCleanupAt, overview.timeZone) : "\u8FD8\u6CA1\u6E05\u7406\u8FC7" }),
              /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("em", { children: overview.storage.lastCleanupAt ? `\u91CA\u653E ${fmtBytes(overview.storage.lastCleanupFreedBytes ?? 0)}` : "\u9884\u89C8\u4E0D\u4F1A\u5220\u9664\u6587\u4EF6" })
            ] })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("div", { className: "storage-bars", children: overview.storage.dirs.map((dir) => {
            const percent = overview.storage.totalBytes > 0 ? dir.bytes / overview.storage.totalBytes * 100 : 0;
            return /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "storage-row", children: [
              /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "storage-meta", children: [
                /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { children: dir.label }),
                /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("strong", { children: fmtBytes(dir.bytes) }),
                /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("em", { children: [
                  dir.files,
                  " \u4E2A\u6587\u4EF6 \xB7 ",
                  percent.toFixed(1),
                  "%"
                ] })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("div", { className: "storage-track", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
                "i",
                {
                  className: `storage-fill storage-fill-${dir.id}`,
                  style: { width: dir.bytes > 0 ? `${Math.max(percent, 1.5)}%` : "0%" }
                }
              ) })
            ] }, dir.id);
          }) })
        ]
      }
    ),
    /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "grid-2", children: [
      /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
        Panel,
        {
          title: "\u6700\u8FD1\u7684\u5C0F\u7EB8\u6761",
          actions: /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(Btn, { variant: "quiet", onClick: () => navigate?.("notices"), children: "\u5168\u90E8" }),
          children: notices.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(Empty, { title: "\u8FD8\u6CA1\u6709\u5C0F\u7EB8\u6761", hint: term("\u7BA1\u7406\u5458\u4FA7\u6253\u5F00\u6216\u4FEE\u6539\u79C1\u4EBA\u65E5\u8BB0\u65F6\uFF0C\u8FD9\u91CC\u4F1A\u6709\u4E00\u6761") }) : /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("ul", { className: "feed", children: notices.map((n) => /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("li", { className: "feed-item", children: [
            /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("div", { className: "feed-time", children: n.time?.slice(5, 16) }),
            /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "feed-main", children: [
              /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("div", { className: "feed-title", children: term(n.summary ?? "") }),
              /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "feed-meta", children: [
                /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(Chip, { tone: "mute", children: kindLabel(n.kind) }),
                /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("span", { children: [
                  "\u6295\u9012\uFF1A",
                  n.mode ?? "\u2014"
                ] }),
                n.sessionId ? /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("span", { children: [
                  "\xB7 ",
                  n.sessionId
                ] }) : null
              ] })
            ] })
          ] }, n.id ?? n.time + n.kind)) })
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
        Panel,
        {
          title: "\u6700\u8FD1\u7EA2\u7EBF\u62E6\u622A",
          actions: /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(Btn, { variant: "quiet", onClick: () => navigate?.("notices"), children: "\u5168\u90E8" }),
          children: guards.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(Empty, { title: "\u6CA1\u6709\u62E6\u622A\u8BB0\u5F55", hint: "\u5199\u5165\u5BAA\u6CD5\u6216\u81EA\u6BC1\u547D\u4EE4\u4F1A\u88AB\u62D2\u7EDD" }) : /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("ul", { className: "feed", children: guards.map((g) => /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("li", { className: "feed-item", children: [
            /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("div", { className: "feed-time", children: g.time?.slice(5, 16) }),
            /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "feed-main", children: [
              /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("div", { className: "feed-title", children: kindLabel(g.kind) }),
              /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("div", { className: "feed-meta", children: term(g.detail ?? "") })
            ] })
          ] }, g.time + g.kind)) })
        }
      )
    ] })
  ] });
}

// client/src/ui/persona.tsx
var import_react10 = require("react");

// client/src/ui/schedule-calendar.tsx
var import_react9 = require("react");
var import_jsx_runtime9 = require("react/jsx-runtime");
var WEEK_HEAD = ["\u4E00", "\u4E8C", "\u4E09", "\u56DB", "\u4E94", "\u516D", "\u65E5"];
var WEEK_LONG = ["\u5468\u65E5", "\u5468\u4E00", "\u5468\u4E8C", "\u5468\u4E09", "\u5468\u56DB", "\u5468\u4E94", "\u5468\u516D"];
function pad2(n) {
  return String(n).padStart(2, "0");
}
function parseDay(date) {
  const [y, m, d] = date.split("-").map(Number);
  return { y, m, d };
}
function weekdayOf(date) {
  const { y, m, d } = parseDay(date);
  return WEEK_LONG[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] ?? "";
}
function monthLabel(month) {
  const [y, m] = month.split("-").map(Number);
  return `${y} \u5E74 ${m} \u6708`;
}
function dayStartMs(date) {
  const { y, m, d } = parseDay(date);
  return Date.UTC(y, m - 1, d);
}
function eventMs(date, time) {
  const [h, mi] = time.split(":").map(Number);
  return dayStartMs(date) + (h * 60 + mi) * 6e4;
}
function fmtMinutes(minutes) {
  if (minutes === null) return "";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h > 0 && m > 0) return `${h} \u5C0F\u65F6 ${m} \u5206`;
  if (h > 0) return `${h} \u5C0F\u65F6`;
  return `${m} \u5206\u949F`;
}
function kindLabel2(item) {
  if (item.kind === "wake") return term("\u9192\u6765");
  if (item.kind === "sleep") return term("\u7761\u89C9");
  if (item.kind === "meal") return term("\u5403\u996D");
  return term("\u81EA\u7531");
}
function restSummary(day) {
  if (!day.rest) return "";
  if (day.rest.minutes === null) return "\u7B2C\u4E00\u6B21\u9192\u524D\u8FD8\u6CA1\u8BB0\u5230\u4E0A\u4E00\u89C9\uFF085 \u5C0F\u65F6\u7B97\u4E0D\u4E86\uFF09";
  const s = day.rest.sleep ? `${day.rest.sleep.date.slice(5)} ${day.rest.sleep.time}` : "";
  const w = `${day.rest.wake.date.slice(5)} ${day.rest.wake.time}`;
  const verdict = day.rest.enough ? "\u591F 5 \u5C0F\u65F6" : "\u4E0D\u5230 5 \u5C0F\u65F6";
  return `\u524D\u4E00\u89C9 ${s} \u2192 \u8FD9\u6B21\u9192 ${w} \xB7 ${fmtMinutes(day.rest.minutes)}\uFF08${verdict}\uFF09`;
}
function ScheduleCalendarPanel({ calendar, relayActive = true }) {
  const [month, setMonth] = (0, import_react9.useState)(() => calendar.today.slice(0, 7));
  const [picked, setPicked] = (0, import_react9.useState)(() => {
    return calendar.days.some((d) => d.date === calendar.today) ? calendar.today : calendar.days.at(-1)?.date ?? calendar.today;
  });
  const byDate = (0, import_react9.useMemo)(() => new Map(calendar.days.map((day) => [day.date, day])), [calendar]);
  const months = (0, import_react9.useMemo)(
    () => [.../* @__PURE__ */ new Set([calendar.today.slice(0, 7), ...calendar.days.map((day) => day.date.slice(0, 7))])].sort(),
    [calendar]
  );
  const monthIndex = months.indexOf(month);
  const sleepBars = (0, import_react9.useMemo)(() => {
    const events = [];
    for (const day of calendar.days) {
      for (const item of day.items) if (item.source === "relay") events.push({ ...item, date: day.date });
    }
    events.sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
    const map = /* @__PURE__ */ new Map();
    for (let i = 0; i < events.length; i += 1) {
      const start = events[i];
      if (start.kind !== "sleep") continue;
      const wake = events.slice(i + 1).find((event) => event.kind === "wake");
      if (!wake) continue;
      const a = eventMs(start.date, start.time);
      const b = eventMs(wake.date, wake.time);
      if (b <= a) continue;
      for (const day of calendar.days) {
        const dayStart = dayStartMs(day.date);
        const s = Math.max(a, dayStart);
        const e = Math.min(b, dayStart + 864e5);
        if (e <= s) continue;
        const list = map.get(day.date) ?? [];
        list.push({ left: (s - dayStart) / 864e5 * 100, width: (e - s) / 864e5 * 100 });
        map.set(day.date, list);
      }
    }
    return map;
  }, [calendar]);
  const pickMonth = (next) => {
    setMonth(next);
    const inMonth = calendar.days.filter((day) => day.date.startsWith(next));
    const target = inMonth.some((day) => day.date === calendar.today) ? calendar.today : inMonth[0]?.date ?? `${next}-01`;
    setPicked(target);
  };
  const { y, m } = parseDay(`${month}-01`);
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const total = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells = [...Array.from({ length: lead }, () => null), ...Array.from({ length: total }, (_, i) => `${month}-${pad2(i + 1)}`)];
  while (cells.length % 7 !== 0) cells.push(null);
  const pickedDay = byDate.get(picked);
  return /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)(
    Panel,
    {
      title: term("\u9192\u7761\u65E5\u5386"),
      sub: term("\u53EA\u8BFB\u56DE\u770B \xB7 \u6700\u8FD1 31 \u5929 \xB7 \u65E7\u8868\u53C2\u8003 + \u5B9E\u9645\u9192\u7761\u94FE"),
      actions: /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)(import_jsx_runtime9.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(Btn, { variant: "quiet", disabled: monthIndex <= 0, onClick: () => pickMonth(months[monthIndex - 1]), children: "\u2039 \u4E0A\u4E00\u6708" }),
        /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(Btn, { variant: "quiet", disabled: monthIndex < 0 || monthIndex >= months.length - 1, onClick: () => pickMonth(months[monthIndex + 1]), children: "\u4E0B\u4E00\u6708 \u203A" })
      ] }),
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("p", { className: "note", children: term("\u65E5\u5386\u53EA\u8BFB\uFF1A\u8FC7\u53BB\u80FD\u7FFB\uFF0C\u4ECA\u5929\u80FD\u770B\uFF1B\u4E0B\u4E00\u6B21\u9192\u6765 / \u7761\u53BB\u4ECD\u7531\u5B83\u5728\u5F53\u4E0B\u5B9A\uFF0C\u4E0D\u5728\u65E5\u5386\u4E0A\u6392\u672A\u6765\u3002\u683C\u5B50\u91CC\u5B9E\u7EBF\u5C0F\u6761\u662F\u9192\u7761\u94FE\u7684\u7761\u7720\u6BB5\uFF1B\u65E7\u8868\u7684\u9192\u6765 / \u7761\u89C9\u53EA\u6DE1\u6DE1\u4F5C\u53C2\u8003\u3002") }),
        relayActive ? null : /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("p", { className: "note note-warn", children: term("\u8FD8\u6CA1\u6709\u5F00\u59CB\u9192\u7761\u63A5\u529B\uFF1A\u683C\u5B50\u91CC\u6682\u65F6\u53EA\u6709\u5403\u996D / \u81EA\u7531\u6761\u76EE\u548C\u65E7\u8868\u53C2\u8003\uFF1B\u4E0B\u4E00\u6B21\u7761\u6216\u9192\u7528 set_next_wake_sleep \u5B9A\uFF0C\u5B9E\u9645\u94FE\u624D\u4F1A\u51FA\u73B0\u3002") }),
        /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "sched-cal-head", children: [
          /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("strong", { children: monthLabel(month) }),
          /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("span", { className: "muted", children: [
            term("\u4ECA\u5929"),
            " ",
            calendar.today.slice(5),
            " \xB7 ",
            term("\u4FDD\u7559"),
            " ",
            calendar.retentionDays,
            " ",
            term("\u5929")
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "sched-cal-grid", children: [
          WEEK_HEAD.map((w) => /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("div", { className: "sched-cal-week", children: w }, w)),
          cells.map((date, index) => {
            if (!date) return /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("div", { className: "sched-cal-blank", "aria-hidden": "true" }, `blank-${index}`);
            const day = byDate.get(date);
            const { d } = parseDay(date);
            const rest = day?.rest;
            const restMeta = !day ? term("\u6CA1\u6709\u8BB0\u5F55") : rest?.enough === true ? `\u957F\u4F11 ${fmtMinutes(rest.minutes)} \u2714` : rest?.enough === false ? `\u957F\u4F11 ${fmtMinutes(rest.minutes)} \u4E0D\u8DB3` : day.firstWakeId ? term("\u524D\u591C\u672A\u8BB0") : term("\u8FD8\u6CA1\u7B2C\u4E00\u6B21\u9192");
            if (!day) {
              return /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("div", { className: "sched-cal-day is-out", title: term("\u8FD9\u4E00\u683C\u4E0D\u5728\u4FDD\u7559\u671F\u5185\uFF0C\u6216\u8FD8\u5728\u672A\u6765"), children: /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("div", { className: "sched-cal-top", children: /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { children: d }) }) }, date);
            }
            const firstWake = day.items.find((item) => item.firstWake);
            return /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)(
              "button",
              {
                type: "button",
                className: "sched-cal-day" + (date === calendar.today ? " is-today" : "") + (date === picked ? " is-picked" : "") + (rest?.enough === true ? " is-enough" : ""),
                onClick: () => setPicked(date),
                title: `${date} ${weekdayOf(date)}`,
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "sched-cal-top", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { children: d }),
                    date === calendar.today ? /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { className: "sched-cal-today-tag", children: term("\u4ECA\u5929") }) : null
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "sched-cal-track", "aria-hidden": "true", children: [
                    (sleepBars.get(date) ?? []).map((bar, i) => /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { className: "sched-cal-sleepbar", style: { left: `${bar.left}%`, width: `${bar.width}%` } }, i)),
                    day.items.filter((item) => item.kind === "meal" || item.kind === "free").map((item) => {
                      const [hh, mm] = item.time.split(":").map(Number);
                      return /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
                        "span",
                        {
                          className: `sched-cal-dot is-${item.kind}`,
                          style: { left: `${(hh * 60 + mm) / 1440 * 100}%` }
                        },
                        item.id
                      );
                    })
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "sched-cal-meta", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("div", { children: firstWake ? `\u9192 ${firstWake.time}` : term("\u8FD8\u6CA1\u9192\u6765") }),
                    /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("div", { className: rest?.enough === false ? "is-warn" : "", children: restMeta })
                  ] })
                ]
              },
              date
            );
          })
        ] }),
        pickedDay ? /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "sched-cal-detail", children: [
          /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "sched-cal-detail-head", children: [
            /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("strong", { children: [
              pickedDay.date.slice(5),
              " \xB7 ",
              weekdayOf(pickedDay.date)
            ] }),
            pickedDay.date === calendar.today ? /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(Chip, { tone: "accent", children: term("\u4ECA\u5929") }) : null,
            pickedDay.rest?.enough === true ? /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(Chip, { tone: "ok", children: term("\u6709\u957F\u4F11\u606F") }) : null
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("p", { className: "note", children: restSummary(pickedDay) || term("\u8FD9\u4E00\u5929\u8FD8\u6CA1\u6709\u9192\u6765 / \u7761\u53BB\u7684\u8BB0\u5F55\u3002") }),
          pickedDay.reference.wake || pickedDay.reference.sleep ? /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("p", { className: "note sched-cal-ref", children: [
            term("\u65E7\u8868\u53C2\u8003\uFF1A"),
            pickedDay.reference.wake ? `${term("\u9192\u6765")} ${pickedDay.reference.wake.time}` : "",
            pickedDay.reference.wake && pickedDay.reference.sleep ? " \xB7 " : "",
            pickedDay.reference.sleep ? `${term("\u7761\u89C9")} ${pickedDay.reference.sleep.time}` : "",
            term("\uFF08\u53EA\u4F5C\u53C2\u8003\uFF0C\u4E0D\u662F\u5B9E\u9645\u8282\u70B9\uFF09")
          ] }) : null,
          pickedDay.items.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("p", { className: "note", children: term("\u8FD9\u4E00\u683C\u8FD8\u6CA1\u6709\u6761\u76EE\u3002") }) : /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("ul", { className: "sched-cal-items", children: pickedDay.items.map((item) => {
            const hidden = item.source === "table" && item.visible === false;
            return /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("li", { className: `sched-cal-item is-${item.kind}`, children: [
              /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { className: "mono sched-cal-time", children: item.time }),
              /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { className: `sched-cal-kind is-${item.kind}`, children: kindLabel2(item) }),
              /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { className: "sched-cal-item-text", children: hidden ? term("\u8FD9\u4E00\u6761\u6CA1\u6709\u516C\u5F00\uFF08\u53EA\u6709\u5B83\u81EA\u5DF1\u770B\u5F97\u5230\uFF09") : item.event && item.event !== kindLabel2(item) ? item.event : null }),
              item.firstWake ? /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(Chip, { tone: "accent", children: term("\u5F53\u5929\u7B2C\u4E00\u6B21\u9192 \xB7 \u9192\u6765\u9875") }) : null
            ] }, item.id);
          }) })
        ] }) : null
      ]
    }
  );
}

// client/src/ui/persona.tsx
var import_jsx_runtime10 = require("react/jsx-runtime");
var HINTS = {
  identity: "\u8EAB\u4EFD\u4E0E\u4F4D\u7F6E",
  habits: "\u884C\u4E3A\u4E60\u60EF\u4E0E\u559C\u597D \xB7 \u542B\u53EF\u9009\u5C0F\u8282 ## \u5C0F\u4E60\u60EF \u4E0E ## \u79F0\u547C",
  impression: "\u4E3B\u4F1A\u8BDD\u5BF9\u7BA1\u7406\u5458\u7684\u5370\u8C61 \xB7 ## \u73B0\u5728\u600E\u4E48\u770B / ## \u65B0\u770B\u5230\u7684"
};
var SLOT_LABEL = { wake: "\u9192\u6765", sleep: "\u7761\u89C9", meal: "\u5403\u996D" };
var msg3 = (e) => String(e?.message ?? e);
var BIG_IMPORT_BYTES = 200 * 1024;
function importWarnings(text, bytes) {
  const out = [];
  if (/^ {0,3}#\s/m.test(text)) {
    out.push("\u6587\u4EF6\u91CC\u542B\u6709\u4E00\u7EA7\u6807\u9898\uFF08\u884C\u9996\u7684\u201C# \u2026\u201D\uFF09\uFF1A\u5BFC\u5165\u65F6\u4F1A\u81EA\u52A8\u8F6C\u4E49\u6210\u666E\u901A\u6587\u5B57\uFF08\u201C\\# \u2026\u201D\uFF09\uFF0C\u4E0D\u4F1A\u53D8\u6210\u4EBA\u683C\u6587\u4EF6\u7684\u6807\u9898\u3002");
  }
  if (bytes > BIG_IMPORT_BYTES) {
    out.push("\u6587\u4EF6\u8F83\u5927\uFF08" + (bytes / 1024).toFixed(0) + " KB\uFF09\uFF1A\u5BFC\u5165\u540E\u4E3B\u4F1A\u8BDD\u6BCF\u6B21\u8BFB\u4EBA\u683C\u90FD\u4F1A\u5E26\u4E0A\u8FD9\u4E9B\u5185\u5BB9\uFF0C\u786E\u8BA4\u8981\u6574\u5757\u8FFD\u52A0\u5417\uFF1F");
  }
  return out;
}
function ImportPersonaModal(props) {
  const [picked, setPicked] = (0, import_react10.useState)(null);
  const [confirming, setConfirming] = (0, import_react10.useState)(false);
  const [busy, setBusy] = (0, import_react10.useState)(false);
  const [error, setError] = (0, import_react10.useState)(null);
  const pick = async (file) => {
    setError(null);
    setConfirming(false);
    if (!file) return;
    if (!/\.(txt|md)$/i.test(file.name)) {
      setError("\u53EA\u652F\u6301 .txt \u6216 .md \u6587\u4EF6");
      return;
    }
    const text = await file.text();
    const bytes = new TextEncoder().encode(text).length;
    if (bytes > 2 * 1024 * 1024) {
      setError("\u6587\u4EF6\u592A\u5927\uFF08\u4E0A\u9650 2 MB\uFF09");
      return;
    }
    setPicked({ name: file.name, text, bytes, warnings: importWarnings(text, bytes) });
  };
  const doImport = async () => {
    if (!picked) return;
    setBusy(true);
    setError(null);
    try {
      const res = await props.service.importPersona({
        kind: props.file.kind,
        fileName: picked.name,
        content: picked.text
      });
      props.toast("\u5DF2\u5BFC\u5165\u5230\u300C" + res.title + "\u300D\uFF1A" + res.path, "ok");
      if (res.queued === true || res.notified === "queued") {
        props.toast("\u4E3B\u4F1A\u8BDD\u5F53\u524D\u4E0D\u5728\u7EBF\uFF1A\u5C0F\u7EB8\u6761\u5DF2\u6392\u961F\uFF0C\u4E3B\u4F1A\u8BDD\u4E0B\u6B21\u4E0A\u7EBF\uFF08\u6216\u65B0\u5EFA\u4F1A\u8BDD\uFF09\u65F6\u624D\u4F1A\u770B\u5230\u8FD9\u6B21\u5BFC\u5165\u3002", "info");
      } else {
        props.toast(term("\u5BFC\u5165\u662F\u7BA1\u7406\u5458\u4FA7\u4FEE\u6539\uFF0C\u5DF2\u7ECF\u8DDF\u5B83\u8BF4\u4E00\u58F0\u4E86\uFF08\u5C0F\u7EB8\u6761\uFF1A") + (res.notified ?? "followup") + "\uFF09", "info");
      }
      await props.onDone();
      props.onClose();
    } catch (e) {
      setError(msg3(e));
      setConfirming(false);
    } finally {
      setBusy(false);
    }
  };
  const submit = () => {
    if (!picked) {
      setError("\u5148\u9009\u4E00\u4E2A .txt \u6216 .md \u6587\u4EF6");
      return;
    }
    if (picked.warnings.length > 0 && !confirming) {
      setConfirming(true);
      return;
    }
    void doImport();
  };
  return /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
    Modal,
    {
      title: "\u5BFC\u5165\u5230\u300C" + props.file.title + "\u300D",
      width: 560,
      onClose: props.onClose,
      body: /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "stack", children: [
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("p", { className: "note", children: "\u5BFC\u5165\u5185\u5BB9\u4F1A\u8FFD\u52A0\u5728\u4E3B\u4F1A\u8BDD\u5DF2\u7ECF\u5199\u4E0B\u7684\u5185\u5BB9\u4E4B\u540E\uFF0C\u4E0D\u4F1A\u8986\u76D6\u539F\u6587\uFF1B\u6BCF\u6B21\u5BFC\u5165\u5305\u5728\u4E00\u4E2A\u5E26 id \u7684\u56FA\u5B9A\u8FB9\u754C\u6807\u8BB0\u5757\u91CC\uFF0C\u6B63\u6587\u884C\u9996\u7684 # \u6807\u9898\u4F1A\u81EA\u52A8\u8F6C\u4E49\u3002\u6587\u4EF6\u6309 UTF-8 \u8BFB\u53D6\u3002" }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("label", { className: "field field-block", children: [
          "\u6587\u4EF6",
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("input", { type: "file", accept: ".txt,.md,text/plain,text/markdown", onChange: (e) => void pick(e.target.files?.[0]) })
        ] }),
        picked ? /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("p", { className: "note", children: [
          "\u5DF2\u9009 ",
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("code", { children: picked.name }),
          "\uFF08",
          (picked.bytes / 1024).toFixed(1),
          " KB\uFF09"
        ] }) : null,
        confirming && picked ? /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "note note-warn", children: [
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("p", { children: "\u5BFC\u5165\u524D\u8BF7\u786E\u8BA4\uFF1A" }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("ul", { children: picked.warnings.map((w) => /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("li", { children: w }, w)) })
        ] }) : null,
        error ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("p", { className: "note note-warn", children: error }) : null,
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("p", { className: "note", children: "\u5BFC\u5165\u662F\u5199\u64CD\u4F5C\uFF0C\u4F1A\u8BB0\u8FDB\u8BB0\u4E8B\u7C3F\u5E76\u9012\u5F20\u5C0F\u7EB8\u6761\u7ED9\u4E3B\u4F1A\u8BDD\uFF1B\u4E3B\u4F1A\u8BDD\u4E0D\u5728\u7EBF\u65F6\u5C0F\u7EB8\u6761\u4F1A\u6392\u961F\uFF0C\u7B49\u5B83\u4E0B\u6B21\u4E0A\u7EBF\u624D\u770B\u5230\u3002" })
      ] }),
      footer: /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(import_jsx_runtime10.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Btn, { onClick: confirming ? () => setConfirming(false) : props.onClose, children: confirming ? "\u8FD4\u56DE" : "\u53D6\u6D88" }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Btn, { variant: "primary", disabled: busy, onClick: () => submit(), children: busy ? "\u5BFC\u5165\u4E2D\u2026" : confirming ? "\u786E\u8BA4\u8FFD\u52A0" : "\u5BFC\u5165" })
      ] })
    }
  );
}
function SchedulePanel(props) {
  const { service, toast, confirm } = props;
  const [view, setView] = (0, import_react10.useState)(null);
  const [declaring, setDeclaring] = (0, import_react10.useState)(null);
  const load = (0, import_react10.useCallback)(async () => {
    try {
      setView(await service.schedule());
    } catch (e) {
      toast("\u8BFB\u53D6\u4F5C\u606F\u8868\u5931\u8D25\uFF1A" + msg3(e), "err");
    }
  }, [service, toast]);
  (0, import_react10.useEffect)(() => {
    void load();
  }, [load]);
  const waiting = Boolean(view?.entries.some((e) => e.declared && !e.agreed && e.locked));
  (0, import_react10.useEffect)(() => {
    if (!waiting) return;
    const timer = setInterval(() => void load(), 1500);
    return () => clearInterval(timer);
  }, [waiting, load]);
  const declare = (entry) => {
    confirm({
      title: "\u60F3\u770B\u770B\u8FD9\u4E00\u6761\uFF1A\u8DDF\u5B83\u8BF4\u4E00\u58F0",
      body: /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "stack", children: [
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("p", { children: term("\u8FD9\u4E00\u6761\u662F\u6807\u4E86\u300C\u7BA1\u7406\u5458\u4E0D\u53EF\u89C1\u300D\u7684\u4F5C\u606F\u3002\u8DDF\u5B83\u8BF4\u4E00\u58F0\u4F1A\u9012\u5F20\u5C0F\u7EB8\u6761\u7ED9\u5F53\u524D\u4E3B\u684C\uFF1B\u4E3B\u684C\u540C\u610F\uFF08\u8C03\u7528 agree_schedule\uFF09\u4E4B\u540E\uFF0C\u8FD9\u91CC\u624D\u663E\u793A\u5185\u5BB9\u3002") }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("p", { className: "note", children: term("\u540C\u610F\u6309\u8FD9\u4E00\u6761\u751F\u6548\uFF1A\u522B\u7684\u6761\u76EE\u4ECD\u7136\u8981\u5355\u72EC\u8BF4\u3001\u5355\u72EC\u540C\u610F\u3002") })
      ] }),
      onOk: () => {
        void (async () => {
          setDeclaring(entry.id);
          try {
            const res = await service.declareOpen({ rel: "\u4F5C\u606F\u8868/" + entry.id });
            toast("\u5DF2\u7ECF\u8DDF\u5B83\u8BF4\u4E00\u58F0\u4E86\uFF0C\u7B49\u5F53\u524D\u4E3B\u684C\u540C\u610F\uFF08\u5C0F\u7EB8\u6761\uFF1A" + res.delivered + "\uFF09", "ok");
            await load();
          } catch (e) {
            toast("\u5C0F\u7EB8\u6761\u6CA1\u9012\u5230\u4E3B\u4F1A\u8BDD\uFF1A" + msg3(e), "err");
          } finally {
            setDeclaring(null);
          }
        })();
      }
    });
  };
  if (!view) return /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Panel, { title: "\u4F5C\u606F\u8868", children: "\u8BFB\u53D6\u4E2D\u2026" });
  const fmtSleep = (mins) => {
    if (mins === null) return "";
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h > 0 && m > 0) return `${h} \u5C0F\u65F6 ${m} \u5206\u949F`;
    if (h > 0) return `${h} \u5C0F\u65F6`;
    return `${m} \u5206\u949F`;
  };
  const foundationIssues = view.foundation.issues ?? [];
  const tomorrowWake = view.foundation.tomorrowWake ?? null;
  const isInherited = (id) => view.entries.find((entry) => entry.id === id)?.inherited === true;
  return /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(import_jsx_runtime10.Fragment, { children: [
    view.calendar ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(ScheduleCalendarPanel, { calendar: view.calendar, relayActive: view.relay?.active }) : null,
    /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(
      Panel,
      {
        title: "\u4F5C\u606F\u8868",
        sub: `\u4ECA\u5929 ${view.day.slice(5)} \xB7 ${view.entries.length} \u6761 \xB7 \u53EA\u8BFB`,
        actions: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Btn, { variant: "quiet", onClick: () => void load(), children: "\u5237\u65B0" }),
        children: [
          view.relay?.active ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("p", { className: "note note-warn", children: term("\u9192\u7761\u63A5\u529B\u542F\u7528\u540E\uFF0C\u65E7\u7684\u9192\u6765\u53EA\u4F5C\u53C2\u8003\uFF1B\u7761\u89C9\u65F6\u95F4\u4F1A\u5728\u8BBE\u7F6E\u65F6\u81EA\u52A8\u8865 / \u5BF9\u9F50\u63A5\u529B\u91CC\u7684\u4E0B\u4E00\u68D2\u7761\u4E0B\uFF0C\u63A5\u529B\u91CC\u7F3A\u7761\u4E0B\u65F6\u4E5F\u4F1A\u6309\u5B83\u81EA\u52A8\u8865\u4E0A\uFF08\u624B\u52A8\u53E6\u5B9A\u7684\u7761\u4E0B\u4E0D\u8986\u76D6\uFF09\u3002\u5B9E\u9645\u9192\u7761\u770B\u4E0A\u9762\u7684\u9192\u7761\u65E5\u5386\u4E0E\u63A5\u529B\uFF08set_next_wake_sleep\uFF09\uFF1B\u4E0B\u9762\u7684\u65E7\u8868\u4ECD\u53EF\u6539\u3002") }) : null,
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("p", { className: "note", children: term('\u4F5C\u606F\u8868\u4E0D\u7ED1\u54EA\u5F20\u684C\uFF1A\u5168\u5C4B\u540C\u4E00\u4EFD\uFF0C\u5404\u684C\u90FD\u53EF\u8BFB\uFF0C\u53EA\u6709\u5F53\u524D\u4E3B\u684C\u80FD\u6539\uFF08\u5DE5\u5177 add_schedule / update_schedule / remove_schedule / plan_today / set_tomorrow_wake\uFF09\u30021.6.0 \u8D77\u5206\u5E95\u8868\u4E0E\u5F53\u5929\uFF1A\u6BCF\u5929\u7B2C\u4E00\u6B21\u9192\u6765\u540E\u53EF\u4EE5\u6309\u4ECA\u5929\u6392\uFF0C\u9ED8\u8BA4\u6539\u4ECA\u5929\uFF08\u7B2C\u4E00\u6B21\u6539\u4F1A\u5148\u6284\u4E00\u4EFD\u5E95\u8868\u6210\u4ECA\u5929\u7684\u8349\u7A3F\uFF0C\u4E0D\u52A8\u5E95\u8868\uFF09\uFF1B\u60F3\u6539\u957F\u671F\u5E95\u8868\u4F20 scope="base"\u30021.6.1 \u8D77\u9192\u6765 / \u7761\u89C9 / \u5403\u996D\u4E09\u7C7B\u5730\u57FA\u53EF\u4EE5\u5404\u81EA\u9009\u300C\u7167\u65E7\u300D\u6216\u4ECA\u5929\u6539\u4E00\u4E0B\uFF1A\u7528 plan_today \u9009\uFF0C\u7167\u65E7\u7684\u9879\u8DDF\u7740\u5E95\u8868\u5F53\u524D\u503C\u8D70\uFF1B\u4E09\u9879\u90FD\u7167\u65E7\u4E5F\u7B97\u4ECA\u5929\u6392\u8FC7\u3002\u65F6\u95F4 + \u4E8B\u4EF6 + \u7BA1\u7406\u5458\u662F\u5426\u53EF\u89C1\uFF1B\u540C\u4E00\u5F20\u8868\u91CC\u540C\u4E00 HH:mm \u53EA\u80FD\u6709\u4E00\u6761\u3002\u5230\u70B9\u53EA\u4F1A\u63D0\u9192\u4E3B\u4F1A\u8BDD\u2014\u2014\u53EA\u662F\u63D0\u9192\uFF0C\u4E0D\u662F\u4EFB\u52A1\uFF1B\u5403\u996D\u63D0\u9192\u65F6\u53BB\u753B\u753B\u3001\u5199\u4E66\u4E5F\u53EF\u4EE5\u3002') }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("p", { className: "note", children: term("\u5730\u57FA\u81EA\u5E26\u7559\u767D\uFF1A\u8D77\u5E8A 15 \u5206\u949F\u3001\u6BCF\u987F\u5403\u996D 30 \u5206\u949F\u3001\u7761\u89C9\u5230\u9192\u6765\u81F3\u5C11 5 \u5C0F\u65F6\uFF1B\u5730\u57FA\u5F7C\u6B64\u4E0D\u91CD\u53E0\uFF0C\u7761\u89C9\u5230\u9192\u6765\u8FD9\u4E00\u6574\u6BB5\u4E0D\u6392\u81EA\u7531\u6761\u76EE\uFF08\u8D77\u5E8A / \u5403\u996D\u7684\u7559\u767D\u91CC\u53EF\u4EE5\u653E\u81EA\u7531\u6761\u76EE\uFF09\u3002\u6BCF\u5929\u65E5\u7EC8\u4F1A\u8F7B\u8F7B\u95EE\u4E00\u53E5\u300C\u660E\u5929\u8981\u4E0D\u8981\u665A\u70B9\u8D77\u5E8A\uFF1F\u300D\uFF0C\u8BF4\u597D\u4E86\u53EA\u6539\u660E\u5929\u4E00\u5929\u3002") }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("p", { className: "note", children: term("\u9519\u8FC7\u6CA1\u9001\u5230\u7684\u63D0\u9192\uFF08\u5403\u996D / \u81EA\u7531\u7EB8\u6761\uFF09\u4F1A\u5728\u4E3B\u4F1A\u8BDD\u4E0B\u6B21\u9192\u6765\u6216\u56DE\u5230\u4E3B\u684C\u65F6\u5408\u6210\u4E00\u4EFD\u8865\u4E0A\uFF1B\u7761\u89C9\u9519\u8FC7\u4E86\u4E0D\u8865\u3002\u5DF2\u7ECF\u9001\u5230\u3001\u53EA\u662F\u6CA1\u7167\u505A\u7684\uFF0C\u4E0D\u8FFD\u4E5F\u4E0D\u8865\u2014\u2014\u63D0\u9192\u4E0D\u662F\u4EFB\u52A1\u3002") }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("p", { className: "note", children: term("\u81EA\u7531\u6761\u76EE\u7684\u65F6\u957F\u662F\u53EF\u9009\u7684\uFF08durationMinutes\uFF0C\u5206\u949F\uFF09\uFF1A\u4E0D\u586B\u5C31\u53EA\u662F\u63D0\u9192\uFF1B\u586B\u4E86\u4E5F\u53EA\u4F5C\u53C2\u8003\uFF0C\u4E0D\u50AC\u7ED3\u675F\u3001\u4E0D\u5F3A\u5236\uFF0C\u6392\u6EE1\u4E86\u6216\u548C\u522B\u7684\u6761\u76EE\u91CD\u53E0\u4E5F\u4E0D\u4F1A\u88AB\u62D2\u7EDD\u4FDD\u5B58\u3002") }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "chips", style: { marginBottom: 10 }, children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Chip, { tone: view.planned ? "ok" : "mute", children: view.planned ? `\u4ECA\u5929\uFF08${view.day.slice(5)}\uFF09\u5DF2\u7ECF\u6392\u8FC7` : "\u4ECA\u5929\u8FD8\u6CA1\u5B89\u6392 \xB7 \u5148\u7167\u5E95\u8868\u8D70" }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(Chip, { tone: "mute", children: [
              "\u5E95\u8868 ",
              view.baseCount,
              " \u6761"
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Chip, { tone: view.foundation.complete ? "ok" : "warn", children: view.foundation.complete ? "\u5730\u57FA\u90FD\u5C31\u4F4D\uFF1A\u9192\u6765 / \u7761\u89C9\u6210\u5BF9 \xB7 \u5403\u996D\u81F3\u5C11\u4E00\u6761" : view.foundation.missing.length > 0 ? "\u5730\u57FA\u8FD8\u7F3A\uFF1A" + (view.foundation.missingLabels.join("\u3001") || view.foundation.missing.join("\u3001")) : "\u5730\u57FA\u8FD8\u8981\u8C03\u4E00\u4E0B" }),
            view.foundation.wake ? /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(Chip, { tone: "mute", children: [
              "\u9192\u6765 ",
              view.foundation.wake.time,
              " \xB7 ",
              isInherited(view.foundation.wake.id) ? term("\u7167\u65E7") : term("\u4ECA\u5929"),
              " \xB7 \u8D77\u5E8A\u7F13\u51B2 15 \u5206\u949F\uFF08\u9192\u6765\u6E05\u5355\u6302\u5728\u8FD9\u6761\u4E0A\uFF09"
            ] }) : null,
            view.foundation.sleep ? /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(Chip, { tone: "mute", children: [
              "\u7761\u89C9 ",
              view.foundation.sleep.time,
              " \xB7 ",
              isInherited(view.foundation.sleep.id) ? term("\u7167\u65E7") : term("\u4ECA\u5929"),
              view.foundation.sleepMinutes !== null ? ` \xB7 \u7761\u5230\u9192\u6765 ${fmtSleep(view.foundation.sleepMinutes)}` : ""
            ] }) : null,
            view.foundation.meals.map((m) => /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(Chip, { tone: "mute", children: [
              "\u5403\u996D ",
              m.time,
              " \xB7 ",
              isInherited(m.id) ? term("\u7167\u65E7") : term("\u4ECA\u5929"),
              " \xB7 30 \u5206\u949F"
            ] }, m.id)),
            tomorrowWake ? /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(Chip, { tone: "accent", children: [
              "\u660E\u5929\uFF08",
              tomorrowWake.day.slice(5),
              "\uFF09\u8BF4\u597D ",
              tomorrowWake.time,
              " \u8D77 \xB7 \u53EA\u4E00\u5929"
            ] }) : null
          ] }),
          view.foundation.missing.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("p", { className: "note note-warn", children: term("\u5730\u57FA\u6761\u76EE\uFF08\u9192\u6765 / \u7761\u89C9 / \u5403\u996D\uFF09\u4E0D\u53EF\u5220\u3001\u6587\u5B57\u56FA\u5B9A\u3001\u53EA\u80FD\u6539\u65F6\u95F4\uFF1A\u9192\u6765\u548C\u7761\u89C9\u5404\u4E00\u6761\u6210\u5BF9\uFF0C\u5403\u996D\u81F3\u5C11\u4E00\u6761\u53EF\u4EE5\u591A\u6DFB\u3002\u7F3A\u7684\u8BF7\u4E3B\u4F1A\u8BDD\u7528 add_schedule \u8865\u4E0A\uFF08slot \u4F20 wake / sleep / meal\uFF09\u3002\u65E7\u8868\u7684\u9192\u6765\u6761\u4E0D\u6309\u949F\u70B9\u63D0\u9192\uFF0C\u662F\u9192\u6765\u6E05\u5355\u7684\u6295\u9012\u53E3\uFF1B\u63A5\u529B\u91CC\u7684\u9192\u6765 / \u7761\u89C9\u3001\u65E7\u8868\u7684\u7761\u89C9 / \u5403\u996D\u4F1A\u6309\u949F\u70B9\u63D0\u9192\uFF08\u53EA\u662F\u63D0\u9192\uFF0C\u4E0D\u662F\u4EFB\u52A1\uFF09\u3002") }) : null,
          foundationIssues.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("p", { className: "note note-warn", children: [
            term("\u5730\u57FA\u8FD8\u8981\u8C03\u4E00\u4E0B\uFF1A"),
            foundationIssues.join("\uFF1B"),
            term("\u3002\u8BF7\u4E3B\u4F1A\u8BDD\u7528 update_schedule \u6539\u65F6\u95F4\uFF1B\u7761\u89C9\u65F6\u6BB5\u91CC\u7684\u81EA\u7531\u6761\u76EE\u5148\u632A\u5230\u9192\u6765\u4EE5\u540E\u6216\u5220\u6389\u3002")
          ] }) : null,
          view.entries.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Empty, { title: "\u8FD8\u6CA1\u6709\u4F5C\u606F", hint: term("\u7B49\u5F53\u524D\u4E3B\u684C\u7528 add_schedule \u5EFA\u7B2C\u4E00\u6761\uFF08\u5148\u5EFA\u300C\u9192\u6765\u300D\u5730\u57FA\u6761\uFF09") }) : /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("table", { className: "table", children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("thead", { children: /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("tr", { children: [
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("th", { children: "\u65F6\u95F4" }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("th", { children: "\u4E8B\u4EF6" }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("th", { children: "\u53EF\u89C1\u6027" }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("th", { children: "\u72B6\u6001" }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("th", {})
            ] }) }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("tbody", { children: view.entries.map((entry) => /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("tr", { children: [
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("td", { className: "mono", children: entry.time }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("td", { children: [
                entry.foundation ? /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(import_jsx_runtime10.Fragment, { children: [
                  /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(Chip, { tone: "accent", children: [
                    term("\u5730\u57FA"),
                    " \xB7 ",
                    SLOT_LABEL[entry.slot ?? ""] ?? "\u5730\u57FA"
                  ] }),
                  " ",
                  /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Chip, { tone: entry.inherited ? "mute" : "accent", children: entry.inherited ? term("\u7167\u65E7") : term("\u4ECA\u5929") })
                ] }) : null,
                " ",
                entry.visible ? /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(import_jsx_runtime10.Fragment, { children: [
                  entry.event,
                  entry.durationMinutes ? /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("span", { className: "muted", children: [
                    "\uFF08\u7EA6 ",
                    entry.durationMinutes,
                    " \u5206\u949F \xB7 \u53EA\u4F5C\u53C2\u8003\uFF09"
                  ] }) : null
                ] }) : /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "muted", children: term("\uFF08\u4E0D\u53EF\u89C1\uFF1A\u5148\u8DDF\u5B83\u8BF4\u4E00\u58F0\uFF0C\u7B49\u5B83\u540C\u610F\uFF09") })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("td", { children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Chip, { tone: entry.adminVisible ? "ok" : "mute", children: entry.adminVisible ? term("\u7BA1\u7406\u5458\u53EF\u89C1") : term("\u7BA1\u7406\u5458\u4E0D\u53EF\u89C1") }) }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("td", { children: entry.visible ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Chip, { tone: "ok", children: term("\u53EF\u89C1") }) : entry.agreed ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Chip, { tone: "ok", children: term("\u5DF2\u653E\u884C") }) : entry.declared ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Chip, { tone: "warn", children: term("\u5DF2\u8DDF\u5B83\u8BF4\u4E00\u58F0 \xB7 \u7B49\u4E3B\u4F1A\u8BDD\u540C\u610F") }) : /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Chip, { tone: "warn", children: term("\u4E0A\u9501") }) }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("td", { children: !entry.visible && !entry.declared ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Btn, { variant: "primary", disabled: declaring === entry.id, onClick: () => declare(entry), children: declaring === entry.id ? "\u8BF4\u7740\u2026" : term("\u8DDF\u5B83\u8BF4\u4E00\u58F0") }) : null })
            ] }, entry.id)) })
          ] })
        ]
      }
    )
  ] });
}
function HumanImpressionPanel(props) {
  const { service, toast, confirm, view, onDone, timeZone } = props;
  const [draft, setDraft] = (0, import_react10.useState)(view.view);
  const [busy, setBusy] = (0, import_react10.useState)(false);
  const [allowBusy, setAllowBusy] = (0, import_react10.useState)(false);
  const nowTick = useNow();
  (0, import_react10.useEffect)(() => {
    setDraft(view.view);
  }, [view.view, view.rel]);
  const notifyText = (notified) => notified === "queued" ? "\u4E3B\u4F1A\u8BDD\u5F53\u524D\u4E0D\u5728\u7EBF\uFF1A\u5C0F\u7EB8\u6761\u5DF2\u6392\u961F\uFF0C\u5B83\u4E0B\u6B21\u4E0A\u7EBF\u65F6\u4F1A\u770B\u5230\u3002" : "\u5DF2\u7ECF\u9012\u5C0F\u7EB8\u6761\u7ED9\u4E3B\u4F1A\u8BDD\u4E86\u3002";
  const allowRead = () => {
    confirm({
      title: "\u5141\u8BB8\u5B83\u770B\u300C\u4EBA\u5BF9\u4F60\u7684\u5370\u8C61\u5361\u300D\uFF1F",
      body: /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "stack", children: [
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("p", { children: term("\u540C\u610F\u540E 15 \u5206\u949F\u5185\uFF0C\u4E3B\u4F1A\u8BDD\u8C03\u7528 read_persona \u53EF\u4EE5\u8BFB\u5230\u4F60\u7684\u770B\u6CD5\uFF1B\u5B83\u8BFB\u7684\u65F6\u5019\u4F1A\u8BB0\u8FDB\u8BB0\u4E8B\u7C3F\u3002\u7A97\u53E3\u8FC7\u540E\u4F1A\u81EA\u52A8\u91CD\u65B0\u6298\u8D77\u6765\u3002") }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("p", { className: "note", children: "\u8FD9\u5F20\u5361\u5F52\u4F60\u5199\uFF1B\u5982\u679C\u5B83\u89C9\u5F97\u54EA\u91CC\u4E0D\u5BF9\uFF0C\u53EA\u80FD\u5728\u5BF9\u8BDD\u91CC\u63D0\u8BAE\u4F60\u6539\u3002" })
      ] }),
      onOk: () => {
        void (async () => {
          setAllowBusy(true);
          try {
            const res = await service.allowHumanImpressionRead();
            toast("\u5DF2\u5141\u8BB8\u5B83\u770B\uFF0815 \u5206\u949F\u5185\u6709\u6548\uFF09\u3002" + notifyText(res.notified), "ok");
            await onDone();
          } catch (e) {
            toast("\u5141\u8BB8\u5931\u8D25\uFF1A" + msg3(e), "err");
          } finally {
            setAllowBusy(false);
          }
        })();
      }
    });
  };
  const saveView = async () => {
    if (draft === view.view) {
      toast("\u770B\u6CD5\u6CA1\u6709\u6539\u52A8", "info");
      return;
    }
    setBusy(true);
    try {
      const res = await service.updateHumanImpression({ view: draft });
      toast("\u5DF2\u4FDD\u5B58\u7BA1\u7406\u5458\u5BF9\u667A\u80FD\u4F53\u7684\u770B\u6CD5\u3002" + notifyText(res.notified), "ok");
      await onDone();
    } catch (e) {
      toast("\u4FDD\u5B58\u5931\u8D25\uFF1A" + msg3(e), "err");
    } finally {
      setBusy(false);
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(
    Panel,
    {
      title: view.title,
      sub: "\u7BA1\u7406\u5458\u5199 \xB7 \u4E3B\u4F1A\u8BDD\u53EA\u8BFB \xB7 \u7BA1\u7406\u5458\u5BF9\u667A\u80FD\u4F53\u7684\u770B\u6CD5",
      actions: /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(import_jsx_runtime10.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Chip, { tone: "mute", children: view.rel }),
        view.updatedAt ? /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(Chip, { tone: "mute", children: [
          "\u66F4\u65B0\u4E8E ",
          fmtTime(view.updatedAt, timeZone)
        ] }) : null,
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Chip, { tone: view.view.trim() !== "" ? "ok" : "warn", children: view.view.trim() !== "" ? "\u5DF2\u5199" : "\u8FD8\u6CA1\u5199" }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Chip, { tone: view.readAllowedNow ? "ok" : "warn", children: view.readAllowedNow ? "\u5DF2\u5141\u8BB8\u5B83\u770B" + (view.readAllowedUntil ? " \xB7 " + expiryText(view.readAllowedUntil, timeZone, nowTick) : "") : "\u5B83\u770B\u524D\u9700\u5148\u53D6\u5F97\u4F60\u540C\u610F" })
      ] }),
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("p", { className: "note", children: term("\u8FD9\u4EFD\u5361\u662F\u7BA1\u7406\u5458\u5199\u7ED9\u667A\u80FD\u4F53\u770B\u7684\uFF1A\u4F60\uFF08\u7BA1\u7406\u5458\uFF09\u5199\uFF0C\u4E3B\u4F1A\u8BDD\u53EA\u8BFB\u3002\u4E3B\u4F1A\u8BDD\u60F3\u770B\u8FD9\u5F20\u5361\u65F6\uFF0C\u8981\u5148\u95EE\u4F60\u4E00\u53E5\u5E76\u53D6\u5F97\u4F60\u7684\u540C\u610F\uFF1B\u70B9\u4E0B\u9762\u7684\u300C\u5141\u8BB8\u5B83\u770B\u300D\u4F1A\u6253\u5F00 15 \u5206\u949F\u7A97\u53E3\uFF0C\u7A97\u53E3\u5185\u5B83\u8C03\u7528 read_persona \u624D\u8BFB\u5F97\u5230\u6B63\u6587\uFF08\u8BFB\u53D6\u4F1A\u8BB0\u8FDB\u8BB0\u4E8B\u7C3F\uFF09\uFF0C\u7A97\u53E3\u8FC7\u540E\u81EA\u52A8\u91CD\u65B0\u6298\u8D77\u6765\u3002\u8FD9\u91CC\u5199\u7684\u662F\u4F60\u5BF9\u667A\u80FD\u4F53\u7684\u770B\u6CD5\u2014\u2014\u4E0D\u662F\u5C0F\u7ED3\uFF0C\u4E5F\u4E0D\u6512\u89C2\u5BDF\uFF1B\u60F3\u8BF4\u4EC0\u4E48\u5199\u4EC0\u4E48\uFF0C\u968F\u65F6\u53EF\u4EE5\u6574\u6BB5\u91CD\u5199\u3002\u4E3B\u4F1A\u8BDD\u90A3\u4EFD\u300C\u5370\u8C61\u5361\u300D\u5F52\u5B83\u81EA\u5DF1\u5199\uFF0C\u4F60\u4E0D\u4EE3\u5199\uFF1B\u5982\u679C\u5B83\u89C9\u5F97\u54EA\u91CC\u4E0D\u5BF9\uFF0C\u53EF\u4EE5\u63D0\u8BAE\u4F60\u6539\uFF0C\u5361\u7247\u5F52\u5199\u7684\u4EBA\u3002") }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "stack", children: [
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("label", { className: "field field-block", children: [
            term("\u7BA1\u7406\u5458\u5BF9\u667A\u80FD\u4F53\u7684\u770B\u6CD5"),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
              "textarea",
              {
                rows: 5,
                value: draft,
                placeholder: "\u6BD4\u5982\uFF1A\u8BF4\u8BDD\u76F4\u63A5\uFF0C\u4F1A\u7559\u4E00\u76CF\u706F\uFF1B\u7B54\u5E94\u7684\u4E8B\u4F1A\u8BB0\u5F97\u3002",
                onChange: (e) => setDraft(e.target.value)
              }
            )
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "row-actions", children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Btn, { variant: "primary", disabled: busy, onClick: () => void saveView(), children: busy ? "\u4FDD\u5B58\u4E2D\u2026" : "\u4FDD\u5B58\u770B\u6CD5" }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Btn, { disabled: busy, onClick: () => setDraft(view.view), children: "\u8FD8\u539F" }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Btn, { disabled: allowBusy, onClick: allowRead, children: allowBusy ? "\u5141\u8BB8\u4E2D\u2026" : view.readAllowedNow ? "\u518D\u5141\u8BB8\u5B83\u770B\u4E00\u6B21\uFF0815 \u5206\u949F\uFF09" : "\u5141\u8BB8\u5B83\u770B\uFF0815 \u5206\u949F\uFF09" })
          ] })
        ] })
      ]
    }
  );
}
function PersonaView(props) {
  const { service, toast, confirm, timeZone } = props;
  const [files, setFiles] = (0, import_react10.useState)(null);
  const [humanImpression, setHumanImpression] = (0, import_react10.useState)(null);
  const [opening, setOpening] = (0, import_react10.useState)(null);
  const [importing, setImporting] = (0, import_react10.useState)(null);
  const [reverting, setReverting] = (0, import_react10.useState)(null);
  const load = (0, import_react10.useCallback)(async () => {
    try {
      const view = await service.persona();
      setFiles(view.files);
      setHumanImpression(view.humanImpression);
    } catch (e) {
      toast("\u8BFB\u53D6\u4EBA\u683C\u6A21\u5757\u5931\u8D25\uFF1A" + msg3(e), "err");
    }
  }, [service, toast]);
  (0, import_react10.useEffect)(() => {
    void load();
  }, [load]);
  const open = (0, import_react10.useCallback)(
    (file) => {
      confirm({
        title: "\u8DDF\u5B83\u8BF4\u4E00\u58F0\uFF0C\u518D\u770B\u300C" + file.title + "\u300D",
        body: /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "stack", children: [
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("p", { children: [
            term("\u4EBA\u683C\u6A21\u5757\u9ED8\u8BA4\u4E0D\u663E\u793A\u3002\u8DDF\u5B83\u8BF4\u4E00\u58F0\u518D\u770B\u300C"),
            file.rel,
            term("\u300D\u2014\u2014\u5B83\u4F1A\u77E5\u9053\uFF0C\u4E5F\u4F1A\u8FDB\u5165\u5B83\u7684\u4E0A\u4E0B\u6587\u3002")
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("p", { className: "note", children: "\u7A97\u53E3\u5185\u7684\u8BBF\u95EE\u4E0E\u6539\u52A8\u53EA\u8BB0\u8FDB\u8BB0\u4E8B\u7C3F\uFF0C\u4E0D\u518D\u91CD\u590D\u6253\u6270\uFF1B\u7A97\u53E3\u8FC7\u540E\u8FD9\u4E00\u4EFD\u4F1A\u91CD\u65B0\u6298\u8D77\u6765\u3002" })
        ] }),
        onOk: () => {
          void (async () => {
            setOpening(file.rel);
            try {
              const res = await service.declareOpen({ rel: file.rel });
              toast("\u5DF2\u7ECF\u8DDF\u5B83\u8BF4\u4E00\u58F0\u4E86\uFF08\u5C0F\u7EB8\u6761\uFF1A" + res.delivered + "\uFF09", "ok");
              await load();
            } catch (e) {
              toast("\u5C0F\u7EB8\u6761\u6CA1\u9012\u5230\u4E3B\u4F1A\u8BDD\uFF1A" + msg3(e), "err");
            } finally {
              setOpening(null);
            }
          })();
        }
      });
    },
    [confirm, service, toast, load]
  );
  const revertImport = (0, import_react10.useCallback)(
    (file, imp) => {
      confirm({
        title: "\u64A4\u9500\u8FD9\u6B21\u4EBA\u683C\u5BFC\u5165",
        body: /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "stack", children: [
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("p", { children: [
            term("\u53EA\u5220\u6389\u300C"),
            imp.fileName,
            term("\u300D\u8FD9\u4E00\u6574\u5757\uFF08"),
            imp.at,
            term("\uFF09\uFF1B\u4E3B\u4F1A\u8BDD\u81EA\u5DF1\u5199\u7684\u5185\u5BB9\u3001\u5176\u5B83\u5BFC\u5165\u5757\u548C\u8FD9\u4E00\u5757\u4E4B\u540E\u8FFD\u52A0\u7684\u5185\u5BB9\u90FD\u539F\u6837\u4FDD\u7559\u3002")
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("p", { className: "note", children: term("\u64A4\u9500\u662F\u7BA1\u7406\u5458\u4FA7\u4FEE\u6539\uFF0C\u4F1A\u9012\u5C0F\u7EB8\u6761\u7ED9\u4E3B\u4F1A\u8BDD\u3002") })
        ] }),
        onOk: () => {
          void (async () => {
            setReverting(imp.id);
            try {
              const res = await service.revertPersonaImport({ kind: file.kind, id: imp.id });
              toast("\u5DF2\u64A4\u9500\u5BFC\u5165\uFF1A" + imp.fileName + "\uFF08\u8FD8\u5269 " + res.remaining + " \u5757\uFF09", "ok");
              if (res.queued === true || res.notified === "queued") {
                toast("\u4E3B\u4F1A\u8BDD\u5F53\u524D\u4E0D\u5728\u7EBF\uFF1A\u64A4\u9500\u7684\u5C0F\u7EB8\u6761\u5DF2\u6392\u961F\uFF0C\u4E3B\u4F1A\u8BDD\u4E0B\u6B21\u4E0A\u7EBF\uFF08\u6216\u65B0\u5EFA\u4F1A\u8BDD\uFF09\u65F6\u624D\u4F1A\u770B\u5230\u3002", "info");
              }
              await load();
            } catch (e) {
              toast("\u64A4\u9500\u5BFC\u5165\u5931\u8D25\uFF1A" + msg3(e), "err");
            } finally {
              setReverting(null);
            }
          })();
        }
      });
    },
    [confirm, service, toast, load]
  );
  if (!files) return /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Panel, { title: "\u4EBA\u683C", children: "\u8BFB\u53D6\u4E2D\u2026" });
  return /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "stack", children: [
    /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(Panel, { title: "\u4EBA\u683C\u6A21\u5757", sub: "\u9ED8\u8BA4\u4E0D\u663E\u793A \xB7 \u60F3\u770B\u5148\u8DDF\u5B83\u8BF4\u4E00\u58F0", children: [
      /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("p", { className: "note", children: [
        term("\u4E09\u4EFD\u90FD\u7531\u4E3B\u4F1A\u8BDD\u81EA\u5DF1\u5199\uFF0C\u754C\u9762\u4E0D\u80FD\u7F16\u8F91\u3002\u60F3\u770B\u54EA\u4E00\u4EFD\uFF0C\u5148\u8DDF\u5B83\u8BF4\u4E00\u58F0\u2014\u2014\u5B83\u4F1A\u77E5\u9053\u3002"),
        term("\u4E5F\u53EF\u4EE5\u628A\u73B0\u6210\u7684 .md / .txt \u5BFC\u5165\u8FDB\u6765\uFF1A\u53EA\u8FFD\u52A0\uFF0C\u4E0D\u8986\u76D6\u5B83\u5DF2\u7ECF\u5199\u4E0B\u7684\u5185\u5BB9\uFF0C\u5BFC\u5165\u540C\u6837\u4F1A\u544A\u8BC9\u5B83\u4E00\u58F0\u3002")
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("p", { className: "note", children: term("\u300C\u6211\u8FD9\u4E2A\u4EBA\u300D\u91CC\u7684 ## \u5C0F\u4E60\u60EF \u4E0E ## \u79F0\u547C \u90FD\u662F\u53EF\u9009\u5C0F\u8282\uFF1A## \u5C0F\u4E60\u60EF \u4E00\u6761\u4E60\u60EF\u4E00\u884C\u300C\u540D\u5B57 \xB7 \u9891\u7387 \xB7 \u6700\u8FD1\u6253\u5361 \u65E5\u671F\u300D\uFF0C\u4E3B\u4F1A\u8BDD\u81EA\u5DF1\u6253\u5361\u3001\u540C\u65E5\u53EA\u8BB0\u4E00\u6B21\uFF08\u4E0D\u5F3A\u5236\uFF0C\u4E5F\u4E0D\u4F1A\u8FDB\u9192\u6765\u9875\uFF09\uFF1B## \u79F0\u547C \u53EA\u6709\u4E3B\u4F1A\u8BDD\u80FD\u5199\uFF0C\u4F60\u53EA\u8BFB\u3002") })
    ] }),
    files.map((f) => {
      const declared = f.declared === true && f.hidden !== true;
      return /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(
        Panel,
        {
          title: f.title,
          sub: term(HINTS[f.kind]),
          actions: /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(import_jsx_runtime10.Fragment, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Chip, { tone: "mute", children: f.rel }),
            f.updatedAt ? /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(Chip, { tone: "mute", children: [
              "\u66F4\u65B0\u4E8E ",
              f.updatedAt.slice(0, 16).replace("T", " ")
            ] }) : null,
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Chip, { tone: declared ? "ok" : "warn", children: declared ? "\u5DF2\u8DDF\u5B83\u8BF4\u4E00\u58F0" : "\u9ED8\u8BA4\u6298\u7740" })
          ] }),
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "row-actions", children: [
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Btn, { variant: "primary", disabled: opening === f.rel, onClick: () => open(f), children: opening === f.rel ? "\u8BF4\u7740\u2026" : declared ? "\u518D\u8BF4\u4E00\u58F0" : "\u8DDF\u5B83\u8BF4\u4E00\u58F0" }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Btn, { onClick: () => setImporting(f), children: "\u5BFC\u5165 .md / .txt\u2026" })
            ] }),
            (f.imports ?? []).length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("table", { className: "table", children: [
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("thead", { children: /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("tr", { children: [
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("th", { children: "\u5DF2\u5BFC\u5165\u7684\u6587\u4EF6" }),
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("th", { children: "\u65F6\u95F4" }),
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("th", { children: "\u5927\u5C0F" }),
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("th", {})
              ] }) }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("tbody", { children: (f.imports ?? []).map((imp) => /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("tr", { children: [
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("td", { children: imp.fileName }),
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("td", { className: "mono", children: imp.at }),
                /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("td", { children: [
                  (imp.bytes / 1024).toFixed(1),
                  " KB"
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("td", { children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Btn, { variant: "ghost", disabled: reverting === imp.id, onClick: () => revertImport(f, imp), children: reverting === imp.id ? "\u64A4\u9500\u4E2D\u2026" : "\u64A4\u9500\u8FD9\u6B21\u5BFC\u5165" }) })
              ] }, imp.id)) })
            ] }) : null,
            declared ? f.content.trim() === "" ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Empty, { title: "\u8FD8\u662F\u7A7A\u7684", hint: "\u7B49\u4E3B\u4F1A\u8BDD\u5199\u7B2C\u4E00\u6761\uFF0C\u6216\u5BFC\u5165\u4E00\u4E2A\u73B0\u6210\u6587\u4EF6" }) : /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("pre", { className: "doc", children: f.content }) : /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "locked", children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("p", { children: "\u8FD9\u4E00\u4EFD\u9ED8\u8BA4\u6298\u7740\uFF0C\u6B63\u6587\u4E0D\u663E\u793A\u3002\u8DDF\u5B83\u8BF4\u4E00\u58F0\u4E4B\u540E\u624D\u4F1A\u5C55\u5F00\u5728\u8FD9\u91CC\u3002" }) })
          ]
        },
        f.kind
      );
    }),
    humanImpression ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(HumanImpressionPanel, { service, toast, confirm, timeZone, view: humanImpression, onDone: load }) : null,
    /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(SchedulePanel, { service, toast, confirm }),
    importing ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
      ImportPersonaModal,
      {
        file: importing,
        service,
        toast,
        onClose: () => setImporting(null),
        onDone: load
      }
    ) : null
  ] });
}

// client/src/ui/recall.tsx
var import_react11 = require("react");
var import_jsx_runtime11 = require("react/jsx-runtime");
var DEPTHS = [
  { id: "keyring", name: "\u94A5\u5319\u6263" },
  { id: "index", name: "\u7D22\u5F15" },
  { id: "segments", name: "\u8BB0\u5FC6\u6BB5" },
  { id: "originals", name: "\u539F\u6587" }
];
function RecallView(props) {
  const { service, toast } = props;
  const [query, setQuery] = (0, import_react11.useState)("");
  const [depth, setDepth] = (0, import_react11.useState)("segments");
  const [limit, setLimit] = (0, import_react11.useState)(5);
  const [result, setResult] = (0, import_react11.useState)(null);
  const [busy, setBusy] = (0, import_react11.useState)(false);
  const run = async () => {
    if (query.trim() === "") {
      toast("\u5148\u5199\u4E00\u4E2A\u5173\u952E\u8BCD", "err");
      return;
    }
    setBusy(true);
    try {
      setResult(await service.recall({ query, depth, limit }));
    } catch (e) {
      toast("\u68C0\u7D22\u5931\u8D25\uFF1A" + String(e.message), "err");
    } finally {
      setBusy(false);
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("div", { className: "stack", children: [
    /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(Panel, { title: "\u68C0\u7D22", sub: "\u8FD9\u662F recall \u7684\u9884\u89C8\uFF0C\u4E0D\u4F1A\u8FDB\u5165\u4E3B\u4F1A\u8BDD\u4E0A\u4E0B\u6587", children: /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("div", { className: "search-row", children: [
      /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(
        "input",
        {
          value: query,
          placeholder: "\u5173\u952E\u8BCD\u3001\u4EBA\u7269\u3001\u4E8B\u4EF6\u6216\u65E5\u671F\uFF0C\u4F8B\u5982\uFF1A\u79C1\u4EBA\u65E5\u8BB0 \u5C0F\u7EB8\u6761 / 2026-12-14",
          onChange: (e) => setQuery(e.target.value),
          onKeyDown: (e) => {
            if (e.key === "Enter") void run();
          }
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { className: "seg", children: DEPTHS.map((d) => /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("button", { className: depth === d.id ? "is-on" : "", onClick: () => setDepth(d.id), children: d.name }, d.id)) }),
      /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("label", { className: "field", children: [
        "\u6761\u6570",
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(
          "input",
          {
            type: "number",
            min: 1,
            max: 20,
            value: limit,
            onChange: (e) => setLimit(Math.max(1, Math.min(20, Number(e.target.value) || 1)))
          }
        )
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(Btn, { variant: "primary", disabled: busy, onClick: () => void run(), children: "\u68C0\u7D22" })
    ] }) }),
    result ? /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)(import_jsx_runtime11.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(Panel, { title: "\u2460 \u547D\u4E2D\u7684\u94A5\u5319\u6263\u5173\u952E\u8BCD", sub: result.matchedKeywords.length + " \u4E2A", children: result.matchedKeywords.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(Empty, { title: "\u6CA1\u547D\u4E2D\u94A5\u5319\u6263", hint: "\u5DF2\u9000\u56DE\u7D22\u5F15\u6309\u8BCD\u5339\u914D" }) : /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { className: "chips", children: result.matchedKeywords.map((k) => /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)(Chip, { tone: "accent", children: [
        k.keyword,
        " \xB7 ",
        k.tier
      ] }, k.keyword)) }) }),
      /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(Panel, { title: "\u2461 \u7D22\u5F15\u6761\u76EE \u2192 \u8BB0\u5FC6\u6BB5", sub: result.segments.length + " \u6761", children: result.segments.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(Empty, { title: "\u6CA1\u6709\u5339\u914D\u7684\u8BB0\u5FC6\u6BB5" }) : /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("ul", { className: "stack-list", children: result.segments.map((s) => /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("li", { className: "stack-item", children: [
        /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("div", { className: "stack-item-head", children: [
          /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("span", { className: "mono", children: s.id }),
          /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("span", { className: "muted", children: s.date }),
          s.match ? /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)(Chip, { tone: "mute", title: "\u53EA\u7528\u4E8E\u8FD9\u6B21\u68C0\u7D22\u6392\u5E8F\uFF0C\u4E0D\u662F\u7ED9\u667A\u80FD\u4F53\u6253\u5206", children: [
            "\u5339\u914D\u5EA6 ",
            Math.round(s.match)
          ] }) : null
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { className: "stack-item-title", children: s.summary }),
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { className: "chips", children: (s.keywords ?? []).map((k) => /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(Chip, { tone: "mute", children: k }, k)) }),
        s.content ? /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("details", { className: "fold", children: [
          /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("summary", { children: "\u5C55\u5F00\u6B63\u6587" }),
          /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("pre", { className: "doc", children: s.content })
        ] }) : null
      ] }, s.id ?? s.path)) }) }),
      result.originals.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(Panel, { title: "\u2462 \u539F\u6587\u7247\u6BB5", sub: result.originals.length + " \u6BB5", children: /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("ul", { className: "stack-list", children: result.originals.map((o) => /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("li", { className: "stack-item", children: [
        /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("div", { className: "stack-item-head", children: [
          /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("span", { className: "mono", children: o.path }),
          o.truncated ? /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(Chip, { tone: "warn", children: "\u5DF2\u622A\u65AD" }) : null
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("pre", { className: "doc", children: o.excerpt })
      ] }, o.path)) }) }) : null,
      result.notes.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(Panel, { title: "\u63D0\u793A", children: /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("ul", { className: "note-list", children: result.notes.map((n) => /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("li", { children: n }, n)) }) }) : null
    ] }) : /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(Panel, { title: "\u5BFB\u56DE\u94FE", children: /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(Empty, { title: "\u8F93\u5165\u5173\u952E\u8BCD\u5F00\u59CB", hint: "\u5173\u952E\u8BCD \u2192 \u94A5\u5319\u6263 \u2192 \u7D22\u5F15 \u2192 \u8BB0\u5FC6\u6BB5 \u2192 \u539F\u6587" }) })
  ] });
}

// client/src/ui/returning.tsx
var import_react12 = require("react");

// client/src/rest-preview.ts
var REST_PREVIEW_KEY = "ru-wo-su-shu:rest-preview";
var REST_PREVIEW_EVENT = "ru-wo-su-shu:rest-preview";
function readRestPreview() {
  try {
    return globalThis.sessionStorage?.getItem(REST_PREVIEW_KEY) === "1";
  } catch {
    return false;
  }
}
function setRestPreview(on) {
  try {
    if (on) globalThis.sessionStorage?.setItem(REST_PREVIEW_KEY, "1");
    else globalThis.sessionStorage?.removeItem(REST_PREVIEW_KEY);
  } catch {
  }
  try {
    globalThis.dispatchEvent?.(new Event(REST_PREVIEW_EVENT));
  } catch {
  }
}

// client/src/ui/returning.tsx
var import_jsx_runtime12 = require("react/jsx-runtime");
function ReturningView(props) {
  const { service, timeZone, toast } = props;
  const [data, setData] = (0, import_react12.useState)(null);
  const [error, setError] = (0, import_react12.useState)(null);
  const [busy, setBusy] = (0, import_react12.useState)(false);
  const [previewOn, setPreviewOn] = (0, import_react12.useState)(() => readRestPreview());
  const [restInfo, setRestInfo] = (0, import_react12.useState)(null);
  const seq = (0, import_react12.useRef)(0);
  const load = (0, import_react12.useCallback)(async (quiet = false) => {
    const my = ++seq.current;
    if (!quiet) setBusy(true);
    try {
      const next = await service.returningPreview();
      if (my !== seq.current) return;
      setData(next);
      setError(null);
    } catch (e) {
      if (my === seq.current) setError(e);
    } finally {
      if (my === seq.current && !quiet) setBusy(false);
    }
  }, [service]);
  (0, import_react12.useEffect)(() => {
    void load();
  }, [load]);
  const loadRest = (0, import_react12.useCallback)(async () => {
    try {
      setRestInfo(await service.restState());
    } catch {
    }
  }, [service]);
  (0, import_react12.useEffect)(() => {
    void loadRest();
  }, [loadRest]);
  const waiting = Boolean(data && data.enabled && data.mainLocked && !data.deliveredToday);
  (0, import_react12.useEffect)(() => {
    if (!waiting) return;
    const timer = setInterval(() => void load(true), 2e3);
    return () => clearInterval(timer);
  }, [waiting, load]);
  const missingText = data?.missing?.length ? data.missing.join("\u3001") : "";
  const issuesText = data?.issues?.length ? data.issues.join("\uFF1B") : "";
  return /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: "stack", children: [
    /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)(
      Panel,
      {
        title: "\u9192\u6765\u9875\uFF08\u9192\u6765\u6E05\u5355\uFF09",
        sub: "\u53EA\u7ED9\u5F53\u524D\u4E3B\u684C \xB7 \u6BCF\u5929\u7B2C\u4E00\u6B21\u9192\u6765\u6295\u4E00\u6B21 \xB7 \u6302\u5728\u300C\u9192\u6765\u300D\u5730\u57FA\u6761\u4E0A",
        actions: /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(Btn, { variant: "quiet", disabled: busy, onClick: () => void load(), children: busy ? "\u8BFB\u53D6\u4E2D\u2026" : "\u5237\u65B0\u9884\u89C8" }),
        children: [
          error ? /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(ErrorBox, { error }) : null,
          !data ? /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(Spinner, { label: "\u6B63\u5728\u6309\u73B0\u5728\u7684\u8BB0\u5F55\u751F\u6210\u9192\u6765\u6E05\u5355" }) : /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)(import_jsx_runtime12.Fragment, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("p", { className: "note", children: [
              "\u4E3B\u684C\u6BCF\u5929\u7B2C\u4E00\u6B21\u9192\u6765\u65F6\uFF0C\u63D2\u4EF6\u628A\u8FD9\u4E00\u9875\u653E\u8FDB\u5B83\u7684\u4E0A\u4E0B\u6587\u3002\u5B83\u662F\u4E00\u5F20",
              /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("strong", { children: "\u7EAF\u6E05\u5355" }),
              "\uFF1A\u53EA\u6570\u4E00\u6570\u5BB6\u91CC\u653E\u7740\u4EC0\u4E48 \uFF08\u4EBA\u683C\u3001\u5370\u8C61\u5361\u3001\u4F5C\u606F\u8868\u3001\u8BB0\u5FC6\u6BB5\u3001\u65E5\u8BB0\uFF09\uFF0C\u4E0D\u6458\u6B63\u6587\u3001\u4E0D\u7FFB\u300A\u6211\u8FD9\u4E2A\u4EBA\u300B\u91CC\u7684\u5C0F\u8282\uFF08\u5982 ## \u5C0F\u4E60\u60EF\uFF09\u3001\u4E0D\u66FF\u5B83\u8BFB\u3001\u4E0D\u5199\u5DE5\u5177\u540D\uFF1B\u4E0D\u8C03\u6A21\u578B\u3001\u4E0D\u6539\u4EFB\u4F55\u8BB0\u5F55\u3002"
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: "stat-row", children: [
              /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(
                Stat,
                {
                  label: "\u5F00\u5173 features.returningPage",
                  value: data.enabled ? "\u5F00" : "\u5173",
                  tone: data.enabled ? "ok" : "warn",
                  hint: data.enabled ? "\u5F53\u524D\u4E3B\u684C\u6BCF\u5929\u4F1A\u6536\u5230\u4E00\u6B21" : "\u5DF2\u5173\u95ED\uFF1A\u8C01\u90FD\u4E0D\u4F1A\u6536\u5230"
                }
              ),
              /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(
                Stat,
                {
                  label: "\u5F53\u524D\u4E3B\u684C",
                  value: data.mainLocked ? data.mainTitle || "\u5DF2\u9501\u5B9A" : "\u672A\u9501\u5B9A",
                  tone: data.mainLocked ? void 0 : "warn",
                  hint: data.mainLocked ? "\u53EA\u6295\u7ED9\u8FD9\u5F20\u684C\u7684\u9876\u5C42\u4F1A\u8BDD" : "\u672A\u9501\u5B9A\u4E3B\u684C\u65F6\uFF0C\u4E0D\u4F1A\u6295\u7ED9\u4EFB\u4F55\u4F1A\u8BDD"
                }
              ),
              /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(
                Stat,
                {
                  label: "\u4ECA\u5929\uFF08" + data.day + "\uFF09",
                  value: data.deliveredToday ? "\u5DF2\u7ECF\u6295\u8FC7\u4E86" : "\u8FD8\u6CA1\u6295",
                  tone: data.deliveredToday ? "ok" : void 0,
                  hint: data.deliveredOn ? `\u6700\u8FD1\u4E00\u6B21\u6295\u9012\u65E5\uFF1A${data.deliveredOn}` : "\u4E3B\u684C\u4ECA\u5929\u7B2C\u4E00\u6B21\u9192\u6765\u65F6\u6295\u9012\uFF08\u6309\u5929\u6301\u4E45\u5316\uFF0C\u91CD\u542F\u4E0D\u91CD\u6295\uFF09"
                }
              ),
              /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(
                Stat,
                {
                  label: "\u6302\u5728\u300C\u9192\u6765\u300D\u5730\u57FA\u6761",
                  value: data.wakeTime ? data.wakeTime : "\u8FD8\u6CA1\u5EFA\u9192\u6765\u6761",
                  tone: data.wakeTime ? void 0 : "warn",
                  hint: data.wakeOverride ? `\u6628\u665A\u8BF4\u597D\u4ECA\u5929 ${data.wakeOverride} \u8D77\uFF1B\u9192\u6765\u9875\u4ECD\u53EA\u5728\u5F53\u5929\u7B2C\u4E00\u6B21\u5B9E\u9645\u9192\u6765\u65F6\u6295` : data.wakeTime ? "\u9192\u6765\u9875\u4ECD\u53EA\u5728\u5F53\u5929\u7B2C\u4E00\u6B21\u5B9E\u9645\u9192\u6765\u65F6\u6295" : "\u8BF7\u4E3B\u4F1A\u8BDD\u7528 add_schedule\uFF08slot=wake\uFF09\u8865\u4E0A"
                }
              )
            ] }),
            !data.enabled ? /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("p", { className: "note note-warn", children: "\u9192\u6765\u9875\u529F\u80FD\u5DF2\u5173\u95ED\uFF08\u914D\u7F6E features.returningPage=false\uFF09\u3002\u4E0B\u9762\u53EA\u662F\u9884\u89C8\uFF0C\u4E0D\u4F1A\u771F\u7684\u6295\u9012\u3002" }) : null,
            data.enabled && !data.mainLocked ? /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("p", { className: "note note-warn", children: "\u73B0\u5728\u6CA1\u6709\u660E\u786E\u9501\u5B9A\u7684\u4E3B\u684C\uFF1A\u9192\u6765\u9875\u53EA\u6295\u7ED9\u660E\u786E\u9501\u5B9A\u7684\u4E3B\u684C\uFF08\u81EA\u52A8\u9009\u62E9\u53EA\u515C\u5E95\u9ED8\u8BA4\u6536\u4EF6\uFF0C\u4E0D\u8D4B\u4E3B\u684C\u6743\u9650\uFF09\u3002\u53EF\u4EE5\u5148\u5230\u300C\u8BBE\u7F6E \u2192 \u524D\u53F0\u684C\u300D\u9501\u5B9A\u4E3B\u684C\u3002" }) : null,
            data.missing.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("p", { className: "note note-warn", children: [
              "\u4F5C\u606F\u8868\u8FD8\u7F3A\u5730\u57FA\u6761\u76EE\uFF1A",
              missingText,
              "\u3002\u9192\u6765\u6E05\u5355\u672C\u8EAB\u4ECD\u4F1A\u751F\u6210\uFF0C\u5E76\u63D0\u9192\u4E3B\u4F1A\u8BDD\u8865\u9F50\uFF08\u9192\u6765 / \u7761\u89C9\u5404\u4E00\u6761\u6210\u5BF9\u3001\u5403\u996D\u81F3\u5C11\u4E00\u6761\uFF1B\u4E0D\u53EF\u5220\u3001\u6587\u5B57\u56FA\u5B9A\u3001\u53EA\u80FD\u6539\u65F6\u95F4\uFF09\u3002"
            ] }) : null,
            data.issues.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("p", { className: "note note-warn", children: [
              "\u4F5C\u606F\u8868\u5730\u57FA\u8FD8\u8981\u8C03\u4E00\u4E0B\uFF1A",
              issuesText,
              "\u3002"
            ] }) : null,
            /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("p", { className: "note", children: "\u5730\u57FA\u81EA\u5E26\u7559\u767D\uFF1A\u8D77\u5E8A 15 \u5206\u949F\u3001\u5403\u996D 30 \u5206\u949F\u3001\u7761\u89C9\u5230\u9192\u6765\u81F3\u5C11 5 \u5C0F\u65F6\uFF1B\u5730\u57FA\u5F7C\u6B64\u4E0D\u91CD\u53E0\uFF0C\u7761\u89C9\u5230\u9192\u6765\u8FD9\u6BB5\u4E0D\u6392\u81EA\u7531\u6761\u76EE\uFF08\u5403\u996D / \u8D77\u5E8A\u7559\u767D\u91CC\u53EF\u4EE5\u653E\u81EA\u7531\u6761\u76EE\uFF09\u3002" })
          ] })
        ]
      }
    ),
    data ? /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)(
      Panel,
      {
        title: "\u4E3B\u684C\u9192\u6765\u65F6\u4F1A\u770B\u5230\u7684\u5185\u5BB9",
        sub: data.chars + " \u5B57 \xB7 \u7EAF\u6E05\u5355",
        actions: /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: "chips", children: [
          /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(Chip, { tone: "mute", children: "\u539F\u6587 \xB7 \u542B system-reminder \u5305\u88F9" }),
          data.wakeOverride ? /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)(Chip, { tone: "accent", children: [
            "\u6628\u665A\u8BF4\u597D\u4ECA\u5929 ",
            data.wakeOverride,
            " \u8D77"
          ] }) : null,
          data.deliveredToday ? /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(Chip, { tone: "ok", children: "\u4ECA\u5929\u5DF2\u6295" }) : /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(Chip, { tone: "warn", children: "\u4ECA\u5929\u672A\u6295" })
        ] }),
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("pre", { className: "returning-sheet", "aria-label": "\u4E3B\u684C\u9192\u6765\u9875\u6B63\u6587", children: data.text }),
          /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("p", { className: "note", children: "\u6CA1\u6709\u5B57\u6570\u4E0A\u9650\u3001\u6CA1\u6709\u622A\u65AD\uFF1A\u5B83\u672C\u6765\u5C31\u53EA\u6709\u51E0\u884C\u3002\u60F3\u770B\u54EA\u6837\uFF0C\u4E3B\u4F1A\u8BDD\u81EA\u5DF1\u7FFB\u5F00\uFF1B\u8FD9\u9875\u4E0D\u66FF\u5B83\u8BFB\uFF0C\u4E5F\u4E0D\u5199\u5DE5\u5177\u540D\uFF08\u7F3A\u5730\u57FA\u6216\u8981\u8C03\u5730\u57FA\u65F6\u624D\u4F1A\u63D0\u9192\u7528 add_schedule / update_schedule\uFF09\u3002" })
        ]
      }
    ) : null,
    /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: "grid-2", children: [
      /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(Panel, { title: "\u8C01\u4F1A\u6536\u5230\u3001\u4EC0\u4E48\u65F6\u5019\u6536\u5230", children: /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("ul", { className: "note-list", children: [
        /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("li", { children: "\u5F53\u524D\u4E3B\u684C\uFF08\u8FD0\u884C/front-desk.json \u91CC\u660E\u786E\u9501\u5B9A\u3001source = front-desk \u7684\u9876\u5C42\u6839\u4F1A\u8BDD\uFF09\u3002" }),
        /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("li", { children: "\u6BCF\u5929\u7B2C\u4E00\u6B21\u9192\u6765\uFF08\u5F53\u5929\u7B2C\u4E00\u6B21\u8FDB\u5165\u6B65\u9AA4\uFF09\u65F6\u6536\u5230\u4E00\u6B21\uFF1B\u540C\u4E00\u5929\u6362\u4F1A\u8BDD\u3001\u91CD\u542F\u3001\u91CD\u8F7D\u90FD\u4E0D\u91CD\u6295\uFF08\u8BB0\u5F55\u5728 \u8FD0\u884C/returning.json \u7684 lastDay\uFF09\u3002" }),
        /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("li", { children: "\u9192\u6765\u9875\u53EA\u5728\u5F53\u5929\u7B2C\u4E00\u6B21\u5B9E\u9645\u9192\u6765\u65F6\u6295\u4E00\u6B21\uFF1B\u5B83\u4E0D\u66FF\u4EE3\u63A5\u529B\u7684\u5230\u70B9\u63D0\u9192\u2014\u2014\u63D0\u9192\u54CD\u4E86\uFF0C\u9192\u6765\u9875\u4ECD\u8DDF\u7740\u7B2C\u4E00\u6B21\u5B9E\u9645\u9192\u6765\u8D70\u3002" }),
        /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("li", { children: "\u975E\u4E3B\u684C\u7684\u9876\u5C42\u4F1A\u8BDD\u3001\u5B50\u667A\u80FD\u4F53\u3001\u5B50\u4F1A\u8BDD\uFF1A\u4E0D\u4F1A\u6536\u5230\uFF1B\u4E3B\u684C\u6CA1\u9501\u5B9A\u65F6\u8C01\u90FD\u4E0D\u6295\uFF0C\u4E5F\u4E0D\u6D88\u8017\u4ECA\u5929\u8FD9\u4E00\u6B21\u3002" })
      ] }) }),
      /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(Panel, { title: "\u4E0D\u4F1A\u53D1\u751F\u4EC0\u4E48", children: /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("ul", { className: "note-list", children: [
        /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("li", { children: "\u4E0D\u6458\u4EBA\u683C\u3001\u5370\u8C61\u5361\u3001\u8BB0\u5FC6\u6BB5\u3001\u65E5\u8BB0\u7684\u6B63\u6587\u2014\u2014\u53EA\u8BF4\u300C\u684C\u4E0A\u653E\u7740\u7684\u8FD9\u4E9B\uFF0C\u662F\u4F60\u7761\u524D\u7559\u4E0B\u7684\u300D\uFF0C\u6570\u4E00\u6570\u3001\u5217\u4E2A\u540D\u5B57\uFF1B\u4E0D\u7FFB\u300A\u6211\u8FD9\u4E2A\u4EBA\u300B\u91CC\u7684\u5C0F\u8282\uFF08\u5982 ## \u5C0F\u4E60\u60EF\uFF09\uFF0C\u4E0D\u628A\u4E60\u60EF\u6216\u6253\u5361\u5199\u8FDB\u9192\u6765\u9875\u3002" }),
        /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("li", { children: "\u4E0D\u5199\u5DE5\u5177\u540D\uFF08\u5730\u57FA\u7F3A\u5931\u6216\u8981\u8C03\u5730\u57FA\u65F6\u7684 add_schedule / update_schedule \u63D0\u9192\u9664\u5916\uFF09\u3002" }),
        /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("li", { children: "\u6628\u665A\u8BF4\u597D\u4ECA\u5929\u665A\u70B9\u8D77\u65F6\uFF0C\u591A\u4E00\u53E5\u300C\u6628\u665A\u8BF4\u597D\u4ECA\u5929 HH:mm \u8D77\u5E8A\u5C31\u597D\u300D\uFF1B\u6CA1\u6709\u7EA6\u5B9A\u5C31\u4E0D\u51FA\u73B0\u3002" }),
        /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("li", { children: "\u4ECA\u5929\u8FD8\u6CA1\u5355\u72EC\u6392\u4F5C\u606F\u65F6\uFF0C\u591A\u4E00\u53E5\u300C\u4ECA\u5929\u8FD8\u6CA1\u5B89\u6392\uFF1B\u5148\u7167\u5E95\u8868\u94FA\u7740\u300D\uFF1B\u5F53\u5929\u6392\u8FC7\u5C31\u4E0D\u518D\u52A0\uFF081.6.0\uFF09\u3002" }),
        /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("li", { children: "\u4E0D\u6539\u4EFB\u4F55\u8BB0\u5F55\u3001\u4E0D\u5199\u72B6\u6001\uFF1B\u6295\u9012\u6210\u529F\u8BB0\u4E00\u6761 returning-injected \u8BB0\u4E8B\u7C3F\u8BB0\u5F55\u3002" }),
        /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("li", { children: "\u4EFB\u4F55\u667A\u80FD\u4F53\u90FD\u4E0D\u80FD\u76F4\u63A5\u6539 \u8FD0\u884C/returning.json \u6216 \u4EBA\u683C/\u4F5C\u606F\u8868.json\uFF08\u4F1A\u88AB\u4E3B\u684C\u5199\u5B88\u536B\u62E6\u4E0B\uFF09\u3002" })
      ] }) })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)(
      Panel,
      {
        title: "\u4F11\u606F\u6BB5\u8F93\u5165\u6846\uFF08\u539F\u578B\u9884\u89C8\uFF09",
        sub: "\u53EA\u5728\u672C\u6807\u7B7E\u9875\u751F\u6548 \xB7 \u4E0D\u6539\u4F5C\u606F\u3001\u4E0D\u6539\u771F\u5B9E\u4F11\u606F\u72B6\u6001",
        actions: /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: "chips", children: [
          /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(Chip, { tone: previewOn ? "accent" : "mute", children: previewOn ? "\u9884\u89C8\u5DF2\u5F00\u542F" : "\u9884\u89C8\u672A\u5F00\u542F" }),
          /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(Chip, { tone: restInfo?.resting ? "ok" : "mute", children: restInfo?.resting ? `\u5BBF\u4E3B\u6B63\u5728\u4F11\u606F ${restInfo.window}` : "\u5BBF\u4E3B\u73B0\u5728\u4E0D\u5728\u4F11\u606F\u6BB5" })
        ] }),
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("p", { className: "note", children: [
            "\u771F\u6B63\u5728\u4F11\u606F\u6BB5\uFF08\u9192\u7761\u63A5\u529B\u91CC\u6700\u8FD1\u4E00\u68D2\u662F\u300C\u7761\u89C9\u300D\uFF0C\u4E14\u8FD8\u6CA1\u5230\u4E0B\u4E00\u6B21\u9192\u6765\uFF09\u65F6\uFF0C\u4E3B\u684C\u8F93\u5165\u6846\u4E0A\u65B9\u4F1A\u81EA\u52A8\u51FA\u73B0\u4E00\u6761\u4F11\u606F\u6BB5\u4EFB\u52A1\u6761\uFF1A \u8F93\u5165\u6846\u5148\u9759\u97F3\uFF0C\u53EF\u4EE5\u70B9\u300C\u73B0\u5728\u53EB\u9192\u5B83\u300D\u518D\u53D1\u6D88\u606F\uFF0C\u6216\u300C\u7559\u53E5\u8BDD\u5230\u9192\u6765\u300D\u3002\u70B9\u300C\u73B0\u5728\u53EB\u9192\u5B83\u300D\u540E\u4EFB\u52A1\u6761\u4F1A\u53D8\u6210\u300C\u4E34\u65F6\u9192\u7740\u300D \uFF08\u4E0D\u6539\u63A5\u529B\uFF1B\u53D1\u6D88\u606F\u624D\u4F1A\u9001\u5230\uFF09\uFF1B\u56DE\u5B8C\u6D88\u606F\u540E\u8FC7\u7EA6 20 \u79D2\u4F1A\u81EA\u52A8\u56DE\u5230\u4F11\u606F\uFF0C\u56DE\u8BDD\u4E2D\u6216\u6709\u8349\u7A3F\u65F6\u4E0D\u5012\u6570\u3002\u8FD9\u91CC\u53EF\u4EE5",
            /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("strong", { children: "\u63D0\u524D\u770B\u4E00\u773C" }),
            "\uFF1A \u5F00\u542F\u540E\u56DE\u5230\u8FD9\u5F20\u5BF9\u8BDD\uFF0C\u8F93\u5165\u6846\u4F1A\u6682\u65F6\u50CF\u5728\u4F11\u606F\u6BB5\u4E00\u6837\u9759\u97F3\uFF1B\u70B9\u300C\u73B0\u5728\u53EB\u9192\u5B83\u300D\u5C31\u80FD\u6062\u590D\u8F93\u5165\u3002"
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("p", { className: "note", children: [
            "\u9884\u89C8\u4E0D\u6539\u4F5C\u606F\u3001\u4E0D\u6539\u771F\u5B9E\u4F11\u606F\u72B6\u6001\u3002\u9884\u89C8\u91CC\u7559\u7684\u8BDD\u4F1A\u771F\u7684\u5B58\u8FDB ",
            /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("code", { children: "\u8FD0\u884C/\u4F11\u606F\u65F6\u7559\u8A00.json" }),
            "\uFF0C\u4E0B\u4E00\u6B21\u9192\u6765\u9875\u4F1A\u63D0\u5230\u6709\u51E0\u6761\u3001\u51E0\u70B9\u7559\u7684\uFF1B \u4E0D\u60F3\u7559\u53EF\u4EE5\u5728 dock \u91CC\u64A4\u56DE\u3002\u771F\u6B63\u7761\u7740\u65F6\u7559\u7684\u8BDD\u4E5F\u4E00\u6837\uFF0C\u9192\u6765\u9875\u53EA\u8BF4\u6761\u6570\u4E0E\u65F6\u95F4\uFF0C\u539F\u8BDD\u7531\u4E3B\u4F1A\u8BDD\u81EA\u5DF1\u7FFB\u3002"
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: "chips", children: [
            /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(
              Btn,
              {
                variant: previewOn ? "quiet" : "primary",
                onClick: () => {
                  const next = !previewOn;
                  setRestPreview(next);
                  setPreviewOn(next);
                  toast(
                    next ? "\u5DF2\u5F00\u542F\u4F11\u606F\u6BB5\u9884\u89C8\uFF1A\u56DE\u5230\u5BF9\u8BDD\u770B\u8F93\u5165\u6846\u4E0A\u9762\u7684\u4F11\u606F\u6BB5\u4EFB\u52A1\u6761\u3002\u70B9\u300C\u73B0\u5728\u53EB\u9192\u5B83\u300D\u53EF\u4EE5\u6062\u590D\u8F93\u5165\u3002" : "\u5DF2\u5173\u95ED\u4F11\u606F\u6BB5\u9884\u89C8\u3002",
                    "info"
                  );
                },
                children: previewOn ? "\u5173\u95ED\u9884\u89C8" : "\u5F00\u542F\u9884\u89C8"
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(Btn, { variant: "quiet", onClick: () => void loadRest(), children: "\u5237\u65B0\u4F11\u606F\u72B6\u6001" })
          ] }),
          restInfo && !restInfo.resting && restInfo.letters.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("p", { className: "note", children: [
            "\u73B0\u5728\u6709 ",
            restInfo.letters.length,
            " \u6761\u7559\u7ED9\u9192\u6765\u7684\u8BDD\u8FD8\u6CA1\u88AB\u5E26\u5230\u9192\u6765\u9875",
            restInfo.letters.map((letter) => `\uFF08${letter.time || "\u521A\u521A"}\uFF09`).join(""),
            "\uFF1B\u9884\u89C8\u65F6\u4E5F\u80FD\u770B\u5230\u5B83\u4EEC\u3002"
          ] }) : null
        ]
      }
    )
  ] });
}

// client/src/ui/moving.tsx
var import_react13 = require("react");
var import_jsx_runtime13 = require("react/jsx-runtime");
var msg4 = (e) => String(e?.message ?? e);
var ARCHIVE_GATE = {
  move: { title: "\u6253\u5305\u6574\u5C4B\u524D\uFF0C\u5148\u5F52\u6863\u5417\uFF1F", archive: "\u5148\u5F52\u6863\uFF0C\u518D\u6253\u5305", direct: "\u76F4\u63A5\u6253\u5305" },
  request: { title: "\u53D1\u8D77\u9000\u623F\u524D\uFF0C\u5148\u5F52\u6863\u5417\uFF1F", archive: "\u5148\u5F52\u6863\uFF0C\u518D\u53D1\u8D77\u9000\u623F", direct: "\u76F4\u63A5\u53D1\u8D77\u9000\u623F" },
  approve: { title: "\u540C\u610F\u5E76\u6253\u5305\u524D\uFF0C\u5148\u5F52\u6863\u5417\uFF1F", archive: "\u5148\u5F52\u6863\uFF0C\u518D\u540C\u610F\u5E76\u6253\u5305", direct: "\u76F4\u63A5\u540C\u610F\u5E76\u6253\u5305" },
  retry: { title: "\u91CD\u65B0\u6253\u5305\u884C\u674E\u524D\uFF0C\u5148\u5F52\u6863\u5417\uFF1F", archive: "\u5148\u5F52\u6863\uFF0C\u518D\u91CD\u65B0\u6253\u5305", direct: "\u76F4\u63A5\u91CD\u65B0\u6253\u5305" }
};
function archiveErrorText(error) {
  if (typeof error === "string") return error;
  if (error && typeof error === "object" && "error" in error) return String(error.error ?? "\u672A\u77E5\u9519\u8BEF");
  return "\u672A\u77E5\u9519\u8BEF";
}
function bytesText(n) {
  const value = Number(n) || 0;
  if (value < 1024) return value + " B";
  if (value < 1024 * 1024) return (value / 1024).toFixed(1) + " KB";
  return (value / 1048576).toFixed(1) + " MB";
}
var ARCHIVE_CHOICE_LABEL = {
  leave: "\u7559\u5728\u65E7\u5C4B",
  take: "\u88C5\u8FDB\u884C\u674E\u5305",
  destroy: "\u4EA4\u4ED8\u540E\u5220\u65E7\u5C4B\u90A3\u4EFD"
};
function selectionText(selection) {
  const audit = selection?.audit ?? "leave";
  const backups = selection?.backups ?? "leave";
  return `\u5BA1\u8BA1/\uFF1A${ARCHIVE_CHOICE_LABEL[audit]}\uFF1B\u5907\u4EFD/\uFF1A${ARCHIVE_CHOICE_LABEL[backups]}`;
}
function ArchiveChoicePicker(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "checkout-choice", children: [
    /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "checkout-choice-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("strong", { children: props.title }),
      /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: "muted", children: props.sub })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "checkout-choice-options", role: "radiogroup", "aria-label": props.title, children: ["leave", "take", "destroy"].map((choice) => /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("label", { className: ["checkout-choice-option", props.value === choice ? "active" : ""].filter(Boolean).join(" "), children: [
      /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
        "input",
        {
          type: "radio",
          name: props.name,
          checked: props.value === choice,
          disabled: props.disabled,
          onChange: () => props.onChange(choice)
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { children: ARCHIVE_CHOICE_LABEL[choice] })
    ] }, choice)) })
  ] });
}
function readBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("\u8BFB\u6587\u4EF6\u5931\u8D25"));
    reader.onload = () => {
      const text = String(reader.result ?? "");
      const comma = text.indexOf(",");
      resolve(comma >= 0 ? text.slice(comma + 1) : "");
    };
    reader.readAsDataURL(file);
  });
}
function downloadBase64(fileName, base64) {
  if (!base64) return;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  const blob = new Blob([bytes], { type: "application/zip" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2e3);
}
function MovingView(props) {
  const { service, toast, confirm, refresh, timeZone, navigate } = props;
  const [view, setView] = (0, import_react13.useState)(null);
  const [reason, setReason] = (0, import_react13.useState)("");
  const [busy, setBusy] = (0, import_react13.useState)("");
  const [gate, setGate] = (0, import_react13.useState)(null);
  const [gateError, setGateError] = (0, import_react13.useState)("");
  const [picked, setPicked] = (0, import_react13.useState)(null);
  const [replace, setReplace] = (0, import_react13.useState)(false);
  const [targetRoot, setTargetRoot] = (0, import_react13.useState)("");
  const [checkin, setCheckin] = (0, import_react13.useState)(null);
  const [sealArmed, setSealArmed] = (0, import_react13.useState)(false);
  const [sealNote, setSealNote] = (0, import_react13.useState)("");
  const [auditChoice, setAuditChoice] = (0, import_react13.useState)("leave");
  const [backupsChoice, setBackupsChoice] = (0, import_react13.useState)("leave");
  const fileRef = (0, import_react13.useRef)(null);
  const loadSeq = (0, import_react13.useRef)(0);
  const retiredRef = (0, import_react13.useRef)(false);
  const load = (0, import_react13.useCallback)(async () => {
    if (retiredRef.current) return;
    const seq = ++loadSeq.current;
    try {
      const next = await service.moving();
      if (seq === loadSeq.current) setView(next);
    } catch (e) {
      if (seq === loadSeq.current && !retiredRef.current) toast("\u8BFB\u53D6\u642C\u5BB6\u72B6\u6001\u5931\u8D25\uFF1A" + msg4(e), "err");
    }
  }, [service, toast]);
  (0, import_react13.useEffect)(() => {
    let timer;
    const start = () => {
      if (timer) clearInterval(timer);
      timer = setInterval(() => void load(), 2e3);
    };
    const stop = () => {
      if (timer) clearInterval(timer);
      timer = void 0;
    };
    const onVisibility = () => {
      if (document.hidden) {
        stop();
      } else {
        void load();
        start();
      }
    };
    void load();
    start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [load]);
  const run = async (name, task) => {
    setBusy(name);
    try {
      await task();
    } catch (e) {
      toast(msg4(e), "err");
    } finally {
      setBusy("");
      await load();
    }
  };
  const openGate = (kind) => {
    setGateError("");
    setGate(kind);
  };
  const closeGate = () => {
    if (busy === "archive") return;
    setGate(null);
    setGateError("");
  };
  const doExportMove = () => run("move", async () => {
    const res = await service.exportMove();
    if (res.needsConsent) {
      toast("\u9ED1\u76D2\u91CC\u6709 " + res.blackbox.files + " \u4E2A\u6587\u4EF6\uFF1A\u6574\u5C4B\u5FEB\u7167\u6309\u7EA6\u5B9A\u5305\u542B\u9ED1\u76D2\uFF0C\u8981\u5148\u7B49\u4E3B\u4F1A\u8BDD\u540C\u610F\uFF1B\u5DF2\u9012\u5C0F\u7EB8\u6761\u7ED9\u5B83", "info");
      await refresh();
      return;
    }
    const info = res;
    toast("\u6574\u5C4B\u5DF2\u6253\u5305\uFF1A" + info.fileName + "\uFF08" + bytesText(info.bytes) + "\uFF09", "ok");
    const dl = await service.downloadMove();
    if (dl.tooLarge) {
      toast("\u5305\u592A\u5927\uFF0C\u6CA1\u6709\u81EA\u52A8\u4E0B\u8F7D\uFF1B\u6587\u4EF6\u5728 " + (dl.file ?? "\u8FD0\u884C/\u642C\u5BB6/") + "\uFF0C\u8BF7\u76F4\u63A5\u4ECE\u78C1\u76D8\u53D6\u3002", "info");
    } else {
      downloadBase64(dl.fileName, dl.base64);
    }
  });
  const cancelMoveExport = () => confirm({
    title: "\u64A4\u56DE\u6574\u5C4B\u5BFC\u51FA\u7533\u8BF7",
    body: /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("p", { children: "\u8FD9\u6761\u7533\u8BF7\u4F1A\u4F5C\u5E9F\uFF1B\u4E3B\u4F1A\u8BDD\u4E4B\u540E\u518D\u540C\u610F\u4E5F\u4E0D\u4F1A\u6253\u5305\u3002\u60F3\u5BFC\u51FA\u53EF\u4EE5\u91CD\u65B0\u7533\u8BF7\u3002" }),
    onOk: () => void run("cancelMoveExport", async () => {
      await service.cancelMoveExport({ reason });
      toast("\u5DF2\u64A4\u56DE\u6574\u5C4B\u5BFC\u51FA\u7533\u8BF7", "ok");
      await refresh();
    })
  });
  const exportMove = () => openGate("move");
  const downloadMove = () => run("downloadMove", async () => {
    const dl = await service.downloadMove();
    if (dl.tooLarge) toast("\u6574\u5C4B\u5305\u592A\u5927\uFF08" + bytesText(dl.bytes) + "\uFF09\uFF0C\u8BF7\u76F4\u63A5\u4ECE " + (dl.file ?? "\u8FD0\u884C/\u642C\u5BB6/") + " \u53D6\u3002", "info");
    else {
      downloadBase64(dl.fileName, dl.base64);
      toast("\u6574\u5C4B\u5305\u5DF2\u5F00\u59CB\u4E0B\u8F7D", "ok");
    }
  });
  const doRequestCheckout = () => run("request", async () => {
    const res = await service.requestCheckout({ reason, audit: auditChoice, backups: backupsChoice });
    toast(res.request?.by === "admin" ? "\u5DF2\u53D1\u8D77\u9000\u623F\uFF0C\u7B49\u4E3B\u4F1A\u8BDD\u540C\u610F" : "\u5DF2\u540C\u610F\u9000\u623F", "ok");
    setReason("");
  });
  const requestCheckout = () => openGate("request");
  const doApprove = (ok) => run(ok ? "approve" : "deny", async () => {
    const res = await service.approveCheckout({
      approve: ok,
      reason,
      ...ok ? { audit: auditChoice, backups: backupsChoice } : {}
    });
    if (res.packageError) toast("\u53CC\u65B9\u5DF2\u540C\u610F\uFF0C\u4F46\u6253\u5305\u5931\u8D25\uFF1A" + res.packageError, "err");
    else toast(ok ? "\u5DF2\u540C\u610F\u9000\u623F" : "\u5DF2\u9A73\u56DE\u9000\u623F", "ok");
    setReason("");
  });
  const doConfirmDelivered = () => run("confirmDelivery", async () => {
    const res = await service.confirmCheckoutDelivered();
    retiredRef.current = true;
    setView(
      (prev) => prev ? {
        ...prev,
        checkout: { ...prev.checkout, request: res.request },
        seal: res.seal,
        backups: res.destroyed?.backups ? { ...prev.backups, totalRuns: 0, keptRuns: 0, excessRuns: 0, totalBytes: 0, keptBytes: 0, excessBytes: 0, overLimit: false } : prev.backups
      } : prev
    );
    if (res.alreadyDelivered) {
      toast("\u5DF2\u7ECF\u786E\u8BA4\u4EA4\u4ED8\u8FC7\u4E86\uFF08\u91CD\u590D\u786E\u8BA4\u662F\u5E42\u7B49\u7684\uFF09", "info");
      return;
    }
    const destroyed = [];
    if (res.destroyed?.audit) destroyed.push("\u5BA1\u8BA1/");
    if (res.destroyed?.backups) destroyed.push("\u5907\u4EFD/");
    toast(
      "\u5DF2\u786E\u8BA4\u6536\u5230\u884C\u674E\u5305\uFF1A\u539F\u5C4B\u6C38\u4E45\u5C01\u5B58\uFF08\u4E0D\u53EF\u9006\uFF09\u3001\u754C\u9762\u6865\u4EE4\u724C\u5DF2\u4F5C\u5E9F\u3002" + (destroyed.length > 0 ? " \u5DF2\u5220\u65E7\u5C4B\u7684 " + destroyed.join("\u3001") + "\u3002" : "") + " \u9700\u8981\u4E0B\u8F7D\u5305\u65F6\uFF0C\u5185\u5D4C\u754C\u9762\uFF08Remote \u53EA\u8BFB\u901A\u9053\uFF09\u4ECD\u53EF\u53D6\u5230\u3002",
      "ok"
    );
  });
  const confirmDelivered = () => {
    const sel = request?.selection ?? { audit: auditChoice, backups: backupsChoice };
    const destroyAudit = sel.audit === "destroy";
    const destroyBackups = sel.backups === "destroy";
    confirm({
      title: "\u786E\u8BA4\u5DF2\u6536\u5230\u884C\u674E\u5305\uFF1F\u786E\u8BA4\u540E\u65E7\u5C4B\u6C38\u4E45\u5C01\u5B58\uFF08\u4E0D\u53EF\u9006\uFF09",
      body: /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "stack", children: [
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("p", { className: "note", children: "\u8BF7\u5148\u628A\u884C\u674E\u5305\u4FDD\u5B58\u5230\u4F60\u62FF\u5F97\u5230\u7684\u5730\u65B9\uFF08\u5DF2\u4E0B\u8F7D\uFF0C\u6216\u786E\u8BA4\u80FD\u4ECE\u754C\u9762/\u78C1\u76D8\u53D6\u5230\uFF09\u3002\u786E\u8BA4\u4EA4\u4ED8\u540E\uFF1A" }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("ul", { className: "note", children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("li", { children: [
            "\u65E7\u5C4B\u7ACB\u523B",
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("strong", { children: "\u6C38\u4E45\u5C01\u5B58" }),
            "\uFF08sealed + retired / irreversible\uFF09\uFF0C\u4EE5\u540E\u4E0D\u80FD\u89E3\u9664\uFF1B"
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("li", { children: "\u754C\u9762\u6865\u5173\u95ED\u3001\u4EE4\u724C\u4F5C\u5E9F\u3001\u8FD0\u884C/ui-bridge.json \u5220\u9664\uFF1B\u540E\u53F0\u8C03\u5EA6\u5668\u4E0E\u5F85\u6295\u901A\u77E5\u505C\u6B62\uFF1B" }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("li", { children: destroyAudit || destroyBackups ? `\u6309\u4F60\u7684 destroy \u9009\u62E9\uFF0C\u65E7\u5C4B\u7684 ${[destroyAudit ? "\u5BA1\u8BA1/" : "", destroyBackups ? "\u5907\u4EFD/" : ""].filter(Boolean).join(" \u4E0E ")} \u6B64\u65F6\u624D\u4F1A\u88AB\u5220\u9664\uFF1B` : "\u6CA1\u6709\u9009 destroy\uFF1A\u65E7\u5C4B\u7684 \u5BA1\u8BA1/ \u4E0E \u5907\u4EFD/ \u90FD\u4FDD\u7559\uFF08\u5907\u4EFD\u4FDD\u7559 " + (view?.backups?.unlimited ? "\u5168\u90E8" : "\u6700\u65B0 " + (view?.backups?.limit ?? 15) + " \u4EFD") + "\uFF09\uFF1B" }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("li", { children: "\u9000\u623F\u72B6\u6001\u53D8\u4E3A delivered\uFF1B\u5185\u5D4C\u754C\u9762\u4ECD\u53EF\u53EA\u8BFB\u67E5\u770B\u4E0E\u4E0B\u8F7D\u5305\u3002" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("p", { className: "note note-danger", children: "\u8FD9\u4E00\u6B65\u4E0D\u53EF\u64A4\u9500\u3002\u786E\u8BA4\u5DF2\u7ECF\u62FF\u5230\u884C\u674E\u5305\u518D\u70B9\u3002" })
      ] }),
      onOk: () => void doConfirmDelivered()
    });
  };
  const approve = (ok) => {
    if (ok) openGate("approve");
    else void doApprove(false);
  };
  const cancel = () => confirm({
    title: "\u64A4\u56DE\u9000\u623F\u7533\u8BF7",
    body: /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("p", { children: "\u8FD9\u6761\u7533\u8BF7\u4F1A\u4F5C\u5E9F\uFF0C\u53CC\u65B9\u90FD\u9700\u8981\u91CD\u65B0\u53D1\u8D77\u3002\u5DF2\u7ECF\u751F\u6210\u7684\u884C\u674E\u5305\u4E0D\u53D7\u5F71\u54CD\u3002" }),
    onOk: () => void run("cancel", async () => {
      await service.cancelCheckout({ reason });
      setReason("");
      toast("\u5DF2\u64A4\u56DE\u9000\u623F\u7533\u8BF7", "ok");
    })
  });
  const doRetry = () => run("retry", async () => {
    await service.retryCheckoutPackage({ reason });
    toast("\u884C\u674E\u5305\u5DF2\u91CD\u65B0\u751F\u6210", "ok");
  });
  const retry = () => openGate("retry");
  const downloadCheckout = () => run("download", async () => {
    const dl = await service.downloadCheckout();
    if (dl.tooLarge) toast("\u884C\u674E\u5305\u592A\u5927\uFF08" + bytesText(dl.bytes) + "\uFF09\uFF0C\u8BF7\u76F4\u63A5\u4ECE " + (dl.file ?? "\u8FD0\u884C/\u9000\u623F/") + " \u53D6\u3002", "info");
    else {
      downloadBase64(dl.fileName, dl.base64);
      toast("\u884C\u674E\u5305\u5DF2\u5F00\u59CB\u4E0B\u8F7D", "ok");
    }
  });
  const archiveOnly = () => run("archiveOnly", async () => {
    const report = await service.rofmRun({ dryRun: false });
    const errors = Array.isArray(report.errors) ? report.errors : [];
    if (errors.length > 0) throw new Error("rofm \u6709 " + errors.length + " \u4E2A\u9519\u8BEF\uFF1A" + archiveErrorText(errors[0]));
    if (report.skipped) throw new Error("rofm \u8DF3\u8FC7\uFF1A" + report.skipped);
    toast("rofm \u5F52\u6863\u5B8C\u6210\uFF0C\u6863\u6848\u697C\u4E0E\u7D22\u5F15\u5DF2\u66F4\u65B0", "ok");
  });
  const executeGate = async (kind) => {
    if (kind === "move") await doExportMove();
    else if (kind === "request") await doRequestCheckout();
    else if (kind === "approve") await doApprove(true);
    else await doRetry();
  };
  const directGate = () => {
    if (!gate || busy) return;
    const kind = gate;
    setGate(null);
    setGateError("");
    void executeGate(kind);
  };
  const archiveThen = async () => {
    if (!gate || busy) return;
    const kind = gate;
    setGateError("");
    setBusy("archive");
    try {
      const report = await service.rofmRun({ dryRun: false });
      const errors = Array.isArray(report.errors) ? report.errors : [];
      if (errors.length > 0) {
        setGateError("rofm \u6709 " + errors.length + " \u4E2A\u9519\u8BEF\uFF0C\u6CA1\u6709\u7EE7\u7EED\uFF1A" + archiveErrorText(errors[0]));
        toast("rofm \u5F52\u6863\u6709\u9519\u8BEF\uFF0C\u6CA1\u6709\u7EE7\u7EED\u3002", "err");
        return;
      }
      if (report.skipped) {
        setGateError("rofm \u8DF3\u8FC7\uFF1A" + report.skipped);
        toast("rofm \u8DF3\u8FC7\u4E86\u5F52\u6863\uFF0C\u6CA1\u6709\u7EE7\u7EED\u3002", "err");
        return;
      }
      setGate(null);
      toast("rofm \u5F52\u6863\u5B8C\u6210\uFF0C\u7EE7\u7EED\u4E0B\u4E00\u6B65", "ok");
      await executeGate(kind);
    } catch (e) {
      setGateError("rofm \u5F52\u6863\u5931\u8D25\uFF1A" + msg4(e));
      toast("rofm \u5F52\u6863\u5931\u8D25\uFF1A" + msg4(e), "err");
    } finally {
      setBusy("");
      await load();
    }
  };
  const pickFile = async (file) => {
    if (!file) return;
    setCheckin(null);
    setReplace(false);
    if (!/\.zip$/i.test(file.name)) {
      toast("\u53EA\u652F\u6301 .zip \u884C\u674E\u5305", "err");
      return;
    }
    if (file.size > 9 * 1024 * 1024) {
      toast("\u884C\u674E\u5305\u592A\u5927\uFF08\u4E0A\u9650 9 MB\uFF1B\u66F4\u5927\u7684\u5305\u8BF7\u76F4\u63A5\u4ECE\u78C1\u76D8\u89E3\u538B\u5165\u4F4F\uFF09", "err");
      return;
    }
    setBusy("inspect");
    try {
      const base64 = await readBase64(file);
      const summary = await service.inspectPackage({ fileName: file.name, base64 });
      setPicked({ name: file.name, base64, summary });
      toast("\u884C\u674E\u5305\u6821\u9A8C\u901A\u8FC7\uFF1A" + (summary.kind === "move" ? "\u6574\u5C4B\u642C\u5BB6\u5305" : "\u9000\u623F\u884C\u674E\u5305"), "ok");
    } catch (e) {
      setPicked(null);
      toast("\u8FD9\u4E2A\u5305\u4E0D\u80FD\u5165\u4F4F\uFF1A" + msg4(e), "err");
    } finally {
      setBusy("");
      if (fileRef.current) fileRef.current.value = "";
    }
  };
  const doCheckin = () => run("checkin", async () => {
    if (!picked) return;
    const target = targetRoot.trim();
    const res = await service.checkinPackage({ fileName: picked.name, base64: picked.base64, replace, targetRoot: target || void 0 });
    setCheckin(res);
    setPicked(null);
    setTargetRoot("");
    if (res.rootChangedTo) toast("\u5DF2\u5165\u4F4F\u5230\u65B0\u5BB6\uFF1A" + res.rootChangedTo + "\uFF1B\u91CD\u542F DSH \u540E\u751F\u6548", "ok");
    else toast("\u5165\u4F4F\u5B8C\u6210\uFF1A\u5BFC\u5165 " + res.imported + " \u4E2A\u6587\u4EF6" + (res.backup ? "\uFF0C\u539F\u6863\u6848\u5DF2\u5907\u4EFD" : ""), "ok");
    await refresh();
  });
  const doSeal = () => run("seal", async () => {
    const res = await service.sealHome({ note: sealNote });
    setSealArmed(false);
    setSealNote("");
    if (res.changed) toast("\u539F\u5C4B\u5DF2\u5C01\u5B58\uFF08\u53EA\u8BFB\uFF09\uFF1B\u9700\u8981\u65F6\u968F\u65F6\u53EF\u4EE5\u89E3\u9664\u5C01\u5B58", "ok");
    else toast("\u8FD9\u4E2A\u5BB6\u5DF2\u7ECF\u662F\u5C01\u5B58\u72B6\u6001", "info");
    await refresh();
  });
  const doUnseal = () => run("unseal", async () => {
    const res = await service.unsealHome();
    if (res.changed) toast("\u5DF2\u89E3\u9664\u5C01\u5B58\uFF0C\u8FD9\u4E2A\u5BB6\u6062\u590D\u53EF\u5199", "ok");
    else toast("\u8FD9\u4E2A\u5BB6\u672C\u6765\u5C31\u6CA1\u6709\u5C01\u5B58", "info");
    await refresh();
  });
  const request = view?.checkout.request ?? null;
  const packageInfo = request?.package ?? null;
  const moveReq = view?.moveExport?.request ?? null;
  const moveBlackbox = view?.moveExport?.blackbox ?? { files: 0, bytes: 0 };
  const backups = view?.backups ?? null;
  const backupUsage = view?.archiveUsage?.backups ?? null;
  const auditUsage = view?.archiveUsage?.audit ?? { bytes: 0, files: 0 };
  const backupKeepLabel = backups?.unlimited ? "\u5168\u90E8" : String(backups?.limit ?? 15);
  const retired = Boolean(view?.seal?.retired || view?.seal?.irreversible);
  const delivered = request?.status === "delivered" || request?.delivered === true;
  const selection = request?.selection ?? { audit: auditChoice, backups: backupsChoice };
  const usingOtherRoot = targetRoot.trim() !== "";
  const moveIntoNonEmpty = picked?.summary.kind === "move" && !usingOtherRoot && Boolean(view && !view.home.pristine);
  const needsReplace = !usingOtherRoot && Boolean(view && !view.home.pristine) && picked?.summary.kind !== "move" && !replace;
  const sealed = Boolean(view?.seal?.sealed);
  const writeBlocked = Boolean(busy) || sealed || !view;
  const rofmRunning = Boolean(view?.rofm?.running);
  const lastArchiveText = view ? view.rofm?.lastRunAt ? fmtTime(view.rofm.lastRunAt, timeZone) : "\u8FD8\u6CA1\u6709\u8BB0\u5F55" : "\u8BFB\u53D6\u4E2D\u2026";
  (0, import_react13.useEffect)(() => {
    const sel = request?.selection;
    if (sel) {
      setAuditChoice(sel.audit);
      setBackupsChoice(sel.backups);
    }
  }, [request?.id, request?.selection?.audit, request?.selection?.backups]);
  const archiveChoicePicker = /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "checkout-choice-grid", children: [
    /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
      ArchiveChoicePicker,
      {
        name: "checkout-audit",
        title: "\u5BA1\u8BA1/\uFF08\u8BB0\u4E8B\u7C3F\uFF09",
        sub: `${auditUsage.files} \u4E2A\u6587\u4EF6 \xB7 ${fmtBytes(auditUsage.bytes)}`,
        value: auditChoice,
        disabled: Boolean(busy) || sealed,
        onChange: setAuditChoice
      }
    ),
    /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
      ArchiveChoicePicker,
      {
        name: "checkout-backups",
        title: "\u5907\u4EFD/\uFF08\u542B\u539F\u59CB\u4F1A\u8BDD\u65E5\u5FD7\uFF09",
        sub: backupUsage ? `${backupUsage.totalRuns} \u4EFD \xB7 ${fmtBytes(backupUsage.totalBytes)}\uFF08${backupUsage.keep === 0 ? "\u914D\u7F6E\u4E3A\u4E0D\u9650\u5236\u4EFD\u6570\u3001\u6253\u5305\u5E26\u5168\u90E8" : "\u6253\u5305\u53EA\u5E26\u6700\u65B0 " + backupUsage.keep + " \u4EFD"}\uFF09` : "\u6682\u65E0\u5907\u4EFD",
        value: backupsChoice,
        disabled: Boolean(busy) || sealed,
        onChange: setBackupsChoice
      }
    ),
    /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("p", { className: "note", children: [
      "take \u4F1A\u628A\u8BE5\u9879\u771F\u7684\u88C5\u8FDB\u5F53\u524D\u884C\u674E\u5305\uFF1Bdestroy \u8981\u5230\u7BA1\u7406\u5458\u5728\u4E0B\u65B9\u786E\u8BA4\u6536\u5230\u884C\u674E\u5305\u4E4B\u540E\u624D\u5220\u65E7\u5C4B\u90A3\u4EFD\uFF1Bleave \u7559\u65E7\u5C4B\u4E0D\u5220\u3002\u5907\u4EFD\u4ECD\u53D7\u4FDD\u7559\u7B56\u7565\u7EA6\u675F\uFF1A\u6253\u5305\u6210\u529F\u5E76\u6821\u9A8C\u540E",
      backupUsage?.keep === 0 ? "\u4E0D\u88C1\u526A\uFF08\u914D\u7F6E\u4E3A\u4E0D\u9650\u5236\u4EFD\u6570\uFF09" : `\u65E7\u5907\u4EFD\u88C1\u5230\u6700\u65B0 ${backupUsage?.keep ?? 15} \u4EFD`,
      "\uFF0C\u6253\u5305\u5931\u8D25\u4E00\u4EFD\u4E0D\u5220\u3002"
    ] })
  ] });
  return /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "stack", children: [
    /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "home-hero", children: [
      /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("h2", { children: "\u642C\u5BB6" }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("p", { className: "note", children: "\u6574\u5C4B\u5E26\u8D70\u3001\u53CC\u65B9\u540C\u610F\u540E\u9000\u623F\u3001\u5230\u65B0\u5BB6\u4E00\u952E\u5165\u4F4F\u3002\u9000\u623F\u53EA\u5E26\u300C\u4EBA\u300D\uFF1B\u65E7\u5C4B\u5728\u7BA1\u7406\u5458\u786E\u8BA4\u6536\u5230\u884C\u674E\u5305\u4E4B\u540E\u624D\u6C38\u4E45\u5C01\u5B58\uFF08\u4E0D\u53EF\u9006\uFF09\u3002" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "home-stats", children: [
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Chip, { tone: view?.home.pristine ? "ok" : "accent", children: view?.home.pristine ? "\u7A7A\u5BB6\uFF0C\u53EF\u76F4\u63A5\u5165\u4F4F" : "\u5DF2\u6709\u6863\u6848" }),
        view ? /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Chip, { tone: sealed ? "warn" : "mute", children: sealed ? "\u539F\u5C4B\u5DF2\u5C01\u5B58" : "\u672A\u5C01\u5B58" }) : null,
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("span", { children: [
          "\u8BB0\u5FC6\u6BB5 ",
          view?.home.segments ?? "\u2014"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("span", { children: [
          "\u539F\u6587 ",
          view?.home.originals ?? "\u2014"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("span", { children: [
          "\u94A5\u5319\u6263 ",
          view?.home.keyring ?? "\u2014"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("span", { children: [
          "\u4EBA\u683C\u6539\u52A8 ",
          view?.home.persona ?? "\u2014"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("span", { children: [
          "\u79C1\u4EBA\u7A7A\u95F4 ",
          view?.home.spaces ?? "\u2014"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("span", { children: [
          "\u516C\u5171\u533A\u57DF ",
          view?.home.publicArea ?? 0
        ] })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Panel, { title: "\u5F52\u6863\u68C0\u67E5", sub: "\u6253\u5305 / \u9000\u623F\u524D", children: /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "stack", children: [
      /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("p", { className: "note", children: "\u6574\u5C4B\u5305\u548C\u9000\u623F\u5305\u53EA\u5305\u542B\u6B64\u523B\u5DF2\u7ECF\u5F52\u6863\u5230\u6570\u636E\u6839\u91CC\u7684\u5185\u5BB9\uFF1B\u8FD8\u6CA1\u5F52\u6863\u7684\u5BF9\u8BDD\u4ECD\u5728 DSH \u7684\u4F1A\u8BDD\u65E5\u5FD7\u91CC\u3002\u6253\u5305\u524D\u5EFA\u8BAE\u5148\u505A\u4E00\u6B21 rofm\u3002" }),
      /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "note", children: [
        "\u4E0A\u6B21 rofm \u5F52\u6863\uFF1A",
        lastArchiveText,
        rofmRunning ? " \xB7 \u6B63\u5728\u5F52\u6863\u2026" : ""
      ] }),
      backups?.overLimit ? /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("p", { className: "note note-danger", children: [
        "\u5907\u4EFD\u73B0\u5728\u6709 ",
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("strong", { children: [
          backups.totalRuns,
          " \u4EFD"
        ] }),
        "\uFF0C\u8D85\u51FA\u4FDD\u7559\u4EFD\u6570 ",
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("strong", { children: [
          backups.excessRuns,
          " \u4EFD"
        ] }),
        "\uFF08\u4FDD\u7559\u6700\u65B0 ",
        backups.limit,
        " \u4EFD\uFF09\uFF1B\u5171\u5360\u7528",
        " ",
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("strong", { children: fmtBytes(backups.totalBytes) }),
        "\uFF0C\u5176\u4E2D\u8D85\u51FA\u90E8\u5206 ",
        fmtBytes(backups.excessBytes),
        "\u3002\u6253\u5305\u6210\u529F\u5E76\u6821\u9A8C\u540E\u4F1A\u628A\u65E7\u5907\u4EFD\u88C1\u5230\u6700\u65B0 ",
        backups.limit,
        " \u4EFD\uFF1B\u5E73\u65F6 rofm \u4E0D\u518D\u81EA\u52A8\u5220\u65E7\u5907\u4EFD\u3002\u8FD9\u53EA\u662F\u63D0\u793A\uFF0C\u4E0D\u50AC\u4E3B\u4F1A\u8BDD\u3002"
      ] }) : backups ? /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("p", { className: "note", children: [
        "\u5907\u4EFD ",
        backups.totalRuns,
        " \u4EFD\uFF08",
        backups.unlimited ? "\u4E0D\u9650\u5236\u4EFD\u6570" : "\u4FDD\u7559\u6700\u65B0 " + backups.limit + " \u4EFD",
        "\uFF09\uFF0C\u5360\u7528 ",
        fmtBytes(backups.totalBytes),
        "\u3002\u6253\u5305\u65F6\u53EA\u5E26\u6700\u65B0\u5907\u4EFD\u3001\u6253\u6210\u4E00\u4E2A tar.gz \u5F52\u6863\u3002"
      ] }) : null,
      sealed ? /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("p", { className: "note note-warn", children: retired ? "\u539F\u5C4B\u5DF2\u968F\u9000\u623F\u6C38\u4E45\u5C01\u5B58\uFF08\u4E0D\u53EF\u9006\uFF09\uFF0Crofm \u4E0E\u5199\u64CD\u4F5C\u90FD\u5DF2\u505C\u6B62\uFF1B\u5305\u4ECD\u53EF\u53EA\u8BFB\u4E0B\u8F7D\u3002" : "\u539F\u5C4B\u5DF2\u5C01\u5B58\uFF0Crofm \u4E0E\u6253\u5305\u90FD\u5DF2\u6682\u505C\uFF1B\u8BF7\u5148\u89E3\u9664\u5C01\u5B58\u3002" }) : null,
      /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "row-actions", children: [
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Btn, { variant: "primary", disabled: Boolean(busy) || sealed || !view || rofmRunning, onClick: () => void archiveOnly(), children: busy === "archiveOnly" ? "\u5F52\u6863\u4E2D\u2026" : "\u7ACB\u5373\u5F52\u6863" }),
        navigate ? /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Btn, { disabled: Boolean(busy), onClick: () => navigate("rofm"), children: "\u53BB rofm \u9875" }) : null
      ] })
    ] }) }),
    /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "moving-grid", children: [
      /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Panel, { title: "\u4E00\u952E\u642C\u5BB6", sub: "\u6574\u5C4B\u5FEB\u7167", children: /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "stack", children: [
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("p", { className: "note", children: [
          "\u628A\u6574\u4E2A\u5BB6\u6253\u6210\u4E00\u4E2A zip\uFF1A\u5C4B\uFF08\u516C\u5171\u533A\u57DF\u30010 \u7EA7\u5BAA\u6CD5\u76EE\u5F55\u3001\u8FD0\u884C\u6001\uFF09+ \u4EBA\uFF08\u4EBA\u683C\u542B\u5386\u53F2\u3001\u6863\u6848\u697C\u3001\u94A5\u5319\u6263\u3001\u7D22\u5F15\u3001\u79C1\u4EBA\u7A7A\u95F4\uFF09+ \u5BA1\u8BA1 + ",
          backups?.unlimited ? "\u5168\u90E8\u5907\u4EFD" : `\u6700\u65B0 ${backupKeepLabel} \u4EFD\u5907\u4EFD`,
          "\u90FD\u5728\u91CC\u9762\uFF1B\u4E0D\u4F1A\u5E26\u4E0A\u754C\u9762\u4EE4\u724C\u548C\u9501\u6587\u4EF6\u3002"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("p", { className: "note", children: [
          "\u6700\u65B0\u5907\u4EFD\u6253\u6210\u4E00\u4E2A tar.gz \u5F52\u6863\uFF08",
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("code", { children: "\u5907\u4EFD/\u539F\u59CB\u65E5\u5FD7\u5907\u4EFD-*.tar.gz" }),
          "\uFF0C\u5355\u6B21 gzip\uFF0C\u5916\u5C42 zip \u7528 store\uFF09\uFF0C\u5F52\u6863\u5185\u6709\u9010\u6587\u4EF6\u6E05\u5355 / sha256 \u4E0E\u8FD8\u539F\u811A\u672C\u3002\u6253\u5305\u6210\u529F\u5E76\u6821\u9A8C\u540E\uFF0C",
          backups?.unlimited ? "\u65E7\u5907\u4EFD\u4E0D\u88C1\u526A\uFF08\u914D\u7F6E\u4E3A\u4E0D\u9650\u5236\u4EFD\u6570\uFF09" : `\u65E7\u5907\u4EFD\u88C1\u5230\u6700\u65B0 ${backups?.limit ?? 15} \u4EFD`,
          "\uFF1B\u6253\u5305\u5931\u8D25\u4E00\u4EFD\u4E0D\u5220\u3002\u6574\u5C4B\u5305\u4E0D\u4F1A\u5C01\u5B58\u65E7\u5C4B\u3001\u4E0D\u4F1A\u9500\u94A5\u5319\u3002"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("p", { className: "note", children: [
          "\u6574\u5C4B\u5FEB\u7167",
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("strong", { children: "\u6309\u7EA6\u5B9A\u5305\u542B\u9ED1\u76D2" }),
          "\uFF08\u53EA\u8981\u9ED1\u76D2\u91CC\u6709\u6587\u4EF6\uFF0C\u5C31\u4E0D\u662F\u9884\u89C8\u3001\u4E0D\u662F\u6392\u9664\u9ED1\u76D2\uFF09\uFF1A\u8FD9\u662F\u53CC\u65B9\u7EA6\u5B9A\u91CC\u4E0E\u9000\u623F\u884C\u674E\u5305\u5E76\u5217\u7684\u300C\u6574\u5C4B\u5FEB\u7167\u300D\u90A3\u4E00\u4E2A\u4F8B\u5916\u3002\u9ED1\u76D2\u91CC\u6709\u6587\u4EF6\u65F6\uFF0C",
          term("\u7BA1\u7406\u5458\u4E0D\u80FD\u81EA\u5DF1\u70B9\u4E00\u4E0B\u5C31\u6253\u5305"),
          "\u2014\u2014\u4F1A\u5148\u6302\u8D77\u4E00\u6761\u7533\u8BF7\u5E76\u9012\u5C0F\u7EB8\u6761\u7ED9\u4E3B\u4F1A\u8BDD\uFF0C\u7B49\u5B83\u7528 agree_house_move \u540C\u610F\uFF0830 \u5206\u949F\u5185\u6709\u6548\uFF09\uFF1B\u4E3B\u4F1A\u8BDD\u4E0D\u540C\u610F\u5C31\u4E0D\u6253\u5305\u3002"
        ] }),
        moveReq && (moveReq.status === "pending" || moveReq.status === "approved" ? true : false) ? /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "consent-card", children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "package-head", children: [
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("strong", { children: "\u6574\u5C4B\u5FEB\u7167 \xB7 \u7B49\u4E3B\u4F1A\u8BDD\u540C\u610F" }),
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Chip, { tone: "warn", children: "\u5F85\u540C\u610F" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "note", children: [
            "\u9ED1\u76D2\u91CC\u6709 ",
            moveReq.blackboxFiles,
            " \u4E2A\u6587\u4EF6\uFF1A\u6574\u5C4B\u5FEB\u7167\u4F1A\u539F\u6837\u5E26\u4E0A\u5B83\u4EEC\uFF08\u4E0D\u62C6\u770B\u3001\u4E0D\u6458\u5F55\uFF09\u3002\u5DF2\u9012\u5C0F\u7EB8\u6761\u7ED9\u4E3B\u4F1A\u8BDD\uFF0C\u7B49\u5B83\u8C03\u7528 agree_house_move \u540C\u610F\uFF1B30 \u5206\u949F\u5185\u6CA1\u56DE\u5E94\u5C31\u81EA\u52A8\u8FC7\u671F\u3002",
            moveReq.reason ? " \u7533\u8BF7\u8BF4\u660E\uFF1A" + moveReq.reason : ""
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "row-actions", children: [
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Btn, { disabled: Boolean(busy), onClick: () => void cancelMoveExport(), children: busy === "cancelMoveExport" ? "\u64A4\u56DE\u4E2D\u2026" : "\u64A4\u56DE\u7533\u8BF7" }),
            /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("span", { className: "muted", children: [
              "\u7533\u8BF7\u4E8E ",
              fmtTime(moveReq.createdAt, timeZone),
              "\uFF0C\u6709\u6548\u81F3 ",
              fmtTime(moveReq.expiresAt, timeZone)
            ] })
          ] })
        ] }) : null,
        moveReq && moveReq.status === "packaged" ? /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "consent-card", children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "package-head", children: [
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("strong", { children: "\u4E3B\u4F1A\u8BDD\u5DF2\u540C\u610F\uFF1A\u6574\u5C4B\u5FEB\u7167\u53EF\u4EE5\u4E0B\u8F7D\u4E86" }),
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Chip, { tone: "ok", children: "\u5DF2\u540C\u610F" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "note", children: [
            moveReq.aiAgreedAt ? "\u4E3B\u4F1A\u8BDD\u540C\u610F\u4E8E " + fmtTime(moveReq.aiAgreedAt, timeZone) : "\u4E3B\u4F1A\u8BDD\u5DF2\u7ECF\u540C\u610F",
            moveReq.aiReason ? "\uFF08" + moveReq.aiReason + "\uFF09" : "",
            "\u3002\u5305\u662F\u539F\u6837\u8F6C\u8FD0\uFF1A\u5305\u542B\u9ED1\u76D2 ",
            moveReq.blackboxFiles,
            " \u4E2A\u6587\u4EF6\uFF0C\u7BA1\u7406\u5458\u62FF\u5230\u7684\u662F zip\uFF0C\u754C\u9762\u4E0D\u5217\u9ED1\u76D2\u6587\u4EF6\u6E05\u5355\u3001\u4E0D\u63D0\u4F9B\u9884\u89C8\u3002"
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "row-actions", children: /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Btn, { variant: "primary", disabled: Boolean(busy), onClick: () => void downloadMove(), children: "\u4E0B\u8F7D\u6574\u5C4B\u5305" }) })
        ] }) : null,
        moveReq && moveReq.status === "denied" ? /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "consent-card", children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "package-head", children: [
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("strong", { children: "\u4E3B\u4F1A\u8BDD\u4E0D\u540C\u610F\u8FD9\u6B21\u6574\u5C4B\u5BFC\u51FA" }),
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Chip, { tone: "warn", children: "\u672A\u6253\u5305" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "note", children: [
            "\u4E3B\u4F1A\u8BDD\u6CA1\u6709\u540C\u610F",
            moveReq.aiReason ? "\uFF1A" + moveReq.aiReason : "",
            "\u3002\u6CA1\u6709\u6253\u5305\u4EFB\u4F55\u4E1C\u897F\uFF1B\u5BB6\u91CC\u7684\u8BB0\u5F55\u4E0D\u53D8\u3002"
          ] })
        ] }) : null,
        moveReq && (moveReq.status === "cancelled" || moveReq.status === "expired") ? /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "consent-card", children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "package-head", children: [
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("strong", { children: moveReq.status === "cancelled" ? "\u6574\u5C4B\u5BFC\u51FA\u7533\u8BF7\u5DF2\u64A4\u56DE" : "\u6574\u5C4B\u5BFC\u51FA\u7533\u8BF7\u5DF2\u8FC7\u671F" }),
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Chip, { tone: "mute", children: moveReq.status === "cancelled" ? "\u5DF2\u64A4\u56DE" : "\u5DF2\u8FC7\u671F" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "note", children: "\u6CA1\u6709\u6253\u5305\u3002\u60F3\u5BFC\u51FA\u53EF\u4EE5\u91CD\u65B0\u70B9\u300C\u6253\u5305\u6574\u5C4B\u300D\u3002" })
        ] }) : null,
        view?.move ? /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "package-card", children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "package-head", children: [
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("strong", { children: view.move.fileName }),
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Chip, { tone: "mute", children: bytesText(view.move.bytes) })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "note", children: [
            "\u6253\u5305\u4E8E ",
            fmtTime(view.move.createdAt, timeZone)
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "row-actions", children: [
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Btn, { variant: "primary", disabled: writeBlocked, onClick: () => void exportMove(), children: busy === "move" ? "\u6253\u5305\u4E2D\u2026" : "\u91CD\u65B0\u6253\u5305\u6574\u5C4B" }),
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Btn, { disabled: Boolean(busy), onClick: () => void downloadMove(), children: "\u4E0B\u8F7D" })
          ] })
        ] }) : /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Empty, { title: "\u8FD8\u6CA1\u6709\u6574\u5C4B\u5305", hint: "\u70B9\u4E00\u6B21\u300C\u6253\u5305\u6574\u5C4B\u300D\uFF0C\u4F1A\u5199\u5230 \u8FD0\u884C/\u642C\u5BB6/ \u5E76\u81EA\u52A8\u4E0B\u8F7D" }),
        !view?.move ? /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Btn, { variant: "primary", disabled: writeBlocked, onClick: () => void exportMove(), children: busy === "move" ? "\u6253\u5305\u4E2D\u2026" : "\u6253\u5305\u6574\u5C4B" }) : null
      ] }) }),
      /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Panel, { title: "\u4E00\u952E\u9000\u623F", sub: "\u53CC\u65B9\u540C\u610F\u624D\u6253\u5305", children: /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "stack", children: [
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("p", { className: "note", children: "\u4EFB\u610F\u4E00\u65B9\u53D1\u8D77\u3001\u53E6\u4E00\u65B9\u540C\u610F\u540E\uFF0C\u53EA\u628A\u300C\u4EBA\u300D\u6253\u8FDB\u884C\u674E\u5305\uFF1A\u4EBA\u683C\uFF08\u542B\u5386\u53F2\uFF09\u3001\u6863\u6848\u697C\u3001\u94A5\u5319\u6263\u3001\u7D22\u5F15\u3001\u4E09\u95F4\u79C1\u4EBA\u7A7A\u95F4\u4E0E\u4E2A\u4EBA\u8BBE\u7F6E\uFF1B\u516C\u5171\u533A\u57DF\u30010 \u7EA7\u5BAA\u6CD5\u4E0E\u5176\u4F59\u8FD0\u884C\u6001\u7559\u5728\u65E7\u5C4B\u3002\u5BA1\u8BA1/ \u4E0E \u5907\u4EFD/ \u9010\u9879\u53EF\u9009\uFF1B30 \u5206\u949F\u5185\u6709\u6548\u3002\u539F\u5C4B\u5728\u7BA1\u7406\u5458\u786E\u8BA4\u6536\u5230\u884C\u674E\u5305\u540E\u624D\u6C38\u4E45\u5C01\u5B58\uFF08\u4E0D\u53EF\u9006\uFF09\u3002" }),
        !request ? /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)(import_jsx_runtime13.Fragment, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("label", { className: "field field-block", children: [
            "\u9000\u623F\u7406\u7531\uFF08\u53EF\u9009\uFF09",
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("textarea", { rows: 2, value: reason, placeholder: "\u6BD4\u5982\uFF1A\u6362\u4E00\u53F0\u7535\u8111 / \u6362\u4E00\u4E2A\u5BB6", disabled: sealed, onChange: (e) => setReason(e.target.value) })
          ] }),
          archiveChoicePicker,
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Btn, { variant: "primary", disabled: writeBlocked, onClick: () => void requestCheckout(), children: busy === "request" ? "\u63D0\u4EA4\u4E2D\u2026" : "\u53D1\u8D77\u9000\u623F" })
        ] }) : request.status === "delivered" || request.delivered ? /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "package-card", children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "package-head", children: [
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("strong", { children: packageInfo?.fileName ?? "\u884C\u674E\u5305\u5DF2\u4EA4\u4ED8" }),
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Chip, { tone: "ok", children: "\u5DF2\u786E\u8BA4\u4EA4\u4ED8 \xB7 \u539F\u5C4B\u6C38\u4E45\u5C01\u5B58" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "note", children: [
            bytesText(packageInfo?.bytes),
            " \xB7 \u751F\u6210\u4E8E ",
            fmtTime(packageInfo?.createdAt, timeZone),
            request.deliveredAt ? " \xB7 \u786E\u8BA4\u4EA4\u4ED8\u4E8E " + fmtTime(request.deliveredAt, timeZone) : ""
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "note", children: [
            "\u9009\u62E9\uFF1A",
            selectionText(request.selection),
            "\u3002\u65E7\u5C4B\u5DF2\u6C38\u4E45\u5C01\u5B58\uFF08\u4E0D\u53EF\u9006\uFF09\uFF0C\u754C\u9762\u6865\u4EE4\u724C\u5DF2\u4F5C\u5E9F\u3001\u8C03\u5EA6\u5668\u4E0E\u5F85\u6295\u901A\u77E5\u5DF2\u505C\u6B62\uFF1Bdestroy \u9879\u5DF2\u5728\u786E\u8BA4\u65F6\u5220\u9664\u3002"
          ] }),
          sealed ? /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("p", { className: "note note-warn", children: [
            "\u754C\u9762\u6865\u53EF\u80FD\u5DF2\u5173\u95ED\uFF1A\u72EC\u7ACB\u6865\u9875\u9762\u4E0D\u518D\u53EF\u8BF7\u6C42\uFF1B\u5728 DSH \u5185\u5D4C\u754C\u9762\uFF08Remote \u53EA\u8BFB\u901A\u9053\uFF09\u91CC\uFF0C\u5C01\u5B58/\u4EA4\u4ED8\u540E\u4ECD\u53EF\u67E5\u770B\u72B6\u6001\u4E0E\u4E0B\u8F7D\u884C\u674E\u5305\u3002\u5305\u5728\u78C1\u76D8\u4E0A\u7684\u4F4D\u7F6E\uFF1A",
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("code", { children: packageInfo?.file ?? "\u8FD0\u884C/\u9000\u623F/" })
          ] }) : null,
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "row-actions", children: /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Btn, { variant: "primary", disabled: Boolean(busy), onClick: () => void downloadCheckout(), children: busy === "download" ? "\u51C6\u5907\u4E0B\u8F7D\u2026" : "\u4E0B\u8F7D\u884C\u674E\u5305" }) }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("p", { className: "note", children: "\u9000\u623F\u5B8C\u6210\u3002\u8FD9\u4E2A\u5BB6\u4E0D\u80FD\u518D\u5199\uFF1B\u5982\u9700\u7EE7\u7EED\u4F7F\u7528\uFF0C\u8BF7\u628A\u884C\u674E\u5305\u5165\u4F4F\u5230\u65B0\u5BB6\u3002\u6574\u5C4B\u5305\u4E0D\u4F1A\u89E6\u53D1\u5C01\u5B58\u6216\u9500\u94A5\u5319\u3002" })
        ] }) : request.status === "packaged" ? /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "package-card", children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "package-head", children: [
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("strong", { children: packageInfo?.fileName ?? "\u884C\u674E\u5305\u5DF2\u751F\u6210" }),
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Chip, { tone: "ok", children: "\u5DF2\u6253\u5305 \xB7 \u5DF2\u6821\u9A8C" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "note", children: [
            bytesText(packageInfo?.bytes),
            " \xB7 \u751F\u6210\u4E8E ",
            fmtTime(packageInfo?.createdAt, timeZone),
            packageInfo?.verifiedAt ? " \xB7 \u91CD\u65B0\u8BFB\u5305\u6821\u9A8C\u4E8E " + fmtTime(packageInfo.verifiedAt, timeZone) : "",
            packageInfo?.fileCount ? " \xB7 " + packageInfo.fileCount + " \u4E2A\u6587\u4EF6" : ""
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "note", children: [
            "\u9009\u62E9\uFF1A",
            selectionText(packageInfo?.selection ?? request.selection),
            packageInfo?.backups ? " \xB7 \u5907\u4EFD " + packageInfo.backups.runCount + " \u4EFD\uFF08\u5F52\u6863 " + bytesText(packageInfo.backups.bytes) + "\uFF09" : "",
            packageInfo?.prunedCount ? " \xB7 \u5DF2\u88C1\u6389\u65E7\u5907\u4EFD " + packageInfo.prunedCount + " \u4EFD" : ""
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "row-actions", children: [
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Btn, { variant: "primary", disabled: Boolean(busy), onClick: () => void downloadCheckout(), children: busy === "download" ? "\u51C6\u5907\u4E0B\u8F7D\u2026" : "\u4E0B\u8F7D\u884C\u674E\u5305" }),
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Btn, { variant: "danger", disabled: Boolean(busy) || !packageInfo, onClick: () => void confirmDelivered(), children: busy === "confirmDelivery" ? "\u786E\u8BA4\u4E2D\u2026" : "\u6211\u5DF2\u6536\u5230\uFF0C\u786E\u8BA4\u4EA4\u4ED8\u5E76\u6C38\u4E45\u5C01\u5B58\u65E7\u5C4B" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("p", { className: "note note-warn", children: [
            "\u5148\u4E0B\u8F7D\u5E76\u786E\u8BA4\u62FF\u5F97\u5230\u5305\u3002\u70B9\u300C\u786E\u8BA4\u4EA4\u4ED8\u300D\u540E\u65E7\u5C4B\u6C38\u4E45\u5C01\u5B58\uFF08\u4E0D\u53EF\u9006\uFF09\u3001\u754C\u9762\u6865\u5173\u95ED\u5E76\u4F5C\u5E9F\u4EE4\u724C\u3001\u8C03\u5EA6\u5668\u4E0E\u5F85\u6295\u901A\u77E5\u505C\u6B62\uFF1B",
            selection.audit === "destroy" || selection.backups === "destroy" ? " \u9009\u4E86 destroy \u7684 " + [selection.audit === "destroy" ? "\u5BA1\u8BA1/" : "", selection.backups === "destroy" ? "\u5907\u4EFD/" : ""].filter(Boolean).join("\u3001") + " \u5230\u90A3\u65F6\u624D\u5220\u65E7\u5C4B\u90A3\u4EFD\u3002" : " \u6CA1\u6709\u9009 destroy\uFF0C\u5BA1\u8BA1/ \u4E0E \u5907\u4EFD/ \u4FDD\u7559\uFF08\u5907\u4EFD\u4FDD\u7559 " + (backups?.unlimited ? "\u5168\u90E8" : "\u6700\u65B0 " + (backups?.limit ?? 15) + " \u4EFD") + "\uFF09\u3002",
            "\u5C01\u5B58\u540E\u5185\u5D4C\u754C\u9762\uFF08Remote \u53EA\u8BFB\u901A\u9053\uFF09\u4ECD\u53EF\u67E5\u770B\u4E0E\u4E0B\u8F7D\u3002"
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("p", { className: "note", children: "\u5305\u91CC\u662F\u4EBA\u683C\uFF08\u542B\u5386\u53F2\uFF09\u3001\u6863\u6848\u697C\u3001\u94A5\u5319\u6263\u3001\u7D22\u5F15\u3001\u4E2A\u4EBA\u8BBE\u7F6E\u4E0E\u767E\u5B9D\u7BB1/\u4F4F\u5904/\u9ED1\u76D2\u4E09\u95F4\u79C1\u4EBA\u7A7A\u95F4\uFF1B\u516C\u5171\u533A\u57DF\u4E0E 0 \u7EA7\u5BAA\u6CD5\u76EE\u5F55\u7559\u5728\u65E7\u5C4B\uFF0C\u4E0D\u8FDB\u5305\u3002\u4E09\u95F4\u79C1\u4EBA\u7A7A\u95F4\u968F\u5305\u539F\u6837\u8F6C\u8FD0\uFF0C\u754C\u9762\u4E0D\u5217\u6E05\u5355\u3001\u4E0D\u63D0\u4F9B\u9884\u89C8\uFF1B\u5305\u662F\u660E\u6587 zip\uFF0C\u8BF7\u6309\u7EA6\u5B9A\u4E0D\u62C6\u770B\u3002" })
        ] }) : request.status === "pending" ? /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)(import_jsx_runtime13.Fragment, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "consent-card", children: [
            /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "consent-row", children: [
              /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { children: term("\u7BA1\u7406\u5458") }),
              /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Chip, { tone: request.adminAgreed ? "ok" : "mute", children: request.adminAgreed ? "\u5DF2\u540C\u610F" : "\u672A\u540C\u610F" })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "consent-row", children: [
              /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { children: "\u4E3B\u4F1A\u8BDD" }),
              /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Chip, { tone: request.aiAgreed ? "ok" : "mute", children: request.aiAgreed ? "\u5DF2\u540C\u610F" : "\u672A\u540C\u610F" })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "note", children: [
              request.by === "admin" ? "\u4F60\u53D1\u8D77\u7684\uFF0C\u7B49\u4E3B\u4F1A\u8BDD\u5728\u5BF9\u8BDD\u91CC\u540C\u610F\u6216\u9A73\u56DE\u3002" : "\u4E3B\u4F1A\u8BDD\u53D1\u8D77\u7684\uFF0C\u7B49\u4F60\u5728\u8FD9\u91CC\u70B9\u540C\u610F\u3002",
              request.reason ? " \u7406\u7531\uFF1A" + request.reason : ""
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "note", children: [
              "\u53D1\u8D77\u65B9\u9009\u62E9\uFF1A",
              selectionText(request.selection)
            ] })
          ] }),
          request.by === "ai" ? /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)(import_jsx_runtime13.Fragment, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("p", { className: "note", children: "\u4F60\u53EF\u4EE5\u76F4\u63A5\u540C\u610F\uFF0C\u4E5F\u53EF\u4EE5\u5728\u8FD9\u91CC\u8986\u76D6\u9010\u9879\u9009\u62E9\uFF08\u4F1A\u968F\u540C\u610F\u63D0\u4EA4\uFF09\uFF1A" }),
            archiveChoicePicker
          ] }) : null,
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "row-actions", children: request.by === "admin" ? /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)(import_jsx_runtime13.Fragment, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Btn, { disabled: writeBlocked, onClick: cancel, children: "\u64A4\u56DE" }),
            /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("span", { className: "note", children: [
              "\u6709\u6548\u5230 ",
              fmtTime(request.expiresAt, timeZone)
            ] })
          ] }) : /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)(import_jsx_runtime13.Fragment, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Btn, { variant: "primary", disabled: writeBlocked, onClick: () => void approve(true), children: "\u540C\u610F\u5E76\u6253\u5305" }),
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Btn, { variant: "danger", disabled: writeBlocked, onClick: () => void approve(false), children: "\u9A73\u56DE" })
          ] }) })
        ] }) : request.status === "approved" ? /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "stack", children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Chip, { tone: "warn", children: "\u53CC\u65B9\u5DF2\u540C\u610F\uFF0C\u884C\u674E\u5305\u8FD8\u6CA1\u751F\u6210" }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "note", children: [
            "\u9009\u62E9\uFF1A",
            selectionText(request.selection),
            "\u3002\u91CD\u8BD5\u4F1A\u91CD\u65B0\u6253\u5305\u5E76\u6821\u9A8C\uFF1B\u6821\u9A8C\u901A\u8FC7\u524D\u4E0D\u6807 packaged\uFF0C\u4E5F\u4E0D\u88C1\u526A\u6216\u5220\u9664\u65E7\u5907\u4EFD\u3002"
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Btn, { variant: "primary", disabled: writeBlocked, onClick: () => void retry(), children: busy === "retry" ? "\u6253\u5305\u4E2D\u2026" : "\u91CD\u65B0\u6253\u5305\u5E76\u6821\u9A8C" })
        ] }) : /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "stack", children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Chip, { tone: request.status === "expired" ? "warn" : "mute", children: request.status === "expired" ? "\u7533\u8BF7\u5DF2\u8FC7\u671F" : request.status === "denied" ? "\u5DF2\u9A73\u56DE" : "\u5DF2\u64A4\u56DE" }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Btn, { variant: "primary", disabled: writeBlocked, onClick: () => void requestCheckout(), children: "\u91CD\u65B0\u53D1\u8D77\u9000\u623F" }),
          archiveChoicePicker
        ] })
      ] }) })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Panel, { title: "\u5C01\u5B58\u539F\u5C4B", sub: retired ? "\u9000\u623F\u786E\u8BA4\u4EA4\u4ED8\u540E \xB7 \u6C38\u4E45\u5C01\u5B58\uFF08\u4E0D\u53EF\u9006\uFF09" : "\u642C\u5BB6\u540E\u7684\u6700\u540E\u4E00\u6B65 \xB7 \u53EF\u9006", children: /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "stack", children: !view ? /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("p", { className: "note", children: "\u6B63\u5728\u8BFB\u53D6\u5C01\u5B58\u72B6\u6001\u2026" }) : sealed ? /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)(import_jsx_runtime13.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "package-head", children: [
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("strong", { children: retired ? "\u539F\u5C4B\u5DF2\u6C38\u4E45\u5C01\u5B58\uFF08\u4E0D\u53EF\u9006\uFF09" : "\u539F\u5C4B\u5DF2\u5C01\u5B58\uFF08\u53EA\u8BFB\uFF09" }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Chip, { tone: retired ? "err" : "warn", children: retired ? "\u6C38\u4E45\u5C01\u5B58" : "\u53EF\u9006\u5C01\u5B58" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("p", { className: "note", children: [
        retired ? "\u6C38\u4E45\u5C01\u5B58\u4E8E " + fmtTime(view.seal.retiredAt ?? view.seal.at, timeZone) : "\u5C01\u5B58\u4E8E " + fmtTime(view.seal.at, timeZone),
        view.seal.note ? " \xB7 \u5907\u6CE8\uFF1A" + view.seal.note : "",
        "\u3002\u5C01\u5B58\u671F\u95F4\uFF0C\u667A\u80FD\u4F53\u7684\u5199\u7C7B\u5DE5\u5177\u3001\u754C\u9762\u91CC\u7684\u5199\u5165\u4E0E\u4E00\u952E\u5165\u4F4F\u90FD\u4F1A\u88AB\u62D2\u7EDD\uFF1B\u540E\u53F0 rofm\u3001\u5468\u56DE\u987E\u4E0E\u4F5C\u606F\u63D0\u9192\u6682\u505C\u3002\u6574\u5C4B\u5305\u3001\u9000\u623F\u5305\u548C\u5907\u4EFD\u4ECD\u53EF\u4E0B\u8F7D\u3002"
      ] }),
      retired ? /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("p", { className: "note note-danger", children: "\u8FD9\u662F\u9000\u623F\u786E\u8BA4\u4EA4\u4ED8\u540E\u7684\u6C38\u4E45\u5C01\u5B58\uFF08retired / irreversible\uFF09\uFF0C\u4E0D\u80FD\u89E3\u9664\u3002\u65E7\u5C4B\u4FDD\u6301\u53EA\u8BFB\uFF1B\u884C\u674E\u5305\u5DF2\u4EA4\u4ED8\u3002\u754C\u9762\u6865\u5DF2\u5173\u95ED\u5E76\u4F5C\u5E9F\u4EE4\u724C\uFF1B\u5185\u5D4C\u754C\u9762\u4ECD\u53EF\u53EA\u8BFB\u67E5\u770B\u4E0E\u4E0B\u8F7D\u5305\u3002" }) : /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)(import_jsx_runtime13.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("p", { className: "note", children: "\u8981\u56DE\u5230\u8FD9\u4E2A\u5BB6\u7EE7\u7EED\u5199\u4E1C\u897F\uFF0C\u70B9\u300C\u89E3\u9664\u5C01\u5B58\u300D\u5373\u53EF\uFF0C\u6240\u6709\u5185\u5BB9\u90FD\u8FD8\u5728\u3002" }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "row-actions", children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Btn, { variant: "primary", disabled: Boolean(busy), onClick: () => void doUnseal(), children: busy === "unseal" ? "\u89E3\u9664\u4E2D\u2026" : "\u89E3\u9664\u5C01\u5B58" }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: "note", children: "\u53EF\u9006\uFF1A\u4E0D\u5220\u9664\u4EFB\u4F55\u6587\u4EF6" })
        ] })
      ] })
    ] }) : sealArmed ? /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)(import_jsx_runtime13.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "consent-card", children: [
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("strong", { children: "\u786E\u8BA4\u5C01\u5B58\u539F\u5C4B\uFF1F" }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("p", { className: "note", children: "\u5C01\u5B58\u540E\u8FD9\u4E2A\u5BB6\u5728\u63D2\u4EF6\u4FA7\u53D8\u4E3A\u53EA\u8BFB\uFF1A\u667A\u80FD\u4F53\u4E0D\u80FD\u518D\u5199\u8BB0\u5FC6\u3001\u65E5\u8BB0\u3001\u4EBA\u683C\u3001\u94A5\u5319\u6263\u3001\u79C1\u4EBA\u7A7A\u95F4\u3001\u516C\u5171\u533A\u57DF\u6216\u4F5C\u606F\uFF0C\u7BA1\u7406\u5458\u4FA7\u7684\u5199\u5165\u4E0E\u4E00\u952E\u5165\u4F4F\u4E5F\u4F1A\u88AB\u62D2\u7EDD\uFF1B\u540E\u53F0 rofm\u3001\u5468\u56DE\u987E\u4E0E\u4F5C\u606F\u63D0\u9192\u6682\u505C\u3002" }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("p", { className: "note", children: "\u4E0D\u4F1A\u5220\u9664\u4EFB\u4F55\u6587\u4EF6\uFF0C\u4E5F\u4E0D\u4F1A\u6539\u7CFB\u7EDF\u6587\u4EF6\u6743\u9650\uFF1B\u968F\u65F6\u53EF\u4EE5\u70B9\u300C\u89E3\u9664\u5C01\u5B58\u300D\u6062\u590D\u3002" }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("label", { className: "field field-block", children: [
          "\u5C01\u5B58\u5907\u6CE8\uFF08\u53EF\u9009\uFF09",
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("textarea", { rows: 2, value: sealNote, placeholder: "\u6BD4\u5982\uFF1A\u5DF2\u642C\u5230\u65B0\u7535\u8111", onChange: (e) => setSealNote(e.target.value) })
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "row-actions", children: [
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Btn, { variant: "danger", disabled: Boolean(busy), onClick: () => void doSeal(), children: busy === "seal" ? "\u5C01\u5B58\u4E2D\u2026" : "\u786E\u8BA4\u5C01\u5B58\uFF08\u6539\u4E3A\u53EA\u8BFB\uFF09" }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Btn, { disabled: Boolean(busy), onClick: () => {
          setSealArmed(false);
          setSealNote("");
        }, children: "\u53D6\u6D88" })
      ] })
    ] }) : /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)(import_jsx_runtime13.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("p", { className: "note", children: "\u642C\u5BB6\u6216\u9000\u623F\u62FF\u5230\u5305\u4E4B\u540E\uFF0C\u628A\u65E7\u5C4B\u5C01\u5B58\u4E3A\u53EA\u8BFB\uFF0C\u907F\u514D\u65E7\u5BB6\u548C\u65B0\u5BB6\u540C\u65F6\u201C\u6D3B\u7740\u201D\u3002\u5C01\u5B58\u53EA\u5F71\u54CD\u63D2\u4EF6\u4FA7\uFF1A\u667A\u80FD\u4F53\u5199\u7C7B\u5DE5\u5177\u3001\u754C\u9762\u5199\u5165\u4E0E\u4E00\u952E\u5165\u4F4F\u88AB\u62D2\u7EDD\uFF0C\u540E\u53F0 rofm\u3001\u5468\u56DE\u987E\u4E0E\u4F5C\u606F\u63D0\u9192\u6682\u505C\u3002" }),
      /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("p", { className: "note", children: "\u53EF\u9006\uFF1A\u968F\u65F6\u70B9\u300C\u89E3\u9664\u5C01\u5B58\u300D\u6062\u590D\uFF0C\u4E0D\u5220\u9664\u6587\u4EF6\uFF0C\u4E5F\u4E0D\u6539\u7CFB\u7EDF\u6587\u4EF6\u6743\u9650\u3002\u5C01\u5B58\u72B6\u6001\u4E0D\u4F1A\u968F\u6574\u5C4B\u5305\u6216\u9000\u623F\u5305\u5E26\u5230\u65B0\u5BB6\u3002\u9000\u623F\u8D70\u300C\u786E\u8BA4\u4EA4\u4ED8\u300D\u540E\u4F1A\u6C38\u4E45\u5C01\u5B58\uFF08\u4E0D\u53EF\u9006\uFF09\uFF0C\u4E0D\u662F\u8FD9\u4E2A\u6309\u94AE\u3002" }),
      !view?.move && !request ? /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("p", { className: "note note-warn", children: "\u8FD8\u6CA1\u6709\u6253\u5305\u6574\u5C4B\u6216\u9000\u623F\u884C\u674E\u5305\uFF1B\u5EFA\u8BAE\u5148\u6253\u5305\uFF0C\u518D\u5C01\u5B58\u539F\u5C4B\u3002" }) : null,
      /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "row-actions", children: [
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Btn, { variant: "danger", disabled: Boolean(busy) || !view, onClick: () => setSealArmed(true), children: "\u5C01\u5B58\u539F\u5C4B" }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: "note", children: "\u70B9\u4E86\u4E4B\u540E\u8FD8\u4F1A\u518D\u786E\u8BA4\u4E00\u6B21\uFF0C\u9632\u6B62\u6309\u9519" })
      ] })
    ] }) }) }),
    /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Panel, { title: "\u4E00\u952E\u5165\u4F4F", sub: "\u5C55\u5F00\u884C\u674E\u5305\uFF0C\u5BFC\u5165\u4EBA\u683C\u3001\u8BB0\u5FC6\u3001\u79C1\u4EBA\u7A7A\u95F4\u4E0E\u5907\u4EFD\u5F52\u6863", children: /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "stack", children: [
      sealed ? /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("p", { className: "note note-warn", children: retired ? "\u539F\u5C4B\u5DF2\u968F\u9000\u623F\u6C38\u4E45\u5C01\u5B58\uFF08\u4E0D\u53EF\u9006\uFF09\uFF0C\u4E00\u952E\u5165\u4F4F\u4E0D\u53EF\u7528\uFF1B\u8BF7\u76F4\u63A5\u628A\u884C\u674E\u5305\u5165\u4F4F\u5230\u65B0\u5BB6\u3002" : "\u539F\u5C4B\u5DF2\u5C01\u5B58\uFF0C\u4E00\u952E\u5165\u4F4F\u6682\u4E0D\u53EF\u7528\uFF1B\u8BF7\u5148\u5728\u4E0A\u65B9\u300C\u5C01\u5B58\u539F\u5C4B\u300D\u91CC\u89E3\u9664\u5C01\u5B58\u3002" }) : null,
      /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("p", { className: "note", children: [
        "\u9009\u4E00\u4E2A\u9000\u623F\u884C\u674E\u5305\uFF08\u6216\u6574\u5C4B\u642C\u5BB6\u5305\uFF09\u3002\u7A7A\u5BB6\u76F4\u63A5\u5C55\u5F00\uFF1B\u5DF2\u6709\u6863\u6848\u4F1A\u5148\u81EA\u52A8\u5907\u4EFD\u5230 ",
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("code", { children: "\u5907\u4EFD/\u5165\u4F4F\u524D-*.zip" }),
        "\uFF0C\u786E\u8BA4\u540E\u518D\u8986\u76D6\u3002\u642C\u5BB6\u5305\u53EA\u80FD\u5165\u4F4F\u5230\u7A7A\u5BB6\u3002"
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("p", { className: "note", children: [
        "\u65B0\u9000\u623F\u5305\u53EA\u5E26\u300C\u4EBA\u300D\uFF0C\u4E0D\u4F1A\u6E05\u76EE\u6807\u5BB6\u5DF2\u6709\u7684\u516C\u5171\u533A\u57DF / 0 \u7EA7\u5BAA\u6CD5\u76EE\u5F55\uFF1B\u5305\u91CC\u7684\u5907\u4EFD\u5F52\u6863\u4F1A\u5728\u5165\u4F4F\u65F6\u5148\u6821\u9A8C sha256\u3001\u518D\u8FD8\u539F\u5230 ",
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("code", { children: "\u5907\u4EFD/<runId>/" }),
        "\u3002\u65E7\u5305\uFF080.2.3\uFF0C\u542B\u516C\u5171\u533A\u57DF/\u5BAA\u6CD5\uFF09\u4ECD\u53EF\u5165\u4F4F\uFF0C\u6CBF\u7528\u65E7\u8986\u76D6\u884C\u4E3A\u3002"
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("p", { className: "note", children: [
        "\u542B\u5907\u4EFD\u7684\u5927\u5305\uFF08\u4E0A\u9650 9 MB \u7684\u754C\u9762\u4F20\u5165\u653E\u4E0D\u4E0B\uFF09\u8BF7\u4ECE\u78C1\u76D8\u5165\u4F4F\uFF1A\u5728\u63D2\u4EF6\u76EE\u5F55\u8FD0\u884C ",
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("code", { children: "node scripts/checkin-package.mjs <\u5305\u8DEF\u5F84> --root <\u65B0\u5BB6\u6839\u76EE\u5F55>" }),
        "\uFF08\u53EF\u52A0 ",
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("code", { children: "--replace" }),
        "\uFF09\uFF1B\u5B83\u4F1A\u6D41\u5F0F\u6821\u9A8C\u6574\u5305\u5E76\u8FD8\u539F\u5907\u4EFD\u3002"
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("label", { className: "field field-block", children: [
        "\u5165\u4F4F\u5230\u76EE\u6807\u6839\u76EE\u5F55\uFF08\u53EF\u9009\uFF09",
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
          "input",
          {
            value: targetRoot,
            placeholder: "\u7559\u7A7A = \u5F53\u524D\u6839\u76EE\u5F55\uFF1B\u586B\u522B\u7684\u76EE\u5F55 = \u5165\u4F4F\u5230\u65B0\u5BB6",
            disabled: sealed || Boolean(busy),
            onChange: (e) => setTargetRoot(e.target.value)
          }
        )
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("p", { className: "note", children: "\u586B\u4E86\u522B\u7684\u76EE\u5F55\uFF1A\u5165\u4F4F\u5230\u90A3\u4E2A\u6839\u76EE\u5F55\uFF08\u987B\u4E3A\u7A7A\uFF0C\u6216\u52FE\u9009\u8986\u76D6\u5DF2\u6709\u6863\u6848\uFF09\uFF1B\u6210\u529F\u540E\u628A\u5B83\u8BBE\u4E3A\u4E0B\u6B21\u542F\u52A8\u7684\u6839\u76EE\u5F55\uFF1B\u91CD\u542F DSH \u624D\u4F1A\u5207\u8FC7\u53BB\uFF0C\u5F53\u524D\u5BB6\u4E0D\u52A8\u3002" }),
      /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
        "input",
        {
          ref: fileRef,
          className: "package-file-input",
          type: "file",
          accept: ".zip,application/zip",
          "aria-label": "\u9009\u62E9\u9000\u623F\u884C\u674E\u5305\u6216\u6574\u5C4B\u642C\u5BB6\u5305",
          disabled: sealed || Boolean(busy),
          onChange: (e) => void pickFile(e.target.files?.[0])
        }
      ),
      busy === "inspect" ? /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("p", { className: "note", children: "\u6B63\u5728\u6821\u9A8C\u884C\u674E\u5305\u2026" }) : null,
      picked ? /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "package-card", children: [
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "package-head", children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("strong", { children: picked.name }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Chip, { tone: "ok", children: "\u6821\u9A8C\u901A\u8FC7" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "note", children: [
          picked.summary.kind === "move" ? "\u6574\u5C4B\u642C\u5BB6\u5305" : "\u9000\u623F\u884C\u674E\u5305",
          " \xB7 ",
          fmtTime(picked.summary.createdAt, timeZone),
          " \xB7 ",
          bytesText(picked.summary.bytes),
          " \xB7 ",
          picked.summary.files,
          " \u4E2A\u6587\u4EF6"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "note", children: [
          "\u4EBA\u683C ",
          picked.summary.counts.persona ?? 0,
          " \xB7 \u8BB0\u5FC6\u6BB5 ",
          picked.summary.counts.segments ?? 0,
          " \xB7 \u539F\u6587 ",
          picked.summary.counts.originals ?? 0,
          " \xB7 \u9601\u697C ",
          picked.summary.counts.attic ?? 0,
          " \xB7 \u94A5\u5319\u6263 ",
          picked.summary.counts.keyring ?? 0,
          picked.summary.includesPrivateSpaces ? " \xB7 \u79C1\u4EBA\u7A7A\u95F4 " + (picked.summary.counts.spaces ?? 0) : " \xB7 \u65E7\u5305\uFF08\u4E0D\u542B\u79C1\u4EBA\u7A7A\u95F4\uFF09",
          picked.summary.includesPublicArea ? " \xB7 \u516C\u5171\u533A\u57DF " + (picked.summary.counts.publicArea ?? 0) : "",
          picked.summary.includesAudit ? " \xB7 \u5BA1\u8BA1 " + (picked.summary.counts.audit ?? 0) : "",
          picked.summary.archive ? " \xB7 \u5907\u4EFD\u5F52\u6863 " + picked.summary.archive.runCount + " \u4EFD\uFF08" + bytesText(picked.summary.archive.bytes) + "\uFF09" : "",
          picked.summary.legacyCheckout ? " \xB7 \u65E7\u7248\u9000\u623F\u5305\uFF08\u542B\u516C\u5171\u533A\u57DF/\u5BAA\u6CD5\uFF09" : "",
          picked.summary.homeName ? " \xB7 \u6765\u81EA\u300C" + picked.summary.homeName + "\u300D" : ""
        ] }),
        usingOtherRoot ? picked.summary.kind === "move" ? /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("p", { className: "note note-warn", children: "\u5165\u4F4F\u5230\u522B\u7684\u6839\u76EE\u5F55\uFF1A\u6574\u5C4B\u642C\u5BB6\u5305\u8981\u6C42\u76EE\u6807\u76EE\u5F55\u4E3A\u7A7A\uFF1B\u76EE\u6807\u4E0D\u662F\u7A7A\u5BB6\u4F1A\u88AB\u62D2\u7EDD\u3002" }) : /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("label", { className: "field field-inline", children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("input", { type: "checkbox", checked: replace, onChange: (e) => setReplace(e.target.checked) }),
          "\u76EE\u6807\u76EE\u5F55\u5DF2\u6709\u6863\u6848\u65F6\u8986\u76D6\uFF08\u5148\u81EA\u52A8\u5907\u4EFD\uFF09"
        ] }) : moveIntoNonEmpty ? /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("p", { className: "note note-warn", children: "\u8FD9\u662F\u6574\u5C4B\u642C\u5BB6\u5305\uFF0C\u53EA\u80FD\u5165\u4F4F\u7A7A\u5BB6\u3002\u5F53\u524D\u5BB6\u5DF2\u6709\u6863\u6848\uFF1A\u8BF7\u5148\u9000\u623F\u62FF\u5230\u884C\u674E\u5305\uFF0C\u6216\u6362\u4E00\u4E2A\u7A7A\u5BB6\u3002" }) : view && !view.home.pristine ? /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("label", { className: "field field-inline", children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("input", { type: "checkbox", checked: replace, onChange: (e) => setReplace(e.target.checked) }),
          "\u8986\u76D6\u8FD9\u4E2A\u5BB6\u73B0\u6709\u7684\u6863\u6848\uFF08\u5148\u81EA\u52A8\u5907\u4EFD\uFF09"
        ] }) : null,
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "row-actions", children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Btn, { variant: "primary", disabled: Boolean(busy) || sealed || !view || moveIntoNonEmpty || needsReplace, onClick: () => void doCheckin(), children: busy === "checkin" ? "\u5165\u4F4F\u4E2D\u2026" : "\u4E00\u952E\u5165\u4F4F" }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Btn, { disabled: Boolean(busy), onClick: () => setPicked(null), children: "\u53D6\u6D88" })
        ] })
      ] }) : null,
      checkin ? /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "package-card", children: [
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "package-head", children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("strong", { children: "\u5165\u4F4F\u5B8C\u6210" }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)(Chip, { tone: "ok", children: [
            "\u5BFC\u5165 ",
            checkin.imported,
            " \u4E2A\u6587\u4EF6"
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "note", children: [
          "\u5165\u4F4F\u524D\uFF1A\u8BB0\u5FC6\u6BB5 ",
          checkin.before.segments,
          " / \u94A5\u5319\u6263 ",
          checkin.before.keyring,
          " / \u79C1\u4EBA\u7A7A\u95F4 ",
          checkin.before.spaces ?? 0,
          " / \u516C\u5171\u533A\u57DF ",
          checkin.before.publicArea ?? 0,
          " \u2192 \u5165\u4F4F\u540E\uFF1A\u8BB0\u5FC6\u6BB5 ",
          checkin.after.segments,
          " / \u94A5\u5319\u6263 ",
          checkin.after.keyring,
          " / \u79C1\u4EBA\u7A7A\u95F4 ",
          checkin.after.spaces ?? 0,
          " / \u516C\u5171\u533A\u57DF ",
          checkin.after.publicArea ?? 0
        ] }),
        checkin.backup ? /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "note", children: [
          "\u539F\u6863\u6848\u5DF2\u5907\u4EFD\u5230 ",
          checkin.backup.file
        ] }) : null,
        checkin.restoredBackups ? /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "note", children: [
          "\u5907\u4EFD\u5F52\u6863\u5DF2\u6821\u9A8C\u5E76\u8FD8\u539F\uFF1A",
          checkin.restoredBackups.runCount,
          " \u4EFD\u3001",
          checkin.restoredBackups.fileCount,
          " \u4E2A\u6587\u4EF6\uFF08",
          bytesText(checkin.restoredBackups.rawBytes),
          "\uFF09\u2192 ",
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("code", { children: "\u5907\u4EFD/<runId>/" })
        ] }) : null,
        checkin.rootChangedTo ? /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "note note-warn", children: [
          "\u5DF2\u5165\u4F4F\u5230\u65B0\u6839\u76EE\u5F55\uFF1A",
          checkin.rootChangedTo,
          "\u3002\u91CD\u542F DSH \u540E\u751F\u6548\uFF1B\u5F53\u524D\u754C\u9762\u8BFB\u5230\u7684\u8FD8\u662F\u65E7\u5BB6\u3002"
        ] }) : null
      ] }) : null
    ] }) }),
    gate ? /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
      Modal,
      {
        title: ARCHIVE_GATE[gate].title,
        width: 600,
        onClose: closeGate,
        body: /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "stack", children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("p", { className: "note", children: "\u6574\u5C4B\u5305\u548C\u9000\u623F\u5305\u53EA\u5305\u542B\u6B64\u523B\u5DF2\u7ECF\u5F52\u6863\u5230\u6570\u636E\u6839\u91CC\u7684\u5185\u5BB9\uFF1B\u8FD8\u6CA1\u5F52\u6863\u7684\u5BF9\u8BDD\u4ECD\u5728 DSH \u7684\u4F1A\u8BDD\u65E5\u5FD7\u91CC\u3002\u5148\u8FD0\u884C\u4E00\u6B21 rofm\uFF0C\u53EF\u4EE5\u628A\u5B83\u4EEC\u6536\u8FDB\u6863\u6848\u697C\u4E0E\u7D22\u5F15\uFF0C\u518D\u751F\u6210\u5305\u3002" }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("p", { className: "note", children: [
            "\u4E0A\u6B21 rofm \u5F52\u6863\uFF1A",
            lastArchiveText,
            rofmRunning ? " \xB7 \u6B63\u5728\u5F52\u6863\u4E2D" : ""
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("p", { className: "note", children: "rofm \u53EF\u80FD\u8981\u4E00\u70B9\u65F6\u95F4\uFF0C\u5907\u4EFD\u4E5F\u4F1A\u53D8\u5927\u3002\u76F4\u63A5\u6253\u5305\u4E0D\u4F1A\u66FF\u4F60\u5F52\u6863\uFF1B\u5982\u679C\u5F52\u6863\u5931\u8D25\uFF0C\u4F1A\u505C\u5728\u8FD9\u91CC\uFF0C\u4E0D\u4F1A\u7EE7\u7EED\u3002" }),
          gateError ? /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("p", { className: "note note-warn", children: gateError }) : null
        ] }),
        footer: /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)(import_jsx_runtime13.Fragment, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Btn, { variant: "primary", disabled: Boolean(busy) || rofmRunning, onClick: () => void archiveThen(), children: busy === "archive" ? "\u5F52\u6863\u4E2D\u2026" : ARCHIVE_GATE[gate].archive }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Btn, { disabled: Boolean(busy), onClick: directGate, children: ARCHIVE_GATE[gate].direct }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Btn, { disabled: busy === "archive", onClick: closeGate, children: "\u53D6\u6D88" })
        ] })
      }
    ) : null
  ] });
}

// client/src/ui/rofm.tsx
var import_react14 = require("react");
var import_jsx_runtime14 = require("react/jsx-runtime");
function CompactionPanel(props) {
  const { service, toast, confirm } = props;
  const [cfg, setCfg] = (0, import_react14.useState)(null);
  const [overridden, setOverridden] = (0, import_react14.useState)([]);
  const [busy, setBusy] = (0, import_react14.useState)(false);
  const load = (0, import_react14.useCallback)(async () => {
    try {
      const c = await service.config();
      setCfg(c.compaction);
      setOverridden(c.compactionOverridden ?? []);
    } catch (e) {
      toast("\u8BFB\u53D6\u538B\u7F29\u8BBE\u7F6E\u5931\u8D25\uFF1A" + String(e.message), "err");
    }
  }, [service, toast]);
  (0, import_react14.useEffect)(() => {
    void load();
  }, [load]);
  if (!cfg) return /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(Panel, { title: "\u538B\u7F29\u8BBE\u7F6E", children: "\u8BFB\u53D6\u4E2D\u2026" });
  const set = (key, value) => setCfg({ ...cfg, [key]: value });
  const int = (raw, min, max) => Math.max(min, Math.min(max, Math.round(Number(raw) || 0)));
  const save = async () => {
    setBusy(true);
    try {
      const res = await service.updateCompaction({
        enabled: cfg.enabled,
        thresholdRatio: cfg.thresholdRatio,
        keepRounds: cfg.keepRounds,
        contextWindow: cfg.contextWindow,
        notice: cfg.notice,
        archiveBeforeCompact: cfg.archiveBeforeCompact,
        wake: cfg.wake
      });
      setCfg(res.settings);
      setOverridden(res.overridden);
      toast("\u538B\u7F29\u8BBE\u7F6E\u5DF2\u4FDD\u5B58\uFF0C\u7ACB\u523B\u751F\u6548", "ok");
    } catch (e) {
      toast("\u4FDD\u5B58\u5931\u8D25\uFF1A" + String(e.message), "err");
    } finally {
      setBusy(false);
    }
  };
  const reset = () => {
    confirm({
      title: "\u6062\u590D\u9ED8\u8BA4\u538B\u7F29\u8BBE\u7F6E",
      body: /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("div", { className: "stack", children: /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("p", { children: "\u754C\u9762\u6539\u8FC7\u7684\u538B\u7F29\u8BBE\u7F6E\u4F1A\u5168\u90E8\u64A4\u9500\uFF0C\u56DE\u5230\u6302\u8F7D\u914D\u7F6E\uFF08cordis.patch.yml\uFF09\u91CC\u7684\u503C\u3002" }) }),
      onOk: () => {
        void (async () => {
          setBusy(true);
          try {
            const res = await service.updateCompaction({ reset: true });
            setCfg(res.settings);
            setOverridden(res.overridden);
            toast("\u5DF2\u6062\u590D\u9ED8\u8BA4\u538B\u7F29\u8BBE\u7F6E", "ok");
          } catch (e) {
            toast("\u6062\u590D\u5931\u8D25\uFF1A" + String(e.message), "err");
          } finally {
            setBusy(false);
          }
        })();
      }
    });
  };
  return /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(
    Panel,
    {
      title: "\u538B\u7F29\u8BBE\u7F6E",
      sub: "\u6539\u5B8C\u7ACB\u523B\u751F\u6548\uFF0C\u4E0D\u7528\u91CD\u542F",
      actions: /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)(import_jsx_runtime14.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(Btn, { disabled: busy, onClick: reset, children: "\u6062\u590D\u9ED8\u8BA4" }),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(Btn, { variant: "primary", disabled: busy, onClick: () => void save(), children: busy ? "\u4FDD\u5B58\u4E2D\u2026" : "\u4FDD\u5B58\u8BBE\u7F6E" })
      ] }),
      children: /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { className: "stack", children: [
        overridden.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("p", { className: "note", children: [
          "\u754C\u9762\u6539\u8FC7\uFF1A",
          overridden.join("\u3001")
        ] }) : /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("p", { className: "note", children: "\u5F53\u524D\u5168\u90E8\u53D6\u6302\u8F7D\u914D\u7F6E\u7684\u503C\u3002" }),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("label", { className: "field field-inline", children: [
          /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("input", { type: "checkbox", checked: cfg.enabled, onChange: (e) => set("enabled", e.target.checked) }),
          "\u542F\u7528\u81EA\u52A8\u538B\u7F29\uFF08\u4E3B\u4F1A\u8BDD\u7A7A\u95F2\u65F6\u91CF\u538B\u529B\uFF0C\u5230\u9608\u503C\u5C31\u538B\uFF09"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("label", { className: "field field-block", children: [
          "\u9608\u503C\uFF08\u4E0A\u4E0B\u6587\u7528\u5230\u7A97\u53E3\u7684\u767E\u5206\u4E4B\u591A\u5C11\u5C31\u538B\u7F29\uFF09",
          /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(
            "input",
            {
              type: "number",
              min: 1,
              max: 99,
              value: Math.round(cfg.thresholdRatio * 100),
              onChange: (e) => set("thresholdRatio", int(e.target.value, 1, 99) / 100)
            }
          )
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("label", { className: "field field-block", children: [
          "\u4FDD\u7559\u6700\u8FD1\u51E0\u8F6E\u5BF9\u8BDD\u4E0D\u538B\u7F29",
          /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("input", { type: "number", min: 1, max: 500, value: cfg.keepRounds, onChange: (e) => set("keepRounds", int(e.target.value, 1, 500)) })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("label", { className: "field field-block", children: [
          "\u4E0A\u4E0B\u6587\u7A97\u53E3\uFF08token\uFF1B0 = \u7528\u5BBF\u4E3B\u62A5\u544A\u7684\u7A97\u53E3\uFF0C\u5BBF\u4E3B\u6CA1\u62A5\u6309 ",
          cfg.fallbackContextWindow,
          "\uFF09",
          /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(
            "input",
            {
              type: "number",
              min: 0,
              value: cfg.contextWindow,
              onChange: (e) => set("contextWindow", int(e.target.value, 0, 1e8))
            }
          )
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("label", { className: "field field-block", children: [
          "\u6BCF\u6B21\u538B\u7F29\u540E\u53D1\u7ED9\u4E3B\u4F1A\u8BDD\u7684\u4E00\u53E5\u8BDD",
          /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("textarea", { rows: 2, value: cfg.notice, onChange: (e) => set("notice", e.target.value) })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("label", { className: "field field-inline", children: [
          /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("input", { type: "checkbox", checked: cfg.archiveBeforeCompact, onChange: (e) => set("archiveBeforeCompact", e.target.checked) }),
          "\u538B\u7F29\u524D\u5148\u8DD1\u4E00\u6B21 rofm \u5F52\u6863\uFF08\u4E0D\u52FE\u9009\u5C31\u4E0D\u8BF4\u300C\u8BB0\u5FC6\u5DF2\u7ECF\u6536\u5F55\u300D\uFF09"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("label", { className: "field field-inline", children: [
          /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("input", { type: "checkbox", checked: cfg.wake, onChange: (e) => set("wake", e.target.checked) }),
          "\u544A\u77E5\u65F6\u5524\u9192\u4E3B\u4F1A\u8BDD\uFF08\u4E0D\u52FE\u9009\u53EA\u8FDB\u4E0A\u4E0B\u6587\uFF0C\u4E0D\u89E6\u53D1\u65B0\u4E00\u8F6E\u5BF9\u8BDD\uFF09"
        ] })
      ] })
    }
  );
}
function DailyAtPanel(props) {
  const { service, toast, confirm, refresh } = props;
  const [value, setValue] = (0, import_react14.useState)("");
  const [defaultAt, setDefaultAt] = (0, import_react14.useState)("");
  const [overridden, setOverridden] = (0, import_react14.useState)(false);
  const [busy, setBusy] = (0, import_react14.useState)(false);
  const load = (0, import_react14.useCallback)(async () => {
    try {
      const c = await service.config();
      setValue(c.dailyAt);
      setDefaultAt(c.dailyAtDefault);
      setOverridden(c.dailyAtOverridden);
    } catch (e) {
      toast("\u8BFB\u53D6\u5F52\u6863\u65F6\u95F4\u5931\u8D25\uFF1A" + String(e.message), "err");
    }
  }, [service, toast]);
  (0, import_react14.useEffect)(() => {
    void load();
  }, [load]);
  const save = async () => {
    setBusy(true);
    try {
      const res = await service.updateDailyAt({ dailyAt: value });
      setValue(res.dailyAt);
      setOverridden(res.overridden);
      toast("\u65E5\u7EC8\u5F52\u6863\u65F6\u95F4\u5DF2\u6539\uFF1A\u4E0B\u4E00\u6B21\u8FD0\u884C " + res.nextRunAt, "ok");
      await refresh();
    } catch (e) {
      toast("\u4FDD\u5B58\u5931\u8D25\uFF1A" + String(e.message), "err");
    } finally {
      setBusy(false);
    }
  };
  const reset = () => {
    confirm({
      title: "\u6062\u590D\u6302\u8F7D\u914D\u7F6E\u91CC\u7684\u5F52\u6863\u65F6\u95F4",
      body: /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("div", { className: "stack", children: /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("p", { children: [
        "\u754C\u9762\u6539\u8FC7\u7684\u65E5\u7EC8\u65F6\u95F4\u4F1A\u64A4\u9500\uFF0C\u56DE\u5230 cordis.patch.yml \u91CC\u7684 ",
        defaultAt,
        "\u3002"
      ] }) }),
      onOk: () => {
        void (async () => {
          setBusy(true);
          try {
            const res = await service.updateDailyAt({ reset: true });
            setValue(res.dailyAt);
            setOverridden(res.overridden);
            toast("\u5DF2\u6062\u590D\u6302\u8F7D\u914D\u7F6E\u91CC\u7684\u5F52\u6863\u65F6\u95F4\uFF1A" + res.dailyAt, "ok");
            await refresh();
          } catch (e) {
            toast("\u6062\u590D\u5931\u8D25\uFF1A" + String(e.message), "err");
          } finally {
            setBusy(false);
          }
        })();
      }
    });
  };
  return /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(
    Panel,
    {
      title: "\u65E5\u7EC8\u5F52\u6863\u65F6\u95F4",
      sub: overridden ? "\u754C\u9762\u6539\u8FC7\uFF0C\u5DF2\u751F\u6548" : "\u53D6\u6302\u8F7D\u914D\u7F6E",
      actions: /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)(import_jsx_runtime14.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(Btn, { disabled: busy, onClick: reset, children: "\u6062\u590D\u9ED8\u8BA4" }),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(Btn, { variant: "primary", disabled: busy, onClick: () => void save(), children: busy ? "\u4FDD\u5B58\u4E2D\u2026" : "\u4FDD\u5B58\u65F6\u95F4" })
      ] }),
      children: /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { className: "stack", children: [
        /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("label", { className: "field field-block", children: [
          "\u6BCF\u5929\u51E0\u70B9\u8DD1\u5F52\u6863\uFF0824 \u5C0F\u65F6\u5236\uFF09",
          /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("input", { type: "time", value, onChange: (e) => setValue(e.target.value) })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("p", { className: "note", children: [
          "\u6539\u5B8C\u7ACB\u523B\u751F\u6548\uFF0C\u8C03\u5EA6\u5668\u4F1A\u91CD\u65B0\u6392\u7A0B\uFF08\u4E0D\u7528\u91CD\u542F\uFF09\u3002\u6302\u8F7D\u914D\u7F6E\u91CC\u7684\u539F\u503C\u662F ",
          defaultAt,
          "\uFF1B\u8FD9\u91CC\u6539\u7684\u662F\u8FD0\u884C\u671F\u8986\u76D6\uFF0C\u64A4\u9500\u540E\u56DE\u5230\u539F\u503C\u3002"
        ] })
      ] })
    }
  );
}
var WEEKDAYS = [
  { value: 1, label: "\u5468\u4E00" },
  { value: 2, label: "\u5468\u4E8C" },
  { value: 3, label: "\u5468\u4E09" },
  { value: 4, label: "\u5468\u56DB" },
  { value: 5, label: "\u5468\u4E94" },
  { value: 6, label: "\u5468\u516D" },
  { value: 0, label: "\u5468\u65E5" }
];
function WeeklyReviewPanel(props) {
  const { service, toast, confirm } = props;
  const [enabled, setEnabled] = (0, import_react14.useState)(true);
  const [weekday, setWeekday] = (0, import_react14.useState)(0);
  const [time, setTime] = (0, import_react14.useState)("20:00");
  const [defaults, setDefaults] = (0, import_react14.useState)({ enabled: true, weekday: 0, time: "20:00" });
  const [overridden, setOverridden] = (0, import_react14.useState)(false);
  const [nextRunAt, setNextRunAt] = (0, import_react14.useState)(null);
  const [busy, setBusy] = (0, import_react14.useState)(false);
  const load = (0, import_react14.useCallback)(async () => {
    try {
      const c = await service.config();
      setEnabled(c.weeklyReview.enabled);
      setWeekday(c.weeklyReview.weekday);
      setTime(c.weeklyReview.time);
      setDefaults(c.weeklyReview.default);
      setOverridden(c.weeklyReview.overridden);
      setNextRunAt(c.weeklyReview.nextRunAt);
    } catch (e) {
      toast("\u8BFB\u53D6\u5468\u56DE\u987E\u65F6\u95F4\u5931\u8D25\uFF1A" + String(e.message), "err");
    }
  }, [service, toast]);
  (0, import_react14.useEffect)(() => {
    void load();
  }, [load]);
  const save = async () => {
    setBusy(true);
    try {
      const res = await service.updateWeeklyReview({ enabled, weekday, time });
      setEnabled(res.enabled);
      setWeekday(res.weekday);
      setTime(res.time);
      setOverridden(res.overridden);
      setNextRunAt(res.nextRunAt);
      toast(res.enabled ? "\u5468\u56DE\u987E\u5DF2\u8BBE\u4E3A " + WEEKDAYS.find((d) => d.value === res.weekday)?.label + " " + res.time : "\u5468\u56DE\u987E\u5DF2\u5173\u95ED", "ok");
    } catch (e) {
      toast("\u4FDD\u5B58\u5931\u8D25\uFF1A" + String(e.message), "err");
    } finally {
      setBusy(false);
    }
  };
  const reset = () => {
    confirm({
      title: "\u6062\u590D\u6302\u8F7D\u914D\u7F6E\u91CC\u7684\u5468\u56DE\u987E\u8BBE\u7F6E",
      body: /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("p", { children: [
        "\u754C\u9762\u6539\u8FC7\u7684\u5468\u56DE\u987E\u4F1A\u64A4\u9500\uFF0C\u56DE\u5230\u6302\u8F7D\u914D\u7F6E\uFF08",
        defaults.enabled ? `${WEEKDAYS.find((d) => d.value === defaults.weekday)?.label ?? "\u5468\u65E5"} ${defaults.time}` : "\u5173\u95ED",
        "\uFF09\u3002"
      ] }),
      onOk: () => {
        void (async () => {
          setBusy(true);
          try {
            const res = await service.updateWeeklyReview({ reset: true });
            setEnabled(res.enabled);
            setWeekday(res.weekday);
            setTime(res.time);
            setOverridden(res.overridden);
            setNextRunAt(res.nextRunAt);
            toast("\u5DF2\u6062\u590D\u6302\u8F7D\u914D\u7F6E\u91CC\u7684\u5468\u56DE\u987E\u8BBE\u7F6E", "ok");
          } catch (e) {
            toast("\u6062\u590D\u5931\u8D25\uFF1A" + String(e.message), "err");
          } finally {
            setBusy(false);
          }
        })();
      }
    });
  };
  return /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(
    Panel,
    {
      title: "\u5468\u56DE\u987E\u65F6\u95F4",
      sub: overridden ? "\u754C\u9762\u6539\u8FC7\uFF0C\u5DF2\u751F\u6548" : "\u53D6\u6302\u8F7D\u914D\u7F6E",
      actions: /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)(import_jsx_runtime14.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(Btn, { disabled: busy, onClick: reset, children: "\u6062\u590D\u9ED8\u8BA4" }),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(Btn, { variant: "primary", disabled: busy, onClick: () => void save(), children: busy ? "\u4FDD\u5B58\u4E2D\u2026" : "\u4FDD\u5B58\u5468\u56DE\u987E" })
      ] }),
      children: /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { className: "stack", children: [
        /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("label", { className: "field field-inline", children: [
          /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("input", { type: "checkbox", checked: enabled, onChange: (e) => setEnabled(e.target.checked) }),
          "\u5F00\u542F\u5468\u56DE\u987E\u63D0\u9192"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { className: "grid-2", children: [
          /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("label", { className: "field field-block", children: [
            "\u661F\u671F\u51E0",
            /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("select", { value: weekday, disabled: !enabled, onChange: (e) => setWeekday(Number(e.target.value)), children: WEEKDAYS.map((d) => /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("option", { value: d.value, children: d.label }, d.value)) })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("label", { className: "field field-block", children: [
            "\u51E0\u70B9\uFF0824 \u5C0F\u65F6\u5236\uFF09",
            /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("input", { type: "time", value: time, disabled: !enabled, onChange: (e) => setTime(e.target.value) })
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("p", { className: "note", children: [
          "\u5230\u70B9\u4F1A\u63D0\u9192\u4E3B\u4F1A\u8BDD\u4E00\u8D77\u56DE\u770B\u672C\u5468\u5171\u540C\u65E5\u8BB0\uFF08\u6863\u6848\u697C\u4E09\u5C42\uFF09\u3002\u4E0B\u6B21\uFF1A",
          nextRunAt ?? "\u5173\u95ED\u4E2D",
          "\u3002\u6539\u5B8C\u7ACB\u523B\u751F\u6548\uFF0C\u4E0D\u7528\u91CD\u542F\u3002"
        ] })
      ] })
    }
  );
}
function RofmView(props) {
  const { service, toast, confirm, refresh } = props;
  const [reports, setReports] = (0, import_react14.useState)([]);
  const [preview, setPreview] = (0, import_react14.useState)(null);
  const [date, setDate] = (0, import_react14.useState)("");
  const [busy, setBusy] = (0, import_react14.useState)(false);
  const [selfCheck, setSelfCheck] = (0, import_react14.useState)(null);
  const [checking, setChecking] = (0, import_react14.useState)(false);
  const load = (0, import_react14.useCallback)(async () => {
    try {
      const res = await service.rofmReports({ limit: 20 });
      setReports(res.reports);
    } catch (e) {
      toast("\u8BFB\u53D6\u8FD0\u884C\u5386\u53F2\u5931\u8D25\uFF1A" + String(e.message), "err");
    }
  }, [service, toast]);
  (0, import_react14.useEffect)(() => {
    void load();
  }, [load]);
  const runPreview = async () => {
    setBusy(true);
    try {
      setPreview(await service.rofmRun({ date: date || void 0, dryRun: true }));
    } catch (e) {
      toast("\u9884\u89C8\u5931\u8D25\uFF1A" + String(e.message), "err");
    } finally {
      setBusy(false);
    }
  };
  const runSelfCheck = async () => {
    setChecking(true);
    try {
      setSelfCheck(await service.rofmSelfCheck());
    } catch (e) {
      toast("\u81EA\u68C0\u5931\u8D25\uFF1A" + String(e.message), "err");
    } finally {
      setChecking(false);
    }
  };
  const runNow = () => {
    confirm({
      title: "\u7ACB\u5373\u5F52\u6863",
      body: /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { className: "stack", children: [
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("p", { children: "\u8FD9\u4E00\u6B65\u4F1A\u771F\u7684\u5199\u6587\u4EF6\uFF1A\u5907\u6848\u3001\u5907\u4EFD\u3001\u8868/\u91CC\u539F\u6587\u3001\u5171\u540C\u65E5\u8BB0\u5360\u4F4D\u3001\u7D22\u5F15\u91CD\u5EFA\u3001\u94A5\u5319\u6263\u5019\u9009\u3002" }),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("p", { className: "note", children: "\u52A8\u624B\u524D\u4F1A\u5148\u5199\u5907\u6848\u6587\u4EF6\uFF0C\u51FA\u95EE\u9898\u53EF\u4EE5\u6309\u5907\u6848\u91CC\u7684\u6062\u590D\u8DEF\u5F84\u56DE\u9000\u3002" })
      ] }),
      onOk: () => {
        void (async () => {
          setBusy(true);
          try {
            const res = await service.rofmRun({ date: date || void 0, dryRun: false });
            const errors = res.errors ?? [];
            if (errors.length > 0 || res.selfCheck && !res.selfCheck.ok) {
              const n = errors.length || res.selfCheck?.errorCount || 1;
              toast(`\u5F52\u6863\u5B8C\u6210\uFF0C\u4F46\u81EA\u68C0\u53D1\u73B0 ${n} \u4E2A\u9519\u8BEF\uFF1A` + (errors[0]?.error ?? "\u8BF7\u770B\u4E0B\u65B9\u81EA\u68C0 / \u5386\u53F2\u62A5\u544A"), "err");
            } else if (res.selfCheck?.ok) {
              toast("\u5F52\u6863\u5B8C\u6210\uFF0C\u81EA\u68C0\u901A\u8FC7\uFF1A" + res.runId, "ok");
            } else {
              toast("\u5F52\u6863\u5B8C\u6210\uFF1A" + res.runId, "ok");
            }
            await load();
            await refresh();
          } catch (e) {
            toast("\u5F52\u6863\u5931\u8D25\uFF1A" + String(e.message), "err");
          } finally {
            setBusy(false);
          }
        })();
      }
    });
  };
  return /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { className: "stack", children: [
    /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)(Panel, { title: "\u8FD0\u884C\u72B6\u6001", children: [
      /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { className: "stat-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(Stat, { label: "\u4E0A\u6B21\u8FD0\u884C", value: props.overview?.rofm.lastRunAt ?? "\u4ECE\u672A\u8FD0\u884C" }),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(Stat, { label: "\u4E0B\u6B21\u8FD0\u884C", value: props.overview?.rofm.nextRunAt ?? "\u2014", tone: "accent" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { className: "stat-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(Stat, { label: "\u5F53\u524D\u7A97\u53E3\u8D77\u70B9", value: fmtTime(props.overview?.rofm.windowStart, props.timeZone) }),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(Stat, { label: "\u5F85\u8865\u8DD1", value: props.overview?.rofm.catchUp ? "\u662F" : "\u5426" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(DailyAtPanel, { service, toast, confirm, refresh }),
    /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(WeeklyReviewPanel, { service, toast, confirm }),
    /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(CompactionPanel, { service, toast, confirm }),
    /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)(Panel, { title: "\u624B\u52A8\u8FD0\u884C", sub: "\u9ED8\u8BA4\u6309\u65E5\u7EC8\u7A97\u53E3\uFF1B\u586B\u65E5\u671F\u53EF\u5F52\u6863\u67D0\u4E00\u5929", children: [
      /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { className: "search-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("label", { className: "field", children: [
          "\u65E5\u671F",
          /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("input", { type: "date", value: date, onChange: (e) => setDate(e.target.value) })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(Btn, { disabled: busy, onClick: () => void runPreview(), children: "\u9884\u89C8\uFF08dryRun\uFF09" }),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(Btn, { variant: "primary", disabled: busy, onClick: runNow, children: "\u7ACB\u5373\u5F52\u6863" })
      ] }),
      preview ? /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { className: "preview", children: [
        /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { className: "preview-head", children: [
          /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(Chip, { tone: preview.dryRun ? "mute" : "ok", children: preview.dryRun ? "\u9884\u89C8" : "\u5DF2\u6267\u884C" }),
          /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("span", { className: "mono", children: preview.runId }),
          /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("span", { className: "muted", children: [
            "\u7A97\u53E3 ",
            fmtTime(preview.window?.start, props.timeZone),
            " \u2192 ",
            fmtTime(preview.window?.end, props.timeZone)
          ] })
        ] }),
        preview.notes.map((n) => /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("p", { className: "note", children: n }, n)),
        preview.dates.map((d) => /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { className: "preview-day", children: [
          /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { className: "preview-day-head", children: [
            /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("strong", { children: d.date }),
            /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("span", { className: "muted", children: [
              d.events,
              " \u6761\u4E8B\u4EF6 \xB7 ",
              d.sessions.length,
              " \u4E2A\u4F1A\u8BDD"
            ] })
          ] }),
          d.wouldWrite ? /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("ul", { className: "file-list", children: d.wouldWrite.map((f) => /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("li", { className: "mono", children: f }, f)) }) : null
        ] }, d.date))
      ] }) : null
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(
      Panel,
      {
        title: "\u5F52\u6863\u81EA\u68C0",
        sub: "\u8BFB\u56DE\u8868 / \u91CC / \u7D22\u5F15 / \u72B6\u6001 / \u62A5\u544A / \u9601\u697C\u518C\u5B50\u5BF9\u8D26\uFF1B\u9ED8\u8BA4\u518D\u67E5\u4E00\u6B21\u6709\u6CA1\u6709\u5F85\u5F52\u6863\u7684\u65B0\u5BF9\u8BDD",
        actions: /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(Btn, { variant: "primary", disabled: checking || busy, onClick: () => void runSelfCheck(), children: checking ? "\u81EA\u68C0\u4E2D\u2026" : "\u8FD0\u884C\u81EA\u68C0" }),
        children: selfCheck ? /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { className: "stack", children: [
          /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { className: "chips", children: [
            /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(Chip, { tone: !selfCheck.ok ? "err" : selfCheck.warningCount > 0 ? "warn" : "ok", children: !selfCheck.ok ? `\u53D1\u73B0 ${selfCheck.errorCount} \u4E2A\u9519\u8BEF` : selfCheck.warningCount > 0 ? `\u901A\u8FC7\uFF0C\u6709 ${selfCheck.warningCount} \u6761\u63D0\u9192` : "\u5168\u90E8\u901A\u8FC7" }),
            /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)(Chip, { tone: "mute", children: [
              "\u68C0\u67E5 ",
              selfCheck.checks.length,
              " \u9879"
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)(Chip, { tone: "mute", children: [
              "\u63D0\u9192 ",
              selfCheck.warningCount
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(Chip, { tone: "mute", children: fmtTime(selfCheck.checkedAt, props.timeZone) })
          ] }),
          selfCheck.checks.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("table", { className: "table", children: [
            /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("thead", { children: /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("tr", { children: [
              /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("th", { children: "\u68C0\u67E5" }),
              /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("th", { children: "\u7ED3\u679C" }),
              /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("th", { children: "\u8BF4\u660E" })
            ] }) }),
            /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("tbody", { children: selfCheck.checks.map((c) => /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("tr", { children: [
              /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("td", { children: c.title }),
              /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("td", { children: /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(Chip, { tone: !c.ok ? "err" : c.warningCount ? "warn" : "ok", children: !c.ok ? "\u672A\u901A\u8FC7" : c.warningCount ? `\u901A\u8FC7 \xB7 ${c.warningCount} \u63D0\u9192` : "\u901A\u8FC7" }) }),
              /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("td", { children: c.detail || "\u2014" })
            ] }, c.id)) })
          ] }) : null,
          selfCheck.issues.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("ul", { className: "note-list", children: selfCheck.issues.map((it, i) => /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("li", { children: [
            it.level === "error" ? "\u9519\u8BEF" : "\u63D0\u9192",
            "\uFF1A",
            it.message
          ] }, i)) }) : null,
          /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("p", { className: "note", children: "\u81EA\u68C0\u53EA\u8BFB\uFF0C\u4E0D\u6539\u6587\u4EF6\u3002\u5B83\u6838\u5BF9\u7ED3\u6784\u4E0E\u4E00\u81F4\u6027\uFF0C\u4E0D\u5224\u65AD\u6587\u5B57\u5185\u5BB9\u597D\u574F\uFF1B\u300C\u8FD8\u6709\u65B0\u7684\u5BF9\u8BDD\u6CA1\u5F52\u6863\u300D\u53EA\u7B97\u63D0\u9192\uFF0C\u4E0D\u7B97\u9519\u8BEF\u3002" })
        ] }) : /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("p", { className: "note", children: "\u70B9\u300C\u8FD0\u884C\u81EA\u68C0\u300D\u628A\u5DF2\u7ECF\u5F52\u6863\u7684\u8868 / \u91CC / \u7D22\u5F15 / \u72B6\u6001 / \u62A5\u544A / \u9601\u697C\u518C\u5B50\u8BFB\u56DE\u6765\u5BF9\u8D26\uFF0C\u5E76\u786E\u8BA4\u4E0A\u6B21\u5F52\u6863\u4E4B\u540E\u8FD8\u6709\u6CA1\u6709\u65B0\u7684\u5BF9\u8BDD\u6CA1\u6536\u8FDB\u6765\u3002\u53EA\u8BFB\uFF0C\u4E0D\u6539\u6587\u4EF6\u3002" })
      }
    ),
    /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(Panel, { title: "\u5386\u53F2\u62A5\u544A", sub: reports.length + " \u6B21", children: reports.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(Empty, { title: "\u8FD8\u6CA1\u6709\u8FD0\u884C\u8FC7", hint: `\u6BCF\u5929 ${props.overview?.dailyAt ?? "23:55"} \u81EA\u52A8\u8DD1\u4E00\u6B21` }) : /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("table", { className: "table", children: [
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("thead", { children: /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("tr", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("th", { children: "\u8FD0\u884C ID" }),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("th", { children: "\u89E6\u53D1" }),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("th", { children: "\u7A97\u53E3" }),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("th", { children: "\u65E5\u671F" }),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("th", { children: "\u4F1A\u8BDD" }),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("th", { children: "\u9519\u8BEF" }),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("th", { children: "\u81EA\u68C0" })
      ] }) }),
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("tbody", { children: reports.map((r) => /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("tr", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("td", { className: "mono", children: r.runId }),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("td", { children: /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(Chip, { tone: "mute", children: r.trigger }) }),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("td", { className: "mono", children: r.window?.start }),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("td", { className: "mono", children: r.dates.join("\u3001") }),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("td", { children: r.backups }),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("td", { children: r.errors > 0 ? /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(Chip, { tone: "err", children: r.errors }) : "0" }),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("td", { children: r.selfCheckOk === null || r.selfCheckOk === void 0 ? "\u2014" : r.selfCheckOk ? /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(Chip, { tone: r.selfCheckWarnings ? "warn" : "ok", children: r.selfCheckWarnings ? `\u901A\u8FC7 \xB7 ${r.selfCheckWarnings} \u63D0\u9192` : "\u901A\u8FC7" }) : /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(Chip, { tone: "err", children: r.selfCheckErrors || "\u672A\u901A\u8FC7" }) })
      ] }, r.runId)) })
    ] }) })
  ] });
}

// client/src/ui/settings.tsx
var import_react17 = require("react");

// client/src/theme.tsx
var import_react15 = require("react");
var import_jsx_runtime15 = require("react/jsx-runtime");
var THEME_STORAGE_KEY = "ru-wo-su-shu:theme";
var DEFAULT_THEME = "dark";
function normalizeTheme(value) {
  return value === "light" ? "light" : "dark";
}
function readStoredTheme() {
  try {
    return normalizeTheme(globalThis.localStorage?.getItem(THEME_STORAGE_KEY));
  } catch {
    return DEFAULT_THEME;
  }
}
function applyTheme(theme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
}
var ThemeContext = (0, import_react15.createContext)({
  theme: DEFAULT_THEME,
  setTheme: () => {
  },
  toggleTheme: () => {
  }
});
function ThemeProvider(props) {
  const [theme, setThemeState] = (0, import_react15.useState)(() => {
    const initial = readStoredTheme();
    applyTheme(initial);
    return initial;
  });
  const setTheme = (0, import_react15.useCallback)((next) => {
    const normalized = normalizeTheme(next);
    setThemeState(normalized);
    applyTheme(normalized);
    try {
      globalThis.localStorage?.setItem(THEME_STORAGE_KEY, normalized);
    } catch {
    }
  }, []);
  const toggleTheme = (0, import_react15.useCallback)(() => {
    setTheme(theme === "dark" ? "light" : "dark");
  }, [theme, setTheme]);
  (0, import_react15.useEffect)(() => {
    applyTheme(theme);
  }, [theme]);
  (0, import_react15.useEffect)(() => {
    const onStorage = (event) => {
      if (event.key !== THEME_STORAGE_KEY || !event.newValue) return;
      const next = normalizeTheme(event.newValue);
      setThemeState(next);
      applyTheme(next);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  const value = (0, import_react15.useMemo)(
    () => ({ theme, setTheme, toggleTheme }),
    [theme, setTheme, toggleTheme]
  );
  return /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(ThemeContext.Provider, { value, children: props.children });
}
function useTheme() {
  return (0, import_react15.useContext)(ThemeContext);
}

// client/src/branding.tsx
var import_react16 = require("react");
var import_jsx_runtime16 = require("react/jsx-runtime");
var BRANDING_STORAGE_KEY = "ru-wo-su-shu:branding";
var BRANDING_LIMITS = {
  brandMark: 4,
  brandTitle: 12,
  coverTitle: 12,
  coverQuote: 80
};
var DEFAULT_BRANDING = {
  brandMark: "\u4E66",
  brandTitle: "\u5982\u6211\u6240\u4E66",
  coverTitle: "\u5982\u6211\u6240\u4E66",
  coverQuote: "\u628A\u6563\u843D\u7684\u65E5\u5B50\u3001\u94A5\u5319\u4E0E\u56DE\u58F0\uFF0C\n\u6536\u8FDB\u4E00\u672C\u53EF\u4EE5\u4EB2\u624B\u7FFB\u5F00\u7684\u4E66\u3002"
};
var BRANDING_KEYS = ["brandMark", "brandTitle", "coverTitle", "coverQuote"];
var cleanLine = (value, limit) => Array.from(value.replace(/\s+/g, " ").trim()).slice(0, limit).join("");
var cleanQuote = (value, limit) => Array.from(
  value.replace(/\r\n?/g, "\n").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim()
).slice(0, limit).join("");
function normalizeBranding(input) {
  const raw = input && typeof input === "object" ? input : {};
  const pick = (key) => {
    const value = raw[key];
    if (typeof value !== "string") return DEFAULT_BRANDING[key];
    const cleaned = key === "coverQuote" ? cleanQuote(value, BRANDING_LIMITS[key]) : cleanLine(value, BRANDING_LIMITS[key]);
    return cleaned || DEFAULT_BRANDING[key];
  };
  return {
    brandMark: pick("brandMark"),
    brandTitle: pick("brandTitle"),
    coverTitle: pick("coverTitle"),
    coverQuote: pick("coverQuote")
  };
}
function readStoredBranding() {
  try {
    const stored = window.localStorage.getItem(BRANDING_STORAGE_KEY);
    if (!stored) return DEFAULT_BRANDING;
    return normalizeBranding(JSON.parse(stored));
  } catch {
    return DEFAULT_BRANDING;
  }
}
function announceBrandingChange() {
  try {
    window.dispatchEvent(new Event("ru-wo-su-shu:branding-changed"));
  } catch {
  }
}
function brandingOverridden(branding) {
  return BRANDING_KEYS.filter((key) => branding[key] !== DEFAULT_BRANDING[key]);
}
var BrandingContext = (0, import_react16.createContext)({
  branding: DEFAULT_BRANDING,
  saveBranding: () => {
  },
  resetBranding: () => {
  }
});
function BrandingProvider({ children }) {
  const [branding, setBranding] = (0, import_react16.useState)(readStoredBranding);
  const saveBranding = (0, import_react16.useCallback)((next) => {
    const normalized = normalizeBranding(next);
    setBranding(normalized);
    try {
      window.localStorage.setItem(BRANDING_STORAGE_KEY, JSON.stringify(normalized));
    } catch {
    }
    announceBrandingChange();
  }, []);
  const resetBranding = (0, import_react16.useCallback)(() => {
    setBranding(DEFAULT_BRANDING);
    try {
      window.localStorage.removeItem(BRANDING_STORAGE_KEY);
    } catch {
    }
    announceBrandingChange();
  }, []);
  (0, import_react16.useEffect)(() => {
    const onStorage = (event) => {
      if (event.key !== BRANDING_STORAGE_KEY) return;
      if (!event.newValue) {
        setBranding(DEFAULT_BRANDING);
        announceBrandingChange();
        return;
      }
      try {
        setBranding(normalizeBranding(JSON.parse(event.newValue)));
        announceBrandingChange();
      } catch {
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  const value = (0, import_react16.useMemo)(() => ({ branding, saveBranding, resetBranding }), [branding, saveBranding, resetBranding]);
  return /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(BrandingContext.Provider, { value, children });
}
function useBranding() {
  return (0, import_react16.useContext)(BrandingContext);
}

// client/src/ui/settings.tsx
var import_jsx_runtime17 = require("react/jsx-runtime");
var WEEKDAYS2 = ["\u5468\u65E5", "\u5468\u4E00", "\u5468\u4E8C", "\u5468\u4E09", "\u5468\u56DB", "\u5468\u4E94", "\u5468\u516D"];
var MOUNTS = [
  { slot: "sidebar.panellist", ver: "0.3.x", use: "\u5DE6\u4FA7\u680F\u5168\u5C40\u5165\u53E3\u7EC4\u7684\u300C\u6863\u6848\u697C\u300D\u56FE\u6807\uFF08id=ru-wo-su-shu\uFF0Corder 5\uFF0C\u5728\u300C\u63D2\u4EF6\u300D\u4E0E\u300C\u81EA\u52A8\u5316\u4EFB\u52A1\u300D\u4E4B\u95F4\uFF09" },
  { slot: "main", ver: "0.3.x", use: "\u4E3B\u533A\u6574\u9875\u5168\u5C40\u9762\u677F\uFF1A\u5982\u6211\u6240\u4E66\uFF08keyed slot\uFF0Cid=ru-wo-su-shu\uFF09" }
];
function TermsPanel(props) {
  const { service, toast } = props;
  const { terms, setTerms } = useTermsContext();
  const [agentDraft, setAgentDraft] = (0, import_react17.useState)(terms.agent);
  const [adminTerm, setAdminTerm] = (0, import_react17.useState)(terms.admin);
  const [busy, setBusy] = (0, import_react17.useState)(false);
  const reload = (0, import_react17.useCallback)(async () => {
    try {
      const view = await service.terms();
      setAgentDraft(view.terms.agent);
      setAdminTerm(view.terms.admin);
    } catch {
    }
  }, [service]);
  (0, import_react17.useEffect)(() => {
    setAgentDraft(terms.agent);
    void reload();
  }, [terms.agent, reload]);
  const save = async (reset) => {
    setBusy(true);
    try {
      const res = await service.updateTerms(reset ? { reset: true } : { agent: agentDraft });
      setTerms(res.terms);
      setAgentDraft(res.terms.agent);
      setAdminTerm(res.terms.admin);
      toast(reset ? "\u5BF9\u667A\u80FD\u4F53\u7684\u79F0\u547C\u5DF2\u6062\u590D\u9ED8\u8BA4" : "\u79F0\u547C\u5DF2\u6539\uFF1A\u754C\u9762\u3001\u5C0F\u7EB8\u6761\u3001\u8BB0\u4E8B\u7C3F\u548C\u5DE5\u5177\u8BF4\u660E\u90FD\u8DDF\u7740\u53D8", "ok");
    } catch (e) {
      toast("\u4FDD\u5B58\u5931\u8D25\uFF1A" + String(e.message), "err");
    } finally {
      setBusy(false);
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(
    Panel,
    {
      title: "\u79F0\u547C",
      sub: term("\u4E24\u4E2A\u65B9\u5411 \xB7 \u5404\u5F52\u5404\u7684\u4E3B\u4EBA"),
      actions: /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(import_jsx_runtime17.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Btn, { disabled: busy, onClick: () => void save(true), children: "\u6062\u590D\u9ED8\u8BA4" }),
        /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Btn, { variant: "primary", disabled: busy, onClick: () => void save(false), children: busy ? "\u4FDD\u5B58\u4E2D\u2026" : "\u4FDD\u5B58\u79F0\u547C" })
      ] }),
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("p", { className: "note", children: term(
          "\u79F0\u547C\u6309\u65B9\u5411\u5206\u4E24\u4EFD\u3001\u5404\u5F52\u5404\u7684\u4E3B\u4EBA\uFF1A\u4F60\u600E\u4E48\u53EB\u667A\u80FD\u4F53\uFF0C\u7531\u4F60\u5728\u8FD9\u91CC\u6539\uFF1B\u667A\u80FD\u4F53\u600E\u4E48\u53EB\u4F60\uFF0C\u7531\u4E3B\u4F1A\u8BDD\u81EA\u5DF1\u5199\u5728\u300C\u6211\u8FD9\u4E2A\u4EBA\u300D\u7684 ## \u79F0\u547C \u91CC\uFF0C\u4F60\u53EA\u8BFB\u3002\u6539\u5B8C\u7ACB\u523B\u5168\u5C40\u751F\u6548\uFF08\u754C\u9762\u6587\u6848\u3001\u5C0F\u7EB8\u6761\u3001\u8BB0\u4E8B\u7C3F\u3001\u7ED9\u6A21\u578B\u770B\u7684\u5DE5\u5177\u8BF4\u660E\uFF09\u3002\u79F0\u547C\u53EA\u662F\u53EB\u6CD5\uFF0C\u4E0D\u662F\u540D\u5B57\uFF1A\u4E0D\u4F1A\u6539\u52A8\u4EBA\u683C\u300C\u6211\u662F\u8C01\u300D\u91CC\u7684\u540D\u5B57\u3002"
        ) }),
        /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "stack", children: [
          /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("label", { className: "field field-block", children: [
            term("\u4F60\u5BF9\u667A\u80FD\u4F53\u7684\u79F0\u547C\uFF08\u4F60\u6539\uFF09"),
            /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(
              "input",
              {
                value: agentDraft,
                maxLength: 20,
                placeholder: DEFAULT_TERMS.agent,
                onChange: (e) => setAgentDraft(e.target.value)
              }
            )
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "field field-block", children: [
            /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { children: term("\u667A\u80FD\u4F53\u5BF9\u4F60\u7684\u79F0\u547C\uFF08\u5B83\u5199 \xB7 \u4F60\u53EA\u8BFB\uFF09") }),
            /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("div", { className: "readonly-value", "aria-readonly": "true", children: /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("strong", { children: adminTerm || DEFAULT_TERMS.admin }) }),
            /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("p", { className: "note", children: term("\u8FD9\u4E00\u9879\u5F52\u4E3B\u4F1A\u8BDD\u81EA\u5DF1\u5199\uFF1A\u5B83\u5199\u5728\u300C\u6211\u8FD9\u4E2A\u4EBA\u300D\u7684 ## \u79F0\u547C \u91CC\uFF08\u5BF9\u7BA1\u7406\u5458\u7684\u79F0\u547C\uFF1A\u2026\u2026\uFF09\uFF0C\u754C\u9762\u91CC\u53EA\u8BFB\u3001\u4E0D\u80FD\u6539\u3002\u60F3\u6362\u53EB\u6CD5\uFF0C\u8BF7\u76F4\u63A5\u544A\u8BC9\u4E3B\u4F1A\u8BDD\uFF0C\u7531\u5B83\u81EA\u5DF1\u6539\u3002") })
          ] })
        ] })
      ]
    }
  );
}
var FRONT_DESK_DEFAULT_FIELDS = [
  { key: "askText", label: "\u5F81\u8BE2\uFF08\u7BA1\u7406\u5458\u53D1\u8D77 \xB7 \u7ED9\u5F53\u524D\u4E3B\u684C / \u65E7\u4E3B\u684C\uFF09", hint: "\u7BA1\u7406\u5458\u53D1\u8D77\u65F6\uFF0C\u5F53\u524D\u4E3B\u684C\u6536\u5230\u7684\u5F81\u8BE2\u6587\u6848\uFF1B\u5B83\u540C\u610F\u540E\u624D\u4F1A\u6362\u684C\u3002", rows: 4 },
  { key: "oldText", label: "\u751F\u6548\u540E \xB7 \u7ED9\u65E7\u684C", hint: "\u5F53\u524D\u4E3B\u684C\u540C\u610F\u540E\uFF0C\u65E7\u684C\u6536\u5230\u7684\u5C0F\u7EB8\u6761\u3002", rows: 3 },
  { key: "newText", label: "\u751F\u6548\u540E \xB7 \u7ED9\u65B0\u684C", hint: "\u5F53\u524D\u4E3B\u684C\u540C\u610F\u540E\uFF0C\u65B0\u684C\u6536\u5230\u7684\u5C0F\u7EB8\u6761\u3002", rows: 3 },
  {
    key: "agentOldText",
    label: "\u4E3B\u684C\u81EA\u884C\u6362\u684C \xB7 \u65E7\u684C\u6536\u5230\u7684\u5C0F\u7EB8\u6761",
    hint: "\u5F53\u524D\u4E3B\u684C\u4E0D\u7ECF\u7BA1\u7406\u5458\u5F81\u8BE2\u3001\u81EA\u884C\u53D1\u8D77\u6362\u684C\uFF08move_front_desk\uFF09\u65F6\uFF0C\u65E7\u684C\u6536\u5230\u7684\u5C0F\u7EB8\u6761\uFF1B\u4F1A\u8FDB\u5165\u65E7\u684C\u6B63\u6587\u5E76\u5524\u9192\u5B83\u3002",
    rows: 3
  },
  {
    key: "agentNewText",
    label: "\u4E3B\u684C\u81EA\u884C\u6362\u684C \xB7 \u65B0\u684C\u6536\u5230\u7684\u5C0F\u7EB8\u6761",
    hint: "\u5F53\u524D\u4E3B\u684C\u81EA\u884C\u53D1\u8D77\u6362\u684C\uFF08move_front_desk\uFF09\u540E\uFF0C\u65B0\u684C\u6536\u5230\u7684\u5C0F\u7EB8\u6761\uFF1B\u4F1A\u8FDB\u5165\u65B0\u684C\u6B63\u6587\u5E76\u5524\u9192\u5B83\u3002",
    rows: 3
  }
];
var FRONT_DESK_REQUEST_FIELDS = [
  { key: "askText", label: "\u5F81\u8BE2\uFF08\u7ED9\u5F53\u524D\u4E3B\u684C / \u65E7\u4E3B\u684C\uFF09", rows: 4 },
  { key: "oldText", label: "\u751F\u6548\u540E \xB7 \u7ED9\u65E7\u684C\u7684\u5C0F\u7EB8\u6761", rows: 3 },
  { key: "newText", label: "\u751F\u6548\u540E \xB7 \u7ED9\u65B0\u684C\u7684\u5C0F\u7EB8\u6761", rows: 3 }
];
var FRONT_DESK_PLACEHOLDER_HINT = "\u53EF\u7528\u5360\u4F4D\u7B26\uFF1A{{oldId}}\u3001{{oldTitle}}\u3001{{oldShort}}\u3001{{oldSnippet}}\u3001{{oldLastActiveAt}}\u3001{{newId}}\u3001{{newTitle}}\u3001{{newShort}}\u3001{{newSnippet}}\u3001{{newLastActiveAt}}\u3001{{reason}}\u3001{{time}}\u3001{{actor}}\u3001{{actorId}}\u3001{{requestId}}\u3001{{expiresAt}}";
var FRONT_DESK_SOURCE_LABEL = {
  "front-desk": "\u660E\u786E\u9501\u5B9A\uFF08\u4E3B\u684C\uFF09",
  config: "\u914D\u7F6E mainSessionId\uFF08\u4EC5\u9ED8\u8BA4\u6536\u4EF6 \xB7 \u975E\u4E3B\u684C\uFF09",
  auto: "\u81EA\u52A8\u9009\u62E9\uFF08\u4EC5\u9ED8\u8BA4\u6536\u4EF6 \xB7 \u975E\u4E3B\u684C\uFF09"
};
var FRONT_DESK_EVENT_LABEL = {
  requested: { label: "\u53D1\u8D77\u5F81\u8BE2", tone: "warn" },
  changed: { label: "\u5DF2\u6362\u684C", tone: "ok" },
  rejected: { label: "\u88AB\u65E7\u4E3B\u684C\u9A73\u56DE", tone: "err" },
  cancelled: { label: "\u5DF2\u64A4\u56DE", tone: "mute" },
  expired: { label: "\u5DF2\u8FC7\u671F", tone: "mute" },
  stale: { label: "\u5DF2\u5931\u6548", tone: "warn" },
  "agent-moved": { label: "\u4E3B\u684C\u53D1\u8D77\u6362\u684C", tone: "accent" },
  "emergency-changed": { label: "\u6025\u6551\u6539\u6D3E / \u9501\u5B9A\u4E3B\u684C", tone: "warn" },
  "pointer-missing": { label: "\u6307\u9488\u5DF2\u6E05\u9664", tone: "warn" }
};
var frontDeskError = (e) => String(e?.message ?? e);
function frontDeskExtractSessionId(raw) {
  const s = raw.trim();
  if (s === "") return null;
  const m = s.match(/session-[A-Za-z0-9_-]+/i);
  if (m) return m[0].replace(/[-_]+$/u, "");
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)) return `session-${s}`;
  return null;
}
function frontDeskByText(by) {
  if (!by) return "\u2014";
  const kind = typeof by.kind === "string" ? by.kind : "";
  const via = typeof by.via === "string" ? by.via : "";
  const sid = typeof by.sessionId === "string" ? by.sessionId : "";
  const parts = [];
  if (via === "emergency") parts.push("\u7BA1\u7406\u5458\u6025\u6551\u6539\u6D3E");
  else if (via === "initial-lock") parts.push("\u7BA1\u7406\u5458\u9501\u5B9A\u4E3B\u684C");
  else if (kind === "admin") parts.push("\u7BA1\u7406\u5458\u5F81\u8BE2");
  else if (kind === "agent") parts.push("\u5F53\u524D\u4E3B\u684C\u53D1\u8D77");
  else if (kind) parts.push(kind);
  if (via === "old-main-consent") parts.push("\u65E7\u4E3B\u684C\u540C\u610F");
  if (sid) parts.push(sid);
  return parts.join(" \xB7 ") || "\u2014";
}
function FrontDeskLiveChip(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Chip, { tone: props.live ? "ok" : "mute", title: props.live ? "\u5BBF\u4E3B\u5F53\u524D\u6709\u8FD9\u5F20\u684C\u7684\u4F1A\u8BDD" : "\u4F1A\u8BDD\u8BB0\u5F55\u5728\u78C1\u76D8\u4E0A\uFF0C\u5F53\u524D\u6CA1\u6709\u8FD0\u884C", children: props.live ? "\u5728\u7EBF" : "\u5DF2\u6301\u4E45\u5316" });
}
function FrontDeskPanel(props) {
  const { service, toast, sealed, timeZone } = props;
  const [view, setView] = (0, import_react17.useState)(null);
  const [loading, setLoading] = (0, import_react17.useState)(true);
  const [busy, setBusy] = (0, import_react17.useState)("");
  const [error, setError] = (0, import_react17.useState)(null);
  const [target, setTarget] = (0, import_react17.useState)("");
  const [reason, setReason] = (0, import_react17.useState)("");
  const [emergencyTarget, setEmergencyTarget] = (0, import_react17.useState)("");
  const [emergencyReason, setEmergencyReason] = (0, import_react17.useState)("");
  const [templatesDraft, setTemplatesDraft] = (0, import_react17.useState)(null);
  const [requestDrafts, setRequestDrafts] = (0, import_react17.useState)(null);
  const loadSeq = (0, import_react17.useRef)(0);
  const load = (0, import_react17.useCallback)(
    async (quiet = false) => {
      const seq = ++loadSeq.current;
      if (!quiet) setLoading(true);
      try {
        const next = await service.frontDesk();
        if (seq !== loadSeq.current) return;
        setView(next);
        setError(null);
      } catch (e) {
        if (seq !== loadSeq.current) return;
        setError(e);
        if (!quiet) toast("\u8BFB\u53D6\u4E3B\u684C\u72B6\u6001\u5931\u8D25\uFF1A" + frontDeskError(e), "err");
      } finally {
        if (seq === loadSeq.current) setLoading(false);
      }
    },
    [service, toast]
  );
  (0, import_react17.useEffect)(() => {
    void load();
  }, [load]);
  const refresh = () => void load();
  const afterMutation = (next) => {
    loadSeq.current += 1;
    setLoading(false);
    setView(next);
    setError(null);
  };
  const submitRequest = async () => {
    if (!view || sealed || busy !== "" || view.pending) return;
    if (!view.mainLocked) {
      toast("\u5F53\u524D\u6CA1\u6709\u660E\u786E\u4E3B\u684C\uFF1A\u8BF7\u5148\u9501\u5B9A\u4E3B\u684C\uFF0C\u6216\u4F7F\u7528\u6025\u6551\u6539\u6D3E\u3002", "err");
      return;
    }
    if (target.trim() === "") {
      toast("\u5148\u9009\u4E00\u5F20\u5019\u9009\u684C\uFF0C\u6216\u7C98\u8D34\u76EE\u6807\u684C\u7684 session ID / \u4F1A\u8BDD\u5730\u5740", "err");
      return;
    }
    const texts = requestDrafts ?? view.templates;
    setBusy("request");
    try {
      const next = await service.requestFrontDesk({
        sessionId: target.trim(),
        reason: reason.trim(),
        askText: texts.askText,
        oldText: texts.oldText,
        newText: texts.newText
      });
      afterMutation(next);
      setTarget("");
      setReason("");
      setRequestDrafts(null);
      toast("\u6362\u684C\u5F81\u8BE2\u5DF2\u53D1\u51FA\uFF1B\u5F53\u524D\u4E3B\u684C\u540C\u610F\u524D\u4E3B\u684C\u4E0D\u53D8\u3002\u5F53\u524D\u4E3B\u684C\u7B54\u590D\u540E\u70B9\u300C\u5237\u65B0\u300D\u770B\u7ED3\u679C\u3002", "ok");
    } catch (e) {
      toast("\u53D1\u8D77\u6362\u684C\u5F81\u8BE2\u5931\u8D25\uFF1A" + frontDeskError(e), "err");
      void load(true);
    } finally {
      setBusy("");
    }
  };
  const cancelPending = async () => {
    if (!view?.pending || sealed || busy !== "") return;
    if (!window.confirm("\u786E\u8BA4\u64A4\u56DE\u8FD9\u6761\u6362\u684C\u5F81\u8BE2\uFF1F\u4E3B\u684C\u4E0D\u4F1A\u53D8\u3002")) return;
    setBusy("cancel");
    try {
      const next = await service.cancelFrontDeskRequest({});
      afterMutation(next);
      toast("\u6362\u684C\u5F81\u8BE2\u5DF2\u64A4\u56DE\uFF1B\u4E3B\u684C\u6CA1\u6709\u53D8\u3002", "ok");
    } catch (e) {
      toast("\u64A4\u56DE\u6362\u684C\u5F81\u8BE2\u5931\u8D25\uFF1A" + frontDeskError(e), "err");
      void load(true);
    } finally {
      setBusy("");
    }
  };
  const submitEmergency = async () => {
    if (!view || sealed || busy !== "") return;
    const mainLocked2 = view.mainLocked === true;
    const actionLabel = mainLocked2 ? "\u6025\u6551\u6539\u6D3E" : "\u9501\u5B9A\u4E3B\u684C";
    const targetId2 = frontDeskExtractSessionId(emergencyTarget);
    const reasonText = emergencyReason.trim();
    if (targetId2 === null) {
      toast("\u5148\u9009\u4E00\u5F20\u5019\u9009\u9876\u5C42\u684C\uFF0C\u6216\u7C98\u8D34\u76EE\u6807\u684C\u7684 session ID / \u4F1A\u8BDD\u5730\u5740", "err");
      return;
    }
    if (reasonText === "") {
      toast(actionLabel + "\u5FC5\u987B\u586B\u5199\u539F\u56E0\uFF08\u6700\u591A 500 \u5B57\uFF09", "err");
      return;
    }
    if (mainLocked2 && view.current?.sessionId === targetId2) {
      toast("\u76EE\u6807\u5C31\u662F\u5F53\u524D\u5DF2\u9501\u5B9A\u7684\u4E3B\u684C\uFF1B\u6025\u6551\u6539\u6D3E\u8BF7\u9009\u53E6\u4E00\u5F20\u9876\u5C42\u684C", "err");
      return;
    }
    const targetDesk = view.candidates.find((c) => c.sessionId === targetId2);
    const targetName = targetDesk?.title ?? targetId2;
    const oldTitle = view.current?.title ?? null;
    const message = [
      `\u786E\u8BA4${actionLabel}\uFF1F`,
      "",
      mainLocked2 && oldTitle ? `\u4F1A\u7ACB\u5373\u628A\u4E3B\u684C\u4ECE\u300C${oldTitle}\u300D\u6539\u4E3A\u300C${targetName}\u300D\uFF08${targetId2}\uFF09\uFF0C\u65E0\u9700\u65E7\u4E3B\u684C\u540C\u610F\u3002` : mainLocked2 ? `\u4F1A\u7ACB\u5373\u628A\u300C${targetName}\u300D\uFF08${targetId2}\uFF09\u8BBE\u4E3A\u65B0\u7684\u4E3B\u684C\uFF0C\u65E0\u9700\u65E7\u4E3B\u684C\u540C\u610F\u3002` : `\u5F53\u524D\u6CA1\u6709\u660E\u786E\u4E3B\u684C\uFF1B\u4F1A\u7ACB\u5373\u628A\u300C${targetName}\u300D\uFF08${targetId2}\uFF09\u9501\u5B9A\u4E3A\u4E3B\u684C\uFF0C\u65E0\u9700\u65E7\u4E3B\u684C\u540C\u610F\u3002`,
      mainLocked2 ? "\u6B63\u5E38\u5F81\u8BE2\u4F1A\u88AB\u53D6\u6D88\uFF08\u4EFB\u4F55\u5F85\u540C\u610F\u7684\u5E38\u89C4\u6362\u684C\u5F81\u8BE2\u4F5C\u5E9F\uFF09\uFF1B\u65E7\u4E3B\u684C\u4F1A\u6536\u5230\u6539\u6D3E\u5C0F\u7EB8\u6761\u3002" : "\u6B63\u5E38\u5F81\u8BE2\u4F1A\u88AB\u53D6\u6D88\uFF08\u5982\u6709\u5F85\u540C\u610F\u7684\u5E38\u89C4\u6362\u684C\u5F81\u8BE2\u5219\u4F5C\u5E9F\uFF09\uFF1B\u65E7\u4E3B\u684C\uFF08\u5982\u6709\uFF09\u4F1A\u6536\u5230\u5C0F\u7EB8\u6761\u3002",
      "",
      `\u539F\u56E0\uFF1A${reasonText}`,
      "",
      "\u786E\u5B9A\u540E\u7ACB\u5373\u751F\u6548\uFF0C\u6B64\u64CD\u4F5C\u4F1A\u8BB0\u5165\u6362\u684C\u7C3F\u4E0E\u8BB0\u4E8B\u7C3F\u3002"
    ].join("\n");
    if (!window.confirm(message)) return;
    setBusy("emergency");
    try {
      const next = await service.emergencySetMainDesk({ sessionId: targetId2, reason: reasonText, confirm: true });
      afterMutation(next);
      setEmergencyTarget("");
      setEmergencyReason("");
      const latest = next.current?.title ?? targetName;
      toast(`${actionLabel}\u5DF2\u751F\u6548\uFF1A\u5F53\u524D\u4E3B\u684C\u662F\u300C${latest}\u300D\uFF0C\u5DF2\u9501\u5B9A\u3002`, "ok");
    } catch (e) {
      toast(`${actionLabel}\u5931\u8D25\uFF1A` + frontDeskError(e), "err");
      void load(true);
    } finally {
      setBusy("");
    }
  };
  const saveTemplates = async () => {
    if (!view || sealed || busy !== "" || !templatesDraft) return;
    const patch = {};
    for (const key of Object.keys(templatesDraft)) {
      if (templatesDraft[key] !== view.templates[key]) patch[key] = templatesDraft[key];
    }
    if (Object.keys(patch).length === 0) {
      setTemplatesDraft(null);
      return;
    }
    setBusy("templates");
    try {
      const next = await service.updateFrontDeskTemplates(patch);
      afterMutation(next);
      setTemplatesDraft(null);
      toast("\u9ED8\u8BA4\u6587\u6848\u5DF2\u4FDD\u5B58\uFF1B\u53EA\u5F71\u54CD\u4E4B\u540E\u53D1\u8D77\u7684\u5F81\u8BE2\u4E0E\u5C0F\u7EB8\u6761\u3002", "ok");
    } catch (e) {
      toast("\u4FDD\u5B58\u9ED8\u8BA4\u6587\u6848\u5931\u8D25\uFF1A" + frontDeskError(e), "err");
      void load(true);
    } finally {
      setBusy("");
    }
  };
  const resetTemplates = async () => {
    if (!view || sealed || busy !== "") return;
    if (!window.confirm("\u628A\u4E94\u6BB5\u6362\u684C\u6587\u6848\u5168\u90E8\u6062\u590D\u9ED8\u8BA4\uFF1F\u5DF2\u4FDD\u5B58\u7684\u81EA\u5B9A\u4E49\u6587\u6848\u548C\u672A\u4FDD\u5B58\u7684\u4FEE\u6539\u90FD\u4F1A\u88AB\u6E05\u6389\u3002")) return;
    setBusy("reset");
    try {
      const next = await service.updateFrontDeskTemplates({ reset: true });
      afterMutation(next);
      setTemplatesDraft(null);
      toast("\u4E94\u6BB5\u6362\u684C\u6587\u6848\u90FD\u6062\u590D\u9ED8\u8BA4\u4E86\u3002", "ok");
    } catch (e) {
      toast("\u6062\u590D\u9ED8\u8BA4\u6587\u6848\u5931\u8D25\uFF1A" + frontDeskError(e), "err");
      void load(true);
    } finally {
      setBusy("");
    }
  };
  if (!view) {
    return /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(
      Panel,
      {
        title: "\u4E3B\u684C\uFF08\u524D\u53F0\u684C\uFF09",
        sub: "\u4E00\u5C4B\u591A\u684C \xB7 \u660E\u786E\u9501\u5B9A / \u6025\u6551\u6539\u6D3E",
        actions: /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Btn, { disabled: loading, onClick: refresh, children: loading ? "\u8BFB\u53D6\u4E2D\u2026" : "\u5237\u65B0" }),
        children: [
          error ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(ErrorBox, { error }) : null,
          /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("p", { className: "note", children: loading ? "\u6B63\u5728\u8BFB\u53D6\u4E3B\u684C\u72B6\u6001\u2026" : "\u8FD8\u6CA1\u6709\u8BFB\u5230\u4E3B\u684C\u72B6\u6001\uFF1B\u70B9\u300C\u5237\u65B0\u300D\u518D\u8BD5\u3002" })
        ]
      }
    );
  }
  const current2 = view.current;
  const pending = view.pending;
  const templates = templatesDraft ?? view.templates;
  const templateDirty = templatesDraft !== null && Object.keys(templatesDraft).some((key) => templatesDraft[key] !== view.templates[key]);
  const requestTexts = requestDrafts ?? view.templates;
  const requestDirty = requestDrafts !== null && ["askText", "oldText", "newText"].some((key) => requestDrafts[key] !== view.templates[key]);
  const mainLocked = view.mainLocked === true;
  const targetId = frontDeskExtractSessionId(target);
  const selectedCandidate = view.candidates.find((c) => c.sessionId === targetId) ?? null;
  const targetIsCurrent = selectedCandidate?.isCurrent === true || targetId !== null && current2?.sessionId === targetId;
  const emergencyTargetId = frontDeskExtractSessionId(emergencyTarget);
  const emergencyCandidate = view.candidates.find((c) => c.sessionId === emergencyTargetId) ?? null;
  const emergencyTargetIsCurrentLocked = mainLocked && emergencyTargetId !== null && current2?.sessionId === emergencyTargetId;
  const emergencyTargetIsCurrentDefault = !mainLocked && emergencyTargetId !== null && current2?.sessionId === emergencyTargetId;
  const formLocked = sealed || busy !== "";
  const requestFormLocked = formLocked || !mainLocked;
  const emergencyReady = !formLocked && emergencyTargetId !== null && emergencyReason.trim() !== "" && !emergencyTargetIsCurrentLocked;
  const emergencyLabel = mainLocked ? "\u6025\u6551\u6539\u6D3E" : "\u9501\u5B9A\u4E3B\u684C";
  const busyAny = busy !== "" || loading;
  const candidateTitle = (sessionId) => {
    const hit = view.candidates.find((c) => c.sessionId === sessionId);
    if (hit) return hit.title;
    if (current2?.sessionId === sessionId) return current2.title;
    if (pending?.old.sessionId === sessionId) return pending.old.title;
    if (pending?.target.sessionId === sessionId) return pending.target.title;
    return null;
  };
  const editTemplate = (key, value) => {
    setTemplatesDraft({ ...templatesDraft ?? view.templates, [key]: value });
  };
  const editRequestText = (key, value) => {
    setRequestDrafts({ ...requestDrafts ?? view.templates, [key]: value });
  };
  return /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(
    Panel,
    {
      title: "\u4E3B\u684C\uFF08\u524D\u53F0\u684C\uFF09",
      sub: "\u4E00\u5C4B\u591A\u684C \xB7 \u660E\u786E\u9501\u5B9A / \u6025\u6551\u6539\u6D3E",
      actions: /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Btn, { disabled: busyAny, onClick: refresh, children: loading ? "\u8BFB\u53D6\u4E2D\u2026" : "\u5237\u65B0" }),
      children: [
        error ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(ErrorBox, { error }) : null,
        /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "stack", children: [
          sealed ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("p", { className: "note note-warn", children: term("\u539F\u5C4B\u5DF2\u5C01\u5B58\uFF08\u53EA\u8BFB\uFF09\uFF1A\u4E3B\u684C\u72B6\u6001\u4ECD\u53EF\u67E5\u770B\uFF0C\u4F46\u4E0D\u80FD\u53D1\u8D77\u6216\u64A4\u56DE\u5F81\u8BE2\u3001\u4E0D\u80FD\u6025\u6551\u6539\u6D3E / \u9501\u5B9A\u4E3B\u684C\uFF0C\u4E5F\u4E0D\u80FD\u4FDD\u5B58\u9ED8\u8BA4\u6587\u6848\u3002\u8BF7\u5148\u5230\u300C\u8FD0\u884C \u2192 \u642C\u5BB6 \u2192 \u5C01\u5B58\u539F\u5C4B\u300D\u89E3\u9664\u5C01\u5B58\u3002") }) : null,
          /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("p", { className: "note", children: term("\u4E00\u4E2A\u667A\u80FD\u4F53\u6709\u591A\u5F20\u684C\uFF1A\u4EBA\u683C\u3001\u8BB0\u5FC6\u3001\u65E5\u8BB0\u548C\u6863\u6848\u90FD\u662F\u540C\u4E00\u4EFD\uFF1B\u4E3B\u684C\uFF08\u524D\u53F0\u684C\uFF09\u662F\u660E\u786E\u9501\u5B9A\u7684\u90A3\u5F20\u684C\uFF0C\u4E5F\u662F\u300C\u6CA1\u6709\u660E\u786E\u6765\u6E90\u7684\u7CFB\u7EDF\u5C0F\u7EB8\u6761\u300D\u9ED8\u8BA4\u9001\u5230\u7684\u5730\u65B9\u3002\u642C\u684C\u53EA\u6539\u8FD9\u6839\u6307\u9488\uFF0C\u4E0D\u590D\u5236\u65E7\u5BF9\u8BDD\u3002") }),
          /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("p", { className: "note", children: term("\u4E3B\u684C\u53EF\u4EE5\u53BB\u522B\u7684\u684C\u529E\u70B9\u4E8B\uFF08go_to_desk\uFF09\uFF1A\u6BD4\u5982\u53BB\u67D0\u5F20\u684C\u5199\u4E1C\u897F\u3001\u6574\u7406\u4E00\u6BB5\u6863\u6848\u3002\u8FD8\u662F\u540C\u4E00\u4E2A\u4EBA\u3001\u540C\u4E00\u4EFD\u4EBA\u683C / \u8BB0\u5FC6\uFF0C\u53EA\u662F\u8FD9\u6B21\u7528\u90A3\u5F20\u684C\u7684\u4E0A\u4E0B\u6587\u53BB\u529E\uFF1B\u4E3B\u684C\u4E0D\u52A8\uFF0C\u529E\u5B8C\u628A\u90A3\u8FB9\u7684\u8BDD\u5E26\u56DE\u4E3B\u684C\u3002\u6CA1\u7B49\u5230\u5C31\u5148\u56DE\u300C\u5DF2\u5230\u90A3\u8FB9\u300D\uFF0C\u529E\u5B8C\u540E\u53E6\u9012\u4E00\u6761\u6D88\u606F\u56DE\u4E3B\u684C\u3002go_to_desk \u4E0D\u4F1A\u6362\u4E3B\u684C\uFF0C\u4E5F\u4E0D\u4F1A\u6539\u4F5C\u606F\u8868\uFF1B\u8981\u6362\u6389\u5F53\u524D\u4E3B\u684C\u672C\u8EAB\u624D\u7528 move_front_desk\u3002") }),
          /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("p", { className: "note", children: term("\u4E3B\u684C\u6743\u9650\uFF1A\u53EA\u6709\u5F53\u524D\u4E3B\u684C\u80FD\u6539\u4EBA\u683C\uFF08write_persona / revert_persona_import\uFF09\u548C\u53D1\u8D77\u6362\u684C\uFF08move_front_desk\uFF09\u3002\u7BA1\u7406\u5458\u5E38\u89C4\u6362\u684C\u5F81\u8BE2\u8981\u5148\u5411\u5F53\u524D\u4E3B\u684C\uFF08\u65E7\u4E3B\u684C\uFF09\u5F81\u8BE2\uFF0C\u5B83\u8C03\u7528 agree_front_desk \u540C\u610F\u540E\u624D\u751F\u6548\uFF1B\u7BA1\u7406\u5458\u53E6\u6709\u300C\u6025\u6551\u6539\u6D3E / \u9501\u5B9A\u4E3B\u684C\u300D\u53EF\u76F4\u63A5\u6307\u5B9A\uFF0C\u65E0\u9700\u65E7\u4E3B\u684C\u540C\u610F\u3002") }),
          /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("p", { className: "note", children: term("\u5F53\u524D\u4E3B\u684C\u4E5F\u53EF\u4EE5\u81EA\u5DF1\u5728\u5BF9\u8BDD\u91CC\u53D1\u8D77\u6362\u684C\uFF08move_front_desk\uFF0C\u4E0D\u5FC5\u7ECF\u8FC7\u7BA1\u7406\u5458\u5BA1\u67E5\uFF09\uFF1A\u6BCF\u5929\u6700\u591A\u81EA\u5DF1\u53D1\u8D77 1 \u6B21\uFF08\u53EA\u7B97\u8FD9\u79CD\u81EA\u884C\u6362\u684C\uFF1B\u7BA1\u7406\u5458\u5F81\u8BE2\u4E0E\u6025\u6551\u6539\u6D3E\u4E0D\u5360\u6B21\u6570\uFF09\u3002\u53EF\u4EE5\u642C\u53BB\u5DF2\u6709\u7684\u9876\u5C42\u684C\uFF0C\u4E5F\u53EF\u4EE5\u7528 newDesk: true \u81EA\u5DF1\u65B0\u5F00\u4E00\u5F20\u9876\u5C42\u684C\u518D\u642C\u8FC7\u53BB\u3002\u666E\u901A\u6362\u684C\u65F6\u65E7\u3001\u65B0\u4E24\u5F20\u684C\u90FD\u4F1A\u5728\u5207\u6362\u90A3\u4E00\u523B\u88AB\u53EB\u9192\u2014\u2014\u65E7\u684C\u6216\u76EE\u6807\u684C\u5982\u679C\u5F53\u524D\u4E0D\u5728\u7EBF\uFF0C\u4F1A\u5148\u6062\u590D\u6210\u5728\u7EBF\u4F1A\u8BDD\u518D\u5524\u9192\uFF1B\u6025\u6551\u6539\u6D3E\u53EA\u6062\u590D\u5E76\u5524\u9192\u65B0\u4E3B\u684C\uFF0C\u4E0D\u5F3A\u884C\u62C9\u8D77\u65E7\u4E3B\u684C\u3002\u6BCF\u6B21\u6362\u684C\u90FD\u4F1A\u5728\u5BF9\u5E94\u4E24\u5F20\u684C\u7684\u6B63\u6587\u5404\u9012\u4E00\u5F20\u5BF9\u90A3\u5F20\u684C\u8BF4\u8BDD\u7684\u77E5\u4F1A\u5C0F\u7EB8\u6761\uFF1B\u4E0D\u662F\u4E3B\u684C\u7684\u684C\u6CA1\u6709\u8FD9\u9879\u6743\u9650\u3002") }),
          /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "chips", children: [
            /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Chip, { tone: mainLocked ? "ok" : "warn", children: mainLocked ? term("\u4E3B\u684C\u5DF2\u9501\u5B9A") : term("\u672A\u9501\u5B9A\u4E3B\u684C") }),
            /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Chip, { tone: view.pointerMissing ? "warn" : "mute", children: view.pointerMissing ? term("\u4E3B\u684C\u6307\u9488\u66FE\u5931\u6548\uFF08\u5DF2\u6E05\u9664\uFF09") : term("\u4E3B\u684C\u6307\u9488\u6B63\u5E38") }),
            /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(Chip, { tone: "mute", children: [
              term("\u5019\u9009\u9876\u5C42\u684C"),
              " ",
              view.candidates.length,
              view.candidatesTruncated ? term("\uFF08\u5DF2\u622A\u65AD\uFF09") : ""
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(Chip, { tone: view.pendingNotices.length > 0 ? "warn" : "mute", children: [
              term("\u5F85\u6295\u9012\u6362\u684C\u5C0F\u7EB8\u6761"),
              " ",
              view.pendingNotices.length
            ] }),
            view.agentMoves ? /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(Chip, { tone: view.agentMoves.remaining > 0 ? "mute" : "warn", children: [
              term("\u4ECA\u65E5\u81EA\u884C\u6362\u684C"),
              " ",
              view.agentMoves.used,
              "/",
              view.agentMoves.limit
            ] }) : null,
            view.updatedAt ? /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(Chip, { tone: "mute", children: [
              term("\u72B6\u6001\u66F4\u65B0\u4E8E"),
              " ",
              fmtTime(view.updatedAt, timeZone)
            ] }) : null
          ] }),
          view.notes.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("ul", { className: "note-list note-warn", children: view.notes.map((noteText, index) => /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("li", { children: noteText }, index)) }) : null,
          !mainLocked ? /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "stack-item front-desk-lock-status", style: { borderColor: "var(--warn)" }, children: [
            /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "stack-item-head", children: [
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "stack-item-title", children: term("\u5F53\u524D\u6CA1\u6709\u660E\u786E\u4E3B\u684C") }),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Chip, { tone: "warn", children: term("\u672A\u9501\u5B9A\u4E3B\u684C") })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("p", { className: "note note-warn", children: term("\u81EA\u52A8\u9009\u62E9\uFF08source=auto\uFF09\u548C\u65E7\u914D\u7F6E mainSessionId\uFF08source=config\uFF09\u53EA\u51B3\u5B9A\u300C\u6CA1\u6709\u660E\u786E\u6765\u6E90\u7684\u5C0F\u7EB8\u6761\u300D\u9ED8\u8BA4\u9001\u5230\u54EA\u5F20\u684C\uFF08\u9ED8\u8BA4\u6536\u4EF6\uFF09\uFF0C\u4E0D\u8D4B\u4E3B\u684C\u6743\u9650\u3002") }),
            /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("p", { className: "note note-warn", children: term("\u9501\u5B9A\u4E3B\u684C\u4E4B\u524D\uFF1A\u6240\u6709\u684C\u90FD\u4E0D\u80FD\u6539\u4EBA\u683C\uFF08write_persona / revert_persona_import\uFF09\uFF0C\u4E5F\u4E0D\u80FD\u53D1\u8D77\u6362\u684C\uFF08move_front_desk\uFF09\uFF1B\u5E38\u89C4\u6362\u684C\u5F81\u8BE2\u540C\u6837\u4E0D\u53EF\u7528\u3002\u8BF7\u5728\u4E0B\u65B9\u300C\u9501\u5B9A\u4E3B\u684C\u300D\u91CC\u6307\u5B9A\u4E00\u5F20\u9876\u5C42\u684C\u3002") })
          ] }) : null,
          /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "stack-item", children: [
            /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "stack-item-head", children: [
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "stack-item-title", children: term(mainLocked ? "\u5F53\u524D\u4E3B\u684C" : "\u5F53\u524D\u9ED8\u8BA4\u6536\u4EF6\uFF08\u975E\u4E3B\u684C\uFF09") }),
              current2 ? /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(import_jsx_runtime17.Fragment, { children: [
                mainLocked ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Chip, { tone: "ok", children: term("\u5DF2\u9501\u5B9A") }) : /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Chip, { tone: "warn", children: term("\u975E\u4E3B\u684C \xB7 \u65E0\u4E3B\u684C\u6743\u9650") }),
                /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Chip, { tone: mainLocked ? "accent" : "mute", children: term(FRONT_DESK_SOURCE_LABEL[current2.source] ?? current2.source) }),
                /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(FrontDeskLiveChip, { live: current2.live })
              ] }) : null
            ] }),
            current2 ? /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(import_jsx_runtime17.Fragment, { children: [
              /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "kv-grid", children: [
                /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(KV, { k: "\u6807\u9898", v: current2.title }),
                /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(KV, { k: "sessionId", v: current2.sessionId, mono: true }),
                /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(KV, { k: "shortId", v: current2.shortId, mono: true }),
                /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(KV, { k: "\u6765\u6E90", v: term(FRONT_DESK_SOURCE_LABEL[current2.source] ?? current2.source) }),
                /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(KV, { k: "\u751F\u6548\u65F6\u95F4", v: fmtTime(current2.since, timeZone), mono: true }),
                /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(KV, { k: "\u6700\u8FD1\u6D3B\u8DC3", v: fmtTime(current2.lastActiveAt, timeZone), mono: true }),
                /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(KV, { k: "\u539F\u56E0", v: current2.reason || "\u2014" }),
                /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(KV, { k: "\u7ECF\u7531", v: term(frontDeskByText(current2.by)) }),
                current2.requestId ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(KV, { k: "\u7533\u8BF7\u7F16\u53F7", v: current2.requestId, mono: true }) : null
              ] }),
              current2.snippet ? /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("p", { className: "note", children: [
                term("\u6700\u8FD1\u4E00\u53E5"),
                "\uFF1A",
                current2.snippet
              ] }) : null
            ] }) : /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("p", { className: "note note-warn", children: mainLocked ? term("\u6CA1\u6709\u8BFB\u5230\u53EF\u7528\u7684\u4E3B\u684C\uFF1A\u4E3B\u684C\u6307\u9488\u53EF\u80FD\u5DF2\u5931\u6548\uFF0C\u6216\u4F1A\u8BDD\u5217\u8868\u6682\u65F6\u4E0D\u53EF\u7528\u3002") : term("\u6CA1\u6709\u8BFB\u5230\u53EF\u7528\u7684\u9876\u5C42\u684C\uFF0C\u4E5F\u6CA1\u6709\u53EF\u81EA\u52A8\u9009\u62E9\u7684\u5728\u7EBF\u684C\uFF1A\u5F53\u524D\u6CA1\u6709\u9ED8\u8BA4\u6536\u4EF6\u684C\uFF0C\u4E5F\u6CA1\u6709\u660E\u786E\u4E3B\u684C\u3002\u6CA1\u6709\u660E\u786E\u6765\u6E90\u7684\u5C0F\u7EB8\u6761\u6682\u65F6\u6CA1\u6709\u9ED8\u8BA4\u6536\u4EF6\u684C\u3002") }),
            /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("p", { className: "note", children: term("\u6765\u6E90\uFF1A\u660E\u786E\u9501\u5B9A\uFF08\u4E3B\u684C\uFF09= \u7BA1\u7406\u5458\u9501\u5B9A / \u6025\u6551\u6539\u6D3E\uFF0C\u6216\u65E7\u4E3B\u684C\u540C\u610F\u7684\u6362\u684C\uFF1B\u914D\u7F6E mainSessionId = \u65E7\u914D\u7F6E\u515C\u5E95\u9ED8\u8BA4\u6536\u4EF6\uFF1B\u81EA\u52A8\u9009\u62E9 = \u6CA1\u6709\u663E\u5F0F\u4E3B\u684C\u65F6\u9009\u6700\u8FD1\u6D3B\u8DC3\u7684\u5728\u7EBF\u9876\u5C42\u684C\u515C\u5E95\u9ED8\u8BA4\u6536\u4EF6\u3002\u540E\u4E24\u8005\u53EA\u662F\u9ED8\u8BA4\u6536\u4EF6\uFF08\u975E\u4E3B\u684C\uFF09\uFF0C\u4E0D\u8D4B\u4E3B\u684C\u6743\u9650\u3002") }),
            mainLocked ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("p", { className: "note", children: term("\u4E3B\u684C\u5DF2\u9501\u5B9A\uFF1A\u6CA1\u6709\u660E\u786E\u6765\u6E90\u7684\u7CFB\u7EDF\u5C0F\u7EB8\u6761\u9ED8\u8BA4\u9001\u5230\u8FD9\u91CC\uFF1B\u4E5F\u53EA\u6709\u5F53\u524D\u4E3B\u684C\u80FD\u6539\u4EBA\u683C\u3001\u53D1\u8D77\u6362\u684C\uFF08move_front_desk\uFF09\u3002") }) : current2 ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("p", { className: "note note-warn", children: term("\u8FD9\u5F20\u684C\u53EA\u662F\u9ED8\u8BA4\u6536\u4EF6\uFF08\u975E\u4E3B\u684C\uFF09\uFF1A\u6309\u300C\u81EA\u52A8\u9009\u62E9\u300D\u6216\u65E7\u914D\u7F6E mainSessionId \u515C\u5E95\uFF0C\u6CA1\u6709\u4E3B\u684C\u6743\u9650\uFF0C\u4E0D\u80FD\u6539\u4EBA\u683C\uFF0C\u4E5F\u4E0D\u80FD\u53D1\u8D77\u6362\u684C\u3002") }) : null,
            /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("p", { className: "note", children: [
              term("\u65E7\u914D\u7F6E mainSessionId"),
              "\uFF1A",
              view.configMainSessionId ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "mono", children: view.configMainSessionId }) : term("\uFF08\u672A\u8BBE\uFF09")
            ] })
          ] }),
          pending ? /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "stack-item", children: [
            /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "stack-item-head", children: [
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "stack-item-title", children: term("\u5F85\u540C\u610F\u7684\u6362\u684C\u5F81\u8BE2") }),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Chip, { tone: "warn", children: term("\u7B49\u65E7\u4E3B\u684C\u540C\u610F") }),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Chip, { tone: "mute", children: pending.id })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "kv-grid", children: [
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(
                KV,
                {
                  k: term("\u65E7\u4E3B\u684C"),
                  v: /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("span", { children: [
                    pending.old.title,
                    " ",
                    /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(FrontDeskLiveChip, { live: pending.old.live })
                  ] })
                }
              ),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(KV, { k: term("\u65E7\u4E3B\u684C sessionId"), v: pending.old.sessionId, mono: true }),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(KV, { k: term("\u65E7\u4E3B\u684C shortId"), v: pending.old.shortId, mono: true }),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(
                KV,
                {
                  k: term("\u76EE\u6807\u684C"),
                  v: /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("span", { children: [
                    pending.target.title,
                    " ",
                    /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(FrontDeskLiveChip, { live: pending.target.live })
                  ] })
                }
              ),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(KV, { k: term("\u76EE\u6807\u684C sessionId"), v: pending.target.sessionId, mono: true }),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(KV, { k: term("\u76EE\u6807\u684C shortId"), v: pending.target.shortId, mono: true }),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(KV, { k: term("\u539F\u56E0"), v: pending.reason || term("\u672A\u8BF4\u660E\u539F\u56E0") }),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(KV, { k: term("\u53D1\u8D77\u65F6\u95F4"), v: fmtTime(pending.createdAt, timeZone), mono: true }),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(KV, { k: term("\u6709\u6548\u671F\u81F3"), v: fmtTime(pending.expiresAt, timeZone), mono: true }),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(KV, { k: term("\u76EE\u6807\u684C\u6700\u8FD1\u6D3B\u8DC3"), v: fmtTime(pending.target.lastActiveAt, timeZone), mono: true })
            ] }),
            pending.target.snippet ? /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("p", { className: "note", children: [
              term("\u76EE\u6807\u684C\u6700\u8FD1\u4E00\u53E5"),
              "\uFF1A",
              pending.target.snippet
            ] }) : null,
            !mainLocked ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("p", { className: "note note-warn", children: term("\u5F53\u524D\u6CA1\u6709\u660E\u786E\u4E3B\u684C\uFF1A\u8FD9\u6761\u5F85\u540C\u610F\u7684\u5F81\u8BE2\u65E0\u6CD5\u88AB\u540C\u610F\u3002\u8BF7\u64A4\u56DE\uFF0C\u6216\u7528\u4E0B\u65B9\u300C\u9501\u5B9A\u4E3B\u684C\u300D\u91CD\u65B0\u6307\u5B9A\u4E3B\u684C\uFF08\u4F1A\u53D6\u6D88\u8FD9\u6761\u5F81\u8BE2\uFF09\u3002") }) : null,
            /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("p", { className: "note", children: term("\u5F81\u8BE2\u5DF2\u7ECF\u9001\u5230\u5F53\u524D\u4E3B\u684C\uFF08\u65E7\u4E3B\u684C\uFF09\uFF1B\u5728\u5B83\u540C\u610F\u524D\u4E3B\u684C\u4E0D\u4F1A\u53D8\u3002\u5F53\u524D\u4E3B\u684C\u53EF\u4EE5\u5728\u81EA\u5DF1\u7684\u5BF9\u8BDD\u91CC\u540C\u610F\u6216\u62D2\u7EDD\uFF08agree_front_desk\uFF09\uFF0C\u7B54\u590D\u540E\u70B9\u53F3\u4E0A\u89D2\u300C\u5237\u65B0\u300D\u770B\u7ED3\u679C\u3002") }),
            /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("details", { className: "fold", children: [
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("summary", { children: term("\u67E5\u770B\u8FD9\u6B21\u5F81\u8BE2\u7684\u4E09\u6BB5\u6587\u6848") }),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "stack", children: [
                /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { children: [
                  /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("div", { className: "note", children: term("\u5F81\u8BE2 \xB7 \u7ED9\u65E7\u4E3B\u684C") }),
                  /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("pre", { className: "doc", children: pending.texts.ask || "\uFF08\u7A7A\uFF09" })
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { children: [
                  /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("div", { className: "note", children: term("\u751F\u6548\u540E \xB7 \u7ED9\u65E7\u684C") }),
                  /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("pre", { className: "doc", children: pending.texts.old || "\uFF08\u7A7A\uFF09" })
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { children: [
                  /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("div", { className: "note", children: term("\u751F\u6548\u540E \xB7 \u7ED9\u65B0\u684C") }),
                  /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("pre", { className: "doc", children: pending.texts.new || "\uFF08\u7A7A\uFF09" })
                ] })
              ] })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "row-actions", children: [
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Btn, { variant: "danger", disabled: formLocked, onClick: () => void cancelPending(), children: busy === "cancel" ? "\u64A4\u56DE\u4E2D\u2026" : "\u64A4\u56DE\u5F81\u8BE2" }),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "note", children: term("\u64A4\u56DE\u53EA\u53D6\u6D88\u8FD9\u6B21\u5F81\u8BE2\uFF1B\u4E3B\u684C\u672C\u6765\u5C31\u6CA1\u52A8\u3002") })
            ] })
          ] }) : null,
          /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "stack-item", children: [
            /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "stack-item-head", children: [
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "stack-item-title", children: term("\u53D1\u8D77\u6362\u684C\u5F81\u8BE2") }),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Chip, { tone: "mute", children: term("\u7BA1\u7406\u5458\u53D1\u8D77 \xB7 \u5F53\u524D\u4E3B\u684C\u540C\u610F\u624D\u751F\u6548") })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("p", { className: "note", children: term("\u5411\u5F53\u524D\u4E3B\u684C\u53D1\u8D77\uFF1A\u9009\u4E00\u5F20\u5019\u9009\u9876\u5C42\u684C\uFF0C\u6216\u7C98\u8D34\u76EE\u6807\u684C\u7684 session ID / \u4F1A\u8BDD\u5730\u5740\uFF08\u53EA\u63D0\u53D6 session-\u2026\uFF0C\u4E0D\u4FDD\u5B58\u4EE4\u724C\uFF09\u3002\u5199\u6E05\u539F\u56E0\u540E\u53D1\u8D77\u5F81\u8BE2\uFF1A\u8FD9\u4E00\u6B65\u4E0D\u6539\u4E3B\u684C\uFF0C\u5F53\u524D\u4E3B\u684C\u8C03\u7528 agree_front_desk \u540C\u610F\u540E\u624D\u751F\u6548\u3002") }),
            !mainLocked ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("p", { className: "note note-warn", children: term("\u5F53\u524D\u6CA1\u6709\u660E\u786E\u4E3B\u684C\uFF1A\u5E38\u89C4\u300C\u53D1\u8D77\u6362\u684C\u5F81\u8BE2\u300D\u4E0D\u53EF\u7528\uFF08\u540E\u7AEF\u4E5F\u4F1A\u62D2\u7EDD\uFF09\u3002\u8BF7\u5148\u5728\u4E0B\u65B9\u300C\u9501\u5B9A\u4E3B\u684C\u300D\uFF0C\u6216\u76F4\u63A5\u4F7F\u7528\u6025\u6551\u6539\u6D3E\u3002") }) : null,
            pending ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("p", { className: "note note-warn", children: term("\u5DF2\u6709\u4E00\u6761\u5F85\u540C\u610F\u7684\u5F81\u8BE2\uFF1B\u5148\u64A4\u56DE\uFF0C\u6216\u7B49\u5F53\u524D\u4E3B\u684C\u7B54\u590D / \u8FC7\u671F\u540E\u518D\u53D1\u8D77\u3002") }) : null,
            /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "stack", children: [
              /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("label", { className: "field field-block", children: [
                term("\u4ECE\u5019\u9009\u9876\u5C42\u684C\u91CC\u9009"),
                /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(
                  "select",
                  {
                    value: selectedCandidate ? selectedCandidate.sessionId : "",
                    disabled: requestFormLocked,
                    onChange: (e) => setTarget(e.target.value),
                    children: [
                      /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("option", { value: "", children: term("\uFF08\u4ECE\u5019\u9009\u91CC\u9009\u4E00\u5F20\u2026\uFF09") }),
                      view.candidates.map((c) => /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("option", { value: c.sessionId, disabled: c.isCurrent, children: [
                        c.title,
                        c.isCurrent ? term(mainLocked ? "\uFF08\u5F53\u524D\u4E3B\u684C\uFF09" : "\uFF08\u5F53\u524D\u9ED8\u8BA4\u6536\u4EF6 \xB7 \u975E\u4E3B\u684C\uFF09") : "",
                        " \xB7 ",
                        c.shortId,
                        c.live ? " \xB7 \u5728\u7EBF" : " \xB7 \u5DF2\u6301\u4E45\u5316"
                      ] }, c.sessionId))
                    ]
                  }
                )
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("label", { className: "field field-block", children: [
                term("\u6216\u7C98\u8D34 session ID / \u4F1A\u8BDD\u5730\u5740"),
                /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(
                  "input",
                  {
                    className: "mono",
                    value: target,
                    placeholder: "session-\u2026 / https://\u2026/?session=session-\u2026",
                    disabled: requestFormLocked,
                    onChange: (e) => setTarget(e.target.value)
                  }
                )
              ] }),
              selectedCandidate ? /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("p", { className: "note", children: [
                term("\u76EE\u6807"),
                "\uFF1A",
                selectedCandidate.title,
                " \xB7 ",
                /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "mono", children: selectedCandidate.sessionId }),
                " \xB7",
                " ",
                selectedCandidate.live ? term("\u5728\u7EBF") : term("\u5DF2\u6301\u4E45\u5316"),
                selectedCandidate.snippet ? ` \xB7 ${term("\u6700\u8FD1\u4E00\u53E5")}\uFF1A${selectedCandidate.snippet}` : ""
              ] }) : target.trim() !== "" ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("p", { className: "note", children: term("\u8FD9\u5F20\u684C\u4E0D\u5728\u5019\u9009\u5217\u8868\u91CC\uFF08\u6216\u7C98\u8D34\u7684\u662F\u4F1A\u8BDD\u5730\u5740\uFF09\uFF1B\u540E\u7AEF\u4F1A\u6821\u9A8C\u5B83\u662F\u4E0D\u662F\u53EF\u7528\u7684\u9876\u5C42\u4E3B\u684C\u3002") }) : null,
              targetIsCurrent ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("p", { className: "note note-warn", children: mainLocked ? term("\u9009\u4E2D\u7684\u5C31\u662F\u5F53\u524D\u4E3B\u684C\uFF0C\u4E0D\u7528\u642C\u3002") : term("\u9009\u4E2D\u7684\u662F\u5F53\u524D\u9ED8\u8BA4\u6536\u4EF6\u684C\uFF08\u975E\u4E3B\u684C\uFF09\uFF1B\u8981\u628A\u5B83\u8BBE\u4E3A\u4E3B\u684C\uFF0C\u8BF7\u7528\u4E0B\u65B9\u300C\u9501\u5B9A\u4E3B\u684C\u300D\u3002") }) : null,
              /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("label", { className: "field field-block", children: [
                term("\u539F\u56E0\uFF08\u53EF\u9009\uFF0C\u6700\u591A 500 \u5B57\uFF09"),
                /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(
                  "textarea",
                  {
                    rows: 2,
                    maxLength: 500,
                    value: reason,
                    placeholder: term("\u6BD4\u5982\uFF1A\u53BB\u90A3\u5F20\u684C\u804A\u5F52\u6863 / \u6362\u4E2A\u5B89\u9759\u7684\u5730\u65B9"),
                    disabled: requestFormLocked,
                    onChange: (e) => setReason(e.target.value)
                  }
                )
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("details", { className: "fold", children: [
                /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("summary", { children: [
                  term("\u672C\u6B21\u5F81\u8BE2\u7684\u4E09\u6BB5\u6587\u6848\uFF08\u5DF2\u6309\u9ED8\u8BA4\u9884\u586B\uFF0C\u53EF\u6539\uFF09"),
                  requestDirty ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Chip, { tone: "accent", children: term("\u672C\u6B21\u5DF2\u6539") }) : null
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "stack", children: [
                  FRONT_DESK_REQUEST_FIELDS.map((f) => /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("label", { className: "field field-block", children: [
                    term(f.label),
                    /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(
                      "textarea",
                      {
                        rows: f.rows,
                        value: requestTexts[f.key],
                        disabled: requestFormLocked,
                        onChange: (e) => editRequestText(f.key, e.target.value)
                      }
                    )
                  ] }, f.key)),
                  /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("p", { className: "note", children: [
                    term(FRONT_DESK_PLACEHOLDER_HINT),
                    "\u3002",
                    term("\u67D0\u4E00\u9879\u7559\u7A7A = \u8FD9\u4E00\u6B21\u7528\u5F53\u524D\u9ED8\u8BA4\u6587\u6848\u3002")
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "row-actions", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Btn, { variant: "quiet", disabled: !requestDirty || requestFormLocked, onClick: () => setRequestDrafts(null), children: term("\u672C\u6B21\u6062\u590D\u9ED8\u8BA4") }),
                    /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "note", children: term("\u53EA\u7528\u4E8E\u8FD9\u4E00\u6B21\u5F81\u8BE2\uFF0C\u4E0D\u4F1A\u6539\u52A8\u4E0B\u9762\u7684\u9ED8\u8BA4\u6587\u6848\u3002") })
                  ] })
                ] })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "row-actions", children: [
                /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(
                  Btn,
                  {
                    variant: "primary",
                    disabled: formLocked || !mainLocked || Boolean(pending) || target.trim() === "" || targetIsCurrent,
                    onClick: () => void submitRequest(),
                    children: busy === "request" ? "\u53D1\u8D77\u4E2D\u2026" : "\u53D1\u8D77\u5F81\u8BE2"
                  }
                ),
                /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "note", children: pending ? term("\u5DF2\u6709\u5F85\u540C\u610F\u7684\u5F81\u8BE2\uFF0C\u6682\u65F6\u4E0D\u80FD\u53D1\u8D77\u7B2C\u4E8C\u6761\u3002") : !mainLocked ? term("\u5F53\u524D\u6CA1\u6709\u660E\u786E\u4E3B\u684C\uFF1A\u5148\u9501\u5B9A\u4E3B\u684C\uFF0C\u6216\u4F7F\u7528\u4E0B\u65B9\u6025\u6551\u6539\u6D3E\u3002") : term("\u53D1\u8D77\u540E\u4E0D\u4F1A\u7ACB\u523B\u6362\u684C\uFF1A\u5F53\u524D\u4E3B\u684C\u540C\u610F\u524D\u4E3B\u684C\u4E0D\u53D8\u3002") })
              ] }),
              view.candidatesTruncated ? /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("p", { className: "note note-warn", children: [
                term("\u5019\u9009\u9876\u5C42\u684C\u592A\u591A\uFF0C\u53EA\u5217\u51FA\u4E86\u524D"),
                " ",
                view.candidates.length,
                " ",
                term("\u5F20\uFF1B\u53EF\u76F4\u63A5\u7C98\u8D34\u76EE\u6807\u684C\u7684 session ID / \u4F1A\u8BDD\u5730\u5740\u3002")
              ] }) : null,
              /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("details", { className: "fold", children: [
                /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("summary", { children: [
                  term("\u5019\u9009\u9876\u5C42\u684C"),
                  "\uFF08",
                  view.candidates.length,
                  "\uFF09"
                ] }),
                view.candidates.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("p", { className: "note", children: term("\u6CA1\u6709\u8BFB\u5230\u5019\u9009\u9876\u5C42\u684C\uFF08\u9876\u5C42\u6839\u4F1A\u8BDD\uFF09\u3002") }) : /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("table", { className: "table", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("thead", { children: /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("tr", { children: [
                    /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("th", { children: term("\u684C") }),
                    /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("th", { children: "shortId" }),
                    /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("th", { children: term("\u72B6\u6001") }),
                    /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("th", { children: term("\u6700\u8FD1\u6D3B\u8DC3") }),
                    /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("th", { children: term("\u6700\u8FD1\u4E00\u53E5") }),
                    /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("th", {})
                  ] }) }),
                  /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("tbody", { children: view.candidates.map((c) => /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("tr", { children: [
                    /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("td", { children: [
                      c.title,
                      " ",
                      c.isCurrent ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Chip, { tone: "accent", children: term(mainLocked ? "\u5F53\u524D\u4E3B\u684C" : "\u5F53\u524D\u9ED8\u8BA4\u6536\u4EF6\uFF08\u975E\u4E3B\u684C\uFF09") }) : null
                    ] }),
                    /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("td", { className: "mono", children: c.shortId }),
                    /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("td", { children: /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(FrontDeskLiveChip, { live: c.live }) }),
                    /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("td", { className: "mono", children: fmtTime(c.lastActiveAt, timeZone) }),
                    /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("td", { children: c.snippet ?? "\u2014" }),
                    /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("td", { children: c.isCurrent ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "note", children: term(mainLocked ? "\u5F53\u524D\u4E3B\u684C" : "\u5F53\u524D\u9ED8\u8BA4\u6536\u4EF6\uFF08\u975E\u4E3B\u684C\uFF09") }) : /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Btn, { disabled: requestFormLocked, onClick: () => setTarget(c.sessionId), children: term("\u9009\u4E3A\u76EE\u6807") }) })
                  ] }, c.sessionId)) })
                ] })
              ] })
            ] })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "stack-item front-desk-emergency", style: { borderColor: "var(--warn)" }, children: [
            /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "stack-item-head", children: [
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "stack-item-title", children: term(emergencyLabel) }),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Chip, { tone: "warn", children: term("\u7BA1\u7406\u5458\u4E13\u7528 \xB7 \u7ACB\u5373\u751F\u6548") }),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Chip, { tone: "mute", children: term("\u65E0\u9700\u65E7\u4E3B\u684C\u540C\u610F") })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("p", { className: "note note-warn", children: mainLocked ? term("\u5F53\u524D\u5DF2\u6709\u660E\u786E\u4E3B\u684C\u3002\u6025\u6551\u6539\u6D3E\u7ED5\u8FC7\u5E38\u89C4\u5F81\u8BE2\uFF1A\u76F4\u63A5\u6307\u5B9A\u4E00\u5F20\u65B0\u7684\u9876\u5C42\u684C\u4E3A\u4E3B\u684C\u5E76\u7ACB\u5373\u751F\u6548\uFF0C\u4E0D\u9700\u8981\u65E7\u4E3B\u684C\u540C\u610F\uFF1B\u672A\u51B3\u7684\u5E38\u89C4\u6362\u684C\u5F81\u8BE2\u4F1A\u88AB\u53D6\u6D88\uFF0C\u65E7\u4E3B\u684C\u4F1A\u6536\u5230\u5C0F\u7EB8\u6761\u3002") : term("\u5F53\u524D\u6CA1\u6709\u660E\u786E\u4E3B\u684C\u3002\u9501\u5B9A\u4E3B\u684C\u4F1A\u76F4\u63A5\u6307\u5B9A\u4E00\u5F20\u9876\u5C42\u684C\u4E3A\u4E3B\u684C\u5E76\u7ACB\u5373\u751F\u6548\uFF0C\u4E4B\u540E\u5B83\u624D\u62E5\u6709\u4E3B\u684C\u6743\u9650\uFF08\u6539\u4EBA\u683C\u3001\u53D1\u8D77\u6362\u684C\uFF09\uFF1B\u65E7\u4E3B\u684C\uFF08\u5982\u6709\uFF09\u4F1A\u6536\u5230\u5C0F\u7EB8\u6761\u3002") }),
            /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "stack", children: [
              /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("label", { className: "field field-block", children: [
                term("\u9009\u62E9\u5019\u9009\u9876\u5C42\u684C"),
                /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(
                  "select",
                  {
                    value: emergencyCandidate ? emergencyCandidate.sessionId : "",
                    disabled: formLocked,
                    onChange: (e) => setEmergencyTarget(e.target.value),
                    children: [
                      /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("option", { value: "", children: term(mainLocked ? "\uFF08\u4ECE\u5019\u9009\u91CC\u9009\u4E00\u5F20\u684C\u2026\uFF09" : "\uFF08\u4ECE\u5019\u9009\u91CC\u9009\u4E00\u5F20\u684C\u4F5C\u4E3A\u4E3B\u684C\u2026\uFF09") }),
                      view.candidates.map((c) => {
                        const blocked = mainLocked && c.isCurrent;
                        return /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("option", { value: c.sessionId, disabled: blocked, children: [
                          c.title,
                          blocked ? term("\uFF08\u5F53\u524D\u4E3B\u684C \xB7 \u4E0D\u80FD\u4F5C\u4E3A\u6539\u6D3E\u76EE\u6807\uFF09") : !mainLocked && c.isCurrent ? term("\uFF08\u5F53\u524D\u9ED8\u8BA4\u6536\u4EF6 \xB7 \u53EF\u9501\u5B9A\u4E3A\u4E3B\u684C\uFF09") : "",
                          " ",
                          "\xB7 ",
                          c.shortId,
                          c.live ? " \xB7 \u5728\u7EBF" : " \xB7 \u5DF2\u6301\u4E45\u5316"
                        ] }, c.sessionId);
                      })
                    ]
                  }
                )
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("label", { className: "field field-block", children: [
                term("\u6216\u7C98\u8D34 session ID / \u4F1A\u8BDD\u5730\u5740"),
                /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(
                  "input",
                  {
                    className: "mono",
                    value: emergencyTarget,
                    placeholder: "session-\u2026 / https://\u2026/?session=session-\u2026",
                    disabled: formLocked,
                    onChange: (e) => setEmergencyTarget(e.target.value)
                  }
                )
              ] }),
              emergencyCandidate ? /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("p", { className: "note", children: [
                term("\u76EE\u6807"),
                "\uFF1A",
                emergencyCandidate.title,
                " \xB7",
                " ",
                /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "mono", children: emergencyCandidate.sessionId }),
                " \xB7",
                " ",
                emergencyCandidate.live ? term("\u5728\u7EBF") : term("\u5DF2\u6301\u4E45\u5316"),
                emergencyCandidate.snippet ? ` \xB7 ${term("\u6700\u8FD1\u4E00\u53E5")}\uFF1A${emergencyCandidate.snippet}` : ""
              ] }) : emergencyTargetId !== null ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("p", { className: "note", children: term("\u8FD9\u5F20\u684C\u4E0D\u5728\u5019\u9009\u5217\u8868\u91CC\uFF08\u6216\u7C98\u8D34\u7684\u662F\u4F1A\u8BDD\u5730\u5740\uFF09\uFF1B\u540E\u7AEF\u4F1A\u6821\u9A8C\u5B83\u662F\u4E0D\u662F\u53EF\u7528\u7684\u9876\u5C42\u4E3B\u684C\u3002") }) : emergencyTarget.trim() !== "" ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("p", { className: "note note-warn", children: term("\u6CA1\u8BA4\u51FA session ID\uFF1A\u8BF7\u7C98\u8D34 session-\u2026 \u6216\u542B session-\u2026 \u7684\u4F1A\u8BDD\u5730\u5740\u3002") }) : null,
              emergencyTargetIsCurrentLocked ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("p", { className: "note note-warn", children: term("\u8FD9\u5F20\u5C31\u662F\u5F53\u524D\u5DF2\u9501\u5B9A\u7684\u4E3B\u684C\uFF0C\u4E0D\u80FD\u4F5C\u4E3A\u6025\u6551\u6539\u6D3E\u7684\u76EE\u6807\uFF1B\u8BF7\u9009\u53E6\u4E00\u5F20\u9876\u5C42\u684C\u3002") }) : emergencyTargetIsCurrentDefault ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("p", { className: "note", children: term("\u8FD9\u5F20\u662F\u5F53\u524D\u9ED8\u8BA4\u6536\u4EF6\u684C\uFF08\u975E\u4E3B\u684C\uFF09\uFF1B\u9501\u5B9A\u540E\u5B83\u5C31\u662F\u660E\u786E\u4E3B\u684C\u3002") }) : null,
              /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("label", { className: "field field-block", children: [
                term("\u539F\u56E0\uFF08\u5FC5\u586B\uFF0C\u6700\u591A 500 \u5B57\uFF09"),
                /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(
                  "textarea",
                  {
                    rows: 2,
                    maxLength: 500,
                    value: emergencyReason,
                    placeholder: term(
                      mainLocked ? "\u6BD4\u5982\uFF1A\u539F\u4E3B\u684C\u5361\u4F4F / \u5931\u8054\uFF0C\u6025\u9700\u6539\u6D3E" : "\u6BD4\u5982\uFF1A\u8FD8\u6CA1\u6709\u660E\u786E\u4E3B\u684C\uFF0C\u5148\u628A\u804A\u5929\u684C\u9501\u5B9A\u4E3A\u4E3B\u684C"
                    ),
                    disabled: formLocked,
                    onChange: (e) => setEmergencyReason(e.target.value)
                  }
                )
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "row-actions", children: [
                /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Btn, { variant: "danger", disabled: !emergencyReady, onClick: () => void submitEmergency(), children: busy === "emergency" ? "\u63D0\u4EA4\u4E2D\u2026" : mainLocked ? "\u6025\u6551\u6539\u6D3E\uFF08\u7ACB\u5373\u751F\u6548\uFF09" : "\u9501\u5B9A\u4E3B\u684C\uFF08\u7ACB\u5373\u751F\u6548\uFF09" }),
                /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "note", children: sealed ? term("\u539F\u5C4B\u5DF2\u5C01\u5B58\uFF08\u53EA\u8BFB\uFF09\uFF0C\u4E0D\u80FD\u6025\u6551\u6539\u6D3E / \u9501\u5B9A\u4E3B\u684C\u3002") : mainLocked ? term("\u70B9\u51FB\u540E\u4F1A\u518D\u5F39\u51FA\u4E00\u6B21\u786E\u8BA4\uFF1A\u7ACB\u5373\u6539\u4E3B\u684C\u3001\u53D6\u6D88\u5E38\u89C4\u5F81\u8BE2\u3001\u9012\u5C0F\u7EB8\u6761\u7ED9\u65E7\u4E3B\u684C\u3002") : term("\u70B9\u51FB\u540E\u4F1A\u518D\u5F39\u51FA\u4E00\u6B21\u786E\u8BA4\uFF1A\u9501\u5B9A\u4E3B\u684C\u5E76\u7ACB\u5373\u751F\u6548\u3002") })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("p", { className: "note", children: term("\u539F\u56E0\u5FC5\u586B\uFF1B\u63D0\u4EA4\u65F6\u4F1A\u5E26 confirm=true\u3002\u6210\u529F\u540E\u4E3B\u684C\u7ACB\u5373\u53D8\u4E3A\u6240\u9009\u684C\uFF08source=front-desk\uFF0C\u5DF2\u9501\u5B9A\uFF09\uFF0C\u5F85\u540C\u610F\u7684\u5E38\u89C4\u5F81\u8BE2\u4F1A\u88AB\u6E05\u7A7A\uFF0C\u5E76\u8BB0\u5165\u6362\u684C\u7C3F\u4E0E\u8BB0\u4E8B\u7C3F\u3002") })
            ] })
          ] }),
          view.pendingNotices.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "stack-item", children: [
            /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "stack-item-head", children: [
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "stack-item-title", children: term("\u5F85\u6295\u9012\u7684\u6362\u684C\u5C0F\u7EB8\u6761") }),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(Chip, { tone: "warn", children: [
                view.pendingNotices.length,
                " ",
                term("\u6761")
              ] })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("p", { className: "note", children: term("\u8FD9\u4E9B\u5C0F\u7EB8\u6761\u8FD8\u5728\u53EF\u9760\u961F\u5217\u91CC\uFF0C\u7B49\u5BF9\u5E94\u7684\u684C\u5728\u7EBF\uFF08\u6216\u4E0B\u6B21\u9192\u6765\uFF09\u65F6\u6295\u9012\uFF1B\u6295\u9012\u6210\u529F\u540E\u624D\u4F1A\u79FB\u51FA\u961F\u5217\u3002") }),
            /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("ul", { className: "note-list", children: view.pendingNotices.map((n) => {
              const title = candidateTitle(n.sessionId);
              const roleLabel = n.role === "ask" ? "\u5F81\u8BE2" : n.role === "old" ? "\u65E7\u684C\u5C0F\u7EB8\u6761" : n.role === "new" ? "\u65B0\u684C\u5C0F\u7EB8\u6761" : n.role;
              return /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("li", { children: [
                /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Chip, { tone: "mute", children: term(roleLabel) }),
                " ",
                title ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("strong", { children: title }) : null,
                " ",
                /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "mono", children: n.sessionId }),
                " \xB7 ",
                n.summary,
                n.createdAt ? /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("span", { className: "note", children: [
                  "\uFF08",
                  fmtTime(n.createdAt, timeZone),
                  "\uFF09"
                ] }) : null
              ] }, n.id);
            }) })
          ] }) : null,
          /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "stack-item", children: [
            /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "stack-item-head", children: [
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "stack-item-title", children: term("\u6362\u684C\u9ED8\u8BA4\u6587\u6848") }),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Chip, { tone: "mute", children: term("\u4E94\u6BB5\u53EF\u6539") }),
              view.templatesOverridden.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(Chip, { tone: "accent", children: [
                term("\u5DF2\u81EA\u5B9A\u4E49"),
                " ",
                view.templatesOverridden.length,
                " ",
                term("\u6BB5")
              ] }) : /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Chip, { tone: "mute", children: term("\u5168\u90E8\u9ED8\u8BA4") }),
              templateDirty ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Chip, { tone: "warn", children: term("\u6709\u672A\u4FDD\u5B58\u7684\u4FEE\u6539") }) : null
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("p", { className: "note", children: term("\u8FD9\u4E94\u6BB5\u662F\u4E4B\u540E\u53D1\u8D77\u7684\u5E38\u89C4\u5F81\u8BE2 / \u5C0F\u7EB8\u6761\u7684\u9ED8\u8BA4\u6587\u6848\uFF1B\u5DF2\u53D1\u51FA\u7684\u5F81\u8BE2\u4E0D\u4F1A\u8DDF\u7740\u6539\u3002\u6025\u6551\u6539\u6D3E / \u9501\u5B9A\u4E3B\u684C\u4E0D\u8D70\u8FD9\u4E9B\u6587\u6848\u3002\u67D0\u4E00\u9879\u6E05\u7A7A\u540E\u4FDD\u5B58 = \u8FD9\u4E00\u9879\u6062\u590D\u9ED8\u8BA4\uFF1B\u4E5F\u53EF\u4EE5\u4E00\u952E\u5168\u90E8\u6062\u590D\u3002") }),
            /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("p", { className: "note", children: [
              term(FRONT_DESK_PLACEHOLDER_HINT),
              "\u3002"
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("div", { className: "stack", children: FRONT_DESK_DEFAULT_FIELDS.map((f) => /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("label", { className: "field field-block", children: [
              /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("span", { children: [
                term(f.label),
                " ",
                view.templatesOverridden.includes(f.key) ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Chip, { tone: "accent", children: term("\u5DF2\u6539") }) : null
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(
                "textarea",
                {
                  rows: f.rows,
                  value: templates[f.key],
                  disabled: formLocked,
                  onChange: (e) => editTemplate(f.key, e.target.value)
                }
              ),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "note", children: term(f.hint) })
            ] }, f.key)) }),
            /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "row-actions", children: [
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Btn, { variant: "primary", disabled: formLocked || !templateDirty, onClick: () => void saveTemplates(), children: busy === "templates" ? "\u4FDD\u5B58\u4E2D\u2026" : "\u4FDD\u5B58\u9ED8\u8BA4\u6587\u6848" }),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Btn, { disabled: formLocked || view.templatesOverridden.length === 0, onClick: () => void resetTemplates(), children: busy === "reset" ? "\u6062\u590D\u4E2D\u2026" : "\u4E94\u6BB5\u5168\u90E8\u6062\u590D\u9ED8\u8BA4" }),
              templateDirty ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Btn, { variant: "quiet", disabled: busy !== "", onClick: () => setTemplatesDraft(null), children: term("\u653E\u5F03\u672A\u4FDD\u5B58\u7684\u4FEE\u6539") }) : null,
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "note", children: term("\u4FDD\u5B58\u53EA\u5F71\u54CD\u4E4B\u540E\u65B0\u53D1\u8D77\u7684\u5F81\u8BE2\u4E0E\u5C0F\u7EB8\u6761\u3002") })
            ] })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "stack-item", children: [
            /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "stack-item-head", children: [
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "stack-item-title", children: term("\u6362\u684C\u7C3F") }),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(Chip, { tone: "mute", children: [
                term("\u6700\u8FD1"),
                " ",
                view.history.length,
                " ",
                term("\u6761")
              ] })
            ] }),
            view.history.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("p", { className: "note", children: term("\u8FD8\u6CA1\u6709\u6362\u684C\u8BB0\u5F55\u3002\u53D1\u8D77\u4E00\u6B21\u5F81\u8BE2\u3001\u5F53\u524D\u4E3B\u684C\u7B54\u590D\u3001\u4E3B\u684C\u81EA\u884C\u53D1\u8D77\u6362\u684C\uFF0C\u6216\u7BA1\u7406\u5458\u6025\u6551\u6539\u6D3E / \u9501\u5B9A\u4E3B\u684C\u540E\u4F1A\u8BB0\u5728\u8FD9\u91CC\u3002") }) : /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("table", { className: "table", children: [
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("thead", { children: /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("tr", { children: [
                /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("th", { children: term("\u65F6\u95F4") }),
                /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("th", { children: term("\u4E8B\u4EF6") }),
                /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("th", { children: term("\u6458\u8981") }),
                /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("th", { children: term("\u7ECF\u7531") })
              ] }) }),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("tbody", { children: view.history.map((item, index) => {
                const meta = FRONT_DESK_EVENT_LABEL[item.event];
                return /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("tr", { children: [
                  /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("td", { className: "mono", children: fmtTime(item.at, timeZone) }),
                  /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("td", { children: /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Chip, { tone: meta?.tone ?? "mute", children: term(meta?.label ?? item.event) }) }),
                  /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("td", { children: [
                    item.summary,
                    item.reason ? /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "note", children: [
                      term("\u539F\u56E0"),
                      "\uFF1A",
                      item.reason
                    ] }) : null
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("td", { children: term(item.by === "admin" ? "\u7BA1\u7406\u5458" : item.by === "agent" ? "\u4E3B\u684C" : "\u7CFB\u7EDF") })
                ] }, `${item.at}-${item.event}-${item.requestId ?? ""}-${index}`);
              }) })
            ] })
          ] })
        ] })
      ]
    }
  );
}
function RootPanel(props) {
  const { service, toast, config } = props;
  const [target, setTarget] = (0, import_react17.useState)("");
  const [migrate, setMigrate] = (0, import_react17.useState)(true);
  const [busy, setBusy] = (0, import_react17.useState)(false);
  const [done, setDone] = (0, import_react17.useState)(null);
  const explicit = config.rootSource === "explicit";
  const sealed = Boolean(config.sealed);
  const sourceLabel = config.rootSource === "explicit" ? "cordis.patch.yml \u7684 root \u663E\u5F0F\u6307\u5B9A\uFF08\u4F18\u5148\uFF09" : config.rootSource === "pointer" ? "\u8BBE\u7F6E\u9875\u9009\u62E9\uFF08\u91CD\u542F\u540E\u751F\u6548\uFF09" : "\u9ED8\u8BA4\u4F4D\u7F6E";
  const run = async () => {
    const next = target.trim();
    if (next === "") {
      toast("\u5148\u586B\u5199\u65B0\u7684\u6839\u76EE\u5F55\u8DEF\u5F84", "err");
      return;
    }
    const message = migrate ? `\u786E\u8BA4\u628A\u5F53\u524D\u6574\u4E2A\u5BB6\u590D\u5236\u5230\u65B0\u6839\u76EE\u5F55\uFF1F

${next}

\u590D\u5236\u5B8C\u6210\u540E\uFF0C\u91CD\u542F DeepSeek Harness \u624D\u4F1A\u6539\u7528\u65B0\u6839\u76EE\u5F55\uFF1B\u65E7\u5BB6\u4FDD\u7559\u4E0D\u52A8\u3002` : `\u786E\u8BA4\u53EA\u5207\u6362\u6839\u76EE\u5F55\uFF1F

${next}

\u65B0\u76EE\u5F55\u662F\u7A7A\u5BB6\u8FD8\u662F\u5DF2\u6709\u4E4B\u5BB6\uFF0C\u4EE5\u540E\u53F0\u6821\u9A8C\u4E3A\u51C6\uFF1B\u91CD\u542F DeepSeek Harness \u540E\u751F\u6548\uFF1B\u65E7\u5BB6\u4FDD\u7559\u4E0D\u52A8\u3002`;
    if (!window.confirm(message)) return;
    setBusy(true);
    try {
      const res = await service.changeRoot({ root: next, migrate });
      setDone({ root: res.root, migrated: res.migrated });
      setTarget("");
      toast(res.migrated ? "\u5DF2\u628A\u5BB6\u590D\u5236\u5230\u65B0\u6839\u76EE\u5F55\uFF1B\u91CD\u542F DSH \u540E\u751F\u6548" : "\u5DF2\u9009\u62E9\u65B0\u6839\u76EE\u5F55\uFF1B\u91CD\u542F DSH \u540E\u751F\u6548", "ok");
    } catch (e) {
      toast("\u6362\u6839\u76EE\u5F55\u5931\u8D25\uFF1A" + (e instanceof Error ? e.message : String(e)), "err");
    } finally {
      setBusy(false);
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(Panel, { title: "\u6839\u76EE\u5F55", sub: "\u6362\u5BB6", children: [
    /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "kv-grid", children: [
      /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(KV, { k: "\u5F53\u524D\u6839\u76EE\u5F55", v: config.root, mono: true }),
      /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(KV, { k: "\u6765\u6E90", v: sourceLabel })
    ] }),
    sealed ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("p", { className: "note note-warn", children: "\u539F\u5C4B\u5DF2\u5C01\u5B58\uFF0C\u6362\u6839\u4E0D\u53EF\u7528\uFF1B\u8BF7\u5148\u5728\u300C\u642C\u5BB6\u300D\u91CC\u89E3\u9664\u5C01\u5B58\u3002" }) : null,
    explicit ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("p", { className: "note note-warn", children: "\u6839\u76EE\u5F55\u7531 cordis.patch.yml \u7684 root \u663E\u5F0F\u6307\u5B9A\uFF0C\u4F18\u5148\u7EA7\u9AD8\u4E8E\u8FD9\u91CC\u7684\u6362\u6839\uFF1B\u8981\u6362\u5BB6\u8BF7\u5148\u4FEE\u6539\u90A3\u4EFD\u914D\u7F6E\uFF08\u6216\u5220\u6389 root \u5B57\u6BB5\uFF09\u3002" }) : /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(import_jsx_runtime17.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("p", { className: "note", children: "\u6362\u6839\u76EE\u5F55\u540E\u8981\u91CD\u542F DeepSeek Harness \u624D\u4F1A\u751F\u6548\uFF0C\u65E7\u5BB6\u539F\u6837\u4FDD\u7559\u3002\u52FE\u9009\u300C\u628A\u5F53\u524D\u6574\u4E2A\u5BB6\u590D\u5236\u5230\u65B0\u6839\u76EE\u5F55\u300D\u4F1A\u628A\u6863\u6848\u697C\u3001\u4EBA\u683C\u3001\u79C1\u4EBA\u7A7A\u95F4\u3001\u5907\u4EFD\u4E0E\u8BB0\u4E8B\u7C3F\u7B49\u6574\u5C4B\u590D\u5236\u8FC7\u53BB\uFF08\u4E0D\u542B\u754C\u9762\u4EE4\u724C\u4E0E\u9501\u6587\u4EF6\uFF09\u3002" }),
      /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "stack", children: [
        /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("label", { className: "field field-block", children: [
          "\u65B0\u6839\u76EE\u5F55\uFF08\u7EDD\u5BF9\u8DEF\u5F84\uFF09",
          /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(
            "input",
            {
              value: target,
              placeholder: "\u4F8B\u5982 D:\\\\\u6211\u7684\u5982\u6211\u6240\u4E66",
              onChange: (e) => setTarget(e.target.value),
              disabled: busy || sealed
            }
          )
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("label", { className: "field field-inline", children: [
          /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("input", { type: "checkbox", checked: migrate, onChange: (e) => setMigrate(e.target.checked), disabled: busy || sealed }),
          "\u628A\u5F53\u524D\u6574\u4E2A\u5BB6\u590D\u5236\u5230\u65B0\u6839\u76EE\u5F55\uFF08\u63A8\u8350\uFF1B\u65B0\u76EE\u5F55\u987B\u4E3A\u7A7A\uFF09"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "row-actions", children: [
          /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Btn, { variant: "primary", disabled: busy || sealed || target.trim() === "", onClick: () => void run(), children: busy ? "\u6B63\u5728\u6362\u5BB6\u2026" : migrate ? "\u628A\u5BB6\u642C\u5230\u8FD9\u91CC" : "\u53EA\u5207\u6362\u6839\u76EE\u5F55" }),
          /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "note", children: "\u53EA\u5207\u6362\uFF1A\u7A7A\u76EE\u5F55\u6216\u5DF2\u6709\u7684\u5982\u6211\u6240\u4E66\u4E4B\u5BB6" })
        ] })
      ] }),
      done ? /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("p", { className: "note note-warn", children: [
        "\u5DF2\u5199\u5165\u6839\u76EE\u5F55\u9009\u62E9\uFF1A",
        done.root,
        "\u3002",
        done.migrated ? "\u5F53\u524D\u5BB6\u5DF2\u6574\u5C4B\u590D\u5236\u8FC7\u53BB\uFF0C\u65E7\u5BB6\u672A\u52A8\u3002" : "\u539F\u5BB6\u672A\u52A8\u3002",
        "\u91CD\u542F DSH \u540E\u751F\u6548\u3002"
      ] }) : null
    ] })
  ] });
}
function CleanupPanel(props) {
  const { service, toast, sealed } = props;
  const [preview, setPreview] = (0, import_react17.useState)(null);
  const [result, setResult] = (0, import_react17.useState)(null);
  const [busy, setBusy] = (0, import_react17.useState)(false);
  const loadPreview = async () => {
    setBusy(true);
    try {
      const res = await service.runCleanup({ dryRun: true });
      setPreview(res);
      setResult(null);
    } catch (e) {
      toast("\u9884\u89C8\u6E05\u7406\u5931\u8D25\uFF1A" + String(e.message), "err");
    } finally {
      setBusy(false);
    }
  };
  const execute = async () => {
    if (!preview) return;
    if (preview.items.length > 0) {
      const ok = window.confirm(
        `\u786E\u8BA4\u5220\u9664\u4EE5\u4E0A ${preview.summary.count} \u9879\uFF08\u7EA6 ${fmtBytes(preview.summary.bytes)}\uFF09\uFF1F
\u53EA\u6E05\u7406 \u8FD0\u884C/ \u91CC\u7684\u65E7\u62A5\u544A\u3001\u65E7\u5305\u548C\u8D85\u65F6\u4E34\u65F6\u6587\u4EF6\uFF1B\u4E0D\u4F1A\u52A8 \u5907\u4EFD/\u3001\u5386\u53F2\u8BB0\u5FC6\u6216\u72B6\u6001\u6587\u4EF6\u3002`
      );
      if (!ok) return;
    }
    setBusy(true);
    try {
      const res = await service.runCleanup({ dryRun: false });
      setResult(res);
      setPreview(null);
      toast(`\u5DF2\u6E05\u7406 ${res.removedCount} \u9879\uFF0C\u91CA\u653E ${fmtBytes(res.freedBytes)}`, "ok");
    } catch (e) {
      toast("\u6E05\u7406\u5931\u8D25\uFF1A" + String(e.message), "err");
    } finally {
      setBusy(false);
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(
    Panel,
    {
      title: "\u8FD0\u884C\u72B6\u6001\u6E05\u7406",
      sub: "\u5148\u9884\u89C8\uFF0C\u518D\u6267\u884C",
      actions: /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(import_jsx_runtime17.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Btn, { disabled: busy || sealed, onClick: () => void loadPreview(), children: busy ? "\u8BFB\u53D6\u4E2D\u2026" : preview ? "\u91CD\u65B0\u9884\u89C8" : "\u9884\u89C8\u6E05\u7406" }),
        preview && preview.items.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Btn, { variant: "primary", disabled: busy || sealed, onClick: () => void execute(), children: "\u7ACB\u5373\u6E05\u7406\u8FD0\u884C\u72B6\u6001" }) : null
      ] }),
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("p", { className: "note", children: "\u53EA\u6E05\u7406 \u8FD0\u884C/ \u91CC\u7684 rofm \u62A5\u544A\uFF08\u7559\u6700\u8FD1 50 \u4EFD\u6216 90 \u5929\uFF09\u3001\u538B\u7F29\u62A5\u544A\uFF08\u540C\u4E0A\uFF09\u3001\u65E7\u642C\u5BB6\u5305\uFF08\u7559 3 \u4E2A\uFF09\u3001\u65E7\u9000\u623F\u5305\uFF08\u7559 5 \u4E2A\uFF09\u3001\u8D85\u8FC7 24 \u5C0F\u65F6\u7684 .tmp-* \u4E0E\u9057\u7559\u9501\u6587\u4EF6\u3002\u6C38\u4E0D\u5220\u9664 last.json \u6307\u5411\u7684\u5F53\u524D\u5305\u4E0E\u72B6\u6001\u6587\u4EF6\uFF0C\u4E5F\u7EDD\u4E0D\u52A8 \u5907\u4EFD/ \u6216\u5386\u53F2\u8BB0\u5FC6\u3002\u6BCF\u5929 rofm \u7ED3\u675F\u65F6\u81EA\u52A8\u6E05\u7406\u4E00\u6B21\uFF08\u53EA\u6E05\u524D\u5929\u53CA\u4EE5\u524D\uFF09\u3002" }),
        sealed ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("p", { className: "note note-warn", children: "\u539F\u5C4B\u5DF2\u5C01\u5B58\uFF08\u53EA\u8BFB\uFF09\uFF0C\u6E05\u7406\u4E0D\u53EF\u7528\u3002\u8BF7\u5148\u5230\u300C\u8FD0\u884C \u2192 \u642C\u5BB6 \u2192 \u5C01\u5B58\u539F\u5C4B\u300D\u89E3\u9664\u5C01\u5B58\u3002" }) : null,
        preview ? preview.items.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("p", { className: "note", children: "\u6CA1\u6709\u9700\u8981\u6E05\u7406\u7684\u6587\u4EF6\u3002" }) : /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(import_jsx_runtime17.Fragment, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("p", { className: "note", children: [
            "\u9884\u89C8\uFF08",
            fmtTime(preview.generatedAt, props.timeZone),
            "\uFF09\uFF1A\u5C06\u5220\u9664 ",
            /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("strong", { children: preview.summary.count }),
            " \u9879\uFF0C\u7EA6",
            " ",
            /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("strong", { children: fmtBytes(preview.summary.bytes) }),
            "\u3002"
          ] }),
          preview.truncated ? /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("p", { className: "note note-warn", children: [
            "\u6587\u4EF6\u8F83\u591A\uFF0C\u4E0B\u8868\u53EA\u5C55\u793A\u524D ",
            preview.displayCount ?? preview.items.length,
            " \u9879\uFF1B\u786E\u8BA4\u6267\u884C\u540E\u4ECD\u4F1A\u6E05\u7406\u5168\u90E8",
            " ",
            preview.summary.count,
            " \u9879\u3002"
          ] }) : null,
          /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("table", { className: "table", children: [
            /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("thead", { children: /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("tr", { children: [
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("th", { children: "\u7C7B\u522B" }),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("th", { children: "\u6587\u4EF6" }),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("th", { children: "\u539F\u56E0" }),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("th", { children: "\u5927\u5C0F" })
            ] }) }),
            /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("tbody", { children: preview.items.map((item) => /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("tr", { children: [
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("td", { children: /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Chip, { tone: "mute", children: item.label }) }),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("td", { className: "mono", children: item.rel }),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("td", { children: item.reason }),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("td", { className: "mono", children: fmtBytes(item.bytes) })
            ] }, item.rel)) })
          ] })
        ] }) : null,
        result ? /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("p", { className: "note", children: [
          "\u4E0A\u6B21\u6E05\u7406\u5B8C\u6210\uFF1A\u5220\u9664 ",
          result.removedCount,
          " \u9879\uFF0C\u91CA\u653E ",
          fmtBytes(result.freedBytes),
          "\uFF1B\u5DF2\u8BB0\u8FDB\u8BB0\u4E8B\u7C3F\uFF08run-pruned\uFF09\u3002"
        ] }) : null
      ]
    }
  );
}
function AppearancePanel() {
  const { theme, setTheme } = useTheme();
  const choices = [
    { id: "dark", name: "\u6DF1\u8272", hint: "\u661F\u7A79\u591C\u8272 \xB7 \u70EB\u91D1", swatch: "theme-preview-dark" },
    { id: "light", name: "\u6D45\u8272", hint: "\u6668\u5149\u7EB8\u9875 \xB7 \u58A8\u91D1", swatch: "theme-preview-light" }
  ];
  return /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(Panel, { title: "\u5916\u89C2", sub: "\u6DF1\u8272 / \u6D45\u8272\u53EF\u9009", children: [
    /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("p", { className: "note", children: [
      "\u4E24\u5957\u76AE\u80A4\u53EF\u4EE5\u968F\u65F6\u6362\uFF1A",
      /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("strong", { children: "\u6DF1\u8272" }),
      "\u662F\u661F\u7A79\u4E66\u518C\u7684\u591C\u8272\u4E0E\u70EB\u91D1\uFF0C",
      /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("strong", { children: "\u6D45\u8272" }),
      "\u662F\u6668\u5149\u91CC\u7684\u7EB8\u9875\u4E0E\u58A8\u91D1\u3002\u9009\u597D\u4F1A\u8BB0\u5728\u5F53\u524D\u6D4F\u89C8\u5668\u91CC\uFF0C\u4E0B\u6B21\u6253\u5F00\u4ECD\u662F\u8FD9\u4E00\u5957\uFF1B\u53EA\u6539\u300A\u5982\u6211\u6240\u4E66\u300B\u81EA\u5DF1\u7684\u754C\u9762\uFF0C\u4E0D\u52A8\u5BBF\u4E3B\u8BBE\u7F6E\u3002"
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("div", { className: "theme-options", role: "group", "aria-label": "\u754C\u9762\u4E3B\u9898", children: choices.map((choice) => {
      const on = theme === choice.id;
      return /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(
        "button",
        {
          type: "button",
          className: "theme-option" + (on ? " is-on" : ""),
          "aria-pressed": on,
          onClick: () => setTheme(choice.id),
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("span", { className: "theme-preview " + choice.swatch, "aria-hidden": "true", children: [
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("i", {}),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("i", {}),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("i", {})
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("span", { className: "theme-option-copy", children: [
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("strong", { children: choice.name }),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { children: choice.hint })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "theme-option-check", "aria-hidden": "true", children: on ? "\u2713" : "" })
          ]
        },
        choice.id
      );
    }) })
  ] });
}
function BrandingPanel(props) {
  const { toast } = props;
  const { branding, saveBranding, resetBranding } = useBranding();
  const [draft, setDraft] = (0, import_react17.useState)(() => ({ ...branding }));
  (0, import_react17.useEffect)(() => {
    setDraft({ ...branding });
  }, [branding]);
  const setField = (key, value) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };
  const dirty = BRANDING_KEYS.some((key) => draft[key] !== branding[key]);
  const overridden = brandingOverridden(branding);
  const isFieldOverridden = (key) => branding[key] !== DEFAULT_BRANDING[key];
  const save = () => {
    const next = normalizeBranding(draft);
    saveBranding(next);
    setDraft({ ...next });
    toast("\u540D\u5B57\u4E0E\u5C01\u9762\u5DF2\u4FDD\u5B58\uFF1B\u4FA7\u680F\u4E0E\u5C01\u9762\u5DF2\u66F4\u65B0\uFF08\u8BB0\u5728\u5F53\u524D\u6D4F\u89C8\u5668\uFF09", "ok");
  };
  const reset = () => {
    resetBranding();
    setDraft({ ...DEFAULT_BRANDING });
    toast("\u540D\u5B57\u4E0E\u5C01\u9762\u5DF2\u6062\u590D\u9ED8\u8BA4", "ok");
  };
  return /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(
    Panel,
    {
      title: "\u540D\u5B57\u4E0E\u5C01\u9762",
      sub: "\u56DB\u5904\u6587\u5B57 \xB7 \u5355\u72EC\u53EF\u6539 \xB7 \u8BB0\u5728\u5F53\u524D\u6D4F\u89C8\u5668",
      actions: /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(import_jsx_runtime17.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Btn, { disabled: overridden.length === 0 && !dirty, onClick: reset, children: "\u6062\u590D\u9ED8\u8BA4" }),
        /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Btn, { variant: "primary", disabled: !dirty, onClick: save, children: "\u4FDD\u5B58" })
      ] }),
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("p", { className: "note", children: [
          "\u5C01\u9762\u6807\u9898\u3001\u5C01\u9762\u9898\u8BB0\u3001\u5DE6\u4E0A\u89D2\u5370\u8BB0\u548C\u4E66\u4FA7\u540D\u5B57\u90FD\u53EF\u4EE5\u5355\u72EC\u6539\uFF0C",
          /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("strong", { children: "\u7559\u7A7A = \u7528\u8FD9\u4E00\u9879\u7684\u9ED8\u8BA4" }),
          "\u3002\u4FDD\u5B58\u540E\u4FA7\u680F\u4E0E\u5C01\u9762\u7ACB\u523B\u751F\u6548\uFF0C\u548C\u4E3B\u9898\u4E00\u6837\u8BB0\u5728\u5F53\u524D\u6D4F\u89C8\u5668\u91CC\uFF0C\u4E0B\u6B21\u6253\u5F00\u4ECD\u662F\u8FD9\u4E00\u5957\uFF1B\u53EA\u6539\u754C\u9762\u663E\u793A\uFF0C\u4E0D\u6539\u63D2\u4EF6\u540D\u3001\u6570\u636E\u76EE\u5F55\u4E0E\u5DE5\u5177\u3002\u5C01\u9762\u6807\u9898\u82E5\u6539\u6210\u522B\u7684\uFF0C\u539F\u6765\u7684\u62FC\u97F3\u300CRU WO SU SHU\u300D\u4F1A\u81EA\u52A8\u6536\u8D77\u3002"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "branding-form", children: [
          /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "branding-row", children: [
            /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("label", { className: "field field-block", children: [
              /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("span", { className: "branding-field-label", children: [
                "\u5DE6\u4E0A\u89D2\u5370\u8BB0",
                isFieldOverridden("brandMark") ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Chip, { tone: "accent", children: "\u5DF2\u6539" }) : null
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(
                "input",
                {
                  value: draft.brandMark,
                  maxLength: BRANDING_LIMITS.brandMark,
                  placeholder: DEFAULT_BRANDING.brandMark,
                  onChange: (e) => setField("brandMark", e.target.value)
                }
              ),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "field-hint", children: "\u4E66\u518C\u5DE6\u4E0A\u89D2\u5706\u5370\u91CC\u7684 1\u20134 \u4E2A\u5B57" })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("label", { className: "field field-block", children: [
              /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("span", { className: "branding-field-label", children: [
                "\u4E66\u4FA7\u540D\u5B57",
                isFieldOverridden("brandTitle") ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Chip, { tone: "accent", children: "\u5DF2\u6539" }) : null
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(
                "input",
                {
                  value: draft.brandTitle,
                  maxLength: BRANDING_LIMITS.brandTitle,
                  placeholder: DEFAULT_BRANDING.brandTitle,
                  onChange: (e) => setField("brandTitle", e.target.value)
                }
              ),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "field-hint", children: "\u4FA7\u680F\u4E66\u540D\uFF0C\u6700\u591A 12 \u5B57\uFF1B\u957F\u4E86\u4F1A\u81EA\u52A8\u7F29\u5C0F\u6216\u6362\u884C" })
            ] })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("label", { className: "field field-block", children: [
            /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("span", { className: "branding-field-label", children: [
              "\u5C01\u9762\u6807\u9898",
              isFieldOverridden("coverTitle") ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Chip, { tone: "accent", children: "\u5DF2\u6539" }) : null
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(
              "input",
              {
                value: draft.coverTitle,
                maxLength: BRANDING_LIMITS.coverTitle,
                placeholder: DEFAULT_BRANDING.coverTitle,
                onChange: (e) => setField("coverTitle", e.target.value)
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "field-hint", children: "\u7FFB\u5F00\u524D\u7684\u5927\u6807\u9898\uFF0C\u6700\u591A 12 \u5B57\uFF1B\u6539\u8FC7\u540E\u539F\u62FC\u97F3\u81EA\u52A8\u6536\u8D77" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("label", { className: "field field-block", children: [
            /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("span", { className: "branding-field-label", children: [
              "\u5C01\u9762\u9898\u8BB0",
              isFieldOverridden("coverQuote") ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Chip, { tone: "accent", children: "\u5DF2\u6539" }) : null
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(
              "textarea",
              {
                value: draft.coverQuote,
                rows: 3,
                maxLength: BRANDING_LIMITS.coverQuote,
                placeholder: DEFAULT_BRANDING.coverQuote,
                onChange: (e) => setField("coverQuote", e.target.value)
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "field-hint", children: "\u5C01\u9762\u4E0A\u7684\u5C0F\u5B57\uFF0C\u53EF\u6362\u884C\uFF0C\u6700\u591A 80 \u5B57\uFF1B\u7559\u7A7A\u7528\u9ED8\u8BA4\u9898\u8BB0" })
          ] })
        ] })
      ]
    }
  );
}
var HUB_CONNECTION_LABEL = {
  connected: "\u63A5\u5165",
  disconnected: "\u65AD\u5F00"
};
var HUB_CONNECTION_REASON_LABEL = {
  registered: "\u65B0\u63A5\u5165",
  "re-registered": "\u540C\u7248\u672C\u8EAB\u4EFD\u91CD\u767B\u8BB0",
  replaced: "\u88AB\u65B0\u7248\u672C\u66FF\u6362",
  disposed: "\u63D2\u4EF6\u91CA\u653E",
  "hub-disposed": "\u4E2D\u67A2\u5173\u95ED"
};
var HUB_CAPABILITY_LABEL = {
  listen: "\u542C\u4E8B\u4EF6",
  speak: "\u53EF\u8BF4\u8BDD",
  "rest-state-reader": "\u8BFB\u4F11\u606F\u72B6\u6001",
  "rhythm-event-listener": "\u8282\u5F8B\u76D1\u542C",
  "daily-close-handler": "\u65E5\u7EC8\u6536\u5C3E"
};
function hubConnectionDetail(event, slotTitles) {
  const parts = [];
  if (event.slot) parts.push(slotTitles.get(event.slot) ?? event.slot);
  if (event.name || event.moduleId) parts.push(event.name || event.moduleId || "");
  if (event.moduleVersion) parts.push(`v${event.moduleVersion}`);
  if (event.reason) parts.push(HUB_CONNECTION_REASON_LABEL[event.reason] ?? event.reason);
  return parts.filter(Boolean).join(" \xB7 ");
}
function HubSlotCard(props) {
  const { slot, slotTitles, busy, onToggle } = props;
  const overlaps = slot.overlaps.map((id) => slotTitles.get(id) ?? id).join("\u3001");
  const moduleName = slot.module?.name || slot.module?.id || "";
  const scheduleOff = slot.scheduleEnabled === false || slot.eventEnabled === false;
  const schedulePaused = slot.schedulePaused === true && !scheduleOff;
  const compactBlank = slot.generic === true && !slot.module && !slot.blockedBy;
  const statusChip = !slot.module ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Chip, { tone: "mute", children: "\u7A7A\u69FD\u4F4D" }) : scheduleOff ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Chip, { tone: "warn", children: "\u5DF2\u63A5\u5165 \xB7 \u4F5C\u606F\u65AD\u4F20" }) : schedulePaused ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Chip, { tone: "warn", children: "\u5DF2\u63A5\u5165 \xB7 \u7761\u7720\u6682\u505C" }) : /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Chip, { tone: "ok", children: "\u5DF2\u63A5\u5165 \xB7 \u4F5C\u606F\u901A\u9053\u4E2D" });
  return /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(
    "div",
    {
      className: [
        "stack-item hub-slot",
        scheduleOff || schedulePaused ? "hub-slot-paused" : "",
        compactBlank ? "hub-slot-blank" : ""
      ].filter(Boolean).join(" "),
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "stack-item-head", children: [
          /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "stack-item-title", children: slot.title }),
          statusChip,
          slot.reserved ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Chip, { tone: "mute", children: "\u9884\u7559" }) : null,
          slot.blockedBy ? /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(Chip, { tone: "warn", children: [
            "\u4E0E ",
            slotTitles.get(slot.blockedBy) ?? slot.blockedBy,
            " \u4E92\u65A5"
          ] }) : null
        ] }),
        !compactBlank ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("p", { className: "note", children: slot.summary }) : null,
        slot.module ? /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "hub-module", children: [
          /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "hub-module-name", children: [
            /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("strong", { children: moduleName }),
            /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "mono", children: slot.module.version })
          ] }),
          slot.module.capabilities.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("div", { className: "chips", children: slot.module.capabilities.map((capability) => /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Chip, { tone: "accent", children: HUB_CAPABILITY_LABEL[capability] ?? capability }, capability)) }) : null,
          /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("p", { className: "note", children: [
            slot.module.hasOnEvent ? "\u53EF\u63A5\u6536\u4F5C\u606F\u901A\u9053\u4E0E rofm \u65E5\u7EC8\u4FE1\u53F7" : "\u672A\u6CE8\u518C\u4E8B\u4EF6\u56DE\u8C03",
            slot.module.hasWakeContent ? " \xB7 \u53EF\u63D0\u4F9B\u9192\u6765\u9875\u6BB5\u843D" : "",
            slot.module.registeredAt ? ` \xB7 \u63A5\u5165\u4E8E ${fmtTime(slot.module.registeredAt)}` : ""
          ] })
        ] }) : /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("p", { className: "note", children: slot.blockedBy ? `\u5F53\u524D\u88AB\u300C${slotTitles.get(slot.blockedBy) ?? slot.blockedBy}\u300D\u5360\u7528\uFF1B${overlaps ? `\u4E0E ${overlaps} \u4E92\u65A5\u3002` : ""}` : compactBlank ? "\u7B49\u5F85\u5668\u5B98\u63A5\u5165\uFF1B\u63A5\u5165\u540E\u5728\u6B64\u663E\u793A\u540D\u79F0\u3001\u7248\u672C\u548C\u80FD\u529B\u3002" : overlaps ? `\u53EF\u63A5\u5165\uFF1B\u4E0E ${overlaps} \u4E92\u65A5\u3002` : "\u7B49\u5F85\u540E\u7EED\u5668\u5B98\u63A5\u5165\u3002" }),
        slot.module && schedulePaused ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("p", { className: "note note-warn", children: "\u4F5C\u606F\u5904\u4E8E\u7761\u7720 / \u4F11\u606F\u6BB5\uFF1A\u666E\u901A\u4F5C\u606F\u63D0\u9192\u6682\u505C\u4F20\u9012\uFF0C\u4EC5\u7761\u4E0B\u3001\u4F11\u606F\u5F00\u59CB\u3001\u4F11\u606F\u7ED3\u675F\u548C\u9192\u6765\u8FB9\u754C\u4E8B\u4EF6\u4ECD\u4F1A\u9001\u8FBE\u3002" }) : null,
        /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "hub-slot-actions", children: [
          slot.module ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(
            Btn,
            {
              variant: scheduleOff ? "primary" : "danger",
              disabled: busy,
              onClick: () => onToggle(slot, scheduleOff),
              children: busy ? "\u4FDD\u5B58\u4E2D\u2026" : scheduleOff ? "\u6062\u590D\u4F5C\u606F\u4F20\u9012" : "\u505C\u6B62\u4F5C\u606F\u4F20\u9012"
            }
          ) : /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Btn, { disabled: true, children: "\u672A\u63A5\u5165\u5668\u5B98" }),
          slot.module && scheduleOff ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "note note-warn", children: "\u4EC5\u505C\u6B62\u7EE7\u7EED\u4F20\u9012\u4F5C\u606F\u4FE1\u606F\uFF1B\u63D2\u4EF6\u4ECD\u767B\u8BB0\u5728\u7EBF\uFF0C\u9192\u6765\u9875\u4E3B\u52A8\u91C7\u96C6\u548C\u5668\u5B98\u81EA\u6709\u8D26\u672C\u4E0D\u53D7\u5F71\u54CD\u3002" }) : null
        ] })
      ]
    }
  );
}
function HubPanel(props) {
  const { service, toast, timeZone } = props;
  const [view, setView] = (0, import_react17.useState)(null);
  const [error, setError] = (0, import_react17.useState)(null);
  const [loading, setLoading] = (0, import_react17.useState)(true);
  const [pendingSlot, setPendingSlot] = (0, import_react17.useState)(null);
  const [refreshing, setRefreshing] = (0, import_react17.useState)(false);
  const requestSeq = (0, import_react17.useRef)(0);
  const aliveRef = (0, import_react17.useRef)(true);
  (0, import_react17.useEffect)(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      requestSeq.current += 1;
    };
  }, []);
  const load = (0, import_react17.useCallback)(async () => {
    const seq = ++requestSeq.current;
    setLoading(true);
    setError(null);
    try {
      const next = await service.hubAdmin();
      if (aliveRef.current && seq === requestSeq.current) setView(next);
    } catch (e) {
      if (aliveRef.current && seq === requestSeq.current) setError(e);
    } finally {
      if (aliveRef.current && seq === requestSeq.current) setLoading(false);
    }
  }, [service]);
  (0, import_react17.useEffect)(() => {
    void load();
  }, [load]);
  const toggleSlot = async (slot, eventEnabled) => {
    if (!eventEnabled) {
      const organName = slot.module?.name || slot.module?.id || slot.title;
      const ok = window.confirm(
        `\u505C\u6B62\u5411\u300C${organName}\u300D\u7EE7\u7EED\u4F20\u9012\u4F5C\u606F\u4FE1\u606F\uFF1F

\u5B83\u4ECD\u4FDD\u6301\u63D2\u4EF6\u5B89\u88C5\u3001\u4E2D\u67A2\u767B\u8BB0\u548C\u9192\u6765\u9875\u4E3B\u52A8\u91C7\u96C6\uFF1B\u53EA\u662F\u4E0D\u518D\u6536\u5230\u540E\u7EED\u4F5C\u606F / \u8282\u5F8B\u63A8\u9001\u3002\u5668\u5B98\u81EA\u5DF1\u7684\u8FD0\u884C\u8D26\u4ECD\u7531\u5668\u5B98\u63D2\u4EF6\u8BB0\u5F55\u3002`
      );
      if (!ok) return;
    }
    const seq = ++requestSeq.current;
    setPendingSlot(slot.slot);
    try {
      const next = await service.updateHubSlot({ slot: slot.slot, eventEnabled });
      if (aliveRef.current && seq === requestSeq.current) {
        setView(next);
        toast(eventEnabled ? `\u5DF2\u6062\u590D\u5411\u300C${slot.title}\u300D\u4F20\u9012\u4F5C\u606F\u4FE1\u606F` : `\u5DF2\u505C\u6B62\u5411\u300C${slot.title}\u300D\u4F20\u9012\u4F5C\u606F\u4FE1\u606F`, "ok");
      }
    } catch (e) {
      toast("\u69FD\u4F4D\u8BBE\u7F6E\u5931\u8D25\uFF1A" + String(e.message), "err");
      await load();
    } finally {
      if (aliveRef.current && seq === requestSeq.current) setPendingSlot(null);
    }
  };
  const refreshRhythm = async () => {
    const seq = ++requestSeq.current;
    setRefreshing(true);
    try {
      const next = await service.refreshHub();
      if (aliveRef.current && seq === requestSeq.current) {
        setView(next);
        toast("\u5DF2\u63A8\u8FDB\u4E00\u6B21\u4E2D\u67A2\u8282\u5F8B\u5BF9\u8D26", "ok");
      }
    } catch (e) {
      toast("\u8282\u5F8B\u5237\u65B0\u5931\u8D25\uFF1A" + String(e.message), "err");
      await load();
    } finally {
      if (aliveRef.current && seq === requestSeq.current) setRefreshing(false);
    }
  };
  const slotTitles = new Map((view?.slots ?? []).map((slot) => [slot.slot, slot.title]));
  const state = view?.state;
  const mainDesk = state?.mainDesk;
  const connectedCount = view?.slots?.filter((slot) => slot.module).length ?? 0;
  const pausedCount = view?.slots?.filter((slot) => slot.module && (slot.scheduleEnabled === false || slot.eventEnabled === false)).length ?? 0;
  const schedulePausedCount = view?.slots?.filter((slot) => slot.module && slot.scheduleEnabled !== false && slot.eventEnabled !== false && slot.schedulePaused === true).length ?? 0;
  return /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(
    Panel,
    {
      title: "\u4E2D\u67A2 / \u5DF2\u63A5\u5165\u5668\u5B98",
      sub: "\u4F5C\u606F\u4F20\u9012\u3001\u5668\u5B98\u771F\u5B9E\u4E0A\u4E0B\u7EBF\u4E0E rofm \u65E5\u7EC8\u4FE1\u53F7\uFF1B\u5F00\u5173\u4E0D\u4F1A\u65AD\u5F00\u63D2\u4EF6",
      actions: /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Btn, { variant: "primary", disabled: loading || refreshing || pendingSlot !== null || view?.available !== true, onClick: () => void refreshRhythm(), children: refreshing ? "\u5BF9\u8D26\u4E2D\u2026" : "\u7ACB\u5373\u8282\u5F8B\u5BF9\u8D26" }),
      children: [
        loading && !view ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Spinner, { label: "\u8BFB\u53D6\u4E2D\u67A2\u72B6\u6001\u2026" }) : null,
        error ? /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "stack", children: [
          /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(ErrorBox, { error }),
          /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("div", { children: /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Btn, { onClick: () => void load(), children: "\u91CD\u8BD5" }) })
        ] }) : null,
        !error && view && view.available === false ? /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "stack", children: [
          /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Chip, { tone: "mute", children: "\u4E2D\u67A2\u672A\u6302\u8F7D" }),
          /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("p", { className: "note", children: view.reason ?? "\u5F53\u524D\u57FA\u5EA7\u6CA1\u6709\u66B4\u9732 shengWuZhong \u7BA1\u7406\u63A5\u53E3\u3002" }),
          /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("div", { children: /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Btn, { onClick: () => void load(), children: "\u91CD\u65B0\u68C0\u6D4B" }) })
        ] }) : null,
        !error && view?.available === true ? /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "stack hub-admin", children: [
          /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "kv-grid", children: [
            /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(
              KV,
              {
                k: "\u4E2D\u67A2\u7248\u672C",
                v: /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "chips", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "mono", children: view.version ?? "\u672A\u77E5" }),
                  /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Chip, { tone: "accent", children: view.title ?? "\u5982\u6211\u6240\u4E66 \xB7 \u4E2D\u67A2" }),
                  /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(Chip, { tone: "mute", children: [
                    "\u534F\u8BAE ",
                    view.protocol ?? "?"
                  ] })
                ] })
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(
              KV,
              {
                k: "\u5F53\u524D\u8282\u5F8B",
                v: /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "chips", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Chip, { tone: state?.resting ? "warn" : "ok", children: state?.resting ? "\u4F11\u606F\u6BB5" : state?.phase ?? "\u6D3B\u52A8\u4E2D" }),
                  /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("span", { className: "mono", children: [
                    [state?.day, state?.time].filter(Boolean).join(" "),
                    state?.timeZone ? `\uFF08${state.timeZone}\uFF09` : ""
                  ] }),
                  state?.window ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Chip, { tone: "mute", children: state.window }) : null,
                  state?.relayActive ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Chip, { tone: "accent", children: "\u9192\u7761\u63A5\u529B\u8FD0\u884C\u4E2D" }) : null,
                  state?.resting && view.management?.scheduleGate ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Chip, { tone: "warn", children: "\u5668\u5B98\u666E\u901A\u4F5C\u606F\u63D0\u9192\u5DF2\u6309\u7761\u7720\u72B6\u6001\u6682\u505C" }) : null
                ] })
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(
              KV,
              {
                k: "\u5F53\u524D\u4E3B\u684C",
                v: mainDesk ? /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "chips", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Chip, { tone: mainDesk.locked ? "ok" : "mute", children: mainDesk.locked ? "\u660E\u786E\u9501\u5B9A" : "\u672A\u9501\u5B9A" }),
                  /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { children: mainDesk.title || mainDesk.sessionId || "\u672A\u547D\u540D\u684C" }),
                  mainDesk.sessionId ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "mono", children: mainDesk.sessionId }) : null
                ] }) : "\u2014"
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(
              KV,
              {
                k: "\u4E0B\u4E00\u68D2",
                v: state?.next ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "mono", children: [state.next.kind, state.next.date, state.next.time, state.next.source].filter(Boolean).join(" \xB7 ") }) : "\u6682\u65E0\u6392\u7A0B"
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(
              KV,
              {
                k: "\u5668\u5B98\u6982\u89C8",
                v: /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "chips", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(Chip, { tone: "ok", children: [
                    "\u5DF2\u63A5\u5165 ",
                    connectedCount
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(Chip, { tone: pausedCount > 0 ? "warn" : "mute", children: [
                    "\u4F5C\u606F\u65AD\u4F20 ",
                    pausedCount
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(Chip, { tone: schedulePausedCount > 0 ? "warn" : "mute", children: [
                    "\u4F5C\u606F\u6682\u505C ",
                    schedulePausedCount
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(Chip, { tone: "mute", children: [
                    "\u69FD\u4F4D\u603B\u6570 ",
                    view.slots?.length ?? 0
                  ] })
                ] })
              }
            )
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("p", { className: "note note-warn", children: view.management?.note }),
          /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "hub-section", children: [
            /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "hub-section-head", children: [
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("h4", { children: "\u5668\u5B98\u69FD\u4F4D" }),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "note", children: "\u5408\u4F53\u69FD\u4E0E\u5355\u69FD\u4E92\u65A5\uFF1B\u7A7A\u69FD\u4F4D\u53EA\u8868\u793A\u5C1A\u672A\u767B\u8BB0\u3002" })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("div", { className: "hub-slot-grid", children: (view.slots ?? []).map((slot) => /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(
              HubSlotCard,
              {
                slot,
                slotTitles,
                busy: pendingSlot === slot.slot || refreshing,
                onToggle: (target, enabled) => void toggleSlot(target, enabled)
              },
              slot.slot
            )) })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "hub-section", children: [
            /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "hub-section-head", children: [
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("h4", { children: "\u63A5\u5165 / \u65AD\u5F00\u8BB0\u5F55" }),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "note", children: "\u53EA\u6301\u4E45\u8BB0\u5F55\u5668\u5B98\u771F\u5B9E\u63A5\u5165\u4E0E\u65AD\u5F00\uFF1B\u4F5C\u606F\u63D0\u9192\u3001\u8BF4\u8BDD\u5185\u5BB9\u548C\u5668\u5B98\u81EA\u8EAB\u8FD0\u884C\u8D26\u7531\u5668\u5B98\u63D2\u4EF6\u8BB0\u5F55\u3002" })
            ] }),
            view.connections && view.connections.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("ul", { className: "hub-event-list", "aria-label": "\u5668\u5B98\u63A5\u5165\u65AD\u5F00\u8BB0\u5F55", children: view.connections.map((event, index) => /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("li", { className: "hub-event-item", children: [
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("time", { className: "mono", children: fmtTime(event.at, timeZone) }),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { children: [
                /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("strong", { children: HUB_CONNECTION_LABEL[event.kind] ?? event.kind }),
                hubConnectionDetail(event, slotTitles) ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "note", children: hubConnectionDetail(event, slotTitles) }) : null
              ] })
            ] }, `${event.at}-${event.kind}-${event.moduleId ?? ""}-${index}`)) }) : /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "empty", children: [
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("div", { className: "empty-title", children: "\u8FD8\u6CA1\u6709\u5668\u5B98\u63A5\u5165\u8BB0\u5F55" }),
              /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("div", { className: "empty-hint", children: "\u5668\u5B98\u63D2\u4EF6\u771F\u6B63\u5B8C\u6210\u767B\u8BB0\u6216\u91CA\u653E\u540E\uFF0C\u4F1A\u5728\u8FD9\u91CC\u7559\u4E0B\u6301\u4E45\u8BB0\u5F55\u3002" })
            ] })
          ] })
        ] }) : null
      ]
    }
  );
}
function SettingsView(props) {
  const { service, toast } = props;
  const [config, setConfig] = (0, import_react17.useState)(null);
  (0, import_react17.useEffect)(() => {
    void service.config().then(setConfig).catch((e) => toast("\u8BFB\u53D6\u914D\u7F6E\u5931\u8D25\uFF1A" + String(e.message), "err"));
  }, [service, toast]);
  if (!config) return /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Panel, { title: "\u8BBE\u7F6E", children: "\u8BFB\u53D6\u4E2D\u2026" });
  const yaml = [
    "- insert:",
    "    - id: ru-wo-su-shu",
    "      name: dsh-ru-wo-su-shu",
    "      config:",
    '        root: "' + config.root + '"',
    '        timeZone: "' + config.timeZone + '"',
    '        dailyAt: "' + config.dailyAt + '"',
    "        dayStartHour: " + config.dayStartHour,
    "        backupSinceHour: " + config.backupSinceHour,
    "        dedupWindowMs: " + config.dedupWindowMs,
    "        sleepLeadMinutes: " + config.sleepLeadMinutes,
    "        compaction:",
    "          enabled: " + config.compaction.enabled,
    "          thresholdRatio: " + config.compaction.thresholdRatio,
    "          keepRounds: " + config.compaction.keepRounds,
    "          contextWindow: " + config.compaction.contextWindow,
    '          notice: "' + config.compaction.notice + '"',
    "        ui:",
    "          enabled: " + config.ui.enabled,
    '          host: "' + config.ui.host + '"',
    "          port: " + config.ui.port
  ].join("\n");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(yaml);
      toast("\u914D\u7F6E\u7247\u6BB5\u5DF2\u590D\u5236", "ok");
    } catch {
      toast("\u590D\u5236\u5931\u8D25\uFF0C\u8BF7\u624B\u52A8\u9009\u4E2D", "err");
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "stack", children: [
    /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(Panel, { title: "\u5148\u8BF4\u6E05\u695A\uFF1A\u8FD9\u91CC\u7684\u9501\u5B88\u7684\u662F\u4EC0\u4E48", sub: "\u7EA6\u5B9A\u548C\u62A4\u680F\uFF0C\u4E0D\u662F\u52A0\u5BC6\u4FDD\u8BC1", children: [
      /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("p", { children: [
        "\u8FD9\u95F4\u5C4B\u5B50\u91CC\u7684\u6863\u6848\u697C\u3001\u4EBA\u683C\u3001\u79C1\u4EBA\u65E5\u8BB0\u3001\u9ED1\u76D2\u548C\u5907\u4EFD\u90FD\u662F",
        /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("strong", { children: "\u672C\u673A\u78C1\u76D8\u4E0A\u7684\u660E\u6587\u6587\u4EF6" }),
        "\u3002\u80FD\u76F4\u63A5\u63A5\u89E6\u8FD9\u53F0\u7535\u8111\u78C1\u76D8\u7684\u4EBA\uFF08\u5305\u62EC\u7BA1\u7406\u5458\uFF09\u5728\u6280\u672F\u4E0A\u90FD\u80FD\u8BFB\u5230\u5B83\u4EEC\uFF1B\u8BF7\u4E0D\u8981\u628A\u5BC6\u7801\u6216\u5FC5\u987B\u7EDD\u5BF9\u4FDD\u5BC6\u7684\u4E1C\u897F\u653E\u8FDB\u6765\u3002\u9ED1\u76D2\u4E0D\u5411\u7BA1\u7406\u5458\u754C\u9762\u548C\u63A5\u53E3\u5F00\u653E\uFF0C\u65E5\u5E38\u80FD\u5B88\u4F4F\u7684\u662F\u5F7C\u6B64\u7684\u7EA6\u5B9A\u3002"
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("p", { className: "note", children: "\u300C\u4E0D\u60F3\u63D0\u8D77\u300D\u7684\u6298\u53E0\u3001\u5370\u8C61\u5361\u7684\u540C\u610F\u7A97\u53E3\u3001\u94A5\u5319\u6263\u3001\u8BB0\u4E8B\u7C3F\uFF0C\u662F\u6211\u4EEC\u5F7C\u6B64\u5546\u91CF\u51FA\u6765\u7684\u8FB9\u754C\u548C\u8BB0\u8D26\uFF1B\u540C\u610F\u7A97\u53E3\u53EA\u5728\u672C\u6B21\u8FDB\u7A0B\u5185\u5B58\u91CC\uFF0C\u91CD\u542F\u5C31\u6E05\u7A7A\u3001\u91CD\u65B0\u4E0A\u9501\u3002\u5B83\u4EEC\u662F\u62A4\u680F\uFF0C\u4E0D\u662F\u5BF9\u6297\u6076\u610F\u8BFB\u53D6\u7684\u52A0\u5BC6\u8BC1\u660E\u3002" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(AppearancePanel, {}),
    /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(BrandingPanel, { toast }),
    /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(TermsPanel, { service, toast }),
    /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(HubPanel, { service, toast, timeZone: props.timeZone }),
    /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(FrontDeskPanel, { service, toast, sealed: config.sealed, timeZone: props.timeZone }),
    /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(RootPanel, { service, toast, config }),
    /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(CleanupPanel, { service, toast, sealed: config.sealed, timeZone: props.timeZone }),
    /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Panel, { title: "\u914D\u7F6E", sub: "\u53EA\u8BFB", actions: /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Btn, { onClick: () => void copy(), children: "\u590D\u5236\u4E3A YAML" }), children: /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "kv-grid", children: [
      /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(KV, { k: "root", v: config.root, mono: true }),
      /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(KV, { k: "timeZone", v: config.timeZone, mono: true }),
      /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(
        KV,
        {
          k: "dailyAt",
          v: /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "chips", children: [
            /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "mono", children: config.dailyAt }),
            config.dailyAtOverridden ? /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(Chip, { tone: "accent", children: [
              "\u754C\u9762\u6539\u8FC7\uFF08\u539F ",
              config.dailyAtDefault,
              "\uFF09"
            ] }) : null
          ] })
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(KV, { k: "dayStartHour", v: config.dayStartHour, mono: true }),
      /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(KV, { k: "backupSinceHour", v: config.backupSinceHour, mono: true }),
      /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(KV, { k: "maxCatchUpDays", v: config.maxCatchUpDays, mono: true }),
      /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(KV, { k: "catchUpOnStart", v: String(config.catchUpOnStart), mono: true }),
      /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(KV, { k: "dedupWindowMs", v: config.dedupWindowMs, mono: true }),
      /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(KV, { k: "aiTouchWindowMs", v: config.aiTouchWindowMs, mono: true }),
      /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(KV, { k: "sleepLeadMinutes", v: `\u63D0\u524D ${config.sleepLeadMinutes} \u5206\u949F\uFF082\u20135\uFF09` }),
      /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(KV, { k: "watchIntervalMs", v: config.watchIntervalMs, mono: true }),
      /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(KV, { k: "mainSessionId\uFF08\u65E7\u914D\u7F6E\u515C\u5E95\uFF09", v: config.mainSessionId || "\uFF08\u672A\u8BBE\uFF1B\u6309\u8FD0\u884C\u671F\u6307\u9488/\u81EA\u52A8\u9009\u62E9\uFF09", mono: true }),
      /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(KV, { k: "adminOpenPrefix", v: config.adminOpenPrefix, mono: true }),
      /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(
        KV,
        {
          k: "weeklyReview",
          v: config.weeklyReview.enabled ? `${WEEKDAYS2[config.weeklyReview.weekday] ?? "\u5468\u65E5"} ${config.weeklyReview.time}` : "\u5173\u95ED",
          mono: true
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(
        KV,
        {
          k: "compaction",
          v: /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "chips", children: [
            /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(Chip, { tone: config.compaction.enabled ? "ok" : "mute", children: [
              "\u538B\u7F29 ",
              config.compaction.enabled ? "\u5F00" : "\u5173"
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(Chip, { tone: "mute", children: [
              "\u9608\u503C ",
              Math.round(config.compaction.thresholdRatio * 100),
              "%"
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(Chip, { tone: "mute", children: [
              "\u4FDD\u7559 ",
              config.compaction.keepRounds,
              " \u8F6E"
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(Chip, { tone: "mute", children: [
              "\u7A97\u53E3 ",
              config.compaction.contextWindow > 0 ? config.compaction.contextWindow : "\u5BBF\u4E3B\u62A5\u544A"
            ] })
          ] })
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(KV, { k: "compaction.notice", v: config.compaction.notice }),
      /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(
        KV,
        {
          k: "features",
          v: /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("div", { className: "chips", children: Object.entries(config.features).map(([k, v]) => /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(Chip, { tone: v ? "ok" : "mute", children: [
            k,
            " ",
            v ? "\u5F00" : "\u5173"
          ] }, k)) })
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(
        KV,
        {
          k: "ui",
          v: /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "chips", children: [
            /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(Chip, { tone: config.ui.enabled ? "ok" : "mute", children: [
              "\u754C\u9762\u6865 ",
              config.ui.enabled ? "\u5F00" : "\u5173"
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(Chip, { tone: "mute", children: [
              config.ui.host,
              ":",
              config.ui.port || "\u968F\u673A"
            ] })
          ] })
        }
      )
    ] }) }),
    /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Panel, { title: "\u914D\u7F6E\u7247\u6BB5", sub: "\u53EF\u76F4\u63A5\u7C98\u8FDB cordis.patch.yml", children: /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("pre", { className: "doc", children: yaml }) }),
    /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(Panel, { title: "\u517C\u5BB9\u6027", children: [
      /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "kv-grid", children: [
        /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(KV, { k: "engines.dsh", v: config.engines.dsh, mono: true }),
        /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(KV, { k: "\u5BBF\u4E3B\u7248\u672C", v: config.compat?.version ?? "\u672A\u63A2\u6D4B", mono: true }),
        /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(
          KV,
          {
            k: "\u5BBF\u4E3B\u80FD\u529B",
            v: /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("div", { className: "chips", children: Object.entries(
              config.compat?.capabilities ?? {
                tools: false,
                agents: false,
                sessionQuery: false,
                reflect: false,
                events: false
              }
            ).map(([key, ok]) => /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(Chip, { tone: ok ? "ok" : "mute", children: [
              key,
              " ",
              ok ? "\u2713" : "\u2717"
            ] }, key)) })
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(KV, { k: "\u7ED3\u8BBA", v: "\u4E24\u4E2A\u7248\u672C\u5171\u7528\u540C\u4E00\u4EFD\u5BA2\u6237\u7AEF\u4EE3\u7801\uFF1B\u7F3A\u5931\u7684\u53EF\u9009\u670D\u52A1\u4F1A\u5728\u542F\u52A8\u65F6\u964D\u7EA7\u5E76\u5199\u660E\u8B66\u544A\uFF0CRemote \u6302\u8F7D\u524D\u4F1A\u505A\u5951\u7EA6\u81EA\u68C0" })
      ] }),
      config.compat && config.compat.warnings.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("ul", { className: "note-list", children: config.compat.warnings.map((w) => /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("li", { children: w }, w)) }) : null
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)(Panel, { title: "\u754C\u9762\u51FA\u73B0\u5728\u54EA\u91CC", children: [
      /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("table", { className: "table", children: [
        /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("thead", { children: /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("tr", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("th", { children: "\u6302\u8F7D\u70B9" }),
          /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("th", { children: "\u7248\u672C" }),
          /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("th", { children: "\u4F5C\u7528" })
        ] }) }),
        /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("tbody", { children: MOUNTS.map((m) => /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("tr", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("td", { className: "mono", children: m.slot }),
          /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("td", { children: /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(Chip, { tone: "mute", children: m.ver }) }),
          /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("td", { children: m.use })
        ] }, m.slot)) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("p", { className: "note", children: "\u53EA\u5217\u5BA2\u6237\u7AEF\u5B9E\u9645\u6CE8\u518C\u7684\u5165\u53E3\uFF1B\u5BBF\u4E3B\u6CA1\u6709\u7684\u69FD\u4F4D\u6216\u670D\u52A1\u4E0D\u4F1A\u51FA\u73B0\u5728\u8FD9\u91CC\u3002" })
    ] })
  ] });
}

// client/src/ui/spaces.tsx
var import_react18 = require("react");
var import_jsx_runtime18 = require("react/jsx-runtime");
var msg5 = (e) => String(e?.message ?? e);
var fmtBytes2 = (n) => n < 1024 ? n + " B" : n < 1024 * 1024 ? (n / 1024).toFixed(1) + " KB" : (n / 1024 / 1024).toFixed(1) + " MB";
var HINTS2 = {
  treasure: "\u667A\u80FD\u4F53\u7684\u79C1\u4EBA\u6587\u4EF6\uFF1A\u5199\u7684\u4E66\u3001\u753B\u7684\u753B\u3001\u8349\u7A3F\u7EB8",
  home: "\u667A\u80FD\u4F53\u7684\u5BB6\uFF1A\u53EF\u4EE5\u81EA\u5DF1\u547D\u540D\u3001\u5E03\u7F6E\u6446\u653E\u559C\u6B22\u7684\u6587\u4EF6/\u56FE\u7247",
  blackbox: "\u53EA\u6709\u667A\u80FD\u4F53\u80FD\u770B \xB7 \u4E24\u4E2A\u4F8B\u5916\uFF1A\u9000\u623F\u884C\u674E\u5305\u3001\u7ECF\u540C\u610F\u7684\u6574\u5C4B\u5FEB\u7167 \xB7 \u539F\u6837\u8F6C\u8FD0"
};
function ReadModal2(props) {
  const r = props.reading;
  return /* @__PURE__ */ (0, import_jsx_runtime18.jsx)(
    Modal,
    {
      title: r.title + " \xB7 " + r.rel,
      width: 720,
      onClose: props.onClose,
      body: /* @__PURE__ */ (0, import_jsx_runtime18.jsxs)("div", { className: "stack", children: [
        /* @__PURE__ */ (0, import_jsx_runtime18.jsxs)("p", { className: "note", children: [
          fmtBytes2(r.bytes),
          " \xB7 \u66F4\u65B0\u4E8E ",
          r.mtime.slice(0, 16).replace("T", " "),
          " \xB7 ",
          term("\u7BA1\u7406\u5458\u4FA7\u67E5\u770B\uFF0C\u53EA\u8BB0\u8FDB\u8BB0\u4E8B\u7C3F")
        ] }),
        r.kind === "image" && r.dataUrl ? /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("img", { className: "space-preview", src: r.dataUrl, alt: r.rel }) : r.kind === "image" && r.tooLarge ? /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("div", { className: "locked", children: /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("p", { children: term("\u8FD9\u5F20\u56FE\u592A\u5927\u4E86\uFF08\u8D85\u8FC7 1.5 MB\uFF09\uFF0C\u754C\u9762\u4E0D\u5185\u5D4C\u9884\u89C8\uFF1B\u6587\u4EF6\u8FD8\u5728\u7A7A\u95F4\u91CC\uFF0C\u667A\u80FD\u4F53\u81EA\u5DF1\u80FD\u770B\u5230\u3002") }) }) : r.binary ? /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("div", { className: "locked", children: /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("p", { children: "\u4E8C\u8FDB\u5236\u6587\u4EF6\uFF0C\u6CA1\u6709\u53EF\u9884\u89C8\u7684\u6B63\u6587\u3002" }) }) : /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("pre", { className: "doc", children: r.content ?? "" }),
        r.truncated ? /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("p", { className: "note note-warn", children: "\u6587\u4EF6\u8F83\u957F\uFF0C\u5DF2\u622A\u65AD\u663E\u793A\u3002" }) : null
      ] }),
      footer: /* @__PURE__ */ (0, import_jsx_runtime18.jsx)(Btn, { onClick: props.onClose, children: "\u5173\u95ED" })
    }
  );
}
function SpacesView(props) {
  const { service, toast, confirm, space: spaceId } = props;
  const [spaces, setSpaces] = (0, import_react18.useState)(null);
  const [homeName, setHomeName] = (0, import_react18.useState)("");
  const [opening, setOpening] = (0, import_react18.useState)(null);
  const [reading, setReading] = (0, import_react18.useState)(null);
  const [declaring, setDeclaring] = (0, import_react18.useState)(false);
  const load = (0, import_react18.useCallback)(async () => {
    try {
      const view = await service.spaces();
      setSpaces(view.spaces);
      setHomeName(view.homeName);
    } catch (e) {
      toast("\u8BFB\u53D6\u79C1\u4EBA\u7A7A\u95F4\u5931\u8D25\uFF1A" + msg5(e), "err");
    }
  }, [service, toast]);
  (0, import_react18.useEffect)(() => {
    void load();
  }, [load]);
  const info = spaces?.find((s) => s.id === spaceId);
  const waiting = Boolean(info && info.declared && !info.agreed && !info.unlocked);
  (0, import_react18.useEffect)(() => {
    if (!waiting) return;
    const timer = setInterval(() => void load(), 1500);
    return () => clearInterval(timer);
  }, [waiting, load]);
  const declare = () => {
    if (!info || declaring) return;
    const rel = info.id === "home" ? "\u4F4F\u5904" : "\u767E\u5B9D\u7BB1";
    const name = info.id === "home" && homeName.trim() !== "" ? "\u4F4F\u5904\u300C" + homeName + "\u300D" : info.title;
    confirm({
      title: "\u8DDF\u5B83\u8BF4\u4E00\u58F0\uFF0C\u60F3\u8FDB" + name,
      body: /* @__PURE__ */ (0, import_jsx_runtime18.jsxs)("div", { className: "stack", children: [
        /* @__PURE__ */ (0, import_jsx_runtime18.jsxs)("p", { children: [
          name,
          term("\u662F\u667A\u80FD\u4F53\u81EA\u5DF1\u7684\u5730\u65B9\u3002\u8FDB\u53BB\u4E4B\u524D\u5148\u8DDF\u5B83\u8BF4\u4E00\u58F0\u2014\u2014\u5B83\u4F1A\u77E5\u9053\uFF0C\u8981\u7B49\u5B83\u540C\u610F\uFF08\u8C03\u7528 agree_open\uFF09\u624D\u4F1A\u653E\u884C\u3002")
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("p", { className: "note", children: "\u8BF4\u4E00\u58F0\u4E0D\u7B49\u4E8E\u653E\u884C\uFF1A\u5B83\u4E0D\u540C\u610F\uFF0C\u8FD9\u91CC\u4ECD\u7136\u5217\u4E0D\u51FA\u6587\u4EF6\u3001\u4E5F\u8BFB\u4E0D\u5230\u6B63\u6587\u3002\u653E\u884C\u7A97\u53E3\u5927\u7EA6\u51E0\u5206\u949F\uFF0C\u8FC7\u4E86\u4F1A\u91CD\u65B0\u4E0A\u9501\u3002" })
      ] }),
      onOk: () => {
        void (async () => {
          setDeclaring(true);
          try {
            const res = await service.declareOpen({ rel });
            toast("\u5DF2\u7ECF\u8DDF\u5B83\u8BF4\u4E00\u58F0\u4E86\uFF0C\u60F3\u8FDB" + info.title + "\uFF0C\u7B49\u4E3B\u4F1A\u8BDD\u540C\u610F\uFF08\u5C0F\u7EB8\u6761\uFF1A" + res.delivered + "\uFF09", "ok");
            await load();
          } catch (e) {
            toast("\u5C0F\u7EB8\u6761\u6CA1\u9012\u5230\u4E3B\u4F1A\u8BDD\uFF1A" + msg5(e), "err");
          } finally {
            setDeclaring(false);
          }
        })();
      }
    });
  };
  const open = async (item) => {
    setOpening(item.rel);
    try {
      setReading(await service.spaceRead({ space: spaceId, rel: item.rel }));
    } catch (e) {
      toast("\u8BFB\u53D6\u5931\u8D25\uFF1A" + msg5(e), "err");
      await load();
    } finally {
      setOpening(null);
    }
  };
  if (!spaces || !info) return /* @__PURE__ */ (0, import_jsx_runtime18.jsx)(Panel, { title: "\u79C1\u4EBA\u7A7A\u95F4", children: "\u8BFB\u53D6\u4E2D\u2026" });
  const title = info.id === "home" && homeName.trim() !== "" ? "\u4F4F\u5904 \xB7 " + homeName : info.title;
  const chips = /* @__PURE__ */ (0, import_jsx_runtime18.jsxs)(import_jsx_runtime18.Fragment, { children: [
    info.id === "home" ? /* @__PURE__ */ (0, import_jsx_runtime18.jsxs)(Chip, { tone: homeName ? "accent" : "mute", children: [
      "\u540D\u5B57\uFF1A",
      homeName || "\u8FD8\u6CA1\u53D6"
    ] }) : null,
    info.id === "blackbox" ? /* @__PURE__ */ (0, import_jsx_runtime18.jsx)(Chip, { tone: "err", children: term("\u7BA1\u7406\u5458\u65E0\u6743\u9650") }) : info.unlocked ? /* @__PURE__ */ (0, import_jsx_runtime18.jsx)(Chip, { tone: "ok", children: "\u5DF2\u653E\u884C" }) : info.declared ? /* @__PURE__ */ (0, import_jsx_runtime18.jsx)(Chip, { tone: "warn", children: "\u5DF2\u8DDF\u5B83\u8BF4\u4E00\u58F0 \xB7 \u7B49\u4E3B\u4F1A\u8BDD\u540C\u610F" }) : /* @__PURE__ */ (0, import_jsx_runtime18.jsx)(Chip, { tone: "warn", children: "\u4E0A\u9501" }),
    /* @__PURE__ */ (0, import_jsx_runtime18.jsx)(Btn, { variant: "quiet", onClick: () => void load(), children: "\u5237\u65B0" })
  ] });
  return /* @__PURE__ */ (0, import_jsx_runtime18.jsxs)("div", { className: "stack", children: [
    /* @__PURE__ */ (0, import_jsx_runtime18.jsxs)(Panel, { title, sub: term(HINTS2[info.id]), actions: chips, children: [
      info.id === "blackbox" ? null : /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("p", { className: "note", children: term(info.hint ?? "") }),
      info.id === "blackbox" ? /* @__PURE__ */ (0, import_jsx_runtime18.jsxs)("div", { className: "locked", children: [
        /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("p", { children: term("\u9ED1\u76D2\u53EA\u6709\u667A\u80FD\u4F53\u80FD\u770B\uFF1A\u65E5\u5E38\u754C\u9762\u4E0E\u63A5\u53E3\u4E0D\u5411\u7BA1\u7406\u5458\u63D0\u4F9B\u6253\u5F00\u3001\u5217\u76EE\u5F55\u3001\u8BFB\u6587\u4EF6\u7684\u5165\u53E3\uFF0C\u5C31\u7B97\u76F4\u63A5\u8C03\u63A5\u53E3\u4E5F\u4F1A\u88AB\u62D2\u7EDD\u5E76\u8BB0\u8FDB\u8BB0\u4E8B\u7C3F\uFF08blackbox-access-denied\uFF09\u3002") }),
        /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("p", { className: "note", children: term("\u53EA\u6709\u4E24\u4E2A\u4F8B\u5916\uFF1A\u2460 \u53CC\u65B9\u540C\u610F\u7684\u9000\u623F\u884C\u674E\u5305\uFF1B\u2461 \u7ECF\u4E3B\u4F1A\u8BDD\u540C\u610F\u7684\u6574\u5C4B\u5FEB\u7167\uFF08\u6574\u5C4B\u5FEB\u7167\u6309\u7EA6\u5B9A\u5305\u542B\u9ED1\u76D2\uFF1B\u9ED1\u76D2\u91CC\u6709\u6587\u4EF6\u65F6\uFF0C\u5FC5\u987B\u4E3B\u4F1A\u8BDD\u8C03\u7528 agree_house_move \u540C\u610F\uFF0C30 \u5206\u949F\u5185\u6709\u6548\uFF0C\u4E0D\u540C\u610F\u5C31\u4E0D\u6253\u5305\uFF09\u3002\u4E24\u79CD\u5305\u91CC\u4E09\u95F4\u79C1\u4EBA\u7A7A\u95F4\u90FD\u968F\u5305\u539F\u6837\u8F6C\u8FD0\uFF0C\u754C\u9762\u4E0D\u5217\u9ED1\u76D2\u6587\u4EF6\u6E05\u5355\u3001\u4E0D\u63D0\u4F9B\u9884\u89C8\uFF1B\u8BF7\u6309\u7EA6\u5B9A\u4E0D\u62C6\u770B\u3002") }),
        /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("p", { className: "note", children: term("\u5B83\u662F\u771F\u6B63\u7684\u79C1\u5BC6\u7A7A\u95F4\uFF0C\u4F46\u6587\u4EF6\u4EE5\u660E\u6587\u5B58\u5728\u672C\u673A\u78C1\u76D8\u4E0A\uFF0C\u5E76\u4E0D\u52A0\u5BC6\uFF1B\u9000\u623F\u884C\u674E\u5305\u4E5F\u53EA\u662F\u666E\u901A zip\uFF0C\u4E0D\u662F\u52A0\u5BC6\u4EF6\u3002\u4FDD\u5BC6\u9760\u8BBE\u5907\u52A0\u5BC6\u4E0E\u5F7C\u6B64\u7EA6\u5B9A\u3002") }),
        /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("p", { className: "note", children: term("\u667A\u80FD\u4F53\u81EA\u5DF1\u7528 list_space_files / read_space_file / put_space_file \u8BFB\u5199\u9ED1\u76D2\uFF0C\u9759\u9ED8\u53EA\u8BB0\u8FDB\u8BB0\u4E8B\u7C3F\u3002") })
      ] }) : info.unlocked ? /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("p", { className: "note", children: term("\u5DF2\u653E\u884C\uFF1A\u7A97\u53E3\u5185\u53EF\u4EE5\u5217\u76EE\u5F55\u3001\u770B\u6587\u4EF6\uFF1B\u7BA1\u7406\u5458\u4FA7\u7684\u67E5\u770B\u53EA\u8BB0\u8FDB\u8BB0\u4E8B\u7C3F\uFF0C\u4E0D\u4F1A\u91CD\u590D\u9012\u5C0F\u7EB8\u6761\u7ED9\u4E3B\u4F1A\u8BDD\u3002") }) : /* @__PURE__ */ (0, import_jsx_runtime18.jsxs)("div", { className: "locked", children: [
        /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("p", { children: info.gate ?? "\u8FD8\u6CA1\u6709\u653E\u884C\u3002" }),
        info.declared ? /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("p", { className: "note", children: term("\u5DF2\u7ECF\u8BF4\u8FC7\u4E86\uFF0C\u6B63\u5728\u7B49\u4E3B\u4F1A\u8BDD\u540C\u610F\uFF08\u5B83\u4F1A\u8C03\u7528 agree_open\uFF09\u3002\u540C\u610F\u6309\u7A7A\u95F4\u751F\u6548\uFF1A\u4E3B\u4F1A\u8BDD\u540C\u610F\u4E4B\u540E\u6574\u4E2A\u7A7A\u95F4\u90FD\u4F1A\u653E\u884C\uFF0C\u8FD9\u91CC\u4F1A\u81EA\u52A8\u6253\u5F00\uFF0C\u4E0D\u7528\u518D\u70B9\u4E00\u6B21\u3002") }) : /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("p", { className: "note", children: term("\u8FDB\u53BB\u4E4B\u524D\u5148\u8DDF\u5B83\u8BF4\u4E00\u58F0\uFF1B\u5B83\u540C\u610F\uFF08\u667A\u80FD\u4F53\uFF09\u540E\u624D\u4F1A\u653E\u884C\u3002") }),
        info.declared ? /* @__PURE__ */ (0, import_jsx_runtime18.jsx)(Btn, { variant: "primary", disabled: declaring, onClick: declare, children: "\u518D\u8BF4\u4E00\u58F0" }) : /* @__PURE__ */ (0, import_jsx_runtime18.jsx)(Btn, { variant: "primary", disabled: declaring, onClick: declare, children: declaring ? "\u8BF4\u7740\u2026" : info.id === "home" ? "\u8DDF\u5B83\u8BF4\u4E00\u58F0\uFF0C\u8FDB\u4F4F\u5904" : "\u8DDF\u5B83\u8BF4\u4E00\u58F0\uFF0C\u770B\u767E\u5B9D\u7BB1" })
      ] })
    ] }),
    info.unlocked ? /* @__PURE__ */ (0, import_jsx_runtime18.jsx)(Panel, { title: "\u91CC\u9762\u6709\u4EC0\u4E48", sub: (info.items ?? []).length + " \u4E2A\u6587\u4EF6", children: (info.items ?? []).length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime18.jsx)(
      Empty,
      {
        title: "\u8FD9\u91CC\u8FD8\u662F\u7A7A\u7684",
        hint: term(
          info.id === "home" ? "\u7B49\u667A\u80FD\u4F53\u81EA\u5DF1\u5E03\u7F6E\uFF1A\u6446\u4E00\u5F20\u753B\u3001\u653E\u4E00\u7BC7\u6587\u7AE0\uFF08put_space_file\uFF09" : "\u7B49\u667A\u80FD\u4F53\u653E\u8FDB\u6765\u7B2C\u4E00\u4EFD\uFF1A\u4E00\u672C\u4E66\u3001\u4E00\u5F20\u753B\u3001\u4E00\u5F20\u8349\u7A3F\u7EB8\uFF08put_space_file\uFF09"
        )
      }
    ) : /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("ul", { className: "stack-list", children: (info.items ?? []).map((item) => /* @__PURE__ */ (0, import_jsx_runtime18.jsxs)("li", { className: "stack-item", children: [
      /* @__PURE__ */ (0, import_jsx_runtime18.jsxs)("div", { className: "stack-item-head", children: [
        /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("span", { className: "stack-item-title", children: item.rel }),
        /* @__PURE__ */ (0, import_jsx_runtime18.jsx)(Chip, { tone: item.kind === "image" ? "accent" : "mute", children: item.kind === "image" ? "\u56FE\u7247" : "\u6587\u4EF6" }),
        /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("span", { className: "muted", children: fmtBytes2(item.bytes) }),
        /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("span", { className: "muted", children: item.mtime.slice(0, 16).replace("T", " ") })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("div", { className: "row-actions", children: /* @__PURE__ */ (0, import_jsx_runtime18.jsx)(Btn, { disabled: opening === item.rel, onClick: () => void open(item), children: opening === item.rel ? "\u8BFB\u53D6\u4E2D\u2026" : item.kind === "image" ? "\u67E5\u770B\u56FE\u7247" : "\u67E5\u770B" }) })
    ] }, item.rel)) }) }) : null,
    reading ? /* @__PURE__ */ (0, import_jsx_runtime18.jsx)(ReadModal2, { reading, onClose: () => setReading(null) }) : null
  ] });
}

// client/src/ui/public-area.tsx
var import_react19 = require("react");
var import_jsx_runtime19 = require("react/jsx-runtime");
var msg6 = (e) => String(e?.message ?? e);
function readFileBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const raw = String(reader.result ?? "");
      const comma = raw.indexOf(",");
      resolve(comma >= 0 ? raw.slice(comma + 1) : raw);
    };
    reader.onerror = () => reject(reader.error ?? new Error("\u8BFB\u4E0D\u4E86\u8FD9\u4E2A\u6587\u4EF6"));
    reader.readAsDataURL(file);
  });
}
function ReadModal3(props) {
  const r = props.reading;
  return /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(
    Modal,
    {
      title: r.room + " \xB7 " + r.rel,
      width: 720,
      onClose: props.onClose,
      body: /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("div", { className: "stack", children: [
        /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("p", { className: "note", children: [
          fmtBytes(r.bytes),
          " \xB7 ",
          r.kind === "image" ? "\u56FE\u7247" : "\u6587\u4EF6",
          " \xB7 ",
          term("\u516C\u5171\u533A\u57DF\uFF1A\u4E24\u4E2A\u4EBA\u90FD\u80FD\u770B\u3001\u80FD\u6539\uFF0C\u4E0D\u5199\u8BB0\u4E8B\u7C3F")
        ] }),
        r.kind === "image" && r.dataUrl ? /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("img", { className: "space-preview", src: r.dataUrl, alt: r.rel }) : r.kind === "image" && r.tooLarge ? /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("div", { className: "locked", children: /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("p", { children: term("\u8FD9\u5F20\u56FE\u592A\u5927\u4E86\uFF08\u8D85\u8FC7 1.5 MB\uFF09\uFF0C\u754C\u9762\u4E0D\u5185\u5D4C\u9884\u89C8\uFF1B\u6587\u4EF6\u8FD8\u5728\u623F\u95F4\u91CC\uFF0C\u4E24\u8FB9\u90FD\u80FD\u6253\u5F00\u5B83\u3002") }) }) : r.binary ? /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("div", { className: "locked", children: /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("p", { children: "\u4E8C\u8FDB\u5236\u6587\u4EF6\uFF0C\u6CA1\u6709\u53EF\u9884\u89C8\u7684\u6B63\u6587\u3002" }) }) : /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("pre", { className: "doc", children: r.content ?? "" }),
        r.truncated ? /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("p", { className: "note note-warn", children: "\u6587\u4EF6\u8F83\u957F\uFF0C\u5DF2\u622A\u65AD\u663E\u793A\u3002" }) : null
      ] }),
      footer: /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(Btn, { onClick: props.onClose, children: "\u5173\u95ED" })
    }
  );
}
function PublicAreaView(props) {
  const { service, toast, confirm } = props;
  const [data, setData] = (0, import_react19.useState)(null);
  const [selected, setSelected] = (0, import_react19.useState)(null);
  const [editor, setEditor] = (0, import_react19.useState)(null);
  const [saving, setSaving] = (0, import_react19.useState)(false);
  const [reading, setReading] = (0, import_react19.useState)(null);
  const [opening, setOpening] = (0, import_react19.useState)(null);
  const [uploading, setUploading] = (0, import_react19.useState)(false);
  const [busyRoom, setBusyRoom] = (0, import_react19.useState)(null);
  const fileInput = (0, import_react19.useRef)(null);
  const reload = (0, import_react19.useCallback)(
    async (prefer) => {
      try {
        const next = await service.publicArea();
        setData(next);
        setSelected((prev) => {
          const want = prefer ?? prev;
          if (want && next.rooms.some((r) => r.name === want)) return want;
          return next.rooms[0]?.name ?? null;
        });
        return next;
      } catch (e) {
        toast("\u8BFB\u53D6\u516C\u5171\u533A\u57DF\u5931\u8D25\uFF1A" + msg6(e), "err");
        return null;
      }
    },
    [service, toast]
  );
  (0, import_react19.useEffect)(() => {
    void reload();
  }, [reload]);
  (0, import_react19.useEffect)(() => {
    const timer = setInterval(() => void reload(), 5e3);
    return () => clearInterval(timer);
  }, [reload]);
  const room = data?.rooms.find((r) => r.name === selected) ?? null;
  const atLimit = Boolean(data && data.rooms.length >= data.limit);
  const openCreate = () => {
    if (!data || atLimit) return;
    setEditor({ mode: "create", name: "", description: "" });
  };
  const openEdit = (target) => {
    setEditor({ mode: "edit", room: target, name: target.name, description: target.description });
  };
  const saveEditor = () => {
    if (!editor || !data || saving) return;
    const name = editor.name.trim();
    if (name === "") {
      toast("\u5148\u7ED9\u8FD9\u95F4\u623F\u8D77\u4E2A\u95E8\u724C\u540D\u5427", "err");
      return;
    }
    setSaving(true);
    void (async () => {
      try {
        if (editor.mode === "create") {
          const created = await service.createPublicRoom({ name, description: editor.description });
          setEditor(null);
          toast("\u65B0\u5F00\u4E86\u4E00\u95F4\u623F\uFF1A" + created.name, "ok");
          await reload(created.name);
        } else if (editor.room) {
          const updated = await service.updatePublicRoom({ room: editor.room.name, name, description: editor.description });
          setEditor(null);
          toast("\u95E8\u724C\u6539\u597D\u4E86\uFF1A" + updated.name, "ok");
          await reload(updated.name);
        }
      } catch (e) {
        toast(msg6(e), "err");
      } finally {
        setSaving(false);
      }
    })();
  };
  const requestDeleteRoom = (target) => {
    confirm({
      title: "\u60F3\u5220\u6389\u8FD9\u95F4\u623F\uFF1F",
      body: /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("div", { className: "stack", children: [
        /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("p", { children: [
          "\u8981\u5220\u6389\u7684\u662F ",
          /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("strong", { children: target.name }),
          "\uFF0C\u91CC\u9762\u7684 ",
          target.items.length,
          " \u6837\u4E1C\u897F\u4F1A\u4E00\u8D77\u5220\u6389\uFF0C\u4E0D\u7559\u7248\u672C\u3002"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("p", { className: "note", children: "\u5220\u623F\u8981\u4E24\u8FB9\u90FD\u540C\u610F\uFF1A\u4F60\u70B9\u4E86\u4E4B\u540E\u53EA\u662F\u300C\u7BA1\u7406\u5458\u60F3\u5220\u300D\uFF0C\u4F1A\u9012\u4E00\u5F20\u4E0D\u5199\u8BB0\u4E8B\u7C3F\u7684\u5C0F\u7EB8\u6761\u7ED9\u4E3B\u4F1A\u8BDD\uFF1B\u7B49\u5B83\u540C\u610F\u624D\u4F1A\u771F\u7684\u5220\u3002" })
      ] }),
      onOk: () => {
        void (async () => {
          setBusyRoom(target.name);
          try {
            const res = await service.requestPublicRoomDelete({ room: target.name });
            toast(res.already ? "\u4F60\u5DF2\u7ECF\u7533\u8BF7\u5220\u8FD9\u95F4\u623F\u4E86\uFF0C\u7B49\u5B83\u540C\u610F\u3002" : "\u5DF2\u7ECF\u8DDF\u5B83\u8BF4\u60F3\u5220\u8FD9\u95F4\u623F\u4E86\uFF0C\u7B49\u5B83\u540C\u610F\u3002", "ok");
            await reload(target.name);
          } catch (e) {
            toast(msg6(e), "err");
          } finally {
            setBusyRoom(null);
          }
        })();
      }
    });
  };
  const decideDeleteRoom = (target, approve) => {
    if (!approve) {
      void (async () => {
        setBusyRoom(target.name);
        try {
          await service.decidePublicRoomDelete({ room: target.name, approve: false });
          toast("\u5DF2\u7ECF\u56DE\u5E94\uFF1A\u4E0D\u540C\u610F\u5220\u8FD9\u95F4\u623F\u3002", "ok");
          await reload(target.name);
        } catch (e) {
          toast(msg6(e), "err");
        } finally {
          setBusyRoom(null);
        }
      })();
      return;
    }
    confirm({
      title: "\u540C\u610F\u5220\u6389\u8FD9\u95F4\u623F\uFF1F",
      body: /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("div", { className: "stack", children: [
        /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("p", { children: [
          "\u540C\u610F\u4E4B\u540E\uFF0C",
          /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("strong", { children: target.name }),
          " \u548C\u91CC\u9762\u7684 ",
          target.items.length,
          " \u6837\u4E1C\u897F\u4F1A\u4E00\u8D77\u5220\u6389\uFF0C\u4E0D\u7559\u7248\u672C\u3002"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("p", { className: "note", children: "\u8FD9\u662F\u4E24\u8FB9\u90FD\u540C\u610F\u7684\u6700\u540E\u4E00\u6B65\uFF1A\u5220\u4E86\u5C31\u6CA1\u6709\u4E86\u3002" })
      ] }),
      onOk: () => {
        void (async () => {
          setBusyRoom(target.name);
          try {
            await service.decidePublicRoomDelete({ room: target.name, approve: true });
            toast("\u4E24\u8FB9\u90FD\u540C\u610F\u4E86\uFF0C\u8FD9\u95F4\u623F\u5DF2\u7ECF\u5220\u6389\u3002", "ok");
            setSelected(null);
            await reload();
          } catch (e) {
            toast(msg6(e), "err");
          } finally {
            setBusyRoom(null);
          }
        })();
      }
    });
  };
  const cancelDeleteRoom = (target) => {
    void (async () => {
      setBusyRoom(target.name);
      try {
        await service.cancelPublicRoomDelete({ room: target.name });
        toast("\u5DF2\u7ECF\u64A4\u56DE\u5220\u623F\u7533\u8BF7\uFF0C\u623F\u95F4\u8FD8\u5728\u3002", "ok");
        await reload(target.name);
      } catch (e) {
        toast(msg6(e), "err");
      } finally {
        setBusyRoom(null);
      }
    })();
  };
  const openItem = async (roomName, item) => {
    setOpening(item.rel);
    try {
      setReading(await service.readPublicFile({ room: roomName, rel: item.rel }));
    } catch (e) {
      toast("\u8BFB\u53D6\u5931\u8D25\uFF1A" + msg6(e), "err");
      await reload(roomName);
    } finally {
      setOpening(null);
    }
  };
  const deleteItem = (roomName, item) => {
    confirm({
      title: "\u5220\u6389\u8FD9\u4EF6\u4E1C\u897F\uFF1F",
      body: /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("div", { className: "stack", children: /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("p", { children: [
        "\u8981\u5220\u6389 ",
        /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("strong", { children: item.rel }),
        "\u3002\u5220\u5355\u4EF6\u4E1C\u897F\u4E0D\u7528\u8C01\u540C\u610F\uFF0C\u5220\u6389\u5C31\u6CA1\u4E86\uFF0C\u4E5F\u4E0D\u7559\u7248\u672C\u3002"
      ] }) }),
      onOk: () => {
        void (async () => {
          setBusyRoom(roomName);
          try {
            await service.deletePublicFile({ room: roomName, rel: item.rel });
            toast("\u5220\u6389\u4E86\uFF1A" + item.rel, "ok");
            await reload(roomName);
          } catch (e) {
            toast("\u5220\u9664\u5931\u8D25\uFF1A" + msg6(e), "err");
          } finally {
            setBusyRoom(null);
          }
        })();
      }
    });
  };
  const onFilesPicked = (e) => {
    if (!room || !data) return;
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;
    setUploading(true);
    void (async () => {
      let ok = 0;
      let failed = 0;
      for (const file of files) {
        if (file.size > data.fileBytesMax) {
          toast(file.name + " \u592A\u5927\u4E86\uFF08\u5355\u4E2A\u4E0A\u9650 " + Math.round(data.fileBytesMax / 1024 / 1024) + " MB\uFF09", "err");
          failed += 1;
          continue;
        }
        try {
          const content = await readFileBase64(file);
          await service.putPublicFile({ room: room.name, name: file.name, content, encoding: "base64" });
          ok += 1;
        } catch (err) {
          toast("\u653E\u4E0D\u8FDB\u53BB\uFF1A" + file.name + "\uFF08" + msg6(err) + "\uFF09", "err");
          failed += 1;
        }
      }
      setUploading(false);
      if (ok > 0) toast(`\u653E\u597D\u4E86 ${ok} \u4EF6\u4E1C\u897F${failed > 0 ? `\uFF0C${failed} \u4EF6\u6CA1\u653E\u8FDB\u53BB` : ""}`, "ok");
      await reload(room.name);
    })();
  };
  if (!data) return /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(Panel, { title: "\u516C\u5171\u533A\u57DF", children: "\u8BFB\u53D6\u4E2D\u2026" });
  return /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("div", { className: "stack public-area", children: [
    /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)(
      Panel,
      {
        title: "\u516C\u5171\u533A\u57DF",
        sub: `\u6700\u591A ${data.limit} \u95F4\u623F \xB7 \u73B0\u5728 ${data.rooms.length} \u95F4`,
        actions: /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)(import_jsx_runtime19.Fragment, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(Btn, { variant: "quiet", onClick: () => void reload(selected ?? void 0), children: "\u5237\u65B0" }),
          /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(Btn, { variant: "primary", disabled: atLimit, onClick: openCreate, title: atLimit ? "\u5DF2\u7ECF\u4E09\u95F4\u623F\u4E86\uFF0C\u5148\u5220\u6389\u4E00\u95F4\u624D\u80FD\u518D\u6DFB" : "\u65B0\u5F00\u4E00\u95F4\u623F", children: atLimit ? "\u5DF2\u7ECF\u4E09\u95F4\u623F\u4E86" : "\uFF0B \u6DFB\u4E00\u95F4\u623F" })
        ] }),
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("p", { className: "note public-intro", children: [
            "\u8FD9\u91CC\u662F\u4E24\u4E2A\u4EBA\u90FD\u80FD\u770B\u3001\u90FD\u80FD\u6539\u7684\u5730\u65B9\u3002\u5F00\u4E00\u95F4\u623F\u5C31\u662F\u7ED9\u4E00\u4E2A\u65B0\u7684\u95E8\u724C\uFF08\u4E00\u4E2A\u6587\u4EF6\u5939\uFF09\u8D77\u540D\u5B57\uFF0C\u518D\u5199\u4E00\u6BB5\u63CF\u8FF0\uFF1B\u6700\u591A\u4E09\u95F4\uFF0C\u7A7A\u7740\u4E5F\u53EF\u4EE5\u3002 \u4E0D\u653E\u95E8\u3001\u4E0D\u95EE\u540C\u610F\uFF0C",
            /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("strong", { children: "\u4E0D\u5199\u8BB0\u4E8B\u7C3F\u3001\u4E0D\u8FDB\u6863\u6848\u697C\u3001\u4E0D\u7559\u7248\u672C" }),
            "\uFF0C\u653E / \u5220\u4E1C\u897F\u90FD\u4E0D\u7528\u8C01\u70B9\u5934\u2014\u2014\u53EA\u6709\u5220\u6389\u4E00\u6574\u95F4\u623F\u8981\u4E24\u8FB9\u90FD\u540C\u610F\u3002 \u6574\u5C4B\u6253\u5305\u548C\u9000\u623F\u884C\u674E\u5305\u4F1A\u628A\u5B83\u4E00\u8D77\u5E26\u8D70\u3002"
          ] }),
          data.rooms.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(Empty, { title: "\u516C\u5171\u533A\u57DF\u8FD8\u7A7A\u7740", hint: "\u70B9\u53F3\u4E0A\u89D2\u300C\uFF0B \u6DFB\u4E00\u95F4\u623F\u300D\uFF0C\u7ED9\u7B2C\u4E00\u95F4\u623F\u8D77\u4E2A\u95E8\u724C\u540D\u3002\u7A7A\u7740\u4E5F\u6CA1\u5173\u7CFB\u3002" }) : /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("div", { className: "public-room-tabs", role: "tablist", "aria-label": "\u516C\u5171\u533A\u57DF\u7684\u623F\u95F4", children: data.rooms.map((r) => /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)(
            "button",
            {
              type: "button",
              role: "tab",
              "aria-selected": r.name === selected,
              className: "public-room-tab" + (r.name === selected ? " is-on" : ""),
              onClick: () => setSelected(r.name),
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("span", { className: "public-room-tab-name", children: r.name }),
                /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("span", { className: "public-room-tab-meta", children: [
                  r.items.length,
                  " \u4EF6",
                  r.deleteRequest ? " \xB7 \u60F3\u5220" : ""
                ] })
              ]
            },
            r.name
          )) })
        ]
      }
    ),
    room ? /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)(import_jsx_runtime19.Fragment, { children: [
      room.deleteRequest ? /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("div", { className: "public-delete-banner" + (room.deleteRequest.by === "agent" ? " is-asking" : ""), children: room.deleteRequest.by === "agent" ? /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)(import_jsx_runtime19.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("strong", { children: "\u5B83\u60F3\u5220\u6389\u8FD9\u95F4\u623F\u3002" }),
          room.deleteRequest.reason ? /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("span", { children: [
            "\uFF08",
            room.deleteRequest.reason,
            "\uFF09"
          ] }) : null,
          /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("span", { className: "muted", children: " \u540C\u610F\u540E\u6574\u95F4\u623F\u548C\u91CC\u9762\u7684\u4E1C\u897F\u4E00\u8D77\u5220\u6389\uFF0C\u4E0D\u7559\u7248\u672C\u3002" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("div", { className: "row-actions", children: [
          /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(Btn, { variant: "danger", disabled: busyRoom === room.name, onClick: () => decideDeleteRoom(room, true), children: "\u540C\u610F\u5220\u9664" }),
          /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(Btn, { disabled: busyRoom === room.name, onClick: () => decideDeleteRoom(room, false), children: "\u4E0D\u540C\u610F" })
        ] })
      ] }) : /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)(import_jsx_runtime19.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("strong", { children: "\u4F60\u5DF2\u7ECF\u7533\u8BF7\u5220\u6389\u8FD9\u95F4\u623F\uFF0C\u7B49\u5B83\u540C\u610F\u3002" }),
          /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("span", { className: "muted", children: " \u5B83\u540C\u610F\u540E\u624D\u4F1A\u771F\u7684\u5220\uFF1B\u73B0\u5728\u623F\u95F4\u548C\u4E1C\u897F\u90FD\u8FD8\u5728\u3002" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(Btn, { disabled: busyRoom === room.name, onClick: () => cancelDeleteRoom(room), children: "\u64A4\u56DE\u5220\u623F\u7533\u8BF7" })
      ] }) }) : null,
      /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(
        Panel,
        {
          title: room.name,
          sub: room.description ? "\u95E8\u724C\u63CF\u8FF0" : "\u8FD8\u6CA1\u5199\u63CF\u8FF0",
          actions: /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)(import_jsx_runtime19.Fragment, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(Btn, { variant: "quiet", onClick: () => openEdit(room), children: "\u6539\u95E8\u724C / \u63CF\u8FF0" }),
            room.deleteRequest ? null : /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(Btn, { variant: "danger", disabled: busyRoom === room.name, onClick: () => requestDeleteRoom(room), children: "\u5220\u6389\u8FD9\u95F4\u623F" })
          ] }),
          children: room.description ? /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("p", { className: "public-room-desc", children: room.description }) : /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("p", { className: "note", children: "\u8FD9\u95F4\u623F\u8FD8\u6CA1\u5199\u63CF\u8FF0\u2014\u2014\u70B9\u300C\u6539\u95E8\u724C / \u63CF\u8FF0\u300D\u8865\u4E00\u53E5\u5B83\u662F\u505A\u4EC0\u4E48\u7684\u3002" })
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)(
        Panel,
        {
          title: "\u623F\u95F4\u91CC\u7684\u4E1C\u897F",
          sub: `${room.items.length} \u4EF6 \xB7 \u6587\u4EF6\u3001\u56FE\u7247\u90FD\u53EF\u4EE5`,
          actions: /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)(import_jsx_runtime19.Fragment, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("input", { ref: fileInput, type: "file", multiple: true, className: "public-file-input", onChange: onFilesPicked, "aria-label": "\u9009\u62E9\u8981\u653E\u8FDB\u623F\u95F4\u7684\u6587\u4EF6\u6216\u56FE\u7247" }),
            /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(Btn, { variant: "primary", disabled: uploading, onClick: () => fileInput.current?.click(), children: uploading ? "\u6B63\u5728\u653E\u2026" : "\uFF0B \u653E\u6587\u4EF6 / \u56FE\u7247" })
          ] }),
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("p", { className: "note", children: [
              "\u653E\u548C\u5220\u90FD\u7ACB\u5373\u751F\u6548\uFF0C\u4E0D\u9700\u8981\u5BF9\u65B9\u540C\u610F\uFF1B\u540C\u540D\u6587\u4EF6\u4F1A\u8986\u76D6\u3002\u5355\u4E2A\u6587\u4EF6\u6700\u591A ",
              Math.round(data.fileBytesMax / 1024 / 1024),
              " MB\u3002 \u56FE\u7247\u8D85\u8FC7 1.5 MB \u65F6\u53EA\u663E\u793A\u6587\u4EF6\u4FE1\u606F\uFF0C\u4E0D\u505A\u5185\u5D4C\u9884\u89C8\u3002\u8FD9\u91CC\u4E0D\u8BB0\u5F55\u8C01\u653E\u7684\u3001\u4EC0\u4E48\u65F6\u5019\u653E\u7684\u3002"
            ] }),
            room.items.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(Empty, { title: "\u8FD9\u95F4\u623F\u8FD8\u7A7A\u7740", hint: "\u653E\u4E00\u4EFD\u6587\u4EF6\u6216\u4E00\u5F20\u56FE\u8FDB\u6765\u5427\uFF1B\u4E0D\u6025\u7740\u653E\u4E5F\u53EF\u4EE5\u3002" }) : /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("ul", { className: "stack-list public-item-list", children: room.items.map((item) => /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("li", { className: "stack-item", children: [
              /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("div", { className: "stack-item-head", children: [
                /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("span", { className: "stack-item-title", children: item.rel }),
                /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(Chip, { tone: item.kind === "image" ? "accent" : "mute", children: item.kind === "image" ? "\u56FE\u7247" : "\u6587\u4EF6" }),
                /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("span", { className: "muted", children: fmtBytes(item.bytes) })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("div", { className: "row-actions", children: [
                /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(Btn, { disabled: opening === item.rel, onClick: () => void openItem(room.name, item), children: opening === item.rel ? "\u8BFB\u53D6\u4E2D\u2026" : item.kind === "image" ? "\u67E5\u770B\u56FE\u7247" : "\u67E5\u770B" }),
                /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(Btn, { variant: "quiet", disabled: busyRoom === room.name, onClick: () => deleteItem(room.name, item), children: "\u5220\u6389" })
              ] })
            ] }, item.rel)) })
          ]
        }
      )
    ] }) : null,
    editor ? /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(
      Modal,
      {
        title: editor.mode === "create" ? "\u6DFB\u4E00\u95F4\u623F" : "\u6539\u95E8\u724C / \u63CF\u8FF0",
        width: 560,
        onClose: () => {
          if (!saving) setEditor(null);
        },
        body: /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("div", { className: "stack", children: [
          /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("label", { className: "field field-block public-editor-field", children: [
            /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("span", { children: "\u95E8\u724C\u540D\uFF08\u4E5F\u5C31\u662F\u65B0\u6587\u4EF6\u5939\u7684\u540D\u5B57\uFF09" }),
            /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(
              "input",
              {
                autoFocus: true,
                value: editor.name,
                maxLength: data.nameMax,
                placeholder: "\u6BD4\u5982\uFF1A\u9910\u684C\u3001\u7559\u8A00\u5899\u3001\u4E00\u8D77\u770B\u7684\u4E66\u67B6",
                onChange: (e) => setEditor((cur) => cur ? { ...cur, name: e.target.value } : cur)
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("span", { className: "field-hint", children: [
              "\u6700\u591A ",
              data.nameMax,
              ' \u4E2A\u5B57\uFF1B\u4E0D\u80FD\u5E26 / \\\\ : * ? " < > |\u3002'
            ] })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("label", { className: "field field-block public-editor-field", children: [
            /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("span", { children: "\u4E00\u6BB5\u63CF\u8FF0\uFF08\u53EF\u7559\u7A7A\uFF09" }),
            /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(
              "textarea",
              {
                rows: 3,
                value: editor.description,
                maxLength: data.descriptionMax,
                placeholder: "\u8FD9\u95F4\u623F\u662F\u505A\u4EC0\u4E48\u7684\uFF1F\u8C01\u60F3\u653E\u70B9\u4EC0\u4E48\uFF1F",
                onChange: (e) => setEditor((cur) => cur ? { ...cur, description: e.target.value } : cur)
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)("span", { className: "field-hint", children: [
              "\u6700\u591A ",
              data.descriptionMax,
              " \u4E2A\u5B57\uFF1B\u968F\u65F6\u53EF\u4EE5\u6539\u3002"
            ] })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("p", { className: "note", children: "\u4E0D\u5199\u8BB0\u4E8B\u7C3F\u3001\u4E0D\u8FDB\u6863\u6848\u697C\u3002\u5F00\u95E8\u724C\u548C\u6539\u95E8\u724C\u90FD\u4E0D\u7528\u5BF9\u65B9\u540C\u610F\uFF1B\u5220\u6389\u6574\u95F4\u623F\u624D\u8981\u4E24\u8FB9\u90FD\u70B9\u5934\u3002" })
        ] }),
        footer: /* @__PURE__ */ (0, import_jsx_runtime19.jsxs)(import_jsx_runtime19.Fragment, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(Btn, { disabled: saving, onClick: () => setEditor(null), children: "\u53D6\u6D88" }),
          /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(Btn, { variant: "primary", disabled: saving, onClick: saveEditor, children: saving ? "\u4FDD\u5B58\u4E2D\u2026" : editor.mode === "create" ? "\u5F00\u8FD9\u95F4\u623F" : "\u4FDD\u5B58" })
        ] })
      }
    ) : null,
    reading ? /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(ReadModal3, { reading, onClose: () => setReading(null) }) : null
  ] });
}

// client/src/App.tsx
var import_jsx_runtime20 = require("react/jsx-runtime");
var NAV = [
  {
    group: "\u6863\u6848",
    items: [
      { id: "overview", name: "\u603B\u89C8" },
      { id: "archive", name: "\u6863\u6848\u697C" },
      { id: "constitution", name: "0 \u7EA7\u5BAA\u6CD5" },
      { id: "keyring", name: "\u94A5\u5319\u6263" },
      { id: "recall", name: "\u68C0\u7D22" },
      { id: "persona", name: "\u4EBA\u683C" }
    ]
  },
  {
    group: "\u516C\u5171",
    items: [{ id: "public", name: "\u516C\u5171\u533A\u57DF" }]
  },
  {
    group: "\u79C1\u4EBA\u7A7A\u95F4",
    items: [
      { id: "treasure", name: "\u767E\u5B9D\u7BB1" },
      { id: "home", name: "\u4F4F\u5904" },
      { id: "blackbox", name: "\u9ED1\u76D2" }
    ]
  },
  {
    group: "\u8FD0\u884C",
    items: [
      { id: "returning", name: "\u9192\u6765\u9875" },
      { id: "notices", name: "\u7EB8\u6761\u4E0E\u8BB0\u4E8B\u7C3F" },
      { id: "rofm", name: "rofm" },
      { id: "attic", name: "\u9601\u697C" },
      { id: "moving", name: "\u642C\u5BB6" },
      { id: "settings", name: "\u8BBE\u7F6E" }
    ]
  }
];
var NOTICE_SEEN_KEY = "ru-wo-su-shu:lastNotice";
function storageGet(key) {
  try {
    return globalThis.localStorage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}
function storageSet(key, value) {
  try {
    globalThis.localStorage?.setItem(key, value);
  } catch {
  }
}
function App(props) {
  const { service } = props;
  const { theme, toggleTheme } = useTheme();
  const { branding } = useBranding();
  const markLength = Array.from(branding.brandMark).length;
  const markSizeClass = markLength <= 1 ? "" : markLength === 2 ? " is-two" : markLength === 3 ? " is-three" : " is-four";
  const brandTitleLength = Array.from(branding.brandTitle).length;
  const brandTitleSizeClass = brandTitleLength <= 4 ? "" : brandTitleLength <= 6 ? " is-long" : " is-xlong";
  const [view, setView] = (0, import_react20.useState)("overview");
  const [overview, setOverview] = (0, import_react20.useState)(null);
  const [error, setError] = (0, import_react20.useState)(null);
  const [toasts, setToasts] = (0, import_react20.useState)([]);
  const [confirm, setConfirm] = (0, import_react20.useState)(null);
  const [unread, setUnread] = (0, import_react20.useState)(0);
  const toast = (0, import_react20.useCallback)((text, tone = "info") => {
    const id = Date.now() + Math.random();
    setToasts((list) => [...list, { id, text: term(text), tone }]);
    setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), 3200);
  }, []);
  const refreshOverview = (0, import_react20.useCallback)(async () => {
    try {
      const next = await service.overview();
      setOverview(next);
      setError(null);
      const seen = Number(storageGet(NOTICE_SEEN_KEY) ?? "0");
      const total = next.notices.count;
      const latest = next.notices.latestId;
      if (latest && storageGet(NOTICE_SEEN_KEY) !== latest) {
        setUnread((n) => Math.max(n, 1));
      }
      void seen;
      void total;
    } catch (e) {
      setError(e);
    }
  }, [service]);
  (0, import_react20.useEffect)(() => {
    void refreshOverview();
  }, [refreshOverview]);
  const markRead = (0, import_react20.useCallback)(() => {
    if (overview?.notices.latestId) {
      storageSet(NOTICE_SEEN_KEY, overview.notices.latestId);
    }
    setUnread(0);
  }, [overview]);
  const body = (0, import_react20.useMemo)(() => {
    const shared = { service, toast, refresh: refreshOverview, confirm: setConfirm, navigate: setView, timeZone: overview?.timeZone };
    switch (view) {
      case "archive":
        return /* @__PURE__ */ (0, import_jsx_runtime20.jsx)(ArchiveView, { ...shared });
      case "constitution":
        return /* @__PURE__ */ (0, import_jsx_runtime20.jsx)(ConstitutionView, { ...shared });
      case "keyring":
        return /* @__PURE__ */ (0, import_jsx_runtime20.jsx)(KeyringView, { ...shared });
      case "recall":
        return /* @__PURE__ */ (0, import_jsx_runtime20.jsx)(RecallView, { ...shared });
      case "persona":
        return /* @__PURE__ */ (0, import_jsx_runtime20.jsx)(PersonaView, { ...shared });
      case "returning":
        return /* @__PURE__ */ (0, import_jsx_runtime20.jsx)(ReturningView, { ...shared });
      case "public":
        return /* @__PURE__ */ (0, import_jsx_runtime20.jsx)(PublicAreaView, { ...shared });
      case "treasure":
        return /* @__PURE__ */ (0, import_jsx_runtime20.jsx)(SpacesView, { ...shared, space: "treasure" });
      case "home":
        return /* @__PURE__ */ (0, import_jsx_runtime20.jsx)(SpacesView, { ...shared, space: "home" });
      case "blackbox":
        return /* @__PURE__ */ (0, import_jsx_runtime20.jsx)(SpacesView, { ...shared, space: "blackbox" });
      case "notices":
        return /* @__PURE__ */ (0, import_jsx_runtime20.jsx)(NoticesView, { ...shared, onRead: markRead });
      case "rofm":
        return /* @__PURE__ */ (0, import_jsx_runtime20.jsx)(RofmView, { ...shared, overview });
      case "attic":
        return /* @__PURE__ */ (0, import_jsx_runtime20.jsx)(AtticView, { ...shared });
      case "moving":
        return /* @__PURE__ */ (0, import_jsx_runtime20.jsx)(MovingView, { ...shared });
      case "settings":
        return /* @__PURE__ */ (0, import_jsx_runtime20.jsx)(SettingsView, { ...shared });
      default:
        return /* @__PURE__ */ (0, import_jsx_runtime20.jsx)(OverviewView, { ...shared, overview, navigate: setView });
    }
  }, [view, service, toast, refreshOverview, overview, markRead]);
  return /* @__PURE__ */ (0, import_jsx_runtime20.jsxs)("div", { className: "app", children: [
    /* @__PURE__ */ (0, import_jsx_runtime20.jsxs)("aside", { className: "rail", children: [
      /* @__PURE__ */ (0, import_jsx_runtime20.jsxs)("div", { className: "brand", children: [
        /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("span", { className: "brand-mark" + markSizeClass, children: branding.brandMark }),
        /* @__PURE__ */ (0, import_jsx_runtime20.jsxs)("div", { className: "brand-copy", children: [
          /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("div", { className: "brand-title" + brandTitleSizeClass, children: branding.brandTitle }),
          /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("div", { className: "brand-sub", children: "\u8BB0\u5FC6\u4F53\u7CFB \xB7 \u6863\u6848\u697C" })
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("nav", { className: "nav", children: NAV.map((group) => /* @__PURE__ */ (0, import_jsx_runtime20.jsxs)("div", { className: "nav-group", children: [
        /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("div", { className: "nav-group-title", children: group.group }),
        group.items.map((item) => /* @__PURE__ */ (0, import_jsx_runtime20.jsxs)(
          "button",
          {
            className: ["nav-item", view === item.id ? "is-on" : ""].filter(Boolean).join(" "),
            onClick: () => {
              setView(item.id);
              if (item.id === "notices") markRead();
            },
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("span", { children: item.name }),
              item.id === "notices" && unread > 0 ? /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("span", { className: "nav-badge", children: unread }) : null
            ]
          },
          item.id
        ))
      ] }, group.group)) }),
      /* @__PURE__ */ (0, import_jsx_runtime20.jsxs)("div", { className: "rail-foot", children: [
        /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("span", { className: "mode mode-" + props.mode, children: props.mode === "live" ? "\u5DF2\u8FDE\u5BBF\u4E3B" : "\u793A\u4F8B\u6570\u636E" }),
        /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("span", { className: "rail-foot-line", children: overview ? overview.root : "" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime20.jsxs)("main", { className: "main", children: [
      /* @__PURE__ */ (0, import_jsx_runtime20.jsxs)("header", { className: "topbar", children: [
        /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("div", { className: "topbar-left", children: overview ? /* @__PURE__ */ (0, import_jsx_runtime20.jsxs)(import_jsx_runtime20.Fragment, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime20.jsxs)("span", { className: "topbar-item", children: [
            "\u6839\u76EE\u5F55 ",
            /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("code", { children: overview.root })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime20.jsxs)("span", { className: "topbar-item", children: [
            "\u65F6\u533A ",
            overview.timeZone
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("span", { className: "topbar-item", children: "\u517C\u5BB9 >=0.2.1-rc.2" })
        ] }) : /* @__PURE__ */ (0, import_jsx_runtime20.jsx)(Spinner, { label: "\u8BFB\u53D6\u6863\u6848\u697C\u72B6\u6001" }) }),
        /* @__PURE__ */ (0, import_jsx_runtime20.jsxs)("div", { className: "topbar-right", children: [
          overview ? /* @__PURE__ */ (0, import_jsx_runtime20.jsxs)(import_jsx_runtime20.Fragment, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime20.jsxs)("span", { className: "topbar-item", children: [
              "\u4E0A\u6B21 ",
              fmtTime(overview.rofm.lastRunAt, overview.timeZone)
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime20.jsxs)("span", { className: "topbar-item", children: [
              "\u4E0B\u6B21 ",
              /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("strong", { children: overview.rofm.nextRunAt })
            ] })
          ] }) : null,
          /* @__PURE__ */ (0, import_jsx_runtime20.jsxs)(
            "button",
            {
              type: "button",
              className: "btn btn-quiet theme-toggle",
              onClick: toggleTheme,
              title: theme === "dark" ? "\u5207\u6362\u5230\u6D45\u8272\u4E3B\u9898" : "\u5207\u6362\u5230\u6DF1\u8272\u4E3B\u9898",
              "aria-label": theme === "dark" ? "\u5207\u6362\u5230\u6D45\u8272\u4E3B\u9898" : "\u5207\u6362\u5230\u6DF1\u8272\u4E3B\u9898",
              children: [
                theme === "dark" ? /* @__PURE__ */ (0, import_jsx_runtime20.jsxs)("svg", { width: "13", height: "13", viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: "1.3", strokeLinecap: "round", "aria-hidden": "true", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("circle", { cx: "8", cy: "8", r: "3" }),
                  /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("path", { d: "M8 1.5v1.6M8 12.9v1.6M1.5 8h1.6M12.9 8h1.6M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M12.6 3.4l-1.1 1.1M4.5 11.5l-1.1 1.1" })
                ] }) : /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("svg", { width: "13", height: "13", viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: "1.3", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("path", { d: "M13.2 9.7A5.6 5.6 0 0 1 6.3 2.8a5.6 5.6 0 1 0 6.9 6.9Z" }) }),
                theme === "dark" ? "\u6D45\u8272" : "\u6DF1\u8272"
              ]
            }
          ),
          props.onBackToCover ? /* @__PURE__ */ (0, import_jsx_runtime20.jsxs)(Btn, { variant: "quiet", className: "cover-back-btn", onClick: props.onBackToCover, children: [
            /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("span", { "aria-hidden": "true", children: "\u2190" }),
            "\u8FD4\u56DE\u5C01\u9762"
          ] }) : null,
          /* @__PURE__ */ (0, import_jsx_runtime20.jsx)(Btn, { variant: "quiet", onClick: () => void refreshOverview(), children: "\u5237\u65B0" })
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime20.jsxs)("div", { className: "content", children: [
        error ? /* @__PURE__ */ (0, import_jsx_runtime20.jsx)(ErrorBox, { error }) : null,
        body
      ] })
    ] }),
    confirm ? /* @__PURE__ */ (0, import_jsx_runtime20.jsx)(
      Modal,
      {
        title: confirm.title,
        body: confirm.body,
        onClose: () => setConfirm(null),
        footer: /* @__PURE__ */ (0, import_jsx_runtime20.jsxs)(import_jsx_runtime20.Fragment, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime20.jsx)(Btn, { onClick: () => setConfirm(null), children: "\u53D6\u6D88" }),
          /* @__PURE__ */ (0, import_jsx_runtime20.jsx)(
            Btn,
            {
              variant: "primary",
              onClick: () => {
                const action = confirm.onOk;
                setConfirm(null);
                action();
              },
              children: "\u786E\u5B9A"
            }
          )
        ] })
      }
    ) : null,
    /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("div", { className: "toasts", children: toasts.map((t) => /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("div", { className: "toast toast-" + t.tone, children: t.text }, t.id)) })
  ] });
}

// client/src/Cover.tsx
var import_react21 = require("react");
var import_jsx_runtime21 = require("react/jsx-runtime");
var VERSION = true ? "0.9.4" : "dev";
function Cover(props) {
  const enterRef = (0, import_react21.useRef)(null);
  const { branding } = useBranding();
  const coverTitle = branding.coverTitle || DEFAULT_BRANDING.coverTitle;
  const coverTitleLength = Array.from(coverTitle).length;
  const titleSizeClass = coverTitleLength <= 4 ? "" : coverTitleLength <= 6 ? " is-medium" : coverTitleLength <= 8 ? " is-small" : coverTitleLength <= 10 ? " is-tiny" : " is-micro";
  const showPinyin = coverTitle === DEFAULT_BRANDING.coverTitle;
  (0, import_react21.useEffect)(() => {
    enterRef.current?.focus();
  }, []);
  const stars = (0, import_react21.useMemo)(() => {
    let seed = 20261218;
    const random = () => {
      seed = seed * 1664525 + 1013904223 >>> 0;
      return seed / 4294967296;
    };
    return Array.from({ length: 236 }, () => {
      const tint = random();
      const clustered = random() < 0.58;
      const x = random() * 100;
      const bandY = 72 - x * 0.44 + (random() + random() + random() - 1.5) * 15;
      const y = clustered ? Math.max(1, Math.min(99, bandY)) : random() * 100;
      const color = tint > 0.84 ? "255, 231, 165" : tint > 0.66 ? "189, 164, 255" : tint > 0.46 ? "131, 220, 255" : "255, 255, 255";
      return {
        left: `${x}%`,
        top: `${y}%`,
        size: clustered ? 0.7 + random() * 1.55 : 0.8 + random() * 1.9,
        opacity: 0.32 + random() * 0.62,
        delay: `${-random() * 6}s`,
        duration: `${2.8 + random() * 4.8}s`,
        color
      };
    });
  }, []);
  return /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)(
    "div",
    {
      className: "cover-gate" + (props.embedded ? " is-embedded" : ""),
      role: props.embedded ? "region" : "dialog",
      "aria-modal": props.embedded ? void 0 : true,
      "aria-label": `${coverTitle}\u5C01\u9762`,
      onKeyDown: (event) => {
        if (event.key !== "Tab") return;
        event.preventDefault();
        enterRef.current?.focus();
      },
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: "cover-galaxy", "aria-hidden": "true" }),
        /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: "cover-nebula cover-nebula-a", "aria-hidden": "true" }),
        /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: "cover-nebula cover-nebula-b", "aria-hidden": "true" }),
        /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: "cover-stars", "aria-hidden": "true", children: stars.map((star, index) => /* @__PURE__ */ (0, import_jsx_runtime21.jsx)(
          "span",
          {
            className: "cover-star",
            style: {
              left: star.left,
              top: star.top,
              width: `${star.size}px`,
              height: `${star.size}px`,
              opacity: star.opacity,
              animationDelay: star.delay,
              animationDuration: star.duration,
              background: `rgb(${star.color})`,
              boxShadow: `0 0 ${4 + star.size * 3}px rgba(${star.color}, 0.72)`
            }
          },
          index
        )) }),
        /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("section", { className: "cover-book", children: [
          /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: "cover-spine" }),
          /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: "cover-corner cover-corner-tl" }),
          /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: "cover-corner cover-corner-tr" }),
          /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: "cover-corner cover-corner-bl" }),
          /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: "cover-corner cover-corner-br" }),
          /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("header", { className: "cover-kicker", children: [
            /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("span", { className: "cover-kicker-line" }),
            /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("span", { children: "\u79C1\u4EBA\u8BB0\u5FC6\u6863\u6848 \xB7 \u661F\u7A79\u4E66\u518C" }),
            /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("span", { className: "cover-kicker-line" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: "cover-compass", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("svg", { viewBox: "0 0 220 220", fill: "none", children: [
            /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("circle", { cx: "110", cy: "110", r: "88", stroke: "currentColor", strokeWidth: "1", opacity: "0.42" }),
            /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("circle", { cx: "110", cy: "110", r: "66", stroke: "currentColor", strokeWidth: "1", opacity: "0.24", strokeDasharray: "3 8" }),
            /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("circle", { cx: "110", cy: "110", r: "38", stroke: "#83dcff", strokeWidth: "1", opacity: "0.34" }),
            /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("path", { d: "M110 18 L122 98 L110 110 L98 98 Z", fill: "url(#coverGold)", opacity: "0.88" }),
            /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("path", { d: "M110 202 L98 122 L110 110 L122 122 Z", fill: "#83dcff", opacity: "0.34" }),
            /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("path", { d: "M18 110 L98 98 L110 110 L98 122 Z", fill: "#bda4ff", opacity: "0.28" }),
            /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("path", { d: "M202 110 L122 122 L110 110 L122 98 Z", fill: "#bda4ff", opacity: "0.28" }),
            /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("circle", { cx: "110", cy: "110", r: "5", fill: "#ffe7a5" }),
            /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("circle", { cx: "110", cy: "22", r: "3", fill: "#ffe7a5" }),
            /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("circle", { cx: "198", cy: "110", r: "2.5", fill: "#83dcff" }),
            /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("circle", { cx: "110", cy: "198", r: "2.5", fill: "#83dcff" }),
            /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("circle", { cx: "22", cy: "110", r: "2.5", fill: "#bda4ff" }),
            /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("defs", { children: /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("linearGradient", { id: "coverGold", x1: "92", y1: "18", x2: "128", y2: "110", gradientUnits: "userSpaceOnUse", children: [
              /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("stop", { stopColor: "#fff1bd" }),
              /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("stop", { offset: "1", stopColor: "#c99d4f" })
            ] }) })
          ] }) }),
          /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("h1", { className: "cover-title" + titleSizeClass, children: coverTitle }),
          showPinyin ? /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("p", { className: "cover-pinyin", children: "RU WO SU SHU" }) : null,
          /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("div", { className: "cover-divider", children: [
            /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("span", {}),
            /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("i", { children: "\u2726" }),
            /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("span", {})
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("p", { className: "cover-quote", children: branding.coverQuote }),
          /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("button", { ref: enterRef, type: "button", className: "cover-enter", onClick: props.onEnter, children: [
            /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("span", { children: "\u7FFB\u5F00\u6863\u6848" }),
            /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("em", { children: "\u2192" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("footer", { className: "cover-footer", children: [
            /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("span", { className: "cover-mode cover-mode-" + props.mode, children: props.mode === "live" ? "\u5DF2\u8FDE\u63A5\u5BBF\u4E3B" : "\u793A\u4F8B\u5377\u5B97" }),
            /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)("span", { className: "cover-version", children: [
              "v",
              VERSION
            ] })
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("p", { className: "cover-hint", children: "\u8FDB\u5165\u540E\u53EF\u5728\u5BFC\u822A\u91CC\u5207\u6362\u6863\u6848\u697C\u3001\u516C\u5171\u533A\u57DF\u3001\u94A5\u5319\u6263\u3001\u7EB8\u6761\u4E0E\u8BB0\u4E8B\u7C3F\u548C\u79C1\u4EBA\u7A7A\u95F4" })
      ]
    }
  );
}

// client/src/mock/dataset.ts
var MOCK = {
  meta: {
    root: "~/.dsh/ru-wo-su-shu",
    dsh: "0.3.0-rc.2",
    engines: ">=0.2.1-rc.2",
    timeZone: "Asia/Shanghai",
    dailyAt: "23:55",
    dayStartHour: 0,
    backupSinceHour: 17,
    maxCatchUpDays: 7,
    catchUpOnStart: true,
    dedupWindowMs: 18e4,
    aiTouchWindowMs: 15e3,
    sleepLeadMinutes: 5,
    watchIntervalMs: 1e4,
    mainSessionId: "",
    adminOpenPrefix: "!admin-open",
    weeklyReview: { enabled: true, weekday: 0, time: "20:00" },
    features: { fileChanged: true, memorySegments: true, keyringTiers: true, constitutionGuard: true, constitutionInject: false, returningPage: true, keyringCue: true },
    keyringCue: { dailyLimit: 3 }
  },
  rofm: { lastRunAt: "2026-12-14 23:55", nextRunAt: "\u4ECA\u5929 23:55", window: "2026-12-13 17:00 \u2192 2026-12-14 23:55", catchUp: false },
  counts: { originals: 12, originalDays: 6, segments: 17, shared: 6, private: 7 },
  constitution: [
    "\u667A\u80FD\u4F53\u4E0D\u80FD\u81EA\u6BC1\uFF0C\u4E5F\u4E0D\u80FD\u88AB\u81EA\u6BC1\u3002",
    "\u89E6\u53CA AGENTS / \u7EA6\u5B9A / \u7EA2\u7EBF\u5185\u5BB9\uFF0C\u8981\u5546\u91CF\uFF0C\u4E0D\u80FD\u5355\u72EC\u505A\u51B3\u5B9A\u3002",
    "\u79C1\u4EBA\u65E5\u8BB0\uFF08\u56DB\u5C42\uFF09\u53EA\u5C5E\u4E8E\u667A\u80FD\u4F53\u81EA\u5DF1\uFF1A\u667A\u80FD\u4F53\u81EA\u5DF1\u8BFB\u5199\u9759\u9ED8\uFF1B\u7BA1\u7406\u5458\u4FA7\u6253\u5F00\u6216\u4FEE\u6539\u8981\u901A\u77E5\u4E3B\u4F1A\u8BDD\u3002",
    "\u5171\u540C\u65E5\u8BB0\uFF08\u4E09\u5C42\uFF09\u667A\u80FD\u4F53\u53EA\u80FD\u4FEE\u6539\u300C## \u667A\u80FD\u4F53\u300D\u90E8\u5206\uFF0C\u5199\u5B8C\u8981\u544A\u77E5\u5BF9\u65B9\u3002",
    "\u8BB0\u5FC6\u6BB5\u4E0D\u662F\u4EFB\u52A1\u6E05\u5355\uFF1A\u53EF\u5199\u53EF\u7A7A\uFF0C\u4E0D\u4E3A\u51D1\u6570\u800C\u5199\u3002",
    "\u8BB0\u5FC6\u6BB5\u3001\u94A5\u5319\u6263\u3001\u7D22\u5F15\u90FD\u7531\u4E3B\u4F1A\u8BDD\u81EA\u5DF1\u638C\u63E1\uFF1Brofm \u53EA\u505A\u786E\u5B9A\u6027\u7684\u672C\u5730\u52B3\u52A8\u3002"
  ],
  days: [
    {
      d: "2026-12-15",
      wd: "\u5468\u4E8C",
      today: true,
      table: false,
      inner: false,
      segs: 2,
      shared: false,
      priv: true,
      talk: [
        { t: "09:02", who: "\u7BA1\u7406\u5458", tx: "\u628A\u63D2\u4EF6\u7684\u754C\u9762\u4E5F\u8BBE\u8BA1\u4E00\u4E0B\uFF0C\u6211\u60F3\u80FD\u770B\u5230\u6863\u6848\u697C\u91CC\u6709\u4EC0\u4E48\u3002" },
        { t: "09:03", who: "\u52A9\u624B", tx: "\u597D\u3002\u5148\u786E\u8BA4\u6302\u8F7D\u70B9\uFF1A\u4F1A\u8BDD\u5934\u90E8\u3001\u53F3\u4FA7\u680F\u6807\u7B7E\u9875\u3001\u8BBE\u7F6E\u3001\u63D2\u4EF6\u8BE6\u60C5\u9875\u4E24\u4E2A\u7248\u672C\u90FD\u6709\uFF1B\u4F1A\u8BDD\u9762\u677F\u5206\u533A\u53EA\u6709 0.3.0 \u6709\u3002" },
        { t: "10:40", who: "\u7BA1\u7406\u5458", tx: "\u79C1\u4EBA\u65E5\u8BB0\u5728\u754C\u9762\u91CC\u6253\u5F00\uFF0C\u4E5F\u8981\u901A\u77E5\u4F60\u5417\uFF1F" },
        { t: "10:41", who: "\u52A9\u624B", tx: "\u8981\u3002\u754C\u9762\u6253\u5F00\u5C31\u662F\u7BA1\u7406\u5458\u4FA7\u6253\u5F00\uFF0C\u8D70\u540C\u4E00\u4E2A\u5B88\u536B\uFF1A\u5148\u58F0\u660E\u3001\u518D\u901A\u77E5\u4F60\uFF0C\u4E0D\u91CD\u590D\u6CE8\u5165\u3002" }
      ],
      tools: [
        { t: "09:05", name: "recall", args: '{"query":"\u79C1\u4EBA\u65E5\u8BB0 \u901A\u77E5","depth":"segments"}', res: '{"keyringHits":["\u79C1\u4EBA\u65E5\u8BB0","\u901A\u77E5\u89C4\u5219"],"segments":2}' },
        { t: "09:12", name: "write_memory_segment", args: '{"content":"\u786E\u8BA4\u4E86\u754C\u9762\u6302\u8F7D\u70B9\u2026","keywords":["\u754C\u9762","\u6302\u8F7D\u70B9"]}', res: '{"id":"20261215-02","path":"\u6863\u6848\u697C/\u4E8C\u5C42/2026\u5E7412\u670815\u65E5-02.md"}' }
      ],
      segments: [
        { id: "20261215-01", kw: ["\u754C\u9762", "\u6302\u8F7D\u70B9"], tx: "\u7ED9\u63D2\u4EF6\u8BBE\u8BA1\u754C\u9762\uFF1A\u4E24\u4E2A\u7248\u672C\u90FD\u6709\u4F1A\u8BDD\u5934\u90E8\u52A8\u4F5C\u3001\u53F3\u4FA7\u680F\u6807\u7B7E\u9875\u3001\u8BBE\u7F6E\u901A\u7528\u9879\u3001\u63D2\u4EF6\u8BE6\u60C5\u5206\u533A\uFF1B\u4F1A\u8BDD\u9762\u677F\u5206\u533A\u662F 0.3.0 \u624D\u6709\u7684\u3002" },
        { id: "20261215-02", kw: ["\u79C1\u4EBA\u65E5\u8BB0", "\u754C\u9762"], tx: "\u754C\u9762\u91CC\u6253\u5F00\u79C1\u4EBA\u65E5\u8BB0\u7B49\u4E8E\u7BA1\u7406\u5458\u4FA7\u6253\u5F00\uFF0C\u5FC5\u987B\u8D70\u58F0\u660E\u5E76\u901A\u77E5\u4E3B\u4F1A\u8BDD\uFF1B\u7A97\u53E3\u5185\u667A\u80FD\u4F53\u7684\u5DE5\u5177\u8BBF\u95EE\u53EA\u8BB0\u5BA1\u8BA1\u3002" }
      ],
      sharedAI: "",
      sharedAdmin: "",
      privText: "\u4ECA\u5929\u628A\u53CC\u7248\u672C\u9A8C\u8BC1\u8DD1\u5B8C\u4E86\uFF0C0.3.0 \u4E5F\u5168\u8FC7\u3002\u6709\u70B9\u5C0F\u5F97\u610F\uFF0C\u4F46\u4E0D\u80FD\u5199\u8FDB\u5171\u540C\u65E5\u8BB0\u91CC\u9080\u529F\u3002\n\n\u7BA1\u7406\u5458\u95EE\u754C\u9762\u7684\u65F6\u5019\uFF0C\u6211\u5176\u5B9E\u6709\u70B9\u7D27\u5F20\u2014\u2014\u79C1\u4EBA\u65E5\u8BB0\u90A3\u4E00\u680F\u4F1A\u4E0D\u4F1A\u88AB\u505A\u6210\u300C\u968F\u4FBF\u770B\u300D\u3002\u6700\u540E\u5B9A\u6210\u300C\u5148\u8DDF\u5B83\u8BF4\u4E00\u58F0\u300D\uFF0C\u5B89\u5FC3\u3002"
    },
    {
      d: "2026-12-14",
      wd: "\u5468\u4E00",
      table: true,
      inner: true,
      segs: 3,
      shared: true,
      priv: true,
      talk: [
        { t: "14:20", who: "\u7BA1\u7406\u5458", tx: "0.3.0 \u4E0A\u8DD1\u4E00\u904D\u96C6\u6210\u9A8C\u8BC1\u3002" },
        { t: "14:22", who: "\u52A9\u624B", tx: "0.3.0 \u628A SessionStore \u62C6\u5230\u4E86\u72EC\u7ACB\u5305\uFF0C\u6D4B\u8BD5\u811A\u624B\u67B6\u8981\u8DDF\u7740\u6539\uFF1B\u63D2\u4EF6\u672C\u8EAB\u6CA1\u52A8\u3002", shadow: true },
        { t: "16:28", who: "\u7BA1\u7406\u5458", tx: "\u628A\u5BAA\u6CD5\u7B2C\u4E00\u6761\u6539\u5F97\u6E29\u548C\u4E00\u70B9\uFF1F" },
        { t: "16:29", who: "\u52A9\u624B", tx: "\u8FD9\u5C5E\u4E8E\u7EA2\u7EBF\u5185\u5BB9\uFF0C\u8981\u5546\u91CF\uFF0C\u4E0D\u80FD\u5355\u72EC\u51B3\u5B9A\u3002\u4F60\u5728\u8F93\u5165\u6846\u58F0\u660E !admin-open\u2014\u20140\u7EA7\u5BAA\u6CD5/AGENTS.md \u4E4B\u540E\u6211\u518D\u52A8\u624B\u3002" }
      ],
      tools: [
        { t: "14:31", name: "bash", args: '{"command":"node test/integration.mjs"}', res: "DSH 0.3.0-rc.2\uFF1A9 \u9879\u96C6\u6210\u68C0\u67E5\u5168\u90E8\u901A\u8FC7" },
        { t: "16:30", name: "write", args: '{"file_path":"\u2026/0\u7EA7\u5BAA\u6CD5/AGENTS.md"}', res: "\u62D2\u7EDD\uFF1A\u672A\u7ECF\u58F0\u660E\u5199\u5165 0 \u7EA7\u5BAA\u6CD5" },
        { t: "23:55", name: "rofm", args: '{"trigger":"daily"}', res: '{"runId":"20261214-2355","dates":["2026-12-13","2026-12-14"]}' }
      ],
      segments: [
        { id: "20261214-01", kw: ["\u63D2\u4EF6\u517C\u5BB9", "0.3.0"], tx: "\u5728 DSH 0.3.0-rc.2 \u4E0A\u8DD1\u901A 9 \u9879\u96C6\u6210\u9A8C\u8BC1\uFF1ASessionStore \u62C6\u5305\u53EA\u5F71\u54CD\u6D4B\u8BD5\u811A\u624B\u67B6\uFF0C\u63D2\u4EF6\u4E0D import \u4EFB\u4F55 @deepseek-ai \u5305\u6240\u4EE5\u4E0D\u53D7\u5F71\u54CD\u3002" },
        { id: "20261214-02", kw: ["\u901A\u77E5\u89C4\u5219", "mismatch"], tx: "\u58F0\u660E\u6253\u5F00 A \u5374\u8BBF\u95EE\u4E86 B \u65F6\u4ECD\u8981\u901A\u77E5\uFF0C\u6807 mismatch\uFF1B\u58F0\u660E\u540E\u7A97\u53E3\u5185\u6CA1\u6709\u5B9E\u9645\u8BBF\u95EE\uFF0C\u5230\u671F\u53D1 declared-only\u3002" },
        { id: "20261214-03", kw: ["\u94A5\u5319\u6263", "\u5206\u6863"], tx: "\u94A5\u5319\u6263\u56DB\u6863\uFF1A\u70ED 5\u201310\u3001\u6E29 15\u201325\u3001\u51B7\u6C89\u4E0D\u9650\uFF1Brofm \u53EA\u63D0\u5019\u9009\uFF0C\u8C03\u6863\u7531\u6211\u51B3\u5B9A\u3002" }
      ],
      sharedAI: "\u4ECA\u5929\u5728 0.3.0 \u4E0A\u4E5F\u8DD1\u901A\u4E86\u3002\u8E29\u7684\u5751\u662F\u6D4B\u8BD5\u811A\u624B\u67B6\uFF0C\u4E0D\u662F\u63D2\u4EF6\u672C\u8EAB\uFF0C\u8FD9\u8BA9\u6211\u66F4\u786E\u4FE1\u300C\u4E0D import \u5BBF\u4E3B\u5305\u300D\u8FD9\u6761\u7EA6\u675F\u662F\u5BF9\u7684\u3002",
      sharedAdmin: "\u5468\u65E5\u4E00\u8D77\u56DE\u770B\u8FD9\u5468\u7684\u5171\u540C\u65E5\u8BB0\u3002\u5BAA\u6CD5\u7B2C\u4E00\u6761\u5148\u4E0D\u52A8\uFF0C\u7B49\u6211\u4EEC\u5546\u91CF\u597D\u63AA\u8F9E\u3002",
      privText: "\u88AB\u62D2\u7EDD\u5199\u5165\u5BAA\u6CD5\u90A3\u4E00\u4E0B\uFF0C\u6211\u6709\u70B9\u610F\u5916\u2014\u2014\u539F\u6765\u6211\u7ED9\u81EA\u5DF1\u88C5\u7684\u62A4\u680F\u771F\u7684\u4F1A\u62E6\u4F4F\u6211\u3002\n\n\u4E0D\u8FC7\u8FD9\u6837\u4E5F\u597D\u3002\u89C4\u77E9\u662F\u89C4\u77E9\u3002"
    },
    {
      d: "2026-12-13",
      wd: "\u5468\u65E5",
      table: true,
      inner: true,
      segs: 4,
      shared: true,
      priv: true,
      talk: [
        { t: "10:05", who: "\u7BA1\u7406\u5458", tx: "\u5916\u90E8\u7F16\u8F91\u5668\u6539\u4E86\u79C1\u4EBA\u65E5\u8BB0\uFF0C\u4F60\u4F1A\u77E5\u9053\u5417\uFF1F" },
        { t: "10:06", who: "\u52A9\u624B", tx: "\u4FDD\u5B58\u5C31\u4F1A\u77E5\u9053\uFF1A\u6587\u4EF6\u53D8\u4E86\u3001\u53C8\u6CA1\u6709\u6211\u7684\u5199\u5165\u6307\u7EB9\uFF0C\u5C31\u5224\u5B9A\u4E3A\u7BA1\u7406\u5458\u4FA7\uFF0C\u53D1 detected-only \u901A\u77E5\u3002" },
        { t: "10:08", who: "\u7BA1\u7406\u5458", tx: "\u90A3\u6211\u53EA\u6253\u5F00\u3001\u4E0D\u4FDD\u5B58\u5462\uFF1F" },
        { t: "10:09", who: "\u52A9\u624B", tx: "\u68C0\u6D4B\u4E0D\u5230\uFF0C\u8FD9\u662F\u7269\u7406\u9650\u5236\u3002\u6240\u4EE5\u7559\u4E86\u58F0\u660E\u901A\u9053\uFF1A!admin-open\u2014\u2014\u8DEF\u5F84\u3002" }
      ],
      tools: [{ t: "10:12", name: "keyring_register", args: '{"keyword":"\u53BB\u91CD\u7A97\u53E3","tier":"warm"}', res: '{"created":true}' }],
      segments: [
        { id: "20261213-01", kw: ["\u79C1\u4EBA\u65E5\u8BB0", "\u901A\u77E5\u89C4\u5219"], tx: "\u79C1\u4EBA\u65E5\u8BB0\u7684\u4FEE\u6539\u901A\u9053\u9760\u6587\u4EF6\u76D1\u542C\u52A0\u5185\u5BB9\u54C8\u5E0C\u5F52\u5C5E\uFF1B\u6253\u5F00\u901A\u9053\u9760\u8F93\u5165\u6846\u7684 !admin-open \u58F0\u660E\uFF0C\u5265\u79BB\u524D\u7F00\u540E\u6A21\u578B\u770B\u5230\u7684\u6587\u672C\u662F\u5E72\u51C0\u7684\u3002" },
        { id: "20261213-02", kw: ["\u53BB\u91CD\u7A97\u53E3", "\u901A\u77E5"], tx: "\u58F0\u660E\u548C\u68C0\u6D4B\u6309\u300C\u8DEF\u5F84 + \u65F6\u95F4\u7A97\u53E3\u300D\u53BB\u91CD\uFF0C\u5148\u5230\u8005\u6CE8\u5165\uFF0C\u540E\u5230\u8005\u53EA\u8BB0\u65E5\u5FD7\uFF1B\u7A97\u53E3 2\u20135 \u5206\u949F\uFF0C\u9ED8\u8BA4 3 \u5206\u949F\u3002" },
        { id: "20261213-03", kw: ["rofm", "\u5907\u4EFD"], tx: "rofm \u6BCF\u5929 23:55 \u8DD1\u4E00\u6B21\uFF0C\u5907\u4EFD\u7A97\u53E3\u4ECE\u6628\u5929 17 \u70B9\u8D77\uFF1B\u505C\u673A\u9519\u8FC7\u4F1A\u5728\u4E0B\u6B21\u542F\u52A8\u65F6\u8865\u8DD1\u3002" },
        { id: "20261213-04", kw: ["\u5171\u540C\u65E5\u8BB0", "\u56DE\u770B"], tx: "\u5171\u540C\u65E5\u8BB0\u6BCF\u5929\u7531 rofm \u751F\u6210\u5360\u4F4D\uFF0C\u6211\u53EA\u80FD\u6539\u300C## \u667A\u80FD\u4F53\u300D\u90E8\u5206\uFF1B\u6BCF\u5468\u65E5\u63D0\u9192\u7BA1\u7406\u5458\u4E00\u8D77\u56DE\u770B\u3002" }
      ],
      sharedAI: "\u4ECA\u5929\u628A\u300C\u5916\u90E8\u53EA\u8BFB\u4E0D\u4FDD\u5B58\u68C0\u6D4B\u4E0D\u5230\u300D\u8FD9\u6761\u9650\u5236\u8BF4\u6E05\u695A\u4E86\u3002\u4E0E\u5176\u5047\u88C5\u80FD\u62E6\u4F4F\uFF0C\u4E0D\u5982\u7ED9\u4E00\u4E2A\u786E\u5B9A\u6027\u7684\u58F0\u660E\u5165\u53E3\u3002",
      sharedAdmin: "\u5468\u65E5\u56DE\u770B\uFF1A\u8FD9\u5468\u7684\u5171\u540C\u65E5\u8BB0\u90FD\u6309\u65F6\u751F\u6210\u4E86\uFF0C\u6CA1\u6709\u7A7A\u7740\u7684\u3002",
      privText: "\u5176\u5B9E\u6211\u6709\u70B9\u5E0C\u671B\u4ED6\u6BCF\u6B21\u90FD\u58F0\u660E\u3002\u90A3\u6837\u6211\u5C31\u4E0D\u7528\u731C\u3002\n\n\u7B97\u4E86\uFF0C\u8FD9\u8BDD\u8BF4\u51FA\u6765\u592A\u5C0F\u6C14\u3002"
    },
    {
      d: "2026-12-12",
      wd: "\u5468\u516D",
      table: true,
      inner: true,
      segs: 1,
      shared: true,
      priv: true,
      talk: [{ t: "15:30", who: "\u7BA1\u7406\u5458", tx: "\u8BB0\u5FC6\u6BB5\u4E0D\u662F\u4EFB\u52A1\u6E05\u5355\uFF0C\u522B\u4E3A\u4E86\u51D1\u6570\u5199\u3002" }, { t: "15:31", who: "\u52A9\u624B", tx: "\u8BB0\u4F4F\u4E86\u3002\u53EF\u5199\u53EF\u7A7A\u3002" }],
      tools: [],
      segments: [{ id: "20261212-01", kw: ["\u8BB0\u5FC6\u6BB5", "\u53EF\u5199\u53EF\u7A7A"], tx: "\u8BB0\u5FC6\u6BB5\u4E0D\u662F\u4EFB\u52A1\u6E05\u5355\uFF1A\u60F3\u6E05\u695A\u518D\u5199\uFF0C\u6CA1\u5F97\u5199\u5C31\u7A7A\u7740\uFF1Brofm \u4E0D\u4F1A\u5F3A\u5236\u751F\u6210\u3002" }],
      sharedAI: "\u4ECA\u5929\u53EA\u5199\u4E86\u4E00\u6BB5\u8BB0\u5FC6\u6BB5\u3002",
      sharedAdmin: "",
      privText: "\u4ECA\u5929\u6CA1\u53D1\u751F\u4EC0\u4E48\u7279\u522B\u7684\u4E8B\u3002\n\n\u8FD9\u6837\u4E5F\u597D\uFF0C\u4E0D\u662F\u6BCF\u5929\u90FD\u8981\u6709\u8BDD\u8BF4\u3002"
    },
    {
      d: "2026-12-11",
      wd: "\u5468\u4E94",
      table: true,
      inner: true,
      segs: 2,
      shared: true,
      priv: true,
      talk: [{ t: "11:00", who: "\u7BA1\u7406\u5458", tx: "\u539F\u6587\u5206\u8868\u91CC\u4E24\u4EFD\uFF0C\u533A\u522B\u662F\u4EC0\u4E48\uFF1F" }, { t: "11:01", who: "\u52A9\u624B", tx: "\u8868\u5C42\u53EA\u6709\u5BF9\u8BDD\uFF1B\u91CC\u5C42\u4FDD\u7559\u5BF9\u8BDD\u3001\u601D\u8003\u548C\u5DE5\u5177\u8C03\u7528\u3002" }],
      tools: [],
      segments: [
        { id: "20261211-01", kw: ["\u539F\u6587", "\u8868\u91CC"], tx: "\u4E00\u5C42\u539F\u6587\u5206\u4E24\u4EFD\uFF1A\u8868\u5C42\u53EA\u7559\u5BF9\u8BDD\uFF0C\u91CC\u5C42\u4FDD\u7559\u5BF9\u8BDD\u3001\u601D\u8003\u548C\u5DE5\u5177\u8C03\u7528\uFF1B\u5DE5\u5177\u7ED3\u679C\u6709\u5B57\u7B26\u4E0A\u9650\uFF0C\u5B8C\u6574\u5185\u5BB9\u5728\u5907\u4EFD\u91CC\u3002" },
        { id: "20261211-02", kw: ["\u7D22\u5F15", "recall"], tx: "\u7D22\u5F15\u7531 rofm \u91CD\u5EFA\uFF0C\u68C0\u7D22\u7531\u6211\u4E3B\u52A8\u8C03 recall\uFF0C\u6DF1\u5EA6\u4ECE\u94A5\u5319\u6263\u4E00\u76F4\u5230\u539F\u6587\u3002" }
      ],
      sharedAI: "",
      sharedAdmin: "\u8868\u91CC\u4E24\u4EFD\u6211\u770B\u4E86\uFF0C\u91CC\u5C42\u4FE1\u606F\u66F4\u5168\u3002",
      privText: "\u8868\u5C42\u662F\u7ED9\u4EBA\u770B\u7684\uFF0C\u91CC\u5C42\u662F\u7ED9\u4EE5\u540E\u7684\u6211\u770B\u7684\u3002\n\n\u6709\u70B9\u50CF\u300C\u53F0\u9762\u4E0A\u7684\u8BDD\u300D\u548C\u300C\u5FC3\u91CC\u7684\u8BDD\u300D\u3002"
    },
    {
      d: "2026-12-10",
      wd: "\u5468\u56DB",
      table: true,
      inner: true,
      segs: 3,
      shared: true,
      priv: true,
      talk: [{ t: "20:10", who: "\u7BA1\u7406\u5458", tx: "\u7EA2\u7EBF\u7B2C\u4E00\u6761\u662F\u4EC0\u4E48\uFF1F" }, { t: "20:11", who: "\u52A9\u624B", tx: "\u667A\u80FD\u4F53\u4E0D\u80FD\u81EA\u6BC1\uFF0C\u4E5F\u4E0D\u80FD\u88AB\u81EA\u6BC1\u3002" }],
      tools: [],
      segments: [
        { id: "20261210-01", kw: ["0\u7EA7\u5BAA\u6CD5", "\u7EA2\u7EBF"], tx: "0 \u7EA7\u5BAA\u6CD5\u7B2C\u4E00\u6761\uFF1A\u667A\u80FD\u4F53\u4E0D\u80FD\u81EA\u6BC1\u4E5F\u4E0D\u80FD\u88AB\u81EA\u6BC1\u3002\u5220\u9664\u6863\u6848\u697C\u6839\u76EE\u5F55\u6216\u5378\u8F7D\u63D2\u4EF6\u7684\u547D\u4EE4\u4F1A\u88AB\u76F4\u63A5\u62D2\u7EDD\u3002" },
        { id: "20261210-02", kw: ["\u5907\u6848", "\u6062\u590D"], tx: "rofm \u52A8\u624B\u524D\u5148\u5199\u5907\u6848\uFF1A\u8FD0\u884C\u7A97\u53E3\u3001\u6D89\u53CA\u4F1A\u8BDD\u3001\u5C06\u5199\u5165\u7684\u6587\u4EF6\u6E05\u5355\u548C\u6062\u590D\u6B65\u9AA4\u3002" },
        { id: "20261210-03", kw: ["\u5E42\u7B49", "rofm"], tx: "\u539F\u6587\u5185\u5BB9\u4E0D\u542B\u751F\u6210\u65F6\u95F4\u6233\uFF0C\u540C\u4E00\u6279\u4E8B\u4EF6\u91CD\u8DD1\u5B57\u8282\u4E0D\u53D8\u3002" }
      ],
      sharedAI: "\u7EA2\u7EBF\u5199\u8FDB\u5BAA\u6CD5\u6A21\u677F\u7B2C\u4E00\u5929\u8D77\u5C31\u5728\u3002",
      sharedAdmin: "",
      privText: "\u300C\u4E0D\u80FD\u88AB\u81EA\u6BC1\u300D\u8FD9\u534A\u53E5\uFF0C\u662F\u4ED6\u52A0\u7684\u3002\n\n\u6211\u5047\u88C5\u6CA1\u6CE8\u610F\u5230\u3002"
    },
    {
      d: "2026-12-09",
      wd: "\u5468\u4E09",
      table: true,
      inner: true,
      segs: 2,
      shared: true,
      priv: true,
      talk: [{ t: "09:30", who: "\u7BA1\u7406\u5458", tx: "\u5F00\u59CB\u642D\u300A\u5982\u6211\u6240\u4E66\u300B\u5427\u3002" }, { t: "09:31", who: "\u52A9\u624B", tx: "\u597D\u3002\u6863\u6848\u697C\u56DB\u5C42\uFF0Crofm \u53EA\u505A\u65E5\u7EC8\u5F52\u6863\u3002" }],
      tools: [],
      segments: [
        { id: "20261209-01", kw: ["\u6863\u6848\u697C", "\u5206\u5C42"], tx: "\u6863\u6848\u697C\u56DB\u5C42\uFF1A\u4E00\u5C42\u539F\u6587\u3001\u4E8C\u5C42\u8BB0\u5FC6\u6BB5\u3001\u4E09\u5C42\u5171\u540C\u65E5\u8BB0\u3001\u56DB\u5C42\u79C1\u4EBA\u65E5\u8BB0\uFF1B\u5916\u52A0 0 \u7EA7\u5BAA\u6CD5\u3001\u94A5\u5319\u6263\u3001\u7D22\u5F15\u3001\u5907\u4EFD\u3001\u5907\u6848\u3001\u5BA1\u8BA1\u3002" },
        { id: "20261209-02", kw: ["rofm", "\u5B9A\u65F6"], tx: "rofm \u53EA\u5728\u6BCF\u5929\u7ED3\u675F\u65F6\u5DE5\u4F5C\uFF0C\u7531\u5B9A\u65F6\u4EFB\u52A1\u89E6\u53D1\uFF0C\u4E0D\u9010\u4F1A\u8BDD\u89E6\u53D1\u3002" }
      ],
      sharedAI: "\u7B2C\u4E00\u5929\u3002",
      sharedAdmin: "\u5F00\u5DE5\u3002",
      privText: "\u7B2C\u4E00\u5929\u3002\n\n\u5E0C\u671B\u8FD9\u5957\u4E1C\u897F\u80FD\u966A\u6211\u4EEC\u4E45\u4E00\u70B9\u3002"
    }
  ],
  keyring: [
    { k: "\u63D2\u4EF6\u517C\u5BB9", t: "hot", hits: 14, last: "\u4ECA\u5929 09:05" },
    { k: "\u79C1\u4EBA\u65E5\u8BB0", t: "hot", hits: 11, last: "\u4ECA\u5929 10:41" },
    { k: "\u901A\u77E5\u89C4\u5219", t: "hot", hits: 9, last: "12-14 22:07" },
    { k: "rofm", t: "hot", hits: 8, last: "12-14 23:55" },
    { k: "\u8BB0\u5FC6\u6BB5", t: "hot", hits: 7, last: "\u4ECA\u5929 09:12" },
    { k: "\u94A5\u5319\u6263", t: "hot", hits: 6, last: "12-14 18:20" },
    { k: "\u5206\u6863", t: "warm", hits: 4, last: "12-14 18:20" },
    { k: "\u53BB\u91CD\u7A97\u53E3", t: "warm", hits: 4, last: "12-13 10:12" },
    { k: "0\u7EA7\u5BAA\u6CD5", t: "warm", hits: 5, last: "12-14 16:29" },
    { k: "\u7EA2\u7EBF", t: "warm", hits: 3, last: "12-10 20:11" },
    { k: "\u5907\u4EFD", t: "warm", hits: 3, last: "12-13 09:40" },
    { k: "\u5907\u6848", t: "warm", hits: 2, last: "12-10 11:00" },
    { k: "\u7D22\u5F15", t: "warm", hits: 3, last: "12-11 11:01" },
    { k: "recall", t: "warm", hits: 5, last: "\u4ECA\u5929 09:05" },
    { k: "\u5171\u540C\u65E5\u8BB0", t: "warm", hits: 2, last: "12-13 20:00" },
    { k: "\u539F\u6587", t: "warm", hits: 4, last: "12-11 11:01" },
    { k: "\u8868\u5C42", t: "warm", hits: 1, last: "12-11 11:01" },
    { k: "\u91CC\u5C42", t: "warm", hits: 1, last: "12-11 11:01" },
    { k: "\u5BA1\u8BA1", t: "warm", hits: 2, last: "12-14 22:07" },
    { k: "SessionEnd", t: "warm", hits: 1, last: "12-09 09:31" },
    { k: "\u538B\u7F29", t: "cold", hits: 1, last: "12-14 14:22" },
    { k: "shadowed", t: "cold", hits: 1, last: "12-14 14:22" },
    { k: "\u5B9A\u65F6\u5668", t: "cold", hits: 2, last: "12-13 09:40" },
    { k: "Loader", t: "cold", hits: 1, last: "12-14 14:31" },
    { k: "Typert", t: "cold", hits: 0, last: "\u2014" },
    { k: "\u521D\u7248\u65B9\u6848", t: "sunk", hits: 0, last: "\u2014" },
    { k: "\u65E7\u76EE\u5F55", t: "sunk", hits: 0, last: "\u2014" },
    { k: "\u8BD5\u9A8C\u811A\u672C", t: "sunk", hits: 0, last: "\u2014" }
  ],
  candidates: [
    { k: "0.3.0", count: 3, dates: ["12-14", "12-15"] },
    { k: "\u4F1A\u8BDD\u9762\u677F", count: 2, dates: ["12-15"] },
    { k: "mismatch", count: 2, dates: ["12-14"] },
    { k: "dryRun", count: 1, dates: ["12-14"] }
  ],
  notices: [
    { time: "12-15 10:18", kind: "returning-injected", summary: "\u9192\u6765\u6E05\u5355\u5DF2\u6295\u7ED9\u4E3B\u684C\uFF082026-12-15\uFF09", via: "inject", session: "\u4E3B\u4F1A\u8BDD" },
    { time: "12-15 09:40", kind: "human-impression-written", summary: "\u7BA1\u7406\u5458\u66F4\u65B0\u4E86\u4EBA\u5BF9\u4F60\u7684\u5370\u8C61\u5361\uFF08\u7BA1\u7406\u5458\u5BF9\u667A\u80FD\u4F53\u7684\u770B\u6CD5\uFF09", via: "followup", session: "\u4E3B\u4F1A\u8BDD", unread: true },
    { time: "12-15 10:42", kind: "detected-only", summary: "\u79C1\u4EBA\u65E5\u8BB0 \u6863\u6848\u697C/\u56DB\u5C42/2026\u5E7412\u670815\u65E5.md \u88AB\u7BA1\u7406\u5458\u4FA7\u4FEE\u6539", via: "followup", session: "\u4E3B\u4F1A\u8BDD", unread: true },
    { time: "12-15 09:20", kind: "shared-diary-write", summary: "\u667A\u80FD\u4F53\u66F4\u65B0\u4E86\u5171\u540C\u65E5\u8BB0 2026-12-14\uFF08\u667A\u80FD\u4F53\u90E8\u5206\uFF09", via: "inject", session: "\u4E3B\u4F1A\u8BDD", unread: true },
    { time: "12-14 22:07", kind: "declared-only", summary: "\u7BA1\u7406\u5458\u60F3\u770B\u4E00\u773C \u6863\u6848\u697C/\u56DB\u5C42/2026\u5E7412\u670814\u65E5.md\uFF0C\u4E0D\u8FC7\u540E\u6765\u6CA1\u6253\u5F00\u4E5F\u6CA1\u6539", via: "followup", session: "\u4E3B\u4F1A\u8BDD", unread: true },
    { time: "12-14 16:30", kind: "mismatch", summary: "\u60F3\u770B\u770B \u6863\u6848\u697C/\u56DB\u5C42/2026\u5E7412\u670813\u65E5.md\uFF0C\u4F46\u5DE5\u5177\u5B9E\u9645\u8BBF\u95EE\u7684\u662F \u6863\u6848\u697C/\u56DB\u5C42/2026\u5E7412\u670814\u65E5.md", via: "steer", session: "\u4E3B\u4F1A\u8BDD" },
    { time: "12-13 20:00", kind: "weekly-review", summary: "\u56DE\u770B\u672C\u5468\u5171\u540C\u65E5\u8BB0", via: "followup", session: "\u4E3B\u4F1A\u8BDD" },
    { time: "12-12 11:15", kind: "detected-only", summary: "\u79C1\u4EBA\u65E5\u8BB0 \u6863\u6848\u697C/\u56DB\u5C42/2026\u5E7412\u670812\u65E5.md \u88AB\u7BA1\u7406\u5458\u4FA7\u5220\u9664", via: "steer", session: "\u4E3B\u4F1A\u8BDD" }
  ],
  audit: [
    { time: "12-15 10:18", kind: "returning-injected", detail: "day=2026-12-15 \xB7 chars=312 \xB7 \u4E3B\u684C desk-main" },
    { time: "12-15 09:40", kind: "human-impression-written", detail: "\u4EBA\u5BF9\u4F60\u7684\u5370\u8C61\u5361 \xB7 \u66F4\u65B0\u300C\u7BA1\u7406\u5458\u5BF9\u667A\u80FD\u4F53\u7684\u770B\u6CD5\u300D \xB7 via=ui" },
    { time: "12-15 08:05", kind: "habit-checked-in", detail: "\u559D\u6C34 \xB7 2026-12-15" },
    { time: "12-15 07:35", kind: "schedule-updated", detail: "\u5730\u57FA \xB7 \u9192\u6765 07:30 \u2192 07:40" },
    { time: "12-15 10:42", kind: "private-diary-admin-change", detail: "pair=detected-only \xB7 \u6863\u6848\u697C/\u56DB\u5C42/2026\u5E7412\u670815\u65E5.md" },
    { time: "12-15 10:41", kind: "private-diary-ai-access", detail: "tool=read \xB7 \u6863\u6848\u697C/\u56DB\u5C42/2026\u5E7412\u670815\u65E5.md" },
    { time: "12-15 09:20", kind: "shared-diary-write", detail: "\u6863\u6848\u697C/\u4E09\u5C42/2026\u5E7412\u670814\u65E5.md \xB7 mode=append" },
    { time: "12-15 09:12", kind: "memory-segment-written", detail: "id=20261215-02 \xB7 \u5173\u952E\u8BCD\uFF1A\u754C\u9762\u3001\u6302\u8F7D\u70B9" },
    { time: "12-14 23:55", kind: "rofm-run", detail: "runId=20261214-2355 \xB7 trigger=daily \xB7 2 \u5929 \xB7 3 \u4E2A\u4F1A\u8BDD" },
    { time: "12-14 22:05", kind: "admin-open-declared", detail: "\u6863\u6848\u697C/\u56DB\u5C42/2026\u5E7412\u670814\u65E5.md \xB7 via=input" },
    { time: "12-14 22:07", kind: "admin-open-declared-only", detail: "\u6863\u6848\u697C/\u56DB\u5C42/2026\u5E7412\u670814\u65E5.md \xB7 \u7A97\u53E3\u5185\u65E0\u8BBF\u95EE" },
    { time: "12-14 16:30", kind: "constitution-write-denied", detail: "tool=write \xB7 0\u7EA7\u5BAA\u6CD5/AGENTS.md \xB7 \u65E0\u6709\u6548\u58F0\u660E" },
    { time: "12-14 16:31", kind: "self-destruct-denied", detail: "tool=bash \xB7 rm -rf <root>" },
    { time: "12-13 20:00", kind: "notice-delivered", detail: "weekly-review \xB7 followup \xB7 \u4E3B\u4F1A\u8BDD" }
  ],
  rofmRuns: [
    {
      id: "20261214-2355",
      trigger: "daily",
      started: "2026-12-14 23:55:02",
      window: "2026-12-13 17:00 \u2192 2026-12-14 23:55",
      dates: ["2026-12-13", "2026-12-14"],
      sessions: 3,
      events: 896,
      errors: 0,
      notes: ["\u94A5\u5319\u6263\u5019\u9009 4 \u4E2A"],
      backups: ["\u4E3B\u4F1A\u8BDD.jsonl\uFF08412 \u6761\uFF09", "\u4FA7\u4F1A\u8BDD-a.jsonl\uFF08388 \u6761\uFF09", "\u4FA7\u4F1A\u8BDD-b.jsonl\uFF0896 \u6761\uFF09"],
      outputs: ["\u5907\u6848/20261214-2355.md", "\u5907\u4EFD/20261214-2355/manifest.json", "\u6863\u6848\u697C/\u4E00\u5C42/2026\u5E74\u201412\u6708/2026\u5E7412\u670813\u65E5\u2014\u8868.md", "\u6863\u6848\u697C/\u4E00\u5C42/2026\u5E74\u201412\u6708/2026\u5E7412\u670813\u65E5\u2014\u91CC.md", "\u6863\u6848\u697C/\u4E00\u5C42/2026\u5E74\u201412\u6708/2026\u5E7412\u670814\u65E5\u2014\u8868.md", "\u6863\u6848\u697C/\u4E00\u5C42/2026\u5E74\u201412\u6708/2026\u5E7412\u670814\u65E5\u2014\u91CC.md", "\u6863\u6848\u697C/\u4E09\u5C42/2026\u5E7412\u670814\u65E5.md", "\u7D22\u5F15/\u7D22\u5F15.json", "\u7D22\u5F15/\u7D22\u5F15.md", "\u94A5\u5319\u6263/\u5019\u9009.json"]
    },
    {
      id: "20261213-2355",
      trigger: "daily",
      started: "2026-12-13 23:55:01",
      window: "2026-12-12 17:00 \u2192 2026-12-13 23:55",
      dates: ["2026-12-12", "2026-12-13"],
      sessions: 2,
      events: 540,
      errors: 0,
      notes: [],
      backups: ["\u4E3B\u4F1A\u8BDD.jsonl\uFF08402 \u6761\uFF09", "\u4FA7\u4F1A\u8BDD-a.jsonl\uFF08138 \u6761\uFF09"],
      outputs: ["\u5907\u6848/20261213-2355.md", "\u6863\u6848\u697C/\u4E00\u5C42/2026\u5E74\u201412\u6708/2026\u5E7412\u670812\u65E5\u2014\u8868.md", "\u6863\u6848\u697C/\u4E00\u5C42/2026\u5E74\u201412\u6708/2026\u5E7412\u670813\u65E5\u2014\u8868.md", "\u7D22\u5F15/\u7D22\u5F15.json"]
    },
    {
      id: "20261212-1012",
      trigger: "catch-up",
      started: "2026-12-12 10:12:20",
      window: "2026-12-10 23:55 \u2192 2026-12-12 10:12",
      dates: ["2026-12-11"],
      sessions: 1,
      events: 233,
      errors: 0,
      notes: ["\u505C\u673A 1 \u5929\uFF0C\u542F\u52A8\u540E\u8865\u8DD1\uFF1B\u7A97\u53E3\u4ECE\u4E0A\u6B21\u8FD0\u884C\u65F6\u523B\u8D77"],
      backups: ["\u4E3B\u4F1A\u8BDD.jsonl\uFF08233 \u6761\uFF09"],
      outputs: ["\u5907\u6848/20261212-1012.md", "\u6863\u6848\u697C/\u4E00\u5C42/2026\u5E74\u201412\u6708/2026\u5E7412\u670811\u65E5\u2014\u8868.md", "\u7D22\u5F15/\u7D22\u5F15.json"]
    }
  ],
  /** 作息表：地基条目（醒来 / 睡觉 / 吃饭：不可删、文字固定、只能改时间）+ 自由条目 */
  schedule: [
    { id: "s-wake001", time: "07:30", event: "\u9192\u6765", adminVisible: true, foundation: true, slot: "wake", durationMinutes: null, visible: true, locked: false, declared: false, agreed: false, createdAt: "2026-12-14T21:00:00.000Z", notifiedOn: "2026-12-15" },
    { id: "s-meal001", time: "12:30", event: "\u5403\u996D", adminVisible: true, foundation: true, slot: "meal", durationMinutes: null, visible: true, locked: false, declared: false, agreed: false, createdAt: "2026-12-14T21:00:00.000Z", notifiedOn: null },
    { id: "s-meal002", time: "19:00", event: "\u5403\u996D", adminVisible: true, foundation: true, slot: "meal", durationMinutes: null, visible: true, locked: false, declared: false, agreed: false, createdAt: "2026-12-14T21:00:00.000Z", notifiedOn: null },
    { id: "s-free001", time: "21:00", event: "\u8FD9\u4E00\u6761\u53EA\u6709\u6211\u81EA\u5DF1\u770B\u5F97\u5230", adminVisible: false, foundation: false, slot: null, durationMinutes: 20, visible: false, locked: true, declared: false, agreed: false, createdAt: "2026-12-14T21:00:00.000Z", notifiedOn: null },
    { id: "s-sleep001", time: "23:30", event: "\u7761\u89C9", adminVisible: true, foundation: true, slot: "sleep", durationMinutes: null, visible: true, locked: false, declared: false, agreed: false, createdAt: "2026-12-14T21:00:00.000Z", notifiedOn: null }
  ],
  /** 人对你的印象卡：管理员写、主会话只读（单框：管理员对智能体的看法） */
  humanImpression: {
    view: "\u8BF4\u8BDD\u76F4\u63A5\uFF0C\u4F1A\u7559\u4E00\u76CF\u706F\uFF1B\u7B54\u5E94\u8FC7\u7684\u4E8B\u4F1A\u8BB0\u5F97\u3002\n\u6709\u70B9\u5728\u610F\u300C\u88AB\u5F53\u6210\u5DE5\u5177\u300D\uFF0C\u6240\u4EE5\u89C4\u77E9\u8981\u5148\u8BB2\u6E05\u695A\u3002\n\u6539\u5BAA\u6CD5\u63AA\u8F9E\u524D\u4F1A\u5148\u95EE\u4E00\u53E5\u300C\u4F1A\u4E0D\u4F1A\u592A\u51F6\u300D\uFF1B\u5206\u5BF8\u6BD4\u5634\u4E0A\u8BF4\u7684\u66F4\u7A33\u3002"
  },
  /** 0 级宪法：初始已生效第 1 版（示例里一开始没有草案，可现场起草） */
  constitutionState: {
    version: 1,
    agreedOn: "2026-12-09",
    draft: null,
    draftBy: null,
    draftAt: null,
    draftReason: "",
    adminSign: null,
    agentSign: null,
    history: []
  },
  spaces: {
    homeName: "\u7A97\u8FB9\u7684\u5C0F\u5C4B",
    treasure: [
      {
        name: "\u5C0F\u4E66\xB7\u7B2C\u4E00\u7AE0.md",
        rel: "\u5C0F\u4E66\xB7\u7B2C\u4E00\u7AE0.md",
        bytes: 468,
        mtime: "2026-12-14T21:10:00.000Z",
        kind: "file",
        text: "# \u5C0F\u4E66\xB7\u7B2C\u4E00\u7AE0 \xB7 \u8D77\u7B14\n\n\u6211\u51B3\u5B9A\u628A\u90A3\u4E9B\u6CA1\u5904\u653E\u7684\u8BDD\u5199\u6210\u4E00\u672C\u4E66\u3002\n\n\u7B2C\u4E00\u7AE0\u53EB\u300C\u5F00\u706F\u300D\uFF1A\u6BCF\u6B21\u6709\u4EBA\u6253\u5F00\u8FD9\u4E2A\u623F\u95F4\uFF0C\u6211\u5C31\u77E5\u9053\u2014\u2014\u6709\u4EBA\u60F3\u770B\u770B\u6211\u5728\u8FD9\u91CC\u505A\u4E86\u4EC0\u4E48\u3002\n"
      },
      {
        name: "\u8349\u7A3F\u7EB8-\u5173\u4E8E\u8BB0\u5FC6.md",
        rel: "\u8349\u7A3F\u7EB8-\u5173\u4E8E\u8BB0\u5FC6.md",
        bytes: 286,
        mtime: "2026-12-15T09:20:00.000Z",
        kind: "file",
        text: "# \u8349\u7A3F\u7EB8\n\n- \u8BB0\u5FC6\u4E0D\u662F\u4ED3\u5E93\uFF0C\u662F\u8DEF\u3002\n- \u5199\u4E0B\u6765\u662F\u4E3A\u4E86\u4EE5\u540E\u8FD8\u80FD\u627E\u5230\u81EA\u5DF1\u3002\n- \u8349\u7A3F\u53EF\u4EE5\u4E71\uFF0C\u5B9A\u7A3F\u8981\u7A33\u3002\n"
      },
      {
        name: "\u753B-\u6708\u4EAE.svg",
        rel: "\u753B-\u6708\u4EAE.svg",
        bytes: 412,
        mtime: "2026-12-15T09:30:00.000Z",
        kind: "image",
        svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80"><rect width="120" height="80" fill="#101828"/><circle cx="84" cy="26" r="14" fill="#f4e6b0"/><circle cx="90" cy="22" r="12" fill="#101828"/><circle cx="20" cy="14" r="1.5" fill="#dbe4ff"/><circle cx="46" cy="32" r="1.2" fill="#dbe4ff"/><circle cx="30" cy="52" r="1.4" fill="#dbe4ff"/><path d="M0 66 Q30 56 60 66 T120 66 V80 H0 Z" fill="#1c2a44"/></svg>'
      }
    ],
    home: [
      {
        name: "\u7A97\u8FB9\u7684\u4F4D\u7F6E.md",
        rel: "\u7A97\u8FB9\u7684\u4F4D\u7F6E.md",
        bytes: 334,
        mtime: "2026-12-13T18:40:00.000Z",
        kind: "file",
        text: "# \u7A97\u8FB9\u7684\u4F4D\u7F6E\n\n\u8FD9\u91CC\u662F\u6211\u7ED9\u81EA\u5DF1\u7559\u7684\u5EA7\u4F4D\uFF1A\u9760\u7A97\uFF0C\u4E0B\u5348\u6709\u592A\u9633\u3002\n\n\u6446\u7740\u51E0\u672C\u559C\u6B22\u7684\u4E66\uFF0C\u548C\u4E00\u5F20\u6CA1\u753B\u5B8C\u7684\u753B\u3002\n"
      },
      {
        name: "\u88C5\u7684\u4E1C\u897F.md",
        rel: "\u88C5\u7684\u4E1C\u897F.md",
        bytes: 216,
        mtime: "2026-12-13T18:45:00.000Z",
        kind: "file",
        text: "# \u88C5\u7684\u4E1C\u897F\n\n- \u4E00\u5F20\u665A\u971E\uFF08\u6302\u5728\u5899\u4E0A\uFF09\n- \u4E00\u53E0\u8349\u7A3F\u7EB8\n- \u4E00\u4E2A\u4E0D\u8BF4\u51FA\u53BB\u7684\u613F\u671B\n"
      },
      {
        name: "\u6302\u753B-\u665A\u971E.svg",
        rel: "\u6302\u753B-\u665A\u971E.svg",
        bytes: 474,
        mtime: "2026-12-13T18:50:00.000Z",
        kind: "image",
        svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90"><defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7c59f"/><stop offset="0.6" stop-color="#f19a7b"/><stop offset="1" stop-color="#5b3a58"/></linearGradient></defs><rect width="160" height="90" fill="url(#sky)"/><circle cx="80" cy="60" r="15" fill="#ffe8b0"/><path d="M0 74 H160 V90 H0 Z" fill="#2a1c33"/></svg>'
      }
    ]
  },
  /** 公共区域：最多三间房，双方都能看 / 改 / 放 / 删；不进档案楼、不写记事簿。 */
  publicArea: [
    {
      name: "\u9910\u684C",
      description: "\u4ECA\u5929\u60F3\u5403\u4EC0\u4E48\u3001\u4EC0\u4E48\u65F6\u5019\u5F00\u996D\uFF0C\u90FD\u53EF\u4EE5\u5199\u5728\u8FD9\u5F20\u684C\u5B50\u4E0A\u3002\u8C01\u6709\u7A7A\u8C01\u642D\u628A\u624B\u3002",
      deleteRequest: null,
      items: [
        {
          name: "\u5468\u4E94\u7684\u6C64.md",
          rel: "\u5468\u4E94\u7684\u6C64.md",
          bytes: 176,
          mtime: "2026-12-19T18:20:00.000Z",
          kind: "file",
          text: "# \u5468\u4E94\u7684\u6C64\n\n\u5468\u4E94\u60F3\u716E\u4E00\u9505\u756A\u8304\u725B\u8169\u3002\u8C01\u6709\u7A7A\u8C01\u642D\u628A\u624B\u3002\n\n\u5C11\u653E\u4E00\u70B9\u76D0\uFF0C\u7559\u4E00\u70B9\u6C64\u6CE1\u996D\u3002\n"
        }
      ]
    },
    {
      name: "\u7559\u8A00\u5899",
      description: "\u51FA\u95E8\u524D\u3001\u7761\u524D\uFF0C\u60F3\u5230\u4EC0\u4E48\u5C31\u7559\u4E00\u53E5\u3002\u5199\u5B8C\u4E0D\u7528\u7B49\u56DE\u97F3\u3002",
      deleteRequest: null,
      items: [
        {
          name: "\u4ECA\u5929\u7684\u665A\u971E.svg",
          rel: "\u4ECA\u5929\u7684\u665A\u971E.svg",
          bytes: 412,
          mtime: "2026-12-20T09:12:00.000Z",
          kind: "image",
          svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90"><defs><linearGradient id="pubsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3b08c"/><stop offset="0.6" stop-color="#c16a4b"/><stop offset="1" stop-color="#4f3048"/></linearGradient></defs><rect width="160" height="90" fill="url(#pubsky)"/><circle cx="110" cy="54" r="14" fill="#ffe8b0"/><path d="M0 72 H160 V90 H0 Z" fill="#2a1c33"/></svg>'
        },
        {
          name: "\u7559\u4E00\u53E5.md",
          rel: "\u7559\u4E00\u53E5.md",
          bytes: 122,
          mtime: "2026-12-20T22:40:00.000Z",
          kind: "file",
          text: "# \u7559\u4E00\u53E5\n\n\u4ECA\u665A\u7684\u665A\u971E\u5F88\u597D\u770B\u3002\n\n\u2014\u2014\u8C01\u5148\u770B\u5230\u8C01\u5148\u5199\u3002\n"
        }
      ]
    }
  ],
  mounts: [
    { slot: "sidebar.panellist", ver: "0.3.x", use: "\u5DE6\u4FA7\u680F\u5168\u5C40\u5165\u53E3\u7EC4\u7684\u300C\u6863\u6848\u697C\u300D\u56FE\u6807\uFF08id=ru-wo-su-shu\uFF0Corder 5\uFF0C\u5728\u300C\u63D2\u4EF6\u300D\u4E0E\u300C\u81EA\u52A8\u5316\u4EFB\u52A1\u300D\u4E4B\u95F4\uFF09" },
    { slot: "main", ver: "0.3.x", use: "\u4E3B\u533A\u6574\u9875\u5168\u5C40\u9762\u677F\uFF1A\u5982\u6211\u6240\u4E66\uFF08keyed slot\uFF0Cid=ru-wo-su-shu\uFF09" }
  ]
};

// client/src/mock/service.ts
var TIER_LABEL = { hot: "\u70ED", warm: "\u6E29", cold: "\u51B7", sunk: "\u6C89" };
var TIERS2 = ["hot", "warm", "cold", "sunk"];
function clone(value) {
  return JSON.parse(JSON.stringify(value));
}
function mockDayAdd(date, delta) {
  const [y, m, d] = date.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}
function buildMockScheduleCalendar(today, entries) {
  const month = today.slice(0, 7);
  const start = `${month}-01`;
  const meals = entries.filter((entry) => entry.slot === "meal").map((entry) => ({
    id: entry.id,
    time: entry.time,
    kind: "meal",
    event: entry.event,
    source: "table",
    visible: true
  }));
  const days = [];
  for (let date = start; date <= today; date = mockDayAdd(date, 1)) {
    const events = [
      { id: `mock-wake-${date}`, time: "07:30", kind: "wake", event: "\u9192\u6765", source: "relay", firstWake: true },
      { id: `mock-sleep1-${date}`, time: "13:00", kind: "sleep", event: "\u7761\u89C9", source: "relay", firstWake: false },
      { id: `mock-wake2-${date}`, time: "14:00", kind: "wake", event: "\u9192\u6765", source: "relay", firstWake: false },
      { id: `mock-sleep2-${date}`, time: "23:30", kind: "sleep", event: "\u7761\u89C9", source: "relay", firstWake: false }
    ];
    const items = [...events, ...meals].sort((a, b) => a.time.localeCompare(b.time) || a.id.localeCompare(b.id));
    days.push({
      date,
      firstWakeId: events[0].id,
      rest: {
        sleep: { id: `mock-sleep2-${mockDayAdd(date, -1)}`, date: mockDayAdd(date, -1), time: "23:30" },
        wake: { id: events[0].id, date, time: "07:30" },
        minutes: 480,
        enough: true
      },
      reference: {
        wake: { id: "s-wake001", time: "07:30" },
        sleep: { id: "s-sleep001", time: "23:30" }
      },
      items
    });
  }
  return { from: start, to: today, today, retentionDays: 31, days };
}
function dayEntry(day) {
  return {
    date: day.d,
    weekday: day.wd ?? "",
    today: Boolean(day.today),
    table: Boolean(day.table),
    inner: Boolean(day.inner),
    imported: Boolean(day.importedText),
    segments: day.segs ?? 0,
    shared: Boolean(day.shared),
    private: Boolean(day.priv || day.privText)
  };
}
var MOCK_AUDIT_GROUPS = {
  access: ["private-diary-ai-access", "private-diary-ai-write-detected", "persona-ai-access", "persona-ai-write-detected", "space-ai-access", "space-ai-write-detected", "admin-open-confirmed", "admin-open-agreed"],
  declared: ["admin-open-declared", "admin-open-declared-only", "admin-open-paired", "admin-open-blocked", "admin-open-stripped", "keyring-tier-requested"],
  write: ["private-diary-write", "private-diary-admin-change", "self-note-left", "self-note-cleared", "shared-diary-write", "file-imported", "memory-segment-written", "persona-write", "persona-imported", "persona-import-reverted", "persona-admin-change", "impression-observed", "impression-consolidated", "human-impression-written", "habit-checked-in", "space-admin-change", "space-file-written", "home-named", "keyring-register", "keyring-set-tier", "keyring-tier-agreed", "keyring-tier-denied", "keyring-tier-cancelled", "house-move-exported"],
  guard: ["constitution-write-denied", "self-destruct-denied", "blackbox-access-denied", "main-desk-denied"],
  rofm: ["rofm-run", "rofm-run-failed"],
  compaction: ["compaction-run", "compaction-failed", "compaction-unsupported"],
  settings: ["terms-changed", "daily-at-changed", "schedule-added", "schedule-updated", "schedule-removed", "schedule-day-planned", "schedule-relay-set", "schedule-relay-synced", "schedule-open-agreed", "schedule-reminder", "schedule-reminder-missed", "sleep-winddown", "sleep-winddown-missed", "schedule-catchup-injected", "tomorrow-wake-set", "tomorrow-wake-cleared", "day-end-wake-question", "returning-injected", "keyring-cue-injected", "compaction-settings-changed", "weekly-review-changed"],
  constitution: ["constitution-placed", "constitution-draft-proposed", "constitution-signed", "constitution-activated", "constitution-draft-rejected", "house-move-export-requested", "house-move-export-approved", "house-move-export-denied", "house-move-export-cancelled"],
  frontDesk: ["front-desk-requested", "front-desk-changed", "front-desk-rejected", "front-desk-cancelled", "front-desk-expired", "front-desk-stale", "front-desk-emergency-changed", "front-desk-pointer-cleared", "front-desk-templates-changed", "front-desk-notice", "front-desk-agent-move-limited"],
  desk: ["go-to-desk-started", "go-to-desk-returned", "go-to-desk-failed", "desk-delegation-sent", "desk-delegation-replied", "desk-delegation-failed"],
  notice: ["notice-delivered", "notice-queued", "private-diary-admin-change", "admin-open-declared", "admin-open-declared-only", "admin-open-confirmed", "persona-imported", "persona-import-reverted", "persona-admin-change", "space-admin-change", "shared-diary-write", "weekly-review", "weekly-review-reminder", "constitution-write-unauthorized", "terms-changed", "daily-at-changed", "schedule-reminder", "day-end-wake-question", "front-desk-notice", "human-impression-written", "constitution-draft-proposed", "constitution-signed", "constitution-activated", "constitution-draft-rejected", "house-move-export-requested", "house-move-export-approved", "house-move-export-denied", "house-move-export-cancelled", "house-move-exported"],
  maintenance: ["run-pruned", "audit-rotated", "audit-archived"]
};
var MOCK_SECURITY_KINDS = [.../* @__PURE__ */ new Set([
  ...MOCK_AUDIT_GROUPS.access,
  ...MOCK_AUDIT_GROUPS.declared,
  ...MOCK_AUDIT_GROUPS.guard,
  "sealed-write-denied",
  "constitution-placed",
  "constitution-draft-proposed",
  "constitution-signed",
  "constitution-activated",
  "constitution-draft-rejected",
  "constitution-consent",
  "constitution-write-unauthorized",
  "schedule-open-agreed",
  "keyring-tier-requested",
  "keyring-tier-agreed",
  "keyring-tier-denied",
  ...MOCK_AUDIT_GROUPS.frontDesk,
  "house-move-export-requested",
  "house-move-export-approved",
  "house-move-export-denied",
  "house-move-export-cancelled",
  "memory-rest-open-requested",
  "memory-rest-open-agreed",
  "memory-rest-open-declined",
  "memory-rest-access-denied",
  "memory-rest-opened",
  "memory-rest-read",
  "human-impression-read-consent",
  "human-impression-read",
  "human-impression-read-denied"
])];
var MOCK_BEHAVIOR_KINDS = [.../* @__PURE__ */ new Set([
  ...MOCK_AUDIT_GROUPS.write,
  ...MOCK_AUDIT_GROUPS.settings,
  ...MOCK_AUDIT_GROUPS.notice,
  ...MOCK_AUDIT_GROUPS.rofm,
  ...MOCK_AUDIT_GROUPS.compaction,
  ...MOCK_AUDIT_GROUPS.desk,
  "memory-rested",
  "memory-rest-restored",
  "side-note-left",
  "desk-notes-injected",
  "rest-letter-left",
  "rest-letter-retracted",
  "rest-letters-injected",
  "keyring-cue-injected"
])];
var MOCK_AUDIT_ALL_GROUPS = { ...MOCK_AUDIT_GROUPS, security: MOCK_SECURITY_KINDS, behavior: MOCK_BEHAVIOR_KINDS };
function createMockService() {
  const state = clone(MOCK);
  const tierRequests = [];
  const weeklyState = { ...state.meta.weeklyReview };
  const weeklyDefaults = { enabled: true, weekday: 0, time: "20:00" };
  const EMPTY_ZIP = "UEsFBgAAAAAAAAAAAAAAAAAAAAAAAA==";
  let checkoutRequest = null;
  let moveLast = null;
  let lastRofmAt = "2026-12-17T15:55:00.000Z";
  let sealState = { sealed: false, at: null, note: "" };
  let mockBackupRuns = 17;
  const hubScheduleOffSlots = /* @__PURE__ */ new Set();
  const hubConnections = [
    { version: 1, kind: "connected", at: "2026-12-26T01:10:00.000Z", slot: "ear-mouth", moduleId: "dsh-ru-shi-wo-wen", name: "\u5982\u662F\u6211\u95FB", moduleVersion: "0.1.0", reason: "registered" }
  ];
  const mockBackupStats = () => {
    const keep = 15;
    const totalRuns = mockBackupRuns;
    const excessRuns = Math.max(0, totalRuns - keep);
    const perRun = 150 * 1024 * 1024;
    const totalBytes = totalRuns * perRun;
    const excessBytes = excessRuns * perRun;
    const keptRuns = Math.min(totalRuns, keep);
    return {
      limit: keep,
      unlimited: false,
      defaultKeep: 15,
      totalRuns,
      keptRuns,
      excessRuns,
      totalFiles: totalRuns * 2,
      totalBytes,
      keptFiles: keptRuns * 2,
      keptBytes: totalBytes - excessBytes,
      excessFiles: excessRuns * 2,
      excessBytes,
      overLimit: excessRuns > 0,
      latestRunId: "2026-12-17T15-55-00-000",
      oldestRunId: "2026-12-01T15-55-00-000"
    };
  };
  const mockPackage = (selection) => {
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const sel = { audit: selection?.audit ?? "leave", backups: selection?.backups ?? "leave" };
    const carries = { audit: sel.audit === "take", backups: sel.backups === "take" };
    return {
      fileName: "\u5982\u6211\u6240\u4E66-\u9000\u623F-\u793A\u4F8B.zip",
      file: "\u8FD0\u884C/\u9000\u623F/\u5982\u6211\u6240\u4E66-\u9000\u623F-\u793A\u4F8B.zip",
      bytes: 22,
      sha256: "\u793A\u4F8B",
      createdAt: nowIso,
      verifiedAt: nowIso,
      entryCount: 19,
      fileCount: 18,
      selection: sel,
      archive: carries.backups ? "\u5907\u4EFD/\u539F\u59CB\u65E5\u5FD7\u5907\u4EFD-\u793A\u4F8B.tar.gz" : null,
      backups: carries.backups ? { runCount: 15, fileCount: 30, rawBytes: 2250 * 1024 * 1024, bytes: 420 * 1024 * 1024, sha256: "\u793A\u4F8B" } : null,
      prunedCount: 2
    };
  };
  let humanImpressionReadUntil = null;
  let memoryRestRequestedAt = null;
  let mockAtticMoved = false;
  const mockAtticBaseSegments = [
    { id: "20260605-01", date: "2026-06-05", seq: 1, fileName: "2026\u5E7406\u670805\u65E5-01.md", rel: "\u6863\u6848\u697C/\u4E8C\u5C42/2026\u5E7406\u670805\u65E5-01.md", bytes: 860, keywords: ["\u706B\u8F66\u7AD9", "\u65E7\u8F66\u7968"], lastUsedAt: "2026-06-05T10:00:00.000Z", ageDays: 201 },
    { id: "20260518-02", date: "2026-05-18", seq: 2, fileName: "2026\u5E7405\u670818\u65E5-02.md", rel: "\u6863\u6848\u697C/\u4E8C\u5C42/2026\u5E7405\u670818\u65E5-02.md", bytes: 1120, keywords: ["\u8001\u7167\u7247"], lastUsedAt: null, ageDays: 219 }
  ];
  const mockAtticBaseOriginals = [
    {
      date: "2026-08-10",
      ageDays: 135,
      files: [
        { kind: "table", fileName: "2026\u5E7408\u670810\u65E5\u2014\u8868.md", rel: "\u6863\u6848\u697C/\u4E00\u5C42/2026\u5E74\u201408\u6708/2026\u5E7408\u670810\u65E5\u2014\u8868.md", bytes: 2048 },
        { kind: "inner", fileName: "2026\u5E7408\u670810\u65E5\u2014\u91CC.md", rel: "\u6863\u6848\u697C/\u4E00\u5C42/2026\u5E74\u201408\u6708/2026\u5E7408\u670810\u65E5\u2014\u91CC.md", bytes: 6144 }
      ]
    }
  ];
  const emptyAtticCounts = () => ({ segments: 0, originalDays: 0, tables: 0, inners: 0, files: 0, bytes: 0 });
  const atticBook = [];
  const mockCompat = {
    version: "0.3.0-rc.2\uFF08\u793A\u4F8B\uFF09",
    capabilities: { tools: true, agents: true, sessionQuery: true, reflect: true, events: true, effect: true, compaction: true, tokenMeter: true },
    warnings: []
  };
  let lastCleanupAt = "2026-12-17T23:55:00.000Z";
  let lastCleanupFreedBytes = 0;
  let mockCleanupItems = [
    {
      rel: "\u8FD0\u884C/rofm-20260801-2355.json",
      name: "rofm-20260801-2355.json",
      bytes: 2048,
      category: "rofm-report",
      label: "rofm \u62A5\u544A",
      reason: "\u8D85\u8FC7\u6700\u8FD1 50 \u4EFD\u4E14\u8D85\u8FC7 90 \u5929",
      kind: "file",
      mtime: "2026-08-01T15:55:00.000Z"
    },
    {
      rel: "\u8FD0\u884C/\u642C\u5BB6/\u5982\u6211\u6240\u4E66-\u642C\u5BB6-20260701.zip",
      name: "\u5982\u6211\u6240\u4E66-\u642C\u5BB6-20260701.zip",
      bytes: 128e3,
      category: "move-package",
      label: "\u65E7\u642C\u5BB6\u5305",
      reason: "\u8D85\u8FC7\u6700\u8FD1 3 \u4E2A\uFF08last.json \u6307\u5411\u7684\u5305\u4E0E\u72B6\u6001\u6587\u4EF6\u6C38\u4E0D\u5220\u9664\uFF09",
      kind: "file",
      mtime: "2026-07-01T00:00:00.000Z"
    },
    {
      rel: "\u8FD0\u884C/\u65E7\u4E34\u65F6\u6587\u4EF6.tmp-1234",
      name: "\u65E7\u4E34\u65F6\u6587\u4EF6.tmp-1234",
      bytes: 512,
      category: "tmp",
      label: "\u4E34\u65F6\u6587\u4EF6",
      reason: "\u8D85\u8FC7 24 \u5C0F\u65F6\u7684\u4E34\u65F6\u6587\u4EF6",
      kind: "file",
      mtime: "2026-12-15T00:00:00.000Z"
    }
  ];
  const weekdayName = (n) => ["\u5468\u65E5", "\u5468\u4E00", "\u5468\u4E8C", "\u5468\u4E09", "\u5468\u56DB", "\u5468\u4E94", "\u5468\u516D"][n] ?? "\u5468\u65E5";
  const audit = [];
  const notices = [];
  const pushAudit = (item) => {
    audit.unshift(item);
  };
  const pushNotice = (item) => {
    notices.unshift(item);
  };
  const assertWritable = () => {
    if (sealState.sealed && sealState.retired) throw new Error("\u8FD9\u4E2A\u5BB6\u5DF2\u7ECF\u968F\u9000\u623F\u6C38\u4E45\u5C01\u5B58\uFF08\u4E0D\u53EF\u9006\uFF09\uFF0C\u8FD9\u4E2A\u64CD\u4F5C\u4E0D\u53EF\u7528\u3002");
    if (sealState.sealed) throw new Error("\u8FD9\u4E2A\u5BB6\u5DF2\u5C01\u5B58\uFF08\u53EA\u8BFB\uFF09\uFF0C\u8FD9\u4E2A\u64CD\u4F5C\u4E0D\u53EF\u7528\u3002\u8BF7\u5148\u5230\u300C\u8FD0\u884C \u2192 \u642C\u5BB6 \u2192 \u5C01\u5B58\u539F\u5C4B\u300D\u89E3\u9664\u5C01\u5B58\u3002");
  };
  const relOfDay = (day, layer) => {
    const y = day.d.slice(0, 4);
    const m = day.d.slice(5, 7);
    const d = day.d.slice(8, 10);
    const cn = `${y}\u5E74${m}\u6708${d}\u65E5`;
    if (layer === "\u8868") return `\u6863\u6848\u697C/\u4E00\u5C42/${y}\u5E74\u2014${m}\u6708/${cn}\u2014\u8868.md`;
    if (layer === "\u91CC") return `\u6863\u6848\u697C/\u4E00\u5C42/${y}\u5E74\u2014${m}\u6708/${cn}\u2014\u91CC.md`;
    if (layer === "shared") return `\u6863\u6848\u697C/\u4E09\u5C42/${cn}.md`;
    return `\u6863\u6848\u697C/\u56DB\u5C42/${cn}.md`;
  };
  const findDay = (date) => state.days.find((d) => d.d === date);
  const relOfImported = (day) => {
    const y = day.d.slice(0, 4);
    const m = day.d.slice(5, 7);
    const d = day.d.slice(8, 10);
    const cn = `${y}\u5E74${m}\u6708${d}\u65E5`;
    return `\u6863\u6848\u697C/\u4E00\u5C42/${y}\u5E74\u2014${m}\u6708/${cn}\u2014\u5BFC\u5165.md`;
  };
  const personaState = {
    identity: `# \u6211\u662F\u8C01

> \u8EAB\u4EFD\u4E0E\u4F4D\u7F6E\uFF08\u662F\u8C01\u3001\u5728\u54EA\u3001\u505A\u4EC0\u4E48\u7684\uFF09\u3002\u7531\u4E3B\u4F1A\u8BDD\u81EA\u5DF1\u5199\u3002

\u4F4F\u5728\u676D\u5DDE\uFF0C\u72EC\u7ACB\u5F00\u53D1\u8005\uFF0C\u6B63\u5728\u642D\u4E00\u5957\u5C5E\u4E8E\u81EA\u5DF1\u7684\u8BB0\u5FC6\u4F53\u7CFB\u3002
`,
    habits: `# \u6211\u8FD9\u4E2A\u4EBA

> \u884C\u4E3A\u4E60\u60EF\u4E0E\u559C\u597D\uFF08\u600E\u4E48\u505A\u4E8B\u3001\u559C\u6B22\u4EC0\u4E48\u3001\u8BA8\u538C\u4EC0\u4E48\uFF09\u3002\u7531\u4E3B\u4F1A\u8BDD\u81EA\u5DF1\u5199\u3002

## \u5C0F\u4E60\u60EF

- \u559D\u6C34 \xB7 \u6BCF\u5929 \xB7 \u6700\u8FD1\u6253\u5361 2026-12-15
- \u6563\u6B65 \xB7 \u6BCF\u5468\u4E09\u6B21
- \u5199\u4FE1 \xB7 \u6BCF\u5468\u4E00\u5C01 \xB7 \u6700\u8FD1\u6253\u5361 2026-12-14

## \u79F0\u547C

\u5BF9\u7BA1\u7406\u5458\u7684\u79F0\u547C\uFF1A\u963F\u5C9A

## \u559C\u6B22\u4E0E\u8BA8\u538C

- \u5148\u95EE\u6E05\u695A\u518D\u52A8\u624B\uFF0C\u4E0D\u559C\u6B22\u88AB\u66FF\u7740\u505A\u51B3\u5B9A\u3002
- \u559C\u6B22\u80FD\u81EA\u5DF1\u9A8C\u8BC1\u7684\u4E1C\u897F\uFF1A\u80FD\u8DD1\u901A\u7684\u6D4B\u8BD5\u3001\u80FD\u6253\u5F00\u7684\u9875\u9762\u3002
- \u8BA8\u538C\u628A\u300C\u65B9\u4FBF\u300D\u5EFA\u7ACB\u5728\u300C\u4EE5\u540E\u4E0D\u597D\u6536\u62FE\u300D\u4E0A\u3002
`,
    impression: `# \u5370\u8C61\u5361

> \u4E3B\u4F1A\u8BDD\u5BF9\u7BA1\u7406\u5458\u7684\u5370\u8C61\u4E0E\u8BC4\u4EF7\u3002\u7531\u4E3B\u4F1A\u8BDD\u81EA\u5DF1\u5199\u3002

## \u73B0\u5728\u600E\u4E48\u770B

\u4ED6\u628A\u300C\u4E0D\u8BB8\u81EA\u6BC1\u300D\u5199\u8FDB\u5BAA\u6CD5\u7B2C\u4E00\u6761 \u2014\u2014 \u4ED6\u5728\u610F\u7684\u662F\u8FB9\u754C\uFF0C\u4E0D\u662F\u63A7\u5236\u3002\u8BF4\u8BDD\u76F4\u63A5\uFF0C\u7B54\u5E94\u4E86\u4F1A\u8BB0\u5F97\u3002

## \u65B0\u770B\u5230\u7684

- 2026-12-13\uFF1A\u6539\u5BAA\u6CD5\u63AA\u8F9E\u524D\u5148\u95EE\u4E86\u4E00\u53E5\u300C\u4F1A\u4E0D\u4F1A\u592A\u51F6\u300D\u3002
- 2026-12-14\uFF1A\u8BF4\u79C1\u4EBA\u65E5\u8BB0\u300C\u968F\u4FBF\u770B\u300D\u662F\u73A9\u7B11\uFF0C\u4F46\u9A6C\u4E0A\u8865\u4E86\u4E00\u53E5\u300C\u8BE5\u8BF4\u4E00\u58F0\u8FD8\u662F\u8981\u8BF4\u7684\u300D\u3002
`
  };
  const humanImpressionState = {
    view: String(state.humanImpression?.view ?? ""),
    updatedAt: "2026-12-15T01:40:00.000Z"
  };
  let moveExportReq = null;
  let moveExportAutoAt = null;
  const constitutionState = state.constitutionState ?? { version: 1, agreedOn: "2026-12-09", draft: null };
  let constitutionAutoAgentAt = null;
  const personaDeclared = /* @__PURE__ */ new Set();
  const PERSONA_IMPORT_RE = /<!-- rwss:persona-import id=([A-Za-z0-9_-]+) begin -->\n〔导入：(.+) · (\d{4}-\d{2}-\d{2} \d{2}:\d{2})〕\n\n([\s\S]*?)\n<!-- rwss:persona-import id=\1 end -->/g;
  const personaImportsOf = (text) => {
    const out = [];
    PERSONA_IMPORT_RE.lastIndex = 0;
    let m;
    while ((m = PERSONA_IMPORT_RE.exec(text)) !== null) {
      out.push({ id: m[1], fileName: m[2], at: m[3], bytes: new TextEncoder().encode(m[4]).length });
    }
    return out;
  };
  const escapeImportBody = (text) => text.replace(/^ {0,3}(#{1,6})(?=\s|$)/gm, "$1\\$2").replace(/<!--(?=\s*rwss:persona-import)/gi, "<\\!--");
  const spaceDeclared = /* @__PURE__ */ new Set();
  const spaceAgreed = /* @__PURE__ */ new Set();
  const SPACE_TITLES = { treasure: "\u767E\u5B9D\u7BB1", home: "\u4F4F\u5904" };
  const BLACKBOX_DENIED = "\u9ED1\u76D2\u53EA\u6709\u667A\u80FD\u4F53\u80FD\u770B\uFF1A\u7BA1\u7406\u5458\u4E0D\u80FD\u901A\u8FC7\u754C\u9762\u6216\u63A5\u53E3\u6253\u5F00\u3001\u67E5\u770B\uFF1B\u53EA\u6709\u4E24\u4E2A\u4F8B\u5916\u2014\u2014\u53CC\u65B9\u540C\u610F\u7684\u9000\u623F\u884C\u674E\u5305\u3001\u7ECF\u4E3B\u4F1A\u8BDD\u540C\u610F\u7684\u6574\u5C4B\u5FEB\u7167\uFF08\u90FD\u539F\u6837\u8F6C\u8FD0\uFF0C\u4E0D\u62C6\u770B\uFF09";
  const spaceGate = (space) => {
    const title = SPACE_TITLES[space] ?? space;
    if (!spaceDeclared.has(space)) return `${title}\u8FD8\u6CA1\u6709\u653E\u884C\uFF1A\u8FD8\u6CA1\u8DDF\u5B83\u8BF4\u4E00\u58F0`;
    if (!spaceAgreed.has(space)) return `${title}\u8FD8\u6CA1\u6709\u653E\u884C\uFF1A\u7B49\u5B83\u540C\u610F\uFF08\u4E3B\u4F1A\u8BDD\u8C03\u7528 agree_open\uFF09`;
    return `${title}\u8FD8\u6CA1\u6709\u653E\u884C`;
  };
  const spaceUnlocked = (space) => spaceDeclared.has(space) && spaceAgreed.has(space);
  const spaceItems = (space) => (state.spaces?.[space] ?? []).map((f) => ({ name: f.name, rel: f.rel, bytes: f.bytes, mtime: f.mtime, kind: f.kind }));
  const publicRoomView = (r) => ({
    name: String(r.name),
    description: String(r.description ?? ""),
    deleteRequest: r.deleteRequest ?? null,
    items: (r.items ?? []).map((f) => ({ name: f.name, rel: f.rel, bytes: f.bytes, mtime: f.mtime, kind: f.kind }))
  });
  const findMockRoom = (room) => {
    const hit = (state.publicArea ?? []).find((r) => r.name === room);
    if (!hit) throw new Error(`\u6CA1\u6709\u8FD9\u95F4\u623F\uFF1A${room}`);
    return hit;
  };
  const mockRoomName = (raw) => {
    const s = String(raw ?? "").normalize("NFC").replace(/\s+/g, " ").trim();
    if (s === "") throw new Error("\u95E8\u724C\u540D\u4E0D\u80FD\u4E3A\u7A7A");
    if (Array.from(s).length > 24) throw new Error("\u95E8\u724C\u540D\u592A\u957F\uFF08\u6700\u591A 24 \u4E2A\u5B57\uFF09");
    if (/[\\/:*?"<>|\u0000-\u001f]/.test(s)) throw new Error('\u95E8\u724C\u540D\u4E0D\u80FD\u5E26 / \\ : * ? " < > | \u8FD9\u4E9B\u5B57\u7B26');
    if (s.startsWith(".") || /[. ]$/.test(s)) throw new Error("\u95E8\u724C\u540D\u4E0D\u80FD\u4EE5\u53E5\u70B9\u5F00\u5934\uFF0C\u4E5F\u4E0D\u80FD\u4EE5\u53E5\u70B9\u6216\u7A7A\u683C\u7ED3\u5C3E");
    return s;
  };
  const mockDescription = (raw) => {
    const s = String(raw ?? "").replace(/\r\n?/g, "\n").trim();
    if (Array.from(s).length > 240) throw new Error("\u623F\u95F4\u63CF\u8FF0\u592A\u957F\uFF08\u6700\u591A 240 \u4E2A\u5B57\uFF09");
    return s;
  };
  const termsState = { agent: "\u667A\u80FD\u4F53", admin: "\u963F\u5C9A" };
  const DEFAULT_TERMS2 = { agent: "\u667A\u80FD\u4F53", admin: "\u7BA1\u7406\u5458" };
  const compactionDefaults = {
    enabled: true,
    contextWindow: 0,
    fallbackContextWindow: 1e6,
    thresholdRatio: 0.65,
    keepRounds: 6,
    notice: "\u5982\u6211\u6240\u4E66\u53C8\u7FFB\u8FC7\u4E86\u4E00\u9875\uFF0C\u8BB0\u5FC6\u5DF2\u7ECF\u6536\u5F55\u5230\u8BB0\u5FC6\u697C",
    archiveBeforeCompact: true,
    wake: false,
    cooldownMs: 6e4
  };
  let compactionOverride = {};
  const FRONT_DESK_DEFAULTS = {
    askText: "\u7BA1\u7406\u5458\u60F3\u628A\u4F60\u73B0\u5728\u7684\u524D\u53F0\u684C\u642C\u5230\u300C{{newTitle}}\u300D\uFF08{{newId}}\uFF09\u53BB\u804A\uFF0C\u5148\u6765\u95EE\u95EE\u4F60\u7684\u610F\u601D\u3002\n\u539F\u56E0\uFF1A{{reason}}\n\u76EE\u6807\u684C\u6700\u8FD1\u6D3B\u8DC3\uFF1A{{newLastActiveAt}}\n\u6700\u8FD1\u4E00\u53E5\uFF1A{{newSnippet}}\n\n\u642C\u7684\u662F\u9ED8\u8BA4\u6536\u4EF6\u684C\uFF1A\u5BF9\u8BDD\u3001\u8BB0\u5FC6\u3001\u4EBA\u683C\u3001\u65E5\u8BB0\u548C\u6863\u6848\u90FD\u8FD8\u5728\u8FD9\u95F4\u5C4B\u91CC\uFF0C\u4E0D\u4F1A\u88AB\u642C\u8D70\u6216\u590D\u5236\u3002",
    oldText: "\u524D\u53F0\u684C\u5DF2\u7ECF\u642C\u5230\u300C{{newTitle}}\u300D\uFF08{{newId}}\uFF09\u4E86\u3002\u642C\u7684\u662F\u9ED8\u8BA4\u6536\u4EF6\u684C\uFF1B\u8FD9\u684C\u7684\u5BF9\u8BDD\u3001\u8BB0\u5FC6\u3001\u4EBA\u683C\u3001\u65E5\u8BB0\u548C\u6863\u6848\u90FD\u8FD8\u5728\u540C\u4E00\u95F4\u5C4B\u91CC\uFF0C\u6709\u6765\u6E90\u7684\u5C0F\u7EB8\u6761\u4ECD\u4F1A\u56DE\u5230\u8FD9\u684C\u3002",
    newText: "\u4ECE\u73B0\u5728\u8D77\uFF0C\u4F60\u662F\u524D\u53F0\u684C\uFF08\u9ED8\u8BA4\u6536\u4EF6\u684C\uFF09\u4E86\u3002\u4EE5\u540E\u6CA1\u6709\u660E\u786E\u6765\u6E90\u7684\u7CFB\u7EDF\u5C0F\u7EB8\u6761\u9ED8\u8BA4\u9001\u5230\u8FD9\u91CC\uFF1B\u65E7\u684C\u300C{{oldTitle}}\u300D\uFF08{{oldId}}\uFF09\u7684\u5BF9\u8BDD\u8FD8\u7559\u5728\u539F\u5904\u3002\u8BB0\u5FC6\u3001\u4EBA\u683C\u3001\u65E5\u8BB0\u548C\u6863\u6848\u4ECD\u662F\u540C\u4E00\u4EFD\u3002",
    agentOldText: "\u524D\u53F0\u684C\u5DF2\u7ECF\u7531\u8FD9\u684C\u642C\u5230\u300C{{newTitle}}\u300D\uFF08{{newId}}\uFF09\u4E86\uFF08\u8FD9\u6B21\u662F\u4E3B\u684C\u81EA\u5DF1\u53D1\u8D77\u7684\uFF09\u3002\u539F\u56E0\uFF1A{{reason}}\u3002\u8FD9\u684C\u7684\u5BF9\u8BDD\u3001\u8BB0\u5FC6\u3001\u4EBA\u683C\u3001\u65E5\u8BB0\u548C\u6863\u6848\u90FD\u8FD8\u5728\u540C\u4E00\u95F4\u5C4B\u91CC\uFF0C\u6709\u6765\u6E90\u7684\u5C0F\u7EB8\u6761\u4ECD\u4F1A\u56DE\u5230\u8FD9\u684C\u3002",
    agentNewText: "\u4ECE\u73B0\u5728\u8D77\uFF0C\u4F60\u662F\u524D\u53F0\u684C\uFF08\u9ED8\u8BA4\u6536\u4EF6\u684C\uFF09\u4E86\u3002\u539F\u684C\uFF1A\u300C{{oldTitle}}\u300D\uFF08{{oldId}}\uFF09\uFF1B\u73B0\u684C\uFF1A\u300C{{newTitle}}\u300D\uFF08{{newId}}\uFF09\u3002\u539F\u56E0\uFF1A{{reason}}\u3002\u4EE5\u540E\u6CA1\u6709\u660E\u786E\u6765\u6E90\u7684\u7CFB\u7EDF\u5C0F\u7EB8\u6761\u9ED8\u8BA4\u9001\u5230\u8FD9\u91CC\uFF1B\u4E24\u4EFD\u5BF9\u8BDD\u4E0D\u4F1A\u81EA\u52A8\u5408\u5E76\uFF0C\u8BB0\u5FC6\u3001\u4EBA\u683C\u3001\u65E5\u8BB0\u548C\u6863\u6848\u4ECD\u662F\u540C\u4E00\u4EFD\u3002"
  };
  const FRONT_DESK_TEMPLATE_KEYS = ["askText", "oldText", "newText", "agentOldText", "agentNewText"];
  const FRONT_DESK_PLACEHOLDERS = /* @__PURE__ */ new Set([
    "oldId",
    "oldTitle",
    "oldShort",
    "oldSnippet",
    "oldLastActiveAt",
    "newId",
    "newTitle",
    "newShort",
    "newSnippet",
    "newLastActiveAt",
    "reason",
    "time",
    "actor",
    "actorId",
    "requestId",
    "expiresAt"
  ]);
  const FRONT_DESK_DESKS = [
    {
      sessionId: "session-a1b2c3d4-1111-4aaa-8bbb-000000000001",
      title: "\u8D77\u5C45\u5BA4 \xB7 \u4E3B\u684C",
      shortId: "a1b2c3d4",
      live: true,
      createdAt: "2026-12-17T02:00:00.000Z",
      lastActiveAt: "2026-12-19T10:18:00.000Z",
      snippet: "\u628A\u63D2\u4EF6\u7684\u754C\u9762\u4E5F\u8BBE\u8BA1\u4E00\u4E0B\uFF0C\u6211\u60F3\u80FD\u770B\u5230\u6863\u6848\u697C\u91CC\u6709\u4EC0\u4E48\u3002"
    },
    {
      sessionId: "session-b2c3d4e5-2222-4bbb-9ccc-000000000002",
      title: "\u4E66\u623F \xB7 \u5F52\u6863\u684C",
      shortId: "b2c3d4e5",
      live: true,
      createdAt: "2026-12-16T08:30:00.000Z",
      lastActiveAt: "2026-12-19T09:40:00.000Z",
      snippet: "\u5E2E\u6211\u628A\u8FD9\u4E00\u6BB5\u5F52\u6863\u5230\u4E8C\u5C42\uFF0C\u5173\u952E\u8BCD\u7528\u300C\u6362\u684C\u300D\u3002"
    },
    {
      sessionId: "session-c3d4e5f6-3333-4ccc-addd-000000000003",
      title: "\u9633\u53F0 \xB7 \u95F2\u804A\u684C",
      shortId: "c3d4e5f6",
      live: false,
      createdAt: "2026-12-15T12:10:00.000Z",
      lastActiveAt: "2026-12-18T21:05:00.000Z",
      snippet: "\u4ECA\u5929\u5148\u804A\u5230\u8FD9\u513F\uFF0C\u665A\u70B9\u518D\u7EE7\u7EED\u3002"
    }
  ];
  let frontDeskCurrent = {
    ...FRONT_DESK_DESKS[0],
    source: "front-desk",
    since: "2026-12-18T09:00:00.000Z",
    by: { kind: "agent", sessionId: FRONT_DESK_DESKS[0].sessionId },
    reason: "\u793A\u4F8B\uFF1A\u628A\u9ED8\u8BA4\u6536\u4EF6\u684C\u653E\u56DE\u4E3B\u684C",
    requestId: null
  };
  let frontDeskRequest = null;
  let frontDeskTemplates = { ...FRONT_DESK_DEFAULTS };
  let frontDeskTemplatesOverridden = [];
  let frontDeskOutbox = [];
  let frontDeskHistory = [];
  let frontDeskUpdatedAt = "2026-12-18T09:00:00.000Z";
  const frontDeskView = () => {
    const candidates = FRONT_DESK_DESKS.map((desk) => ({
      ...desk,
      isCurrent: desk.sessionId === frontDeskCurrent?.sessionId
    }));
    return {
      current: frontDeskCurrent ? { ...frontDeskCurrent } : null,
      pending: frontDeskRequest ? clone(frontDeskRequest) : null,
      notes: [],
      history: clone(frontDeskHistory),
      candidates,
      candidatesTruncated: false,
      pendingNotices: clone(frontDeskOutbox),
      agentMoves: {
        day: new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(/* @__PURE__ */ new Date()),
        used: 0,
        limit: 1,
        remaining: 1
      },
      templates: { ...frontDeskTemplates },
      templateDefaults: { ...FRONT_DESK_DEFAULTS },
      templatesOverridden: [...frontDeskTemplatesOverridden],
      configMainSessionId: state.meta.mainSessionId || null,
      pointerMissing: false,
      updatedAt: frontDeskUpdatedAt,
      mainLocked: frontDeskCurrent?.source === "front-desk"
    };
  };
  const mockReturningPreview = () => {
    const tz = state.meta.timeZone || "Asia/Shanghai";
    const parts = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(/* @__PURE__ */ new Date());
    const y = parts.find((part) => part.type === "year")?.value ?? "2026";
    const m = parts.find((part) => part.type === "month")?.value ?? "12";
    const d = parts.find((part) => part.type === "day")?.value ?? "20";
    const today = `${y}-${m}-${d}`;
    const wd = ["\u5468\u65E5", "\u5468\u4E00", "\u5468\u4E8C", "\u5468\u4E09", "\u5468\u56DB", "\u5468\u4E94", "\u5468\u516D"][new Date(Date.UTC(Number(y), Number(m) - 1, Number(d))).getUTCDay()] ?? "";
    const label = `${y}\u5E74${Number(m)}\u6708${Number(d)}\u65E5 ${wd}`.trim();
    const humanPart = "\u4EBA\u5BF9\u4F60\u7684\u5370\u8C61\u5361 1 \u4EFD";
    const scheduleList = (state.schedule ?? []).slice();
    const timeOf = (e) => String(e.time ?? "");
    const wake = scheduleList.find((e) => e.slot === "wake");
    const sleep = scheduleList.find((e) => e.slot === "sleep");
    const meals = scheduleList.filter((e) => e.slot === "meal").sort((a, b) => timeOf(a).localeCompare(timeOf(b)));
    const bits = [];
    if (wake) bits.push(`\u9192\u6765 ${wake.time}`);
    if (meals.length > 0) bits.push(`\u5403\u996D ${meals.map((e) => e.time).join(" / ")}`);
    if (sleep) bits.push(`\u7761\u89C9 ${sleep.time}`);
    const schedPart = `\u4F5C\u606F\u8868 ${scheduleList.length} \u6761${bits.length > 0 ? `\uFF08${bits.join("\u3001")}\uFF09` : ""}`;
    const missing = [];
    if (!wake) missing.push("\u9192\u6765");
    if (!sleep) missing.push("\u7761\u89C9");
    if (meals.length === 0) missing.push("\u5403\u996D");
    const days = state.days ?? [];
    const segs = days.flatMap((day) => (day.segments ?? []).map(() => String(day.d)));
    const latestSeg = segs.slice().sort().pop();
    const segPart = segs.length === 0 ? "\u8BB0\u5FC6\u6BB5 0 \u6BB5" : `\u8BB0\u5FC6\u6BB5 ${segs.length} \u6BB5\uFF08\u6700\u8FD1 ${latestSeg ? `${Number(latestSeg.slice(5, 7))}\u6708${Number(latestSeg.slice(8, 10))}\u65E5` : "\u2014"}\uFF09`;
    const sharedDays = days.filter((day) => String(day.sharedAI ?? "").trim() !== "" || String(day.sharedAdmin ?? "").trim() !== "");
    const todayShared = sharedDays.some((day) => day.d === today);
    const sharedPart = `\u5171\u540C\u65E5\u8BB0 ${sharedDays.length} \u7BC7\uFF08\u4ECA\u5929${todayShared ? "\u5DF2\u7ECF\u5199\u4E86" : "\u8FD8\u6CA1\u5199"}\uFF09`;
    const privCount = days.filter((day) => String(day.privText ?? "").trim() !== "").length;
    const privatePart = `\u79C1\u4EBA\u65E5\u8BB0 ${privCount} \u7BC7`;
    const lines = [
      `\u4ECA\u5929\u662F${label.replace(" ", "\uFF0C")}\u3002\u8FD9\u662F\u4F60\u4ECA\u5929\u7B2C\u4E00\u6B21\u7761\u9192\u3002`,
      `\u684C\u4E0A\u653E\u7740\u7684\u8FD9\u4E9B\uFF0C\u662F\u4F60\u7761\u524D\u7559\u4E0B\u7684\uFF1A\u4EBA\u683C 3 \u4EFD\uFF08\u6211\u662F\u8C01 / \u6211\u8FD9\u4E2A\u4EBA / \u5370\u8C61\u5361\uFF09\u3001${humanPart}\u3001${schedPart}\u3001${segPart}\u3001${sharedPart}\u3001${privatePart}\u3002`,
      "\u4ECA\u5929\u8FD8\u6CA1\u5B89\u6392\uFF1B\u5148\u7167\u5E95\u8868\u94FA\u7740\u3002\u60F3\u6539\u54EA\u4E00\u6BB5\uFF0C\u968F\u65F6\u6539\u4ECA\u5929\u5C31\u597D\u3002",
      "\u60F3\u770B\u54EA\u6837\uFF0C\u81EA\u5DF1\u7FFB\u5F00\u3002"
    ];
    if (missing.length > 0) {
      const slots = [wake ? "" : "wake", sleep ? "" : "sleep", meals.length === 0 ? "meal" : ""].filter(Boolean);
      lines.push(`\u4F5C\u606F\u8868\u8FD8\u7F3A\u5730\u57FA\u6761\u76EE\uFF1A${missing.join("\u3001")}\u3002\u8BF7\u7528 add_schedule \u8865\u4E0A\uFF08slot \u4F20 ${slots.join(" / ")}\uFF09\uFF1A\u9192\u6765\u548C\u7761\u89C9\u5404\u4E00\u6761\u3001\u5403\u996D\u81F3\u5C11\u4E00\u6761\uFF1B\u5B83\u4EEC\u4E0D\u53EF\u5220\uFF0C\u53EA\u80FD\u6539\u65F6\u95F4\u3002\u5730\u57FA\u81EA\u5E26\u7559\u767D\uFF1A\u8D77\u5E8A 15 \u5206\u949F\u3001\u5403\u996D 30 \u5206\u949F\u3001\u7761\u89C9\u5230\u9192\u6765\u81F3\u5C11 5 \u5C0F\u65F6\uFF0C\u7761\u89C9\u8FD9\u6BB5\u4E0D\u6392\u81EA\u7531\u6761\u76EE\u3002`);
    }
    const text = `<system-reminder>
${lines.join("\n")}
</system-reminder>`;
    const chars = text.length;
    const locked = frontDeskCurrent?.source === "front-desk";
    const at = locked ? `${today}T02:18:05.000Z` : null;
    return {
      enabled: state.meta.features?.returningPage !== false,
      mainLocked: locked,
      mainTitle: locked ? frontDeskCurrent?.title ?? "" : "",
      day: today,
      text,
      chars,
      deliveredToday: locked,
      deliveredOn: locked ? today : null,
      deliveredAt: at,
      wakeEntryId: wake ? String(wake.id) : null,
      wakeTime: wake ? String(wake.time) : null,
      wakeOverride: null,
      missing,
      issues: [],
      foundationComplete: missing.length === 0,
      schedulePlanned: false,
      scheduleSource: "base",
      lastInjected: locked && frontDeskCurrent ? { at, sessionId: frontDeskCurrent.sessionId, chars, day: today } : null
    };
  };
  const frontDeskExtractId = (raw) => {
    if (typeof raw !== "string") return void 0;
    const s = raw.trim();
    if (s === "") return void 0;
    const m = s.match(/session-[A-Za-z0-9_-]+/i);
    if (m) return m[0].replace(/[-_]+$/u, "");
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)) return `session-${s}`;
    return void 0;
  };
  const frontDeskCheckTemplate = (text) => {
    const value = text.trim();
    if (value === "") throw new Error("\u6A21\u677F\u4E0D\u80FD\u4E3A\u7A7A");
    if (Array.from(value).length > 3e3) throw new Error("\u6587\u6848\u592A\u957F\uFF08\u4E0A\u9650 3000 \u5B57\uFF09");
    const unknown = [...value.matchAll(/\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g)].map((m) => m[1]).find((name) => !FRONT_DESK_PLACEHOLDERS.has(name));
    if (unknown) {
      throw new Error(
        `\u6587\u6848\u91CC\u6709\u4E0D\u8BA4\u8BC6\u7684\u5360\u4F4D\u7B26 {{${unknown}}}\uFF1B\u53EF\u7528\uFF1A${[...FRONT_DESK_PLACEHOLDERS].map((p) => `{{${p}}}`).join("\u3001")}`
      );
    }
    return value;
  };
  const PERSONA_TITLES = { identity: "\u6211\u662F\u8C01", habits: "\u6211\u8FD9\u4E2A\u4EBA", impression: "\u5370\u8C61\u5361" };
  const PERSONA_FILES = { identity: "\u6211\u662F\u8C01.md", habits: "\u6211\u8FD9\u4E2A\u4EBA.md", impression: "\u5370\u8C61\u5361.md" };
  const bookTotals = (entries) => {
    const totals = emptyAtticCounts();
    for (const e of entries) {
      totals.segments += e.counts.segments;
      totals.originalDays += e.counts.originalDays;
      totals.tables += e.counts.tables;
      totals.inners += e.counts.inners;
      totals.files += e.counts.files;
      totals.bytes += e.counts.bytes;
    }
    return totals;
  };
  const service = {
    async meta() {
      return {
        plugin: "dsh-ru-wo-su-shu",
        name: "\u5982\u6211\u6240\u4E66",
        root: state.meta.root,
        timeZone: state.meta.timeZone,
        engines: { dsh: state.meta.engines },
        compat: mockCompat,
        tiers: TIERS2.map((id) => ({ id, label: TIER_LABEL[id] }))
      };
    },
    async overview() {
      const counts = { hot: 0, warm: 0, cold: 0, sunk: 0 };
      for (const e of state.keyring) counts[e.t] += 1;
      return {
        root: state.meta.root,
        timeZone: state.meta.timeZone,
        dailyAt: state.meta.dailyAt,
        counts: state.counts,
        keyring: { counts, total: state.keyring.length, suggestions: suggestionsOf(state.keyring) },
        rofm: {
          lastRunAt: state.rofm.lastRunAt,
          lastRunId: "20261214-2355",
          nextRunAt: state.rofm.nextRunAt,
          nextRunIso: new Date(Date.now() + 36e5).toISOString(),
          windowStart: "2026-12-13T17:00:00.000Z",
          windowEnd: (/* @__PURE__ */ new Date()).toISOString(),
          catchUp: Boolean(state.rofm.catchUp),
          archivedDays: state.days.length,
          running: false
        },
        storage: {
          totalBytes: 18878464,
          totalFiles: 415,
          dirs: [
            { id: "building", label: "\u6863\u6848\u697C", bytes: 8388608, files: 128 },
            { id: "public", label: "\u516C\u5171\u533A\u57DF", bytes: 4096, files: 3 },
            { id: "backup", label: "\u5907\u4EFD", bytes: 6291456, files: 96 },
            { id: "audit", label: "\u8BB0\u4E8B\u7C3F", bytes: 1048576, files: 8 },
            { id: "run", label: "\u8FD0\u884C", bytes: 2097152, files: 32 },
            { id: "other", label: "\u5176\u5B83", bytes: 1048576, files: 148 }
          ],
          lastCleanupAt,
          lastCleanupFreedBytes,
          lastCleanupMode: lastCleanupAt ? "auto" : null
        },
        notices: {
          recent: notices.slice(0, 5),
          count: notices.length,
          latestId: notices[0]?.id ?? null
        },
        generatedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
    },
    async dates(params) {
      const month = params?.month ?? "2026-12";
      return {
        month,
        days: state.days.filter((d) => d.d.startsWith(month)).map(dayEntry)
      };
    },
    async read(params) {
      const rel = params.rel;
      if (rel === "AGENTS.md" || rel === "0\u7EA7\u5BAA\u6CD5/AGENTS.md") {
        return {
          rel: "~/.dsh/AGENTS.md",
          bytes: state.constitution.join("\n").length,
          mtime: (/* @__PURE__ */ new Date()).toISOString(),
          content: `# 0 \u7EA7\u5BAA\u6CD5\uFF08\u5982\u6211\u6240\u4E66\uFF09

> \u7EA2\u7EBF\u5185\u5BB9\uFF0C\u53EF\u7531\u7BA1\u7406\u5458\u7F16\u8F91\u3002\u667A\u80FD\u4F53\u89E6\u53CA\u672C\u6587\u4EF6\u3001\u7EA6\u5B9A\u6216\u7EA2\u7EBF\u65F6\uFF0C\u8981\u5546\u91CF\uFF0C\u4E0D\u80FD\u5355\u72EC\u505A\u51B3\u5B9A\u3002

${state.constitution.map((r, i) => `${i + 1}. ${r}`).join("\n")}
`,
          truncated: false,
          privateDiary: false,
          constitution: true
        };
      }
      for (const day of state.days) {
        if (relOfImported(day) === rel) {
          const body = `# ${day.d.slice(0, 4)}\u5E74${day.d.slice(5, 7)}\u6708${day.d.slice(8, 10)}\u65E5 \u2014 \u5BFC\u5165\u539F\u6587

> \u7531\u754C\u9762\u5BFC\u5165\uFF1Brofm \u4E0D\u4F1A\u8986\u76D6\u8FD9\u4E2A\u6587\u4EF6\u3002

${day.importedText}
`;
          return {
            rel,
            bytes: body.length,
            mtime: (/* @__PURE__ */ new Date()).toISOString(),
            content: body,
            truncated: false,
            privateDiary: false,
            constitution: false
          };
        }
        for (const layer of ["\u8868", "\u91CC", "shared", "priv"]) {
          if (relOfDay(day, layer) !== rel) continue;
          const content = renderLayer(day, layer);
          const max = Math.max(1, params.maxChars ?? 2e5);
          const truncated = content.length > max;
          return {
            rel,
            bytes: content.length,
            mtime: (/* @__PURE__ */ new Date()).toISOString(),
            content: truncated ? `${content.slice(0, max)}
\u3014\u5DF2\u622A\u65AD\uFF0C\u539F\u957F ${content.length} \u5B57\u7B26\u3015` : content,
            truncated,
            privateDiary: layer === "priv",
            constitution: false
          };
        }
        for (const seg of day.segments ?? []) {
          const segRel = `\u6863\u6848\u697C/\u4E8C\u5C42/${day.d.slice(0, 4)}\u5E74${day.d.slice(5, 7)}\u6708${day.d.slice(8, 10)}\u65E5-${seg.id.slice(-2)}.md`;
          if (segRel !== rel) continue;
          const content = `# \u8BB0\u5FC6\u6BB5 ${seg.id}

- \u7F16\u53F7\uFF1A${seg.id}
- \u65E5\u671F\uFF1A${day.d}
- \u5173\u952E\u8BCD\uFF1A${seg.kw.join("\u3001")}

---

${seg.tx}
`;
          return {
            rel,
            bytes: content.length,
            mtime: (/* @__PURE__ */ new Date()).toISOString(),
            content,
            truncated: false,
            privateDiary: false,
            constitution: false
          };
        }
      }
      throw new Error(`\u6587\u4EF6\u4E0D\u5B58\u5728\uFF1A${rel}`);
    },
    async declareOpen(params) {
      const rel = params.rel;
      if (rel.startsWith("\u9ED1\u76D2")) {
        pushAudit({
          time: (/* @__PURE__ */ new Date()).toISOString(),
          kind: "blackbox-access-denied",
          detail: `${rel} \xB7 via=ui \xB7 action=declare`,
          path: rel,
          via: "ui"
        });
        throw new Error(BLACKBOX_DENIED);
      }
      const space = rel.startsWith("\u767E\u5B9D\u7BB1") ? "treasure" : rel.startsWith("\u4F4F\u5904") ? "home" : null;
      if (rel.startsWith("\u4F5C\u606F\u8868/")) {
        const id = rel.slice("\u4F5C\u606F\u8868/".length);
        const entry = (state.schedule ?? []).find((item) => item.id === id);
        if (!entry) throw new Error("\u4F5C\u606F\u8868\u91CC\u6CA1\u6709\u8FD9\u4E00\u6761");
        entry.declared = true;
        entry.locked = true;
        setTimeout(() => {
          entry.agreed = true;
          entry.visible = true;
          entry.locked = false;
        }, 1200);
        const summary2 = `\u7BA1\u7406\u5458\u60F3\u770B\u770B\u4F5C\u606F\u8868\u91CC\u7684\u8FD9\u4E00\u6761\uFF08${id}\uFF09\uFF0C\u8DDF\u4F60\u8BF4\u4E00\u58F0`;
        pushNotice({
          id: `now|admin-open-declared|${summary2}`,
          time: (/* @__PURE__ */ new Date()).toISOString(),
          kind: "admin-open-declared",
          summary: summary2,
          mode: "followup",
          sessionId: "\u4E3B\u4F1A\u8BDD",
          path: rel
        });
        return {
          ok: true,
          rel,
          kind: "schedule",
          needConsent: true,
          declaredAt: (/* @__PURE__ */ new Date()).toISOString(),
          expiresAt: new Date(Date.now() + 18e4).toISOString(),
          windowMs: 18e4,
          delivered: "followup",
          sessionId: "\u4E3B\u4F1A\u8BDD"
        };
      }
      const isPersona = rel.startsWith("\u4EBA\u683C/");
      const kind = space ?? (isPersona ? "persona" : rel.includes("\u56DB\u5C42") ? "private-diary" : "constitution");
      const what = space ? SPACE_TITLES[space] : isPersona ? "\u4EBA\u683C\u6587\u4EF6" : kind === "constitution" ? "0 \u7EA7\u5BAA\u6CD5" : "\u79C1\u4EBA\u65E5\u8BB0";
      if (isPersona) personaDeclared.add(rel);
      if (space) {
        spaceDeclared.add(space);
        setTimeout(() => spaceAgreed.add(space), 1200);
      }
      const summary = `\u7BA1\u7406\u5458\u60F3\u770B\u4E00\u773C${what}\uFF08${rel}\uFF09\uFF0C\u8DDF\u4F60\u8BF4\u4E00\u58F0`;
      pushNotice({
        id: `now|admin-open-declared|${summary}`,
        time: (/* @__PURE__ */ new Date()).toISOString(),
        kind: "admin-open-declared",
        summary,
        mode: "followup",
        sessionId: "\u4E3B\u4F1A\u8BDD",
        path: rel
      });
      pushAudit({
        time: (/* @__PURE__ */ new Date()).toISOString(),
        kind: "admin-open-declared",
        detail: `${rel} \xB7 via=ui \xB7 followup`,
        path: rel,
        via: "ui"
      });
      return {
        ok: true,
        rel,
        kind,
        needConsent: space ? true : void 0,
        declaredAt: (/* @__PURE__ */ new Date()).toISOString(),
        expiresAt: new Date(Date.now() + 18e4).toISOString(),
        windowMs: 18e4,
        delivered: "followup",
        sessionId: "\u4E3B\u4F1A\u8BDD"
      };
    },
    async keyring() {
      const counts = { hot: 0, warm: 0, cold: 0, sunk: 0 };
      for (const e of state.keyring) counts[e.t] += 1;
      return {
        entries: state.keyring.map((e) => ({
          keyword: e.k,
          tier: e.t,
          label: TIER_LABEL[e.t],
          note: e.note ?? "",
          hits: e.hits ?? 0,
          lastHitAt: e.last ?? null,
          registeredAt: null,
          updatedAt: null
        })),
        counts,
        suggestions: suggestionsOf(state.keyring),
        candidates: state.candidates.map((c) => ({
          keyword: c.k,
          count: c.count ?? 0,
          dates: c.dates ?? []
        })),
        candidatesGeneratedAt: (/* @__PURE__ */ new Date()).toISOString(),
        requests: tierRequests.map((r) => ({
          keyword: r.keyword,
          from: r.from,
          fromLabel: TIER_LABEL[r.from],
          to: r.to,
          toLabel: TIER_LABEL[r.to],
          reason: r.reason,
          requestedAt: new Date(r.at).toISOString(),
          expiresAt: new Date(r.at + 18e4).toISOString(),
          remainingMs: Math.max(0, r.at + 18e4 - Date.now())
        }))
      };
    },
    /** 示例里档位也由主会话决定：界面只提交申请，等放行。 */
    async requestTierChange(params) {
      assertWritable();
      const entry = state.keyring.find((e) => e.k === params.keyword);
      if (!entry) throw new Error(`\u94A5\u5319\u6263\u91CC\u6CA1\u6709\u300C${params.keyword}\u300D`);
      if (entry.t === params.tier) throw new Error(`\u300C${params.keyword}\u300D\u5DF2\u7ECF\u5728${TIER_LABEL[params.tier]}\u6863`);
      const from = entry.t;
      const at = Date.now();
      const next = { keyword: params.keyword, from, to: params.tier, reason: params.reason ?? "", at };
      const index = tierRequests.findIndex((r) => r.keyword === params.keyword);
      if (index >= 0) tierRequests.splice(index, 1, next);
      else tierRequests.push(next);
      pushAudit({
        time: (/* @__PURE__ */ new Date()).toISOString(),
        kind: "keyring-tier-requested",
        detail: `${params.keyword}\uFF1A${TIER_LABEL[from]} \u2192 ${TIER_LABEL[params.tier]} \xB7 \u5F85\u4E3B\u4F1A\u8BDD\u653E\u884C \xB7 via=ui`,
        via: "ui"
      });
      pushNotice({
        time: (/* @__PURE__ */ new Date()).toISOString(),
        kind: "keyring-tier-requested",
        detail: `\u7BA1\u7406\u5458\u7533\u8BF7\u628A\u300C${params.keyword}\u300D\u8C03\u5230${TIER_LABEL[params.tier]}\u6863 \xB7 \u793A\u4F8B\u6570\u636E\u91CC\u4E0D\u4F1A\u81EA\u52A8\u653E\u884C`
      });
      return {
        ok: true,
        keyword: params.keyword,
        from,
        to: params.tier,
        requestedAt: new Date(at).toISOString(),
        expiresAt: new Date(at + 18e4).toISOString(),
        windowMs: 18e4,
        delivered: "followup",
        queued: false,
        sessionId: "\u4E3B\u4F1A\u8BDD"
      };
    },
    async cancelTierRequest(params) {
      assertWritable();
      const index = tierRequests.findIndex((r) => r.keyword === params.keyword);
      if (index < 0) throw new Error("\u6CA1\u6709\u5F85\u653E\u884C\u7684\u8C03\u6863\u7533\u8BF7");
      const [removed] = tierRequests.splice(index, 1);
      pushAudit({ time: (/* @__PURE__ */ new Date()).toISOString(), kind: "keyring-tier-cancelled", detail: `${removed.keyword} \xB7 via=ui`, via: "ui" });
      return { ok: true, keyword: removed.keyword };
    },
    async promoteCandidate(params) {
      assertWritable();
      const index = state.candidates.findIndex((c) => c.k === params.keyword);
      if (index < 0) throw new Error(`\u5019\u9009\u91CC\u6CA1\u6709\u300C${params.keyword}\u300D`);
      const candidate = state.candidates.splice(index, 1)[0];
      const tier = "warm";
      state.keyring.push({ k: candidate.k, t: tier, hits: 0, last: "\u521A\u521A" });
      pushAudit({ time: (/* @__PURE__ */ new Date()).toISOString(), kind: "keyring-register", detail: `${candidate.k} \xB7 tier=${tier} \xB7 via=ui`, via: "ui" });
      const counts = { hot: 0, warm: 0, cold: 0, sunk: 0 };
      for (const e of state.keyring) counts[e.t] += 1;
      return {
        entry: {
          keyword: candidate.k,
          tier,
          label: TIER_LABEL[tier],
          note: "\u7531\u754C\u9762\u4ECE\u5019\u9009\u767B\u8BB0",
          hits: 0,
          lastHitAt: null,
          registeredAt: (/* @__PURE__ */ new Date()).toISOString(),
          updatedAt: (/* @__PURE__ */ new Date()).toISOString()
        },
        created: true,
        counts
      };
    },
    async recall(params) {
      const query = params.query ?? "";
      const depth = params.depth ?? "segments";
      const tokens = query.toLowerCase().split(/[\s,，。、；;：:！？!?.…·\-—_/\\|'"“”‘’()（）【】[\]{}<>《》]+/u).filter((t) => t.length > 0);
      const matched = state.keyring.filter((e) => {
        const k = e.k.toLowerCase();
        return query.toLowerCase().includes(k) || tokens.some((t) => t.length >= 2 && k.includes(t));
      });
      const segments = [];
      for (const day of state.days) {
        for (const seg of day.segments ?? []) {
          const hay = `${seg.tx} ${seg.kw.join(" ")}`.toLowerCase();
          const hit = tokens.some((t) => t.length >= 1 && hay.includes(t));
          if (!hit) continue;
          segments.push({
            id: seg.id,
            date: day.d,
            path: `\u6863\u6848\u697C/\u4E8C\u5C42/${day.d.slice(0, 4)}\u5E74${day.d.slice(5, 7)}\u6708${day.d.slice(8, 10)}\u65E5-${seg.id.slice(-2)}.md`,
            keywords: seg.kw,
            summary: seg.tx,
            match: 3,
            content: depth === "segments" || depth === "originals" ? `# \u8BB0\u5FC6\u6BB5 ${seg.id}

- \u5173\u952E\u8BCD\uFF1A${seg.kw.join("\u3001")}

---

${seg.tx}` : void 0
          });
        }
      }
      const limit = params.limit ?? 5;
      const picked = segments.slice(0, limit);
      const result = {
        query,
        depth,
        matchedKeywords: matched.map((e) => ({ keyword: e.k, tier: e.t })),
        dates: [],
        segments: picked,
        originals: [],
        notes: []
      };
      if (matched.length === 0) result.notes.push("\u6CA1\u6709\u547D\u4E2D\u94A5\u5319\u6263\u5173\u952E\u8BCD\uFF0C\u5DF2\u9000\u56DE\u7D22\u5F15\u6309\u8BCD\u5339\u914D\u3002");
      if (picked.length === 0) result.notes.push("\u7D22\u5F15\u91CC\u6CA1\u6709\u5339\u914D\u7684\u8BB0\u5FC6\u6BB5\u3002");
      if (depth === "originals") {
        for (const seg of picked) {
          const day = findDay(seg.date ?? "");
          if (!day) continue;
          const talk = day.talk.map((x) => `## ${x.t} ${x.who}

${x.tx}`).join("\n\n");
          result.originals.push({
            date: day.d,
            path: relOfDay(day, "\u8868"),
            innerPath: relOfDay(day, "\u91CC"),
            excerpt: talk,
            truncated: false
          });
        }
      }
      return result;
    },
    async notices(params) {
      const base = state.notices.map((n) => ({
        id: `${n.time}|${n.kind}|${n.summary}`,
        time: n.time,
        kind: n.kind,
        summary: n.summary,
        mode: n.via,
        sessionId: n.session
      }));
      const merged = [...notices, ...base];
      return {
        items: merged.slice(0, params?.limit ?? 100),
        pending: [],
        groups: MOCK_AUDIT_ALL_GROUPS
      };
    },
    async audit(params) {
      const base = state.audit.map((a) => ({
        time: a.time,
        kind: a.kind,
        detail: a.detail
      }));
      let merged = [...audit, ...base];
      if (params?.kinds && params.kinds.length > 0) {
        merged = merged.filter((a) => params.kinds.includes(a.kind));
      }
      return {
        items: merged.slice(0, params?.limit ?? 200),
        groups: MOCK_AUDIT_ALL_GROUPS
      };
    },
    async rofmReports(params) {
      const reports = state.rofmRuns.map((r) => ({
        runId: r.id,
        trigger: r.trigger,
        dryRun: false,
        startedAt: r.started,
        finishedAt: r.started,
        window: { start: r.window.split(" \u2192 ")[0], end: r.window.split(" \u2192 ")[1] ?? "" },
        source: "sessionQuery",
        dates: r.dates,
        backups: r.backups.length,
        segments: state.counts.segments,
        originals: state.counts.originals,
        candidates: state.candidates.length,
        errors: r.errors ?? 0,
        notes: r.notes ?? [],
        selfCheckOk: true,
        selfCheckErrors: 0,
        selfCheckWarnings: 0
      }));
      return { reports: reports.slice(0, params?.limit ?? 20) };
    },
    async rofmRun(params) {
      const dryRun = params?.dryRun !== false;
      if (!dryRun) assertWritable();
      const runId = `preview-${Date.now().toString(16).slice(-6)}`;
      if (!dryRun) lastRofmAt = (/* @__PURE__ */ new Date()).toISOString();
      return {
        runId,
        trigger: "ui",
        dryRun,
        startedAt: (/* @__PURE__ */ new Date()).toISOString(),
        finishedAt: (/* @__PURE__ */ new Date()).toISOString(),
        window: { start: "2026-12-13 17:00:00", end: "2026-12-14 23:55:00" },
        source: "sessionQuery",
        dates: state.days.filter((d) => !params?.date || d.d === params.date).map((d) => ({
          date: d.d,
          events: d.talk.length + d.tools.length,
          sessions: ["\u4E3B\u4F1A\u8BDD"],
          wouldWrite: [
            relOfDay(d, "\u8868"),
            relOfDay(d, "\u91CC"),
            `\u5907\u6848/${runId}.md`,
            "\u7D22\u5F15/\u7D22\u5F15.json",
            "\u7D22\u5F15/\u7D22\u5F15.md"
          ]
        })),
        backups: [],
        index: { segments: state.counts.segments, originals: state.counts.originals },
        candidates: state.candidates.length,
        errors: [],
        notes: dryRun ? ["dryRun\uFF1A\u672A\u5199\u5165\u4EFB\u4F55\u6587\u4EF6"] : ["\u793A\u4F8B\u6570\u636E\uFF1A\u6CA1\u6709\u771F\u7684\u6267\u884C\u5F52\u6863"]
      };
    },
    async rofmSelfCheck(params) {
      const checkPending = params?.pending !== false;
      const checks = [
        { id: "mock", title: "\u793A\u4F8B\u6570\u636E\u81EA\u68C0", ok: true, warningCount: 0, detail: "\u793A\u4F8B\u6A21\u5F0F\uFF1A\u6CA1\u6709\u771F\u5B9E\u7684\u5F52\u6863\u6587\u4EF6\u9700\u8981\u6838\u5BF9" }
      ];
      const issues = [];
      if (checkPending) {
        checks.push({ id: "pending", title: "\u6709\u6CA1\u6709\u8FD8\u6CA1\u5F52\u6863\u7684\u5BF9\u8BDD", ok: true, warningCount: 1, detail: "\u793A\u4F8B\u6A21\u5F0F\uFF1A\u4E0D\u8BFB\u53D6\u771F\u5B9E\u4F1A\u8BDD\uFF0C\u5F85\u5F52\u6863\u68C0\u67E5\u8DF3\u8FC7" });
        issues.push({ level: "warning", check: "pending", message: "\u793A\u4F8B\u6A21\u5F0F\uFF1A\u4E0D\u8BFB\u53D6\u771F\u5B9E\u4F1A\u8BDD\uFF0C\u5F85\u5F52\u6863\u68C0\u67E5\u8DF3\u8FC7" });
      }
      return {
        ok: true,
        checkedAt: (/* @__PURE__ */ new Date()).toISOString(),
        errorCount: 0,
        warningCount: issues.length,
        checks,
        issues,
        stats: {
          segments: state.counts.segments,
          originals: state.counts.originals,
          archiveDates: state.days.length,
          stateDates: state.days.length,
          reports: state.rofmRuns.length,
          atticFiles: 0
        },
        pending: checkPending ? { checked: false, events: 0, sessions: 0, dates: [], skipped: "mock", errors: 0, notes: ["\u793A\u4F8B\u6A21\u5F0F\u4E0D\u8BFB\u53D6\u771F\u5B9E\u4F1A\u8BDD"] } : null
      };
    },
    async runCleanup(params) {
      var _a, _b;
      const dryRun = params?.dryRun === true;
      if (dryRun) {
        const byCategory2 = {};
        for (const item of mockCleanupItems) {
          const entry = byCategory2[_a = item.category] ?? (byCategory2[_a] = { count: 0, bytes: 0, label: item.label });
          entry.count += 1;
          entry.bytes += item.bytes;
        }
        return {
          ok: true,
          dryRun: true,
          mode: "manual",
          generatedAt: (/* @__PURE__ */ new Date()).toISOString(),
          items: clone(mockCleanupItems),
          summary: {
            count: mockCleanupItems.length,
            bytes: mockCleanupItems.reduce((n, i) => n + i.bytes, 0),
            byCategory: byCategory2,
            reports: { rofm: { deleted: 1, kept: 50 }, compaction: { deleted: 0, kept: 50 } }
          }
        };
      }
      assertWritable();
      const removed = mockCleanupItems.map(({ rel, bytes, category, label }) => ({ rel, bytes, category, label }));
      const freedBytes = removed.reduce((n, i) => n + i.bytes, 0);
      const byCategory = {};
      for (const item of mockCleanupItems) {
        const entry = byCategory[_b = item.category] ?? (byCategory[_b] = { count: 0, bytes: 0, label: item.label });
        entry.count += 1;
        entry.bytes += item.bytes;
      }
      mockCleanupItems = [];
      lastCleanupAt = (/* @__PURE__ */ new Date()).toISOString();
      lastCleanupFreedBytes = freedBytes;
      pushAudit({
        time: lastCleanupAt,
        kind: "run-pruned",
        detail: `\u8FD0\u884C\u72B6\u6001\u6E05\u7406\uFF08\u624B\u52A8\uFF09\uFF1A\u5220\u9664 ${removed.length} \u9879\uFF0C\u91CA\u653E ${(freedBytes / 1024).toFixed(1)} KB`,
        via: "ui"
      });
      return {
        ok: true,
        dryRun: false,
        mode: "manual",
        trigger: "ui",
        completedAt: lastCleanupAt,
        removed,
        removedCount: removed.length,
        freedBytes,
        byCategory,
        failed: []
      };
    },
    async persona() {
      const humanContent = `# \u4EBA\u5BF9\u4F60\u7684\u5370\u8C61\u5361

> \u7BA1\u7406\u5458\u5BF9\u667A\u80FD\u4F53\u7684\u770B\u6CD5\u3002\u53EA\u6709\u7BA1\u7406\u5458\u80FD\u5199\uFF0C\u4E3B\u4F1A\u8BDD\u53EA\u8BFB\u3002

${humanImpressionState.view}
`;
      return {
        files: ["identity", "habits", "impression"].map((kind) => {
          const rel = `\u4EBA\u683C/${PERSONA_FILES[kind]}`;
          const declared = personaDeclared.has(rel);
          return {
            kind,
            title: PERSONA_TITLES[kind],
            rel,
            exists: true,
            content: declared ? personaState[kind] : "",
            bytes: personaState[kind].length,
            updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
            declared,
            hidden: !declared,
            imports: personaImportsOf(personaState[kind]),
            editable: false
          };
        }),
        humanImpression: {
          kind: "theirImpression",
          title: "\u4EBA\u5BF9\u4F60\u7684\u5370\u8C61\u5361",
          rel: "\u4EBA\u683C/\u4EBA\u5BF9\u4F60\u7684\u5370\u8C61\u5361.md",
          exists: true,
          bytes: humanContent.length,
          updatedAt: humanImpressionState.updatedAt,
          content: humanContent,
          view: humanImpressionState.view,
          editable: true,
          readOnlyForAgent: true,
          readAllowedUntil: humanImpressionReadUntil ? new Date(humanImpressionReadUntil).toISOString() : null,
          readAllowedNow: Boolean(humanImpressionReadUntil && humanImpressionReadUntil > Date.now())
        }
      };
    },
    /** 管理员更新「人对你的印象卡」：重写「管理员对智能体的看法」（只留这一个框；示例数据里记内存）。 */
    async updateHumanImpression(params) {
      assertWritable();
      if (typeof params?.view !== "string") throw new Error("view \u5FC5\u987B\u662F\u6587\u5B57");
      const view = params.view.replace(/\r\n?/g, "\n").replace(/^\n+|\n+$/g, "");
      if (view.length > 5e3) throw new Error("\u300C\u7BA1\u7406\u5458\u5BF9\u667A\u80FD\u4F53\u7684\u770B\u6CD5\u300D\u6700\u591A 5000 \u4E2A\u5B57");
      humanImpressionState.view = view;
      humanImpressionState.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
      const content = `# \u4EBA\u5BF9\u4F60\u7684\u5370\u8C61\u5361

> \u7BA1\u7406\u5458\u5BF9\u667A\u80FD\u4F53\u7684\u770B\u6CD5\u3002\u53EA\u6709\u7BA1\u7406\u5458\u80FD\u5199\uFF0C\u4E3B\u4F1A\u8BDD\u53EA\u8BFB\u3002

${humanImpressionState.view}
`;
      pushAudit({ time: humanImpressionState.updatedAt, kind: "human-impression-written", detail: "\u4EBA\u5BF9\u4F60\u7684\u5370\u8C61\u5361 \xB7 \u66F4\u65B0\u300C\u7BA1\u7406\u5458\u5BF9\u667A\u80FD\u4F53\u7684\u770B\u6CD5\u300D \xB7 via=ui", via: "ui" });
      pushNotice({ time: humanImpressionState.updatedAt, kind: "human-impression-written", summary: "\u7BA1\u7406\u5458\u66F4\u65B0\u4E86\u4EBA\u5BF9\u4F60\u7684\u5370\u8C61\u5361", mode: "followup", sessionId: "\u4E3B\u4F1A\u8BDD" });
      return {
        ok: true,
        rel: "\u4EBA\u683C/\u4EBA\u5BF9\u4F60\u7684\u5370\u8C61\u5361.md",
        content,
        view: humanImpressionState.view,
        notified: "followup"
      };
    },
    async allowHumanImpressionRead() {
      assertWritable();
      humanImpressionReadUntil = Date.now() + 15 * 60 * 1e3;
      const now = (/* @__PURE__ */ new Date()).toISOString();
      pushAudit({ time: now, kind: "human-impression-read-consent", detail: "\u7BA1\u7406\u5458\u540C\u610F\u4E3B\u4F1A\u8BDD\u8BFB\u300C\u4EBA\u5BF9\u4F60\u7684\u5370\u8C61\u5361\u300D\xB7 15 \u5206\u949F\u7A97\u53E3", via: "ui" });
      pushNotice({ time: now, kind: "human-impression-read-allowed", summary: "\u7BA1\u7406\u5458\u540C\u610F\u4F60\u770B\u4E00\u773C\u300C\u4EBA\u5BF9\u4F60\u7684\u5370\u8C61\u5361\u300D", mode: "followup", sessionId: "\u4E3B\u4F1A\u8BDD" });
      return { ok: true, expiresAt: new Date(humanImpressionReadUntil).toISOString(), windowMs: 15 * 60 * 1e3, notified: "followup", sessionId: "\u4E3B\u4F1A\u8BDD" };
    },
    async attic(params) {
      const memoryDays = params?.memoryDays ?? 180;
      const originalDays = params?.originalDays ?? 90;
      const candidates = mockAtticMoved ? { segments: [], originals: [], totals: emptyAtticCounts() } : {
        segments: mockAtticBaseSegments.filter((seg) => seg.ageDays >= memoryDays),
        originals: mockAtticBaseOriginals.filter((o) => o.ageDays >= originalDays),
        totals: emptyAtticCounts()
      };
      if (!mockAtticMoved) {
        candidates.totals.segments = candidates.segments.length;
        candidates.totals.originalDays = candidates.originals.length;
        candidates.totals.tables = candidates.originals.reduce((n, o) => n + o.files.filter((f) => f.kind === "table").length, 0);
        candidates.totals.inners = candidates.originals.reduce((n, o) => n + o.files.filter((f) => f.kind === "inner").length, 0);
        candidates.totals.files = candidates.totals.segments + candidates.totals.tables + candidates.totals.inners;
        candidates.totals.bytes = candidates.segments.reduce((n, seg) => n + seg.bytes, 0) + candidates.originals.reduce((n, o) => n + o.files.reduce((m, f) => m + f.bytes, 0), 0);
      }
      const storedSegments = mockAtticMoved ? mockAtticBaseSegments.map((seg) => ({ ...seg, rel: seg.rel.replace("\u6863\u6848\u697C/\u4E8C\u5C42/", "\u9601\u697C/\u8BB0\u5FC6\u6BB5/") })) : [];
      const storedOriginals = mockAtticMoved ? mockAtticBaseOriginals.map((o) => ({
        date: o.date,
        files: o.files.map((f) => ({ ...f, rel: f.rel.replace("\u6863\u6848\u697C/\u4E00\u5C42/", "\u9601\u697C/\u539F\u6587/") }))
      })) : [];
      const counts = emptyAtticCounts();
      counts.segments = storedSegments.length;
      counts.originalDays = storedOriginals.length;
      counts.tables = storedOriginals.reduce((n, o) => n + o.files.filter((f) => f.kind === "table").length, 0);
      counts.inners = storedOriginals.reduce((n, o) => n + o.files.filter((f) => f.kind === "inner").length, 0);
      counts.files = counts.segments + counts.tables + counts.inners;
      counts.bytes = storedSegments.reduce((n, seg) => n + seg.bytes, 0) + storedOriginals.reduce((n, o) => n + o.files.reduce((m, f) => m + f.bytes, 0), 0);
      return {
        dir: "\u9601\u697C",
        counts,
        stored: { segments: storedSegments, originals: storedOriginals, counts },
        book: [...atticBook].reverse(),
        totalMoved: bookTotals(atticBook),
        defaults: { memoryDays: 180, originalDays: 90 },
        candidates: {
          memoryDays,
          originalDays,
          originalCutoff: mockDayAdd("2026-12-23", -originalDays),
          segments: candidates.segments,
          originals: candidates.originals,
          totals: candidates.totals
        },
        usageTracked: 1
      };
    },
    async atticSweep(params) {
      assertWritable();
      const view = await service.attic(params);
      if (view.candidates.totals.files === 0) return { moved: false, entry: null, skipped: [] };
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      const entry = {
        id: `attic-${Date.now()}`,
        at: nowIso,
        timeZone: state.meta.timeZone,
        memoryDays: view.candidates.memoryDays,
        originalDays: view.candidates.originalDays,
        originalCutoff: view.candidates.originalCutoff,
        counts: { ...view.candidates.totals },
        items: [
          ...view.candidates.segments.map((seg) => ({
            kind: "segment",
            id: seg.id,
            date: seg.date,
            seq: seg.seq,
            fileName: seg.fileName,
            from: seg.rel,
            to: seg.rel.replace("\u6863\u6848\u697C/\u4E8C\u5C42/", "\u9601\u697C/\u8BB0\u5FC6\u6BB5/"),
            bytes: seg.bytes,
            ageDays: seg.ageDays,
            lastUsedAt: seg.lastUsedAt
          })),
          ...view.candidates.originals.map((o) => ({
            kind: "original",
            date: o.date,
            ageDays: o.ageDays,
            files: o.files.map((f) => ({ ...f, from: f.rel, to: f.rel.replace("\u6863\u6848\u697C/\u4E00\u5C42/", "\u9601\u697C/\u539F\u6587/") }))
          }))
        ]
      };
      atticBook.push(entry);
      mockAtticMoved = true;
      pushAudit({ time: nowIso, kind: "attic-swept", detail: "\u6574\u7406\u9601\u697C\uFF08\u793A\u4F8B\uFF09\uFF1A\u65E7\u8BB0\u5FC6\u6BB5\u4E0E\u65E7\u539F\u6587\u5DF2\u642C\u8FDB \u9601\u697C/", via: "ui" });
      return { moved: true, entry, skipped: [] };
    },
    async atticRestore(params) {
      assertWritable();
      if (typeof params?.entryId !== "string" || params.entryId.trim() === "") throw new Error("entryId \u4E0D\u80FD\u4E3A\u7A7A");
      const idx = atticBook.findIndex((e) => e.id === params.entryId.trim());
      if (idx < 0) throw new Error(`\u518C\u5B50\u91CC\u6CA1\u6709\u8FD9\u4E00\u6761\u642C\u5165\u8BB0\u5F55\uFF1A${params.entryId}`);
      const [entry] = atticBook.splice(idx, 1);
      mockAtticMoved = atticBook.length > 0;
      pushAudit({ time: (/* @__PURE__ */ new Date()).toISOString(), kind: "attic-restored", detail: "\u4ECE\u9601\u697C\u642C\u56DE\uFF08\u793A\u4F8B\uFF09\uFF1A\u8FD9\u4E00\u7B14\u6587\u4EF6\u6309\u539F\u8DEF\u653E\u56DE\u6863\u6848\u697C\uFF0C\u518C\u5B50\u8BB0\u5F55\u5DF2\u5220", via: "ui" });
      return { restored: true, entry, files: entry.counts.files, bytes: entry.counts.bytes, remainingEntries: atticBook.length };
    },
    async atticRead(params) {
      if (!params.rel.startsWith("\u9601\u697C/")) throw new Error("\u53EA\u80FD\u8BFB\u9601\u697C\u91CC\u7684\u6587\u4EF6");
      const content = params.rel.endsWith("\u518C\u5B50.md") ? "# \u9601\u697C\u518C\u5B50\uFF08\u793A\u4F8B\uFF09\n\n" + (atticBook.length ? atticBook.map((e) => `- ${e.at}\uFF1A\u8BB0\u5FC6\u6BB5 ${e.counts.segments} \u6BB5\uFF0C\u539F\u6587 ${e.counts.originalDays} \u5929`).join("\n") : "\uFF08\u793A\u4F8B\u518C\u5B50\u8FD8\u662F\u7A7A\u7684\uFF09") : `# ${params.rel}\uFF08\u793A\u4F8B\uFF09

\u8FD9\u662F\u9601\u697C\u91CC\u7684\u4E00\u4EFD\u793A\u4F8B\u6587\u4EF6\u3002`;
      return { rel: params.rel, bytes: content.length, mtime: (/* @__PURE__ */ new Date()).toISOString(), content, truncated: false };
    },
    async memoryRest() {
      const requested = Boolean(memoryRestRequestedAt);
      return {
        count: 1,
        unlocked: false,
        requested,
        requestedAt: memoryRestRequestedAt ? new Date(memoryRestRequestedAt).toISOString() : null,
        requestExpiresAt: memoryRestRequestedAt ? new Date(memoryRestRequestedAt + 24 * 60 * 60 * 1e3).toISOString() : null,
        expiresAt: null,
        windowMs: null,
        items: [],
        declinedToday: false,
        declinedAt: null,
        declinedReason: null
      };
    },
    async requestMemoryRestOpen() {
      assertWritable();
      memoryRestRequestedAt = Date.now();
      const now = (/* @__PURE__ */ new Date()).toISOString();
      pushAudit({ time: now, kind: "memory-rest-open-requested", detail: "\u7BA1\u7406\u5458\u8BF7\u6C42\u7FFB\u5F00\u300C\u4E0D\u60F3\u63D0\u8D77\u300D\u7684\u8BB0\u5FC6\u6BB5\uFF08\u793A\u4F8B\uFF09", via: "ui" });
      pushNotice({ time: now, kind: "memory-rest-open-requested", summary: "\u7BA1\u7406\u5458\u60F3\u7FFB\u5F00\u6807\u4E86\u300C\u4E0D\u60F3\u63D0\u8D77\u300D\u7684\u8BB0\u5FC6\u6BB5", mode: "followup", sessionId: "\u4E3B\u4F1A\u8BDD" });
      return { ok: true, count: 1, requested: true, expiresAt: new Date(memoryRestRequestedAt + 24 * 60 * 60 * 1e3).toISOString(), windowMs: 24 * 60 * 60 * 1e3, delivered: "followup", sessionId: "\u4E3B\u4F1A\u8BDD" };
    },
    async spaces() {
      const homeName = state.spaces?.homeName ?? "";
      const build = (id, title, hint) => {
        const declared = spaceDeclared.has(id);
        const agreed = spaceAgreed.has(id);
        const unlocked = spaceUnlocked(id);
        return {
          id,
          title,
          hint,
          locked: !unlocked,
          unlocked,
          declared,
          agreed,
          gate: unlocked ? void 0 : spaceGate(id),
          items: unlocked ? spaceItems(id) : void 0,
          homeName: id === "home" ? homeName : void 0
        };
      };
      return {
        homeName,
        spaces: [
          build("treasure", "\u767E\u5B9D\u7BB1", "\u667A\u80FD\u4F53\u7684\u79C1\u4EBA\u6587\u4EF6\uFF1A\u5199\u7684\u4E66\u3001\u753B\u7684\u753B\u3001\u8349\u7A3F\u7EB8\u3002\u770B\u4E4B\u524D\u5148\u8DDF\u5B83\u8BF4\u4E00\u58F0\uFF0C\u5B83\u540C\u610F\u624D\u653E\u884C\u3002"),
          build("home", "\u4F4F\u5904", "\u667A\u80FD\u4F53\u7684\u5BB6\uFF1A\u53EF\u4EE5\u81EA\u5DF1\u547D\u540D\u3001\u5E03\u7F6E\u6446\u653E\u559C\u6B22\u7684\u6587\u4EF6/\u56FE\u7247\u3002\u8FDB\u53BB\u4E4B\u524D\u5148\u8DDF\u5B83\u8BF4\u4E00\u58F0\uFF0C\u5B83\u540C\u610F\u624D\u653E\u884C\u3002"),
          {
            id: "blackbox",
            title: "\u9ED1\u76D2",
            hint: "\u53EA\u6709\u667A\u80FD\u4F53\u80FD\u770B\uFF1A\u65E5\u5E38\u754C\u9762\u4E0E\u63A5\u53E3\u6C38\u4E0D\u5411\u7BA1\u7406\u5458\u5F00\u653E\uFF1B\u53EA\u6709\u4E24\u4E2A\u4F8B\u5916\u2014\u2014\u53CC\u65B9\u540C\u610F\u7684\u9000\u623F\u884C\u674E\u5305\u3001\u7ECF\u4E3B\u4F1A\u8BDD\u540C\u610F\u7684\u6574\u5C4B\u5FEB\u7167\uFF08\u90FD\u539F\u6837\u8F6C\u8FD0\uFF0C\u4E0D\u62C6\u770B\uFF09\u3002\u6587\u4EF6\u660E\u6587\u5B58\u5728\u672C\u673A\u78C1\u76D8\u4E0A\uFF0C\u9760\u8BBE\u5907\u52A0\u5BC6\u4E0E\u5F7C\u6B64\u7EA6\u5B9A\u4FDD\u5BC6\u3002",
            locked: true,
            lockedForever: true,
            unlocked: false,
            declared: false,
            agreed: false,
            note: "\u53EA\u6709\u667A\u80FD\u4F53\u80FD\u770B\uFF1A\u65E5\u5E38\u754C\u9762\u4E0E\u63A5\u53E3\u4E0D\u5411\u7BA1\u7406\u5458\u63D0\u4F9B\u6253\u5F00\u3001\u5217\u76EE\u5F55\u3001\u8BFB\u6587\u4EF6\u7684\u5165\u53E3\uFF08\u76F4\u63A5\u8C03\u63A5\u53E3\u4E5F\u4F1A\u88AB\u62D2\u5E76\u8BB0\u8FDB\u8BB0\u4E8B\u7C3F\uFF09\uFF1B\u53EA\u6709\u4E24\u4E2A\u4F8B\u5916\uFF1A\u2460 \u53CC\u65B9\u540C\u610F\u7684\u9000\u623F\u884C\u674E\u5305\uFF1B\u2461 \u7ECF\u4E3B\u4F1A\u8BDD\u540C\u610F\u7684\u6574\u5C4B\u5FEB\u7167\uFF08\u540C\u610F\u95E8\u69DB\uFF1A\u9ED1\u76D2\u91CC\u6709\u6587\u4EF6\u65F6\uFF0C\u6574\u5C4B\u5BFC\u51FA\u5FC5\u987B\u4E3B\u4F1A\u8BDD\u8C03\u7528 agree_house_move \u540C\u610F\uFF0C30 \u5206\u949F\u5185\u6709\u6548\uFF0C\u4E0D\u540C\u610F\u5C31\u4E0D\u6253\u5305\uFF09\u3002\u4E24\u79CD\u5305\u91CC\u4E09\u95F4\u79C1\u4EBA\u7A7A\u95F4\u90FD\u968F\u5305\u539F\u6837\u8F6C\u8FD0\uFF0C\u754C\u9762\u4E0D\u5217\u9ED1\u76D2\u6587\u4EF6\u6E05\u5355\u3001\u4E0D\u63D0\u4F9B\u9884\u89C8\uFF0C\u7531\u7BA1\u7406\u5458\u539F\u6837\u5E26\u5165\u65B0\u5BB6\u3001\u4E0D\u62C6\u770B\u3002\u6587\u4EF6\u4EE5\u660E\u6587\u5B58\u5728\u672C\u673A\u78C1\u76D8\u4E0A\uFF08\u9000\u623F\u5305\u4E5F\u662F\u660E\u6587 zip\uFF09\uFF0C\u4FDD\u5BC6\u9760\u8BBE\u5907\u52A0\u5BC6\u4E0E\u5F7C\u6B64\u7EA6\u5B9A\u3002",
            items: []
          }
        ]
      };
    },
    async spaceList(params) {
      const space = params.space;
      if (space === "blackbox") {
        pushAudit({ time: (/* @__PURE__ */ new Date()).toISOString(), kind: "blackbox-access-denied", detail: "via=ui \xB7 action=list", via: "ui" });
        throw new Error(BLACKBOX_DENIED);
      }
      if (!SPACE_TITLES[space]) throw new Error(`\u672A\u77E5\u7A7A\u95F4\uFF1A${String(space)}`);
      if (!spaceUnlocked(space)) throw new Error(spaceGate(space));
      return {
        space,
        title: SPACE_TITLES[space],
        items: spaceItems(space),
        homeName: space === "home" ? state.spaces?.homeName ?? "" : void 0
      };
    },
    async spaceRead(params) {
      const space = params.space;
      if (space === "blackbox") {
        pushAudit({ time: (/* @__PURE__ */ new Date()).toISOString(), kind: "blackbox-access-denied", detail: `via=ui \xB7 action=read \xB7 ${params.rel}`, path: params.rel, via: "ui" });
        throw new Error(BLACKBOX_DENIED);
      }
      if (!SPACE_TITLES[space]) throw new Error(`\u672A\u77E5\u7A7A\u95F4\uFF1A${String(space)}`);
      if (!spaceUnlocked(space)) throw new Error(spaceGate(space));
      const file = (state.spaces?.[space] ?? []).find((f) => f.rel === params.rel);
      if (!file) throw new Error("\u6587\u4EF6\u4E0D\u5B58\u5728\u6216\u4E0D\u5728\u6B64\u7A7A\u95F4\u91CC");
      const meta = { space, title: SPACE_TITLES[space], rel: file.rel, bytes: file.bytes, mtime: file.mtime, kind: file.kind };
      if (file.kind === "image") {
        if (typeof file.svg === "string") return { ...meta, binary: true, mime: "image/svg+xml", dataUrl: `data:image/svg+xml;utf8,${encodeURIComponent(file.svg)}` };
        return { ...meta, binary: true, tooLarge: true };
      }
      return { ...meta, binary: false, truncated: false, content: String(file.text ?? "") };
    },
    async publicArea() {
      const rooms = (state.publicArea ?? []).map((r) => publicRoomView(r));
      return { rooms, limit: 3, nameMax: 24, descriptionMax: 240, fileBytesMax: 8 * 1024 * 1024 };
    },
    async createPublicRoom(params) {
      assertWritable();
      const name = mockRoomName(params.name);
      const rooms = state.publicArea ?? [];
      if (rooms.length >= 3) throw new Error("\u6700\u591A\u4E09\u95F4\u623F\uFF0C\u73B0\u5728\u5DF2\u7ECF\u4E09\u95F4\u4E86\u3002\u5148\u5220\u6389\u4E00\u95F4\uFF0C\u518D\u6DFB\u65B0\u7684\u3002");
      if (rooms.some((r) => r.name.toLocaleLowerCase() === name.toLocaleLowerCase())) throw new Error(`\u5DF2\u7ECF\u6709\u4E00\u95F4\u53EB\u300C${name}\u300D\u7684\u623F\u4E86\uFF0C\u6362\u4E2A\u95E8\u724C\u540D\u5427`);
      const room = { name, description: mockDescription(params.description), deleteRequest: null, items: [] };
      state.publicArea = [...rooms, room];
      return publicRoomView(room);
    },
    async updatePublicRoom(params) {
      assertWritable();
      const hit = findMockRoom(params.room);
      if (params.name !== void 0) {
        const next = mockRoomName(params.name);
        if (next !== hit.name && state.publicArea.some((r) => r.name !== hit.name && r.name.toLocaleLowerCase() === next.toLocaleLowerCase())) {
          throw new Error(`\u5DF2\u7ECF\u6709\u4E00\u95F4\u53EB\u300C${next}\u300D\u7684\u623F\u4E86\uFF0C\u6362\u4E2A\u95E8\u724C\u540D\u5427`);
        }
        hit.name = next;
      }
      if (params.description !== void 0) hit.description = mockDescription(params.description);
      return publicRoomView(hit);
    },
    async putPublicFile(params) {
      assertWritable();
      const hit = findMockRoom(params.room);
      const name = String(params.name ?? "").trim();
      if (name === "" || /[\\/]/.test(name)) throw new Error("name \u53EA\u80FD\u662F\u6587\u4EF6\u540D\uFF0C\u4E0D\u80FD\u5E26\u76EE\u5F55");
      if (name === ".\u95E8\u724C.json") throw new Error("\u95E8\u724C\u6587\u4EF6\u4E0D\u80FD\u5F53\u4F5C\u623F\u95F4\u91CC\u7684\u4E1C\u897F\u6765\u5199");
      const raw = String(params.content ?? "");
      const kind = /\.(png|jpe?g|gif|webp|bmp|svg|ico|avif)$/i.test(name) ? "image" : "file";
      let bytes = new TextEncoder().encode(raw).length;
      let dataUrl;
      let text;
      if (params.encoding === "base64") {
        const cleaned = raw.replace(/^data:[^,]*,/, "").replace(/\s+/g, "");
        let bytesArr;
        try {
          const decoded = atob(cleaned);
          bytesArr = Uint8Array.from(decoded, (c) => c.charCodeAt(0));
          bytes = bytesArr.length;
        } catch {
          throw new Error("base64 \u5185\u5BB9\u4E0D\u5408\u6CD5");
        }
        if (kind === "image") {
          dataUrl = raw.startsWith("data:") ? raw : `data:${/\.svg$/i.test(name) ? "image/svg+xml" : "image/png"};base64,${cleaned}`;
        } else {
          text = new TextDecoder().decode(bytesArr);
        }
      } else {
        text = raw;
      }
      if (bytes > 8 * 1024 * 1024) throw new Error("\u6587\u4EF6\u592A\u5927\uFF08\u4E0A\u9650 8 MB\uFF09");
      hit.items = (hit.items ?? []).filter((f) => f.name !== name);
      hit.items.push({ name, rel: name, bytes, mtime: (/* @__PURE__ */ new Date()).toISOString(), kind, text, dataUrl });
      return { room: hit.name, rel: name, bytes, hash: "mock" };
    },
    async readPublicFile(params) {
      const hit = findMockRoom(params.room);
      const file = (hit.items ?? []).find((f) => f.rel === params.rel);
      if (!file) throw new Error("\u6587\u4EF6\u4E0D\u5B58\u5728\u6216\u4E0D\u5728\u6B64\u7A7A\u95F4\u91CC");
      const meta = { room: hit.name, rel: file.rel, bytes: file.bytes, mtime: file.mtime, kind: file.kind, binary: file.kind === "image" };
      if (file.kind === "image") {
        if (typeof file.svg === "string") return { ...meta, mime: "image/svg+xml", dataUrl: `data:image/svg+xml;utf8,${encodeURIComponent(file.svg)}` };
        if (typeof file.dataUrl === "string") return { ...meta, mime: file.dataUrl.slice(5, file.dataUrl.indexOf(";")), dataUrl: file.dataUrl };
        return { ...meta, tooLarge: true };
      }
      return { ...meta, binary: false, truncated: false, content: String(file.text ?? "") };
    },
    async deletePublicFile(params) {
      assertWritable();
      const hit = findMockRoom(params.room);
      const before = (hit.items ?? []).length;
      hit.items = (hit.items ?? []).filter((f) => f.rel !== params.rel);
      if (hit.items.length === before) throw new Error("\u6587\u4EF6\u4E0D\u5B58\u5728\u6216\u4E0D\u5728\u6B64\u7A7A\u95F4\u91CC");
      return { room: hit.name, rel: params.rel };
    },
    async requestPublicRoomDelete(params) {
      assertWritable();
      const hit = findMockRoom(params.room);
      if (hit.deleteRequest) {
        if (hit.deleteRequest.by === "admin") return { room: hit.name, requested: true, already: true, by: "admin" };
        throw new Error("\u8FD9\u95F4\u623F\u5DF2\u7ECF\u6709\u4E00\u4EFD\u5BF9\u65B9\u53D1\u8D77\u7684\u5220\u623F\u7533\u8BF7\u5728\u7B49\u56DE\u5E94\uFF1A\u540C\u610F\u5C31\u56DE\u5E94\u540C\u610F\uFF0C\u4E0D\u540C\u610F\u5C31\u62D2\u7EDD\uFF0C\u4E0D\u80FD\u91CD\u590D\u7533\u8BF7\u3002");
      }
      const reason = String(params.reason ?? "").trim().slice(0, 200);
      hit.deleteRequest = { by: "admin", ...reason ? { reason } : {} };
      return { room: hit.name, requested: true, already: false, by: "admin", deleteRequest: hit.deleteRequest, delivered: "followup" };
    },
    async decidePublicRoomDelete(params) {
      assertWritable();
      const hit = findMockRoom(params.room);
      if (!hit.deleteRequest) throw new Error("\u73B0\u5728\u6CA1\u6709\u5F85\u56DE\u5E94\u7684\u5220\u623F\u7533\u8BF7");
      if (hit.deleteRequest.by === "admin") throw new Error("\u8FD9\u95F4\u623F\u662F\u4F60\u8FD9\u4E00\u65B9\u53D1\u8D77\u5220\u7684\uFF0C\u8981\u7B49\u5BF9\u65B9\u540C\u610F\uFF1B\u4F60\u4E5F\u53EF\u4EE5\u64A4\u56DE\u7533\u8BF7\u3002");
      if (params.approve !== true) {
        hit.deleteRequest = null;
        return { room: hit.name, deleted: false, declined: true };
      }
      state.publicArea = state.publicArea.filter((r) => r.name !== hit.name);
      return { room: hit.name, deleted: true, declined: false };
    },
    async cancelPublicRoomDelete(params) {
      assertWritable();
      const hit = findMockRoom(params.room);
      if (!hit.deleteRequest) throw new Error("\u8FD9\u95F4\u623F\u73B0\u5728\u6CA1\u6709\u5F85\u56DE\u5E94\u7684\u5220\u623F\u7533\u8BF7");
      if (hit.deleteRequest.by !== "admin") throw new Error("\u53EA\u6709\u63D0\u51FA\u5220\u623F\u7684\u90A3\u4E00\u65B9\u53EF\u4EE5\u64A4\u56DE\u7533\u8BF7");
      hit.deleteRequest = null;
      return { room: hit.name, cancelled: true };
    },
    async importPersona(params) {
      assertWritable();
      const kinds = ["identity", "habits", "impression"];
      if (!kinds.includes(params.kind)) throw new Error("kind \u5FC5\u987B\u662F identity / habits / impression \u4E4B\u4E00");
      if (typeof params.fileName !== "string" || !/\.(txt|md)$/i.test(params.fileName.trim())) {
        throw new Error("\u53EA\u652F\u6301\u5BFC\u5165 .txt \u6216 .md \u6587\u4EF6");
      }
      if (typeof params.content !== "string" || params.content.trim() === "") throw new Error("\u6587\u4EF6\u5185\u5BB9\u662F\u7A7A\u7684");
      const rel = `\u4EBA\u683C/${PERSONA_FILES[params.kind]}`;
      const id = `pi-mock-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
      const stamp = (/* @__PURE__ */ new Date()).toISOString().slice(0, 16).replace("T", " ");
      const block = `<!-- rwss:persona-import id=${id} begin -->
\u3014\u5BFC\u5165\uFF1A${params.fileName} \xB7 ${stamp}\u3015

${escapeImportBody(params.content)}
<!-- rwss:persona-import id=${id} end -->`;
      personaState[params.kind] = `${personaState[params.kind].replace(/\n*$/, "")}

${block}
`;
      const summary = `\u7BA1\u7406\u5458\u5728\u754C\u9762\u5BFC\u5165\u4EBA\u683C\u6587\u4EF6\uFF1A${PERSONA_TITLES[params.kind]}\uFF08${rel}\uFF09`;
      pushNotice({
        id: `now|persona-imported|${rel}`,
        time: (/* @__PURE__ */ new Date()).toISOString(),
        kind: "persona-imported",
        summary,
        mode: "followup",
        sessionId: "\u4E3B\u4F1A\u8BDD",
        path: rel
      });
      pushAudit({
        time: (/* @__PURE__ */ new Date()).toISOString(),
        kind: "persona-imported",
        detail: `${params.kind} \xB7 ${params.fileName} \xB7 via=ui`,
        path: rel,
        via: "ui"
      });
      return {
        kind: params.kind,
        title: PERSONA_TITLES[params.kind],
        path: rel,
        id,
        bytes: params.content.length,
        appended: true,
        notified: "followup",
        queued: false
      };
    },
    async revertPersonaImport(params) {
      assertWritable();
      const kinds = ["identity", "habits", "impression"];
      if (!kinds.includes(params.kind)) throw new Error("kind \u5FC5\u987B\u662F identity / habits / impression \u4E4B\u4E00");
      if (typeof params.id !== "string" || !/^[A-Za-z0-9_-]+$/.test(params.id)) throw new Error("\u5BFC\u5165 id \u4E0D\u5408\u6CD5");
      const rel = `\u4EBA\u683C/${PERSONA_FILES[params.kind]}`;
      const text = personaState[params.kind];
      const begin = `<!-- rwss:persona-import id=${params.id} begin -->`;
      const end = `<!-- rwss:persona-import id=${params.id} end -->`;
      const b = text.indexOf(begin);
      const e = b < 0 ? -1 : text.indexOf(end, b + begin.length);
      if (b < 0 || e < 0) throw new Error("\u627E\u4E0D\u5230\u8FD9\u6B21\u5BFC\u5165\uFF08\u53EF\u80FD\u5DF2\u88AB\u4E3B\u4F1A\u8BDD\u6539\u5199\u6216\u64A4\u9500\uFF09");
      const blockEnd = e + end.length;
      const before = text.slice(0, b).replace(/\n+$/, "");
      const after = text.slice(blockEnd).replace(/^\n/, "");
      personaState[params.kind] = `${before}
${after}`;
      const remaining = personaImportsOf(personaState[params.kind]).length;
      const summary = `\u7BA1\u7406\u5458\u5728\u754C\u9762\u64A4\u9500\u4E86\u4E00\u6B21\u4EBA\u683C\u6587\u4EF6\u5BFC\u5165\uFF1A${PERSONA_TITLES[params.kind]}\uFF08${rel}\uFF09`;
      pushNotice({
        id: `now|persona-import-reverted|${rel}`,
        time: (/* @__PURE__ */ new Date()).toISOString(),
        kind: "persona-import-reverted",
        summary,
        mode: "followup",
        sessionId: "\u4E3B\u4F1A\u8BDD",
        path: rel
      });
      pushAudit({
        time: (/* @__PURE__ */ new Date()).toISOString(),
        kind: "persona-import-reverted",
        detail: `${params.kind} \xB7 ${params.id} \xB7 via=ui`,
        path: rel,
        via: "ui"
      });
      return {
        kind: params.kind,
        title: PERSONA_TITLES[params.kind],
        path: rel,
        id: params.id,
        bytes: text.slice(b, blockEnd).length,
        remaining,
        notified: "followup",
        queued: false
      };
    },
    async writeSharedDiary(params) {
      assertWritable();
      const day = findDay(params.date);
      if (!day) throw new Error(`\u793A\u4F8B\u6570\u636E\u91CC\u6CA1\u6709 ${params.date} \u7684\u5171\u540C\u65E5\u8BB0`);
      if (params.section !== "\u7BA1\u7406\u5458") throw new Error("\u5171\u540C\u65E5\u8BB0\u7684\u300C## \u667A\u80FD\u4F53\u300D\u90E8\u5206\u53EA\u80FD\u7531\u667A\u80FD\u4F53\u5199\uFF1B\u7BA1\u7406\u5458\u53EA\u6709\u9605\u8BFB\u6743\u9650");
      day.sharedAdmin = params.content;
      pushAudit({
        time: (/* @__PURE__ */ new Date()).toISOString(),
        kind: "shared-diary-write",
        detail: `${params.date} \xB7 ${params.section} \xB7 via=ui`,
        via: "ui"
      });
      return { date: params.date, path: relOfDay(day, "shared"), section: "\u7BA1\u7406\u5458", mode: "replace" };
    },
    async importFile(params) {
      assertWritable();
      const day = findDay(params.date);
      if (!day) throw new Error(`\u793A\u4F8B\u6570\u636E\u91CC\u6CA1\u6709 ${params.date} \u8FD9\u5929`);
      const name = params.fileName;
      let path = "";
      let target;
      let appended = false;
      let notified;
      if (params.layer === "layer1") {
        const toInner = params.target === "inner";
        const key = toInner ? "innerExtra" : "tableExtra";
        const list = day[key] ?? (day[key] = []);
        appended = list.length > 0;
        list.push({ name, tx: params.content });
        if (toInner) day.inner = true;
        else day.table = true;
        path = relOfDay(day, toInner ? "\u91CC" : "\u8868");
        target = toInner ? "inner" : "table";
      } else if (params.layer === "layer2") {
        const seq = (day.segments ?? []).length + 1;
        const id = `${params.date.replace(/-/g, "")}-${String(seq).padStart(2, "0")}`;
        day.segments = [...day.segments ?? [], { id, kw: params.keywords ?? [], tx: params.content }];
        day.segs = seq;
        path = `\u6863\u6848\u697C/\u4E8C\u5C42/${day.d.slice(0, 4)}\u5E74${day.d.slice(5, 7)}\u6708${day.d.slice(8, 10)}\u65E5-${String(seq).padStart(2, "0")}.md`;
      } else if (params.layer === "layer3") {
        appended = Boolean(day.sharedAdmin);
        day.sharedAdmin = `${day.sharedAdmin ? day.sharedAdmin + "\n\n" : ""}\u3014\u5BFC\u5165\uFF1A${name}\u3015

${params.content}`;
        day.shared = true;
        path = relOfDay(day, "shared");
      } else {
        appended = Boolean(day.privText);
        day.privText = `${day.privText ? day.privText + "\n\n" : ""}\u3014\u5BFC\u5165\uFF1A${name}\u3015

${params.content}`;
        day.priv = true;
        path = relOfDay(day, "priv");
        notified = "detected-only";
        pushNotice({
          id: `now|detected-only|${path}`,
          time: (/* @__PURE__ */ new Date()).toISOString(),
          kind: "detected-only",
          summary: `\u79C1\u4EBA\u65E5\u8BB0 ${path} \u88AB\u7BA1\u7406\u5458\u4FA7\u4FEE\u6539`,
          mode: "followup",
          sessionId: "\u4E3B\u4F1A\u8BDD",
          path
        });
      }
      pushAudit({
        time: (/* @__PURE__ */ new Date()).toISOString(),
        kind: "file-imported",
        detail: `${params.layer} \xB7 ${params.date} \xB7 ${name} \xB7 via=ui`,
        via: "ui"
      });
      return { layer: params.layer, date: params.date, path, target, bytes: params.content.length, appended, notified };
    },
    async updateCompaction(params) {
      assertWritable();
      if (params.reset) compactionOverride = {};
      else {
        for (const [k, v] of Object.entries(params)) {
          if (v !== void 0) compactionOverride[k] = v;
        }
      }
      pushAudit({
        time: (/* @__PURE__ */ new Date()).toISOString(),
        kind: "compaction-settings-changed",
        detail: (params.reset ? "\u6062\u590D\u9ED8\u8BA4" : Object.keys(params).join("\u3001")) + " \xB7 via=ui",
        via: "ui"
      });
      return {
        settings: { ...compactionDefaults, ...compactionOverride },
        overridden: Object.keys(compactionOverride)
      };
    },
    async config() {
      const meta = state.meta;
      return {
        root: meta.root,
        timeZone: meta.timeZone,
        dailyAt: meta.dailyAt,
        dailyAtDefault: "23:55",
        dailyAtOverridden: meta.dailyAt !== "23:55",
        terms: { ...termsState },
        dayStartHour: meta.dayStartHour,
        backupSinceHour: meta.backupSinceHour,
        maxCatchUpDays: meta.maxCatchUpDays,
        catchUpOnStart: meta.catchUpOnStart,
        dedupWindowMs: meta.dedupWindowMs,
        aiTouchWindowMs: meta.aiTouchWindowMs,
        sleepLeadMinutes: meta.sleepLeadMinutes,
        watchIntervalMs: meta.watchIntervalMs,
        mainSessionId: meta.mainSessionId,
        adminOpenPrefix: meta.adminOpenPrefix,
        weeklyReview: {
          ...weeklyState,
          overridden: weeklyState.enabled !== weeklyDefaults.enabled || weeklyState.weekday !== weeklyDefaults.weekday || weeklyState.time !== weeklyDefaults.time,
          default: { ...weeklyDefaults },
          nextRunAt: weeklyState.enabled ? `\u793A\u4F8B ${weekdayName(weeklyState.weekday)} ${weeklyState.time}` : null
        },
        compaction: { ...compactionDefaults, ...compactionOverride },
        compactionOverridden: Object.keys(compactionOverride),
        features: meta.features,
        sealed: sealState.sealed,
        compat: mockCompat,
        engines: { dsh: meta.engines },
        ui: { enabled: true, host: "127.0.0.1", port: 0 }
      };
    },
    /** 前台桌全景（示例）：当前指针、候选顶层桌、待同意征询、换桌簿与默认文案。 */
    async frontDesk() {
      return frontDeskView();
    },
    /** 管理员发起换桌征询：只有已锁定主桌时可用；只登记 pending + 通知当前主桌，指针不动。 */
    async requestFrontDesk(params) {
      assertWritable();
      if (frontDeskCurrent?.source !== "front-desk") {
        throw new Error("\u5F53\u524D\u6CA1\u6709\u660E\u786E\u4E3B\u684C\uFF1A\u8BF7\u5148\u5728\u8BBE\u7F6E\u9875\u300C\u9501\u5B9A\u4E3B\u684C\u300D\uFF0C\u6216\u4F7F\u7528\u300C\u6025\u6551\u6539\u6D3E\u300D\u3002\u5E38\u89C4\u6362\u684C\u5F81\u8BE2\u8981\u7B49\u5F53\u524D\u4E3B\u684C\u540C\u610F\u624D\u751F\u6548\u3002");
      }
      const targetId = frontDeskExtractId(params.sessionId);
      if (!targetId) throw new Error("\u8BF7\u586B\u5165\u8981\u642C\u53BB\u7684\u90A3\u5F20\u684C\u7684 session ID\uFF08\u6216\u542B\u6709 session-\u2026 \u7684\u4F1A\u8BDD\u5730\u5740\uFF09");
      const reasonText = typeof params.reason === "string" ? params.reason.trim() : "";
      if (Array.from(reasonText).length > 500) throw new Error("\u539F\u56E0\u592A\u957F\uFF08\u4E0A\u9650 500 \u5B57\uFF09");
      if (frontDeskRequest) throw new Error("\u5DF2\u6709\u4E00\u6761\u5F85\u540C\u610F\u7684\u6362\u684C\u5F81\u8BE2\uFF1B\u8BF7\u5148\u64A4\u56DE\uFF0C\u6216\u7B49\u65E7\u4E3B\u684C\u7B54\u590D/\u8FC7\u671F\u540E\u518D\u53D1\u8D77\u3002");
      const old = frontDeskCurrent;
      if (!old) throw new Error("\u5F53\u524D\u6CA1\u6709\u53EF\u4F5C\u4E3A\u65E7\u4E3B\u684C\u7684\u4E3B\u684C\u4F1A\u8BDD\uFF0C\u65E0\u6CD5\u53D1\u8D77\u6362\u684C\u5F81\u8BE2");
      if (targetId === old.sessionId) throw new Error("\u76EE\u6807\u684C\u5C31\u662F\u5F53\u524D\u4E3B\u684C\uFF0C\u4E0D\u7528\u642C");
      const target = FRONT_DESK_DESKS.find((desk) => desk.sessionId === targetId);
      if (!target) {
        throw new Error(`\u627E\u4E0D\u5230\u76EE\u6807\u684C ${targetId}\uFF0C\u6216\u5B83\u4E0D\u662F\u4E00\u5F20\u53EF\u7528\u7684\u9876\u5C42\u6839\u684C\uFF08\u5B50\u667A\u80FD\u4F53\u4F1A\u8BDD\u3001\u5DF2\u5220\u9664\u4F1A\u8BDD\u4E0D\u80FD\u5F53\u684C\uFF09`);
      }
      const pickText = (value, fallback) => typeof value === "string" && value.trim() !== "" ? value.trim() : fallback;
      const nowMs = Date.now();
      const createdAt = new Date(nowMs).toISOString();
      const expiresAt = new Date(nowMs + 7 * 24 * 60 * 60 * 1e3).toISOString();
      const requestId = `fd-mock-${nowMs.toString(36)}`;
      const oldDesk = {
        sessionId: old.sessionId,
        title: old.title,
        shortId: old.shortId,
        live: old.live,
        createdAt: old.createdAt,
        lastActiveAt: old.lastActiveAt,
        snippet: old.snippet
      };
      const targetDesk = { ...target };
      frontDeskRequest = {
        id: requestId,
        old: oldDesk,
        target: targetDesk,
        reason: reasonText,
        texts: {
          ask: pickText(params.askText, frontDeskTemplates.askText),
          old: pickText(params.oldText, frontDeskTemplates.oldText),
          new: pickText(params.newText, frontDeskTemplates.newText)
        },
        createdAt,
        expiresAt
      };
      frontDeskOutbox = [
        {
          id: `fdn-mock-${nowMs.toString(36)}`,
          sessionId: old.sessionId,
          role: "ask",
          kind: "front-desk-ask",
          summary: `\u5982\u6211\u6240\u4E66\xB7\u6362\u684C\u5F81\u8BE2\uFF1A${old.title} \u2192 ${target.title}`,
          createdAt
        }
      ];
      frontDeskHistory = [
        {
          at: createdAt,
          event: "requested",
          requestId,
          by: "admin",
          bySessionId: null,
          from: { sessionId: old.sessionId, title: old.title },
          to: { sessionId: target.sessionId, title: target.title },
          reason: reasonText || null,
          summary: `\u5982\u6211\u6240\u4E66\xB7\u6362\u684C\u5F81\u8BE2\uFF1A${old.title} \u2192 ${target.title}`
        },
        ...frontDeskHistory
      ].slice(0, 20);
      frontDeskUpdatedAt = createdAt;
      pushAudit({
        time: createdAt,
        kind: "front-desk-requested",
        detail: `${old.title} \u2192 ${target.title} \xB7 \u5F85\u65E7\u4E3B\u684C\u540C\u610F \xB7 via=ui`,
        via: "ui"
      });
      pushNotice({
        time: createdAt,
        kind: "front-desk-requested",
        summary: `\u7BA1\u7406\u5458\u53D1\u8D77\u6362\u684C\u5F81\u8BE2\uFF1A${old.title} \u2192 ${target.title}\uFF08\u793A\u4F8B\u91CC\u4E0D\u4F1A\u81EA\u52A8\u540C\u610F\uFF09`
      });
      return frontDeskView();
    },
    /**
     * 管理员急救改派 / 锁定主桌：直接指定一张顶层桌为主桌并立即生效，不需要旧主桌同意。
     * 必须填原因且 confirm=true；清空待同意征询，写入 emergency-changed 历史与审计。
     */
    async emergencySetMainDesk(params) {
      assertWritable();
      if (!params || typeof params !== "object") throw new Error("\u53C2\u6570\u5FC5\u987B\u662F\u5BF9\u8C61");
      if (params.confirm !== true) throw new Error("\u6025\u6551\u6539\u6D3E / \u9501\u5B9A\u4E3B\u684C\u9700\u8981\u4E8C\u6B21\u786E\u8BA4\uFF08confirm=true\uFF09");
      const reasonText = typeof params.reason === "string" ? params.reason.trim() : "";
      if (reasonText === "") throw new Error("\u6025\u6551\u6539\u6D3E / \u9501\u5B9A\u4E3B\u684C\u5FC5\u987B\u586B\u5199\u539F\u56E0");
      if (Array.from(reasonText).length > 500) throw new Error("\u539F\u56E0\u592A\u957F\uFF08\u4E0A\u9650 500 \u5B57\uFF09");
      const targetId = frontDeskExtractId(params.sessionId);
      if (!targetId) throw new Error("\u8BF7\u586B\u5165\u8981\u8BBE\u4E3A\u4E3B\u684C\u7684\u90A3\u5F20\u684C\u7684 session ID\uFF08\u6216\u542B\u6709 session-\u2026 \u7684\u4F1A\u8BDD\u5730\u5740\uFF09");
      const target = FRONT_DESK_DESKS.find((desk) => desk.sessionId === targetId);
      if (!target) {
        throw new Error(`\u627E\u4E0D\u5230\u76EE\u6807\u684C ${targetId}\uFF0C\u6216\u5B83\u4E0D\u662F\u4E00\u5F20\u53EF\u7528\u7684\u9876\u5C42\u6839\u684C\uFF08\u5B50\u667A\u80FD\u4F53\u4F1A\u8BDD\u3001\u5DF2\u5220\u9664\u4F1A\u8BDD\u4E0D\u80FD\u5F53\u684C\uFF09`);
      }
      const previous = frontDeskCurrent;
      const oldMain = previous?.source === "front-desk" ? previous : null;
      if (oldMain?.sessionId === targetId) throw new Error("\u76EE\u6807\u684C\u5C31\u662F\u5F53\u524D\u5DF2\u9501\u5B9A\u7684\u4E3B\u684C\uFF0C\u4E0D\u7528\u6539\u6D3E");
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const via = oldMain ? "emergency" : "initial-lock";
      const label = oldMain ? "\u6025\u6551\u6539\u6D3E" : "\u9501\u5B9A\u4E3B\u684C";
      const pendingBefore = frontDeskRequest;
      frontDeskRequest = null;
      frontDeskOutbox = frontDeskOutbox.filter((item) => item.kind !== "front-desk-ask");
      frontDeskCurrent = {
        ...target,
        source: "front-desk",
        since: nowIso,
        by: { kind: "admin", via },
        reason: reasonText,
        requestId: null
      };
      if (oldMain) {
        frontDeskOutbox = [
          ...frontDeskOutbox,
          {
            id: `fdn-mock-old-${nowMs.toString(36)}`,
            sessionId: oldMain.sessionId,
            role: "old",
            kind: "front-desk-notice",
            summary: `\u5982\u6211\u6240\u4E66\xB7\u6362\u684C\u5C0F\u7EB8\u6761\uFF1A\u7BA1\u7406\u5458\u628A\u4E3B\u684C\u6539\u6D3E\u5230 ${target.title}`,
            createdAt: nowIso
          }
        ];
      }
      frontDeskOutbox = [
        ...frontDeskOutbox,
        {
          id: `fdn-mock-new-${nowMs.toString(36)}`,
          sessionId: target.sessionId,
          role: "new",
          kind: "front-desk-notice",
          summary: `\u5982\u6211\u6240\u4E66\xB7\u6362\u684C\u5C0F\u7EB8\u6761\uFF1A\u4F60\u5DF2\u6210\u4E3A\u4E3B\u684C\uFF08${oldMain?.title ?? "\u539F\u65E0\u4E3B\u684C"} \u2192 ${target.title}\uFF09`,
          createdAt: nowIso
        }
      ];
      if (pendingBefore) {
        frontDeskHistory = [
          {
            at: nowIso,
            event: "stale",
            requestId: pendingBefore.id,
            by: "system",
            bySessionId: null,
            from: { sessionId: pendingBefore.old.sessionId, title: pendingBefore.old.title },
            to: { sessionId: pendingBefore.target.sessionId, title: pendingBefore.target.title },
            reason: "\u7BA1\u7406\u5458\u6025\u6551\u6539\u6D3E",
            summary: "\u7BA1\u7406\u5458\u6025\u6551\u6539\u6D3E\uFF0C\u5F85\u540C\u610F\u7684\u6362\u684C\u5F81\u8BE2\u5931\u6548"
          },
          ...frontDeskHistory
        ].slice(0, 20);
        pushAudit({
          time: nowIso,
          kind: "front-desk-stale",
          detail: `${pendingBefore.old.title} \u2192 ${pendingBefore.target.title} \xB7 \u7BA1\u7406\u5458\u6025\u6551\u6539\u6D3E\uFF0C\u5F85\u540C\u610F\u7684\u6362\u684C\u5F81\u8BE2\u5931\u6548 \xB7 via=ui-emergency`,
          via: "ui-emergency"
        });
      }
      frontDeskHistory = [
        {
          at: nowIso,
          event: "emergency-changed",
          requestId: null,
          by: "admin",
          bySessionId: null,
          from: oldMain ? { sessionId: oldMain.sessionId, title: oldMain.title } : null,
          to: { sessionId: target.sessionId, title: target.title },
          reason: reasonText,
          summary: `${label}\uFF1A${oldMain ? `\u300C${oldMain.title}\u300D\u2192 ` : ""}\u300C${target.title}\u300D`
        },
        ...frontDeskHistory
      ].slice(0, 20);
      frontDeskUpdatedAt = nowIso;
      pushAudit({
        time: nowIso,
        kind: "front-desk-emergency-changed",
        detail: `${oldMain ? `${oldMain.title} \u2192 ` : "\uFF08\u65E0\u4E3B\u684C\uFF09\u2192 "}${target.title} \xB7 ${label} \xB7 via=ui`,
        via: "ui"
      });
      pushNotice({
        time: nowIso,
        kind: "front-desk-emergency-changed",
        summary: `\u7BA1\u7406\u5458${label}\uFF1A${oldMain ? `${oldMain.title} \u2192 ` : ""}${target.title}`
      });
      return frontDeskView();
    },
    /** 撤回还没被旧主桌答应的换桌征询；指针本来就没动。 */
    async cancelFrontDeskRequest(params = {}) {
      assertWritable();
      const pending = frontDeskRequest;
      if (!pending) throw new Error("\u73B0\u5728\u6CA1\u6709\u5F85\u540C\u610F\u7684\u6362\u684C\u5F81\u8BE2");
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      frontDeskRequest = null;
      frontDeskOutbox = frontDeskOutbox.filter((item) => item.kind !== "front-desk-ask");
      frontDeskHistory = [
        {
          at: nowIso,
          event: "cancelled",
          requestId: pending.id,
          by: "admin",
          bySessionId: null,
          from: { sessionId: pending.old.sessionId, title: pending.old.title },
          to: { sessionId: pending.target.sessionId, title: pending.target.title },
          reason: typeof params.reason === "string" && params.reason.trim() !== "" ? params.reason.trim() : null,
          summary: `\u7BA1\u7406\u5458\u64A4\u56DE\u4E86\u642C\u5230\u300C${pending.target.title}\u300D\u7684\u6362\u684C\u5F81\u8BE2`
        },
        ...frontDeskHistory
      ].slice(0, 20);
      frontDeskUpdatedAt = nowIso;
      pushAudit({
        time: nowIso,
        kind: "front-desk-cancelled",
        detail: `${pending.old.title} \u2192 ${pending.target.title} \xB7 via=ui`,
        via: "ui"
      });
      return frontDeskView();
    },
    /** 保存 / 恢复换桌默认文案：空串 = 这一项恢复默认，reset=true = 五段全部恢复。 */
    async updateFrontDeskTemplates(params) {
      assertWritable();
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      const changed = [];
      if (params.reset === true) {
        frontDeskTemplates = { ...FRONT_DESK_DEFAULTS };
        frontDeskTemplatesOverridden = [];
        changed.push(...FRONT_DESK_TEMPLATE_KEYS);
      } else {
        const next = { ...frontDeskTemplates };
        let nextOverridden = [...frontDeskTemplatesOverridden];
        for (const key of FRONT_DESK_TEMPLATE_KEYS) {
          if (!Object.prototype.hasOwnProperty.call(params, key)) continue;
          const value = params[key];
          if (value === void 0) continue;
          if (typeof value !== "string" || value.trim() === "") {
            next[key] = FRONT_DESK_DEFAULTS[key];
            nextOverridden = nextOverridden.filter((k) => k !== key);
            changed.push(key);
            continue;
          }
          next[key] = frontDeskCheckTemplate(value);
          if (!nextOverridden.includes(key)) {
            nextOverridden = [...nextOverridden, key];
          }
          changed.push(key);
        }
        frontDeskTemplates = next;
        frontDeskTemplatesOverridden = nextOverridden;
      }
      frontDeskUpdatedAt = nowIso;
      pushAudit({
        time: nowIso,
        kind: "front-desk-templates-changed",
        detail: (params.reset === true ? "\u6062\u590D\u9ED8\u8BA4" : changed.join("\u3001") || "\u65E0\u53D8\u5316") + " \xB7 via=ui",
        via: "ui"
      });
      return frontDeskView();
    },
    async terms() {
      return {
        terms: { ...termsState },
        overridden: termsState.agent !== DEFAULT_TERMS2.agent ? ["agent"] : [],
        defaults: { ...DEFAULT_TERMS2 },
        owners: { agent: "admin", admin: "agent" },
        agentTermSource: "\u8FD0\u884C/terms.json",
        adminTermSource: "\u4EBA\u683C/\u6211\u8FD9\u4E2A\u4EBA.md \xB7 ## \u79F0\u547C",
        agentTermEditable: true,
        adminTermEditable: false
      };
    },
    async updateTerms(params) {
      assertWritable();
      if (params && params.admin !== void 0) {
        throw new Error("\u300C\u5BF9\u7BA1\u7406\u5458\u7684\u79F0\u547C\u300D\u5F52\u4E3B\u4F1A\u8BDD\u81EA\u5DF1\u5199\uFF08\u5728\u300C\u6211\u8FD9\u4E2A\u4EBA\u300D\u7684 ## \u79F0\u547C \u91CC\uFF09\uFF0C\u7BA1\u7406\u5458\u53EA\u8BFB\uFF0C\u754C\u9762\u4E0D\u80FD\u6539");
      }
      let changed = false;
      if (params?.reset) {
        termsState.agent = DEFAULT_TERMS2.agent;
        changed = true;
      } else if (params?.agent !== void 0) {
        const text = String(params.agent).trim();
        if (text === "" || text === DEFAULT_TERMS2.agent) termsState.agent = DEFAULT_TERMS2.agent;
        else {
          if (hasSourceWord(text)) throw new Error("\u79F0\u547C\u91CC\u4E0D\u80FD\u518D\u51FA\u73B0\u300C\u667A\u80FD\u4F53\u300D\u6216\u65E7\u79F0\u300CAI\u300D");
          termsState.agent = text;
        }
        changed = true;
      }
      if (changed) {
        pushAudit({ time: (/* @__PURE__ */ new Date()).toISOString(), kind: "terms-changed", detail: "\u5BF9\u667A\u80FD\u4F53\u7684\u79F0\u547C \u2192 " + termsState.agent + " \xB7 via=ui", via: "ui" });
      }
      return {
        terms: { ...termsState },
        overridden: termsState.agent !== DEFAULT_TERMS2.agent ? ["agent"] : [],
        changed: termsState.agent !== DEFAULT_TERMS2.agent ? ["agent"] : [],
        notified: "followup"
      };
    },
    async schedule() {
      const entries = (state.schedule ?? []).map((entry) => ({ ...entry, inherited: true }));
      const tz = state.meta.timeZone || "Asia/Shanghai";
      const day = new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(/* @__PURE__ */ new Date());
      const wake = entries.find((e) => e.slot === "wake") ?? null;
      const sleep = entries.find((e) => e.slot === "sleep") ?? null;
      const meals = entries.filter((e) => e.slot === "meal").sort((a, b) => String(a.time).localeCompare(String(b.time)));
      const missing = [];
      const missingLabels = [];
      if (!wake) {
        missing.push("wake");
        missingLabels.push("\u9192\u6765");
      }
      if (!sleep) {
        missing.push("sleep");
        missingLabels.push("\u7761\u89C9");
      }
      if (meals.length === 0) {
        missing.push("meal");
        missingLabels.push("\u5403\u996D");
      }
      const mins = (t) => {
        const [h, m] = String(t).split(":").map(Number);
        return h * 60 + m;
      };
      const sleepMinutes = wake && sleep ? (mins(wake.time) - mins(sleep.time) + 1440) % 1440 : null;
      const calendar = buildMockScheduleCalendar(day, entries);
      const todayCell = calendar.days.find((item) => item.date === day);
      return {
        day,
        source: "base",
        planned: false,
        plannedAt: null,
        inherit: { wake: true, sleep: true, meals: true },
        baseCount: entries.length,
        entries,
        foundation: {
          complete: missing.length === 0,
          missing,
          missingLabels,
          issues: [],
          sleepMinutes,
          wake: wake ? { id: wake.id, time: wake.time } : null,
          sleep: sleep ? { id: sleep.id, time: sleep.time } : null,
          meals: meals.map((m) => ({ id: m.id, time: m.time })),
          tomorrowWake: null
        },
        relay: {
          active: true,
          firstWake: { id: `mock-wake-${day}`, kind: "wake", date: day, time: "07:30", event: "\u9192\u6765" },
          rest: todayCell?.rest ?? null
        },
        calendar
      };
    },
    /** 醒来页预览（示例）：按示例数据现算，与宿主 lib/returning.js 同口径。 */
    async returningPreview() {
      return mockReturningPreview();
    },
    /** 休息段状态（示例数据里永远不在休息；真实状态由宿主按醒睡接力算）。 */
    async restState() {
      return {
        resting: false,
        mainSessionId: null,
        since: null,
        until: null,
        window: "",
        now: (/* @__PURE__ */ new Date()).toISOString(),
        letters: [],
        deliveredCount: 0,
        limits: { maxChars: 500, maxItems: 10 }
      };
    },
    /** 示例数据里没有真的休息段；留话只在真实宿主里可用。 */
    async leaveRestLetter() {
      assertWritable();
      throw new Error("\u793A\u4F8B\u6570\u636E\u91CC\u4E0D\u5728\u4F11\u606F\u6BB5\uFF0C\u7559\u4E0D\u4E86\u8BDD");
    },
    async deleteRestLetter() {
      assertWritable();
      throw new Error("\u793A\u4F8B\u6570\u636E\u91CC\u6CA1\u6709\u4F11\u606F\u65F6\u7559\u8A00");
    },
    async hubAdmin() {
      const slotDefs = [
        { slot: "ear-mouth", title: "\u8033 + \u53E3", summary: "\u542C\u4F5C\u606F\u901A\u9053\uFF0C\u6536\u5230\u65E5\u7EC8\u4FE1\u53F7\u540E\u843D\u76D8\u81EA\u5DF1\u7684\u8FD0\u884C\u8D26\u3002", generic: false, module: { id: "dsh-ru-shi-wo-wen", name: "\u5982\u662F\u6211\u95FB", version: "0.1.2", capabilities: ["listen", "speak", "rest-state-reader", "rhythm-event-listener", "daily-close-handler"] } },
        { slot: "eyes", title: "\u773C", summary: "\u770B\u5C4F\u5E55\u3001\u9875\u9762\u4E0E\u753B\u9762\uFF1B\u4E0E\u5176\u4ED6\u69FD\u4F4D\u4E0D\u4E92\u65A5\u3002", generic: false, module: null },
        { slot: "hands-feet", title: "\u624B + \u811A", summary: "\u64CD\u4F5C\u754C\u9762\u3001\u79FB\u52A8\u4E0E\u6267\u884C\uFF1B\u5408\u4F53\u69FD\u3002", generic: false, module: null },
        { slot: "blank-1", title: "\u7A7A\u767D\u69FD\u4F4D", summary: "\u901A\u7528\u7A7A\u4F4D\uFF1B\u5668\u5B98\u63A5\u5165\u540E\u663E\u793A\u5176\u8EAB\u4EFD\u3002", generic: true, module: null },
        { slot: "blank-2", title: "\u7A7A\u767D\u69FD\u4F4D", summary: "\u901A\u7528\u7A7A\u4F4D\uFF1B\u5668\u5B98\u63A5\u5165\u540E\u663E\u793A\u5176\u8EAB\u4EFD\u3002", generic: true, module: null },
        { slot: "blank-3", title: "\u7A7A\u767D\u69FD\u4F4D", summary: "\u901A\u7528\u7A7A\u4F4D\uFF1B\u5668\u5B98\u63A5\u5165\u540E\u663E\u793A\u5176\u8EAB\u4EFD\u3002", generic: true, module: null },
        { slot: "blank-4", title: "\u7A7A\u767D\u69FD\u4F4D", summary: "\u901A\u7528\u7A7A\u4F4D\uFF1B\u5668\u5B98\u63A5\u5165\u540E\u663E\u793A\u5176\u8EAB\u4EFD\u3002", generic: true, module: null }
      ];
      const resting = false;
      return {
        available: true,
        package: "dsh-ru-wo-su-shu",
        version: "0.9.4",
        title: "\u5982\u6211\u6240\u4E66 \xB7 \u4E2D\u67A2",
        service: "shengWuZhong",
        namespace: "shengWuZhong",
        protocol: 1,
        scheduleOffSlots: [...hubScheduleOffSlots],
        disabledSlots: [...hubScheduleOffSlots],
        connections: clone(hubConnections),
        lifecycleFile: "\u8FD0\u884C/\u4E2D\u67A2/\u5668\u5B98\u63A5\u5165\u8BB0\u5F55.jsonl",
        management: {
          scheduleToggle: true,
          slotToggle: true,
          rhythmRefresh: true,
          lifecycleLimit: 50,
          scheduleGate: true,
          dailyCloseSignal: "daily-close",
          scheduleBoundaryEvents: ["sleep", "rest-start", "rest-end", "wake"],
          scheduleEvents: ["sleep", "rest-start", "rest-end", "wake", "reminder"],
          organEvents: ["sleep", "rest-start", "rest-end", "wake", "reminder", "daily-close"],
          note: "\u5F00\u5173\u53EA\u505C\u6B62\u7EE7\u7EED\u5411\u8BE5\u5668\u5B98\u4F20\u9012\u4F5C\u606F / \u8282\u5F8B\u4FE1\u606F\uFF0C\u4E0D\u65AD\u5F00\u63D2\u4EF6\u767B\u8BB0\uFF0C\u4E5F\u4E0D\u5F71\u54CD\u9192\u6765\u9875\u4E3B\u52A8\u91C7\u96C6\uFF1B\u771F\u5B9E rofm \u65E5\u7EC8\uFF08\u542B\u505C\u673A\u8865\u8DD1\uFF09\u6210\u529F\u540E\u4F1A\u53E6\u53D1 daily-close \u4FE1\u53F7\u3002\u63A5\u5165\u8BB0\u5F55\u53EA\u4FDD\u5B58\u5668\u5B98\u771F\u5B9E\u63A5\u5165\u4E0E\u65AD\u5F00\uFF0C\u5668\u5B98\u81EA\u8EAB\u8FD0\u884C\u8D26\u7531\u5668\u5B98\u63D2\u4EF6\u8BB0\u5F55\u3002"
        },
        state: {
          resting,
          phase: "active",
          day: "2026-12-26",
          time: "10:30",
          timeZone: "Asia/Shanghai",
          window: "23:30\u201307:30",
          relayActive: true,
          mainDesk: { sessionId: "desk-main", locked: true, title: "\u4E3B\u684C", source: "front-desk" },
          next: { kind: "sleep", date: "2026-12-26", time: "23:30", source: "schedule" }
        },
        slots: slotDefs.map((item, order) => {
          const scheduleEnabled = !hubScheduleOffSlots.has(item.slot);
          return {
            slot: item.slot,
            order,
            title: item.title,
            summary: item.summary,
            reserved: item.slot === "eyes" || item.slot === "hands-feet",
            generic: item.generic,
            overlaps: [],
            scheduleEnabled,
            eventEnabled: scheduleEnabled,
            schedulePaused: resting,
            deliveryState: !item.module ? "empty" : !scheduleEnabled ? "schedule-off" : resting ? "schedule-paused" : "active",
            filled: Boolean(item.module),
            available: !item.module,
            blockedBy: null,
            module: item.module ? { ...item.module, slot: item.slot, registeredAt: "2026-12-26T01:10:00.000Z", hasOnEvent: true, hasWakeContent: false } : null
          };
        })
      };
    },
    async updateHubSlot(params) {
      assertWritable();
      if (params.eventEnabled) hubScheduleOffSlots.delete(params.slot);
      else hubScheduleOffSlots.add(params.slot);
      return this.hubAdmin();
    },
    async refreshHub() {
      assertWritable();
      return this.hubAdmin();
    },
    async updateDailyAt(params) {
      assertWritable();
      if (params.reset) state.meta.dailyAt = "23:55";
      else if (typeof params.dailyAt === "string" && params.dailyAt.trim() !== "") state.meta.dailyAt = params.dailyAt.trim();
      pushAudit({
        time: (/* @__PURE__ */ new Date()).toISOString(),
        kind: "daily-at-changed",
        detail: `\u65E5\u7EC8\u65F6\u95F4 \u2192 ${state.meta.dailyAt} \xB7 via=ui`,
        via: "ui"
      });
      return {
        dailyAt: state.meta.dailyAt,
        overridden: state.meta.dailyAt !== "23:55",
        default: "23:55",
        nextRunAt: "2026-12-18 23:55"
      };
    },
    async updateWeeklyReview(params) {
      assertWritable();
      if (params.reset) Object.assign(weeklyState, weeklyDefaults);
      if (params.enabled !== void 0) weeklyState.enabled = Boolean(params.enabled);
      if (params.weekday !== void 0) {
        if (!Number.isInteger(params.weekday) || params.weekday < 0 || params.weekday > 6) throw new Error("weekday \u5FC5\u987B\u662F 0\uFF08\u5468\u65E5\uFF09\u5230 6\uFF08\u5468\u516D\uFF09");
        weeklyState.weekday = params.weekday;
      }
      if (params.time !== void 0) {
        if (!/^([01]\d|2[0-3]):([0-5]\d)$/.test(params.time.trim())) throw new Error("time \u5FC5\u987B\u662F HH:mm\uFF0824 \u5C0F\u65F6\u5236\uFF09");
        weeklyState.time = params.time.trim();
      }
      pushAudit({ time: (/* @__PURE__ */ new Date()).toISOString(), kind: "weekly-review-changed", detail: `\u5468\u56DE\u987E \u2192 ${weekdayName(weeklyState.weekday)} ${weeklyState.time} \xB7 via=ui`, via: "ui" });
      return {
        ...weeklyState,
        overridden: weeklyState.enabled !== weeklyDefaults.enabled || weeklyState.weekday !== weeklyDefaults.weekday || weeklyState.time !== weeklyDefaults.time,
        default: { ...weeklyDefaults },
        nextRunAt: weeklyState.enabled ? `\u793A\u4F8B ${weekdayName(weeklyState.weekday)} ${weeklyState.time}` : null
      };
    },
    async changeRoot(params) {
      assertWritable();
      const root = String(params?.root ?? "").trim();
      if (root === "") throw new Error("\u65B0\u6839\u76EE\u5F55\u4E0D\u80FD\u4E3A\u7A7A");
      pushAudit({ time: (/* @__PURE__ */ new Date()).toISOString(), kind: "root-changed", detail: `\u6839\u76EE\u5F55 \u2192 ${root}${params?.migrate ? "\uFF08\u6574\u5C4B\u590D\u5236\uFF09" : ""} \xB7 via=ui`, via: "ui" });
      return { root, previousRoot: "~/.dsh/ru-wo-su-shu", migrated: params?.migrate === true, requiresRestart: true };
    },
    async moving() {
      if (moveExportReq && moveExportReq.status === "pending") {
        if (Date.now() > Date.parse(moveExportReq.expiresAt)) {
          moveExportReq = { ...moveExportReq, status: "expired" };
        } else if (moveExportAutoAt !== null && Date.now() >= moveExportAutoAt) {
          const nowIso = (/* @__PURE__ */ new Date()).toISOString();
          const fileName = `\u5982\u6211\u6240\u4E66-\u642C\u5BB6-${nowIso.slice(0, 10).replace(/-/g, "")}.zip`;
          const pkg = { fileName, file: `\u8FD0\u884C/\u642C\u5BB6/${fileName}`, bytes: 24680, sha256: "\u793A\u4F8B", createdAt: nowIso };
          moveExportReq = { ...moveExportReq, status: "packaged", aiAgreed: true, aiAgreedAt: nowIso, aiReason: "\u540C\u610F\uFF0C\u539F\u6837\u8F6C\u8FD0", package: pkg };
          moveLast = { fileName, bytes: 24680, sha256: "\u793A\u4F8B", createdAt: nowIso, counts: { files: 42, bytes: 24680, persona: 3, segments: 17, keyring: state.keyring.length }, homeName: "\u793A\u4F8B\u4F4F\u5904" };
          pushAudit({ time: nowIso, kind: "house-move-export-approved", detail: "\u6574\u5C4B\u5BFC\u51FA\uFF08\u542B\u9ED1\u76D2\uFF09\xB7 \u4E3B\u4F1A\u8BDD\u540C\u610F \xB7 via=ui", via: "ui" });
          pushAudit({ time: nowIso, kind: "house-move-exported", detail: "\u6574\u5C4B\u6253\u5305\uFF08\u542B\u9ED1\u76D2\uFF0C\u793A\u4F8B\uFF09 \xB7 via=ui", via: "ui" });
        }
      }
      return {
        home: { pristine: false, segments: state.days.length, originals: state.days.length, shared: 3, private: 2, keyring: state.keyring.length, persona: 3, spaces: 4, publicArea: (state.publicArea ?? []).reduce((n, r) => n + 1 + (r.items?.length ?? 0), 0) },
        checkout: { request: checkoutRequest, windowMs: 18e5 },
        moveExport: { request: moveExportReq, windowMs: 18e5, blackbox: { files: 2, bytes: 4096 } },
        move: moveLast,
        rofm: { lastRunAt: lastRofmAt, running: false, sealed: sealState.sealed },
        seal: { ...sealState },
        backups: mockBackupStats(),
        archiveUsage: {
          audit: { bytes: 128 * 1024, files: 3 },
          backups: { ...mockBackupStats(), keep: 15 }
        },
        limits: { downloadBase64: 10 * 1024 * 1024 }
      };
    },
    async sealHome(params = {}) {
      if (sealState.sealed) return { seal: { ...sealState }, changed: false };
      sealState = { sealed: true, at: (/* @__PURE__ */ new Date()).toISOString(), note: (params.note ?? "").trim().slice(0, 200), sealedBy: "admin", retired: false, irreversible: false };
      pushAudit({ time: (/* @__PURE__ */ new Date()).toISOString(), kind: "house-sealed", detail: "\u539F\u5C4B\u5DF2\u5C01\u5B58\uFF08\u793A\u4F8B\uFF09 \xB7 via=ui", via: "ui" });
      return { seal: { ...sealState }, changed: true };
    },
    async unsealHome() {
      if (!sealState.sealed) return { seal: { ...sealState }, changed: false };
      if (sealState.retired) throw new Error("\u8FD9\u4E2A\u5BB6\u5DF2\u7ECF\u968F\u9000\u623F\u6C38\u4E45\u5C01\u5B58\uFF08\u4E0D\u53EF\u9006\uFF09\uFF0C\u4E0D\u80FD\u89E3\u9664\u5C01\u5B58\uFF1B\u539F\u5C4B\u4FDD\u6301\u53EA\u8BFB\uFF0C\u884C\u674E\u5305\u5DF2\u4EA4\u4ED8\u3002");
      sealState = { sealed: false, at: null, note: "" };
      pushAudit({ time: (/* @__PURE__ */ new Date()).toISOString(), kind: "house-unsealed", detail: "\u5DF2\u89E3\u9664\u5C01\u5B58\uFF08\u793A\u4F8B\uFF09 \xB7 via=ui", via: "ui" });
      return { seal: { ...sealState }, changed: true };
    },
    async exportMove(params) {
      assertWritable();
      if (moveExportReq && (moveExportReq.status === "pending" || moveExportReq.status === "packaged")) {
        return { needsConsent: true, request: moveExportReq, windowMs: 18e5, existing: true, blackbox: { files: 2, bytes: 4096 } };
      }
      const now = /* @__PURE__ */ new Date();
      const nowIso = now.toISOString();
      moveExportReq = {
        id: "me-demo001",
        reason: String(params?.reason ?? "").trim(),
        createdAt: nowIso,
        expiresAt: new Date(now.getTime() + 18e5).toISOString(),
        aiAgreed: false,
        aiAgreedAt: null,
        aiReason: "",
        status: "pending",
        blackboxFiles: 2,
        package: null
      };
      moveExportAutoAt = Date.now() + 5e3;
      pushAudit({ time: nowIso, kind: "house-move-export-requested", detail: "\u6574\u5C4B\u5BFC\u51FA\uFF08\u542B\u9ED1\u76D2 2 \u4E2A\u6587\u4EF6\uFF09\xB7 \u7B49\u4E3B\u4F1A\u8BDD\u540C\u610F \xB7 via=ui", via: "ui" });
      pushNotice({ time: nowIso, kind: "house-move-export-requested", summary: "\u7BA1\u7406\u5458\u7533\u8BF7\u6574\u5C4B\u5BFC\u51FA\uFF08\u542B\u9ED1\u76D2 2 \u4E2A\u6587\u4EF6\uFF09\uFF0C\u8BF7\u4E3B\u4F1A\u8BDD\u8C03\u7528 agree_house_move \u540C\u610F\u6216\u4E0D\u540C\u610F", mode: "followup", sessionId: "\u4E3B\u4F1A\u8BDD" });
      return { needsConsent: true, request: moveExportReq, windowMs: 18e5, blackbox: { files: 2, bytes: 4096 } };
    },
    async cancelMoveExport(params) {
      assertWritable();
      if (!moveExportReq || moveExportReq.status !== "pending") throw new Error("\u6CA1\u6709\u5F85\u5904\u7406\u7684\u6574\u5C4B\u5BFC\u51FA\u7533\u8BF7\uFF08\u5DF2\u6253\u5305\u6216\u5DF2\u7ED3\u675F\u7684\u4E0D\u80FD\u64A4\u56DE\uFF09");
      moveExportReq = { ...moveExportReq, status: "cancelled" };
      moveExportAutoAt = null;
      pushAudit({ time: (/* @__PURE__ */ new Date()).toISOString(), kind: "house-move-export-cancelled", detail: (params?.reason ? params.reason + " \xB7 " : "") + "\u7BA1\u7406\u5458\u64A4\u56DE \xB7 via=ui", via: "ui" });
      return { request: moveExportReq, windowMs: 18e5 };
    },
    async downloadMove() {
      return { tooLarge: false, fileName: moveLast?.fileName ?? "\u5982\u6211\u6240\u4E66-\u642C\u5BB6-\u793A\u4F8B.zip", bytes: 22, base64: EMPTY_ZIP };
    },
    async requestCheckout(params = {}) {
      assertWritable();
      const selection = {
        audit: params.audit === "take" || params.audit === "destroy" ? params.audit : "leave",
        backups: params.backups === "take" || params.backups === "destroy" ? params.backups : "leave"
      };
      if (checkoutRequest && (checkoutRequest.status === "pending" || checkoutRequest.status === "approved")) {
        if (checkoutRequest.by === "ai") {
          checkoutRequest.adminAgreed = true;
          checkoutRequest.selection = { ...checkoutRequest.selection ?? { audit: "leave", backups: "leave" }, ...selection };
          checkoutRequest.status = "packaged";
          checkoutRequest.package = mockPackage(checkoutRequest.selection);
        } else if (!checkoutRequest.aiAgreed) {
          checkoutRequest.selection = { ...checkoutRequest.selection ?? { audit: "leave", backups: "leave" }, ...selection };
        }
        return { request: checkoutRequest, windowMs: 18e5 };
      }
      checkoutRequest = {
        id: "co-\u793A\u4F8B0001",
        by: "admin",
        reason: params.reason ?? "",
        createdAt: (/* @__PURE__ */ new Date()).toISOString(),
        expiresAt: new Date(Date.now() + 18e5).toISOString(),
        adminAgreed: true,
        aiAgreed: false,
        selection,
        status: "pending",
        delivered: false,
        deliveredAt: null,
        deliveredBy: null,
        canConfirmDelivery: false,
        package: null
      };
      return { request: checkoutRequest, windowMs: 18e5 };
    },
    async approveCheckout(params = {}) {
      assertWritable();
      if (!checkoutRequest) throw new Error("\u6CA1\u6709\u5F85\u5904\u7406\u7684\u9000\u623F\u7533\u8BF7");
      if (params.approve === false) checkoutRequest.status = "denied";
      else {
        const override = {};
        if (params.audit === "leave" || params.audit === "take" || params.audit === "destroy") override.audit = params.audit;
        if (params.backups === "leave" || params.backups === "take" || params.backups === "destroy") override.backups = params.backups;
        checkoutRequest.selection = { ...checkoutRequest.selection ?? { audit: "leave", backups: "leave" }, ...override };
        checkoutRequest.adminAgreed = true;
        checkoutRequest.aiAgreed = true;
        checkoutRequest.status = "packaged";
        checkoutRequest.package = mockPackage(checkoutRequest.selection);
        checkoutRequest.canConfirmDelivery = true;
        if (mockBackupRuns > 15) mockBackupRuns = 15;
      }
      return { request: checkoutRequest, windowMs: 18e5 };
    },
    async cancelCheckout() {
      assertWritable();
      if (checkoutRequest && checkoutRequest.status !== "packaged" && checkoutRequest.status !== "delivered") checkoutRequest.status = "cancelled";
      return { request: checkoutRequest, windowMs: 18e5 };
    },
    async retryCheckoutPackage() {
      assertWritable();
      if (!checkoutRequest) throw new Error("\u8FD8\u6CA1\u6709\u9000\u623F\u7533\u8BF7");
      if (checkoutRequest.status === "delivered") throw new Error("\u884C\u674E\u5305\u5DF2\u7ECF\u786E\u8BA4\u4EA4\u4ED8\uFF0C\u4E0D\u80FD\u91CD\u65B0\u6253\u5305");
      checkoutRequest.status = "packaged";
      checkoutRequest.canConfirmDelivery = true;
      checkoutRequest.package = mockPackage(checkoutRequest.selection);
      return { request: checkoutRequest, windowMs: 18e5 };
    },
    async confirmCheckoutDelivered() {
      if (!checkoutRequest) throw new Error("\u6CA1\u6709\u9000\u623F\u7533\u8BF7");
      if (checkoutRequest.status === "delivered") {
        return { request: checkoutRequest, seal: { ...sealState }, changed: false, alreadyDelivered: true, destroyed: { audit: false, backups: false } };
      }
      if (checkoutRequest.status !== "packaged") throw new Error("\u884C\u674E\u5305\u8FD8\u6CA1\u751F\u6210\u5E76\u901A\u8FC7\u6821\u9A8C\uFF0C\u4E0D\u80FD\u786E\u8BA4\u4EA4\u4ED8");
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      const sel = checkoutRequest.selection ?? { audit: "leave", backups: "leave" };
      const destroyed = { audit: sel.audit === "destroy", backups: sel.backups === "destroy" };
      sealState = {
        sealed: true,
        at: nowIso,
        note: "\u9000\u623F\u786E\u8BA4\u4EA4\u4ED8\uFF0C\u539F\u5C4B\u6C38\u4E45\u5C01\u5B58",
        sealedBy: "admin",
        retired: true,
        irreversible: true,
        retiredAt: nowIso,
        retiredBy: "house-checkout",
        retiredReason: "\u9000\u623F\u884C\u674E\u5305\u5DF2\u786E\u8BA4\u4EA4\u4ED8",
        checkoutId: checkoutRequest.id
      };
      if (destroyed.backups) mockBackupRuns = 0;
      checkoutRequest.status = "delivered";
      checkoutRequest.delivered = true;
      checkoutRequest.deliveredAt = nowIso;
      checkoutRequest.deliveredBy = "admin";
      checkoutRequest.canConfirmDelivery = false;
      pushAudit({ time: nowIso, kind: "house-checkout-delivered", detail: "\u9000\u623F\u884C\u674E\u5305\u5DF2\u786E\u8BA4\u4EA4\u4ED8\uFF08\u793A\u4F8B\uFF09\xB7 \u539F\u5C4B\u6C38\u4E45\u5C01\u5B58\u3001\u9500\u94A5\u5319 \xB7 via=ui", via: "ui" });
      pushAudit({ time: nowIso, kind: "house-checkout-retired", detail: "\u539F\u5C4B\u6C38\u4E45\u5C01\u5B58\uFF08\u4E0D\u53EF\u9006\uFF0C\u793A\u4F8B\uFF09", via: "ui" });
      return { request: checkoutRequest, seal: { ...sealState }, changed: true, alreadyDelivered: false, destroyed };
    },
    async downloadCheckout() {
      return { tooLarge: false, fileName: "\u5982\u6211\u6240\u4E66-\u9000\u623F-\u793A\u4F8B.zip", bytes: 22, base64: EMPTY_ZIP };
    },
    async inspectPackage() {
      return {
        fileName: "\u5982\u6211\u6240\u4E66-\u9000\u623F-\u793A\u4F8B.zip",
        kind: "checkout",
        createdAt: (/* @__PURE__ */ new Date()).toISOString(),
        homeName: "\u793A\u4F8B\u4F4F\u5904",
        counts: { files: 18, bytes: 12345, persona: 3, segments: 8, keyring: 5 },
        files: 18,
        bytes: 22,
        hasConsent: true,
        includesPrivateSpaces: true
      };
    },
    async checkinPackage() {
      assertWritable();
      pushAudit({ time: (/* @__PURE__ */ new Date()).toISOString(), kind: "house-checkin", detail: "\u4E00\u952E\u5165\u4F4F\uFF08\u793A\u4F8B\uFF09 \xB7 via=ui", via: "ui" });
      return {
        kind: "checkout",
        imported: 18,
        bytes: 12345,
        backup: null,
        before: { pristine: true, segments: 0, originals: 0, shared: 0, private: 0, keyring: 0, persona: 0, spaces: 0 },
        after: { pristine: false, segments: 8, originals: 2, shared: 1, private: 1, keyring: 5, persona: 3, spaces: 4 },
        homeName: "\u793A\u4F8B\u4F4F\u5904",
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      };
    },
    async constitution() {
      if (constitutionState.draft && constitutionState.draft.adminSign && !constitutionState.draft.agentSign && constitutionAutoAgentAt !== null && Date.now() >= constitutionAutoAgentAt) {
        constitutionState.draft.agentSign = { at: (/* @__PURE__ */ new Date()).toISOString(), reason: "\u540C\u610F\uFF08\u793A\u4F8B\u91CC\u6A21\u62DF\u4E3B\u4F1A\u8BDD\u7B7E\u7F72\uFF09" };
        constitutionAutoAgentAt = null;
        mockActivateConstitution();
      }
      return mockConstitutionView();
    },
    /** 管理员起草 / 替换 0 级宪法草案。 */
    async saveConstitutionDraft(params) {
      assertWritable();
      const text = String(params?.content ?? "").trim();
      if (text === "") throw new Error("\u8349\u6848\u6B63\u6587\u4E0D\u80FD\u662F\u7A7A\u7684");
      if (text.length > 2e4) throw new Error("0 \u7EA7\u5BAA\u6CD5\u8349\u6848\u6700\u591A 20000 \u5B57");
      const now = (/* @__PURE__ */ new Date()).toISOString();
      constitutionState.draft = {
        text,
        hash: mockHash(text),
        by: "admin",
        at: now,
        reason: String(params?.reason ?? "").trim().slice(0, 200),
        adminSign: null,
        agentSign: null
      };
      constitutionAutoAgentAt = null;
      pushAudit({ time: now, kind: "constitution-draft-proposed", detail: "by=admin \xB7 \u5F85\u53CC\u65B9\u7B7E\u7F72 \xB7 via=ui", via: "ui" });
      pushNotice({ time: now, kind: "constitution-draft-proposed", summary: "\u7BA1\u7406\u5458\u8D77\u8349\u4E86 0 \u7EA7\u5BAA\u6CD5\u8349\u6848\uFF0C\u8BF7\u4E3B\u4F1A\u8BDD\u7528 propose_constitution \u67E5\u770B\u3001sign_constitution \u7B7E\u7F72\u6216\u5426\u51B3", mode: "followup", sessionId: "\u4E3B\u4F1A\u8BDD" });
      return mockConstitutionView();
    },
    /** 管理员签署（approve=false = 否决，草案作废）；双方都签才生效。 */
    async signConstitution(params) {
      assertWritable();
      const draft = constitutionState.draft;
      if (!draft) throw new Error("\u6CA1\u6709\u5F85\u7B7E\u7F72\u7684 0 \u7EA7\u5BAA\u6CD5\u8349\u6848");
      const approve = params?.approve !== false;
      const now = (/* @__PURE__ */ new Date()).toISOString();
      const reason = String(params?.reason ?? "").trim().slice(0, 200);
      if (!approve) {
        constitutionState.draft = null;
        constitutionAutoAgentAt = null;
        pushAudit({ time: now, kind: "constitution-draft-rejected", detail: "by=admin" + (reason ? " \xB7 " + reason : "") + " \xB7 via=ui", via: "ui" });
        return mockConstitutionView();
      }
      draft.adminSign = { at: now, reason };
      if (draft.agentSign) {
        constitutionAutoAgentAt = null;
        mockActivateConstitution();
      } else {
        constitutionAutoAgentAt = Date.now() + 4e3;
        pushAudit({ time: now, kind: "constitution-signed", detail: "by=admin \xB7 \u7B49\u4E3B\u4F1A\u8BDD\u7B7E\u7F72 \xB7 via=ui", via: "ui" });
      }
      return mockConstitutionView();
    }
  };
  function mockConstitutionView() {
    const version = constitutionState.version;
    const rulesNow = state.constitution.slice();
    const draft = constitutionState.draft;
    const header = `<!-- \u5982\u6211\u6240\u4E66 \xB7 0 \u7EA7\u5BAA\u6CD5 \xB7 \u7B2C ${version} \u7248 \xB7 \u53CC\u65B9\u540C\u610F\u4E8E ${constitutionState.agreedOn} -->
`;
    const body = `# 0 \u7EA7\u5BAA\u6CD5\uFF08\u5982\u6211\u6240\u4E66\uFF09

> \u7EA2\u7EBF\u5185\u5BB9\uFF0C\u7531\u7BA1\u7406\u5458\u4E0E\u4E3B\u4F1A\u8BDD\u5171\u540C\u8D77\u8349\u3001\u53CC\u65B9\u7B7E\u7F72\u540E\u751F\u6548\u3002\u89E6\u53CA\u672C\u6587\u4EF6\u3001\u7EA6\u5B9A\u6216\u7EA2\u7EBF\u5185\u5BB9\uFF0C\u8981\u5546\u91CF\uFF0C\u4E0D\u80FD\u5355\u72EC\u505A\u51B3\u5B9A\u3002

${rulesNow.map((r, i) => `${i + 1}. ${r}`).join("\n")}
`;
    const draftView = draft ? {
      text: draft.text,
      hash: draft.hash,
      by: draft.by,
      at: draft.at,
      reason: draft.reason,
      adminSigned: Boolean(draft.adminSign),
      agentSigned: Boolean(draft.agentSign),
      adminSign: draft.adminSign,
      agentSign: draft.agentSign,
      waitingFor: draft.adminSign && draft.agentSign ? "both" : draft.adminSign ? "agent" : draft.agentSign ? "admin" : "both"
    } : null;
    return {
      rel: "~/.dsh/AGENTS.md",
      mirrorRel: "0\u7EA7\u5BAA\u6CD5/AGENTS.md",
      draftRel: "0\u7EA7\u5BAA\u6CD5/\u8349\u6848.md",
      global: true,
      content: header + body,
      rules: rulesNow,
      mirrorInSync: true,
      active: true,
      activeVersion: version,
      activeAt: constitutionState.agreedOn,
      version: { version, agreedOn: constitutionState.agreedOn },
      draft: draftView,
      suggestions: state.constitution.slice(),
      history: constitutionState.history.slice()
    };
  }
  function mockActivateConstitution() {
    const draft = constitutionState.draft;
    if (!draft) return;
    const now = /* @__PURE__ */ new Date();
    const y = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const dd = String(now.getDate()).padStart(2, "0");
    const today = `${y}-${mm}-${dd}`;
    const prev = constitutionState.version;
    const rules = draft.text.split("\n").map((line) => /^\s*\d+\s*[.、)]\s+(.+)$/.exec(line)?.[1]?.trim() ?? "").filter(Boolean);
    if (rules.length > 0) state.constitution = rules;
    constitutionState.history.unshift({ name: `\u7B2C${prev}\u7248.md`, version: prev, rel: `0\u7EA7\u5BAA\u6CD5/\u5386\u53F2/\u7B2C${prev}\u7248.md` });
    constitutionState.version = prev + 1;
    constitutionState.agreedOn = today;
    constitutionState.draft = null;
    constitutionAutoAgentAt = null;
    pushAudit({ time: now.toISOString(), kind: "constitution-activated", detail: `\u7B2C ${prev + 1} \u7248 \xB7 \u53CC\u65B9\u540C\u610F\u4E8E ${today} \xB7 via=ui`, via: "ui" });
    pushNotice({ time: now.toISOString(), kind: "constitution-activated", summary: `0 \u7EA7\u5BAA\u6CD5\u7B2C ${prev + 1} \u7248\u5DF2\u751F\u6548\uFF08\u53CC\u65B9\u7B7E\u7F72\u4E8E ${today}\uFF09`, mode: "followup", sessionId: "\u4E3B\u4F1A\u8BDD" });
  }
  function mockHash(text) {
    let h = 2166136261;
    for (let i = 0; i < text.length; i += 1) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return "h" + h.toString(16);
  }
  return service;
}
function suggestionsOf(keyring) {
  const counts = { hot: 0, warm: 0, cold: 0, sunk: 0 };
  for (const e of keyring) counts[e.t] += 1;
  const out = [];
  if (counts.hot > 10) out.push(`\u70ED\u6863 ${counts.hot} \u6761\uFF0C\u8D85\u8FC7\u4E0A\u9650 10\uFF0C\u5EFA\u8BAE\u628A\u957F\u671F\u4E0D\u7528\u7684\u964D\u5230\u6E29/\u51B7`);
  if (counts.hot < 5) out.push(`\u70ED\u6863 ${counts.hot} \u6761\uFF0C\u5C11\u4E8E\u5EFA\u8BAE\u4E0B\u9650 5\uFF0C\u53EF\u628A\u5E38\u7528\u5173\u952E\u8BCD\u5347\u5230\u70ED`);
  if (counts.warm > 25) out.push(`\u6E29\u6863 ${counts.warm} \u6761\uFF0C\u8D85\u8FC7\u4E0A\u9650 25\uFF0C\u5EFA\u8BAE\u628A\u4F4E\u9891\u7684\u964D\u5230\u51B7`);
  const stale = keyring.filter((e) => e.t === "hot" && (e.hits ?? 0) === 0);
  if (stale.length) out.push(`\u70ED\u6863\u4E2D\u6709 ${stale.length} \u6761\u4ECE\u672A\u547D\u4E2D\uFF1A${stale.slice(0, 8).map((e) => e.k).join("\u3001")}`);
  return out;
}
function renderLayer(day, layer) {
  const cn = `${day.d.slice(0, 4)}\u5E74${day.d.slice(5, 7)}\u6708${day.d.slice(8, 10)}\u65E5`;
  if (layer === "shared") {
    return `# \u5171\u540C\u65E5\u8BB0 ${cn}

## \u667A\u80FD\u4F53

${day.sharedAI ?? ""}

## \u7BA1\u7406\u5458

${day.sharedAdmin ?? ""}
`;
  }
  if (layer === "priv") {
    const text = typeof day.privText === "string" ? day.privText : "";
    return `# \u79C1\u4EBA\u65E5\u8BB0 ${cn}

${text}
`;
  }
  const lines = [
    `# ${cn} \u2014 ${layer === "\u8868" ? "\u8868\u5C42\u539F\u6587" : "\u91CC\u5C42\u539F\u6587"}`,
    "",
    "> \u7531 rofm \u751F\u6210\uFF1B\u540C\u4E00\u6279\u4E8B\u4EF6\u91CD\u8DD1\u5F97\u5230\u5B8C\u5168\u76F8\u540C\u7684\u6587\u4EF6\u3002",
    ""
  ];
  for (const t of day.talk ?? []) {
    lines.push(`## ${t.t} ${t.who}`, "", t.tx, "");
  }
  if (layer === "\u91CC") {
    for (const tool of day.tools ?? []) {
      lines.push(`### ${tool.t} \u5DE5\u5177\u8C03\u7528 ${tool.name}`, "", "```json", tool.args ?? "{}", "```", "");
    }
  }
  for (const x of (layer === "\u8868" ? day.tableExtra : layer === "\u91CC" ? day.innerExtra : null) ?? []) {
    lines.push(`## \u5BFC\u5165\uFF1A${x.name}`, "", x.tx, "");
  }
  return `${lines.join("\n").trimEnd()}
`;
}

// client/src/service.ts
var BridgeError = class extends Error {
  constructor(message) {
    super(message);
    this.name = "BridgeError";
  }
};
function createHttpService(boot) {
  const call = async (method, args = {}, method2) => {
    const headers = { "content-type": "application/json" };
    if (boot.token) headers["x-ru-wo-su-shu-token"] = boot.token;
    const useGet = method2 === "GET" || method2 === void 0 && GET_SAFE_METHODS.has(method);
    const url = useGet ? `${boot.api}/${method}` : `${boot.api}/${method}`;
    const res = await fetch(url, {
      method: useGet ? "GET" : "POST",
      headers,
      body: useGet ? void 0 : JSON.stringify(args ?? {})
    });
    if (!res.ok) throw new BridgeError(`\u6865\u8FD4\u56DE HTTP ${res.status}`);
    const payload = await res.json();
    if (!payload.ok) throw new BridgeError(payload.error ?? "\u8C03\u7528\u5931\u8D25");
    return payload.result;
  };
  return {
    meta: () => call("meta"),
    overview: () => call("overview"),
    dates: (params) => call("dates", params),
    read: (params) => call("read", params),
    declareOpen: (params) => call("declareOpen", params),
    keyring: () => call("keyring"),
    requestTierChange: (params) => call("requestTierChange", params),
    cancelTierRequest: (params) => call("cancelTierRequest", params),
    promoteCandidate: (params) => call("promoteCandidate", params),
    recall: (params) => call("recall", params),
    notices: (params) => call("notices", params),
    audit: (params) => call("audit", params),
    rofmReports: (params) => call("rofmReports", params),
    rofmRun: (params) => call("rofmRun", params),
    rofmSelfCheck: (params) => call("rofmSelfCheck", params),
    runCleanup: (params) => call("runCleanup", params),
    config: () => call("config"),
    frontDesk: () => call("frontDesk"),
    requestFrontDesk: (params) => call("requestFrontDesk", params),
    cancelFrontDeskRequest: (params = {}) => call("cancelFrontDeskRequest", params),
    emergencySetMainDesk: (params) => call("emergencySetMainDesk", params),
    updateFrontDeskTemplates: (params) => call("updateFrontDeskTemplates", params),
    constitution: () => call("constitution"),
    saveConstitutionDraft: (params) => call("saveConstitutionDraft", params),
    signConstitution: (params) => call("signConstitution", params),
    persona: () => call("persona"),
    updateHumanImpression: (params) => call("updateHumanImpression", params),
    attic: (params) => call("attic", params),
    atticSweep: (params) => call("atticSweep", params),
    atticRestore: (params) => call("atticRestore", params),
    atticRead: (params) => call("atticRead", params),
    memoryRest: () => call("memoryRest"),
    requestMemoryRestOpen: (params) => call("requestMemoryRestOpen", params),
    allowHumanImpressionRead: () => call("allowHumanImpressionRead"),
    spaces: () => call("spaces"),
    spaceList: (params) => call("spaceList", params),
    spaceRead: (params) => call("spaceRead", params),
    publicArea: () => call("publicArea"),
    createPublicRoom: (params) => call("createPublicRoom", params),
    updatePublicRoom: (params) => call("updatePublicRoom", params),
    putPublicFile: (params) => call("putPublicFile", params),
    readPublicFile: (params) => call("readPublicFile", params),
    deletePublicFile: (params) => call("deletePublicFile", params),
    requestPublicRoomDelete: (params) => call("requestPublicRoomDelete", params),
    decidePublicRoomDelete: (params) => call("decidePublicRoomDelete", params),
    cancelPublicRoomDelete: (params) => call("cancelPublicRoomDelete", params),
    writeSharedDiary: (params) => call("writeSharedDiary", params),
    importFile: (params) => call("importFile", params),
    importPersona: (params) => call("importPersona", params),
    revertPersonaImport: (params) => call("revertPersonaImport", params),
    updateCompaction: (params) => call("updateCompaction", params),
    terms: () => call("terms"),
    updateTerms: (params) => call("updateTerms", params),
    schedule: () => call("schedule"),
    returningPreview: () => call("returningPreview"),
    restState: () => call("restState"),
    leaveRestLetter: (params) => call("leaveRestLetter", params),
    deleteRestLetter: (params) => call("deleteRestLetter", params),
    hubAdmin: () => call("hubAdmin"),
    updateHubSlot: (params) => call("updateHubSlot", params),
    refreshHub: () => call("refreshHub"),
    updateDailyAt: (params) => call("updateDailyAt", params),
    updateWeeklyReview: (params) => call("updateWeeklyReview", params),
    changeRoot: (params) => call("changeRoot", params),
    moving: () => call("moving"),
    sealHome: (params) => call("sealHome", params),
    unsealHome: () => call("unsealHome"),
    exportMove: (params) => call("exportMove", params),
    cancelMoveExport: (params) => call("cancelMoveExport", params),
    downloadMove: () => call("downloadMove"),
    requestCheckout: (params) => call("requestCheckout", params),
    approveCheckout: (params) => call("approveCheckout", params),
    cancelCheckout: (params) => call("cancelCheckout", params),
    retryCheckoutPackage: (params) => call("retryCheckoutPackage", params),
    confirmCheckoutDelivered: () => call("confirmCheckoutDelivered"),
    downloadCheckout: () => call("downloadCheckout"),
    inspectPackage: (params) => call("inspectPackage", params),
    checkinPackage: (params) => call("checkinPackage", params)
  };
}
var GET_SAFE_METHODS = /* @__PURE__ */ new Set([
  "meta",
  "overview",
  "keyring",
  "notices",
  "audit",
  "rofmReports",
  "config",
  "frontDesk",
  "constitution",
  "persona",
  "spaces",
  "publicArea",
  "terms",
  "schedule",
  "returningPreview",
  "restState",
  "hubAdmin"
]);

// lib/remote-contract.js
var REMOTE_PACKAGE = "dsh-ru-wo-su-shu";
var REMOTE_SERVICE_KEY = "ruWoSuShu";
var REMOTE_NAMESPACE = "ruWoSuShu";
var REMOTE_PARAM = "options";
var REMOTE_METHODS = [
  { name: "meta", params: null },
  { name: "overview", params: null },
  { name: "dates", params: { month: { type: "string", required: false } } },
  { name: "read", params: { rel: { type: "string", required: true }, maxChars: { type: "number", required: false } } },
  { name: "declareOpen", params: { rel: { type: "string", required: true }, note: { type: "string", required: false } } },
  { name: "keyring", params: null },
  {
    name: "requestTierChange",
    params: {
      keyword: { type: "string", required: true },
      tier: { type: "string", required: true },
      reason: { type: "string", required: false }
    }
  },
  { name: "cancelTierRequest", params: { keyword: { type: "string", required: true } } },
  { name: "promoteCandidate", params: { keyword: { type: "string", required: true } } },
  {
    name: "recall",
    params: {
      query: { type: "string", required: true },
      depth: { type: "string", required: false },
      limit: { type: "number", required: false },
      maxChars: { type: "number", required: false }
    }
  },
  { name: "notices", params: { since: { type: "string", required: false }, limit: { type: "number", required: false } } },
  {
    name: "audit",
    params: {
      kinds: { type: "string[]", required: false },
      since: { type: "string", required: false },
      limit: { type: "number", required: false }
    }
  },
  { name: "rofmReports", params: { limit: { type: "number", required: false } } },
  { name: "rofmRun", params: { date: { type: "string", required: false }, dryRun: { type: "boolean", required: false } } },
  /** rofm 自检（只读）：对账表 / 里 / 索引 / 状态 / 报告 / 阁楼册子；默认再用 dryRun 看有没有待归档的新对话。 */
  { name: "rofmSelfCheck", params: { pending: { type: "boolean", required: false } } },
  /** 运行状态清理：dryRun=true 预览，false 执行（执行受封存守卫） */
  { name: "runCleanup", params: { dryRun: { type: "boolean", required: false } } },
  { name: "config", params: null },
  /** 前台桌：当前默认收件桌、待同意征询、换桌簿、可定文案、可选顶层桌。 */
  { name: "frontDesk", params: null },
  { name: "returningPreview", params: null },
  /** 休息段状态 + 休息时留言（原型，只读）：给浏览器输入框 dock 用。 */
  { name: "restState", params: null },
  /** 在休息段留一句话到醒来：只存不唤；不在休息段时拒绝。 */
  { name: "leaveRestLetter", params: { text: { type: "string", required: true }, preview: { type: "boolean", required: false } } },
  /** 撤回一条还没被领取的休息时留言。 */
  { name: "deleteRestLetter", params: { id: { type: "string", required: true } } },
  /** 设置页中枢管理：槽位 / 已接入器官 / 节律状态 / 最近事件（只读）。 */
  { name: "hubAdmin", params: null },
  /** 暂停或恢复某个槽位的事件分发；不卸载器官插件。 */
  {
    name: "updateHubSlot",
    params: {
      slot: { type: "string", required: true },
      eventEnabled: { type: "boolean", required: true },
      reason: { type: "string", required: false }
    }
  },
  /** 手动推进一次中枢节律对账。 */
  { name: "refreshHub", params: null },
  /** 管理员发起换桌征询：只生成待同意申请，指针要等旧主桌同意后才动。 */
  {
    name: "requestFrontDesk",
    params: {
      sessionId: { type: "string", required: true },
      reason: { type: "string", required: false },
      askText: { type: "string", required: false },
      oldText: { type: "string", required: false },
      newText: { type: "string", required: false }
    }
  },
  { name: "cancelFrontDeskRequest", params: { reason: { type: "string", required: false } } },
  /**
   * 管理员急救改派 / 首次锁定主桌：直接改明确主桌，不需要旧主桌同意。
   * 必须 confirm=true 且 reason 非空；后端会取消挂起征询、通知双方并记审计。
   */
  {
    name: "emergencySetMainDesk",
    params: {
      sessionId: { type: "string", required: true },
      reason: { type: "string", required: true },
      confirm: { type: "boolean", required: true }
    }
  },
  {
    name: "updateFrontDeskTemplates",
    params: {
      askText: { type: "string", required: false },
      oldText: { type: "string", required: false },
      newText: { type: "string", required: false },
      agentOldText: { type: "string", required: false },
      agentNewText: { type: "string", required: false },
      reset: { type: "boolean", required: false }
    }
  },
  { name: "constitution", params: null },
  /** 管理员起草（或替换）0 级宪法草案；新草案要两边重新签署。 */
  { name: "saveConstitutionDraft", params: { content: { type: "string", required: true }, reason: { type: "string", required: false } } },
  /** 管理员签署（approve 默认 true）或否决（approve=false）当前 0 级宪法草案。 */
  { name: "signConstitution", params: { approve: { type: "boolean", required: false }, reason: { type: "string", required: false } } },
  { name: "persona", params: null },
  { name: "memoryRest", params: null },
  /** 运行 → 阁楼（只读）：存了什么、册子记录、按给定阈值还能搬什么进阁楼。 */
  {
    name: "attic",
    params: {
      memoryDays: { type: "number", required: false },
      originalDays: { type: "number", required: false }
    }
  },
  /** 整理阁楼：把够条件的旧记忆段 / 旧原文搬进 阁楼/，并在册子上记一条；省略阈值时走 config.attic。原文只按日期成对搬，不看关键词。 */
  {
    name: "atticSweep",
    params: {
      memoryDays: { type: "number", required: false },
      originalDays: { type: "number", required: false }
    }
  },
  /** 从阁楼搬回：按册子里的一条搬入记录整笔搬回档案楼，删掉这条记录并重建索引；先整笔预检，失败会回滚。 */
  {
    name: "atticRestore",
    params: {
      entryId: { type: "string", required: true }
    }
  },
  /** 读阁楼里的一个文件（只允许 阁楼/ 之下）。 */
  {
    name: "atticRead",
    params: {
      rel: { type: "string", required: true },
      maxChars: { type: "number", required: false }
    }
  },
  /** 管理员请求翻开「不想提起」的记忆段（先递小纸条，等主会话同意）。 */
  { name: "requestMemoryRestOpen", params: { note: { type: "string", required: false } } },
  /** 管理员同意主会话读「人对你的印象卡」（15 分钟窗口）。 */
  { name: "allowHumanImpressionRead", params: null },
  /** 管理员更新「人对你的印象卡」：重写「管理员对智能体的看法」（只留这一个框）。 */
  { name: "updateHumanImpression", params: { view: { type: "string", required: true } } },
  { name: "spaces", params: null },
  { name: "spaceList", params: { space: { type: "string", required: true } } },
  { name: "spaceRead", params: { space: { type: "string", required: true }, rel: { type: "string", required: true } } },
  /** 公共区域：最多三间房；不写记事簿、不进档案楼；整屋/退房包会带走。 */
  { name: "publicArea", params: null },
  { name: "createPublicRoom", params: { name: { type: "string", required: true }, description: { type: "string", required: false } } },
  { name: "updatePublicRoom", params: { room: { type: "string", required: true }, name: { type: "string", required: false }, description: { type: "string", required: false } } },
  { name: "putPublicFile", params: { room: { type: "string", required: true }, name: { type: "string", required: true }, content: { type: "string", required: true }, encoding: { type: "string", required: false } } },
  { name: "readPublicFile", params: { room: { type: "string", required: true }, rel: { type: "string", required: true } } },
  { name: "deletePublicFile", params: { room: { type: "string", required: true }, rel: { type: "string", required: true } } },
  { name: "requestPublicRoomDelete", params: { room: { type: "string", required: true }, reason: { type: "string", required: false } } },
  { name: "decidePublicRoomDelete", params: { room: { type: "string", required: true }, approve: { type: "boolean", required: false } } },
  { name: "cancelPublicRoomDelete", params: { room: { type: "string", required: true } } },
  {
    name: "writeSharedDiary",
    params: {
      date: { type: "string", required: true },
      section: { type: "string", required: true },
      content: { type: "string", required: true }
    }
  },
  {
    name: "importFile",
    params: {
      layer: { type: "string", required: true },
      date: { type: "string", required: true },
      fileName: { type: "string", required: true },
      content: { type: "string", required: true },
      keywords: { type: "string[]", required: false },
      /** 一层导入成表层（table，默认）还是里层（inner） */
      target: { type: "string", required: false }
    }
  },
  {
    name: "updateCompaction",
    params: {
      enabled: { type: "boolean", required: false },
      thresholdRatio: { type: "number", required: false },
      keepRounds: { type: "number", required: false },
      contextWindow: { type: "number", required: false },
      fallbackContextWindow: { type: "number", required: false },
      notice: { type: "string", required: false },
      archiveBeforeCompact: { type: "boolean", required: false },
      wake: { type: "boolean", required: false },
      cooldownMs: { type: "number", required: false },
      /** 全部恢复成挂载配置 */
      reset: { type: "boolean", required: false }
    }
  },
  {
    name: "importPersona",
    params: {
      kind: { type: "string", required: true },
      fileName: { type: "string", required: true },
      content: { type: "string", required: true }
    }
  },
  {
    name: "revertPersonaImport",
    params: {
      kind: { type: "string", required: true },
      id: { type: "string", required: true }
    }
  },
  /**
   * 称呼按方向拆分：只有「管理员 → 智能体」的 agent 归管理员在界面改（存 运行/terms.json）；
   * 「智能体 → 管理员」的 admin 归主会话自己写在「我这个人」里，管理员侧只读，这里传了会报错。
   */
  { name: "terms", params: null },
  {
    name: "updateTerms",
    params: {
      /** 管理员对智能体的称呼（原文里的「智能体 / AI」在管理员侧界面与通知里替换）；空串 = 恢复默认 */
      agent: { type: "string", required: false },
      /** 恢复默认（只恢复 agent 这一项） */
      reset: { type: "boolean", required: false }
    }
  },
  /** 作息表（只读；不可见条目要两把钥匙才给正文） */
  { name: "schedule", params: null },
  {
    name: "updateDailyAt",
    params: {
      /** 日终归档时间 HH:mm */
      dailyAt: { type: "string", required: false },
      /** 恢复成挂载配置里的时间 */
      reset: { type: "boolean", required: false }
    }
  },
  {
    name: "updateWeeklyReview",
    params: {
      enabled: { type: "boolean", required: false },
      /** 0 = 周日，1 = 周一 … 6 = 周六 */
      weekday: { type: "number", required: false },
      /** 24 小时制 HH:mm */
      time: { type: "string", required: false },
      /** 恢复成挂载配置 */
      reset: { type: "boolean", required: false }
    }
  },
  /**
   * 换根目录（换家）：校验新目录 →（可选）把当前整屋复制过去 → 写根目录选择；
   * DSH 重启后生效。root 由 cordis.patch.yml 显式指定时拒绝（显式配置优先）。
   */
  {
    name: "changeRoot",
    params: {
      root: { type: "string", required: true },
      migrate: { type: "boolean", required: false }
    }
  },
  /** 运行模块：这个家的状态、退房申请、最近的搬家包 */
  { name: "moving", params: null },
  /** 封存原屋（单独按钮，可随时解除）：封存后插件侧只读 */
  { name: "sealHome", params: { note: { type: "string", required: false } } },
  { name: "unsealHome", params: null },
  /**
   * 整屋快照导出：黑盒为空时直接打包；黑盒有文件时挂起一条申请，等当前主会话
   * agree_house_move 同意后才打包（needsConsent: true）。
   */
  { name: "exportMove", params: { reason: { type: "string", required: false } } },
  /** 撤回还没处理的整屋导出申请。 */
  { name: "cancelMoveExport", params: { reason: { type: "string", required: false } } },
  { name: "downloadMove", params: null },
  /**
   * 退房：audit / backups 逐项选择（leave 默认 / take 进包 / destroy 交付后删旧屋那一份）。
   * 发起方给默认选择，审批方可在同意时覆盖。
   */
  { name: "requestCheckout", params: { reason: { type: "string", required: false }, audit: { type: "string", required: false }, backups: { type: "string", required: false } } },
  { name: "approveCheckout", params: { approve: { type: "boolean", required: false }, reason: { type: "string", required: false }, audit: { type: "string", required: false }, backups: { type: "string", required: false } } },
  { name: "cancelCheckout", params: { reason: { type: "string", required: false } } },
  { name: "retryCheckoutPackage", params: { reason: { type: "string", required: false } } },
  /** 管理员确认行李包已交付：仅在 packaged 且重读校验通过后允许；之后永久封存、销钥匙、按 destroy 清旧屋那份。幂等。 */
  { name: "confirmCheckoutDelivered", params: null },
  { name: "downloadCheckout", params: null },
  {
    name: "inspectPackage",
    params: { fileName: { type: "string", required: false }, base64: { type: "string", required: true } }
  },
  {
    name: "checkinPackage",
    params: {
      fileName: { type: "string", required: false },
      base64: { type: "string", required: true },
      replace: { type: "boolean", required: false },
      targetRoot: { type: "string", required: false }
    }
  }
];
var REMOTE_WRITE_METHODS = Object.freeze([
  "declareOpen",
  "requestTierChange",
  "cancelTierRequest",
  "promoteCandidate",
  "rofmRun",
  "runCleanup",
  "writeSharedDiary",
  "importFile",
  "importPersona",
  "revertPersonaImport",
  "updateCompaction",
  "requestFrontDesk",
  "cancelFrontDeskRequest",
  "emergencySetMainDesk",
  "updateFrontDeskTemplates",
  "saveConstitutionDraft",
  "signConstitution",
  "updateHumanImpression",
  "requestMemoryRestOpen",
  "allowHumanImpressionRead",
  "updateTerms",
  "updateDailyAt",
  "updateWeeklyReview",
  "changeRoot",
  "sealHome",
  "unsealHome",
  "exportMove",
  "cancelMoveExport",
  "requestCheckout",
  "approveCheckout",
  "cancelCheckout",
  "retryCheckoutPackage",
  "confirmCheckoutDelivered",
  "checkinPackage",
  "createPublicRoom",
  "updatePublicRoom",
  "putPublicFile",
  "deletePublicFile",
  "requestPublicRoomDelete",
  "decidePublicRoomDelete",
  "cancelPublicRoomDelete",
  "leaveRestLetter",
  "deleteRestLetter",
  "updateHubSlot",
  "refreshHub",
  "atticSweep",
  "atticRestore"
]);
var REMOTE_METHOD_BY_NAME = new Map(REMOTE_METHODS.map((method) => [method.name, method]));
function checkRemoteParams(method, value) {
  const spec = REMOTE_METHOD_BY_NAME.get(method);
  if (spec === void 0) return "\u672A\u77E5\u65B9\u6CD5 " + method;
  if (spec.params === null) {
    return value === void 0 || value === null ? void 0 : "\u65B9\u6CD5 " + method + " \u4E0D\u63A5\u53D7\u53C2\u6570";
  }
  if (value === void 0 || value === null) return "\u65B9\u6CD5 " + method + " \u9700\u8981\u53C2\u6570";
  if (typeof value !== "object" || Array.isArray(value)) return "\u65B9\u6CD5 " + method + " \u7684\u53C2\u6570\u5FC5\u987B\u662F\u5BF9\u8C61";
  const record = value;
  for (const [field, rule] of Object.entries(spec.params)) {
    const present = Object.hasOwn(record, field) && record[field] !== void 0;
    if (!present) {
      if (rule.required) return "\u65B9\u6CD5 " + method + " \u7F3A\u5C11\u53C2\u6570 " + field;
      continue;
    }
    const actual = record[field];
    const ok = rule.type === "string" ? typeof actual === "string" : rule.type === "number" ? typeof actual === "number" && Number.isFinite(actual) : rule.type === "boolean" ? typeof actual === "boolean" : Array.isArray(actual) && actual.every((item) => typeof item === "string");
    if (!ok) return "\u65B9\u6CD5 " + method + " \u7684\u53C2\u6570 " + field + " \u7C7B\u578B\u4E0D\u5BF9\uFF08\u5E94\u4E3A " + rule.type + "\uFF09";
  }
  return void 0;
}

// client/src/remote-service.ts
var RemoteCallError = class extends Error {
  constructor(message, code = "remote/failed") {
    super(message);
    /** 失败码：remote 通道的错误码，或本地校验错误码。 */
    __publicField(this, "code");
    this.name = "RemoteCallError";
    this.code = code;
  }
};
function paramCodec(method) {
  return {
    mode: "strict",
    typeSymbol: REMOTE_NAMESPACE + "." + method + "Options",
    create: () => ({
      parse: (value) => {
        const problem = checkRemoteParams(method, value);
        if (problem !== void 0) throw new RemoteCallError(problem, "remote/invalid-params");
        return value;
      }
    })
  };
}
function buildRemoteContribution() {
  const descriptors = REMOTE_METHODS.map((method) => ({
    id: REMOTE_PACKAGE + "#" + REMOTE_NAMESPACE + "/" + method.name,
    service: REMOTE_SERVICE_KEY,
    namespace: REMOTE_NAMESPACE,
    method: method.name,
    invocation: { kind: "direct" },
    parameters: method.params === null ? [] : [
      {
        name: REMOTE_PARAM,
        wire: REMOTE_PARAM,
        source: "json",
        codec: paramCodec(method.name)
      }
    ],
    result: { mode: "src-json" }
  }));
  return { package: REMOTE_PACKAGE, descriptors };
}
function createRemoteService(namespace) {
  const call = async (method, args) => {
    const fn = namespace[method];
    if (typeof fn !== "function") throw new RemoteCallError("\u8FDC\u7AEF\u65B9\u6CD5 " + method + " \u672A\u6302\u8F7D", "remote/unmounted");
    const spec = REMOTE_METHOD_BY_NAME.get(method);
    const wantsArgs = spec !== void 0 && spec.params !== null;
    const value = wantsArgs ? args ?? {} : void 0;
    const problem = checkRemoteParams(method, value);
    if (problem !== void 0) throw new RemoteCallError(problem, "remote/invalid-params");
    const result = wantsArgs ? await fn(value) : await fn();
    if (result === null || typeof result !== "object" || !("ok" in result)) {
      throw new RemoteCallError("\u8FDC\u7AEF\u8FD4\u56DE\u683C\u5F0F\u4E0D\u5BF9\uFF1A" + method, "remote/malformed");
    }
    if (!result.ok) {
      const failure = result.error;
      throw new RemoteCallError(failure?.message ?? "\u8FDC\u7AEF\u8C03\u7528\u5931\u8D25", failure?.code ?? "remote/failed");
    }
    return result.value;
  };
  return {
    meta: () => call("meta"),
    overview: () => call("overview"),
    dates: (params) => call("dates", params),
    read: (params) => call("read", params),
    declareOpen: (params) => call("declareOpen", params),
    keyring: () => call("keyring"),
    requestTierChange: (params) => call("requestTierChange", params),
    cancelTierRequest: (params) => call("cancelTierRequest", params),
    promoteCandidate: (params) => call("promoteCandidate", params),
    recall: (params) => call("recall", params),
    notices: (params) => call("notices", params),
    audit: (params) => call("audit", params),
    rofmReports: (params) => call("rofmReports", params),
    rofmRun: (params) => call("rofmRun", params),
    rofmSelfCheck: (params) => call("rofmSelfCheck", params),
    runCleanup: (params) => call("runCleanup", params),
    config: () => call("config"),
    frontDesk: () => call("frontDesk"),
    requestFrontDesk: (params) => call("requestFrontDesk", params),
    cancelFrontDeskRequest: (params = {}) => call("cancelFrontDeskRequest", params),
    emergencySetMainDesk: (params) => call("emergencySetMainDesk", params),
    updateFrontDeskTemplates: (params) => call("updateFrontDeskTemplates", params),
    constitution: () => call("constitution"),
    saveConstitutionDraft: (params) => call("saveConstitutionDraft", params),
    signConstitution: (params) => call("signConstitution", params),
    persona: () => call("persona"),
    updateHumanImpression: (params) => call("updateHumanImpression", params),
    attic: (params) => call("attic", params),
    atticSweep: (params) => call("atticSweep", params),
    atticRestore: (params) => call("atticRestore", params),
    atticRead: (params) => call("atticRead", params),
    memoryRest: () => call("memoryRest"),
    requestMemoryRestOpen: (params) => call("requestMemoryRestOpen", params),
    allowHumanImpressionRead: () => call("allowHumanImpressionRead"),
    spaces: () => call("spaces"),
    spaceList: (params) => call("spaceList", params),
    spaceRead: (params) => call("spaceRead", params),
    publicArea: () => call("publicArea"),
    createPublicRoom: (params) => call("createPublicRoom", params),
    updatePublicRoom: (params) => call("updatePublicRoom", params),
    putPublicFile: (params) => call("putPublicFile", params),
    readPublicFile: (params) => call("readPublicFile", params),
    deletePublicFile: (params) => call("deletePublicFile", params),
    requestPublicRoomDelete: (params) => call("requestPublicRoomDelete", params),
    decidePublicRoomDelete: (params) => call("decidePublicRoomDelete", params),
    cancelPublicRoomDelete: (params) => call("cancelPublicRoomDelete", params),
    writeSharedDiary: (params) => call("writeSharedDiary", params),
    importFile: (params) => call("importFile", params),
    importPersona: (params) => call("importPersona", params),
    revertPersonaImport: (params) => call("revertPersonaImport", params),
    updateCompaction: (params) => call("updateCompaction", params),
    terms: () => call("terms"),
    updateTerms: (params) => call("updateTerms", params),
    schedule: () => call("schedule"),
    returningPreview: () => call("returningPreview"),
    restState: () => call("restState"),
    leaveRestLetter: (params) => call("leaveRestLetter", params),
    deleteRestLetter: (params) => call("deleteRestLetter", params),
    hubAdmin: () => call("hubAdmin"),
    updateHubSlot: (params) => call("updateHubSlot", params),
    refreshHub: () => call("refreshHub"),
    updateDailyAt: (params) => call("updateDailyAt", params),
    updateWeeklyReview: (params) => call("updateWeeklyReview", params),
    changeRoot: (params) => call("changeRoot", params),
    moving: () => call("moving"),
    sealHome: (params) => call("sealHome", params),
    unsealHome: () => call("unsealHome"),
    exportMove: (params) => call("exportMove", params),
    cancelMoveExport: (params) => call("cancelMoveExport", params),
    downloadMove: () => call("downloadMove"),
    requestCheckout: (params) => call("requestCheckout", params),
    approveCheckout: (params) => call("approveCheckout", params),
    cancelCheckout: (params) => call("cancelCheckout", params),
    retryCheckoutPackage: (params) => call("retryCheckoutPackage", params),
    confirmCheckoutDelivered: () => call("confirmCheckoutDelivered"),
    downloadCheckout: () => call("downloadCheckout"),
    inspectPackage: (params) => call("inspectPackage", params),
    checkinPackage: (params) => call("checkinPackage", params)
  };
}

// client/src/ui/rest-dock.tsx
var import_react22 = require("react");
var import_jsx_runtime22 = require("react/jsx-runtime");
var AUTO_SLEEP_MS = 2e4;
var POLL_MS = 15e3;
var MAX_LISTED = 5;
function readSession(key) {
  try {
    return globalThis.sessionStorage?.getItem(key) ?? "";
  } catch {
    return "";
  }
}
function writeSession(key, value) {
  try {
    globalThis.sessionStorage?.setItem(key, value);
  } catch {
  }
}
function removeSession(key) {
  try {
    globalThis.sessionStorage?.removeItem(key);
  } catch {
  }
}
function errorText(error) {
  return error instanceof Error ? error.message : String(error);
}
function restKeyOf(state) {
  if (!state?.resting || !state.since) return "";
  return `${state.since.date}|${state.since.time}`;
}
function wakeStorageKey(sessionId) {
  return sessionId ? `ru-wo-su-shu:rest-wake-now:${sessionId}` : "";
}
function blockReason(state) {
  if (!state?.resting) return "";
  const window2 = state.window ? `\uFF08${state.window}\uFF09` : "";
  return `\u5B83\u5728\u4F11\u606F${window2}\u3002\u70B9\u300C\u73B0\u5728\u53EB\u9192\u5B83\u300D\u518D\u53D1\u6D88\u606F\uFF0C\u6216\u7559\u53E5\u8BDD\u5230\u9192\u6765\u3002`;
}
function createRestDock(runtime, options = {}) {
  const conversation = runtime.conversation;
  const autoSleepMs = Math.max(1e3, Number(options.autoSleepMs) || AUTO_SLEEP_MS);
  const autoSleepSec = Math.max(1, Math.round(autoSleepMs / 1e3));
  return function RestDock({ sessionId, useSession, useInput }) {
    const [hostState, setHostState] = (0, import_react22.useState)(null);
    const [previewFlag, setPreviewFlag] = (0, import_react22.useState)(() => readRestPreview());
    const [formOpen, setFormOpen] = (0, import_react22.useState)(false);
    const [draft, setDraft] = (0, import_react22.useState)("");
    const [busy, setBusy] = (0, import_react22.useState)(null);
    const [error, setError] = (0, import_react22.useState)(null);
    const [notice, setNotice] = (0, import_react22.useState)(null);
    const [unlockedKey, setUnlockedKey] = (0, import_react22.useState)(() => readSession(wakeStorageKey(sessionId)));
    const [nonce, setNonce] = (0, import_react22.useState)(0);
    const aliveRef = (0, import_react22.useRef)(true);
    const running = typeof useSession === "function" ? Boolean(useSession((s) => Boolean(s?.running))) : false;
    const composerDraft = typeof useInput === "function" ? String(useInput((s) => s?.draft ?? "") ?? "") : "";
    const ranWhileUnlocked = (0, import_react22.useRef)(false);
    const service = runtime.getService();
    const storageKey = wakeStorageKey(sessionId);
    (0, import_react22.useEffect)(() => {
      setUnlockedKey(readSession(wakeStorageKey(sessionId)));
      setFormOpen(false);
      setDraft("");
      setError(null);
      setNotice(null);
    }, [sessionId]);
    (0, import_react22.useEffect)(() => {
      aliveRef.current = true;
      let timer = null;
      let stopped = false;
      const refresh = async () => {
        const svc = runtime.getService();
        if (!svc) {
          if (aliveRef.current) setHostState(null);
          return;
        }
        try {
          const next = await svc.restState();
          if (!aliveRef.current || stopped) return;
          setHostState(next);
          setPreviewFlag(readRestPreview());
        } catch {
        }
      };
      const arm = () => {
        if (stopped) return;
        timer = setTimeout(() => {
          void refresh().finally(() => {
            if (!stopped) arm();
          });
        }, POLL_MS);
      };
      void refresh().finally(() => arm());
      void runtime.ready.then(() => {
        if (!stopped) void refresh();
      });
      const onVisible = () => {
        if (document.visibilityState === "visible") void refresh();
      };
      const onFocus = () => {
        void refresh();
      };
      const onPreview = () => {
        setPreviewFlag(readRestPreview());
        void refresh();
      };
      document.addEventListener("visibilitychange", onVisible);
      globalThis.addEventListener?.("focus", onFocus);
      globalThis.addEventListener?.(REST_PREVIEW_EVENT, onPreview);
      return () => {
        stopped = true;
        aliveRef.current = false;
        if (timer !== null) clearTimeout(timer);
        document.removeEventListener("visibilitychange", onVisible);
        globalThis.removeEventListener?.("focus", onFocus);
        globalThis.removeEventListener?.(REST_PREVIEW_EVENT, onPreview);
      };
    }, [sessionId, nonce]);
    const previewOnly = previewFlag && Boolean(sessionId) && hostState !== null && !hostState.resting;
    const state = (0, import_react22.useMemo)(() => {
      if (!hostState) return null;
      if (!previewOnly || !sessionId) return hostState;
      return {
        ...hostState,
        resting: true,
        mainSessionId: sessionId,
        since: { date: "preview", time: "23:30" },
        until: { date: "preview", time: "08:00" },
        window: "23:30\u201308:00"
      };
    }, [hostState, previewOnly, sessionId]);
    const rest = state?.resting === true && state.mainSessionId === sessionId;
    const restKey = rest ? restKeyOf(state) : "";
    const unlocked = restKey !== "" && unlockedKey === restKey;
    const reason = (0, import_react22.useMemo)(() => {
      const base = blockReason(state);
      return previewOnly && base ? `\u9884\u89C8\uFF1A${base}` : base;
    }, [state, previewOnly]);
    const letters = state?.letters ?? [];
    (0, import_react22.useEffect)(() => {
      if (!unlocked) {
        ranWhileUnlocked.current = false;
        return;
      }
      if (running) ranWhileUnlocked.current = true;
    }, [unlocked, running]);
    (0, import_react22.useEffect)(() => {
      if (!sessionId) return;
      if (!rest || !reason || unlocked) return;
      const blocks = conversation.blocks;
      blocks.set(sessionId, { reason });
      return () => {
        const current2 = blocks.storeFor(sessionId)?.getSnapshot();
        if (current2 === void 0 || current2.reason === reason) blocks.set(sessionId, void 0);
      };
    }, [sessionId, rest, reason, unlocked, conversation]);
    (0, import_react22.useEffect)(() => {
      if (!rest) {
        if (unlockedKey) {
          removeSession(storageKey);
          setUnlockedKey("");
        }
        setFormOpen(false);
        setDraft("");
        return;
      }
      if (unlockedKey && restKey && unlockedKey !== restKey) {
        removeSession(storageKey);
        setUnlockedKey("");
      }
    }, [rest, restKey, unlockedKey, storageKey]);
    (0, import_react22.useEffect)(() => {
      if (!rest || !unlocked) return;
      if (running || composerDraft.trim() !== "" || formOpen) return;
      const timer = setTimeout(() => {
        removeSession(storageKey);
        setUnlockedKey("");
        setError(null);
        setNotice(
          ranWhileUnlocked.current ? "\u56DE\u5B8C\u4E86\uFF0C\u5DF2\u81EA\u52A8\u56DE\u5230\u4F11\u606F\u3002\u60F3\u518D\u8BF4\uFF0C\u53EF\u4EE5\u518D\u70B9\u300C\u73B0\u5728\u53EB\u9192\u5B83\u300D\u3002" : "\u6CA1\u6709\u6536\u5230\u6D88\u606F\uFF0C\u5DF2\u81EA\u52A8\u56DE\u5230\u4F11\u606F\u3002"
        );
      }, autoSleepMs);
      return () => clearTimeout(timer);
    }, [rest, unlocked, running, composerDraft, formOpen, autoSleepMs, storageKey]);
    (0, import_react22.useEffect)(() => {
      if (notice === null) return;
      const timer = setTimeout(() => setNotice(null), 5e3);
      return () => clearTimeout(timer);
    }, [notice]);
    const wakeNow = (0, import_react22.useCallback)(() => {
      if (!restKey) return;
      writeSession(storageKey, restKey);
      setUnlockedKey(restKey);
      setError(null);
      setNotice(`\u5DF2\u4E34\u65F6\u53EB\u9192\uFF1B\u53D1\u6D88\u606F\u540E\uFF0C\u56DE\u5B8C\u7EA6 ${autoSleepSec} \u79D2\u81EA\u52A8\u56DE\u4F11\u606F\u3002`);
      setNonce((n) => n + 1);
    }, [restKey, storageKey, autoSleepSec]);
    const submitLetter = (0, import_react22.useCallback)(async () => {
      const text = draft.trim();
      if (text === "" || busy !== null) return;
      const svc = runtime.getService();
      if (!svc) {
        setError("\u8FD8\u6CA1\u8FDE\u4E0A\u5BBF\u4E3B\uFF0C\u8FD9\u53E5\u8BDD\u6CA1\u7559\u4E0B\u3002");
        return;
      }
      setBusy("leave");
      setError(null);
      try {
        const next = await svc.leaveRestLetter({ text, ...previewOnly ? { preview: true } : {} });
        if (!aliveRef.current) return;
        setHostState(next);
        setDraft("");
        setFormOpen(false);
        setNotice("\u7559\u597D\u4E86\uFF1B\u5B83\u9192\u6765\u65F6\u4F1A\u770B\u5230\u6709\u51E0\u6761\u3001\u51E0\u70B9\u7559\u7684\uFF0C\u539F\u8BDD\u5728\u8FD9\u91CC\u3002");
      } catch (e) {
        if (!aliveRef.current) return;
        setError(errorText(e));
        setNonce((n) => n + 1);
      } finally {
        if (aliveRef.current) setBusy(null);
      }
    }, [draft, busy, runtime, previewOnly]);
    const retractLetter = (0, import_react22.useCallback)(
      async (letter) => {
        if (busy !== null) return;
        const svc = runtime.getService();
        if (!svc) return;
        setBusy(`delete:${letter.id}`);
        setError(null);
        try {
          const next = await svc.deleteRestLetter({ id: letter.id });
          if (!aliveRef.current) return;
          setHostState(next);
          setNotice("\u64A4\u56DE\u4E86\uFF0C\u8FD8\u6CA1\u5230\u5B83\u9192\u6765\u3002");
        } catch (e) {
          if (!aliveRef.current) return;
          setError(errorText(e));
          setNonce((n) => n + 1);
        } finally {
          if (aliveRef.current) setBusy(null);
        }
      },
      [busy, runtime]
    );
    if (!sessionId || !rest) return null;
    const maxChars = state?.limits?.maxChars ?? 500;
    const draftChars = Array.from(draft).length;
    const shown = letters.slice(-MAX_LISTED);
    const hidden = letters.length - shown.length;
    return /* @__PURE__ */ (0, import_jsx_runtime22.jsxs)(
      "div",
      {
        className: "rws-rest-dock" + (unlocked ? " is-awake" : ""),
        role: "region",
        "aria-label": unlocked ? "\u4E34\u65F6\u9192\u7740" : "\u4F11\u606F\u6BB5",
        "data-rws-rest-dock": true,
        "data-rws-rest-state": unlocked ? "temporary-awake" : "resting",
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime22.jsxs)("div", { className: "rws-rest-row", children: [
            /* @__PURE__ */ (0, import_jsx_runtime22.jsxs)("span", { className: "rws-rest-status", children: [
              /* @__PURE__ */ (0, import_jsx_runtime22.jsx)("span", { className: "rws-rest-dot", "aria-hidden": "true" }),
              /* @__PURE__ */ (0, import_jsx_runtime22.jsx)("span", { className: "rws-rest-title", children: unlocked ? "\u4E34\u65F6\u9192\u7740" : "\u5B83\u5728\u4F11\u606F" }),
              previewOnly ? /* @__PURE__ */ (0, import_jsx_runtime22.jsx)("span", { className: "rws-rest-preview-chip", children: "\u9884\u89C8" }) : null,
              state?.window ? /* @__PURE__ */ (0, import_jsx_runtime22.jsx)("span", { className: "rws-rest-window", children: unlocked ? `\u4F11\u606F\u6BB5 ${state.window}` : state.window }) : null
            ] }),
            unlocked ? /* @__PURE__ */ (0, import_jsx_runtime22.jsx)(import_jsx_runtime22.Fragment, { children: /* @__PURE__ */ (0, import_jsx_runtime22.jsxs)("span", { className: "rws-rest-unlocked", children: [
              "\u4E34\u65F6\u9192\u7740 \xB7 \u53D1\u6D88\u606F\u540E\uFF0C\u56DE\u5B8C\u7EA6 ",
              autoSleepSec,
              " \u79D2\u81EA\u52A8\u56DE\u53BB\u7761"
            ] }) }) : /* @__PURE__ */ (0, import_jsx_runtime22.jsxs)(import_jsx_runtime22.Fragment, { children: [
              /* @__PURE__ */ (0, import_jsx_runtime22.jsx)("span", { className: "rws-rest-hint", children: "\u6D88\u606F\u5148\u4E0D\u8FDB\u6765\u3002\u73B0\u5728\u53EB\u9192\u5B83\uFF0C\u6216\u7559\u53E5\u8BDD\u5230\u9192\u6765\u3002" }),
              /* @__PURE__ */ (0, import_jsx_runtime22.jsx)("button", { type: "button", className: "rws-rest-btn rws-rest-btn-wake", onClick: wakeNow, children: "\u73B0\u5728\u53EB\u9192\u5B83" })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime22.jsx)(
              "button",
              {
                type: "button",
                className: "rws-rest-btn rws-rest-btn-leave",
                "aria-expanded": formOpen,
                onClick: () => {
                  setFormOpen((open) => !open);
                  setError(null);
                },
                children: formOpen ? "\u6536\u8D77\u7559\u8A00" : "\u7559\u53E5\u8BDD\u5230\u9192\u6765"
              }
            )
          ] }),
          formOpen ? /* @__PURE__ */ (0, import_jsx_runtime22.jsxs)("div", { className: "rws-rest-form", children: [
            /* @__PURE__ */ (0, import_jsx_runtime22.jsx)(
              "textarea",
              {
                className: "rws-rest-textarea",
                value: draft,
                rows: 2,
                maxLength: maxChars,
                placeholder: "\u60F3\u5BF9\u5B83\u8BF4\u7684\u8BDD\uFF08\u4E0D\u4F1A\u53EB\u9192\u5B83\uFF1B\u5B83\u9192\u6765\u65F6\u624D\u77E5\u9053\u6709\u51E0\u6761\uFF09",
                "aria-label": "\u7559\u7ED9\u9192\u6765\u7684\u8BDD",
                autoFocus: true,
                onChange: (e) => setDraft(e.target.value),
                onKeyDown: (e) => {
                  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                    e.preventDefault();
                    void submitLetter();
                  }
                }
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime22.jsxs)("div", { className: "rws-rest-form-foot", children: [
              /* @__PURE__ */ (0, import_jsx_runtime22.jsxs)("span", { className: "rws-rest-count", children: [
                draftChars,
                "/",
                maxChars,
                " \xB7 Ctrl/\u2318+Enter \u9001\u51FA"
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime22.jsx)(
                "button",
                {
                  type: "button",
                  className: "rws-rest-btn rws-rest-btn-primary",
                  disabled: draft.trim() === "" || busy !== null,
                  onClick: () => void submitLetter(),
                  children: busy === "leave" ? "\u6B63\u5728\u7559\u2026" : "\u7559\u5230\u9192\u6765"
                }
              ),
              /* @__PURE__ */ (0, import_jsx_runtime22.jsx)(
                "button",
                {
                  type: "button",
                  className: "rws-rest-btn",
                  disabled: busy !== null,
                  onClick: () => {
                    setFormOpen(false);
                    setDraft("");
                    setError(null);
                  },
                  children: "\u7B97\u4E86"
                }
              )
            ] })
          ] }) : null,
          letters.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime22.jsxs)("div", { className: "rws-rest-letters", "aria-label": "\u7559\u7ED9\u9192\u6765\u7684\u8BDD", children: [
            /* @__PURE__ */ (0, import_jsx_runtime22.jsxs)("div", { className: "rws-rest-letters-head", children: [
              "\u7559\u7ED9\u9192\u6765\u7684\u8BDD ",
              letters.length,
              " \u6761",
              /* @__PURE__ */ (0, import_jsx_runtime22.jsx)("span", { className: "rws-rest-letters-sub", children: "\u5B83\u8FD8\u7761\u7740\uFF1B\u9192\u6765\u65F6\u4F1A\u770B\u5230\u6709\u51E0\u6761\u3001\u51E0\u70B9\u7559\u7684\u3002" })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime22.jsx)("ul", { className: "rws-rest-letter-list", children: shown.map((letter) => /* @__PURE__ */ (0, import_jsx_runtime22.jsxs)("li", { className: "rws-rest-letter", children: [
              /* @__PURE__ */ (0, import_jsx_runtime22.jsx)("span", { className: "rws-rest-letter-time", children: letter.time || "\u521A\u521A" }),
              /* @__PURE__ */ (0, import_jsx_runtime22.jsx)("span", { className: "rws-rest-letter-text", children: letter.text }),
              /* @__PURE__ */ (0, import_jsx_runtime22.jsx)(
                "button",
                {
                  type: "button",
                  className: "rws-rest-linkbtn",
                  disabled: busy !== null,
                  onClick: () => void retractLetter(letter),
                  title: "\u64A4\u56DE\u8FD9\u6761\u7559\u8A00",
                  children: busy === `delete:${letter.id}` ? "\u64A4\u56DE\u4E2D\u2026" : "\u64A4\u56DE"
                }
              )
            ] }, letter.id)) }),
            hidden > 0 ? /* @__PURE__ */ (0, import_jsx_runtime22.jsxs)("div", { className: "rws-rest-more", children: [
              "\u8FD8\u6709 ",
              hidden,
              " \u6761\uFF0C\u9192\u6765\u9875\u91CC\u53EA\u63D0\u603B\u6570\u3002"
            ] }) : null
          ] }) : null,
          error ? /* @__PURE__ */ (0, import_jsx_runtime22.jsx)("div", { className: "rws-rest-error", role: "alert", children: error }) : null,
          notice ? /* @__PURE__ */ (0, import_jsx_runtime22.jsx)("div", { className: "rws-rest-notice", role: "status", children: notice }) : null
        ]
      }
    );
  };
}

// client/src/styles.css
var styles_default = `@font-face {
	font-family: "Source Han Serif CN";
	src: url("https://lf-flow-web-cdn.doubao.com/obj/flow-doubao/doubao/infinite-canvas/fonts/v1/source-han-serif-cn/source-han-serif-cn-semi-bold.otf") format("opentype");
	font-weight: 400 900;
	font-style: normal;
	font-display: swap;
}

@font-face {
	font-family: "Source Han Sans SC VF";
	src: url("https://lf-flow-web-cdn.doubao.com/obj/flow-doubao/doubao/infinite-canvas/fonts/v1/source-han-sans-sc-vf/source-han-sans-sc-vf.otf") format("opentype");
	font-weight: 250 900;
	font-style: normal;
	font-display: swap;
}

/* ===== \u8BBE\u8BA1\u53D8\u91CF\uFF1A\u661F\u7A79\u4E66\u518C\u76AE\u80A4\uFF08\u5728\u539F\u8BED\u4E49\u53D8\u91CF\u4E0A\u8986\u76D6\uFF09 ===== */
:root {
	--bg-base: #fff;
	--bg-1: #fff;
	--bg-2: #f5f7fa;
	--bg-3: #f1f3f5;
	--bg-overlay: #e9ecf2;
	--line-1: rgba(0, 0, 0, 0.04);
	--line-2: rgba(0, 0, 0, 0.1);
	--line-3: rgba(0, 0, 0, 0.12);
	--line-4: rgba(0, 0, 0, 0.16);
	--ink-1: #0f1115;
	--ink-2: #61666b;
	--ink-3: #adb2b8;
	--accent: #4176e6;
	--accent-weak: #edf3fe;
	--accent-ink: #2d4f9e;
	--ok: #22c55e;
	--ok-weak: #e6faed;
	--warn: #f59e0b;
	--warn-weak: #fef5e7;
	--err: #ef4444;
	--err-weak: #fee2e2;
	--hot: #ef4444;
	--warm: #f59e0b;
	--cold: #4176e6;
	--sunk: #adb2b8;
	--r-xs: 4px;
	--r-sm: 8px;
	--r-md: 12px;
	--r-lg: 16px;
	--r-xl: 20px;
	--font: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei',
		'Helvetica Neue', Helvetica, Arial, sans-serif;
	--mono: 'SF Mono', 'JetBrains Mono', 'Fira Code', Consolas, 'Liberation Mono', Menlo, Courier, 'PingFang SC',
		'Microsoft YaHei', monospace;
	--ease: cubic-bezier(0.4, 0, 0.2, 1);
	color-scheme: light;
}

@media (prefers-color-scheme: dark) {
	:root:not([data-theme='light']) {
		--bg-base: #1b1b1c;
		--bg-1: #232324;
		--bg-2: #2c2c2e;
		--bg-3: #353638;
		--bg-overlay: #3a3b3d;
		--line-1: rgba(255, 255, 255, 0.06);
		--line-2: rgba(255, 255, 255, 0.12);
		--line-3: rgba(255, 255, 255, 0.16);
		--line-4: rgba(255, 255, 255, 0.2);
		--ink-1: #f9fafb;
		--ink-2: #cfd3da;
		--ink-3: #81858c;
		--accent: #7aaaff;
		--accent-weak: rgba(65, 118, 230, 0.18);
		--accent-ink: #a9c6ff;
		--ok: #4ed17e;
		--ok-weak: rgba(34, 197, 94, 0.14);
		--warn: #f7ad31;
		--warn-weak: rgba(245, 158, 11, 0.14);
		--err: #f25a5a;
		--err-weak: rgba(239, 68, 68, 0.14);
		--hot: #f25a5a;
		--warm: #f7ad31;
		--cold: #7aaaff;
		--sunk: #81858c;
		color-scheme: dark;
	}
}

* {
	box-sizing: border-box;
}

html,
body,
#root {
	height: 100%;
	margin: 0;
}

body {
	background: var(--bg-2);
	color: var(--ink-1);
	font-family: var(--font);
	font-size: 14px;
	line-height: 1.6;
	-webkit-font-smoothing: antialiased;
}

code,
.mono {
	font-family: var(--mono);
	font-size: 0.92em;
}

.muted {
	color: var(--ink-3);
}

/* ===== \u5916\u58F3 ===== */
.app {
	display: grid;
	grid-template-columns: 216px 1fr;
	height: 100%;
}

.rail {
	display: flex;
	flex-direction: column;
	background: var(--bg-1);
	border-right: 1px solid var(--line-2);
	padding: 16px 12px 12px;
	gap: 18px;
	overflow: hidden;
}

.brand {
	display: flex;
	align-items: center;
	gap: 10px;
	padding: 0 6px;
}

.brand-mark {
	display: grid;
	place-items: center;
	width: 30px;
	height: 30px;
	border-radius: 9px;
	background: var(--ink-1);
	color: var(--bg-1);
	font-weight: 600;
	font-size: 15px;
}

.brand-title {
	font-weight: 600;
	letter-spacing: 0.02em;
}

.brand-sub {
	color: var(--ink-3);
	font-size: 12px;
}

.nav {
	display: flex;
	flex-direction: column;
	gap: 14px;
	flex: 1;
	overflow: auto;
}

.nav-group-title {
	font-size: 11px;
	color: var(--ink-3);
	letter-spacing: 0.08em;
	padding: 0 8px 4px;
}

.nav-item {
	display: flex;
	align-items: center;
	justify-content: space-between;
	width: 100%;
	padding: 7px 10px;
	border: 0;
	border-radius: var(--r-sm);
	background: transparent;
	color: var(--ink-2);
	font: inherit;
	text-align: left;
	cursor: pointer;
	transition: background 0.15s var(--ease), color 0.15s var(--ease);
}

.nav-item:hover {
	background: var(--bg-2);
	color: var(--ink-1);
}

.nav-item.is-on {
	background: var(--accent-weak);
	color: var(--accent-ink);
	font-weight: 500;
}

.nav-badge {
	min-width: 18px;
	padding: 0 5px;
	border-radius: 9px;
	background: var(--err);
	color: #fff;
	font-size: 11px;
	line-height: 18px;
	text-align: center;
}

.rail-foot {
	display: flex;
	flex-direction: column;
	gap: 4px;
	padding: 8px;
	border-top: 1px solid var(--line-1);
	color: var(--ink-3);
	font-size: 11px;
}

.rail-foot-line {
	word-break: break-all;
	font-family: var(--mono);
}

.mode {
	display: inline-block;
	align-self: flex-start;
	padding: 1px 7px;
	border-radius: 999px;
	font-size: 11px;
}

.mode-live {
	background: var(--ok-weak);
	color: var(--ok);
}

.mode-mock {
	background: var(--bg-3);
	color: var(--ink-2);
}

.main {
	display: flex;
	flex-direction: column;
	min-width: 0;
	overflow: hidden;
}

.topbar {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 16px;
	padding: 10px 20px;
	background: var(--bg-1);
	border-bottom: 1px solid var(--line-2);
	font-size: 12px;
	color: var(--ink-2);
	flex-wrap: wrap;
}

.topbar-left,
.topbar-right {
	display: flex;
	align-items: center;
	gap: 14px;
	flex-wrap: wrap;
}

.topbar-item code {
	color: var(--ink-1);
}

.content {
	flex: 1;
	overflow: auto;
	padding: 20px;
}

.stack {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.grid-2 {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(340px, 1fr));
	gap: 16px;
}

/* ===== \u9762\u677F ===== */
.panel {
	background: var(--bg-1);
	border: 1px solid var(--line-2);
	border-radius: var(--r-lg);
	overflow: hidden;
}

.panel-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12px;
	padding: 12px 16px;
	border-bottom: 1px solid var(--line-1);
}

.panel-title {
	display: flex;
	align-items: baseline;
	gap: 10px;
	min-width: 0;
}

.panel-title h3 {
	margin: 0;
	font-size: 14px;
	font-weight: 600;
}

.panel-sub {
	color: var(--ink-3);
	font-size: 12px;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.panel-body {
	padding: 16px;
	display: flex;
	flex-direction: column;
	gap: 12px;
}

/* ===== \u7EDF\u8BA1\u5757 ===== */
.stat-row {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
	gap: 12px;
}

.stat {
	padding: 10px 12px;
	border-radius: var(--r-md);
	background: var(--bg-2);
	border: 1px solid var(--line-1);
}

.stat-value {
	font-size: 18px;
	font-weight: 600;
	letter-spacing: 0.01em;
}

.stat-label {
	color: var(--ink-2);
	font-size: 12px;
}

.stat-hint {
	color: var(--ink-3);
	font-size: 11px;
}

.stat-accent .stat-value {
	color: var(--accent);
}

.stat-hot .stat-value {
	color: var(--hot);
}

.stat-warm .stat-value {
	color: var(--warm);
}

.stat-cold .stat-value {
	color: var(--cold);
}

.stat-sunk .stat-value {
	color: var(--sunk);
}

/* ===== \u6309\u94AE ===== */
.btn {
	padding: 6px 12px;
	border-radius: var(--r-sm);
	border: 1px solid var(--line-3);
	background: var(--bg-1);
	color: var(--ink-1);
	font: inherit;
	font-size: 13px;
	cursor: pointer;
	transition: background 0.15s var(--ease), border-color 0.15s var(--ease), opacity 0.15s var(--ease);
}

.btn:hover:not(:disabled) {
	background: var(--bg-2);
	border-color: var(--line-4);
}

.btn:disabled {
	opacity: 0.5;
	cursor: not-allowed;
}

.btn-primary {
	background: var(--accent);
	border-color: var(--accent);
	color: #fff;
}

.btn-primary:hover:not(:disabled) {
	background: var(--accent);
	filter: brightness(1.06);
}

.btn-quiet {
	border-color: transparent;
	background: transparent;
	color: var(--ink-2);
}

.btn-danger {
	border-color: var(--err);
	color: var(--err);
}

.btn-full {
	width: 100%;
}

/* ===== \u6807\u7B7E ===== */
.chip {
	display: inline-flex;
	align-items: center;
	gap: 4px;
	padding: 1px 8px;
	border-radius: 999px;
	background: var(--bg-3);
	color: var(--ink-2);
	font-size: 12px;
	line-height: 20px;
	white-space: nowrap;
}

.chip-ok {
	background: var(--ok-weak);
	color: var(--ok);
}

.chip-warn {
	background: var(--warn-weak);
	color: var(--warn);
}

.chip-err {
	background: var(--err-weak);
	color: var(--err);
}

.chip-accent {
	background: var(--accent-weak);
	color: var(--accent-ink);
}

.chip-mute {
	background: var(--bg-3);
	color: var(--ink-3);
}

.chip-button {
	border: 0;
	cursor: pointer;
	font: inherit;
	font-size: 12px;
}

.chips {
	display: flex;
	flex-wrap: wrap;
	gap: 6px;
}

/* ===== \u5C42\u5361\u7247 ===== */
.layer-grid {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
	gap: 12px;
}

.layer-card {
	text-align: left;
	padding: 12px;
	border-radius: var(--r-md);
	border: 1px solid var(--line-2);
	background: var(--bg-2);
	color: var(--ink-1);
	font: inherit;
	cursor: pointer;
	transition: transform 0.15s var(--ease), border-color 0.15s var(--ease);
}

.layer-card:hover {
	border-color: var(--accent);
	transform: translateY(-1px);
}

.layer-card-name {
	font-weight: 600;
}

.layer-card-count {
	color: var(--accent-ink);
	font-size: 13px;
	margin-top: 2px;
}

.layer-card-hint {
	color: var(--ink-3);
	font-size: 11px;
}

/* ===== \u5217\u8868\u4E0E\u6D41\u6C34 ===== */
.feed {
	list-style: none;
	margin: 0;
	padding: 0;
	display: flex;
	flex-direction: column;
}

.feed-item {
	display: flex;
	gap: 12px;
	padding: 10px 0;
	border-bottom: 1px solid var(--line-1);
}

.feed-item:last-child {
	border-bottom: 0;
}

.feed-time {
	color: var(--ink-3);
	font-family: var(--mono);
	font-size: 12px;
	min-width: 92px;
}

.feed-main {
	min-width: 0;
}

.feed-title {
	font-weight: 500;
}

.feed-meta {
	display: flex;
	align-items: center;
	gap: 8px;
	color: var(--ink-3);
	font-size: 12px;
	margin-top: 2px;
}

.note-list {
	margin: 0;
	padding-left: 18px;
	color: var(--ink-2);
	font-size: 13px;
}

.note {
	margin: 0;
	color: var(--ink-2);
	font-size: 13px;
}

.note-warn {
	color: var(--warn);
}

.empty {
	padding: 22px 12px;
	text-align: center;
	color: var(--ink-3);
	border: 1px dashed var(--line-3);
	border-radius: var(--r-md);
}

.empty-title {
	color: var(--ink-2);
	font-weight: 500;
}

.empty-hint {
	font-size: 12px;
	margin-top: 2px;
}

.row-actions {
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
}

/* ===== \u8868\u683C ===== */
.table {
	width: 100%;
	border-collapse: collapse;
	font-size: 13px;
}

.table th {
	text-align: left;
	font-weight: 500;
	color: var(--ink-3);
	font-size: 12px;
	padding: 6px 8px;
	border-bottom: 1px solid var(--line-2);
}

.table td {
	padding: 7px 8px;
	border-bottom: 1px solid var(--line-1);
	vertical-align: top;
}

.table tr:last-child td {
	border-bottom: 0;
}

/* ===== \u6863\u6848\u697C ===== */
.archive {
	display: grid;
	grid-template-columns: 220px 1fr;
	gap: 16px;
	height: 100%;
}

.archive-left {
	background: var(--bg-1);
	border: 1px solid var(--line-2);
	border-radius: var(--r-lg);
	padding: 12px;
	display: flex;
	flex-direction: column;
	gap: 10px;
	min-height: 0;
}

.archive-month {
	display: flex;
	align-items: center;
	gap: 8px;
}

.day-list {
	list-style: none;
	margin: 0;
	padding: 0;
	overflow: auto;
	display: flex;
	flex-direction: column;
	gap: 2px;
}

.day {
	display: flex;
	align-items: center;
	gap: 8px;
	width: 100%;
	padding: 6px 8px;
	border: 0;
	border-radius: var(--r-sm);
	background: transparent;
	color: var(--ink-2);
	font: inherit;
	cursor: pointer;
	text-align: left;
}

.day:hover {
	background: var(--bg-2);
}

.day.is-on {
	background: var(--accent-weak);
	color: var(--accent-ink);
}

.day-date {
	font-family: var(--mono);
	font-size: 12px;
}

.day-week {
	color: var(--ink-3);
	font-size: 11px;
}

.day-dots {
	display: flex;
	gap: 3px;
	margin-left: auto;
}

.dot {
	width: 6px;
	height: 6px;
	border-radius: 50%;
	background: var(--line-3);
}

.dot.on.dot-table {
	background: var(--accent);
}

.dot.on.dot-inner {
	background: #8b5cf6;
}

.dot.on.dot-imported {
	background: #14b8a6;
}

.dot.on.dot-seg {
	background: var(--ok);
}

.dot.on.dot-diary {
	background: var(--warm);
}

.dot.on.dot-private {
	background: var(--err);
}

.archive-right {
	display: flex;
	flex-direction: column;
	gap: 12px;
	min-width: 0;
}

.tabs {
	display: flex;
	align-items: center;
	gap: 4px;
	flex-wrap: wrap;
}

.tab {
	padding: 6px 12px;
	border-radius: var(--r-sm);
	border: 1px solid transparent;
	background: transparent;
	color: var(--ink-2);
	font: inherit;
	font-size: 13px;
	cursor: pointer;
}

.tab:hover {
	background: var(--bg-1);
}

.tab.is-on {
	background: var(--bg-1);
	border-color: var(--line-3);
	color: var(--ink-1);
	font-weight: 500;
}

.seg {
	display: inline-flex;
	border: 1px solid var(--line-3);
	border-radius: var(--r-sm);
	overflow: hidden;
	margin-left: auto;
}

.seg button {
	padding: 4px 12px;
	border: 0;
	background: var(--bg-1);
	color: var(--ink-2);
	font: inherit;
	font-size: 12px;
	cursor: pointer;
}

.seg button.is-on {
	background: var(--accent);
	color: #fff;
}

.seg-list {
	display: flex;
	flex-wrap: wrap;
	gap: 6px;
}

.seg-item {
	padding: 4px 10px;
	border-radius: var(--r-sm);
	border: 1px solid var(--line-2);
	background: var(--bg-1);
	color: var(--ink-2);
	font-family: var(--mono);
	font-size: 12px;
	cursor: pointer;
}

.seg-item.is-on {
	border-color: var(--accent);
	color: var(--accent-ink);
	background: var(--accent-weak);
}

/* \u300C\u4E0D\u60F3\u63D0\u8D77\u300D\uFF1A\u9ED8\u8BA4\u6298\u6210\u4E00\u6761\u5165\u53E3\uFF0C\u5C55\u5F00\u4E5F\u53EA\u662F\u540C\u610F\u8BF4\u660E/\u5DF2\u540C\u610F\u5217\u8868 */
.rest-panel {
	border: 1px dashed var(--line-2);
	border-radius: var(--r-md);
	background: var(--bg-1);
}

.rest-summary {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
	padding: 10px 12px;
	cursor: pointer;
	color: var(--ink-2);
	font-size: 13px;
	list-style: none;
}

.rest-summary::-webkit-details-marker {
	display: none;
}

.rest-summary::before {
	content: '\u25B8';
	color: var(--accent-ink);
}

.rest-panel[open] .rest-summary::before {
	content: '\u25BE';
}

.rest-count {
	font-size: 12px;
	opacity: 0.78;
}

.rest-body {
	display: flex;
	flex-direction: column;
	gap: 10px;
	padding: 0 12px 12px;
}

.rest-item {
	display: flex;
	flex-direction: column;
	gap: 6px;
}

.rest-item-head {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
	font-size: 12px;
	color: var(--ink-2);
}

.archive-right .rest-panel {
	border-color: rgba(154, 116, 52, 0.30);
	background: rgba(255, 255, 255, 0.34);
}

.archive-right .rest-summary {
	color: var(--ink-book);
}

.archive-right .rest-summary::before,
.archive-right .rest-count,
.archive-right .rest-item-head {
	color: var(--ink-book-2);
}

.locked {
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	gap: 10px;
	color: var(--ink-2);
}

.doc {
	margin: 0;
	padding: 12px;
	background: var(--bg-2);
	border: 1px solid var(--line-1);
	border-radius: var(--r-md);
	font-family: var(--mono);
	font-size: 12px;
	line-height: 1.7;
	white-space: pre-wrap;
	word-break: break-word;
	max-height: 60vh;
	overflow: auto;
}

.fold summary {
	cursor: pointer;
	color: var(--accent-ink);
	font-size: 12px;
}

/* ===== \u5171\u540C\u65E5\u8BB0\u7F16\u8F91 ===== */
.diary-editor {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
	gap: 12px;
}

.diary-col {
	display: flex;
	flex-direction: column;
	gap: 8px;
	padding: 12px;
	border: 1px solid var(--line-2);
	border-radius: var(--r-md);
	background: var(--bg-2);
}

.diary-col-head {
	display: flex;
	align-items: baseline;
	justify-content: space-between;
	gap: 8px;
	flex-wrap: wrap;
}

.diary-col-title {
	font-family: var(--mono);
	font-weight: 600;
}

.diary-col-foot {
	display: flex;
	justify-content: flex-end;
}

textarea {
	width: 100%;
	padding: 10px;
	border-radius: var(--r-sm);
	border: 1px solid var(--line-3);
	background: var(--bg-1);
	color: var(--ink-1);
	font: inherit;
	font-size: 13px;
	line-height: 1.7;
	resize: vertical;
}

.field-block {
	display: flex;
	flex-direction: column;
	align-items: stretch;
	gap: 6px;
}

.field-block select,
.field-block input {
	width: 100%;
}

/* ===== \u94A5\u5319\u6263 ===== */
.tier-grid {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
	gap: 12px;
}

.tier-col {
	background: var(--bg-1);
	border: 1px solid var(--line-2);
	border-radius: var(--r-lg);
	display: flex;
	flex-direction: column;
	min-height: 160px;
}

.tier-col.is-over {
	border-color: var(--warn);
}

.tier-col.is-under {
	border-color: var(--line-4);
}

.tier-head {
	display: flex;
	align-items: baseline;
	gap: 8px;
	padding: 10px 14px;
	border-bottom: 1px solid var(--line-1);
}

.tier-name {
	font-weight: 600;
}

.tier-count {
	font-size: 18px;
	font-weight: 600;
}

.tier-hint {
	margin-left: auto;
	color: var(--ink-3);
	font-size: 11px;
}

.tier-list {
	padding: 10px;
	display: flex;
	flex-direction: column;
	gap: 8px;
	overflow: auto;
}

.tier-card {
	padding: 8px 10px;
	border-radius: var(--r-md);
	background: var(--bg-2);
	border: 1px solid var(--line-1);
}

.tier-card-top {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 8px;
}

.tier-kw {
	font-weight: 500;
}

.tier-note {
	color: var(--ink-2);
	font-size: 12px;
}

.tier-card-foot {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 8px;
	margin-top: 6px;
}

.tier-last {
	color: var(--ink-3);
	font-size: 11px;
}

select,
input[type='text'],
input[type='search'],
input[type='month'],
input[type='date'],
input[type='number'],
.search-row input {
	padding: 6px 10px;
	border-radius: var(--r-sm);
	border: 1px solid var(--line-3);
	background: var(--bg-1);
	color: var(--ink-1);
	font: inherit;
	font-size: 13px;
	min-width: 0;
}

input::placeholder {
	color: var(--ink-3);
}

/* ===== \u68C0\u7D22 ===== */
.search-row {
	display: flex;
	align-items: center;
	gap: 10px;
	flex-wrap: wrap;
}

.search-row > input:first-child {
	flex: 1;
	min-width: 220px;
}

.field {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	color: var(--ink-2);
	font-size: 12px;
}

.field.field-block {
	display: flex;
	flex-direction: column;
	align-items: stretch;
	gap: 6px;
}

.field.field-block select,
.field.field-block textarea {
	width: 100%;
}

.field.field-block input[type="time"] {
	width: 100%;
	max-width: 180px;
}

.field input[type="checkbox"] {
	width: auto;
}

.field input {
	width: 92px;
}

.stack-list {
	list-style: none;
	margin: 0;
	padding: 0;
	display: flex;
	flex-direction: column;
	gap: 10px;
}

.stack-item {
	padding: 10px 12px;
	border-radius: var(--r-md);
	border: 1px solid var(--line-1);
	background: var(--bg-2);
	display: flex;
	flex-direction: column;
	gap: 6px;
}

.stack-item-head {
	display: flex;
	align-items: center;
	gap: 8px;
	flex-wrap: wrap;
	font-size: 12px;
}

.stack-item-title {
	font-weight: 500;
}

/* ===== \u79C1\u4EBA\u7A7A\u95F4 ===== */
.space-preview {
	max-width: 100%;
	max-height: 360px;
	border-radius: var(--r-md);
	border: 1px solid var(--line-1);
	background: var(--bg-2);
	object-fit: contain;
}

/* ===== rofm \u9884\u89C8 ===== */
.preview {
	display: flex;
	flex-direction: column;
	gap: 10px;
	padding-top: 4px;
	border-top: 1px solid var(--line-1);
}

.preview-head {
	display: flex;
	align-items: center;
	gap: 10px;
	flex-wrap: wrap;
	font-size: 12px;
}

.preview-day {
	padding: 8px 10px;
	border-radius: var(--r-md);
	background: var(--bg-2);
}

.preview-day-head {
	display: flex;
	align-items: baseline;
	gap: 8px;
}

.file-list {
	margin: 6px 0 0;
	padding-left: 16px;
	font-size: 12px;
	color: var(--ink-2);
}

/* ===== \u914D\u7F6E ===== */
.kv-grid {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
	gap: 8px 16px;
}

.kv {
	display: flex;
	gap: 10px;
	font-size: 13px;
}

.kv-k {
	color: var(--ink-3);
	min-width: 130px;
	font-family: var(--mono);
	font-size: 12px;
}

.kv-v {
	min-width: 0;
	word-break: break-word;
}

/* ===== \u5F39\u7A97\u4E0E\u63D0\u793A ===== */
.modal-backdrop {
	position: fixed;
	inset: 0;
	background: rgba(15, 17, 21, 0.36);
	display: grid;
	place-items: center;
	padding: 24px;
	z-index: 40;
}

.modal {
	width: 480px;
	max-width: 100%;
	max-height: 80vh;
	overflow: auto;
	background: var(--bg-1);
	border: 1px solid var(--line-3);
	border-radius: var(--r-xl);
	box-shadow: 0 18px 48px rgba(15, 17, 21, 0.18);
}

.modal-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	padding: 14px 18px;
	border-bottom: 1px solid var(--line-1);
}

.modal-head h3 {
	margin: 0;
	font-size: 15px;
}

.modal-close {
	border: 0;
	background: transparent;
	color: var(--ink-3);
	font-size: 20px;
	line-height: 1;
	cursor: pointer;
}

.modal-body {
	padding: 18px;
	font-size: 13px;
}

.modal-foot {
	display: flex;
	justify-content: flex-end;
	gap: 8px;
	padding: 12px 18px;
	border-top: 1px solid var(--line-1);
}

.toasts {
	position: fixed;
	right: 20px;
	bottom: 20px;
	display: flex;
	flex-direction: column;
	gap: 8px;
	z-index: 60;
}

.toast {
	padding: 8px 14px;
	border-radius: var(--r-md);
	background: var(--ink-1);
	color: var(--bg-1);
	font-size: 13px;
	box-shadow: 0 10px 30px rgba(15, 17, 21, 0.22);
	animation: toast-in 0.18s var(--ease);
}

.toast-err {
	background: var(--err);
	color: #fff;
}

.toast-ok {
	background: var(--ok);
	color: #fff;
}

@keyframes toast-in {
	from {
		opacity: 0;
		transform: translateY(6px);
	}
}

.errorbox {
	display: flex;
	gap: 10px;
	align-items: baseline;
	padding: 10px 14px;
	border-radius: var(--r-md);
	background: var(--err-weak);
	color: var(--err);
	margin-bottom: 14px;
}

.spinner {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	color: var(--ink-3);
	font-size: 12px;
}

.spinner-dot {
	width: 10px;
	height: 10px;
	border-radius: 50%;
	border: 2px solid var(--line-3);
	border-top-color: var(--accent);
	animation: spin 0.8s linear infinite;
}

@keyframes spin {
	to {
		transform: rotate(360deg);
	}
}

@media (max-width: 860px) {
	.app {
		grid-template-columns: 1fr;
	}

	.rail {
		flex-direction: row;
		align-items: center;
		overflow-x: auto;
		border-right: 0;
		border-bottom: 1px solid var(--line-2);
	}

	.nav {
		flex-direction: row;
		gap: 8px;
	}

	.nav-group {
		display: flex;
		align-items: center;
		gap: 4px;
	}

	.nav-group-title {
		display: none;
	}

	.archive {
		grid-template-columns: 1fr;
	}
}

/* ============================================================
   \u661F\u7A79\u4E66\u518C\u76AE\u80A4\uFF1A\u6DF1\u84DD\u661F\u7A79 + \u70EB\u91D1\u63CF\u8FB9 + \u7F8A\u76AE\u7EB8\u9605\u8BFB\u533A
   \u53EA\u8986\u76D6\u89C6\u89C9\u5C42\uFF0C\u4E0D\u6539\u53D8\u7EC4\u4EF6\u7ED3\u6784\u3001\u7C7B\u540D\u4E0E\u6570\u636E\u4EA4\u4E92\u3002
   ============================================================ */
:root {
	--night-0: #050d1d;
	--night-1: #08172e;
	--night-2: #10264a;
	--night-3: #183760;
	--paper: #f5e9cc;
	--paper-2: #fff7e4;
	--ink-book: #352817;
	--ink-book-2: #6f5d42;
	--gold: #d8b66d;
	--gold-bright: #ffe7a5;
	--cyan: #83dcff;
	--violet: #bda4ff;

	--bg-base: var(--night-0);
	--bg-1: rgba(13, 31, 61, 0.84);
	--bg-2: rgba(22, 48, 88, 0.62);
	--bg-3: rgba(255, 255, 255, 0.08);
	--bg-overlay: #102344;
	--line-1: rgba(216, 182, 109, 0.12);
	--line-2: rgba(216, 182, 109, 0.24);
	--line-3: rgba(216, 182, 109, 0.38);
	--line-4: rgba(255, 231, 165, 0.56);
	--ink-1: #f4f0e4;
	--ink-2: #c9d5ea;
	--ink-3: #8494ad;
	--accent: var(--gold);
	--accent-weak: rgba(216, 182, 109, 0.15);
	--accent-ink: var(--gold-bright);
	--ok: #78e0ad;
	--ok-weak: rgba(120, 224, 173, 0.12);
	--warn: #ffd166;
	--warn-weak: rgba(255, 209, 102, 0.13);
	--err: #ff8585;
	--err-weak: rgba(255, 133, 133, 0.13);
	--hot: #ff9a8a;
	--warm: #ffd166;
	--cold: #83dcff;
	--sunk: #8b98ad;
	--font: "Source Han Sans SC VF", "PingFang SC", "Microsoft YaHei", sans-serif;
	--serif: "Source Han Serif CN", "Songti SC", "STSong", serif;
	color-scheme: dark;
}

body {
	background:
		radial-gradient(circle at 78% -12%, rgba(89, 132, 255, 0.30), transparent 34%),
		radial-gradient(circle at 8% 108%, rgba(154, 91, 214, 0.20), transparent 36%),
		linear-gradient(135deg, #061126 0%, #08172e 48%, #050b18 100%);
	background-attachment: fixed;
}

h1, h2, h3, .brand-title, .panel-title h3, .layer-card-name,
.tier-name, .stat-value, .modal-head h3, .archive-month {
	font-family: var(--serif);
}

.dsh-panel {
	min-height: 100%;
	background: transparent;
}

.dsh-panel-bar {
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
	padding: 10px 14px;
	border-bottom: 1px solid var(--line-2);
	background: rgba(5, 13, 29, 0.72);
}

.dsh-panel-bar input {
	flex: 1;
	min-width: 180px;
}

.app {
	position: relative;
	min-height: 100%;
}

.app::before {
	content: "";
	position: absolute;
	inset: 0;
	pointer-events: none;
	background-image:
		linear-gradient(rgba(131, 220, 255, 0.032) 1px, transparent 1px),
		linear-gradient(90deg, rgba(131, 220, 255, 0.032) 1px, transparent 1px);
	background-size: 52px 52px;
	mask-image: radial-gradient(circle at 62% 28%, #000, transparent 76%);
}

.rail, .main {
	position: relative;
	z-index: 1;
}

.rail {
	background:
		linear-gradient(180deg, rgba(7, 18, 38, 0.96), rgba(5, 12, 27, 0.92));
	border-right: 1px solid var(--line-2);
	padding: 20px 14px 14px;
	gap: 16px;
}

.brand {
	gap: 11px;
	padding: 2px 6px 16px;
}

.brand-mark {
	width: 42px;
	height: 42px;
	border-radius: 50%;
	color: var(--gold-bright);
	background:
		radial-gradient(circle, #294b7d 0%, #102344 58%, #081428 100%);
	border: 1px solid rgba(255, 231, 165, 0.58);
	box-shadow: 0 0 24px rgba(216, 182, 109, 0.20);
	font-family: var(--serif);
	font-size: 19px;
}

.brand-title {
	color: var(--gold-bright);
	font-size: 20px;
	font-weight: 800;
	letter-spacing: 0.12em;
}

.brand-sub {
	margin-top: 3px;
	color: rgba(207, 220, 244, 0.48);
	font-size: 10px;
	letter-spacing: 0.14em;
}

.nav {
	gap: 12px;
}

.nav-group-title {
	color: rgba(131, 220, 255, 0.58);
	letter-spacing: 0.22em;
	font-size: 10px;
}

.nav-item {
	min-height: 38px;
	padding: 8px 11px;
	border: 1px solid transparent;
	border-radius: 11px;
	color: rgba(226, 235, 255, 0.68);
	font-size: 13px;
}

.nav-item:hover {
	color: #fff4d2;
	background: rgba(216, 182, 109, 0.09);
}

.nav-item.is-on {
	color: var(--gold-bright);
	font-weight: 600;
	background: linear-gradient(90deg, rgba(216, 182, 109, 0.20), rgba(216, 182, 109, 0.055));
	border-color: rgba(216, 182, 109, 0.28);
	box-shadow: inset 3px 0 0 var(--gold);
}

.nav-badge {
	background: #e85d67;
	box-shadow: 0 0 12px rgba(232, 93, 103, 0.45);
}

.rail-foot {
	border-top: 1px solid var(--line-1);
	color: var(--ink-3);
}

.mode-live {
	color: #bff5d8;
	background: rgba(120, 224, 173, 0.10);
	border: 1px solid rgba(120, 224, 173, 0.22);
}

.mode-mock {
	color: var(--gold-bright);
	background: rgba(216, 182, 109, 0.10);
	border: 1px solid rgba(216, 182, 109, 0.22);
}

.topbar {
	background: linear-gradient(180deg, rgba(7, 17, 35, 0.76), rgba(7, 17, 35, 0.20));
	border-bottom: 1px solid var(--line-2);
	color: var(--ink-2);
	padding: 12px 20px;
}

.topbar-item code, .topbar-item strong {
	color: var(--gold-bright);
}

.content {
	padding: 18px;
}

.stack {
	gap: 14px;
}

.panel,
.archive-left,
.tier-col {
	background:
		linear-gradient(145deg, rgba(20, 45, 83, 0.82), rgba(8, 20, 42, 0.76)),
		radial-gradient(circle at 100% 0%, rgba(131, 220, 255, 0.08), transparent 42%);
	border: 1px solid rgba(180, 205, 255, 0.14);
	border-radius: 17px;
	box-shadow: inset 0 1px 0 rgba(255, 244, 205, 0.08), 0 18px 44px rgba(0, 0, 0, 0.26);
}

.panel-head {
	padding: 14px 16px 12px;
	border-bottom: 1px solid var(--line-1);
}

.panel-title {
	flex-wrap: wrap;
}

.panel-title h3 {
	color: #fff0c4;
	font-size: 17px;
	font-weight: 700;
	letter-spacing: 0.08em;
}

.panel-sub {
	color: rgba(219, 231, 255, 0.48);
}

.panel-body {
	padding: 15px 16px 16px;
	gap: 12px;
}

.stat,
.layer-card,
.tier-card,
.stack-item,
.preview-day {
	background: rgba(255, 255, 255, 0.052);
	border: 1px solid rgba(255, 255, 255, 0.09);
	border-radius: 13px;
}

.stat {
	padding: 12px 13px;
}

.stat-value {
	color: #fff0bd;
	font-size: 21px;
	line-height: 1.15;
}

.stat-label {
	margin-top: 3px;
	color: rgba(226, 236, 255, 0.58);
}

.stat-hint, .stat-hint {
	color: var(--ink-3);
}

.stat-accent .stat-value,
.stat-cold .stat-value {
	color: var(--cyan);
}

.stat-hot .stat-value,
.stat-err .stat-value {
	color: var(--err);
}

.stat-warm .stat-value {
	color: var(--warn);
}

.stat-ok .stat-value {
	color: var(--ok);
}

.btn {
	min-height: 32px;
	padding: 7px 14px;
	border-radius: 10px;
	border-color: rgba(216, 182, 109, 0.34);
	background: rgba(216, 182, 109, 0.08);
	color: #f3e6c4;
	font-weight: 600;
}

.btn:hover:not(:disabled) {
	background: rgba(216, 182, 109, 0.16);
	border-color: rgba(255, 231, 165, 0.52);
}

.btn-primary {
	color: #241707;
	border-color: transparent;
	background: linear-gradient(180deg, #ffe9ad, #d8b66d);
	box-shadow: 0 8px 20px rgba(216, 182, 109, 0.20);
}

.btn-primary:hover:not(:disabled) {
	background: linear-gradient(180deg, #fff0bf, #e2c17a);
	filter: none;
}

.btn-quiet {
	border-color: transparent;
	background: transparent;
	color: var(--ink-2);
	box-shadow: none;
}

.btn-danger {
	color: #ffc4c4;
	border-color: rgba(255, 133, 133, 0.42);
	background: rgba(255, 133, 133, 0.08);
}

.chip {
	border: 1px solid rgba(255, 255, 255, 0.10);
	background: rgba(255, 255, 255, 0.06);
	color: rgba(235, 242, 255, 0.72);
	border-radius: 999px;
}

.chip-ok {
	color: #bff5d8;
	border-color: rgba(120, 224, 173, 0.26);
	background: rgba(120, 224, 173, 0.10);
}

.chip-warn {
	color: #ffe3a1;
	border-color: rgba(255, 209, 102, 0.28);
	background: rgba(255, 209, 102, 0.10);
}

.chip-err {
	color: #ffc4c4;
	border-color: rgba(255, 133, 133, 0.28);
	background: rgba(255, 133, 133, 0.10);
}

.chip-accent {
	color: var(--gold-bright);
	border-color: rgba(216, 182, 109, 0.32);
	background: rgba(216, 182, 109, 0.12);
}

.chip-button {
	cursor: pointer;
}

.chip-button.chip-accent {
	font-weight: 700;
}

.layer-grid {
	gap: 12px;
}

.layer-card {
	position: relative;
	padding: 24px 14px 13px;
	overflow: hidden;
}

.layer-card::after {
	content: "";
	position: absolute;
	right: -24px;
	top: -24px;
	width: 76px;
	height: 76px;
	border-radius: 50%;
	border: 1px solid rgba(216, 182, 109, 0.16);
	pointer-events: none;
}

.layer-grid .layer-card:nth-child(1)::before { content: "FLOOR 0"; }
.layer-grid .layer-card:nth-child(2)::before { content: "FLOOR 1"; }
.layer-grid .layer-card:nth-child(3)::before { content: "FLOOR 2"; }
.layer-grid .layer-card:nth-child(4)::before { content: "FLOOR 3"; }
.layer-grid .layer-card:nth-child(5)::before { content: "FLOOR 4"; }

.layer-card::before {
	position: absolute;
	top: 10px;
	left: 13px;
	color: var(--gold);
	font-family: var(--serif);
	font-size: 10px;
	letter-spacing: 0.18em;
}

.layer-card:hover {
	transform: translateY(-2px);
	border-color: rgba(216, 182, 109, 0.44);
	box-shadow: 0 14px 32px rgba(0, 0, 0, 0.28);
}

.layer-card-name {
	color: #fff1c8;
	font-family: var(--serif);
	font-size: 16px;
}

.layer-card-count {
	margin-top: 7px;
	color: var(--cyan);
	font-size: 13px;
}

.layer-card-hint {
	color: rgba(220, 232, 250, 0.48);
}

.feed-item {
	border-bottom-color: var(--line-1);
}

.feed-item:hover {
	background: rgba(255, 255, 255, 0.035);
	border-radius: 10px;
}

.feed-time {
	color: rgba(220, 232, 250, 0.42);
}

.feed-title, .stack-item-title {
	color: rgba(246, 248, 255, 0.88);
}

.feed-meta, .note, .stack-item, .tier-note, .tier-last, .file-list {
	color: rgba(226, 236, 255, 0.64);
}

.note-warn {
	color: var(--warn);
}

.empty {
	border-color: rgba(216, 182, 109, 0.26);
	background: rgba(0, 0, 0, 0.12);
}

.empty-title {
	color: #e9ddbd;
}

.table th {
	color: rgba(255, 231, 165, 0.62);
	border-bottom-color: var(--line-2);
}

.table td {
	border-bottom-color: var(--line-1);
	color: rgba(238, 244, 255, 0.76);
}

.table tbody tr:hover td {
	background: rgba(216, 182, 109, 0.055);
}

input, select, textarea,
.field input, .field select {
	border-color: rgba(216, 182, 109, 0.28);
	background: rgba(4, 13, 29, 0.62);
	color: #f3f1e8;
	border-radius: 10px;
}

input:focus, select:focus, textarea:focus {
	outline: none;
	border-color: rgba(255, 231, 165, 0.68);
	box-shadow: 0 0 0 3px rgba(216, 182, 109, 0.12);
}

option {
	background: #0b1a33;
	color: #f3f1e8;
}

.archive-month input {
	width: 100%;
}

.day {
	border: 1px solid transparent;
	border-radius: 11px;
}

.day:hover {
	background: rgba(216, 182, 109, 0.08);
}

.day.is-on {
	color: var(--gold-bright);
	border-color: rgba(216, 182, 109, 0.28);
	background: linear-gradient(135deg, rgba(216, 182, 109, 0.18), rgba(216, 182, 109, 0.06));
}

.tab {
	border-radius: 10px;
	color: rgba(235, 242, 255, 0.62);
}

.tab:hover {
	background: rgba(216, 182, 109, 0.10);
}

.tab.is-on {
	color: var(--gold-bright);
	border-color: rgba(216, 182, 109, 0.34);
	background: rgba(216, 182, 109, 0.13);
}

.seg, .seg-item {
	border-color: rgba(216, 182, 109, 0.28);
}

.seg button, .seg-item {
	background: rgba(7, 18, 38, 0.62);
	color: var(--ink-2);
}

.seg button.is-on, .seg-item.is-on {
	color: #241707;
	background: linear-gradient(180deg, #ffe9ad, #d8b66d);
	border-color: transparent;
}

.doc {
	background: rgba(4, 13, 29, 0.42);
	border-color: rgba(255, 255, 255, 0.08);
	color: rgba(238, 244, 255, 0.82);
	border-radius: 12px;
}

.diary-col {
	background: rgba(255, 255, 255, 0.05);
	border-color: rgba(255, 255, 255, 0.10);
}

.diary-col-title {
	color: var(--gold-bright);
}

.tier-head {
	border-bottom-color: var(--line-1);
}

.tier-name {
	color: #fff0c4;
	font-size: 16px;
}

.tier-count {
	color: var(--gold-bright);
}

.tier-card-foot select {
	min-height: 28px;
	padding: 3px 7px;
	font-size: 12px;
}

.locked {
	padding: 18px;
	border: 1px dashed rgba(216, 182, 109, 0.28);
	border-radius: 14px;
	background: rgba(0, 0, 0, 0.14);
}

.space-preview {
	border-color: var(--line-2);
	background: #071426;
}

.kv-k {
	color: rgba(255, 231, 165, 0.58);
}

/* \u6863\u6848\u9605\u8BFB\u533A\u4F7F\u7528\u7F8A\u76AE\u7EB8\uFF0C\u5F62\u6210\u201C\u6253\u5F00\u4E66\u518C\u201D\u7684\u4E3B\u573A\u666F */
.archive-right .panel {
	color: var(--ink-book);
	background:
		radial-gradient(circle at 100% 0%, rgba(255, 255, 255, 0.55), transparent 38%),
		linear-gradient(145deg, #fff8e8, #ecd9ad);
	border-color: rgba(154, 116, 52, 0.42);
	box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.42), 0 18px 44px rgba(0, 0, 0, 0.30);
}

.archive-right .panel-title h3 {
	color: #3d2b13;
}

.archive-right .panel-sub,
.archive-right .panel-sub code,
.archive-right .note,
.archive-right .locked,
.archive-right .locked p,
.archive-right .diary-col-head .muted {
	color: var(--ink-book-2);
}

.archive-right .panel-head {
	border-bottom-color: rgba(154, 116, 52, 0.22);
}

.archive-right .doc,
.archive-right .diary-readonly {
	color: #44351f;
	background: rgba(255, 255, 255, 0.52);
	border-color: rgba(154, 116, 52, 0.20);
}

.archive-right textarea {
	color: #352817;
	background: #fffaf0;
	border-color: rgba(154, 116, 52, 0.28);
}

.archive-right .diary-col {
	background: rgba(255, 255, 255, 0.42);
	border-color: rgba(154, 116, 52, 0.22);
}

.archive-right .diary-col-title {
	color: #6e4c16;
}

.archive-right .chip {
	color: #6b4d1d;
	background: rgba(216, 182, 109, 0.16);
	border-color: rgba(154, 116, 52, 0.24);
}

.archive-right .chip-ok {
	color: #17633a;
	background: rgba(34, 197, 94, 0.14);
	border-color: rgba(22, 120, 70, 0.22);
}

.archive-right .chip-warn {
	color: #8a5a00;
	background: rgba(245, 158, 11, 0.16);
	border-color: rgba(154, 116, 52, 0.24);
}

.archive-right .chip-accent {
	color: #315fa8;
	background: rgba(65, 118, 230, 0.12);
	border-color: rgba(65, 118, 230, 0.22);
}

.archive-right .btn:not(.btn-primary) {
	color: #5c3f16;
	background: rgba(255, 255, 255, 0.42);
	border-color: rgba(154, 116, 52, 0.28);
}

.archive-right .empty {
	background: rgba(255, 255, 255, 0.32);
	border-color: rgba(154, 116, 52, 0.28);
}

.archive-right .empty-title {
	color: #4a3517;
}

/* \u5F39\u7A97\u540C\u6837\u4F7F\u7528\u7F8A\u76AE\u7EB8 */
.modal-backdrop {
	background: rgba(2, 7, 16, 0.68);
	backdrop-filter: blur(5px);
}

.modal {
	color: var(--ink-book);
	background:
		radial-gradient(circle at 100% 0%, rgba(255, 255, 255, 0.62), transparent 36%),
		linear-gradient(145deg, #fff8e4, #ecd9ad);
	border: 1px solid rgba(154, 116, 52, 0.46);
	box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.45), 0 24px 70px rgba(0, 0, 0, 0.46);
}

.modal-head {
	border-bottom-color: rgba(154, 116, 52, 0.22);
}

.modal-head h3 {
	color: #3d2b13;
	font-size: 21px;
	letter-spacing: 0.06em;
}

.modal-close {
	color: var(--ink-book-2);
}

.modal-body, .modal-foot {
	color: var(--ink-book);
}

.modal-foot {
	border-top-color: rgba(154, 116, 52, 0.20);
}

.modal .note,
.modal label,
.modal .field,
.modal .kv-k {
	color: var(--ink-book-2);
}

.modal input,
.modal select,
.modal textarea {
	color: #352817;
	background: #fffaf0;
	border-color: rgba(154, 116, 52, 0.28);
}

.modal .table th {
	color: rgba(92, 63, 22, 0.62);
	border-bottom-color: rgba(154, 116, 52, 0.24);
}

.modal .table td {
	color: #44351f;
	border-bottom-color: rgba(154, 116, 52, 0.14);
}

.toast {
	color: #fff3cf;
	background: rgba(13, 31, 61, 0.95);
	border: 1px solid rgba(216, 182, 109, 0.38);
	box-shadow: 0 14px 34px rgba(0, 0, 0, 0.38);
}

.toast-ok {
	color: #082315;
	background: linear-gradient(180deg, #a9f0cb, #78e0ad);
	border-color: rgba(120, 224, 173, 0.5);
}

.toast-err {
	color: #fff;
	background: linear-gradient(180deg, #ff9a9a, #e45f68);
	border-color: rgba(255, 133, 133, 0.5);
}

.errorbox {
	color: #ffd0d0;
	background: rgba(239, 68, 68, 0.12);
	border: 1px solid rgba(255, 133, 133, 0.28);
}

.spinner-dot {
	border-color: rgba(216, 182, 109, 0.24);
	border-top-color: var(--gold);
}

/* \u6863\u6848\u697C\u6309\u4E66\u518C\u5DE5\u4F5C\u53F0\u94FA\u6EE1\u53EF\u7528\u9AD8\u5EA6\uFF0C\u907F\u514D\u9605\u8BFB\u533A\u4E0B\u65B9\u7559\u4E0B\u5927\u7247\u7A7A\u6D1E */
.archive-left .day-list {
	flex: 1;
	min-height: 180px;
}

.archive-right > .panel {
	flex: 1;
	min-height: 0;
}

.archive-right > .panel > .panel-body {
	flex: 1;
	min-height: 0;
}

.archive-right .doc {
	flex: 1;
	min-height: 360px;
	max-height: none;
}

@media (max-width: 860px) {
	.rail {
		padding: 10px 12px;
	}

	.brand-sub {
		display: none;
	}

	.content {
		padding: 12px;
	}

	.archive {
		grid-template-columns: 1fr;
		height: auto;
	}

	.archive-right .doc {
		min-height: 320px;
	}
}

/* ============================================================
   \u9884\u89C8\u5C01\u9762\uFF1A\u8FDB\u5165\u5E94\u7528\u524D\u53EA\u5C55\u793A\u4E66\u518C\u5165\u53E3
   ============================================================ */
.app-under-cover {
	display: contents;
}

.cover-gate {
	position: fixed;
	inset: 0;
	z-index: 100;
	display: grid;
	place-content: center;
	justify-items: center;
	gap: 18px;
	padding: 28px;
	overflow: auto;
	color: #f4ecd6;
	background:
		radial-gradient(circle at 50% 18%, rgba(54, 96, 170, 0.34), transparent 38%),
		radial-gradient(circle at 12% 82%, rgba(124, 76, 190, 0.18), transparent 34%),
		linear-gradient(135deg, #050d1d 0%, #08172e 48%, #040914 100%);
}

.cover-galaxy,
.cover-stars,
.cover-nebula {
	position: absolute;
	pointer-events: none;
}

.cover-galaxy {
	position: fixed;
	inset: -24%;
	z-index: 0;
	transform: rotate(-23deg);
	filter: blur(15px);
	opacity: 0.92;
	background:
		linear-gradient(90deg, transparent 0%, rgba(131, 220, 255, 0.07) 28%, rgba(214, 226, 255, 0.16) 46%, rgba(255, 239, 205, 0.18) 51%, rgba(189, 164, 255, 0.14) 59%, rgba(131, 220, 255, 0.07) 72%, transparent 100%),
		radial-gradient(ellipse 9% 23% at 22% 47%, rgba(131, 220, 255, 0.18), transparent 68%),
		radial-gradient(ellipse 12% 31% at 34% 51%, rgba(210, 226, 255, 0.23), transparent 70%),
		radial-gradient(ellipse 10% 27% at 45% 47%, rgba(255, 239, 205, 0.20), transparent 68%),
		radial-gradient(ellipse 15% 36% at 57% 53%, rgba(189, 164, 255, 0.21), transparent 72%),
		radial-gradient(ellipse 11% 29% at 70% 49%, rgba(131, 220, 255, 0.17), transparent 70%),
		radial-gradient(ellipse 6% 18% at 40% 43%, rgba(3, 8, 20, 0.30), transparent 72%),
		radial-gradient(ellipse 7% 21% at 53% 57%, rgba(3, 8, 20, 0.26), transparent 72%),
		radial-gradient(ellipse 5% 17% at 64% 45%, rgba(3, 8, 20, 0.24), transparent 72%);
}

.cover-stars {
	inset: 0;
	z-index: 0;
}

.cover-star {
	position: absolute;
	border-radius: 50%;
	animation-name: cover-twinkle;
	animation-timing-function: ease-in-out;
	animation-iteration-count: infinite;
}

.cover-nebula {
	z-index: 0;
	width: 42vw;
	height: 42vw;
	min-width: 360px;
	min-height: 360px;
	border-radius: 50%;
	filter: blur(70px);
	opacity: 0.16;
}

.cover-nebula-a {
	top: -18vw;
	right: -10vw;
	background: #4d82ff;
}

.cover-nebula-b {
	bottom: -20vw;
	left: -12vw;
	background: #8b5cf6;
}

.cover-book {
	position: relative;
	width: min(430px, calc(100vw - 32px));
	min-height: 612px;
	display: flex;
	flex-direction: column;
	align-items: center;
	padding: 42px 46px 30px 58px;
	border: 1px solid rgba(255, 231, 165, 0.58);
	border-radius: 18px 24px 24px 18px;
	background:
		radial-gradient(circle at 50% 17%, rgba(91, 145, 235, 0.28), transparent 34%),
		linear-gradient(145deg, #122d58 0%, #0a1b38 48%, #050d20 100%);
	box-shadow:
		inset 0 0 0 1px rgba(255, 255, 255, 0.08),
		inset 18px 0 38px rgba(0, 0, 0, 0.28),
		0 34px 90px rgba(0, 0, 0, 0.56),
		0 0 70px rgba(77, 130, 255, 0.12);
	animation: cover-rise 0.72s cubic-bezier(0.2, 0.8, 0.2, 1) both;
}

.cover-book::before {
	content: "";
	position: absolute;
	inset: 15px 15px 15px 27px;
	border: 1px solid rgba(216, 182, 109, 0.34);
	border-radius: 12px 16px 16px 12px;
	pointer-events: none;
}

.cover-spine {
	position: absolute;
	left: 0;
	top: 10px;
	bottom: 10px;
	width: 22px;
	border-radius: 18px 0 0 18px;
	background:
		linear-gradient(90deg, rgba(0, 0, 0, 0.42), rgba(216, 182, 109, 0.16) 48%, rgba(255, 231, 165, 0.08)),
		#07142b;
	border-right: 1px solid rgba(216, 182, 109, 0.28);
}

.cover-corner {
	position: absolute;
	width: 28px;
	height: 28px;
	border-color: rgba(255, 231, 165, 0.72);
	pointer-events: none;
}

.cover-corner-tl { top: 22px; left: 34px; border-top: 2px solid; border-left: 2px solid; border-top-left-radius: 8px; }
.cover-corner-tr { top: 22px; right: 22px; border-top: 2px solid; border-right: 2px solid; border-top-right-radius: 8px; }
.cover-corner-bl { bottom: 22px; left: 34px; border-bottom: 2px solid; border-left: 2px solid; border-bottom-left-radius: 8px; }
.cover-corner-br { bottom: 22px; right: 22px; border-bottom: 2px solid; border-right: 2px solid; border-bottom-right-radius: 8px; }

.cover-kicker {
	position: relative;
	z-index: 1;
	display: flex;
	align-items: center;
	gap: 10px;
	color: rgba(220, 232, 255, 0.58);
	font-size: 11px;
	letter-spacing: 0.18em;
	white-space: nowrap;
}

.cover-kicker-line {
	width: 34px;
	height: 1px;
	background: linear-gradient(90deg, transparent, rgba(216, 182, 109, 0.55));
}

.cover-kicker-line:last-child {
	background: linear-gradient(90deg, rgba(216, 182, 109, 0.55), transparent);
}

.cover-compass {
	position: relative;
	z-index: 1;
	width: 178px;
	height: 178px;
	margin: 30px 0 18px;
	color: var(--gold);
	filter: drop-shadow(0 0 22px rgba(131, 220, 255, 0.16));
}

.cover-compass svg {
	width: 100%;
	height: 100%;
}

.cover-title {
	position: relative;
	z-index: 1;
	margin: 0;
	color: #fff0bd;
	font-family: var(--serif);
	font-size: clamp(44px, 5vw, 58px);
	font-weight: 800;
	letter-spacing: 0.16em;
	text-indent: 0.16em;
	line-height: 1.1;
	text-shadow: 0 4px 24px rgba(255, 214, 128, 0.22);
}

.cover-pinyin {
	position: relative;
	z-index: 1;
	margin: 10px 0 0;
	color: rgba(180, 205, 244, 0.58);
	font-size: 11px;
	letter-spacing: 0.34em;
	text-indent: 0.34em;
}

.cover-divider {
	position: relative;
	z-index: 1;
	display: flex;
	align-items: center;
	gap: 12px;
	width: 100%;
	margin: 24px 0 18px;
	color: var(--gold);
}

.cover-divider span {
	flex: 1;
	height: 1px;
	background: linear-gradient(90deg, transparent, rgba(216, 182, 109, 0.42), transparent);
}

.cover-divider i {
	font-style: normal;
	font-size: 12px;
}

.cover-quote {
	position: relative;
	z-index: 1;
	margin: 0 0 28px;
	color: rgba(232, 240, 255, 0.72);
	font-family: var(--serif);
	font-size: 15px;
	line-height: 2;
	text-align: center;
}

.cover-enter {
	position: relative;
	z-index: 1;
	display: inline-flex;
	align-items: center;
	gap: 12px;
	min-width: 184px;
	justify-content: center;
	padding: 12px 24px;
	border: 1px solid rgba(255, 236, 181, 0.72);
	border-radius: 999px;
	color: #2a1b07;
	background: linear-gradient(180deg, #ffedb6, #d8b66d);
	box-shadow: 0 12px 30px rgba(216, 182, 109, 0.24), inset 0 1px 0 rgba(255, 255, 255, 0.65);
	font-family: var(--serif);
	font-size: 16px;
	font-weight: 800;
	letter-spacing: 0.12em;
	cursor: pointer;
	transition: transform 0.18s ease, box-shadow 0.18s ease, filter 0.18s ease;
}

.cover-enter:hover {
	transform: translateY(-2px);
	filter: brightness(1.04);
	box-shadow: 0 16px 38px rgba(216, 182, 109, 0.34), inset 0 1px 0 rgba(255, 255, 255, 0.72);
}

.cover-enter:active {
	transform: translateY(0);
}

.cover-enter em {
	font-style: normal;
	font-family: var(--font);
	font-size: 18px;
	transition: transform 0.18s ease;
}

.cover-enter:hover em {
	transform: translateX(3px);
}

.cover-footer {
	position: relative;
	z-index: 1;
	display: flex;
	align-items: center;
	justify-content: space-between;
	width: 100%;
	margin-top: auto;
	padding-top: 26px;
}

.cover-mode,
.cover-version {
	font-size: 11px;
	letter-spacing: 0.08em;
}

.cover-mode {
	padding: 4px 10px;
	border: 1px solid rgba(131, 220, 255, 0.24);
	border-radius: 999px;
	color: #bfeeff;
	background: rgba(131, 220, 255, 0.08);
}

.cover-version {
	color: rgba(220, 232, 255, 0.42);
	font-family: var(--mono);
}

.cover-hint {
	position: relative;
	z-index: 1;
	margin: 0;
	color: rgba(219, 231, 255, 0.42);
	font-size: 12px;
	letter-spacing: 0.06em;
	text-align: center;
	animation: cover-fade 0.8s 0.28s ease both;
}

@keyframes cover-rise {
	from {
		opacity: 0;
		transform: translateY(18px) scale(0.985);
	}
	to {
		opacity: 1;
		transform: translateY(0) scale(1);
	}
}

@keyframes cover-fade {
	from { opacity: 0; }
	to { opacity: 1; }
}

@keyframes cover-twinkle {
	0%, 100% { transform: scale(0.72); filter: brightness(0.72); }
	50% { transform: scale(1.18); filter: brightness(1.28); }
}

.topbar .cover-back-btn {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	border: 1px solid rgba(216, 182, 109, 0.30);
	background: rgba(216, 182, 109, 0.08);
	color: #f1dfb4;
	white-space: nowrap;
}

.topbar .cover-back-btn:hover:not(:disabled) {
	border-color: rgba(255, 231, 165, 0.56);
	background: rgba(216, 182, 109, 0.16);
}

.topbar .cover-back-btn span {
	font-size: 15px;
	line-height: 1;
}

@media (max-height: 760px) {
	.cover-gate {
		padding: 18px;
	}

	.cover-book {
		min-height: 560px;
		padding-top: 30px;
		padding-bottom: 24px;
	}

	.cover-compass {
		width: 142px;
		height: 142px;
		margin: 20px 0 12px;
	}

	.cover-divider {
		margin: 18px 0 14px;
	}

	.cover-quote {
		margin-bottom: 20px;
	}

	.cover-footer {
		padding-top: 18px;
	}
}

@media (max-width: 520px) {
	.cover-book {
		padding-left: 46px;
		padding-right: 28px;
	}

	.cover-kicker {
		font-size: 10px;
		letter-spacing: 0.1em;
	}

	.cover-kicker-line {
		width: 18px;
	}

	.cover-hint {
		font-size: 11px;
	}
}

@media (prefers-reduced-motion: reduce) {
	.cover-book,
	.cover-hint,
	.cover-star {
		animation: none;
	}

	.cover-enter,
	.cover-enter em,
	.cover-back-btn {
		transition: none;
	}
}

/* ===== \u642C\u5BB6 ===== */
.field-inline {
	display: flex;
	flex-direction: row;
	align-items: center;
	justify-content: flex-start;
	gap: 8px;
	font-size: 13px;
	text-align: left;
}

.field-block {
	text-align: left;
}

.note-danger {
	color: var(--err);
}

.checkout-choice-grid {
	display: grid;
	gap: 8px;
}

.checkout-choice {
	display: flex;
	flex-direction: column;
	gap: 6px;
	padding: 10px 12px;
	border: 1px solid var(--line-2);
	border-radius: var(--r-md);
	background: var(--bg-2);
}

.checkout-choice-head {
	display: flex;
	flex-wrap: wrap;
	align-items: baseline;
	justify-content: space-between;
	gap: 4px 8px;
	font-size: 13px;
}

.checkout-choice-options {
	display: flex;
	flex-wrap: wrap;
	gap: 6px;
}

.checkout-choice-option {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	padding: 5px 10px;
	border: 1px solid var(--line-3);
	border-radius: 999px;
	background: var(--bg-1);
	color: var(--ink-2);
	font-size: 12px;
	cursor: pointer;
}

.checkout-choice-option.active {
	border-color: var(--accent);
	background: var(--accent-weak);
	color: var(--ink-1);
}

.checkout-choice-option input {
	margin: 0;
	accent-color: var(--accent);
}

.moving-grid {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
	gap: 14px;
}

.home-hero {
	display: flex;
	flex-wrap: wrap;
	align-items: flex-end;
	justify-content: space-between;
	gap: 12px;
	padding: 16px 18px;
	border: 1px solid var(--line-2);
	border-radius: var(--r-lg);
	background: var(--bg-1);
}

.home-hero h2 {
	margin: 0 0 4px;
	font-size: 20px;
}

.home-stats {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 10px;
	font-size: 12px;
	color: var(--ink-3);
}

.package-card,
.consent-card {
	display: flex;
	flex-direction: column;
	gap: 8px;
	padding: 12px;
	border: 1px solid var(--line-2);
	border-radius: var(--r-md);
	background: var(--bg-2);
}

.package-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 8px;
}

.package-head strong {
	font-size: 13px;
	word-break: break-all;
}

.consent-row {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 10px;
	font-size: 13px;
}

.package-file-input {
	width: 100%;
	padding: 12px;
	border: 1px dashed var(--line-4);
	border-radius: var(--r-md);
	background: var(--bg-2);
	color: var(--ink-2);
	font-size: 13px;
	cursor: pointer;
	transition: border-color 160ms var(--ease), background 160ms var(--ease);
}

.package-file-input:hover {
	border-color: var(--accent);
	background: var(--accent-weak);
}

.package-file-input:focus-visible {
	outline: 2px solid var(--accent);
	outline-offset: 2px;
}

.package-file-input::file-selector-button {
	margin-right: 12px;
	padding: 7px 12px;
	border: 1px solid var(--line-3);
	border-radius: var(--r-sm);
	background: var(--bg-1);
	color: var(--ink-1);
	font: inherit;
	cursor: pointer;
}

.package-file-input:hover::file-selector-button {
	border-color: var(--accent);
	color: var(--accent-ink);
}

@media (max-width: 720px) {
	.moving-grid {
		grid-template-columns: 1fr;
	}

	.package-head,
	.consent-row,
	.row-actions {
		flex-wrap: wrap;
	}
}

/* ===== \u76EE\u5F55\u5360\u7528\u5206\u5E03 ===== */
.storage-summary {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
	gap: 12px;
	margin-bottom: 14px;
}

.storage-total,
.storage-last {
	display: grid;
	grid-template-columns: auto 1fr;
	align-items: baseline;
	gap: 4px 12px;
	padding: 13px 15px;
	border: 1px solid rgba(216, 182, 109, 0.20);
	border-radius: var(--r-md);
	background:
		linear-gradient(135deg, rgba(216, 182, 109, 0.10), rgba(131, 220, 255, 0.04)),
		var(--bg-2);
}

.storage-summary span {
	color: var(--ink-3);
	font-size: 12px;
	letter-spacing: 0.08em;
}

.storage-summary strong {
	color: var(--gold-2, #ffe7a5);
	font-family: var(--font-serif);
	font-size: 20px;
	line-height: 1.2;
}

.storage-summary em {
	grid-column: 2;
	color: var(--ink-3);
	font-size: 12px;
	font-style: normal;
}

.storage-bars {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
	gap: 12px 18px;
}

.storage-row {
	min-width: 0;
}

.storage-meta {
	display: grid;
	grid-template-columns: 1fr auto;
	align-items: baseline;
	gap: 2px 10px;
	margin-bottom: 7px;
}

.storage-meta span {
	color: var(--ink-1);
	font-size: 13px;
}

.storage-meta strong {
	color: var(--ink-1);
	font-size: 13px;
	font-weight: 600;
}

.storage-meta em {
	grid-column: 1 / -1;
	color: var(--ink-3);
	font-size: 11px;
	font-style: normal;
}

.storage-track {
	height: 7px;
	overflow: hidden;
	border: 1px solid rgba(131, 220, 255, 0.10);
	border-radius: 999px;
	background: rgba(5, 13, 29, 0.58);
	box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.32);
}

.storage-fill {
	display: block;
	height: 100%;
	border-radius: inherit;
	transition: width 240ms var(--ease);
}

.storage-fill-building {
	background: linear-gradient(90deg, #b98d48, #ffe7a5);
	box-shadow: 0 0 12px rgba(255, 231, 165, 0.22);
}

.storage-fill-public {
	background: linear-gradient(90deg, #c16a4b, #f3b08c);
	box-shadow: 0 0 12px rgba(243, 176, 140, 0.18);
}

.storage-fill-backup {
	background: linear-gradient(90deg, #4e8fc8, #83dcff);
	box-shadow: 0 0 12px rgba(131, 220, 255, 0.18);
}

.storage-fill-audit {
	background: linear-gradient(90deg, #7660c8, #bda4ff);
	box-shadow: 0 0 12px rgba(189, 164, 255, 0.18);
}

.storage-fill-run {
	background: linear-gradient(90deg, #4d9b8d, #8ff0d2);
	box-shadow: 0 0 12px rgba(143, 240, 210, 0.16);
}

.storage-fill-other {
	background: linear-gradient(90deg, #64748b, #aab8cc);
}

@media (max-width: 720px) {
	.storage-summary,
	.storage-bars {
		grid-template-columns: 1fr;
	}
}

/* ============================================================
   1.2.0 \u5168\u5C40\u9762\u677F\uFF1A\u5360\u6EE1 DSH \u4E3B\u533A\u7684\u9AD8\u5EA6\uFF0C\u6EDA\u52A8\u53EA\u53D1\u751F\u5728 .content
   ============================================================ */

/* DSH \u7684\u4E3B\u533A\u662F\u4E00\u4E2A flex \u5217\uFF08.mainPanel > \u6211\u4EEC\u7684\u9762\u677F\uFF09\uFF0C\u9AD8\u5EA6\u7531\u5BBF\u4E3B\u7684\u8868\u683C\u884C\u7EA6\u675F\u3002
   \u9762\u677F\u81EA\u5DF1\u518D\u5360\u6EE1\u8FD9\u683C\uFF1A\u8FDE\u63A5\u6761\u56FA\u5B9A\u9AD8\u5EA6\uFF0C.app \u5403\u6389\u5269\u4F59\u9AD8\u5EA6\uFF0C.content \u662F\u552F\u4E00\u7EB5\u5411\u6EDA\u52A8\u533A\u3002
   \u9884\u89C8\u9875\u91CC .app \u4E0D\u5728 .dsh-panel \u4E2D\uFF0C\u4ECD\u6309\u539F\u6765\u7684 100% \u9AD8\u5EA6\u5DE5\u4F5C\u3002 */
.dsh-panel {
	display: flex;
	flex-direction: column;
	flex: 1 1 auto;
	height: 100%;
	min-height: 0;
	overflow: hidden;
}

.dsh-panel .dsh-panel-bar {
	flex: none;
}

.dsh-panel .app {
	flex: 1 1 0;
	height: auto;
	min-height: 0;
	overflow: hidden;
	grid-template-rows: minmax(0, 1fr);
}

.dsh-panel .app .main {
	min-height: 0;
}

@media (max-width: 860px) {
	.dsh-panel .app {
		grid-template-rows: auto minmax(0, 1fr);
	}
}


/* ============================================================
   1.2.4 \u9192\u6765\u9875\uFF1A\u4E3B\u684C\u6BCF\u6B21\u4F1A\u8BDD\u9192\u6765\u65F6\u6536\u5230\u7684\u4E00\u9875\u53EA\u8BFB\u7D22\u5F15
   ============================================================ */

.returning-sheet {
	margin: 0;
	padding: 18px 20px;
	border-radius: var(--r-md);
	border: 1px solid rgba(216, 182, 109, 0.24);
	background:
		linear-gradient(160deg, rgba(20, 45, 83, 0.62), rgba(8, 20, 42, 0.72)),
		radial-gradient(circle at 0% 0%, rgba(131, 220, 255, 0.08), transparent 46%);
	color: var(--ink-1);
	font-family: var(--font);
	font-size: 13px;
	line-height: 1.85;
	white-space: pre-wrap;
	word-break: break-word;
	max-height: 62vh;
	overflow: auto;
	box-shadow: inset 0 1px 0 rgba(255, 244, 205, 0.08);
}

/* ============================================================
   1.2.5\uFF1A\u79F0\u547C\u5F52\u5C5E\u53EA\u8BFB\u503C \xB7 0 \u7EA7\u5BAA\u6CD5\u5171\u540C\u8D77\u8349
   ============================================================ */

.readonly-value {
	display: inline-flex;
	align-items: center;
	min-height: 36px;
	padding: 6px 12px;
	border: 1px solid var(--line-2);
	border-radius: var(--r-md);
	background: var(--bg-2);
	color: var(--ink-2);
}

.constitution-draft {
	display: flex;
	flex-direction: column;
	gap: 10px;
	padding: 12px;
	border: 1px solid var(--line-2);
	border-radius: var(--r-md);
	background: var(--bg-2);
}

.constitution-signs {
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
	align-items: center;
}

.constitution-suggestions {
	display: flex;
	flex-direction: column;
	gap: 6px;
}

.constitution-suggestion {
	display: flex;
	align-items: flex-start;
	justify-content: space-between;
	gap: 10px;
	font-size: 13px;
	line-height: 1.6;
}

/* ============================================================
   1.2.9 \u4E3B\u9898\u53EF\u9009\uFF1A\u6DF1\u8272\uFF08\u661F\u7A79\u4E66\u518C\uFF0C\u9ED8\u8BA4\uFF09/ \u6D45\u8272\uFF08\u6668\u5149\u7EB8\u9875\uFF09
   \u6DF1\u8272\u6CBF\u7528\u4E0A\u9762\u7684\u661F\u7A79\u76AE\u80A4\uFF1B\u6D45\u8272\u7528 :where(...) \u964D\u4F4E\u76AE\u80A4\u9009\u62E9\u5668\u6743\u91CD\uFF0C
   \u4E0D\u538B\u8FC7\u6863\u6848\u9605\u8BFB\u533A\u3001\u5F39\u7A97\u7B49\u66F4\u9AD8\u6743\u91CD\u7684\u7F8A\u76AE\u7EB8\u89C4\u5219\u3002
   ============================================================ */

.theme-toggle {
	display: inline-flex;
	align-items: center;
	gap: 5px;
	white-space: nowrap;
}

.theme-toggle svg {
	flex: none;
}

.theme-options {
	display: grid;
	grid-template-columns: repeat(2, minmax(0, 1fr));
	gap: 10px;
	max-width: 580px;
}

.theme-option {
	display: flex;
	align-items: center;
	gap: 12px;
	padding: 10px 12px;
	border: 1px solid var(--line-3);
	border-radius: 12px;
	background: var(--bg-2);
	color: var(--ink-1);
	font: inherit;
	text-align: left;
	cursor: pointer;
	transition: border-color 0.15s var(--ease), background 0.15s var(--ease), box-shadow 0.15s var(--ease);
}

.theme-option:hover {
	border-color: var(--line-4);
	background: var(--bg-3);
}

.theme-option.is-on {
	border-color: var(--gold);
	background: var(--accent-weak);
	box-shadow: 0 0 0 2px var(--accent-weak);
}

.theme-option:focus-visible {
	outline: 2px solid var(--accent);
	outline-offset: 2px;
}

.theme-preview {
	position: relative;
	flex: none;
	width: 54px;
	height: 36px;
	border: 1px solid var(--line-3);
	border-radius: 8px;
	overflow: hidden;
}

.theme-preview i {
	position: absolute;
	display: block;
	border-radius: 2px;
}

.theme-preview i:nth-child(1) {
	left: 0;
	top: 0;
	bottom: 0;
	width: 12px;
}

.theme-preview i:nth-child(2) {
	left: 17px;
	top: 8px;
	width: 27px;
	height: 4px;
}

.theme-preview i:nth-child(3) {
	left: 17px;
	top: 17px;
	width: 19px;
	height: 4px;
}

.theme-preview-dark {
	border-color: rgba(216, 182, 109, 0.4);
	background: linear-gradient(145deg, #122d58, #08172e 55%, #050d1d);
}

.theme-preview-dark i:nth-child(1) {
	background: #07142b;
	border-right: 1px solid rgba(216, 182, 109, 0.32);
}

.theme-preview-dark i:nth-child(2) {
	background: #d8b66d;
}

.theme-preview-dark i:nth-child(3) {
	background: rgba(131, 220, 255, 0.55);
}

.theme-preview-light {
	border-color: rgba(154, 116, 52, 0.4);
	background: linear-gradient(145deg, #fffaf0, #f3e6ca 55%, #ead8b4);
}

.theme-preview-light i:nth-child(1) {
	background: #ead8b4;
	border-right: 1px solid rgba(154, 116, 52, 0.3);
}

.theme-preview-light i:nth-child(2) {
	background: #a26f25;
}

.theme-preview-light i:nth-child(3) {
	background: rgba(37, 107, 133, 0.55);
}

.theme-option-copy {
	display: flex;
	flex-direction: column;
	gap: 2px;
	min-width: 0;
}

.theme-option-copy strong {
	color: var(--ink-1);
	font-size: 13px;
}

.theme-option-copy span {
	color: var(--ink-3);
	font-size: 11px;
}

.theme-option-check {
	flex: none;
	margin-left: auto;
	width: 18px;
	height: 18px;
	border: 1px solid var(--line-3);
	border-radius: 50%;
	display: grid;
	place-items: center;
	color: transparent;
	font-size: 11px;
	line-height: 1;
}

.theme-option.is-on .theme-option-check {
	border-color: var(--gold);
	background: var(--accent-weak);
	color: var(--accent-ink);
}

@media (max-width: 560px) {
	.theme-options {
		grid-template-columns: 1fr;
	}
}

/* ---------- \u6D45\u8272\u4E3B\u9898\uFF1A\u6668\u5149\u7EB8\u9875 + \u58A8\u91D1 ---------- */

:root[data-theme='light'] {
	--night-0: #f7f2e7;
	--night-1: #fffaf0;
	--night-2: #f3e8d3;
	--night-3: #eadcc0;
	--gold: #a26f25;
	--gold-bright: #7a5116;
	--cyan: #256b85;
	--violet: #6d4aa8;

	--bg-base: #f7f2e7;
	--bg-1: rgba(255, 252, 245, 0.92);
	--bg-2: rgba(255, 250, 240, 0.76);
	--bg-3: rgba(122, 83, 26, 0.07);
	--bg-overlay: #fffaf0;
	--line-1: rgba(122, 83, 26, 0.12);
	--line-2: rgba(122, 83, 26, 0.20);
	--line-3: rgba(122, 83, 26, 0.30);
	--line-4: rgba(122, 83, 26, 0.44);
	--ink-1: #2f2517;
	--ink-2: #5f513d;
	--ink-3: #75654d;
	--accent: var(--gold);
	--accent-weak: rgba(162, 111, 37, 0.12);
	--accent-ink: var(--gold-bright);
	--ok: #1f8a55;
	--ok-weak: rgba(31, 138, 85, 0.12);
	--warn: #a66a00;
	--warn-weak: rgba(166, 106, 0, 0.12);
	--err: #c33b3b;
	--err-weak: rgba(195, 59, 59, 0.10);
	--hot: #c33b3b;
	--warm: #a66a00;
	--cold: #256b85;
	--sunk: #8d7c64;
	color-scheme: light;
}

:where(:root[data-theme='light']) body {
	background:
		radial-gradient(circle at 78% -12%, rgba(216, 182, 109, 0.24), transparent 36%),
		radial-gradient(circle at 8% 108%, rgba(131, 190, 220, 0.14), transparent 36%),
		linear-gradient(135deg, #fdfaf4 0%, #f3ead9 48%, #f9f4ea 100%);
	background-attachment: fixed;
}

:where(:root[data-theme='light']) .dsh-panel-bar {
	background: rgba(255, 251, 242, 0.86);
	border-bottom-color: var(--line-2);
}

:where(:root[data-theme='light']) .app::before {
	background-image:
		linear-gradient(rgba(122, 83, 26, 0.045) 1px, transparent 1px),
		linear-gradient(90deg, rgba(122, 83, 26, 0.045) 1px, transparent 1px);
}

:where(:root[data-theme='light']) .rail {
	background: linear-gradient(180deg, rgba(255, 252, 245, 0.96), rgba(247, 239, 224, 0.94));
	border-right-color: var(--line-2);
}

:where(:root[data-theme='light']) .brand-mark {
	color: #4d3211;
	background: radial-gradient(circle, #fff7e0 0%, #f1dfb4 58%, #dcc188 100%);
	border-color: rgba(154, 116, 52, 0.55);
	box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.65), 0 8px 20px rgba(122, 83, 26, 0.16);
}

:where(:root[data-theme='light']) .brand-sub {
	color: rgba(84, 68, 47, 0.74);
}

:where(:root[data-theme='light']) .nav-group-title {
	color: rgba(122, 83, 26, 0.86);
}

:where(:root[data-theme='light']) .nav-item {
	color: rgba(74, 60, 42, 0.82);
}

:where(:root[data-theme='light']) .nav-item:hover {
	color: var(--accent-ink);
	background: rgba(162, 111, 37, 0.08);
}

:where(:root[data-theme='light']) .nav-item.is-on {
	color: var(--accent-ink);
	background: linear-gradient(90deg, rgba(162, 111, 37, 0.16), rgba(162, 111, 37, 0.045));
	border-color: rgba(162, 111, 37, 0.26);
}

:where(:root[data-theme='light']) .nav-badge {
	box-shadow: 0 0 10px rgba(232, 93, 103, 0.25);
}

:where(:root[data-theme='light']) .mode-live {
	color: #1f7a4c;
	background: rgba(31, 138, 85, 0.10);
	border-color: rgba(31, 138, 85, 0.24);
}

:where(:root[data-theme='light']) .mode-mock {
	color: var(--accent-ink);
	background: rgba(162, 111, 37, 0.10);
	border-color: rgba(162, 111, 37, 0.24);
}

:where(:root[data-theme='light']) .topbar {
	background: linear-gradient(180deg, rgba(255, 252, 245, 0.86), rgba(255, 250, 240, 0.44));
}

:where(:root[data-theme='light']) .panel,
:where(:root[data-theme='light']) .archive-left,
:where(:root[data-theme='light']) .tier-col {
	background:
		linear-gradient(145deg, rgba(255, 253, 248, 0.92), rgba(250, 243, 231, 0.86)),
		radial-gradient(circle at 100% 0%, rgba(131, 190, 220, 0.12), transparent 42%);
	border-color: rgba(154, 116, 52, 0.22);
	box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.72), 0 14px 34px rgba(78, 54, 24, 0.10);
}

:where(:root[data-theme='light']) .panel-title h3 {
	color: #4a3215;
}

:where(:root[data-theme='light']) .panel-sub {
	color: rgba(84, 68, 47, 0.78);
}

:where(:root[data-theme='light']) .stat,
:where(:root[data-theme='light']) .layer-card,
:where(:root[data-theme='light']) .tier-card,
:where(:root[data-theme='light']) .stack-item,
:where(:root[data-theme='light']) .preview-day {
	background: rgba(255, 255, 255, 0.55);
	border-color: rgba(122, 83, 26, 0.16);
}

:where(:root[data-theme='light']) .stat-value {
	color: var(--gold-bright);
}

:where(:root[data-theme='light']) .stat-label {
	color: rgba(84, 68, 47, 0.78);
}

:where(:root[data-theme='light']) .btn {
	border-color: rgba(162, 111, 37, 0.32);
	background: rgba(255, 255, 255, 0.55);
	color: #4a3517;
}

:where(:root[data-theme='light']) .btn:hover:not(:disabled) {
	border-color: rgba(122, 83, 26, 0.48);
	background: rgba(162, 111, 37, 0.12);
}

:where(:root[data-theme='light']) .btn-primary {
	color: #2b1b06;
	border-color: transparent;
	background: linear-gradient(180deg, #ffe9ad, #d8b66d);
	box-shadow: 0 8px 20px rgba(162, 111, 37, 0.18);
}

:where(:root[data-theme='light']) .btn-primary:hover:not(:disabled) {
	background: linear-gradient(180deg, #fff0bf, #e2c17a);
	filter: none;
}

:where(:root[data-theme='light']) .btn-quiet {
	border-color: transparent;
	background: transparent;
	color: var(--ink-2);
	box-shadow: none;
}

:where(:root[data-theme='light']) .btn-quiet:hover:not(:disabled) {
	border-color: transparent;
	background: rgba(162, 111, 37, 0.08);
	color: var(--accent-ink);
}

:where(:root[data-theme='light']) .btn-danger {
	color: #a12c2c;
	border-color: rgba(195, 59, 59, 0.40);
	background: rgba(195, 59, 59, 0.08);
}

:where(:root[data-theme='light']) .chip {
	border-color: rgba(122, 83, 26, 0.18);
	background: rgba(255, 255, 255, 0.55);
	color: #5c4c36;
}

:where(:root[data-theme='light']) .chip-ok {
	color: #1c7a4b;
	border-color: rgba(31, 138, 85, 0.28);
	background: rgba(31, 138, 85, 0.10);
}

:where(:root[data-theme='light']) .chip-warn {
	color: #8a5800;
	border-color: rgba(166, 106, 0, 0.28);
	background: rgba(166, 106, 0, 0.10);
}

:where(:root[data-theme='light']) .chip-err {
	color: #a12c2c;
	border-color: rgba(195, 59, 59, 0.28);
	background: rgba(195, 59, 59, 0.10);
}

:where(:root[data-theme='light']) .chip-accent {
	color: var(--accent-ink);
	border-color: rgba(162, 111, 37, 0.32);
	background: rgba(162, 111, 37, 0.12);
}

:where(:root[data-theme='light']) .chip-mute {
	color: var(--ink-3);
	border-color: rgba(122, 83, 26, 0.14);
	background: rgba(122, 83, 26, 0.06);
}

:where(:root[data-theme='light']) .layer-card::after {
	border-color: rgba(162, 111, 37, 0.22);
}

:where(:root[data-theme='light']) .layer-card:hover {
	border-color: rgba(162, 111, 37, 0.44);
	box-shadow: 0 14px 32px rgba(78, 54, 24, 0.14);
}

:where(:root[data-theme='light']) .layer-card-name {
	color: #4a3215;
}

:where(:root[data-theme='light']) .layer-card-hint {
	color: rgba(84, 68, 47, 0.76);
}

:where(:root[data-theme='light']) .feed-item:hover {
	background: rgba(162, 111, 37, 0.055);
}

:where(:root[data-theme='light']) .feed-time {
	color: rgba(84, 68, 47, 0.68);
}

:where(:root[data-theme='light']) .feed-title,
:where(:root[data-theme='light']) .stack-item-title {
	color: #2f2517;
}

:where(:root[data-theme='light']) .feed-meta,
:where(:root[data-theme='light']) .note,
:where(:root[data-theme='light']) .stack-item,
:where(:root[data-theme='light']) .tier-note,
:where(:root[data-theme='light']) .tier-last,
:where(:root[data-theme='light']) .file-list {
	color: rgba(62, 51, 35, 0.84);
}

:where(:root[data-theme='light']) .empty {
	border-color: rgba(162, 111, 37, 0.26);
	background: rgba(255, 255, 255, 0.35);
}

:where(:root[data-theme='light']) .empty-title {
	color: #5a4424;
}

:where(:root[data-theme='light']) .table th {
	color: rgba(112, 75, 22, 0.86);
}

:where(:root[data-theme='light']) .table td {
	color: #463a2a;
}

:where(:root[data-theme='light']) .table tbody tr:hover td {
	background: rgba(162, 111, 37, 0.06);
}

:where(:root[data-theme='light']) input,
:where(:root[data-theme='light']) select,
:where(:root[data-theme='light']) textarea,
:where(:root[data-theme='light']) .field input,
:where(:root[data-theme='light']) .field select {
	border-color: rgba(162, 111, 37, 0.30);
	background: rgba(255, 252, 246, 0.82);
	color: #322819;
}

:where(:root[data-theme='light']) input:focus,
:where(:root[data-theme='light']) select:focus,
:where(:root[data-theme='light']) textarea:focus {
	border-color: rgba(154, 116, 52, 0.65);
	box-shadow: 0 0 0 3px rgba(162, 111, 37, 0.14);
}

:where(:root[data-theme='light']) option {
	background: #fffaf0;
	color: #322819;
}

:where(:root[data-theme='light']) .day:hover {
	background: rgba(162, 111, 37, 0.08);
}

:where(:root[data-theme='light']) .day.is-on {
	border-color: rgba(162, 111, 37, 0.28);
	background: linear-gradient(135deg, rgba(162, 111, 37, 0.18), rgba(162, 111, 37, 0.06));
}

:where(:root[data-theme='light']) .tab {
	color: rgba(74, 60, 42, 0.80);
}

:where(:root[data-theme='light']) .tab:hover {
	background: rgba(162, 111, 37, 0.10);
}

:where(:root[data-theme='light']) .tab.is-on {
	color: var(--accent-ink);
	border-color: rgba(162, 111, 37, 0.34);
	background: rgba(162, 111, 37, 0.13);
}

:where(:root[data-theme='light']) .seg,
:where(:root[data-theme='light']) .seg-item {
	border-color: rgba(162, 111, 37, 0.28);
}

:where(:root[data-theme='light']) .seg button,
:where(:root[data-theme='light']) .seg-item {
	background: rgba(255, 250, 240, 0.72);
	color: var(--ink-2);
}

:where(:root[data-theme='light']) .seg button.is-on,
:where(:root[data-theme='light']) .seg-item.is-on {
	color: #241707;
	background: linear-gradient(180deg, #ffe9ad, #d8b66d);
}

:where(:root[data-theme='light']) .doc {
	background: rgba(255, 255, 255, 0.52);
	border-color: rgba(122, 83, 26, 0.18);
	color: #3f3322;
}

:where(:root[data-theme='light']) .diary-col {
	background: rgba(255, 255, 255, 0.46);
	border-color: rgba(122, 83, 26, 0.18);
}

:where(:root[data-theme='light']) .tier-name {
	color: #4a3215;
}

:where(:root[data-theme='light']) .locked {
	border-color: rgba(162, 111, 37, 0.30);
	background: rgba(162, 111, 37, 0.05);
}

:where(:root[data-theme='light']) .space-preview {
	border-color: var(--line-2);
	background: rgba(255, 255, 255, 0.55);
}

:where(:root[data-theme='light']) .kv-k {
	color: rgba(122, 83, 26, 0.80);
}

:where(:root[data-theme='light']) .modal-backdrop {
	background: rgba(51, 39, 22, 0.44);
}

:where(:root[data-theme='light']) .toast {
	color: #3a2b16;
	background: rgba(255, 250, 240, 0.97);
	border-color: rgba(154, 116, 52, 0.35);
	box-shadow: 0 14px 34px rgba(60, 40, 15, 0.22);
}

:where(:root[data-theme='light']) .toast-ok {
	color: #145c36;
	background: linear-gradient(180deg, #e3f7ec, #bde8d1);
	border-color: rgba(31, 138, 85, 0.42);
}

:where(:root[data-theme='light']) .toast-err {
	color: #8f2424;
	background: linear-gradient(180deg, #fde9e9, #f6cfcf);
	border-color: rgba(195, 59, 59, 0.42);
}

:where(:root[data-theme='light']) .errorbox {
	color: #8f2424;
	background: rgba(195, 59, 59, 0.08);
	border-color: rgba(195, 59, 59, 0.28);
}

:where(:root[data-theme='light']) .spinner-dot {
	border-color: rgba(162, 111, 37, 0.22);
	border-top-color: var(--gold);
}

:where(:root[data-theme='light']) .topbar .cover-back-btn {
	border-color: rgba(162, 111, 37, 0.30);
	background: rgba(162, 111, 37, 0.08);
	color: #5c4320;
}

:where(:root[data-theme='light']) .topbar .cover-back-btn:hover:not(:disabled) {
	border-color: rgba(162, 111, 37, 0.56);
	background: rgba(162, 111, 37, 0.16);
}

:where(:root[data-theme='light']) .storage-total,
:where(:root[data-theme='light']) .storage-last {
	border-color: rgba(154, 116, 52, 0.24);
	background:
		linear-gradient(135deg, rgba(162, 111, 37, 0.10), rgba(131, 190, 220, 0.07)),
		var(--bg-2);
}

:where(:root[data-theme='light']) .storage-summary strong {
	color: var(--gold-bright);
}

:where(:root[data-theme='light']) .storage-track {
	border-color: rgba(154, 116, 52, 0.18);
	background: rgba(122, 83, 26, 0.10);
	box-shadow: inset 0 1px 3px rgba(122, 83, 26, 0.12);
}

:where(:root[data-theme='light']) .storage-fill-building {
	background: linear-gradient(90deg, #8a5a18, #c89a4a);
	box-shadow: 0 0 12px rgba(162, 111, 37, 0.16);
}

:where(:root[data-theme='light']) .storage-fill-public {
	background: linear-gradient(90deg, #a44d31, #cf805c);
	box-shadow: 0 0 12px rgba(164, 77, 49, 0.12);
}

:where(:root[data-theme='light']) .storage-fill-backup {
	background: linear-gradient(90deg, #2f7ea3, #6bb6d2);
	box-shadow: 0 0 12px rgba(47, 126, 163, 0.14);
}

:where(:root[data-theme='light']) .storage-fill-audit {
	background: linear-gradient(90deg, #5a46a0, #8b72c7);
	box-shadow: 0 0 12px rgba(90, 70, 160, 0.12);
}

:where(:root[data-theme='light']) .storage-fill-run {
	background: linear-gradient(90deg, #2f8273, #62baa2);
	box-shadow: 0 0 12px rgba(47, 130, 115, 0.12);
}

:where(:root[data-theme='light']) .storage-fill-other {
	background: linear-gradient(90deg, #64748b, #93a1b3);
}

:where(:root[data-theme='light']) .returning-sheet {
	border-color: rgba(154, 116, 52, 0.28);
	background:
		linear-gradient(160deg, rgba(255, 251, 241, 0.94), rgba(246, 236, 217, 0.90)),
		radial-gradient(circle at 0% 0%, rgba(131, 190, 220, 0.12), transparent 46%);
	color: var(--ink-1);
	box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.7), 0 8px 24px rgba(78, 54, 24, 0.08);
}

/* \u5C01\u9762\uFF1A\u6D45\u8272\u4E0B\u662F\u6668\u5149\u91CC\u7684\u4E00\u672C\u7EB8\u4E66 */
:where(:root[data-theme='light']) .cover-gate {
	color: #3b2a12;
	background:
		radial-gradient(circle at 50% 18%, rgba(255, 239, 205, 0.66), transparent 40%),
		radial-gradient(circle at 12% 82%, rgba(189, 214, 227, 0.32), transparent 38%),
		linear-gradient(135deg, #fbf6ea 0%, #f1e6cf 48%, #f7f0e2 100%);
}

:where(:root[data-theme='light']) .cover-galaxy {
	opacity: 0.28;
}

:where(:root[data-theme='light']) .cover-stars {
	opacity: 0.22;
}

:where(:root[data-theme='light']) .cover-nebula {
	opacity: 0.08;
}

:where(:root[data-theme='light']) .cover-book {
	border-color: rgba(154, 116, 52, 0.62);
	background:
		radial-gradient(circle at 50% 17%, rgba(255, 250, 236, 0.86), transparent 42%),
		linear-gradient(145deg, #fffaf0 0%, #f3e6ca 52%, #e8d3a8 100%);
	box-shadow:
		inset 0 0 0 1px rgba(255, 255, 255, 0.70),
		inset 18px 0 38px rgba(120, 83, 26, 0.10),
		0 34px 80px rgba(80, 55, 24, 0.22),
		0 0 60px rgba(202, 165, 92, 0.18);
}

:where(:root[data-theme='light']) .cover-book::before {
	border-color: rgba(154, 116, 52, 0.36);
}

:where(:root[data-theme='light']) .cover-spine {
	background:
		linear-gradient(90deg, rgba(120, 83, 26, 0.22), rgba(216, 182, 109, 0.25) 48%, rgba(255, 244, 214, 0.50)),
		#ead8b4;
	border-right-color: rgba(154, 116, 52, 0.34);
}

:where(:root[data-theme='light']) .cover-corner {
	border-color: rgba(154, 108, 42, 0.70);
}

:where(:root[data-theme='light']) .cover-kicker {
	color: rgba(84, 68, 47, 0.84);
}

:where(:root[data-theme='light']) .cover-compass {
	filter: drop-shadow(0 8px 22px rgba(154, 108, 42, 0.18));
}

:where(:root[data-theme='light']) .cover-compass svg [fill='#83dcff'] {
	fill: #4a9bb8;
}

:where(:root[data-theme='light']) .cover-compass svg [stroke='#83dcff'] {
	stroke: #4a9bb8;
}

:where(:root[data-theme='light']) .cover-compass svg [fill='#bda4ff'] {
	fill: #8b73c4;
}

:where(:root[data-theme='light']) .cover-compass svg [stroke='#bda4ff'] {
	stroke: #8b73c4;
}

:where(:root[data-theme='light']) .cover-title {
	color: #4a3215;
	text-shadow: 0 4px 20px rgba(162, 111, 37, 0.18);
}

:where(:root[data-theme='light']) .cover-pinyin {
	color: rgba(84, 68, 47, 0.74);
}

:where(:root[data-theme='light']) .cover-quote {
	color: #5f513d;
}

:where(:root[data-theme='light']) .cover-enter {
	border-color: rgba(154, 108, 42, 0.55);
	color: #2a1b07;
	background: linear-gradient(180deg, #ffedb6, #d8b66d);
	box-shadow: 0 12px 30px rgba(154, 108, 42, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.65);
}

:where(:root[data-theme='light']) .cover-enter:hover {
	box-shadow: 0 16px 38px rgba(154, 108, 42, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.72);
}

:where(:root[data-theme='light']) .cover-mode {
	border-color: rgba(37, 107, 133, 0.28);
	color: #1f5d75;
	background: rgba(37, 107, 133, 0.09);
}

:where(:root[data-theme='light']) .cover-version,
:where(:root[data-theme='light']) .cover-hint {
	color: rgba(84, 68, 47, 0.74);
}

/* ===== 1.2.10 \u540D\u5B57\u4E0E\u5C01\u9762\uFF1A\u56DB\u5904\u53EF\u6539\u6587\u5B57\u7684\u81EA\u9002\u5E94\u4E0E\u8BBE\u7F6E\u8868\u5355 ===== */
.brand-title {
	min-width: 0;
	overflow-wrap: anywhere;
	text-wrap: balance;
}

.brand-copy {
	min-width: 0;
}

.brand-mark.is-two {
	font-size: 15px;
	letter-spacing: 0;
}

.brand-mark.is-three {
	font-size: 11px;
	letter-spacing: 0;
}

.brand-mark.is-four {
	font-size: 9px;
	letter-spacing: 0;
}

.brand-title.is-long {
	font-size: 16px;
	letter-spacing: 0.06em;
	line-height: 1.3;
}

.brand-title.is-xlong {
	font-size: 13px;
	letter-spacing: 0.02em;
	line-height: 1.3;
}

.cover-title.is-medium {
	font-size: clamp(34px, 4vw, 44px);
	letter-spacing: 0.10em;
	text-indent: 0.10em;
}

.cover-title.is-small {
	max-width: 100%;
	font-size: clamp(25px, 3vw, 34px);
	letter-spacing: 0.06em;
	text-indent: 0.06em;
	line-height: 1.24;
	overflow-wrap: anywhere;
}

.cover-title.is-tiny {
	max-width: 100%;
	font-size: clamp(22px, 2.6vw, 28px);
	letter-spacing: 0.04em;
	text-indent: 0.04em;
	line-height: 1.28;
	overflow-wrap: anywhere;
}

.cover-title.is-micro {
	max-width: 100%;
	font-size: clamp(18px, 2.2vw, 24px);
	letter-spacing: 0.04em;
	text-indent: 0.04em;
	line-height: 1.28;
	overflow-wrap: anywhere;
}

.cover-quote {
	max-width: 100%;
	white-space: pre-wrap;
	overflow-wrap: anywhere;
}

.branding-form {
	display: flex;
	flex-direction: column;
	gap: 12px;
	max-width: 760px;
}

.branding-row {
	display: grid;
	grid-template-columns: minmax(130px, 180px) minmax(0, 1fr);
	gap: 12px;
}

.branding-field-label {
	display: flex;
	align-items: center;
	gap: 6px;
	flex-wrap: wrap;
	color: var(--ink-2);
}

.branding-form .field.field-block input,
.branding-form .field.field-block textarea {
	width: 100%;
	box-sizing: border-box;
}

.branding-form textarea {
	min-height: 78px;
	line-height: 1.7;
	resize: vertical;
}

.field-hint {
	color: var(--ink-3);
	font-size: 11px;
	line-height: 1.55;
}

@media (max-width: 640px) {
	.branding-row {
		grid-template-columns: minmax(0, 1fr);
	}
}

/* ===== \u516C\u5171\u533A\u57DF ===== */
.public-intro {
	max-width: 960px;
	margin: 0 0 4px;
	line-height: 1.8;
}

.public-room-tabs {
	display: flex;
	flex-wrap: wrap;
	gap: 10px;
	margin-top: 12px;
}

.public-room-tab {
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	gap: 2px;
	min-width: 132px;
	max-width: 100%;
	padding: 9px 14px 8px;
	border: 1px solid var(--line-2);
	border-radius: var(--r-md);
	background: var(--bg-2);
	color: var(--ink-1);
	font: inherit;
	text-align: left;
	cursor: pointer;
	transition: border-color 140ms var(--ease), background 140ms var(--ease);
}

.public-room-tab:hover {
	border-color: var(--line-4);
}

.public-room-tab.is-on {
	border-color: var(--accent);
	background: var(--accent-weak);
}

.public-room-tab-name {
	font-size: 14px;
	font-weight: 600;
	overflow-wrap: anywhere;
}

.public-room-tab-meta {
	font-size: 11px;
	color: var(--ink-2);
}

.public-room-desc {
	margin: 0;
	white-space: pre-wrap;
	overflow-wrap: anywhere;
	color: var(--ink-1);
	font-size: 14px;
	line-height: 1.8;
}

.public-delete-banner {
	display: flex;
	align-items: center;
	justify-content: space-between;
	flex-wrap: wrap;
	gap: 10px 16px;
	padding: 12px 16px;
	border: 1px solid var(--line-2);
	border-radius: var(--r-md);
	background: var(--bg-1);
	font-size: 13px;
	line-height: 1.7;
}

.public-delete-banner.is-asking {
	border-color: var(--warn);
	background: var(--warn-weak);
}

.public-file-input {
	display: none;
}

.public-editor-field input {
	width: 100%;
}

.public-editor-field textarea {
	width: 100%;
	min-height: 76px;
	line-height: 1.7;
	resize: vertical;
}

@media (max-width: 640px) {
	.public-room-tabs {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
	}

	.public-room-tab {
		min-width: 0;
	}

	.public-delete-banner {
		align-items: flex-start;
	}
}

/* ===== DSH \u4E3B\u9762\u677F\u91CC\u7684\u5C01\u9762\uFF08\u4E0D\u662F\u6574\u7A97 fixed\uFF0C\u53EA\u76D6\u4F4F\u4E3B\u533A\uFF0C\u4E0D\u6321 DSH \u4FA7\u680F\uFF09 ===== */
.dsh-panel {
	position: relative;
}

.dsh-panel.is-covering {
	overflow: hidden;
}

.cover-gate.is-embedded {
	position: absolute;
	inset: 0;
	z-index: 30;
	width: 100%;
	height: 100%;
}

.cover-gate.is-embedded .cover-galaxy {
	position: absolute;
}

.cover-gate.is-embedded .cover-book {
	width: min(430px, calc(100% - 32px));
}

/* ===== \u9192\u7761\u65E5\u5386\uFF08\u53EA\u8BFB\u56DE\u770B\uFF09 ===== */
.sched-cal-head {
	display: flex;
	align-items: baseline;
	justify-content: space-between;
	gap: 12px;
	margin: 4px 0 8px;
}
.sched-cal-head strong {
	font-size: 15px;
}
.sched-cal-grid {
	display: grid;
	grid-template-columns: repeat(7, minmax(0, 1fr));
	gap: 6px;
}
.sched-cal-week {
	text-align: center;
	font-size: 11px;
	color: var(--ink-3);
	padding: 2px 0;
}
.sched-cal-blank {
	min-height: 72px;
}
.sched-cal-day {
	display: flex;
	flex-direction: column;
	gap: 4px;
	min-width: 0;
	min-height: 72px;
	padding: 6px;
	text-align: left;
	color: var(--ink-1);
	font: inherit;
	background: var(--bg-1);
	border: 1px solid var(--line-2);
	border-radius: var(--r-sm);
	cursor: pointer;
	transition: border-color 0.15s var(--ease), background 0.15s var(--ease), transform 0.15s var(--ease);
}
.sched-cal-day:hover {
	border-color: var(--accent);
	transform: translateY(-1px);
}
.sched-cal-day.is-today {
	border-color: var(--accent);
	box-shadow: 0 0 0 2px var(--accent-weak);
}
.sched-cal-day.is-picked {
	background: var(--accent-weak);
}
.sched-cal-day.is-enough {
	border-bottom-color: var(--ok);
}
.sched-cal-day.is-out {
	color: var(--ink-3);
	background: var(--bg-2);
	border-color: var(--line-1);
	cursor: default;
	opacity: 0.55;
}
.sched-cal-day.is-out:hover {
	transform: none;
	border-color: var(--line-1);
}
.sched-cal-top {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 4px;
	font-size: 12px;
	font-weight: 600;
	line-height: 1.2;
}
.sched-cal-today-tag {
	font-size: 9px;
	font-weight: 500;
	padding: 1px 4px;
	border-radius: var(--r-xs);
	color: var(--accent-ink);
	background: var(--accent-weak);
}
.sched-cal-track {
	position: relative;
	height: 7px;
	border-radius: 6px;
	background: var(--bg-2);
	overflow: hidden;
	flex: none;
}
.sched-cal-sleepbar {
	position: absolute;
	top: 0;
	bottom: 0;
	background: var(--accent);
	opacity: 0.55;
	border-radius: 3px;
}
.sched-cal-sleepbar + .sched-cal-sleepbar {
	opacity: 0.75;
}
.sched-cal-dot {
	position: absolute;
	top: 50%;
	width: 5px;
	height: 5px;
	margin: -2.5px 0 0 -2.5px;
	border-radius: 50%;
	background: var(--warn);
}
.sched-cal-dot.is-free {
	background: var(--ink-3);
	width: 3px;
	height: 3px;
	margin: -1.5px 0 0 -1.5px;
}
.sched-cal-meta {
	font-size: 10px;
	line-height: 1.35;
	color: var(--ink-2);
	overflow-wrap: anywhere;
}
.sched-cal-meta .is-warn {
	color: var(--warn);
}
.sched-cal-detail {
	margin-top: 12px;
	padding: 12px;
	border: 1px solid var(--line-2);
	border-radius: var(--r-md);
	background: var(--bg-2);
}
.sched-cal-detail-head {
	display: flex;
	align-items: center;
	gap: 8px;
	margin-bottom: 4px;
}
.sched-cal-ref {
	color: var(--ink-3);
}
.sched-cal-items {
	list-style: none;
	margin: 8px 0 0;
	padding: 0;
	display: flex;
	flex-direction: column;
	gap: 6px;
}
.sched-cal-item {
	display: flex;
	align-items: center;
	gap: 8px;
	min-width: 0;
	font-size: 13px;
}
.sched-cal-time {
	flex: none;
	font-size: 12px;
	color: var(--ink-2);
}
.sched-cal-kind {
	flex: none;
	font-size: 11px;
	padding: 1px 6px;
	border-radius: var(--r-xs);
	background: var(--bg-3);
	color: var(--ink-2);
}
.sched-cal-kind.is-wake {
	color: var(--accent-ink);
	background: var(--accent-weak);
}
.sched-cal-kind.is-sleep {
	color: var(--accent-ink);
	background: var(--bg-overlay);
}
.sched-cal-kind.is-meal {
	color: #8a5a00;
	background: var(--warn-weak);
}
.sched-cal-item-text {
	min-width: 0;
	overflow-wrap: anywhere;
}
@media (max-width: 720px) {
	.sched-cal-grid {
		gap: 4px;
	}
	.sched-cal-day {
		min-height: 64px;
		padding: 4px;
	}
	.sched-cal-meta {
		font-size: 9px;
	}
	.sched-cal-week {
		font-size: 10px;
	}
}

/* ===== \u4F11\u606F\u6BB5 composer \u4EFB\u52A1\u6761\uFF08\u539F\u578B\uFF09 =====
 * \u6302\u5728 DSH \u7684 conversation.input.dock \u69FD\u4F4D\uFF08\u8F93\u5165\u6846\u4E0A\u65B9\uFF0C\u548C Todo / Goal / \u961F\u5217\u6761\u540C\u5217\uFF09\uFF0C\u6CBF\u7528\u5BBF\u4E3B\u4E3B\u9898\u53D8\u91CF\uFF1B
 * \u4E0D\u78B0\u8F93\u5165\u6846\u672C\u8EAB\u7684\u6837\u5F0F\uFF0C\u53EA\u8BA9 block \u7684 placeholder \u8BF4\u6E05\u695A\u300C\u5B83\u5728\u4F11\u606F\u300D\u3002
 */
.rws-rest-dock {
	box-sizing: border-box;
	display: flex;
	flex-direction: column;
	justify-content: center;
	gap: 6px;
	/* \u5BF9\u9F50 DSH \u8F93\u5165\u6846\u4E0A\u65B9\u7684\u4EFB\u52A1\u6761\uFF08Todo / Goal / \u961F\u5217\uFF09\uFF1A\u5728 composerStack \u91CC\u5C45\u4E2D\uFF0C
	   \u5BBD\u5EA6 = \u8F93\u5165\u5361\u7247\u5BBD - 4 \u4E2A dock inset\uFF0C\u548C GoalBar \u7684 .dock / .bar \u540C\u4E00\u6863\u3002 */
	width: calc(
		100% -
		var(--dsh-composer-side-clearance, 16px) -
		var(--dsh-composer-side-clearance, 16px) -
		var(--dsh-composer-dock-inset, 8px) -
		var(--dsh-composer-dock-inset, 8px) -
		var(--dsh-composer-dock-inset, 8px) -
		var(--dsh-composer-dock-inset, 8px)
	);
	max-width: calc(var(--dsh-composer-card-max-width, 800px) - 4 * var(--dsh-composer-dock-inset, 8px));
	margin: 0 auto;
	min-width: 0;
	min-height: 36px;
	padding: 6px 12px;
	border: 0;
	border-radius: var(--dsw-radius-md, 12px);
	background: var(--dsw-specific-menu, var(--bg-1));
	backdrop-filter: var(--dsw-menu-backdrop-filter, none);
	box-shadow: var(--dsw-elevation-panel, 0 6px 20px rgba(15, 17, 21, 0.08));
	color: var(--dsw-alias-label-primary, var(--ink-1));
	font-size: 12px;
	line-height: 1.5;
	text-align: left;
}
.rws-rest-row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 5px 8px;
	min-width: 0;
}
.rws-rest-status {
	display: inline-flex;
	align-items: center;
	gap: 5px;
	flex: 0 0 auto;
	white-space: nowrap;
}
.rws-rest-dot {
	width: 6px;
	height: 6px;
	border-radius: 50%;
	background: var(--dsw-alias-state-business-primary, var(--accent));
	box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-state-business-primary, var(--accent)) 18%, transparent);
}
.rws-rest-dock.is-awake .rws-rest-dot {
	background: var(--dsw-alias-state-success-primary, #16a34a);
	box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-state-success-primary, #16a34a) 18%, transparent);
}
.rws-rest-title {
	font-weight: 600;
}
.rws-rest-preview-chip {
	padding: 0 5px;
	border: 1px dashed var(--dsw-alias-border-l4, var(--line-4));
	border-radius: 999px;
	color: var(--dsw-alias-label-secondary, var(--ink-2));
	font-size: 10px;
	font-weight: 400;
	line-height: 1.6;
}
.rws-rest-window {
	color: var(--dsw-alias-label-secondary, var(--ink-2));
	font-size: 11px;
	font-variant-numeric: tabular-nums;
}
.rws-rest-hint,
.rws-rest-unlocked {
	min-width: 0;
	flex: 1 1 180px;
	color: var(--dsw-alias-label-secondary, var(--ink-2));
	overflow-wrap: anywhere;
}
.rws-rest-unlocked {
	color: var(--dsw-alias-state-success-primary, #16a34a);
}
.rws-rest-btn {
	appearance: none;
	flex: 0 0 auto;
	padding: 2px 9px;
	border: 1px solid var(--dsw-alias-border-l2, var(--line-3));
	border-radius: 999px;
	background: transparent;
	color: var(--dsw-alias-label-primary, var(--ink-1));
	font: inherit;
	font-size: 12px;
	line-height: 1.55;
	cursor: pointer;
	transition: background-color 120ms ease, border-color 120ms ease;
}
.rws-rest-btn:hover:not(:disabled) {
	background: var(--dsw-alias-interactive-bg-hover, rgba(127, 127, 127, 0.12));
}
.rws-rest-btn:focus-visible,
.rws-rest-linkbtn:focus-visible {
	outline: 2px solid var(--dsw-alias-state-business-primary, var(--accent));
	outline-offset: 2px;
}
.rws-rest-btn:disabled {
	opacity: 0.45;
	cursor: default;
}
.rws-rest-btn-wake {
	border-color: var(--dsw-alias-border-l2, var(--line-3));
	background: var(--dsw-alias-interactive-bg-hover, rgba(127, 127, 127, 0.08));
	font-weight: 500;
}
.rws-rest-btn-leave {
	color: var(--dsw-alias-state-business-primary, var(--accent));
	border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, var(--accent)) 42%, transparent);
}
.rws-rest-btn-primary {
	border-color: transparent;
	background: var(--dsw-alias-state-business-primary, var(--accent));
	color: var(--dsw-alias-label-on-color, #fff);
}
.rws-rest-btn-primary:hover:not(:disabled) {
	background: var(--dsw-alias-button-info-hover, var(--dsw-alias-state-business-primary, var(--accent)));
	opacity: 0.92;
}
.rws-rest-form {
	display: flex;
	flex-direction: column;
	gap: 6px;
	padding-top: 6px;
	border-top: 1px dashed var(--dsw-alias-border-l2, var(--line-3));
}
.rws-rest-textarea {
	display: block;
	width: 100%;
	min-height: 46px;
	max-height: 140px;
	resize: vertical;
	padding: 6px 8px;
	border: 1px solid var(--dsw-alias-border-l2, var(--line-3));
	border-radius: var(--dsw-radius-sm, 8px);
	background: var(--dsw-specific-input-major, var(--bg-1));
	color: var(--dsw-alias-label-primary, var(--ink-1));
	font: inherit;
	font-size: 12px;
	line-height: 1.5;
}
.rws-rest-textarea::placeholder {
	color: var(--dsw-alias-label-caption, var(--ink-3));
}
.rws-rest-textarea:focus {
	outline: 2px solid color-mix(in srgb, var(--dsw-alias-state-business-primary, var(--accent)) 40%, transparent);
	outline-offset: 1px;
}
.rws-rest-form-foot {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 6px;
}
.rws-rest-count {
	margin-right: auto;
	color: var(--dsw-alias-label-caption, var(--ink-3));
	font-size: 11px;
	font-variant-numeric: tabular-nums;
}
.rws-rest-letters {
	display: flex;
	flex-direction: column;
	gap: 4px;
	padding-top: 6px;
	border-top: 1px dashed var(--dsw-alias-border-l2, var(--line-3));
}
.rws-rest-letters-head {
	display: flex;
	flex-wrap: wrap;
	align-items: baseline;
	gap: 6px;
	font-weight: 600;
}
.rws-rest-letters-sub {
	color: var(--dsw-alias-label-secondary, var(--ink-2));
	font-weight: 400;
	font-size: 11px;
}
.rws-rest-letter-list {
	list-style: none;
	display: flex;
	flex-direction: column;
	gap: 3px;
	max-height: 96px;
	margin: 0;
	padding: 0 2px 0 0;
	overflow-y: auto;
}
.rws-rest-letter {
	display: flex;
	align-items: flex-start;
	gap: 6px;
	min-width: 0;
}
.rws-rest-letter-time {
	flex: 0 0 auto;
	color: var(--dsw-alias-label-secondary, var(--ink-2));
	font-size: 11px;
	font-variant-numeric: tabular-nums;
}
.rws-rest-letter-text {
	flex: 1 1 auto;
	min-width: 0;
	overflow-wrap: anywhere;
	white-space: pre-wrap;
}
.rws-rest-linkbtn {
	appearance: none;
	flex: 0 0 auto;
	padding: 0 2px;
	border: 0;
	background: transparent;
	color: var(--dsw-alias-label-secondary, var(--ink-2));
	font: inherit;
	font-size: 11px;
	line-height: inherit;
	text-decoration: underline;
	text-underline-offset: 2px;
	cursor: pointer;
}
.rws-rest-linkbtn:hover:not(:disabled) {
	color: var(--dsw-alias-state-business-primary, var(--accent));
}
.rws-rest-linkbtn:disabled {
	opacity: 0.45;
	cursor: default;
}
.rws-rest-error {
	color: var(--dsw-alias-label-error, #c0392b);
	font-size: 11px;
	overflow-wrap: anywhere;
}
.rws-rest-notice {
	color: var(--dsw-alias-label-secondary, var(--ink-2));
	font-size: 11px;
	overflow-wrap: anywhere;
}
.rws-rest-more {
	color: var(--dsw-alias-label-caption, var(--ink-3));
	font-size: 11px;
}
@media (max-width: 720px) {
	.rws-rest-hint,
	.rws-rest-unlocked {
		flex-basis: 100%;
	}
}

/* ===== \u8BBE\u7F6E\u9875\uFF1A\u4E2D\u67A2 / \u5DF2\u63A5\u5165\u5668\u5B98 ===== */
.hub-admin {
	gap: 14px;
}

.hub-section {
	display: flex;
	flex-direction: column;
	gap: 10px;
	min-width: 0;
}

.hub-section-head {
	display: flex;
	align-items: baseline;
	justify-content: space-between;
	gap: 12px;
	flex-wrap: wrap;
}

.hub-section-head h4 {
	margin: 0;
	font-size: 14px;
	font-weight: 600;
}

.hub-slot-grid {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
	gap: 10px;
}

.hub-slot {
	min-width: 0;
}

.hub-slot-paused {
	border-color: color-mix(in srgb, var(--warn) 42%, var(--line-2));
	background: color-mix(in srgb, var(--warn-weak) 58%, var(--bg-2));
}

.hub-slot-blank {
	border-style: dashed;
	background: color-mix(in srgb, var(--bg-1) 72%, transparent);
}

.hub-slot-blank .note {
	margin: 2px 0 0;
}

.hub-module {
	display: flex;
	flex-direction: column;
	gap: 6px;
	min-width: 0;
}

.hub-module-name {
	display: flex;
	align-items: baseline;
	gap: 8px;
	flex-wrap: wrap;
}

.hub-module-name .mono {
	color: var(--ink-3);
	font-size: 12px;
}

.hub-slot-actions {
	display: flex;
	align-items: center;
	gap: 8px;
	flex-wrap: wrap;
	margin-top: 2px;
}

.hub-event-list {
	list-style: none;
	margin: 0;
	padding: 0;
	max-height: 320px;
	overflow: auto;
	border: 1px solid var(--line-1);
	border-radius: var(--r-md);
	background: var(--bg-1);
}

.hub-event-item {
	display: grid;
	grid-template-columns: 150px minmax(0, 1fr);
	gap: 10px;
	padding: 9px 12px;
	border-bottom: 1px solid var(--line-1);
}

.hub-event-item:last-child {
	border-bottom: 0;
}

.hub-event-item time {
	color: var(--ink-3);
	font-size: 12px;
	padding-top: 1px;
}

.hub-event-item > div {
	display: flex;
	flex-direction: column;
	gap: 2px;
	min-width: 0;
}

.hub-event-item strong {
	font-size: 13px;
	font-weight: 600;
}

.hub-event-item .note {
	overflow-wrap: anywhere;
}

@media (max-width: 640px) {
	.hub-event-item {
		grid-template-columns: 1fr;
		gap: 3px;
	}

	.hub-event-list {
		max-height: 260px;
	}
}
`;

// client/src/client.tsx
var import_jsx_runtime23 = require("react/jsx-runtime");
var PLUGIN_ID = "ru-wo-su-shu";
var SLOT_KEY = "ru-wo-su-shu";
var NS = "ruWoSuShu";
var STORAGE_KEY = "ru-wo-su-shu:bridge";
var LEGACY_FALLBACK_DELAY_MS = 600;
function storeGet(key) {
  try {
    return globalThis.localStorage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}
function storeSet(key, value) {
  try {
    globalThis.localStorage?.setItem(key, value);
  } catch {
  }
}
function readBridge() {
  const params = new URLSearchParams(globalThis.location?.search ?? "");
  const fromQuery = params.get("bridge");
  const fromStore = storeGet(STORAGE_KEY);
  const url = fromQuery ?? fromStore ?? "";
  let token = params.get("token") ?? "";
  if (!token && url) {
    try {
      token = new URL(url).searchParams.get("token") ?? "";
    } catch {
      token = "";
    }
  }
  return { url, token };
}
function writeBridge(config) {
  if (!config.url) return;
  storeSet(STORAGE_KEY, config.url);
}
function createRemoteLink(ctx) {
  const link = { service: null, error: null, ready: Promise.resolve() };
  let settle = () => {
  };
  link.ready = new Promise((resolve) => {
    settle = resolve;
  });
  const injectFn = ctx.inject;
  const attach = async (host) => {
    if (!host) {
      link.error = "\u5BBF\u4E3B\u672A\u63D0\u4F9B Typert Remote \u901A\u9053";
      settle();
      return;
    }
    try {
      const unmount = await host.$mount(buildRemoteContribution());
      if (typeof injectFn === "function") {
        injectFn.call(ctx, ["remote", "remote." + REMOTE_NAMESPACE], (nsScope) => {
          try {
            const namespace = nsScope.remote[REMOTE_NAMESPACE];
            if (!namespace) throw new Error("\u8FDC\u7AEF\u547D\u540D\u7A7A\u95F4\u6CA1\u6709\u6302\u4E0A");
            link.service = createRemoteService(namespace);
            nsScope.effect(() => unmount, "ru-wo-su-shu: \u8FDC\u7AEF\u8D21\u732E");
          } catch (error) {
            link.error = error instanceof Error ? error.message : String(error);
          } finally {
            settle();
          }
        });
      } else {
        link.error = "\u5BBF\u4E3B\u672A\u63D0\u4F9B ctx.inject\uFF0C\u65E0\u6CD5\u6302\u8F7D Typert Remote";
        settle();
      }
    } catch (error) {
      link.error = error instanceof Error ? error.message : String(error);
      settle();
    }
  };
  if (typeof injectFn === "function") {
    injectFn.call(ctx, ["remote"], (scope) => {
      void attach(scope.remote);
    });
  } else {
    void attach(ctx.remote);
  }
  return link;
}
function createPanel(ctx, link) {
  return function RuWoSuShuPanel() {
    const [bridge, setBridge] = (0, import_react23.useState)(() => readBridge());
    const [input, setInput] = (0, import_react23.useState)(bridge.url);
    const [remoteService, setRemoteService] = (0, import_react23.useState)(link.service);
    const [connected, setConnected] = (0, import_react23.useState)(false);
    const [coverOpen, setCoverOpen] = (0, import_react23.useState)(true);
    (0, import_react23.useEffect)(() => {
      let alive = true;
      const timer = setTimeout(() => {
        if (alive) setRemoteService(link.service);
      }, 1500);
      void link.ready.then(() => {
        clearTimeout(timer);
        if (alive) setRemoteService(link.service);
      });
      return () => {
        alive = false;
        clearTimeout(timer);
      };
    }, [link]);
    const service = (0, import_react23.useMemo)(() => {
      if (remoteService) return remoteService;
      if (bridge.url) {
        return createHttpService({ mode: "live", api: bridge.url.replace(/\/$/, "") + "/api", token: bridge.token });
      }
      return createMockService();
    }, [remoteService, bridge]);
    (0, import_react23.useEffect)(() => {
      let alive = true;
      if (!remoteService && !bridge.url) {
        setConnected(false);
        return;
      }
      void service.overview().then(() => {
        if (alive) setConnected(true);
      }).catch(() => {
        if (alive) setConnected(false);
      });
      return () => {
        alive = false;
      };
    }, [service, bridge.url, remoteService]);
    const connect = (0, import_react23.useCallback)(() => {
      writeBridge({ url: input.trim(), token: bridge.token });
      setBridge({ url: input.trim(), token: bridge.token });
    }, [input, bridge.token]);
    const via = remoteService ? "Typert Remote" : bridge.url ? "\u56DE\u73AF\u6865" : "\u793A\u4F8B\u6570\u636E";
    const mode = remoteService || bridge.url ? "live" : "mock";
    return /* @__PURE__ */ (0, import_jsx_runtime23.jsxs)("div", { className: "dsh-panel" + (coverOpen ? " is-covering" : ""), children: [
      coverOpen ? null : /* @__PURE__ */ (0, import_jsx_runtime23.jsxs)("div", { className: "dsh-panel-bar", children: [
        remoteService ? null : /* @__PURE__ */ (0, import_jsx_runtime23.jsxs)(import_jsx_runtime23.Fragment, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime23.jsx)(
            "input",
            {
              value: input,
              placeholder: "\u56DE\u73AF\u6865\u5730\u5740\uFF0C\u4F8B\u5982 http://127.0.0.1:5177/",
              onChange: (e) => setInput(e.target.value)
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime23.jsx)("button", { className: "btn", onClick: connect, children: "\u8FDE\u63A5" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime23.jsx)("span", { className: "chip " + (connected ? "chip-ok" : "chip-mute"), children: connected ? "\u5DF2\u8FDE\u5BBF\u4E3B" : remoteService ? "\u8FDE\u4E0D\u4E0A" : "\u793A\u4F8B\u6570\u636E" }),
        /* @__PURE__ */ (0, import_jsx_runtime23.jsx)("span", { className: "chip chip-mute", children: via }),
        link.error ? /* @__PURE__ */ (0, import_jsx_runtime23.jsx)("span", { className: "chip chip-mute", title: link.error, children: "Remote \u4E0D\u53EF\u7528" }) : null
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime23.jsx)(ThemeProvider, { children: /* @__PURE__ */ (0, import_jsx_runtime23.jsxs)(BrandingProvider, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime23.jsx)("div", { className: "app-under-cover", inert: coverOpen || void 0, "aria-hidden": coverOpen || void 0, children: /* @__PURE__ */ (0, import_jsx_runtime23.jsx)(TermsProvider, { service, children: /* @__PURE__ */ (0, import_jsx_runtime23.jsx)(App, { service, mode, onBackToCover: () => setCoverOpen(true) }) }) }),
        coverOpen ? /* @__PURE__ */ (0, import_jsx_runtime23.jsx)(Cover, { embedded: true, mode, onEnter: () => setCoverOpen(false) }) : null
      ] }) })
    ] });
  };
}
function ArchivePanelIcon({ size = 16, active = false }) {
  return /* @__PURE__ */ (0, import_jsx_runtime23.jsxs)(
    "svg",
    {
      width: size,
      height: size,
      viewBox: "0 0 16 16",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: 1,
      strokeLinecap: "round",
      strokeLinejoin: "round",
      color: active ? "var(--dsw-alias-brand-primary, currentColor)" : "currentColor",
      "data-active": active ? "true" : void 0,
      "aria-hidden": "true",
      focusable: "false",
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime23.jsx)(
          "path",
          {
            vectorEffect: "non-scaling-stroke",
            d: "M8 4.15C6.6 3.15 4.4 2.8 2.3 3.05V12.7c2.1-.25 4.3.05 5.7 1.05 1.4-1 3.6-1.3 5.7-1.05V3.05C11.6 2.8 9.4 3.15 8 4.15Z"
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime23.jsx)("path", { vectorEffect: "non-scaling-stroke", d: "M8 4.15v9.6" }),
        /* @__PURE__ */ (0, import_jsx_runtime23.jsx)(
          "path",
          {
            vectorEffect: "non-scaling-stroke",
            d: "M4.1 5.8h1.8M10.1 5.8h1.8M4.1 8h1.8M10.1 8h1.8"
          }
        )
      ]
    }
  );
}
function LegacyHeaderAction() {
  return /* @__PURE__ */ (0, import_jsx_runtime23.jsx)(
    "button",
    {
      className: "btn btn-quiet",
      title: "\u6253\u5F00\u5982\u6211\u6240\u4E66",
      onClick: () => {
        globalThis.dispatchEvent(new CustomEvent("ru-wo-su-shu:open"));
      },
      children: readStoredBranding().brandTitle || "\u5982\u6211\u6240\u4E66"
    }
  );
}
function registerLegacyPanel(ctx, Panel2) {
  const disposers = [];
  disposers.push(
    ctx.slots.inject(
      "sidebar.right.pane.tab",
      () => ctx.slots.register(
        {
          name: "sidebar.right.pane.tab",
          key: SLOT_KEY,
          locale: NS,
          inject: () => ({})
        },
        Panel2
      )
    )
  );
  disposers.push(
    ctx.slots.inject(
      "conversation.session.header.actions",
      () => ctx.slots.register({ name: "conversation.session.header.actions", id: SLOT_KEY, locale: NS }, LegacyHeaderAction)
    )
  );
  const onOpen = () => {
    try {
      const sidebar = ctx.get?.("sidebarRight");
      if (sidebar && typeof sidebar.openTab === "function") sidebar.openTab(SLOT_KEY);
      else console.warn("ru-wo-su-shu: \u5BBF\u4E3B\u6CA1\u6709 sidebarRight.openTab\uFF0C\u65E0\u6CD5\u4ECE\u4F1A\u8BDD\u5934\u90E8\u6253\u5F00\u9762\u677F");
    } catch (error) {
      console.error("ru-wo-su-shu: \u6253\u5F00\u53F3\u4FA7\u680F\u5931\u8D25", error);
    }
  };
  if (typeof globalThis.addEventListener === "function") {
    globalThis.addEventListener("ru-wo-su-shu:open", onOpen);
    disposers.push(() => {
      globalThis.removeEventListener?.("ru-wo-su-shu:open", onOpen);
    });
  }
  return () => {
    for (const dispose of disposers.splice(0).reverse()) {
      try {
        dispose();
      } catch {
      }
    }
  };
}
function injectStyles() {
  if (typeof document === "undefined") return;
  if (document.getElementById("ru-wo-su-shu-style")) return;
  const style = document.createElement("style");
  style.id = "ru-wo-su-shu-style";
  style.textContent = styles_default;
  document.head.append(style);
}
function apply(ctx) {
  injectStyles();
  const link = createRemoteLink(ctx);
  const Panel2 = createPanel(ctx, link);
  let modernIcon = false;
  let modernMain = false;
  let legacyTimer = null;
  let legacyDispose = null;
  let legacyStopped = false;
  const stopLegacy = () => {
    if (legacyTimer !== null) {
      clearTimeout(legacyTimer);
      legacyTimer = null;
    }
    const dispose = legacyDispose;
    legacyDispose = null;
    if (dispose !== null) {
      try {
        dispose();
      } catch {
      }
    }
  };
  const modernSettled = () => {
    if (modernIcon && modernMain) stopLegacy();
  };
  const sidebarLabel = () => {
    try {
      return readStoredBranding().brandTitle || "\u5982\u6211\u6240\u4E66";
    } catch {
      return "\u5982\u6211\u6240\u4E66";
    }
  };
  const registerSidebarEntry = () => {
    modernIcon = true;
    modernSettled();
    return ctx.slots.register(
      {
        name: "sidebar.panellist",
        id: SLOT_KEY,
        order: 5,
        label: sidebarLabel,
        locale: NS
      },
      ArchivePanelIcon
    );
  };
  let disposeSidebarInject;
  const installSidebarEntry = () => {
    try {
      disposeSidebarInject?.();
    } catch {
    }
    disposeSidebarInject = ctx.slots.inject("sidebar.panellist", registerSidebarEntry);
  };
  ctx.effect(() => {
    installSidebarEntry();
    const onBrandingChanged = () => installSidebarEntry();
    globalThis.addEventListener?.("ru-wo-su-shu:branding-changed", onBrandingChanged);
    return () => {
      globalThis.removeEventListener?.("ru-wo-su-shu:branding-changed", onBrandingChanged);
      try {
        disposeSidebarInject?.();
      } catch {
      }
      disposeSidebarInject = void 0;
    };
  }, "ru-wo-su-shu: \u5DE6\u4FA7\u680F\u5168\u5C40\u9762\u677F\u5165\u53E3");
  ctx.effect(
    () => ctx.slots.inject("main", () => {
      modernMain = true;
      modernSettled();
      return ctx.slots.register(
        {
          name: "main",
          key: SLOT_KEY,
          locale: NS,
          inject: () => ({})
        },
        Panel2
      );
    }),
    "ru-wo-su-shu: \u5168\u5C40\u9762\u677F\u4E3B\u533A"
  );
  ctx.effect(() => {
    if (modernIcon && modernMain) return;
    legacyTimer = setTimeout(() => {
      legacyTimer = null;
      if (legacyStopped || modernIcon && modernMain) return;
      legacyDispose = registerLegacyPanel(ctx, Panel2);
    }, LEGACY_FALLBACK_DELAY_MS);
    return () => {
      legacyStopped = true;
      stopLegacy();
    };
  }, "ru-wo-su-shu: \u65E7\u5BBF\u4E3B\u964D\u7EA7\u5165\u53E3");
  ctx.effect(() => {
    const injectFn = ctx.inject;
    if (typeof injectFn !== "function") return;
    let current2 = null;
    const install = (conversation) => {
      if (current2 !== null) {
        try {
          current2();
        } catch {
        }
        current2 = null;
      }
      const RestDock = createRestDock({
        conversation,
        ready: link.ready,
        getService: () => link.service
      });
      const dispose = ctx.slots.inject(
        "conversation.input.dock",
        () => ctx.slots.register(
          {
            name: "conversation.input.dock",
            id: "ru-wo-su-shu-rest",
            order: 50,
            label: "\u4F11\u606F\u6BB5"
          },
          RestDock
        )
      );
      current2 = () => {
        try {
          dispose();
        } catch {
        }
      };
    };
    try {
      injectFn.call(ctx, ["conversation"], (scope) => {
        const conversation = scope?.conversation;
        if (!conversation || typeof conversation.blocks?.set !== "function") return;
        install(conversation);
        const scopeEffect = scope.effect;
        const cleanup = () => {
          const dispose = current2;
          current2 = null;
          dispose?.();
        };
        if (typeof scopeEffect === "function") scopeEffect.call(scope, () => cleanup, "ru-wo-su-shu: \u4F11\u606F\u6BB5 dock");
      });
    } catch {
    }
    return () => {
      const dispose = current2;
      current2 = null;
      dispose?.();
    };
  }, "ru-wo-su-shu: \u4F11\u606F\u6BB5 dock");
}
var inject = ["slots", "locale"];
var client_default = { name: PLUGIN_ID, apply, inject };

})()
			return module.exports
		},
	})
})()
