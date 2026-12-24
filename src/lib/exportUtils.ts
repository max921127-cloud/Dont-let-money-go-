import {
  AppData,
  AssetsLiabilitiesData,
  CategoryConfig,
  CategoryId,
  ExpenseCategoryId,
  ExpenseItem,
  IncomeCategoryId,
  MonthlySheet,
  TransactionType,
} from '../types';
import {
  createId,
  DEFAULT_CATEGORIES,
  DEFAULT_QUICK_PRESETS,
  EXPENSE_CATEGORY_IDS,
  INCOME_CATEGORIES,
  INCOME_CATEGORY_IDS,
  normalizeSheet,
  STORAGE_KEY,
} from './storage';
import { normalizeAssetsData } from './assetsStorage';
import { getTodayDateStr } from './budget';

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportSheetToCsv(sheet: MonthlySheet, categories: CategoryConfig[]): void {
  const catMap = new Map<string, string>([
    ...categories.map((c): [string, string] => [c.id, c.name]),
    ...INCOME_CATEGORIES.map((c): [string, string] => [c.id, c.name]),
  ]);

  const header = ['帳目名稱', '日期', '收支類型', '類別代碼', '類別名稱', '金額', '備註'];
  const sorted = [...sheet.expenses].sort((a, b) =>
    a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1
  );

  const rows = sorted.map((exp) => [
    escapeCsvCell(sheet.name),
    escapeCsvCell(exp.date),
    escapeCsvCell(exp.type === 'income' ? '收入' : '支出'),
    escapeCsvCell(exp.categoryId),
    escapeCsvCell(catMap.get(exp.categoryId) || (exp.type === 'income' ? '其他收入' : '其他')),
    escapeCsvCell(exp.amount),
    escapeCsvCell(exp.note),
  ]);

  const csvContent = '\uFEFF' + [header.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const safeName = sheet.name.replace(/[^\w\u4e00-\u9fff-]/g, '_');
  downloadBlob(blob, `日額記帳_${safeName}_${getTodayDateStr()}.csv`);
}

function parseCsvLines(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell.trim());
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      cell = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell.trim());
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    if (row.some((c) => c !== '')) rows.push(row);
  }
  return rows;
}

function resolveCategoryAndType(
  rawType: string,
  rawCode: string,
  rawName: string,
  categories: CategoryConfig[]
): { type: TransactionType; categoryId: CategoryId } {
  const explicitlyIncome =
    rawType === '收入' ||
    rawType.toLowerCase() === 'income' ||
    INCOME_CATEGORY_IDS.includes(rawCode as IncomeCategoryId) ||
    INCOME_CATEGORIES.some((c) => c.name === rawName || c.name === rawCode);

  if (explicitlyIncome) {
    if (INCOME_CATEGORY_IDS.includes(rawCode as IncomeCategoryId)) {
      return { type: 'income', categoryId: rawCode as IncomeCategoryId };
    }
    const foundIncome = INCOME_CATEGORIES.find(
      (c) => c.name === rawName || c.name === rawCode || rawName.includes(c.name)
    );
    return { type: 'income', categoryId: foundIncome?.id || 'other_income' };
  }

  if (EXPENSE_CATEGORY_IDS.includes(rawCode as ExpenseCategoryId)) {
    return { type: 'expense', categoryId: rawCode as ExpenseCategoryId };
  }
  const byName = categories.find(
    (c) => c.name === rawName || c.name === rawCode || rawName.includes(c.name)
  );
  return { type: 'expense', categoryId: byName?.id || 'other' };
}

export function parseCsvIntoExpenses(
  csvText: string,
  categories: CategoryConfig[]
): { expenses: ExpenseItem[]; skipped: number } {
  const rows = parseCsvLines(csvText);
  if (rows.length === 0) return { expenses: [], skipped: 0 };

  const firstRowJoined = rows[0].join(' ');
  const startIndex =
    firstRowJoined.includes('日期') ||
    firstRowJoined.includes('金額') ||
    firstRowJoined.toLowerCase().includes('amount')
      ? 1
      : 0;

  const expenses: ExpenseItem[] = [];
  let skipped = 0;
  const now = Date.now();

  for (let i = startIndex; i < rows.length; i += 1) {
    const cols = rows[i];
    let dateStr = '';
    let rawType = '';
    let catCode = '';
    let catName = '';
    let amountStr = '';
    let note = '';

    if (cols.length >= 7) {
      // V2 export format: 帳目名稱, 日期, 收支類型, 類別代碼, 類別名稱, 金額, 備註
      dateStr = cols[1];
      rawType = cols[2];
      catCode = cols[3];
      catName = cols[4];
      amountStr = cols[5];
      note = cols[6];
    } else if (cols.length === 6) {
      // V1 export format: 帳目名稱, 日期, 類別代碼, 類別名稱, 金額, 備註
      dateStr = cols[1];
      catCode = cols[2];
      catName = cols[3];
      amountStr = cols[4];
      note = cols[5];
    } else if (cols.length >= 4) {
      dateStr = cols[0];
      catName = cols[1];
      amountStr = cols[2];
      note = cols[3];
    } else if (cols.length === 3) {
      dateStr = cols[0];
      amountStr = cols[1];
      note = cols[2];
    } else {
      skipped += 1;
      continue;
    }

    const normalizedDate = dateStr.replace(/\//g, '-');
    const amount = Number(amountStr.replace(/[,$\s+]/g, ''));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(normalizedDate) || !Number.isFinite(amount) || amount <= 0) {
      skipped += 1;
      continue;
    }

    const resolved = resolveCategoryAndType(rawType, catCode, catName, categories);

    expenses.push({
      id: createId('exp'),
      type: resolved.type,
      date: normalizedDate,
      categoryId: resolved.categoryId,
      amount: Math.round(amount * 100) / 100,
      note: note || '',
      createdAt: now - i,
    });
  }

  return { expenses, skipped };
}

export interface FullBackupPayload extends AppData {
  assetsLiabilities?: AssetsLiabilitiesData;
}

export function exportFullJsonBackup(
  data: AppData,
  assetsLiabilities?: AssetsLiabilitiesData
): void {
  const bundle: FullBackupPayload = {
    ...data,
    ...(assetsLiabilities ? { assetsLiabilities } : {}),
  };
  const payload = JSON.stringify(bundle, null, 2);
  const blob = new Blob([payload], { type: 'application/json;charset=utf-8;' });
  downloadBlob(blob, `日額記帳_完整備份_${getTodayDateStr()}.json`);
}

export function validateImportedJson(rawText: string): {
  appData: AppData;
  assetsLiabilities: AssetsLiabilitiesData | null;
} | null {
  try {
    const parsed = JSON.parse(rawText) as Partial<FullBackupPayload>;
    if (!parsed || !Array.isArray(parsed.sheets) || parsed.sheets.length === 0) {
      return null;
    }

    const sanitizedSheets: MonthlySheet[] = parsed.sheets
      .filter((s) => s && typeof s.name === 'string')
      .map((s) => normalizeSheet(s));

    if (sanitizedSheets.length === 0) return null;

    const categories = DEFAULT_CATEGORIES.map((def) => {
      const found = parsed.categories?.find((c) => c.id === def.id);
      return found
        ? {
            id: def.id,
            name: found.name || def.name,
            emoji: found.emoji || def.emoji,
            color: found.color || def.color,
          }
        : { ...def };
    });

    const quickPresets =
      Array.isArray(parsed.quickPresets) && parsed.quickPresets.length > 0
        ? parsed.quickPresets
        : DEFAULT_QUICK_PRESETS.map((p) => ({ ...p }));

    const activeSheetId = sanitizedSheets.some((s) => s.id === parsed.activeSheetId)
      ? (parsed.activeSheetId as string)
      : sanitizedSheets[0].id;

    const assetsLiabilities = parsed.assetsLiabilities
      ? normalizeAssetsData(parsed.assetsLiabilities)
      : null;

    return {
      appData: {
        version: 2,
        activeSheetId,
        sheets: sanitizedSheets,
        categories,
        quickPresets,
      },
      assetsLiabilities,
    };
  } catch {
    return null;
  }
}

export function exportStandaloneSingleHtml(data: AppData): void {
  const safeJsonSeed = JSON.stringify(data).replace(/<\//g, '<\\/');

  const html = `<!DOCTYPE html>
<html lang="zh-Hant">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
<meta name="theme-color" content="#0B0C0E" />
<title>日額記帳 — 單機離線版</title>
<style>
:root{--bg:#0B0C0E;--card:#15161A;--card2:#1D1F26;--border:rgba(255,255,255,.08);--text:#F5F6F8;--muted:#8E929B;--green:#34D399;--red:#FF6B6B;--amber:#FBBF24}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html,body{margin:0;padding:0;background:var(--bg);color:var(--text);font-family:-apple-system,BlinkMacSystemFont,"PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif;line-height:1.45}
.tabular{font-variant-numeric:tabular-nums}
.app{max-width:640px;margin:0 auto;min-height:100vh;padding-bottom:96px}
.topbar{position:sticky;top:0;z-index:20;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 16px;background:rgba(11,12,14,.9);backdrop-filter:blur(12px);border-bottom:1px solid var(--border)}
.select-wrap{display:flex;align-items:center;gap:8px;min-width:0}
select.sheet-select{background:var(--card);color:var(--text);border:1px solid var(--border);border-radius:12px;padding:9px 12px;font-size:15px;font-weight:700;max-width:190px}
.btn{border:1px solid var(--border);background:var(--card);color:var(--text);border-radius:12px;padding:9px 13px;font-size:13px;font-weight:600;cursor:pointer;min-height:42px;display:inline-flex;align-items:center;justify-content:center;gap:6px;white-space:nowrap}
.btn-primary{background:#F5F6F8;color:#0B0C0E;border-color:transparent}
.btn-danger{background:rgba(255,107,107,.14);color:var(--red);border-color:rgba(255,107,107,.32)}
.main{padding:16px}
.hero{background:var(--card);border:1px solid var(--border);border-radius:24px;padding:24px 20px;margin-bottom:20px}
.hero-label{font-size:13px;color:var(--muted);margin-bottom:6px}
.hero-amount{font-size:44px;font-weight:800;letter-spacing:-0.03em;margin:4px 0 14px}
.hero-meta{display:flex;align-items:center;gap:8px;font-size:13px;color:var(--muted);flex-wrap:wrap;padding-top:14px;border-top:1px solid var(--border)}
.hero-meta strong{color:var(--text);font-weight:600}
.group-hdr{display:flex;justify-content:space-between;align-items:center;padding:12px 4px 6px;font-size:12px;color:var(--muted)}
.list-card{background:var(--card);border:1px solid var(--border);border-radius:20px;overflow:hidden;margin-bottom:14px}
.row{display:flex;align-items:center;gap:12px;padding:13px 16px;border-bottom:1px solid var(--border);cursor:pointer;min-height:60px}
.row:last-child{border-bottom:none}
.ico{width:38px;height:38px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:19px;flex-shrink:0}
.row-body{flex:1;min-width:0}
.row-title{font-size:15px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.row-sub{font-size:12px;color:var(--muted)}
.row-amt{font-size:16px;font-weight:700;flex-shrink:0}
.fab{position:fixed;right:20px;bottom:78px;width:56px;height:56px;border-radius:50%;background:#F5F6F8;color:#0B0C0E;border:none;font-size:28px;font-weight:500;cursor:pointer;box-shadow:0 10px 28px rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;z-index:25}
.tabbar{position:fixed;left:0;right:0;bottom:0;height:58px;background:rgba(16,17,20,.95);backdrop-filter:blur(12px);border-top:1px solid var(--border);display:grid;grid-template-columns:1fr 1fr;z-index:20}
.tabbtn{background:none;border:none;color:var(--muted);font-size:13px;font-weight:600;cursor:pointer}
.tabbtn.active{color:var(--text)}
.overlay{position:fixed;inset:0;background:rgba(0,0,0,.7);backdrop-filter:blur(4px);z-index:40;display:none;align-items:flex-end;justify-content:center}
.overlay.open{display:flex}
.sheet{width:100%;max-width:480px;background:#131418;border:1px solid var(--border);border-radius:24px 24px 0 0;padding:16px 16px 24px;max-height:92vh;overflow-y:auto}
.seg{display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:4px;background:#1B1D23;border-radius:12px;margin-bottom:10px}
.seg button{border:none;background:transparent;color:var(--muted);padding:9px;border-radius:9px;font-size:14px;font-weight:600;cursor:pointer}
.seg button.active{background:#F5F6F8;color:#0B0C0E}
.amt-input{width:100%;background:transparent;border:none;color:var(--text);font-size:40px;font-weight:800;text-align:center;outline:none;padding:6px 0}
.presets{display:flex;gap:8px;overflow-x:auto;padding:4px 0 10px;scrollbar-width:none}
.preset-btn{border:1px solid var(--border);background:var(--card2);color:var(--text);border-radius:12px;padding:8px 12px;font-size:13px;white-space:nowrap;cursor:pointer}
.cats{display:grid;gap:8px;margin-bottom:12px}
.cat-btn{border:1px solid var(--border);background:var(--card);color:var(--muted);border-radius:14px;padding:8px 4px;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:4px;font-size:11px;min-height:58px}
.cat-btn.active{color:var(--text);border-color:rgba(255,255,255,.35);background:var(--card2)}
.field-row{display:grid;grid-template-columns:1fr 140px;gap:8px;margin-bottom:12px}
.input{width:100%;background:var(--card);border:1px solid var(--border);color:var(--text);border-radius:12px;padding:10px 12px;font-size:14px;outline:none}
.keypad{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:12px}
.key{background:var(--card2);border:1px solid var(--border);color:var(--text);border-radius:14px;height:46px;font-size:20px;font-weight:600;cursor:pointer}
.stat-card{background:var(--card);border:1px solid var(--border);border-radius:20px;padding:18px;margin-bottom:16px}
.bar-bg{height:7px;border-radius:99px;background:rgba(255,255,255,.08);overflow:hidden;margin-top:6px}
.bar-fill{height:100%;border-radius:99px}
.toast{position:fixed;top:64px;left:50%;transform:translateX(-50%);background:#23262E;color:var(--text);border:1px solid var(--border);padding:10px 16px;border-radius:12px;font-size:13px;z-index:60;display:none}
.toast.show{display:block}
</style>
</head>
<body>
<div class="app">
  <header class="topbar">
    <div class="select-wrap">
      <select id="sheetSelect" class="sheet-select" aria-label="切換月份帳目"></select>
      <button id="editSheetBtn" class="btn">設定</button>
    </div>
    <button id="newSheetBtn" class="btn btn-primary">＋ 新增月份帳目</button>
  </header>
  <main id="main" class="main"></main>
  <button id="fab" class="fab" aria-label="快速記帳">＋</button>
  <nav class="tabbar">
    <button id="tabHome" class="tabbtn active">記帳</button>
    <button id="tabStats" class="tabbtn">統計與設定</button>
  </nav>
</div>

<div id="expenseModal" class="overlay">
  <div class="sheet">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
      <strong id="expModalTitle">快速記帳</strong>
      <button id="closeExpModal" class="btn" style="min-height:36px;padding:6px 12px">關閉</button>
    </div>
    <div class="seg">
      <button type="button" id="segExpense" class="active">支出</button>
      <button type="button" id="segIncome">收入</button>
    </div>
    <input id="expAmount" class="amt-input tabular" inputmode="decimal" placeholder="$0" />
    <div id="presetRow" class="presets"></div>
    <div id="catGrid" class="cats"></div>
    <div class="field-row">
      <input id="expNote" class="input" placeholder="備註／商家（選填）" />
      <input id="expDate" class="input tabular" type="date" />
    </div>
    <div id="keypad" class="keypad"></div>
    <div style="display:flex;gap:8px">
      <button id="deleteExpBtn" class="btn btn-danger" style="display:none">刪除</button>
      <button id="saveExpBtn" class="btn btn-primary" style="flex:1">儲存紀錄</button>
    </div>
  </div>
</div>

<div id="sheetModal" class="overlay">
  <div class="sheet">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
      <strong id="sheetModalTitle">新增月份帳目</strong>
      <button id="closeSheetModal" class="btn" style="min-height:36px;padding:6px 12px">關閉</button>
    </div>
    <div style="display:grid;gap:12px">
      <label style="font-size:13px;color:var(--muted)">帳目名稱<input id="smName" class="input" style="margin-top:6px" placeholder="例如：2026年12月" /></label>
      <label style="font-size:13px;color:var(--muted)">本期總預算 ($)<input id="smBudget" class="input tabular" type="number" min="0" style="margin-top:6px" placeholder="15000" /></label>
      <label style="font-size:13px;color:var(--muted)">本期信用卡結帳日<input id="smStatement" class="input tabular" type="date" style="margin-top:6px" /></label>
      <div id="deleteConfirmBox" style="display:none;padding:12px;border-radius:12px;background:rgba(255,107,107,.1);border:1px solid rgba(255,107,107,.28);font-size:13px">
        <div id="deleteConfirmText" style="margin-bottom:10px"></div>
        <div style="display:flex;gap:8px"><button type="button" id="cancelDelSheet" class="btn" style="flex:1">取消</button><button type="button" id="confirmDelSheet" class="btn btn-danger" style="flex:1">確認刪除</button></div>
      </div>
      <div style="display:flex;gap:8px;margin-top:6px">
        <button type="button" id="deleteSheetBtn" class="btn btn-danger" style="display:none">刪除此帳目</button>
        <button type="button" id="saveSheetBtn" class="btn btn-primary" style="flex:1">儲存帳目</button>
      </div>
    </div>
  </div>
</div>

<input id="fileInput" type="file" style="display:none" />
<div id="toast" class="toast"></div>

<script>
(function(){
  const STORAGE_KEY = ${JSON.stringify(STORAGE_KEY)};
  const SEED = ${safeJsonSeed};
  const INC_CATS = ${JSON.stringify(INCOME_CATEGORIES)};
  let state = loadState();
  let activeTab = 'home';
  let editingExpenseId = null;
  let editingSheetId = null;
  let txType = 'expense';
  let selectedCatId = 'food';

  function todayStr(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
  function diffDays(a,b){const [ay,am,ad]=a.split('-').map(Number);const [by,bm,bd]=b.split('-').map(Number);return Math.round((Date.UTC(ay,am-1,ad)-Date.UTC(by,bm-1,bd))/86400000);}
  function fmtMoney(n){const r=Math.round(n*100)/100;const neg=r<0;const v=Math.abs(r).toLocaleString('zh-TW');return (neg?'-':'')+'$'+v;}
  function esc(s){return String(s||'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));}
  function toast(msg){const el=document.getElementById('toast');el.textContent=msg;el.classList.add('show');clearTimeout(toast._t);toast._t=setTimeout(()=>el.classList.remove('show'),2400);}
  function loadState(){try{const raw=localStorage.getItem(STORAGE_KEY);if(raw){const p=JSON.parse(raw);if(p&&Array.isArray(p.sheets)&&p.sheets.length)return p;}}catch(e){}saveState(SEED);return JSON.parse(JSON.stringify(SEED));}
  function saveState(s){try{localStorage.setItem(STORAGE_KEY,JSON.stringify(s));}catch(e){}}
  function curSheet(){return state.sheets.find(s=>s.id===state.activeSheetId)||state.sheets[0];}
  function calc(sheet){
    const t=todayStr();const stDate=sheet.statementDate||sheet.nextPayday||t;
    const rawDiff=diffDays(stDate,t);const closed=rawDiff<0;const days=closed?0:Math.max(1,rawDiff);const div=Math.max(1,rawDiff);
    let before=0,today=0,total=0,income=0;
    sheet.expenses.forEach(e=>{const a=Number(e.amount)||0;if(e.type==='income'){income+=a;return;}total+=a;if(e.date<t)before+=a;else if(e.date===t)today+=a;});
    const remBefore=sheet.budget-before;const daily=Math.round(remBefore/div);const todayRem=Math.round((daily-today)*100)/100;
    return {days,closed,before,today,total,income,net:income-total,daily,todayRem,overall:sheet.budget-total};
  }
  function renderTop(){
    const sel=document.getElementById('sheetSelect');
    sel.innerHTML=state.sheets.map(s=>'<option value="'+esc(s.id)+'"'+(s.id===state.activeSheetId?' selected':'')+'>'+esc(s.name)+'</option>').join('');
  }
  function render(){
    renderTop();
    document.getElementById('tabHome').classList.toggle('active',activeTab==='home');
    document.getElementById('tabStats').classList.toggle('active',activeTab==='stats');
    document.getElementById('fab').style.display=activeTab==='home'?'flex':'none';
    const main=document.getElementById('main');
    const sheet=curSheet();const m=calc(sheet);
    const catMap={};state.categories.forEach(c=>catMap[c.id]=c);INC_CATS.forEach(c=>catMap[c.id]=c);

    if(activeTab==='home'){
      const color=m.todayRem<0?'var(--red)':(m.daily>0&&m.todayRem<m.daily*0.25?'var(--amber)':'var(--green)');
      const status=m.todayRem<0?'今日已超支':'今日剩餘額度';
      const groups={};sheet.expenses.forEach(e=>{(groups[e.date]=groups[e.date]||[]).push(e);});
      const dates=Object.keys(groups).sort((a,b)=>a<b?1:-1);
      let listHtml='';
      if(!dates.length){listHtml='<div class="stat-card" style="text-align:center;color:var(--muted);padding:36px 16px">本期尚無紀錄，點擊右下角 ＋ 開始記帳</div>';}
      else{
        listHtml=dates.map(d=>{
          const items=groups[d].sort((a,b)=>b.createdAt-a.createdAt);
          const subExp=items.filter(x=>x.type!=='income').reduce((s,i)=>s+i.amount,0);
          return '<div class="group-hdr"><span>'+esc(d===todayStr()?'今天 · '+d:d)+'</span><span class="tabular">'+(subExp>0?'-'+fmtMoney(subExp):'')+'</span></div><div class="list-card">'+
            items.map(i=>{const isInc=i.type==='income';const c=catMap[i.categoryId]||(isInc?INC_CATS[2]:state.categories[5]);return '<div class="row" data-exp="'+esc(i.id)+'"><div class="ico" style="background:'+esc(c.color)+'22">'+esc(c.emoji)+'</div><div class="row-body"><div class="row-title">'+esc(i.note||c.name)+'</div><div class="row-sub">'+esc(c.name)+(isInc?' · 收入':'')+'</div></div><div class="row-amt tabular" style="color:'+(isInc?'var(--green)':'var(--text)')+'">'+(isInc?'+ ':'-')+fmtMoney(i.amount)+'</div></div>';}).join('')+
          '</div>';
        }).join('');
      }
      main.innerHTML='<section class="hero"><div class="hero-label">'+status+(m.closed?' · 已結帳':'')+'</div><div class="hero-amount tabular" style="color:'+color+'">'+fmtMoney(m.todayRem)+'</div><div class="hero-meta"><span>每天可花 <strong class="tabular">'+fmtMoney(m.daily)+'</strong></span><span>·</span><span>距離結帳日剩 <strong class="tabular">'+m.days+'</strong> 天'+(m.closed?'（已結帳）':'')+'</span></div></section>'+listHtml;
      main.querySelectorAll('[data-exp]').forEach(el=>el.addEventListener('click',()=>openExpenseModal(el.getAttribute('data-exp'))));
    }else{
      const totals={};state.categories.forEach(c=>totals[c.id]=0);
      sheet.expenses.forEach(e=>{if(e.type!=='income')totals[e.categoryId]=(totals[e.categoryId]||0)+e.amount;});
      const bars=state.categories.map(c=>{
        const amt=totals[c.id]||0;const pct=m.total>0?Math.round((amt/m.total)*100):0;
        return '<div style="margin-bottom:14px"><div style="display:flex;justify-content:space-between;font-size:14px"><span>'+esc(c.emoji)+' '+esc(c.name)+' · '+pct+'%</span><strong class="tabular">'+fmtMoney(amt)+'</strong></div><div class="bar-bg"><div class="bar-fill" style="width:'+pct+'%;background:'+esc(c.color)+'"></div></div></div>';
      }).join('');
      const cbList=(sheet.categoryBudgets||[]).map(cb=>{
        const spent=totals[cb.categoryId]||0;const pct=cb.amount>0?Math.min(100,Math.round((spent/cb.amount)*100)):0;const over=spent>cb.amount;
        return '<div style="margin-bottom:12px"><div style="display:flex;justify-content:space-between;font-size:13px"><span>'+esc(cb.name)+(over?'（已超支）':'')+'</span><span class="tabular">'+fmtMoney(spent)+' / '+fmtMoney(cb.amount)+'</span></div><div class="bar-bg"><div class="bar-fill" style="width:'+pct+'%;background:'+(over?'var(--red)':'var(--green)')+'"></div></div></div>';
      }).join('');
      main.innerHTML=
        '<div class="stat-card"><div style="font-size:15px;font-weight:700;margin-bottom:12px">'+esc(sheet.name)+' 收支與預算統計</div><div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;padding-bottom:12px;margin-bottom:12px;border-bottom:1px solid var(--border);font-size:12px;color:var(--muted)"><div>總收入<div class="tabular" style="font-size:16px;font-weight:700;color:var(--green)">+ '+fmtMoney(m.income)+'</div></div><div>總支出<div class="tabular" style="font-size:16px;font-weight:700;color:var(--text)">'+fmtMoney(m.total)+'</div></div><div>淨結餘<div class="tabular" style="font-size:16px;font-weight:700;color:'+(m.net<0?'var(--red)':'var(--green)')+'">'+fmtMoney(m.net)+'</div></div></div>'+bars+'</div>'+
        (cbList?'<div class="stat-card"><div style="font-size:15px;font-weight:700;margin-bottom:12px">分類預算進度</div>'+cbList+'</div>':'')+
        '<div class="stat-card"><div style="font-size:15px;font-weight:700;margin-bottom:12px">資料備份與還原</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button id="btnExpCsv" class="btn">匯出 CSV</button><button id="btnImpCsv" class="btn">匯入 CSV</button><button id="btnExpJson" class="btn">匯出 JSON 備份</button><button id="btnImpJson" class="btn">匯入 JSON 備份</button></div></div>';
      document.getElementById('btnExpCsv').onclick=exportCsv;
      document.getElementById('btnExpJson').onclick=exportJson;
      document.getElementById('btnImpCsv').onclick=()=>triggerImport('csv');
      document.getElementById('btnImpJson').onclick=()=>triggerImport('json');
    }
  }
  function openExpenseModal(expId){
    const sheet=curSheet();const exp=expId?sheet.expenses.find(e=>e.id===expId):null;
    editingExpenseId=exp?exp.id:null;
    txType=exp&&exp.type==='income'?'income':'expense';
    selectedCatId=exp?exp.categoryId:(txType==='income'?'salary':'food');
    document.getElementById('expModalTitle').textContent=exp?'編輯紀錄':'快速記帳';
    document.getElementById('deleteExpBtn').style.display=exp?'inline-flex':'none';
    document.getElementById('expAmount').value=exp?String(exp.amount):'';
    document.getElementById('expNote').value=exp?exp.note:'';
    document.getElementById('expDate').value=exp?exp.date:todayStr();
    renderExpenseControls();
    document.getElementById('expenseModal').classList.add('open');
  }
  function renderExpenseControls(){
    document.getElementById('segExpense').classList.toggle('active',txType==='expense');
    document.getElementById('segIncome').classList.toggle('active',txType==='income');
    const cats=txType==='income'?INC_CATS:state.categories;
    if(!cats.some(c=>c.id===selectedCatId))selectedCatId=cats[0].id;
    const presets=txType==='income'?[{id:'is',label:'月薪',emoji:'💰',categoryId:'salary',defaultNote:'本月薪資'},{id:'ib',label:'獎金',emoji:'🎁',categoryId:'bonus',defaultNote:'績效獎金'}]:state.quickPresets;
    document.getElementById('presetRow').innerHTML=presets.map(p=>'<button type="button" class="preset-btn" data-pid="'+esc(p.id)+'">'+esc(p.emoji)+' '+esc(p.label)+'</button>').join('');
    document.getElementById('presetRow').querySelectorAll('[data-pid]').forEach(b=>b.onclick=()=>{
      const p=presets.find(x=>x.id===b.getAttribute('data-pid'));if(!p)return;
      selectedCatId=p.categoryId;document.getElementById('expNote').value=p.defaultNote;renderExpenseControls();
    });
    const grid=document.getElementById('catGrid');grid.style.gridTemplateColumns='repeat('+cats.length+',1fr)';
    grid.innerHTML=cats.map(c=>'<button type="button" class="cat-btn'+(c.id===selectedCatId?' active':'')+'" data-cid="'+esc(c.id)+'"><span style="font-size:20px">'+esc(c.emoji)+'</span><span>'+esc(c.name)+'</span></button>').join('');
    grid.querySelectorAll('[data-cid]').forEach(b=>b.onclick=()=>{selectedCatId=b.getAttribute('data-cid');renderExpenseControls();});
    const keys=['7','8','9','4','5','6','1','2','3','.','0','⌫'];
    document.getElementById('keypad').innerHTML=keys.map(k=>'<button type="button" class="key" data-k="'+k+'">'+k+'</button>').join('');
    document.getElementById('keypad').querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{
      const k=b.getAttribute('data-k');const inp=document.getElementById('expAmount');let v=inp.value;
      if(k==='⌫')v=v.slice(0,-1);else if(k==='.'&&v.includes('.'))return;else v+=k;
      inp.value=v;
    });
  }
  function openSheetModal(isEdit){
    const s=curSheet();editingSheetId=isEdit?s.id:null;
    document.getElementById('sheetModalTitle').textContent=isEdit?'編輯月份帳目':'新增月份帳目';
    document.getElementById('deleteSheetBtn').style.display=isEdit?'inline-flex':'none';
    document.getElementById('deleteConfirmBox').style.display='none';
    document.getElementById('smName').value=isEdit?s.name:'';
    document.getElementById('smBudget').value=isEdit?s.budget:15000;
    document.getElementById('smStatement').value=isEdit?(s.statementDate||s.nextPayday||todayStr()):todayStr();
    document.getElementById('sheetModal').classList.add('open');
  }
  function dl(content,type,name){const b=new Blob([content],{type});const u=URL.createObjectURL(b);const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
  function exportCsv(){const s=curSheet();const rows=[['帳目名稱','日期','收支類型','類別代碼','類別名稱','金額','備註']];const cm={};state.categories.forEach(c=>cm[c.id]=c.name);INC_CATS.forEach(c=>cm[c.id]=c.name);s.expenses.forEach(e=>rows.push([s.name,e.date,e.type==='income'?'收入':'支出',e.categoryId,cm[e.categoryId]||'其他',e.amount,e.note]));dl('\\uFEFF'+rows.map(r=>r.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(',')).join('\\r\\n'),'text/csv;charset=utf-8;','日額記帳_'+s.name+'.csv');toast('已匯出 CSV');}
  function exportJson(){dl(JSON.stringify(state,null,2),'application/json','日額記帳_備份_'+todayStr()+'.json');toast('已匯出 JSON 備份');}
  function triggerImport(mode){
    const inp=document.getElementById('fileInput');inp.accept=mode==='csv'?'.csv':'.json';inp.value='';
    inp.onchange=()=>{const f=inp.files&&inp.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{const txt=String(r.result||'');if(mode==='json'){try{const p=JSON.parse(txt);if(p&&Array.isArray(p.sheets)&&p.sheets.length){state=p;saveState(state);render();toast('已還原 JSON 備份');}}catch(e){toast('JSON 格式無效');}}else{const lines=txt.replace(/^\\uFEFF/,'').split(/\\r?\\n/).filter(Boolean);let count=0;const s=curSheet();lines.slice(1).forEach((ln,idx)=>{const cols=ln.split(',').map(x=>x.replace(/^"|"$/g,'').trim());const isV2=cols.length>=7;const date=cols[1]||cols[0];const isInc=isV2&&(cols[2]==='收入'||cols[2]==='income');const amt=Number(isV2?cols[5]:cols[4]||cols[2]);if(/^\\d{4}-\\d{2}-\\d{2}$/.test(date)&&amt>0){s.expenses.push({id:'exp_'+Date.now()+'_'+idx,type:isInc?'income':'expense',date,categoryId:isV2?cols[3]:(cols[2]||'other'),amount:amt,note:isV2?cols[6]:(cols[5]||cols[3]||''),createdAt:Date.now()-idx});count++;}});saveState(state);render();toast('已匯入 '+count+' 筆紀錄');}};r.readAsText(f);};inp.click();
  }
  document.getElementById('segExpense').onclick=()=>{txType='expense';selectedCatId='food';renderExpenseControls();};
  document.getElementById('segIncome').onclick=()=>{txType='income';selectedCatId='salary';renderExpenseControls();};
  document.getElementById('sheetSelect').onchange=e=>{state.activeSheetId=e.target.value;saveState(state);render();};
  document.getElementById('newSheetBtn').onclick=()=>openSheetModal(false);
  document.getElementById('editSheetBtn').onclick=()=>openSheetModal(true);
  document.getElementById('fab').onclick=()=>openExpenseModal(null);
  document.getElementById('tabHome').onclick=()=>{activeTab='home';render();};
  document.getElementById('tabStats').onclick=()=>{activeTab='stats';render();};
  document.getElementById('closeExpModal').onclick=()=>document.getElementById('expenseModal').classList.remove('open');
  document.getElementById('closeSheetModal').onclick=()=>document.getElementById('sheetModal').classList.remove('open');
  document.getElementById('saveExpBtn').onclick=()=>{
    const amt=Number(document.getElementById('expAmount').value);if(!amt||amt<=0){toast('請輸入有效金額');return;}
    const note=document.getElementById('expNote').value.trim();const date=document.getElementById('expDate').value||todayStr();
    const s=curSheet();
    if(editingExpenseId){const ex=s.expenses.find(x=>x.id===editingExpenseId);if(ex){ex.type=txType;ex.amount=amt;ex.categoryId=selectedCatId;ex.note=note;ex.date=date;}}
    else{s.expenses.push({id:'exp_'+Date.now(),type:txType,amount:amt,categoryId:selectedCatId,note,date,createdAt:Date.now()});}
    saveState(state);document.getElementById('expenseModal').classList.remove('open');render();toast('已儲存紀錄');
  };
  document.getElementById('deleteExpBtn').onclick=()=>{const s=curSheet();s.expenses=s.expenses.filter(x=>x.id!==editingExpenseId);saveState(state);document.getElementById('expenseModal').classList.remove('open');render();toast('已刪除紀錄');};
  document.getElementById('saveSheetBtn').onclick=()=>{
    const name=document.getElementById('smName').value.trim()||'新月份帳目';const budget=Math.max(0,Number(document.getElementById('smBudget').value)||0);const statementDate=document.getElementById('smStatement').value||todayStr();
    if(editingSheetId){const s=state.sheets.find(x=>x.id===editingSheetId);if(s){s.name=name;s.budget=budget;s.statementDate=statementDate;}}
    else{const id='sheet_'+Date.now();state.sheets.unshift({id,name,budget,statementDate,expenses:[],categoryBudgets:[],createdAt:Date.now()});state.activeSheetId=id;}
    saveState(state);document.getElementById('sheetModal').classList.remove('open');render();toast('已儲存月份帳目');
  };
  document.getElementById('deleteSheetBtn').onclick=()=>{
    if(state.sheets.length<=1){toast('至少需保留一個月份帳目，無法刪除最後一個帳目');return;}
    const s=curSheet();
    document.getElementById('deleteConfirmText').textContent='確定要刪除「'+s.name+'」嗎？內含 '+s.expenses.length+' 筆紀錄將一併移除。';
    document.getElementById('deleteConfirmBox').style.display='block';
  };
  document.getElementById('cancelDelSheet').onclick=()=>document.getElementById('deleteConfirmBox').style.display='none';
  document.getElementById('confirmDelSheet').onclick=()=>{
    if(state.sheets.length<=1)return;state.sheets=state.sheets.filter(x=>x.id!==editingSheetId);state.activeSheetId=state.sheets[0].id;saveState(state);document.getElementById('sheetModal').classList.remove('open');render();toast('已刪除月份帳目');
  };
  render();
})();
</script>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8;' });
  downloadBlob(blob, `日額記帳_單機離線版_${getTodayDateStr()}.html`);
}
