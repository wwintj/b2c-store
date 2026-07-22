import type { SeoCheckItem, SeoCheckSeverity } from "@/lib/admin/seo-checker";

const simplifiedCharacters: Record<string, string> = {
  "設": "设", "數": "数", "據": "据", "錯": "错", "誤": "误", "過": "过", "產": "产",
  "認": "认", "頁": "页", "長": "长", "語": "语", "開": "开", "啟": "启", "關": "关",
  "於": "于", "聯": "联", "絡": "络", "當": "当", "會": "会", "進": "进", "隱": "隐",
  "應": "应", "個": "个", "種": "种", "標": "标", "題": "题", "發": "发", "佈": "布",
  "實": "实", "導": "导", "資": "资", "時": "时", "後": "后", "檢": "检", "變": "变",
  "輸": "输", "寫": "写", "處": "处", "補": "补", "議": "议", "確": "确", "擊": "击",
  "無": "无", "圖": "图", "擋": "挡", "這": "这", "裡": "里", "從": "从", "將": "将",
  "與": "与", "瀏": "浏", "覽": "览", "閱": "阅", "讀": "读", "網": "网", "狀": "状",
  "態": "态", "暫": "暂", "細": "细", "優": "优", "維": "维", "護": "护", "屬": "属",
  "總": "总", "缺": "缺", "僅": "仅", "則": "则", "達": "达", "動": "动", "輯": "辑"
};

export function simplifySeoAdminText(value: string) {
  return Array.from(value, (character) => simplifiedCharacters[character] ?? character).join("");
}

const severityPriority: Record<SeoCheckSeverity, number> = {
  error: 0,
  warning: 1,
  info: 2,
  pass: 3
};

export function prioritizeSeoChecks(items: SeoCheckItem[]) {
  return [...items].sort((left, right) => severityPriority[left.severity] - severityPriority[right.severity]);
}
