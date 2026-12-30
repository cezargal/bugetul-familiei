const fs=require('fs');const zlib=require('zlib');const path=require('path');const dir=path.join(__dirname,'.source-parts');const parts=fs.readdirSync(dir).filter(x=>x.startsWith('part-')&&x.endsWith('.txt')).sort();if(parts.length!==25)throw new Error('Sursa incompleta: '+parts.length+'/25');const compressed=Buffer.from(parts.map(x=>fs.readFileSync(path.join(dir,x),'utf8')).join(''),'base64');let html=zlib.gunzipSync(compressed).toString('utf8');

const reconciliationCode = "function reconciliationNorm(s){return String(s||'').normalize('NFD').replace(/[\\\\u0300-\\\\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();}\nfunction reconciliationMerchant(s){const n=reconciliationNorm(s);const aliases=[['carrefour','carrefour'],['kaufland','kaufland'],['sinsay','sinsay'],['eon','eon'],['orange','orange'],['yoxo','yoxo'],['rci leasing','leasing auto'],['leasing auto','leasing auto'],['nova apaserv','nova apaserv'],['apabotosani','apa botosani'],['apa botosani','apa botosani'],['google play','google'],['google','google'],['apple','apple'],['chatgpt','chatgpt'],['notino','notino'],['dr max','dr max'],['help net','help net'],['bolt','bolt'],['revolut','revolut'],['bcr','bcr'],['cec','cec'],['lukoil','lukoil'],['petrom','petrom'],['omv','omv'],['produse industriale','produse industriale'],['britannia','britannia'],['market 12','market 12'],['imo tex','imo tex'],['geasim','geasim'],['popas cucorani','popas cucorani'],['burger king','burger king'],['orange ro yoxo','yoxo']];for(const [needle,key] of aliases){if(n.includes(needle))return key;}return '';}\nfunction reconciliationMatch(bank,accountId){const bt=reconciliationNorm(bank.description);const bankMerchant=reconciliationMerchant(bt);const used=new Set(transactions.filter(t=>t.matched_transaction_id).map(t=>t.matched_transaction_id));const bankDay=new Date(String(bank.date).slice(0,10)+'T12:00:00').getTime();const candidates=transactions.filter(t=>{if(!t||t.source!=='manual'||t.matched_transaction_id||used.has(t.id)||t.transaction_type!==bank.type||(t.account_id&&t.account_id!==accountId))return false;const delta=Math.abs(new Date(String(t.transaction_date).slice(0,10)+'T12:00:00').getTime()-bankDay)/86400000;if(delta>(bank.type==='income'?20:31))return false;const mt=reconciliationNorm(t.description+' '+(t.merchant||''));if(bank.type==='income'&&bt.includes('carrefour'))return mt.includes('salariu mariana');if(bank.type==='income'&&/\\\\bcfr\\\\b|cn cf cfr/.test(bt)){if(!mt.includes('salariu cezar'))return false;const bankPart=/avans/.test(bt)?'avans':/lichidare/.test(bt)?'lichidare':'';return !bankPart||mt.includes(bankPart);}const manualMerchant=reconciliationMerchant(mt);if(Math.abs(Number(t.amount)-Number(bank.amount))>2.01&&!(bankMerchant==='leasing auto'&&manualMerchant==='leasing auto'))return false;if(bankMerchant&&manualMerchant)return bankMerchant===manualMerchant;if(bankMerchant&&!manualMerchant)return mt.includes(bankMerchant);const words=bt.split(' ').filter(w=>w.length>3&&!['plata','card','tranzactie','transfer','incasare','procesare','borderou','payment','google','pay'].includes(w));return words.some(w=>mt.includes(w));});return candidates.length===1?{id:candidates[0].id,original:Number(candidates[0].amount),description:candidates[0].description}:null;}";
const importFn = "async function importStatement(){";
if(html.includes(importFn))html=html.replace(importFn,reconciliationCode+importFn);
const mapOpenOld = "const rows=selected.map(x=>({";
const mapOpenNew = "const rows=selected.map(x=>{const match=reconciliationMatch(x,account.id);return ({";
if(html.includes(mapOpenOld))html=html.replace(mapOpenOld,mapOpenNew);
const mapEndOld = "created_by:user.id,amount_status:'confirmed'}));";
const mapEndNew = "created_by:user.id,amount_status:'confirmed',matched_transaction_id:match?.id||null,original_amount:match?match.original:null,notes:match?'Asociată cu plata introdusă manual; suma exactă din extras.':''});});";
if(html.includes(mapEndOld))html=html.replace(mapEndOld,mapEndNew);

const reconcileAfterInsert = "for(const r of rows.slice(i,i+250)){if(r.matched_transaction_id){const {error:matchError}=await db.from('transactions').update({amount:r.amount,original_amount:r.original_amount,amount_status:'confirmed'}).eq('id',r.matched_transaction_id).eq('household_id',household.id);if(matchError){msg('Extrasul a fost importat, dar actualizarea sumei asociate a eșuat: '+matchError.message,true);await refresh();return;}}}imported+=confirmed;";
const reconcileBefore = "imported+=confirmed;";
if(html.includes(reconcileBefore))html=html.replace(reconcileBefore,reconcileAfterInsert);
const insertOld = "const {error}=await db.from('transactions').insert(chunk);";
const insertNew = "const {error}=await db.from('transactions').insert(chunk);if(!error){for(const r of chunk){if(r.matched_transaction_id){const u=await db.from('transactions').update({amount:r.amount,original_amount:r.original_amount,amount_status:'confirmed'}).eq('id',r.matched_transaction_id).eq('household_id',household.id);if(u.error)throw u.error;}}}";
if(html.includes(insertOld))html=html.replace(insertOld,insertNew);





const monthlyPicker='<div class="manual-month-filter" style="display:flex;align-items:end;justify-content:flex-end;gap:12px;margin:0 0 16px;padding:12px 14px;background:#f4f8fc;border:1px solid #dce7f1;border-radius:12px"><div><label for="monthlyMonthPicker" style="display:block;font-weight:650;margin-bottom:6px">Luna afișată</label><input id="monthlyMonthPicker" data-month-picker type="month" style="min-width:190px;padding:10px 12px;border:1px solid #cbd5e1;border-radius:9px;background:white"></div></div>';
const monthlyStart='<section id="panel-monthly" class="panel" hidden>';
if(!html.includes('id="monthlyMonthPicker"')&&html.includes(monthlyStart))html=html.replace(monthlyStart,monthlyStart+'\\n    '+monthlyPicker);
const nav='data-tab="accounts">Conturi și carduri</button>';if(!html.includes(nav))throw new Error('Nu am găsit poziția pentru meniul Facturi și rate');if(!html.includes('data-tab="bills"'))html=html.replace(nav,nav+'<button data-tab="bills">Facturi și rate</button><button data-tab="report">Raport lunar</button>');
html=html.replace('<button data-tab="bills">Facturi și rate</button>','<button data-tab="bills">Facturi și rate</button><button data-tab="incomes">Încasări</button><button data-tab="expenses">Cheltuieli</button>');html=html.replace("active='overview'","active='bills'");
html=html.replace(/BUGET ACTUALIZAT DIN EXTRASE/gi,"BUGETUL FAMILIEI");html=html.replace("function showApp(){ $('auth').hidden=true;$('app').hidden=false; }","function showApp(){ $('auth').hidden=true;$('app').hidden=false;switchTab('bills'); }");const simplify='<style id="simple-bills-mode">.nav [data-tab]:not([data-tab="overview"]):not([data-tab="import"]):not([data-tab="transactions"]):not([data-tab="monthly"]):not([data-tab="accounts"]):not([data-tab="bills"]):not([data-tab="report"]):not([data-tab="incomes"]):not([data-tab="expenses"]){display:none!important}.panel:not(#panel-overview):not(#panel-import):not(#panel-transactions):not(#panel-monthly):not(#panel-accounts):not(#panel-bills):not(#panel-report):not(#panel-incomes):not(#panel-expenses){display:none!important}#workspace>.hero,#workspace>.grid,#workspace>.month-health,#workspace>p.subtle{display:none!important}</style>';if(!html.includes('id="simple-bills-mode"'))html=html.replace('</head>',simplify+'</head>');
// Replace the legacy income and expense ledgers with simple manual-entry forms.
const incomePanel = `<section id="panel-incomes" class="panel" hidden><div class="manual-month-filter"><label for="manualLedgerMonthIncome">Luna afișată</label><input id="manualLedgerMonthIncome" type="month"></div><div class="section-summary"><div><h3>Încasări</h3><p id="incomeMonthCount" class="subtle"></p></div><strong id="incomeMonthTotal" class="green">0 RON</strong></div><form id="manualIncomeForm" class="card plan-form"><div class="field"><label>Cine încasează</label><select id="manualIncomeCategory" required></select></div><div class="field"><label>Cont / card în care au intrat banii</label><select id="manualIncomeAccount"><option value="">Nespecificat</option></select></div><div class="field"><label>Detalii (opțional)</label><input id="manualIncomeDescription" placeholder="Ex.: salariu luna noiembrie"></div><div class="field"><label>Sumă (RON)</label><input id="manualIncomeAmount" type="number" min="0.01" step="0.01" required></div><div class="field"><label>Data încasării</label><input id="manualIncomeDate" type="date" required></div><button type="submit">Adaugă încasarea</button></form><div class="card table-card"><table><thead><tr><th>Data</th><th>Încasare</th><th>Cont / card</th><th class="right">Sumă</th></tr></thead><tbody id="manualIncomeRows"></tbody></table></div></section>`;
const expensePanel = `<section id="panel-expenses" class="panel" hidden><div class="card" id="merchant-summary-card" style="margin:14px 0"><div class="section-summary"><div><h3>Cheltuieli grupate pe comerciant</h3><p class="subtle" id="merchant-summary-caption">Totaluri pentru luna selectată, cu plățile individuale păstrate.</p></div><strong id="merchant-summary-total">0 RON</strong></div><div id="merchant-summary-content"><p class="empty">Se încarcă plățile...</p></div></div><div class="manual-month-filter"><label for="manualLedgerMonthExpense">Luna afișată</label><input id="manualLedgerMonthExpense" type="month"></div><div class="section-summary"><div><h3>Cheltuieli</h3><p id="expenseMonthCount" class="subtle"></p></div><strong id="expenseMonthTotal" class="red">0 RON</strong></div><form id="manualExpenseForm" class="card plan-form"><div class="field"><label>Cheltuială / furnizor</label><input id="manualExpenseDescription" required placeholder="Ex.: YOXO, Orange, combustibil"></div><div class="field"><label>Plătit din cont / card</label><select id="manualExpenseAccount"><option value="">Nespecificat</option></select></div><div class="field"><label>Categorie</label><select id="manualExpenseCategory"></select></div><div class="field"><label>Sumă (RON)</label><input id="manualExpenseAmount" type="number" min="0.01" step="0.01" required></div><div class="field"><label>Data plății</label><input id="manualExpenseDate" type="date" required></div><button type="submit">Adaugă cheltuiala</button></form><div class="card table-card"><table><thead><tr><th>Data</th><th>Cheltuială</th><th>Cont / card</th><th class="right">Sumă</th></tr></thead><tbody id="manualExpenseRows"></tbody></table></div></section>`;
html=html.replace(/<section id="panel-expenses" class="panel"[\s\S]*?<\/section>\s*<section id="panel-incomes" class="panel"[\s\S]*?<\/section>/, expensePanel+incomePanel);
html=html.replace(/<section id="panel-incomes" class="panel"[\s\S]*?<\/section>/, incomePanel);
html=html.replace(".in('source',['bank_import','meal_card_import'])","");
html=html.replace("['bank_import','meal_card_import'].includes(t.source)&&String(t.transaction_date)","String(t.transaction_date)");
const manualMonthPickerCss='<style id="manual-month-picker-css">.manual-month-filter{display:flex;flex-direction:column;gap:6px;margin:0 0 12px}.manual-month-filter label{font-weight:650;color:var(--muted)}.manual-month-filter input{width:100%;max-width:100%;box-sizing:border-box;min-height:48px;padding:10px 12px;border:1px solid var(--line);border-radius:12px;background:var(--card);color:var(--text);font:inherit}@media(max-width:600px){.manual-month-filter{margin:0 0 10px}.manual-month-filter input{font-size:16px;min-height:50px}}</style>';
if(!html.includes('id="manual-month-picker-css"'))html=html.replace('</head>',manualMonthPickerCss+'</head>');


const manualCode = `
let manualLedgerMonth = dateNow().slice(0,7);
async function renderMerchantSummary(){
 try{
 const host=$('merchant-summary-content');if(!host)return;
 const picker=$('merchantSummaryMonth');
 if(picker){if(!picker.value)picker.value=dateNow().slice(0,7);picker.onchange=()=>renderMerchantSummary();}
 const month=picker?.value||dateNow().slice(0,7);
 const dbx=window.__budgetDb||db;
 if(!dbx){host.innerHTML='<p class="empty">Conexiunea la baza de date nu este disponibilă.</p>';return;}
 host.innerHTML='<p class="empty">Se încarcă plățile...</p>';
 const start=month+'-01';
 const parts=month.split('-').map(Number);
 const end=new Date(parts[0],parts[1],1).toISOString().slice(0,10);
 const auth=await dbx.auth.getUser();if(auth.error||!auth.data.user){host.innerHTML='<p class="empty">Autentificarea a expirat. Intră din nou în aplicație.</p>';return;}
 const membership=await dbx.from('household_members').select('household_id').eq('user_id',auth.data.user.id).limit(1).single();if(membership.error||!membership.data){host.innerHTML='<p class="empty">Nu am găsit bugetul asociat contului: '+esc(membership.error?.message||'membru inexistent')+'</p>';return;}
 const {data,error}=await dbx.from('transactions').select('id,account_id,transaction_type,amount,transaction_date,description,merchant,source').eq('household_id',membership.data.household_id).eq('transaction_type','expense').eq('source','bank_import').gte('transaction_date',start).lt('transaction_date',end).order('transaction_date',{ascending:false});
 if(error){host.innerHTML='<p class="empty">Nu am putut încărca plățile: '+esc(error.message)+'</p>';return;}
 const rows=data||[],groups=new Map();
 for(const t of rows){
  const name=typeof supplierName==='function'?supplierName(t.merchant||t.description||'Comerciant necunoscut'):(t.counterparty||t.description||'Comerciant necunoscut');
  const key=typeof supplierKey==='function'?supplierKey(name):String(name).toLowerCase().trim();
  if(!groups.has(key))groups.set(key,{name,items:[],total:0});
  const g=groups.get(key);g.items.push(t);g.total+=Number(t.amount||0);
 }
 const list=[...groups.values()].sort((a,b)=>b.total-a.total);
 $('merchant-summary-total').textContent=money(list.reduce((n,g)=>n+g.total,0));
 $('merchant-summary-caption').textContent=list.length+' comercianți · '+rows.length+' plăți din extras · '+new Date(parts[0],parts[1]-1,1).toLocaleDateString('ro-RO',{month:'long',year:'numeric'});
 host.innerHTML=list.length?list.map(g=>'<details style="border-top:1px solid var(--line);padding:11px 2px"><summary style="display:flex;justify-content:space-between;gap:12px;cursor:pointer"><span><b>'+esc(g.name)+'</b><small style="display:block;color:var(--muted)">'+g.items.length+' plăți · apasă pentru detalii</small></span><b class="amount">'+money(g.total)+'</b></summary><div style="overflow-x:auto;margin-top:10px"><table><thead><tr><th>Data</th><th>Descriere</th><th>Cont</th><th class="right">Sumă</th></tr></thead><tbody>'+g.items.map(t=>'<tr><td>'+esc(t.transaction_date||'—')+'</td><td>'+esc(t.description||t.merchant||g.name)+'</td><td>'+esc((accounts||[]).find(a=>a.id===t.account_id)?.name||'—')+'</td><td class="amount">'+money(t.amount)+'</td></tr>').join('')+'</tbody></table></div></details>').join(''):'<p class="empty">Nu există cheltuieli înregistrate pentru această lună.</p>';
 }catch(err){console.error('Merchant summary error:',err);const target=$('merchant-summary-content');if(target)target.innerHTML='<p class="empty" style="color:#b42318">Eroare la încărcarea centralizatorului: '+esc(err?.message||String(err))+'</p>';const total=$('merchant-summary-total');if(total)total.textContent='—';}
}
function renderManualLedgers(){
 renderMerchantSummary();
 fillManualCategories();
 for(const type of ['income','expense']){
  const panelId=type==='income'?'panel-incomes':'panel-expenses';
  if(!document.getElementById(panelId))continue;
  const picker=$(type==='income'?'manualLedgerMonthIncome':'manualLedgerMonthExpense');
  if(picker){
   if(!picker.value)picker.value=manualLedgerMonth;
   picker.onchange=()=>{manualLedgerMonth=picker.value||dateNow().slice(0,7);renderManualLedgers();};
  }
  const selected=picker?.value||manualLedgerMonth;
  const rows=(transactions||[]).filter(t=>String(t.transaction_date||'').slice(0,7)===selected);
  const list=rows.filter(t=>t.transaction_type===type).sort((a,b)=>String(b.transaction_date).localeCompare(String(a.transaction_date)));
  const total=list.reduce((sum,t)=>sum+Number(t.amount),0);
  const prefix=type==='income'?'income':'expense';
  const label=new Date(Number(selected.slice(0,4)),Number(selected.slice(5,7))-1,1).toLocaleDateString('ro-RO',{month:'long',year:'numeric'});
  $(prefix+'MonthTotal').textContent=money(total);
  $(prefix+'MonthCount').textContent=list.length+' înregistrări · '+label;
  $('manual'+(type==='income'?'Income':'Expense')+'Rows').innerHTML=list.map(t=>'<tr><td>'+esc(t.transaction_date)+'</td><td>'+esc(t.description)+'</td><td>'+esc((accounts||[]).find(a=>a.id===t.account_id)?.name||'—')+'</td><td class="amount">'+money(t.amount)+'</td></tr>').join('')||'<tr><td colspan="4" class="empty">Nu există înregistrări în această lună.</td></tr>';
 }
}
function fillManualAccountOptions(){
 const list=(accounts||[]).filter(a=>a.is_active!==false);
 for(const id of ['manualIncomeAccount','manualExpenseAccount']){
  const el=$(id);if(!el)continue;
  const previous=el.value;
  el.innerHTML='<option value="">Nespecificat</option>'+list.map(a=>'<option value="'+a.id+'">'+esc(a.name)+(a.institution?' · '+esc(a.institution):'')+'</option>').join('');
  if(previous&&list.some(a=>a.id===previous))el.value=previous;
 }
}
function fillManualCategories(){
 const income=$('manualIncomeCategory'),expense=$('manualExpenseCategory');
 if(income){const selected=income.value;const options=categories.filter(c=>c.category_type==='income');income.innerHTML='<option value="">Alege cine încasează</option>'+options.map(c=>'<option value="'+c.id+'">'+esc(c.name)+'</option>').join('');if(selected)income.value=selected;}
 if(expense)expense.innerHTML='<option value="">Fără categorie</option>'+categories.filter(c=>c.category_type==='expense').map(c=>'<option value="'+c.id+'">'+esc(c.name)+'</option>').join('');
}
async function saveManualLedger(type,e){
 e.preventDefault();
 const income=type==='income',prefix=income?'manualIncome':'manualExpense';
 const category=$(prefix+'Category').value||null;
 const description=income?(categories.find(c=>c.id===category)?.name||'Încasare')+($('manualIncomeDescription').value.trim()?' · '+$('manualIncomeDescription').value.trim():''):$('manualExpenseDescription').value.trim();
 const row={household_id:household.id,account_id:$(prefix+'Account')?.value||null,transaction_type:type,amount:Number($(prefix+'Amount').value),transaction_date:$(prefix+'Date').value,description,category_id:category,source:'manual',created_by:user.id};
 const {error}=await db.from('transactions').insert(row);
 if(error){msg('Nu am putut salva înregistrarea: '+error.message,true);return;}
 e.target.reset();$(prefix+'Date').value=dateNow();fillManualCategories();fillManualAccountOptions();
 msg(income?'Încasarea a fost adăugată.':'Cheltuiala a fost adăugată.');await refresh();
}
`;
html=html.replace('function renderBills(){',manualCode+'\nwindow.__budgetDb = db;\nfunction renderBills(){');
html=html.replace('function renderBills(){','function renderBills(){renderMerchantSummary();');
html=html.replace("if(tab==='bills')renderBills();","if(tab==='bills')renderBills();if(tab==='incomes'||tab==='expenses')renderManualLedgers();");
html=html.replace("renderSelects();renderAccounts();fillManualAccountOptions();renderTransactions();renderBills();","renderSelects();fillManualCategories();renderAccounts();fillManualAccountOptions();renderTransactions();renderBills();renderManualLedgers();");
html=html.replace("document.addEventListener('DOMContentLoaded',()=>{","document.addEventListener('DOMContentLoaded',()=>{ $('manualIncomeForm')?.addEventListener('submit',e=>saveManualLedger('income',e));$('manualExpenseForm')?.addEventListener('submit',e=>saveManualLedger('expense',e));if($('manualIncomeDate'))$('manualIncomeDate').value=dateNow();if($('manualExpenseDate'))$('manualExpenseDate').value=dateNow();");

html=html.replace("await refresh();\\n}\\nasync function createFamily","await refresh();\\n if($('notice').textContent==='Se verifică datele...')msg('');\\n}\\nasync function createFamily");
html=html.replace("async function signIn(e){e.preventDefault();msg('Se verifică datele...');const {error}=await db.auth.signInWithPassword({email:$('inEmail').value.trim(),password:$('inPass').value});if(error)msg(error.message,true);else await boot();}","async function signIn(e){e.preventDefault();msg('Se verifică datele...');const {error}=await db.auth.signInWithPassword({email:$('inEmail').value.trim(),password:$('inPass').value});if(error)msg(error.message,true);else {await boot();if($('notice').textContent==='Se verifică datele...')msg('');}}");

html=html.replace('<button type="submit" style="width:100%">Intră în aplicație</button>','<button id="loginButton" type="button" style="width:100%">Intră în aplicație</button>');
html=html.replace("async function signIn(e){e.preventDefault();msg('Se verifică datele...');const {error}=await db.auth.signInWithPassword({email:$('inEmail').value.trim(),password:$('inPass').value});if(error)msg(error.message,true);else {await boot();if($('notice').textContent==='Se verifică datele...')msg('');}}","async function signIn(e){e?.preventDefault?.();const button=$('loginButton');try{if(button){button.disabled=true;button.textContent='Se conectează...';}msg('Se verifică datele...');const email=$('inEmail').value.trim(),password=$('inPass').value;if(!email||!password){msg('Completează adresa de e-mail și parola.',true);return;}const {error}=await db.auth.signInWithPassword({email,password});if(error){msg('Autentificare eșuată: '+error.message,true);return;}await boot();if($('notice').textContent==='Se verifică datele...')msg('');}catch(err){msg('Eroare la autentificare: '+(err?.message||String(err)),true);}finally{if(button){button.disabled=false;button.textContent='Intră în aplicație';}}}");
html=html.replace("$('signinBox').addEventListener('submit',signIn);","$('signinBox').addEventListener('submit',signIn);$('loginButton').addEventListener('click',signIn);");
html=html.replace("document.addEventListener('DOMContentLoaded',()=>{","window.addEventListener('error',e=>{const n=document.getElementById('notice');if(n)n.textContent='Eroare în aplicație: '+(e.message||'JavaScript');});\ndocument.addEventListener('DOMContentLoaded',()=>{");
html=html.replace("$('expenseCategoryFilter').addEventListener('change',renderExpenses);","");
html=html.replace("if(tab==='transactions')renderTransactions();if(tab==='expenses')renderExpenses();if(tab==='incomes')renderIncomes();","if(tab==='transactions')renderTransactions();");

const pwaHead='<link rel="manifest" href="/manifest.webmanifest"><meta name="theme-color" content="#183a32"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="default"><meta name="apple-mobile-web-app-title" content="Bugetul Familiei"><link rel="apple-touch-icon" href="/app-icon.svg">';
if(!html.includes('rel="manifest"'))html=html.replace('</head>',pwaHead+'</head>');
const pwaRegister='<script>if("serviceWorker" in navigator){window.addEventListener("load",()=>navigator.serviceWorker.register("/sw.js").catch(e=>console.warn("PWA offline registration:",e)));}</script>';
if(!html.includes('navigator.serviceWorker.register("/sw.js")'))html=html.replace('</body>',pwaRegister+'</body>');
const appIcon='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="112" fill="#183a32"/><text x="256" y="350" text-anchor="middle" font-family="Arial,sans-serif" font-size="310" font-weight="700" fill="#f4c45e">F</text></svg>';
const appManifest={name:"Bugetul Familiei",short_name:"Buget Familie",description:"Facturi, încasări și cheltuieli lunare",start_url:"/",scope:"/",display:"standalone",background_color:"#f5f4ef",theme_color:"#183a32",lang:"ro",icons:[{src:"/app-icon.svg",sizes:"any",type:"image/svg+xml",purpose:"any maskable"}]};
const swSource='self.addEventListener("install",e=>e.waitUntil(self.skipWaiting()));self.addEventListener("activate",e=>e.waitUntil(self.clients.claim()));self.addEventListener("push",e=>{let d={title:"Bugetul Familiei",body:"Ai o factură de verificat.",url:"/"};try{d={...d,...e.data.json()}}catch{}e.waitUntil(self.registration.showNotification(d.title,{body:d.body,icon:"/app-icon.svg",badge:"/app-icon.svg",tag:d.tag||"budget-bill",data:{url:d.url||"/"},vibrate:[120,60,120]}));});self.addEventListener("notificationclick",e=>{e.notification.close();const url=e.notification.data?.url||"/";e.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(list=>{for(const c of list){if("focus"in c){c.navigate(url);return c.focus()}}return self.clients.openWindow(url)}));});';


html=html.replace("renderExpenses();renderIncomes();","");
const mobileCss='<style id="mobile-app-layout">@media(max-width:700px){html,body{width:100%;max-width:100%;overflow-x:hidden}#app,#workspace{width:100%!important;max-width:100%!important;min-width:0!important;margin:0!important;padding-left:12px!important;padding-right:12px!important;box-sizing:border-box!important}.nav{display:flex!important;flex-wrap:wrap!important;gap:6px!important;padding:6px!important}.nav [data-tab]{flex:1 1 28%!important;min-width:0!important;padding:10px 6px!important;font-size:13px!important}.section-summary{display:flex!important;flex-wrap:wrap!important;gap:12px!important;align-items:flex-start!important}.section-summary>.field{width:100%!important;min-width:0!important}.cols{grid-template-columns:minmax(0,1fr)!important;display:grid!important;gap:12px!important}.card{min-width:0!important;max-width:100%!important;box-sizing:border-box!important;padding:14px!important;overflow-x:auto}.plan-form{display:grid!important;grid-template-columns:minmax(0,1fr)!important;gap:12px!important}.plan-form .field{min-width:0!important;width:100%!important}.plan-form input,.plan-form select,.plan-form button{width:100%!important;max-width:100%!important;box-sizing:border-box!important}.month-control{width:100%!important;display:flex!important;flex-wrap:wrap!important}.month-control input{flex:1 1 100%!important;min-width:0!important}#panel-bills table,#panel-incomes table,#panel-expenses table{min-width:620px!important}#panel-bills .card,#panel-incomes .card,#panel-expenses .card{overflow-x:auto!important}h2,h3{overflow-wrap:anywhere}button{min-height:42px}}@media(max-width:390px){#app,#workspace{padding-left:8px!important;padding-right:8px!important}.nav [data-tab]{font-size:12px!important}}</style>';
if(!html.includes('id="mobile-app-layout"'))html=html.replace('</head>',mobileCss+'</head>');


const compactPhoneCss='<style id="compact-phone-layout">@media(max-width:600px){body{font-size:13px;line-height:1.35}.wrap,.top,#app,#workspace{max-width:100%!important;width:100%!important;margin:0!important;padding:8px!important}.top{gap:8px!important;margin-bottom:10px!important}.brand{gap:8px!important}.logo{width:36px!important;height:36px!important;border-radius:10px!important}.brand h1,.brand-title{font-size:17px!important}.top .subtle,.brand small{font-size:9px!important}.nav{position:sticky;top:0;z-index:20;display:flex!important;flex-wrap:nowrap!important;overflow-x:auto!important;gap:4px!important;margin:6px 0 12px!important;padding:5px!important;border-radius:12px!important}.nav [data-tab]{flex:0 0 auto!important;min-width:0!important;padding:8px 11px!important;font-size:12px!important;white-space:nowrap!important}.section-summary{display:grid!important;grid-template-columns:1fr auto!important;gap:5px 8px!important;margin:8px 0!important;align-items:center!important}.section-summary h3,.card h3{font-size:15px!important;margin:2px 0 5px!important}.section-summary p,.subtle{font-size:11px!important}.section-summary>.field{grid-column:1/-1!important;width:100%!important;min-width:0!important}.cols{display:grid!important;grid-template-columns:minmax(0,1fr)!important;gap:8px!important}.card,.table-card{padding:10px!important;border-radius:12px!important;margin:0 0 8px!important;min-width:0!important}.plan-form{display:grid!important;grid-template-columns:1fr 1fr!important;gap:7px!important;padding:10px!important}.plan-form .field{min-width:0!important;width:auto!important;margin:0!important}.plan-form .field:first-child{grid-column:1/-1!important}.plan-form label{font-size:11px!important;margin-bottom:3px!important}.plan-form input,.plan-form select{min-height:38px!important;padding:7px 8px!important;font-size:13px!important}.plan-form button{grid-column:1/-1!important;width:100%!important;min-height:39px!important;padding:8px 10px!important;font-size:13px!important}.section-summary>strong{font-size:19px!important}.table-card{overflow-x:auto!important}table{font-size:11px!important;min-width:520px}th,td{padding:7px 6px!important;white-space:nowrap!important}#panel-bills .cols> .card:first-child>div[style*="repeat(3"]{gap:5px!important}#panel-bills .cols> .card:first-child>div[style*="repeat(3"]>div{padding:7px!important;min-width:0!important}#panel-bills .cols> .card:first-child b{font-size:14px!important;overflow-wrap:anywhere}#billMonthFilter{font-size:13px!important;min-height:38px!important}button{font-size:12px!important;padding:8px 10px!important}#panel-bills table th:nth-child(1),#panel-bills table td:nth-child(1),#panel-bills table th:nth-child(5),#panel-bills table td:nth-child(5){display:none!important}#panel-bills table{min-width:430px!important}#panel-incomes table,#panel-expenses table{min-width:0!important;width:100%!important}#panel-incomes table th:first-child,#panel-incomes table td:first-child,#panel-expenses table th:first-child,#panel-expenses table td:first-child{width:82px!important}#notice{font-size:12px!important;padding:8px 10px!important;margin:6px 0!important}}@media(max-width:380px){.plan-form{grid-template-columns:1fr!important}.plan-form .field:first-child,.plan-form button{grid-column:1!important}.section-summary>strong{font-size:17px!important}.nav [data-tab]{padding:7px 9px!important;font-size:11px!important}}</style>';
if(!html.includes('id="compact-phone-layout"'))html=html.replace('</head>',compactPhoneCss+'</head>');


const billMobileCss='<style id="bill-actions-mobile">@media(max-width:600px){#panel-bills .cols> .card:first-child>div[style*="overflow-x:auto"]{overflow:visible!important}#panel-bills table{display:block!important;width:100%!important;min-width:0!important;border-collapse:separate!important}#panel-bills table thead{display:none!important}#panel-bills table tbody{display:block!important;width:100%!important}#panel-bills table tbody tr{display:grid!important;grid-template-columns:minmax(0,1fr) auto!important;gap:4px 8px!important;padding:9px 2px!important;border-bottom:1px solid var(--line)!important;width:100%!important}#panel-bills table tbody td{display:block!important;padding:2px 3px!important;white-space:normal!important;min-width:0!important;font-size:12px!important}#panel-bills table tbody td:first-child,#panel-bills table tbody td:nth-child(5){display:none!important}#panel-bills table tbody td:nth-child(2){grid-column:1!important;grid-row:1!important;font-size:13px!important;font-weight:700!important}#panel-bills table tbody td:nth-child(3){grid-column:2!important;grid-row:1!important;text-align:right!important;color:var(--muted)!important;font-size:11px!important}#panel-bills table tbody td:nth-child(4){grid-column:2!important;grid-row:2!important;text-align:right!important;font-weight:750!important;font-size:13px!important}#panel-bills table tbody td:nth-child(6){grid-column:1/-1!important;grid-row:2!important;display:flex!important;align-items:center!important;justify-content:flex-start!important;flex-wrap:wrap!important;gap:6px!important;padding-top:5px!important}#panel-bills table tbody td:nth-child(6) .pill{font-size:10px!important;padding:4px 7px!important}#panel-bills table tbody td:nth-child(6) button{font-size:11px!important;padding:6px 10px!important;min-height:30px!important;white-space:nowrap!important}#panel-bills table tbody td.empty{grid-column:1/-1!important}#panel-bills table tbody tr:has(td.empty){display:block!important;text-align:center!important;padding:12px!important}#panel-bills .cols> .card:first-child>div[style*="repeat(3"]{grid-template-columns:repeat(3,minmax(0,1fr))!important}#panel-bills .cols> .card:first-child>div[style*="repeat(3"] b{font-size:13px!important}}@media(max-width:360px){#panel-bills table tbody tr{gap:3px 5px!important}#panel-bills table tbody td:nth-child(6) button{font-size:10px!important;padding:5px 8px!important}}</style>';
if(!html.includes('id="bill-actions-mobile"'))html=html.replace('</head>',billMobileCss+'</head>');


html=html.replace('grid-template-columns:repeat(3,minmax(0,1fr));gap:10px"><div style="border:1px solid var(--line);border-radius:12px;padding:12px"><small>Total</small>', 'grid-template-columns:repeat(5,minmax(0,1fr));gap:10px"><div style="border:1px solid var(--line);border-radius:12px;padding:12px"><small>Total facturi</small>');
html=html.replace('<div style="border:1px solid var(--line);border-radius:12px;padding:12px"><small>De plată</small><b id="billUnpaidTotal" style="display:block;font-size:19px;margin-top:5px">0 lei</b></div></div>', '<div style="border:1px solid var(--line);border-radius:12px;padding:12px"><small>De plată</small><b id="billUnpaidTotal" style="display:block;font-size:19px;margin-top:5px">0 lei</b></div><div style="border:1px solid var(--line);border-radius:12px;padding:12px"><small>Total încasări</small><b id="billSalaryTotal" style="display:block;font-size:19px;margin-top:5px">0 lei</b></div><div style="border:1px solid var(--line);border-radius:12px;padding:12px"><small>Diferență încasări − facturi</small><b id="billSalaryDiff" style="display:block;font-size:19px;margin-top:5px">0 lei</b></div></div>');
html=html.replace("$('billGrandTotal').textContent=money(paid+unpaid);", "$('billGrandTotal').textContent=money(paid+unpaid);const incomeTotal=transactions.filter(t=>String(t.transaction_date||'').slice(0,7)===month&&t.transaction_type==='income').reduce((sum,t)=>sum+Number(t.amount||0),0);$('billSalaryTotal').textContent=money(incomeTotal);$('billSalaryDiff').textContent=money(incomeTotal-(paid+unpaid));$('billSalaryDiff').style.color=incomeTotal>=(paid+unpaid)?'var(--green)':'var(--red)';");
const salaryMobileCss='<style id="salary-centralizer-mobile">@media(max-width:600px){#panel-bills .cols> .card:first-child>div[style*="repeat(5"]{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:6px!important}#panel-bills .cols> .card:first-child>div[style*="repeat(5"]>div{padding:8px!important;min-width:0!important}#panel-bills .cols> .card:first-child>div[style*="repeat(5"] small{font-size:10px!important;display:block;line-height:1.2}#panel-bills .cols> .card:first-child>div[style*="repeat(5"] b{font-size:14px!important;overflow-wrap:anywhere;line-height:1.25}}</style>';
if(!html.includes('id="salary-centralizer-mobile"'))html=html.replace('</head>',salaryMobileCss+'</head>');

html=html.replace("async function markPaid(id){const {error}=await db.from('recurring_bills').update({status:'paid',paid_at:new Date().toISOString()}).eq('id',id);if(error)msg(error.message,true);else{msg('Marcată ca achitată.');await refresh();}}\nasync function markUnpaid(id){const {error}=await db.from('recurring_bills').update({status:'unpaid',paid_at:null}).eq('id',id);if(error)msg(error.message,true);else{msg('Plata a fost redeschisă.');await refresh();}}","async function markPaid(id){\n const bill=bills.find(x=>x.id===id);if(!bill){msg('Factura nu a fost găsită.',true);return;}\n if(bill.paid_transaction_id){msg('Plata este deja înregistrată la cheltuieli.');return;}\n const paidAt=new Date().toISOString();\n const tx={household_id:bill.household_id,account_id:bill.account_id||null,category_id:bill.category_id||null,transaction_type:'expense',amount:Number(bill.amount),transaction_date:paidAt.slice(0,10),description:'Factură: '+bill.name,merchant:bill.name,source:'manual',external_reference:'bill:'+bill.id,notes:'Generată automat la marcarea facturii ca plătită.',created_by:user?.id||null,amount_status:'confirmed'};\n const inserted=await db.from('transactions').insert(tx).select('id').single();\n if(inserted.error){msg('Factura nu a fost înregistrată la cheltuieli: '+inserted.error.message,true);return;}\n const {error}=await db.from('recurring_bills').update({status:'paid',paid_at:paidAt,paid_transaction_id:inserted.data.id}).eq('id',id);\n if(error){await db.from('transactions').delete().eq('id',inserted.data.id);msg('Nu am putut actualiza factura: '+error.message,true);return;}\n const periodMonth=paidAt.slice(0,7)+'-01';\n const occurrence=await db.from('bill_occurrences').update({status:'paid'}).eq('recurring_bill_id',id).eq('period_month',periodMonth).eq('status','unpaid');\n if(occurrence.error){await db.from('recurring_bills').update({status:'unpaid',paid_at:null,paid_transaction_id:null}).eq('id',id);await db.from('transactions').delete().eq('id',inserted.data.id);msg('Nu am putut sincroniza scadența lunară: '+occurrence.error.message,true);return;}\n msg('Factura a fost plătită și scadența lunii a fost actualizată.');await refresh();\n}\nasync function markUnpaid(id){\n const bill=bills.find(x=>x.id===id);if(!bill){msg('Factura nu a fost găsită.',true);return;}\n const {error}=await db.from('recurring_bills').update({status:'unpaid',paid_at:null,paid_transaction_id:null}).eq('id',id);\n if(error){msg(error.message,true);return;}\n const periodMonth=new Date().toISOString().slice(0,7)+'-01';\n const occurrence=await db.from('bill_occurrences').update({status:'unpaid'}).eq('recurring_bill_id',id).eq('period_month',periodMonth).eq('status','paid');\n if(occurrence.error){msg('Factura a fost redeschisă, dar scadența lunară nu s-a putut sincroniza: '+occurrence.error.message,true);await refresh();return;}\n if(bill.paid_transaction_id){\n  const removed=await db.from('transactions').delete().eq('id',bill.paid_transaction_id);\n  if(removed.error){msg('Factura a fost redeschisă, dar cheltuiala asociată nu a putut fi ștearsă: '+removed.error.message,true);await refresh();return;}\n }\n msg('Factura a fost redeschisă, iar cheltuiala asociată a fost eliminată din total.');await refresh();\n}");

// Integrează cheltuielile manuale direct în tabelul principal; fără card separat.

const occasionalExpenseUI = `
const renderBillsBeforeOccasional=renderBills;
renderBills=function(){
 renderBillsBeforeOccasional();
 const panel=document.getElementById('panel-bills');if(!panel)return;
 let card=document.getElementById('occasional-expense-card');
 if(!card){
  card=document.createElement('div');card.id='occasional-expense-card';card.className='card';
  card.innerHTML='<h3>Cheltuieli ocazionale</h3><p class="subtle">Comenzi, cumpărături și alte cheltuieli pentru locuință. Nu au scadență și nu se repetă automat.</p><form id="occasionalExpenseForm" class="plan-form"><div class="field"><label>Ce ai cumpărat / furnizor</label><input id="occasionalDescription" required placeholder="Ex.: comandă online, materiale pentru locuință"></div><div class="field"><label>Categorie</label><select id="occasionalCategory"><option value="">Fără categorie</option></select></div><div class="field"><label>Sumă (lei)</label><input id="occasionalAmount" type="number" min="0.01" step="0.01" required></div><div class="field"><label>Data plății</label><input id="occasionalDate" type="date" required></div><button type="submit">Adaugă cheltuiala</button></form>';
  const main=panel.querySelector('.cols');if(main)main.insertAdjacentElement('afterend',card);else panel.prepend(card);
  document.getElementById('occasionalDate').value=dateNow();
  document.getElementById('occasionalExpenseForm').addEventListener('submit',async e=>{
   e.preventDefault();
   const row={household_id:household.id,transaction_type:'expense',amount:Number(document.getElementById('occasionalAmount').value),transaction_date:document.getElementById('occasionalDate').value,description:document.getElementById('occasionalDescription').value.trim(),category_id:document.getElementById('occasionalCategory').value||null,source:'manual',created_by:user.id};
   const {error}=await db.from('transactions').insert(row);
   if(error){msg('Nu am putut salva cheltuiala: '+error.message,true);return;}
   msg('Cheltuiala ocazională a fost adăugată.');e.target.reset();document.getElementById('occasionalDate').value=dateNow();await refresh();
  });
 }
 const select=document.getElementById('occasionalCategory');
 if(select){const selected=select.value;select.innerHTML='<option value="">Fără categorie</option>'+categories.filter(c=>c.category_type==='expense').map(c=>'<option value="'+c.id+'">'+esc(c.name)+'</option>').join('');select.value=selected;}
};
`;
html=html.replace('</script>',occasionalExpenseUI+'</script>');

const unifiedExpenseRows = `
const baseRenderBills=renderBills;
renderBills=function(){
 baseRenderBills();
 const panel=document.getElementById('panel-bills');
 if(!panel)return;
 const table=panel.querySelector('.cols .card table');
 const tbody=table?.querySelector('tbody');
 if(!tbody)return;
 tbody.querySelectorAll('tr[data-manual-expense="1"]').forEach(r=>r.remove());
 const linked=new Set(bills.map(b=>b.paid_transaction_id).filter(Boolean));
 const monthRows=monthTransactions().filter(t=>t.transaction_type==='expense'&&!linked.has(t.id)&&!String(t.external_reference||'').startsWith('bill:'));
 const categoryName=id=>categories.find(c=>c.id===id)?.name||'Altele';
 const html=monthRows.sort((a,b)=>String(b.transaction_date).localeCompare(String(a.transaction_date))).map(t=>{
  const date=esc(t.transaction_date||'');
  return '<tr data-manual-expense="1"><td>'+esc(categoryName(t.category_id))+'</td><td><strong>'+esc(t.description||t.merchant||'Cheltuială')+'</strong></td><td>'+date+'</td><td class="amount">'+money(t.amount)+'</td><td>'+date+'</td><td><span class="pill paid">Plătit</span></td></tr>';
 }).join('');
 if(html)tbody.insertAdjacentHTML('beforeend',html);
};
`;
html=html.replace('</script>',unifiedExpenseRows+'</script>');
// Un singur registru de cheltuieli: păstrăm facturile și cheltuielile manuale
// în aceeași filă, iar fila separată Cheltuieli este eliminată din navigare.
const unifiedExpensesNav = `
<script id="unified-expenses-navigation">
document.addEventListener('DOMContentLoaded',()=>{
 const billsTab=document.querySelector('[data-tab="bills"]');
 const expensesTab=document.querySelector('[data-tab="expenses"]');
 const expensesPanel=document.getElementById('panel-expenses');
 if(billsTab)billsTab.textContent='Cheltuieli';
 if(expensesTab)expensesTab.remove();
 if(expensesPanel)expensesPanel.remove();
 const billsPanel=document.getElementById('panel-bills');
 if(billsPanel){
  const heading=billsPanel.querySelector('h2,h3');
  if(heading && /Facturi|rate/i.test(heading.textContent))heading.textContent='Cheltuieli';
  if(!document.getElementById('merchant-summary-card')){
   const card=document.createElement('div');
   card.className='card';card.id='merchant-summary-card';card.style.margin='14px 0';
   card.innerHTML='<div class="section-summary" style="align-items:center;gap:14px;flex-wrap:wrap"><div><h3>Cheltuieli grupate pe comerciant</h3><p class="subtle" id="merchant-summary-caption">Totaluri pentru luna selectată, cu plățile individuale păstrate.</p></div><div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap"><label for="merchantSummaryMonth" style="font-size:13px;font-weight:600">Luna</label><input id="merchantSummaryMonth" type="month" style="width:auto;min-width:170px"><strong id="merchant-summary-total">0 RON</strong></div></div><div id="merchant-summary-content"><p class="empty">Se încarcă plățile...</p></div>';
   const first=billsPanel.firstElementChild;
   if(first)first.insertAdjacentElement('afterend',card);else billsPanel.appendChild(card);
  }
  if(typeof renderMerchantSummary==='function')renderMerchantSummary();
 }
});
</script>`;
html=html.replace('</body>',unifiedExpensesNav+'</body>');


// Tabelul separat de plăți programate a fost eliminat; ratele rămân în lista principală.
const familyFriendlyCss=`<style id="family-friendly-layout">
:root{--ui-radius:16px}
body{background:var(--bg,#f4f6f8);color:var(--text,#182230);font-family:Inter,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
#app{max-width:1180px!important;margin:0 auto!important}
#workspace{max-width:1180px!important;margin:0 auto!important}
.nav{display:flex!important;gap:8px!important;flex-wrap:wrap!important;padding:8px!important;margin:12px 0 18px!important;border:1px solid var(--line,#e3e7ed)!important;border-radius:16px!important;background:var(--card,#fff)!important}
.nav [data-tab]{border-radius:12px!important;padding:11px 15px!important;font-weight:650!important;min-height:44px!important;transition:background .15s ease,transform .15s ease}
.nav [data-tab].active,.nav [data-tab][aria-current="page"]{background:var(--accent,#123b66)!important;color:#fff!important;box-shadow:0 3px 10px #00000012!important}
.panel{animation:panelIn .18s ease both}
@keyframes panelIn{from{opacity:.55;transform:translateY(4px)}to{opacity:1;transform:none}}
.card,.table-card,.mr-card,.mr-list,.mr-available{border-radius:16px!important;border:1px solid var(--line,#e3e7ed)!important;box-shadow:0 3px 14px #16202b08!important;background:var(--card,#fff)!important}
h1,h2,h3,h4{letter-spacing:-.02em}
h2{font-size:clamp(20px,3vw,26px)!important;margin:8px 0 14px!important}
h3{font-size:18px!important}
label{font-weight:650!important;color:var(--text,#182230)!important}
input,select,textarea{min-height:46px!important;border:1px solid var(--line,#d9dee7)!important;border-radius:11px!important;padding:10px 12px!important;font:inherit!important;max-width:100%;box-sizing:border-box}
input:focus,select:focus,textarea:focus{outline:3px solid #2587d825!important;border-color:#2587d8!important}
button{border-radius:11px!important;min-height:44px!important;font-weight:650!important;cursor:pointer}
button:active{transform:scale(.98)}
.plan-form{gap:12px!important}
.plan-form button[type=submit],form button[type=submit]{min-height:48px!important;font-size:15px!important}
.section-summary{margin:12px 0 16px!important}
#notice{border-radius:12px!important}
#panel-report{border-radius:16px!important}
#panel-report .mr-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important}
#panel-report .mr-card strong{font-size:clamp(19px,3vw,25px)!important}
#panel-report .mr-available{margin:12px 0!important}
#panel-report .mr-controls{justify-content:flex-start!important}
#panel-report .mr-controls button{min-height:44px!important}
@media(max-width:700px){
 body{font-size:15px!important;line-height:1.45!important}
 #app,#workspace{padding:10px!important}
 .top{position:relative!important;align-items:center!important}
 .nav{position:sticky!important;top:0!important;z-index:40!important;flex-wrap:nowrap!important;overflow-x:auto!important;overscroll-behavior-x:contain!important;scrollbar-width:none!important;white-space:nowrap!important;margin:8px -2px 14px!important;padding:7px!important;box-shadow:0 4px 14px #0000000c!important}
 .nav::-webkit-scrollbar{display:none}
 .nav [data-tab]{flex:0 0 auto!important;padding:10px 13px!important;font-size:13px!important}
 .panel{min-width:0!important}
 .cols{grid-template-columns:minmax(0,1fr)!important;gap:12px!important}
 .card,.table-card{padding:14px!important;margin-bottom:10px!important}
 .plan-form{grid-template-columns:minmax(0,1fr)!important;gap:11px!important;padding:14px!important}
 .plan-form .field,.plan-form .field:first-child{grid-column:1!important;width:100%!important}
 .plan-form label{font-size:13px!important;margin-bottom:5px!important}
 .plan-form input,.plan-form select,.plan-form button{width:100%!important;min-height:48px!important;font-size:16px!important}
 .section-summary{grid-template-columns:minmax(0,1fr) auto!important}
 .section-summary>strong{font-size:20px!important}
 .manual-month-filter input{min-height:48px!important;font-size:16px!important}
 #panel-incomes .table-card,#panel-expenses .table-card{overflow:visible!important}
 #panel-incomes table,#panel-expenses table{min-width:0!important;width:100%!important;display:block!important}
 #panel-incomes thead,#panel-expenses thead{display:none!important}
 #panel-incomes tbody,#panel-expenses tbody{display:grid!important;gap:8px!important}
 #panel-incomes tbody tr,#panel-expenses tbody tr{display:grid!important;grid-template-columns:minmax(0,1fr) auto!important;gap:4px 10px!important;padding:11px!important;border:1px solid var(--line)!important;border-radius:12px!important;background:var(--card)!important}
 #panel-incomes tbody td,#panel-expenses tbody td{display:block!important;border:0!important;padding:2px!important;white-space:normal!important;min-width:0!important}
 #panel-incomes tbody td:last-child,#panel-expenses tbody td:last-child{text-align:right!important;font-weight:750!important}
 #panel-report{padding:12px!important}
 #panel-report .mr-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:8px!important}
 #panel-report .mr-card,#panel-report .mr-list,#panel-report .mr-available{padding:11px!important}
 #panel-report .mr-columns{grid-template-columns:1fr!important}
 #panel-report .mr-controls{display:grid!important;grid-template-columns:1fr 1fr!important;width:100%!important}
 #panel-report .mr-controls select,#panel-report .mr-controls input{grid-column:1/-1!important;width:100%!important}
 #panel-report .mr-table{font-size:11px!important}
 #panel-report .mr-table th,#panel-report .mr-table td{padding:7px 4px!important;white-space:normal!important}
 button{min-height:46px!important}
}
@media(max-width:380px){#panel-report .mr-grid{grid-template-columns:1fr 1fr!important}.nav [data-tab]{padding:9px 10px!important;font-size:12px!important}}

/* Unified SERVICE ELECTRIC visual language for every internal section */
:root{--accent:#123b66;--accent-strong:#18558a;--brand-blue:#123b66;--brand-electric:#2587d8;--surface-soft:#f4f8fc}
#workspace .panel:not(#panel-dashboard){padding:clamp(14px,2.2vw,24px)!important;border:1px solid #e3eaf1!important;border-radius:20px!important;background:linear-gradient(180deg,#fff 0%,#fbfdff 100%)!important;box-shadow:0 8px 26px #123b660b!important}
#workspace .panel>h2,#workspace .panel>h3{color:#123b66!important;font-weight:800!important}
#workspace .panel .section-summary{padding:15px 17px!important;border:1px solid #e3eaf1!important;border-radius:15px!important;background:#f7faff!important}
#workspace .panel .section-summary h3{color:#123b66!important}
#workspace .panel .card,#workspace .panel .table-card{border-color:#e3eaf1!important;box-shadow:0 5px 18px #123b6609!important}
#workspace .panel table{border-collapse:separate!important;border-spacing:0!important;width:100%}
#workspace .panel table thead th{padding:12px 13px!important;background:#f1f6fb!important;color:#36516b!important;font-size:12px!important;font-weight:750!important;text-transform:uppercase;letter-spacing:.035em;border-bottom:1px solid #dfe8f1!important}
#workspace .panel table thead th:first-child{border-radius:10px 0 0 0}
#workspace .panel table thead th:last-child{border-radius:0 10px 0 0}
#workspace .panel table tbody td{padding:12px 13px!important;border-bottom:1px solid #edf1f5!important;color:#34475a}
#workspace .panel table tbody tr:hover td{background:#f7faff!important}
#workspace .panel input,#workspace .panel select,#workspace .panel textarea{background:#fff!important;color:#1b2c3d!important;border-color:#dbe4ed!important}
#workspace .panel input:focus,#workspace .panel select:focus,#workspace .panel textarea:focus{outline:3px solid #2587d825!important;border-color:#2587d8!important}
#workspace .panel button:not(.nav button){transition:transform .16s ease,box-shadow .16s ease,background .16s ease}
#workspace .panel button[type=submit],#workspace .panel .primary,#workspace .panel button.primary{background:linear-gradient(110deg,#123b66,#18558a)!important;color:#fff!important;border:1px solid #123b66!important;box-shadow:0 4px 12px #123b6620!important}
#workspace .panel button[type=submit]:hover,#workspace .panel .primary:hover{box-shadow:0 7px 17px #123b6630!important;transform:translateY(-1px)}
#workspace .panel .empty,#workspace .panel td.empty{color:#8190a0!important}
#workspace .panel .green{color:#16805d!important}
#workspace .panel .red{color:#bd4b4b!important}
#workspace .panel .subtle{color:#75869a!important}
#panel-accounts .card,#panel-accounts .account-card{border-radius:16px!important}
#panel-bills .card{border-radius:15px!important}
@media(max-width:700px){
 #workspace .panel:not(#panel-dashboard){padding:12px!important;border-radius:16px!important}
 #workspace .panel table thead th{padding:9px 8px!important;font-size:11px!important}
 #workspace .panel table tbody td{padding:10px 8px!important;font-size:13px!important}
 #workspace .panel .section-summary{padding:12px!important}
}
</style>`;
if(!html.includes('id="family-friendly-layout"'))html=html.replace('</head>',familyFriendlyCss+'</head>');

const ourVisualIdentity = `
<style id="our-family-visual-identity">
:root{--family-forest:#123b66;--family-forest-2:#18558a;--family-gold:#2587d8;--family-paper:#f3f5f8;--family-ink:#17212b;--family-muted:#687786}
body{background:var(--family-paper)!important;color:var(--family-ink)!important}
#app,#workspace{max-width:1220px!important}
#familyDashboardIntro{position:relative;isolation:isolate;overflow:hidden;display:flex;align-items:center;justify-content:space-between;gap:20px;margin:12px 0 16px;padding:24px 28px;border-radius:22px;background:linear-gradient(115deg,var(--family-forest),var(--family-forest-2));color:#fff;box-shadow:0 12px 28px #123b6624}
#familyDashboardIntro:after{content:"";position:absolute;z-index:-1;width:240px;height:240px;right:-65px;top:-125px;border:1px solid #ffffff20;border-radius:50%;box-shadow:0 0 0 28px #ffffff08,0 0 0 58px #ffffff06}
#familyDashboardIntro .fdi-kicker{display:flex;align-items:center;gap:8px;margin:0 0 7px;color:#a9d8ff;font-size:11px;font-weight:800;letter-spacing:.14em;text-transform:uppercase}
#familyDashboardIntro .fdi-dot{width:7px;height:7px;border-radius:50%;background:var(--family-gold);box-shadow:0 0 0 4px #2587d825}
#familyDashboardIntro h1{margin:0!important;color:#fff!important;font-size:clamp(23px,3vw,31px)!important;font-weight:750!important;letter-spacing:-.04em!important;line-height:1.15}
#familyDashboardIntro .fdi-sub{margin:8px 0 0;color:#e0e9e3;font-size:14px;max-width:560px}
#familyDashboardIntro .fdi-date{flex:0 0 auto;padding:10px 14px;border:1px solid #ffffff30;border-radius:13px;background:#ffffff10;color:#fff;font-size:13px;font-weight:650}
.nav{border:1px solid #e3e9e3!important;background:#fff!important;box-shadow:0 5px 18px #123b6609!important}
.nav [data-tab]{color:#53645c!important;background:transparent!important;border:1px solid transparent!important}
.nav [data-tab].active,.nav [data-tab][aria-current="page"]{background:var(--family-forest)!important;color:#fff!important;border-color:var(--family-forest)!important;box-shadow:0 4px 10px #123b6625!important}
.panel h2,.panel h3{color:var(--family-forest)!important}
.card,.table-card,#panel-report .mr-card,#panel-report .mr-list,#panel-report .mr-available{background:#fff!important;border:1px solid #e5eae4!important;box-shadow:0 5px 20px #123b6608!important;border-radius:17px!important}
.plan-form{border-top:3px solid var(--family-gold)!important}
input,select,textarea{background:#fff!important;border-color:#dce4dc!important;color:var(--family-ink)!important}
button[type=submit],.primary,.btn-primary{background:var(--family-forest)!important;color:#fff!important;border:1px solid var(--family-forest)!important}
button[type=submit]:hover,.primary:hover,.btn-primary:hover{background:var(--family-forest-2)!important}
table thead th{background:#f1f5f0!important;color:#465b70!important;font-size:11px!important;letter-spacing:.04em;text-transform:uppercase}
table tbody tr:hover{background:#f7faf6!important}
.green{color:#23734e!important}.red{color:#b64b42!important}
#notice{border:1px solid #e5eae4!important;background:#fff!important}
@media(max-width:700px){
 #familyDashboardIntro{margin:8px 0 12px;padding:18px 17px;border-radius:17px;align-items:flex-start;flex-direction:column;gap:12px}
 #familyDashboardIntro .fdi-date{padding:7px 10px;font-size:12px}
 #familyDashboardIntro .fdi-sub{font-size:13px}
}
</style>
<script id="family-dashboard-intro">
(()=>{
 function mount(){
  const workspace=document.getElementById('workspace')||document.getElementById('app');
  if(!workspace||document.getElementById('familyDashboardIntro'))return;
  const nav=workspace.querySelector('.nav');
  if(!nav)return;
  const intro=document.createElement('section');intro.id='familyDashboardIntro';
  const date=new Intl.DateTimeFormat('ro-RO',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(new Date());
  intro.innerHTML='<div><p class="fdi-kicker"><span class="fdi-dot"></span> ORGANIZARE FINANCIARĂ</p><h1>Bugetul Familiei</h1><p class="fdi-sub">Toate veniturile, cheltuielile și planurile casei, într-un singur loc.</p></div><div class="fdi-date">'+date+'</div>';
  nav.insertAdjacentElement('beforebegin',intro);
 }
 document.addEventListener('DOMContentLoaded',mount);
 window.addEventListener('load',mount);
})();
</script>`;
if(!html.includes('id="our-family-visual-identity"'))html=html.replace('</body>',ourVisualIdentity+'</body>');

const familyDashboard = `
<style id="family-dashboard-style">
#panel-dashboard{padding:0!important;color:#182b3d}
#panel-dashboard .fd-welcome{position:relative;isolation:isolate;overflow:hidden;display:flex;align-items:center;justify-content:space-between;gap:18px;margin:0 0 18px;padding:27px 30px;border-radius:22px;background:linear-gradient(112deg,#102f52 0%,#174d7d 58%,#2175b7 100%);color:#fff;box-shadow:0 14px 32px #123b6625}
#panel-dashboard .fd-welcome:before,#panel-dashboard .fd-welcome:after{content:"";position:absolute;z-index:-1;border:1px solid #ffffff20;border-radius:50%;pointer-events:none}
#panel-dashboard .fd-welcome:before{width:280px;height:280px;right:-65px;top:-175px;box-shadow:0 0 0 24px #ffffff08,0 0 0 50px #ffffff06}
#panel-dashboard .fd-welcome:after{width:140px;height:140px;right:110px;bottom:-105px}
#panel-dashboard .fd-welcome h2{color:#fff!important;margin:0!important;font-size:clamp(23px,3vw,30px)!important;font-weight:800!important;letter-spacing:-.04em}
#panel-dashboard .fd-welcome p{color:#e2effa;margin:7px 0 0;font-size:14px}
#panel-dashboard .fd-month{position:relative;padding:10px 14px;border:1px solid #ffffff38;border-radius:12px;background:#ffffff14;color:#fff;font-size:12px;font-weight:700;backdrop-filter:blur(8px);white-space:nowrap}
#panel-dashboard .fd-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:13px;margin:0 0 16px}
#panel-dashboard .fd-kpi{position:relative;overflow:hidden;padding:18px 18px 16px;border:1px solid #e3eaf1;border-radius:18px;background:linear-gradient(145deg,#fff,#fbfdff);box-shadow:0 5px 18px #183a3209;min-width:0;transition:transform .18s ease,box-shadow .18s ease}
#panel-dashboard .fd-kpi:hover{transform:translateY(-2px);box-shadow:0 10px 24px #123b6614}
#panel-dashboard .fd-kpi:after{content:"";position:absolute;width:72px;height:72px;right:-30px;top:-30px;border-radius:50%;background:#2587d80c}
#panel-dashboard .fd-kpi small{display:flex;align-items:center;gap:8px;color:#687b8d;font-size:12px;font-weight:650;margin-bottom:12px}
#panel-dashboard .fd-kpi small:before{content:"";display:inline-block;width:8px;height:8px;border-radius:3px;background:#2587d8;box-shadow:0 0 0 4px #2587d815}
#panel-dashboard .fd-kpi strong{display:block;color:#182b3d;font-size:clamp(17px,2vw,23px);font-weight:800;letter-spacing:-.025em;overflow-wrap:anywhere}
#panel-dashboard .fd-kpi .fd-muted{display:block;margin-top:8px;font-size:11px;color:#8291a0}
#panel-dashboard .fd-kpi.fd-balance{background:linear-gradient(145deg,#123b66,#18558a);border-color:#123b66;box-shadow:0 9px 22px #123b6628}
#panel-dashboard .fd-kpi.fd-balance:after{background:#ffffff0b}
#panel-dashboard .fd-kpi.fd-balance small,#panel-dashboard .fd-kpi.fd-balance strong{color:#fff}
#panel-dashboard .fd-kpi.fd-balance small:before{background:#8dcaff;box-shadow:0 0 0 4px #ffffff18}
#panel-dashboard .fd-grid{display:grid;grid-template-columns:1.08fr .92fr;gap:14px}
#panel-dashboard .fd-card{padding:20px;border:1px solid #e3eaf1;border-radius:18px;background:#fff;min-width:0;box-shadow:0 5px 18px #183a3208}
#panel-dashboard .fd-card h3{display:flex;align-items:center;gap:9px;margin:0 0 15px;color:#123b66!important;font-size:15px!important;font-weight:800!important;letter-spacing:-.01em}
#panel-dashboard .fd-card h3:before{content:"";width:4px;height:17px;border-radius:8px;background:#2587d8}
#panel-dashboard .fd-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
#panel-dashboard .fd-actions button{width:100%;min-height:52px!important;text-align:left!important;padding:12px 14px!important;border-radius:12px!important;background:#f5f8fc!important;border:1px solid #e4ebf3!important;color:#17466f!important;font-weight:700!important;transition:background .16s ease,border-color .16s ease,transform .16s ease}
#panel-dashboard .fd-actions button:hover{background:#eaf3fc!important;border-color:#c8def2!important;transform:translateY(-1px)}
#panel-dashboard .fd-line{display:flex;justify-content:space-between;gap:10px;padding:11px 0;border-bottom:1px solid #edf1f5;font-size:13px;color:#526477}
#panel-dashboard .fd-line strong{color:#1b2c3d;font-weight:750;text-align:right}
#panel-dashboard .fd-line:last-child{border-bottom:0}
#panel-dashboard .fd-muted{color:#7b8b9b;font-size:12px;line-height:1.55}
#panel-dashboard .fd-empty{padding:12px 0;color:#7b8b9b;font-size:13px}
#panel-dashboard .fd-progress{height:9px;border-radius:20px;background:#edf2f7;overflow:hidden;margin-top:12px}
#panel-dashboard .fd-progress span{display:block;height:100%;background:linear-gradient(90deg,#2587d8,#58b5f5);border-radius:20px;transition:width .3s ease}
#panel-dashboard .fd-bar-row{display:grid;grid-template-columns:70px minmax(0,1fr) 100px;gap:10px;align-items:center;margin:13px 0;font-size:12px;color:#627487}
#panel-dashboard .fd-bar-track{height:9px;border-radius:20px;background:#edf2f7;overflow:hidden}
#panel-dashboard .fd-bar-fill{height:100%;border-radius:20px;background:linear-gradient(90deg,#2587d8,#123b66)}
#panel-dashboard .fd-cat-row{margin:13px 0}
#panel-dashboard .fd-cat-head{display:flex;justify-content:space-between;gap:8px;font-size:12px;color:#627487;margin-bottom:6px}
#panel-dashboard .fd-cat-head strong{white-space:nowrap;color:#1b2c3d}
#panel-dashboard #fdRefresh{margin-top:8px;border-radius:11px!important;background:#123b66!important;color:#fff!important;border:1px solid #123b66!important;padding:10px 15px!important;font-weight:700!important}
@media(max-width:850px){#panel-dashboard .fd-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:760px){#panel-dashboard .fd-grid{grid-template-columns:1fr}#panel-dashboard .fd-welcome{padding:20px;align-items:flex-start;flex-direction:column}#panel-dashboard .fd-card{padding:17px}}
@media(max-width:390px){#panel-dashboard .fd-kpi{padding:13px}#panel-dashboard .fd-kpi strong{font-size:16px}#panel-dashboard .fd-actions{grid-template-columns:1fr}#panel-dashboard .fd-bar-row{grid-template-columns:54px minmax(0,1fr) 86px;gap:7px}}
@media(prefers-reduced-motion:reduce){#panel-dashboard *{transition:none!important}}
</style>
<section id="panel-dashboard" class="panel" hidden>
 <div class="fd-welcome"><div><h2>Bun venit în Bugetul Familiei</h2><p>Privire de ansamblu asupra banilor familiei, fără calcule manuale.</p></div><div class="fd-month" id="fdMonthLabel"></div></div>
 <div class="fd-kpis">
  <div class="fd-kpi fd-balance"><small>Sold disponibil</small><strong id="fdAvailable">—</strong><span class="fd-muted" style="color:#d8e8f7">Încasări minus plăți efectuate</span></div>
  <div class="fd-kpi"><small>Venituri încasate</small><strong id="fdIncome">—</strong></div>
  <div class="fd-kpi"><small>Cheltuieli achitate</small><strong id="fdPaid">—</strong></div>
  <div class="fd-kpi"><small>Facturi de achitat</small><strong id="fdUnpaid">—</strong></div>
 </div>
 <div class="fd-grid">
  <div class="fd-card"><h3>Activități rapide</h3><div class="fd-actions">
   <button type="button" data-fd-go="incomes">＋ Adaugă venit</button>
   <button type="button" data-fd-go="bills">＋ Adaugă cheltuială / factură</button>
   <button type="button" data-fd-go="accounts">Conturi și carduri</button>
   <button type="button" data-fd-go="report">Vezi rapoartele</button>
  </div></div>
  <div class="fd-card"><h3>Situația lunii</h3><div id="fdMonthSummary" class="fd-empty">Se încarcă situația lunii…</div><div class="fd-progress"><span id="fdSpendProgress" style="width:0%"></span></div><p class="fd-muted" id="fdSpendCaption">Cheltuieli achitate raportate la venituri.</p></div>
 </div>
 <div class="fd-grid" style="margin-top:13px">
  <div class="fd-card"><h3>Următoarele facturi</h3><div id="fdUpcoming" class="fd-empty">Se încarcă…</div></div>
  <div class="fd-card"><h3>Despre soldul disponibil</h3><p class="fd-muted" style="font-size:13px;line-height:1.6">Soldul disponibil include doar veniturile încasate și cheltuielile plătite. Facturile neachitate sunt afișate separat și nu reduc soldul până când nu sunt marcate ca plătite.</p><button id="fdRefresh" type="button">Actualizează situația</button></div>
 </div>
 <div class="fd-grid" style="margin-top:13px">
  <div class="fd-card"><h3>Evoluția cheltuielilor · ultimele 6 luni</h3><div id="fdTrend" class="fd-empty">Se încarcă evoluția…</div></div>
  <div class="fd-card"><h3>Cheltuieli pe categorii · luna curentă</h3><div id="fdCategories" class="fd-empty">Se încarcă categoriile…</div></div>
 </div>
</section>
<script id="family-dashboard-script">
(()=>{
 const $=id=>document.getElementById(id);
 const money=n=>new Intl.NumberFormat('ro-RO',{style:'currency',currency:'RON'}).format(Number(n||0));
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const now=new Date(),month=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
 let loading=false;
 function mount(){
  const nav=document.querySelector('.nav'),workspace=document.getElementById('workspace')||document.getElementById('app');
  if(!nav||!workspace||!$('panel-dashboard'))return;
  if(!document.querySelector('[data-tab="dashboard"]')){const b=document.createElement('button');b.type='button';b.dataset.tab='dashboard';b.textContent='Prezentare';nav.prepend(b);}
  const panel=$('panel-dashboard');if(panel.parentElement!==workspace)workspace.appendChild(panel);
  const tab=document.querySelector('[data-tab="dashboard"]');
  if(tab&&!tab.dataset.fdBound){tab.dataset.fdBound='1';tab.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();show();},{capture:true});}
  document.querySelectorAll('[data-fd-go]').forEach(b=>{if(!b.dataset.fdBound){b.dataset.fdBound='1';b.addEventListener('click',()=>{const t=document.querySelector('[data-tab="'+b.dataset.fdGo+'"]');t?.click();});}});
  $('fdRefresh')?.addEventListener('click',load);
  $('fdMonthLabel').textContent=new Intl.DateTimeFormat('ro-RO',{month:'long',year:'numeric'}).format(now);
 }
 function show(){
  document.querySelectorAll('#workspace .panel').forEach(p=>{p.hidden=true;p.style.removeProperty('display');});
  $('panel-dashboard').hidden=false;$('panel-dashboard').style.removeProperty('display');
  document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tab==='dashboard'));
  load();
 }
 async function load(){
  if(loading)return;loading=true;
  try{
   const db=window.__budgetDb||window.db;if(!db)throw new Error('Conexiunea la baza de date nu este disponibilă.');
   const start=month+'-01',p=month.split('-').map(Number),end=new Date(p[0],p[1],1).getFullYear()+'-'+String(new Date(p[0],p[1],1).getMonth()+1).padStart(2,'0')+'-01';
   const sixStart=new Date(now.getFullYear(),now.getMonth()-5,1);
   const sixStartKey=sixStart.getFullYear()+'-'+String(sixStart.getMonth()+1).padStart(2,'0')+'-01';
   const [tr,br]=await Promise.all([
    db.from('transactions').select('id,amount,transaction_type,transaction_date,description,category_id,external_reference').gte('transaction_date',sixStartKey).lt('transaction_date',end),
    db.from('bill_occurrences').select('id,recurring_bill_id,amount,due_date,status,paid_transaction_id,recurring_bills!inner(name)').eq('period_month',start).eq('is_deleted',false).order('due_date')
   ]);
   if(tr.error)throw tr.error;if(br.error)throw br.error;
   const allTx=tr.data||[],tx=allTx.filter(t=>String(t.transaction_date||'')>=start),bills=(br.data||[]).map(b=>({...b,name:b.recurring_bills?.name||'Obligație'})),unpaid=bills.filter(b=>b.status==='unpaid');
   const income=tx.filter(t=>t.transaction_type==='income').reduce((s,t)=>s+Number(t.amount||0),0);
   const paid=bills.filter(b=>b.status==='paid').reduce((s,b)=>s+Number(b.amount||0),0);
   const due=unpaid.reduce((s,b)=>s+Number(b.amount||0),0),available=income-paid;
   $('fdAvailable').textContent=money(available);$('fdIncome').textContent=money(income);$('fdPaid').textContent=money(paid);$('fdUnpaid').textContent=money(due);
   $('fdMonthSummary').innerHTML='<div class="fd-line"><span>Înregistrări de venit</span><strong>'+tx.filter(t=>t.transaction_type==='income').length+'</strong></div><div class="fd-line"><span>Plăți efectuate</span><strong>'+money(paid)+'</strong></div><div class="fd-line"><span>Obligații neachitate</span><strong>'+unpaid.length+' · '+money(due)+'</strong></div>';
   const ratio=income>0?Math.min(100,paid/income*100):0;$('fdSpendProgress').style.width=ratio+'%';$('fdSpendCaption').textContent=income>0?Math.round(ratio)+'% din veniturile încasate au fost cheltuite.':'Nu există venituri înregistrate în această lună.';
   $('fdUpcoming').innerHTML=unpaid.length?unpaid.sort((a,b)=>String(a.due_date).localeCompare(String(b.due_date))).slice(0,5).map(b=>'<div class="fd-line"><span>'+esc(b.name)+'<br><small class="fd-muted">'+esc(b.due_date||'Fără scadență')+'</small></span><strong>'+money(b.amount)+'</strong></div>').join(''):'<div class="fd-empty">Nu ai facturi neachitate în această lună.</div>';
   const months=Array.from({length:6},(_,i)=>{const d=new Date(now.getFullYear(),now.getMonth()-5+i,1);const key=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');const value=allTx.filter(t=>String(t.transaction_date||'').slice(0,7)===key&&t.transaction_type==='expense').reduce((s,t)=>s+Number(t.amount||0),0);return {label:d.toLocaleDateString('ro-RO',{month:'short'}),value};});
   const maxMonth=Math.max(1,...months.map(m=>m.value));
   $('fdTrend').innerHTML=months.map(m=>'<div class="fd-bar-row"><span>'+esc(m.label)+'</span><div class="fd-bar-track"><div class="fd-bar-fill" style="width:'+Math.round(m.value/maxMonth*100)+'%"></div></div><strong style="text-align:right">'+money(m.value)+'</strong></div>').join('');
   const categoryTotals={};
   tx.filter(t=>t.transaction_type==='expense').forEach(t=>{const key=t.category_id||'none';categoryTotals[key]=(categoryTotals[key]||0)+Number(t.amount||0);});
   const categoryList=Object.entries(categoryTotals).map(([id,value])=>({name:id==='none'?'Fără categorie':((window.categories||[]).find(x=>x.id===id)?.name||'Altele'),value})).sort((a,b)=>b.value-a.value).slice(0,6);
   const categoryMax=Math.max(1,...categoryList.map(x=>x.value));
   $('fdCategories').innerHTML=categoryList.length?categoryList.map(x=>'<div class="fd-cat-row"><div class="fd-cat-head"><span>'+esc(x.name)+'</span><strong>'+money(x.value)+'</strong></div><div class="fd-bar-track"><div class="fd-bar-fill" style="width:'+Math.round(x.value/categoryMax*100)+'%"></div></div></div>').join(''):'<div class="fd-empty">Nu există cheltuieli înregistrate în luna aceasta.</div>';
  }catch(e){$('fdMonthSummary').textContent='Nu am putut încărca situația: '+(e.message||e);$('fdUpcoming').textContent='Verifică conexiunea și încearcă din nou.';}
  finally{loading=false;}
 }
 document.addEventListener('DOMContentLoaded',()=>{mount();$('fdRefresh')?.addEventListener('click',load);});
 window.addEventListener('load',()=>{mount();});
 const obs=new MutationObserver(()=>{const app=$('app');if(app&&!app.hidden&&$('panel-dashboard')&&!window.__fdOpened){window.__fdOpened=true;setTimeout(show,250);}});
 document.addEventListener('DOMContentLoaded',()=>{const app=$('app');if(app){obs.observe(app,{attributes:true,attributeFilter:['hidden','style']});if(!app.hidden)setTimeout(show,300);}});
})();
</script>`;
html=html.replace('</body>',familyDashboard+'</body>');

html=html.replace('</body>',"<script id=\"legacy-gc-branding\">\n(()=>{function apply(){const host=document.querySelector('.brand')||document.querySelector('.top');if(!host||host.querySelector('.legacy-gc-logo'))return;const img=document.createElement('img');img.className='legacy-gc-logo';img.src='/monograma-gc.svg';img.alt='Sigla originală GC';img.decoding='async';host.prepend(img);}document.addEventListener('DOMContentLoaded',apply);window.addEventListener('load',apply);})();\n</script><style id=\"legacy-gc-branding-style\">.legacy-gc-logo{width:54px;height:62px;object-fit:contain;flex:0 0 auto;margin-right:12px}.brand .logo{display:none!important}.brand{gap:10px!important}@media(max-width:600px){.legacy-gc-logo{width:42px;height:49px;margin-right:8px}}</style>"+'</body>');

const mobileBillsLayoutFix='<style id="mobile-bills-layout-fix">@media(max-width:600px){#panel-bills .cols>.card:first-child{overflow:visible!important}#panel-bills .cols>.card:first-child>div[style*="overflow-x:auto"]{overflow:visible!important}#panel-bills table{width:100%!important;min-width:0!important;table-layout:fixed!important}#panel-bills table tbody tr{grid-template-columns:minmax(0,1fr) minmax(0,1fr)!important;gap:3px 8px!important;padding:12px 2px!important}#panel-bills table tbody td:nth-child(2){grid-column:1!important;grid-row:1!important;overflow-wrap:anywhere!important}#panel-bills table tbody td:nth-child(3){grid-column:2!important;grid-row:1!important;text-align:right!important}#panel-bills table tbody td:nth-child(4){grid-column:1/-1!important;grid-row:2!important;text-align:left!important;font-size:15px!important;font-weight:750!important;padding-top:4px!important}#panel-bills table tbody td:nth-child(6){grid-column:1/-1!important;grid-row:3!important;display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;align-items:stretch!important;justify-content:stretch!important;gap:6px!important;padding:7px 0 2px!important}#panel-bills table tbody td:nth-child(6) .pill{grid-column:1/-1!important;justify-self:start!important;width:max-content!important}#panel-bills table tbody td:nth-child(6) button{width:100%!important;max-width:100%!important;min-width:0!important;min-height:40px!important;margin:0!important;padding:7px 5px!important;white-space:normal!important;overflow-wrap:anywhere!important;font-size:12px!important;line-height:1.2!important;box-sizing:border-box!important}#panel-bills table tbody td.empty{grid-column:1/-1!important}}@media(max-width:380px){#panel-bills table tbody td:nth-child(6){grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:5px!important}#panel-bills table tbody td:nth-child(6) button{font-size:11px!important;padding:6px 3px!important}}@media(min-width:601px){#panel-bills table{min-width:0}}</style>';
if(!html.includes('id="mobile-bills-layout-fix"'))html=html.replace('</head>',mobileBillsLayoutFix+'</head>');

const bcrEditPatch = `
<script id="all-recurring-bills-edit">
(()=>{
 const css=document.createElement('style');css.textContent='.bill-edit-inline{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:6px}.bill-edit-inline input{width:105px;max-width:100%;padding:6px;border:1px solid var(--line);border-radius:7px;background:var(--card);color:var(--text)}.bill-edit-btn{display:inline-flex!important;align-items:center;justify-content:center;margin:3px 4px 3px 0;padding:7px 10px;min-height:36px;border-radius:8px;border:1px solid var(--line);background:var(--card);color:var(--text);cursor:pointer;font-weight:650;white-space:nowrap}';document.head.appendChild(css);
 let busy=false;
 async function attach(){
  const panel=document.getElementById('panel-bills');if(!panel||busy)return;busy=true;
  try{
   const client=window.__budgetDb||window.db;if(!client)return;
   const {data,error}=await client.from('recurring_bills').select('id,name,amount,due_day,category_id');
   if(error){console.warn('Nu pot încărca plățile recurente pentru editare',error);return;}
   const bills=data||[];
   const table=panel.querySelector('.cols>.card table');if(!table)return;
   const rows=table.querySelectorAll('tbody tr');const used=new Set();
   rows.forEach(tr=>{
    if(tr.querySelector('.bill-edit-btn'))return;
    const cells=[...tr.querySelectorAll('td')];if(cells.length<6)return;
    const name=(cells[1]?.innerText||'').trim();
    const category=(cells[0]?.innerText||'').trim();
    const amountText=(cells[3]?.innerText||'').replace(/[^0-9,.-]/g,'').replace(/\./g,'').replace(',','.');
    const amount=Number(amountText);
    if(!name||!Number.isFinite(amount))return;
    const categoryMap={'Rate și credite':'e881987e-2f8a-4a05-a121-954c20bb8948'};
    const candidates=bills.filter(b=>!used.has(b.id)&&String(b.name||'').trim().toLocaleLowerCase()===name.toLocaleLowerCase());
    const bill=candidates.find(b=>Math.abs(Number(b.amount||0)-amount)<0.01)||candidates[0];
    if(!bill)return;
    used.add(bill.id);
    const actionCell=cells[cells.length-1];if(!actionCell)return;
    const btn=document.createElement('button');btn.type='button';btn.className='bill-edit-btn';btn.textContent='Modifică';
    btn.addEventListener('click',()=>{
     if(tr.querySelector('.bill-edit-inline'))return;
     const editor=document.createElement('div');editor.className='bill-edit-inline';
     const nameWrap=document.createElement('label');nameWrap.className='bill-name-edit';nameWrap.textContent='Denumire';nameWrap.style.cssText='display:flex;flex-direction:column;gap:4px;min-width:190px;flex:1 1 190px;font-size:12px;font-weight:650;color:var(--text)';const nameInput=document.createElement('input');nameInput.type='text';nameInput.value=String(bill.name||'');nameInput.placeholder='Ex.: EON GAZ';nameInput.setAttribute('aria-label','Denumire cheltuială');nameInput.style.cssText='display:block!important;visibility:visible!important;opacity:1!important;width:100%!important;min-width:180px!important;max-width:100%!important;box-sizing:border-box!important';nameWrap.appendChild(nameInput);
     const amountInput=document.createElement('input');amountInput.type='number';amountInput.min='0.01';amountInput.step='0.01';amountInput.value=Number(bill.amount||0).toFixed(2);amountInput.setAttribute('aria-label','Sumă lei');
     const dayInput=document.createElement('input');dayInput.type='date';dayInput.setAttribute('aria-label','Data scadenței');dayInput.style.width='155px';
     const monthPicker=panel.querySelector('input[type="month"]');
     const selectedMonth=(monthPicker?.value||new Date().toISOString().slice(0,7));
     const storedDate=String(bill.due_date||'');const storedDay=storedDate.slice(0,7)===selectedMonth?Number(storedDate.slice(8,10)):Number(bill.due_day||15);const initialDay=Math.min(storedDay||15,new Date(Number(selectedMonth.slice(0,4)),Number(selectedMonth.slice(5,7)),0).getDate());
     dayInput.value=selectedMonth+'-'+String(initialDay).padStart(2,'0');
     const save=document.createElement('button');save.type='button';save.textContent='Salvează';save.className='bill-edit-btn';
     const cancel=document.createElement('button');cancel.type='button';cancel.textContent='Anulează';cancel.className='bill-edit-btn';
     save.addEventListener('click',async()=>{
      const value=Number(amountInput.value),dueDate=dayInput.value,newName=nameInput.value.trim();
      const due=dueDate?Number(dueDate.slice(8,10)):NaN;
      if(!newName||newName.length>120||!Number.isFinite(value)||value<=0||!dueDate||!Number.isInteger(due)||due<1||due>31){msg('Verifică denumirea, suma și data scadenței.',true);return;}
      save.disabled=true;save.textContent='Salvez…';
      try{
       const activeClient=window.__budgetDb||window.db;
       if(!activeClient)throw new Error('Conexiunea la baza de date nu este disponibilă. Reîncarcă pagina și încearcă din nou.');
       const {data:sessionData,error:sessionError}=await activeClient.auth.getSession();
       if(sessionError)throw sessionError;
       if(!sessionData?.session)throw new Error('Sesiunea a expirat. Autentifică-te din nou.');
       let updatedCount=0;
       const rename=await activeClient.from('recurring_bills').update({name:newName}).eq('id',bill.id).select('id,name').single();
       if(rename.error)throw rename.error;
       if(!rename.data||rename.data.name!==newName)throw new Error('Baza de date nu a confirmat noua denumire.');
       // Încercăm întâi funcția RPC securizată.
       const rpc=await activeClient.rpc('save_recurring_bill_schedule',{p_bill_id:bill.id,p_amount:value,p_due_date:dueDate});
       if(!rpc.error&&rpc.data?.ok===true)updatedCount=Number(rpc.data.updated_occurrences||0);
       // Confirmăm citind din nou rândul principal; dacă RPC nu a persistat,
       // folosim actualizarea directă și verificăm fiecare operație.
       let checkResult=await activeClient.from('recurring_bills').select('amount,due_date,due_day').eq('id',bill.id).single();
       if(checkResult.error)throw checkResult.error;
       if(!checkResult.data||Number(checkResult.data.amount)!==value||Number(checkResult.data.due_day)!==due||String(checkResult.data.due_date)!==dueDate){
        const master=await activeClient.from('recurring_bills').update({amount:value,due_date:dueDate,due_day:due}).eq('id',bill.id).select('id').single();
        if(master.error)throw master.error;
        const {data:occRows,error:occReadError}=await activeClient.from('bill_occurrences').select('id,period_month').eq('recurring_bill_id',bill.id).eq('status','unpaid');
        if(occReadError)throw occReadError;
        for(const occ of (occRows||[])){
         const d=new Date(String(occ.period_month).slice(0,10)+'T00:00:00');
         const last=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();
         const date=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(Math.min(due,last)).padStart(2,'0');
         const upd=await activeClient.from('bill_occurrences').update({amount:value,due_date:date}).eq('id',occ.id).select('id').single();
         if(upd.error)throw upd.error;
         updatedCount++;
        }
        checkResult=await activeClient.from('recurring_bills').select('amount,due_day').eq('id',bill.id).single();
        if(checkResult.error)throw checkResult.error;
       }
       if(!checkResult.data||Number(checkResult.data.amount)!==value||Number(checkResult.data.due_day)!==due)throw new Error('Baza de date nu confirmă noua sumă și scadență.');
       // Dacă factura este deja achitată, sincronizăm și tranzacția care intră în totalurile bugetului.
       const paidBill=await activeClient.from('recurring_bills').select('status,paid_transaction_id').eq('id',bill.id).single();
       if(paidBill.error)throw paidBill.error;
       if(paidBill.data?.status==='paid'&&paidBill.data?.paid_transaction_id){
        const paidTx=await activeClient.from('transactions').update({amount:value}).eq('id',paidBill.data.paid_transaction_id).select('id,amount').single();
        if(paidTx.error)throw paidTx.error;
        if(!paidTx.data||Number(paidTx.data.amount)!==value)throw new Error('Factura a fost modificată, dar plata asociată nu a putut fi sincronizată.');
       }
       bill.amount=value;bill.due_day=due;
       save.textContent='Salvat ✓';save.disabled=true;
       const note=document.createElement('span');bill.name=newName;note.textContent='Denumirea, suma și scadența au fost actualizate. '+updatedCount+' scadențe neachitate actualizate.';note.style.color='var(--success,#16845b)';editor.appendChild(note);
       setTimeout(()=>window.location.reload(),1000);
      }catch(err){
       console.error('Eroare la salvarea plății:',err);
       let note=editor.querySelector('.bill-edit-error');if(!note){note=document.createElement('span');note.className='bill-edit-error';note.style.color='#b42318';editor.appendChild(note);}
       note.textContent='Nu s-a salvat: '+(err?.message||String(err));
       save.disabled=false;save.textContent='Salvează';
      }
     });
     cancel.addEventListener('click',()=>editor.remove());
     editor.append(nameWrap,amountInput,dayInput,save,cancel);actionCell.appendChild(editor);
    });
    actionCell.appendChild(btn);
    if(!actionCell.querySelector('.bill-delete-occurrence-btn')){
     const del=document.createElement('button');del.type='button';del.className='bill-edit-btn bill-delete-occurrence-btn';del.textContent='Șterge luna';del.style.cssText='color:#b42318;border-color:#f3c1bd;background:#fff1f0';
     del.addEventListener('click',async()=>{
      const monthPicker=panel.querySelector('input[type="month"]');
      const month=monthPicker?.value||new Date().toISOString().slice(0,7);
      if(!confirm('Ștergi doar plata neachitată '+name+' din luna '+month+'? Plata recurentă și celelalte luni rămân păstrate.'))return;
      del.disabled=true;del.textContent='Se șterge…';
      try{
       const activeClient=window.__budgetDb||window.db;
       if(!activeClient)throw new Error('Conexiunea la baza de date nu este disponibilă.');
       const {data:occ,error:readError}=await activeClient.from('bill_occurrences').select('id').eq('recurring_bill_id',bill.id).eq('period_month',month+'-01').eq('status','unpaid').limit(1).maybeSingle();
       if(readError)throw readError;
       if(!occ?.id)throw new Error('Nu am găsit o plată neachitată pentru această lună. Verifică secțiunea Plăți lunare.');
       const {error:deleteError}=await activeClient.from('bill_occurrences').delete().eq('id',occ.id).eq('status','unpaid');
       if(deleteError)throw deleteError;
       del.textContent='Ștearsă ✓';del.disabled=true;
       setTimeout(()=>window.location.reload(),500);
      }catch(err){
       console.error('Eroare la ștergerea plății lunare:',err);
       msg('Nu am putut șterge plata: '+(err?.message||String(err)),true);
       del.disabled=false;del.textContent='Șterge luna';
      }
     });
     actionCell.appendChild(del);
    }
   });
  }finally{busy=false;}
 }
 document.addEventListener('DOMContentLoaded',()=>{setTimeout(attach,500);const panel=document.getElementById('panel-bills');if(panel)new MutationObserver(()=>setTimeout(attach,150)).observe(panel,{childList:true,subtree:true});});
 window.addEventListener('load',()=>setTimeout(attach,800));
})();
</script>`;
html=html.replace('</body>',bcrEditPatch+'</body>');


const monthlyOccurrencesUI = `
<script id="monthly-occurrences-ui">
(()=>{
 const css=document.createElement('style');css.textContent='#panel-bills .cols{display:grid!important;grid-template-columns:minmax(0,1fr)!important;align-items:start!important;gap:16px!important}#panel-bills .cols>.card{align-self:start!important;height:auto!important;min-height:0!important;width:100%!important;max-width:none!important;box-sizing:border-box!important}#panel-bills .cols>.card:first-child{min-height:0!important}#panel-bills .cols .plan-form{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:12px!important;align-items:end!important}#panel-bills .cols .plan-form .field{min-width:0!important}#panel-bills .cols .plan-form input,#panel-bills .cols .plan-form select{width:100%!important;box-sizing:border-box!important}#panel-bills .cols .plan-form button{align-self:end!important;min-height:42px!important}@media(max-width:700px){#panel-bills .cols .plan-form{grid-template-columns:minmax(0,1fr)!important}}#monthlyOccurrenceCard{margin-top:12px}#monthlyOccurrenceCard table{width:100%;border-collapse:collapse}#monthlyOccurrenceCard th,#monthlyOccurrenceCard td{padding:9px 7px;border-bottom:1px solid var(--line);text-align:left}#monthlyOccurrenceCard input{max-width:180px;padding:7px;border:1px solid var(--line);border-radius:8px;background:var(--card);color:var(--text)}#monthlyOccurrenceCard button{padding:7px 10px;margin:2px}.mo-actions{white-space:nowrap}@media(max-width:650px){#monthlyOccurrenceCard .mo-wrap{overflow:visible}#monthlyOccurrenceCard table{min-width:0;width:100%;display:block}#monthlyOccurrenceCard thead{display:none}#monthlyOccurrenceCard tbody{display:block;width:100%}#monthlyOccurrenceCard tr[data-id]{display:grid;grid-template-columns:1fr 1fr;gap:4px 10px;padding:10px 0;border-bottom:1px solid var(--line)}#monthlyOccurrenceCard tr[data-id] td{display:block;padding:4px 2px;border:0;min-width:0}#monthlyOccurrenceCard tr[data-id] td:first-child,#monthlyOccurrenceCard tr[data-id] td:last-child{grid-column:1/-1}#monthlyOccurrenceCard tr[data-id] td:nth-child(2):before{content:"Scadență: ";font-weight:600}#monthlyOccurrenceCard tr[data-id] td:nth-child(3):before{content:"Sumă: ";font-weight:600}#monthlyOccurrenceCard tr[data-id] td:nth-child(4):before{content:"Stare: ";font-weight:600}#monthlyOccurrenceCard .mo-actions{display:flex;flex-wrap:wrap;white-space:normal}#monthlyOccurrenceCard .mo-actions button{min-height:38px;display:inline-flex;align-items:center;justify-content:center}#monthlyOccurrenceCard .mo-actions .mo-edit{display:inline-flex!important}}#panel-bills .cols>.card:first-child table{display:none!important}';document.head.appendChild(css);
 const months=['Ianuarie','Februarie','Martie','Aprilie','Mai','Iunie','Iulie','August','Septembrie','Octombrie','Noiembrie','Decembrie'];
 const monthInput=()=>document.querySelector('#panel-bills input[type="month"]');
 let selected=(()=>{const v=monthInput()?.value;if(v&&/^\\d{4}-\\d{2}$/.test(v))return v+'-01';const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-01';})();
 const money=n=>new Intl.NumberFormat('ro-RO',{minimumFractionDigits:2,maximumFractionDigits:2}).format(Number(n||0))+' lei';
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function mount(){
  const panel=document.getElementById('panel-bills');if(!panel)return;
  let card=document.getElementById('monthlyOccurrenceCard');if(!card){card=document.createElement('section');card.id='monthlyOccurrenceCard';card.className='card';card.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap"><div><h3 style="margin:0">Plăți lunare</h3><p class="subtle">Alege luna pentru a vedea toate facturile și ratele. Modificările sunt independente pentru fiecare lună.</p></div><select id="moMonth">'+Array.from({length:Math.max(10,new Date().getFullYear()-2026+6)},(_,i)=>2026+i).map(y=>'<optgroup label="'+y+'">'+months.map((m,i)=>'<option value="'+y+'-'+String(i+1).padStart(2,'0')+'-01">'+m+' '+y+'</option>').join('')+'</optgroup>').join('')+'</select></div><p id="moTotal" class="subtle"></p><div class="mo-wrap"><table><thead><tr><th>Plată</th><th>Scadență</th><th>Sumă plătită</th><th>Data plății</th><th>Stare</th><th>Acțiune</th></tr></thead><tbody id="moRows"><tr><td colspan="6">Se încarcă…</td></tr></tbody></table></div>';const main=panel.querySelector('.cols');if(main)main.insertAdjacentElement('afterend',card);else panel.appendChild(card);}
  const sel=document.getElementById('moMonth');if(!sel.dataset.bound){sel.value=selected;sel.hidden=true;sel.addEventListener('change',()=>{selected=sel.value;load();});sel.dataset.bound='1';}
  const picker=monthInput();if(picker&&!picker.dataset.moBound){picker.dataset.moBound='1';picker.addEventListener('change',()=>{selected=picker.value+'-01';sel.value=selected;load();});}
  if(picker?.value){selected=picker.value+'-01';sel.value=selected;}
  load();
 }
 async function load(){
  const body=document.getElementById('moRows');if(!body)return;body.innerHTML='<tr><td colspan="6">Se încarcă…</td></tr>';
  let client=window.__budgetDb||window.db;if(!client){body.innerHTML='<tr><td colspan="5">Se așteaptă autentificarea. Deschide fila Facturi și rate după conectare.</td></tr>';return;}
  const {data:{user},error:userError}=await client.auth.getUser();if(userError||!user){body.innerHTML='<tr><td colspan="5">Sesiunea a expirat. Autentifică-te din nou.</td></tr>';return;}
  const {data:member,error:memberError}=await client.from('household_members').select('household_id').eq('user_id',user.id).limit(1).single();if(memberError||!member){body.innerHTML='<tr><td colspan="5">Nu am găsit bugetul familiei pentru acest cont.</td></tr>';return;}
  const {data:generated,error:generateError}=await client.rpc('ensure_bill_occurrences',{p_household_id:member.household_id,p_period_month:selected});if(generateError){body.innerHTML='<tr><td colspan="5">Nu am putut pregăti plățile lunii: '+esc(generateError.message)+'</td></tr>';return;}
  const {data,error}=await client.from('bill_occurrences').select('id,recurring_bill_id,due_date,amount,status,paid_at,recurring_bills(name)').eq('period_month',selected).eq('is_deleted',false).order('due_date');
  if(error){body.innerHTML='<tr><td colspan="6">Eroare: '+esc(error.message)+'</td></tr>';return;}
  const rows=data||[],total=rows.reduce((s,r)=>s+Number(r.amount||0),0);
  document.getElementById('moTotal').textContent=rows.length+' plăți · Total '+money(total)+' · '+rows.filter(r=>r.status==='unpaid').length+' de achitat';
  body.innerHTML=rows.map(r=>'<tr data-id="'+r.id+'" data-bill-id="'+r.recurring_bill_id+'"><td><strong class="mo-name-label">'+esc(r.recurring_bills?.name||'Plată')+'</strong><input class="mo-name" type="text" value="'+esc(r.recurring_bills?.name||'Plată')+'" hidden></td><td><span class="mo-date-label">'+esc(r.due_date)+'</span><input class="mo-date" type="date" value="'+esc(r.due_date)+'" hidden></td><td><span class="mo-amount-label">'+money(r.amount)+'</span><input class="mo-amount" type="number" min="0" step="0.01" value="'+Number(r.amount).toFixed(2)+'" hidden></td><td><span class="mo-paid-label">'+(r.paid_at?esc(String(r.paid_at).slice(0,10)):'—')+'</span><input class="mo-paid" type="date" value="'+(r.paid_at?esc(String(r.paid_at).slice(0,10)):'')+'" hidden></td><td><span class="mo-status-label">'+(r.status==='paid'?'Achitat':'De plată')+'</span><select class="mo-status" hidden><option value="unpaid" '+(r.status==='unpaid'?'selected':'')+'>Neplătit</option><option value="paid" '+(r.status==='paid'?'selected':'')+'>Plătit</option></select></td><td class="mo-actions"><button class="mo-edit" type="button">Modifică</button><button class="mo-save" type="button" hidden>Salvează</button><button class="mo-cancel" type="button" hidden>Anulează</button><button class="mo-delete" type="button" style="background:#fff1f0;color:#b42318;border:1px solid #f3c1bd">Șterge</button></td></tr>').join('')||'<tr><td colspan="6">Nu există plăți pentru luna selectată.</td></tr>';
  body.querySelectorAll('tr[data-id]').forEach(tr=>{
   tr.querySelector('.mo-edit').onclick=()=>{tr.querySelectorAll('.mo-name,.mo-date,.mo-amount,.mo-paid,.mo-status').forEach(x=>x.hidden=false);tr.querySelectorAll('.mo-name-label,.mo-date-label,.mo-amount-label,.mo-paid-label,.mo-status-label,.mo-edit').forEach(x=>x.hidden=true);tr.querySelector('.mo-save').hidden=false;tr.querySelector('.mo-cancel').hidden=false;};
   tr.querySelector('.mo-cancel').onclick=load;
   tr.querySelector('.mo-delete').onclick=async()=>{
    const name=tr.querySelector('td strong')?.textContent||'această plată';
    if(!confirm('Ștergi definitiv înregistrarea „'+name+'” numai din luna selectată? Recurența și celelalte luni rămân neschimbate.'))return;
    const client=window.__budgetDb||window.db;
    const btn=tr.querySelector('.mo-delete');btn.disabled=true;btn.textContent='Se șterge…';
    try{
     const result=await client.from('bill_occurrences').update({is_deleted:true}).eq('id',tr.dataset.id).eq('period_month',selected).eq('is_deleted',false).select('id').maybeSingle();
     if(result.error)throw result.error;
     if(!result.data?.id)throw new Error('Înregistrarea nu a fost găsită sau nu ai permisiunea să o ștergi. Reîncarcă pagina și verifică dacă plata mai apare.');
     tr.remove();
     const remaining=[...document.querySelectorAll('#moRows tr[data-id]')];
     const total=remaining.reduce((sum,row)=>sum+Number((row.querySelector('.mo-amount-label')?.textContent||'0').replace(/[^0-9,.-]/g,'').replace(/\\./g,'').replace(',','.')),0);
     const unpaid=remaining.filter(row=>row.querySelector('td:nth-child(5)')?.textContent.trim()==='De plată').length;
     const totalLabel=document.getElementById('moTotal');if(totalLabel)totalLabel.textContent=remaining.length+' plăți · Total '+money(total)+' · '+unpaid+' de achitat';
     msg('Plata a fost ștearsă din baza de date și lista lunii a fost actualizată.');
    }catch(err){
     console.error('Ștergerea plății a eșuat:',err);
     btn.disabled=false;btn.textContent='Șterge';
     msg('Nu s-a putut șterge plata: '+(err?.message||String(err)),true);
    }
   };
   const stop=document.createElement('button');stop.type='button';stop.className='mo-stop';stop.textContent='Oprește recurența';stop.style.cssText='background:#fff1f0;color:#b42318;border:1px solid #f3c1bd';tr.querySelector('.mo-actions').appendChild(stop);stop.onclick=async()=>{const name=tr.querySelector('.mo-name-label')?.textContent||'această cheltuială';if(!confirm('Oprești „'+name+'” pentru lunile viitoare? Istoricul plăților și lunile deja înregistrate vor fi păstrate.'))return;stop.disabled=true;const client=window.__budgetDb||window.db;const {error}=await client.from('recurring_bills').update({is_active:false}).eq('id',tr.dataset.billId).select('id').single();if(error){stop.disabled=false;msg('Nu am putut opri recurența: '+error.message,true);return;}msg('Recurența a fost oprită. Istoricul a fost păstrat.');await load();};
   tr.querySelector('.mo-save').onclick=async()=>{const name=tr.querySelector('.mo-name-label').textContent.trim(),amount=Number(tr.querySelector('.mo-amount').value),due_date=tr.querySelector('.mo-date').value,paidDate=tr.querySelector('.mo-paid').value,status=tr.querySelector('.mo-status').value;if(!name||!Number.isFinite(amount)||amount<0||!due_date){msg('Verifică suma și scadența.',true);return;}const client=window.__budgetDb||window.db,saveBtn=tr.querySelector('.mo-save');saveBtn.disabled=true;saveBtn.textContent='Salvez…';try{const {data:occUpdate,error}=await client.from('bill_occurrences').update({amount,due_date,paid_at:status==='paid'?(paidDate||new Date().toISOString().slice(0,10))+'T12:00:00Z':null,status}).eq('id',tr.dataset.id).eq('period_month',selected).select('id').single();if(error)throw error;if(!occUpdate)throw new Error('Plata lunii nu a fost confirmată în baza de date.');tr.querySelector('.mo-amount-label').textContent=money(amount);tr.querySelector('.mo-date-label').textContent=due_date;tr.querySelector('.mo-paid-label').textContent=status==='paid'?(paidDate||new Date().toISOString().slice(0,10)):'—';tr.querySelector('.mo-status-label').textContent=status==='paid'?'Achitat':'De plată';tr.querySelectorAll('.mo-name,.mo-date,.mo-amount,.mo-paid,.mo-status').forEach(x=>x.hidden=true);tr.querySelectorAll('.mo-name-label,.mo-date-label,.mo-amount-label,.mo-paid-label,.mo-status-label').forEach(x=>x.hidden=false);tr.querySelector('.mo-edit').hidden=false;tr.querySelector('.mo-save').hidden=true;tr.querySelector('.mo-cancel').hidden=true;saveBtn.textContent='Salvat ✓';msg('Modificarea s-a salvat numai pentru luna selectată. Recurența și celelalte luni au rămas neschimbate.');const total=[...document.querySelectorAll('#moRows .mo-amount-label')].reduce((sum,el)=>sum+Number((el.textContent||'0').replace(/[^0-9,.-]/g,'').replace(/\\./g,'').replace(',','.')),0);const unpaid=[...document.querySelectorAll('#moRows tr[data-id] td:nth-child(5)')].filter(el=>el.textContent.trim()==='De plată').length;const totalLabel=document.getElementById('moTotal');if(totalLabel)totalLabel.textContent=document.querySelectorAll('#moRows tr[data-id]').length+' plăți · Total '+money(total)+' · '+unpaid+' de achitat';}catch(err){console.error('Salvarea plății lunare a eșuat:',err);msg('Nu s-a salvat: '+(err?.message||String(err)),true);saveBtn.disabled=false;saveBtn.textContent='Salvează';}};
  });
 }
 const startMount=()=>{setTimeout(mount,0);setTimeout(mount,400);};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',startMount,{once:true});else startMount();
 window.addEventListener('load',startMount,{once:true});
 document.addEventListener('click',e=>{if(e.target.closest('[data-tab="bills"]'))setTimeout(()=>{mount();load();},180);});
 document.addEventListener('change',e=>{if(e.target.matches('#panel-bills input[type="month"]')){selected=e.target.value+'-01';const s=document.getElementById('moMonth');if(s)s.value=selected;load();}});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)setTimeout(()=>{mount();load();},200);});
 const observer=new MutationObserver(()=>{const panel=document.getElementById('panel-bills');if(panel&&!document.getElementById('monthlyOccurrenceCard'))mount();});
 observer.observe(document.documentElement,{childList:true,subtree:true});
})();
</script>`;
html=html.replace('</body>',monthlyOccurrencesUI+'</body>');

html=html.replace('</body>',"\n<style id=\"monthly-report-style\">#panel-report{padding:16px!important}#panel-report .mr-head,#panel-report .mr-controls{display:flex;gap:10px;align-items:center;flex-wrap:wrap;justify-content:space-between}#panel-report input,#panel-report select,#panel-report button{padding:9px;border:1px solid var(--line);border-radius:9px;background:var(--card);color:var(--text)}#panel-report .mr-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:14px 0}#panel-report .mr-card,#panel-report .mr-list,#panel-report .mr-available{border:1px solid var(--line);border-radius:12px;padding:14px;background:var(--card)}#panel-report .mr-card small{display:block;color:var(--muted)}#panel-report .mr-card strong{font-size:24px}#panel-report .mr-available strong{display:block;font-size:32px;margin:6px 0}#panel-report .mr-columns{display:grid;grid-template-columns:1fr 1fr;gap:10px}#panel-report .mr-row{display:flex;justify-content:space-between;gap:8px;padding:8px 0;border-bottom:1px solid var(--line)}#panel-report .mr-muted{color:var(--muted);font-size:13px}#panel-report .mr-table{width:100%;border-collapse:collapse;margin-top:12px}#panel-report .mr-table td,#panel-report .mr-table th{padding:8px;border-bottom:1px solid var(--line);text-align:right}#panel-report .mr-table td:first-child,#panel-report .mr-table th:first-child{text-align:left}@media(max-width:620px){#panel-report .mr-columns{grid-template-columns:1fr}}@media print{body *{visibility:hidden!important}#panel-report,#panel-report *{visibility:visible!important}#panel-report{position:absolute;top:0;left:0;width:100%;background:white!important;color:black!important}#panel-report button{display:none!important}}</style>\n<section id=\"panel-report\" class=\"panel\" hidden>\n<div class=\"mr-head\"><div><h2>Rapoarte venituri și cheltuieli</h2><p class=\"mr-muted\">Verifică fiecare sumă și alege perioada.</p></div><div class=\"mr-controls\"><select id=\"mrPeriod\"><option value=\"month\">Lunar</option><option value=\"year\">Anual</option></select><label id=\"mrMonthLabel\">Luna</label><input id=\"mrMonth\" type=\"month\"><label id=\"mrYearLabel\" hidden>An</label><input id=\"mrYear\" type=\"number\" min=\"2020\" max=\"2100\" hidden><button id=\"mrRefresh\">Actualizează</button><button id=\"mrPrint\">Tipărește</button></div></div>\n<div id=\"mrStatus\" class=\"mr-muted\">Se încarcă…</div>\n<div class=\"mr-grid\"><div class=\"mr-card\"><small>Venituri încasate</small><strong id=\"mrIncome\">—</strong></div><div class=\"mr-card\"><small>Cheltuieli achitate</small><strong id=\"mrPaid\">—</strong></div><div class=\"mr-card\"><small>Obligații neachitate</small><strong id=\"mrUnpaid\">—</strong></div><div class=\"mr-card\"><small>Total cheltuieli</small><strong id=\"mrOutflow\">—</strong></div></div>\n<div class=\"mr-available\"><small>DISPONIBIL (încasări minus plăți efectuate)</small><strong id=\"mrAvailable\">—</strong><p class=\"mr-muted\">Obligațiile nebifate ca plătite nu reduc disponibilul.</p></div>\n<div id=\"mrAnnualWrap\" hidden><h3>Defalcare lunară</h3><div id=\"mrAnnualRows\"></div></div>\n<div class=\"mr-columns\" id=\"mrDetails\"><div class=\"mr-list\"><h4>Plăți efectuate</h4><div id=\"mrExpenses\"></div></div><div class=\"mr-list\"><h4>Obligații neachitate</h4><div id=\"mrObligations\"></div></div></div>\n<p class=\"mr-muted\">În raport, tranzacțiile care corespund unei facturi încă neachitate sunt excluse din plățile efective, pentru a nu dubla sumele.</p>\n</section>\n<script id=\"monthly-report-script\">\n(()=>{\nconst $=id=>document.getElementById(id),money=n=>new Intl.NumberFormat('ro-RO',{style:'currency',currency:'RON'}).format(Number(n||0)),esc=s=>String(s??'').replace(/[&<>\"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',\"'\":'&#39;'}[c]));\nconst now=new Date(),mv=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0'),names=['Ianuarie','Februarie','Martie','Aprilie','Mai','Iunie','Iulie','August','Septembrie','Octombrie','Noiembrie','Decembrie'];let busy=false;\nfunction setup(){const nav=document.querySelector('.nav')||document.querySelector('[data-tab=\"bills\"]')?.parentElement;if(nav&&!document.querySelector('[data-tab=\"report\"]')){let b=document.createElement('button');b.type='button';b.dataset.tab='report';b.textContent='Rapoarte';nav.appendChild(b);}const w=document.getElementById('workspace')||document.getElementById('app');if(w&&$('panel-report').parentElement!==w)w.appendChild($('panel-report'));$('mrMonth').value=$('mrMonth').value||mv(now);$('mrYear').value=$('mrYear').value||now.getFullYear();$('mrPeriod').onchange=()=>{let y=$('mrPeriod').value==='year';$('mrMonth').hidden=y;$('mrMonthLabel').hidden=y;$('mrYear').hidden=!y;$('mrYearLabel').hidden=!y;load();};$('mrMonth').onchange=load;$('mrYear').onchange=load;$('mrRefresh').onclick=load;$('mrPrint').onclick=()=>window.print();let b=document.querySelector('[data-tab=\"report\"]');if(b&&!b.dataset.bound){b.dataset.bound='1';b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();show();},{capture:true});}document.addEventListener('click',e=>{let o=e.target.closest('[data-tab]');if(o&&o.dataset.tab!=='report'){$('panel-report').hidden=true;$('panel-report').style.removeProperty('display');}},true);}\nfunction show(){document.querySelectorAll('#workspace .panel').forEach(p=>{p.hidden=true;p.style.removeProperty('display');});$('panel-report').hidden=false;$('panel-report').style.removeProperty('display');document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tab==='report'));load();}\nfunction calc(tx,bills){let unpaid=bills.filter(b=>b.status==='unpaid'),paidBills=bills.filter(b=>b.status==='paid');let incomes=tx.filter(t=>t.transaction_type==='income');let expenses=paidBills.map(b=>({transaction_date:b.due_date,description:b.name,amount:b.amount}));let income=incomes.reduce((s,t)=>s+Number(t.amount||0),0),paid=paidBills.reduce((s,b)=>s+Number(b.amount||0),0),unpaidTotal=unpaid.reduce((s,b)=>s+Number(b.amount||0),0);return {incomes,expenses,unpaid,income,paid,unpaidTotal,available:income-paid-unpaidTotal,total:paid+unpaidTotal};}\nfunction rows(list,paid){return list.length?list.map(x=>'<div class=\"mr-row\"><span>'+esc(paid?(x.transaction_date+' · '+x.description):(x.due_date+' · '+x.name))+'</span><strong>'+money(x.amount)+'</strong></div>').join(''):'Nu există înregistrări.';}\nasync function load(){if(busy)return;busy=true;$('mrStatus').textContent='Se verifică înregistrările…';try{let db=window.__budgetDb||window.db;if(!db)throw Error('Conexiunea la baza de date nu este disponibilă.');let annual=$('mrPeriod').value==='year',year=Number($('mrYear').value||now.getFullYear()),month=$('mrMonth').value||mv(now),start=annual?year+'-01-01':month+'-01',end=annual?(year+1)+'-01-01':(()=>{let p=month.split('-').map(Number);return mv(new Date(p[0],p[1],1))+'-01';})();let [tr,br]=await Promise.all([db.from('transactions').select('id,amount,transaction_type,transaction_date,description,source,external_reference').gte('transaction_date',start).lt('transaction_date',end),db.from('bill_occurrences').select('id,recurring_bill_id,amount,due_date,status,paid_transaction_id,recurring_bills!inner(name)').gte('period_month',start).lt('period_month',end).eq('is_deleted',false).order('due_date')]);if(tr.error)throw tr.error;if(br.error)throw br.error;let tx=tr.data||[],bills=(br.data||[]).map(b=>({...b,name:b.recurring_bills?.name||'Obligație'})),a=calc(tx,bills);if(!annual){let k=month; a=calc(tx.filter(t=>String(t.transaction_date).slice(0,7)===k),bills.filter(b=>String(b.due_date).slice(0,7)===k));$('mrExpenses').innerHTML=rows(a.expenses,true);$('mrObligations').innerHTML=rows(a.unpaid,false);} $('mrIncome').textContent=money(a.income);$('mrPaid').textContent=money(a.paid);$('mrUnpaid').textContent=money(a.unpaidTotal);$('mrOutflow').textContent=money(a.total);$('mrAvailable').textContent=money(a.available);$('mrAnnualWrap').hidden=!annual;$('mrDetails').hidden=annual;if(annual){let months=Array.from({length:12},(_,i)=>{let k=year+'-'+String(i+1).padStart(2,'0');return {name:names[i],...calc(tx.filter(t=>String(t.transaction_date).slice(0,7)===k),bills.filter(b=>String(b.due_date).slice(0,7)===k))};});$('mrAnnualRows').innerHTML='<table class=\"mr-table\"><thead><tr><th>Luna</th><th>Încasări</th><th>Achitat</th><th>Neachitat</th><th>Disponibil</th></tr></thead><tbody>'+months.map(m=>'<tr><td>'+m.name+'</td><td>'+money(m.income)+'</td><td>'+money(m.paid)+'</td><td>'+money(m.unpaidTotal)+'</td><td>'+money(m.available)+'</td></tr>').join('')+'<tr><th>TOTAL</th><th>'+money(a.income)+'</th><th>'+money(a.paid)+'</th><th>'+money(a.unpaidTotal)+'</th><th>'+money(a.available)+'</th></tr></tbody></table>';$('mrStatus').textContent='Raport anual '+year+' · defalcare pe toate cele 12 luni.';}else{$('mrStatus').textContent='Raport '+month+' · '+a.incomes.length+' încasări, '+a.expenses.length+' plăți efective, '+a.unpaid.length+' obligații neachitate.';}}catch(e){$('mrStatus').textContent='Eroare la raport: '+(e.message||e);}finally{busy=false;}}\ndocument.addEventListener('DOMContentLoaded',setup);window.addEventListener('load',setup);\n})();\n</script>"+'</body>');
const out=path.join(__dirname,'dist');fs.mkdirSync(out,{recursive:true});
const familyUi = `
<style id="family-members-style">
#panel-family{padding:16px!important}#panel-family .fm-card{background:#fff;border:1px solid #dce5ef;border-radius:14px;padding:16px;margin:12px 0;box-shadow:0 5px 18px rgba(20,50,80,.06)}#panel-family input,#panel-family button{font:inherit;border-radius:10px;padding:11px;border:1px solid #cbd7e4}#panel-family input{width:100%;box-sizing:border-box}#panel-family button{background:#123b66;color:#fff;border:0;font-weight:650;cursor:pointer}#panel-family button:disabled{opacity:.55}#panel-family .fm-muted{color:#64748b;font-size:13px}#panel-family .fm-member{display:flex;justify-content:space-between;gap:12px;padding:12px 0;border-bottom:1px solid #e7edf4}#panel-family .fm-token{overflow-wrap:anywhere;font-family:monospace;font-size:12px}
</style>
<section id="panel-family" class="panel" hidden>
 <div><h2>Membrii familiei</h2><p class="fm-muted">Fiecare membru folosește propriul cont. Înregistrările și rapoartele rămân într-un singur buget comun.</p></div>
 <div class="fm-card"><h3>Familia ta</h3><div id="fmHousehold" class="fm-muted">Se încarcă…</div></div>
 <div class="fm-card" id="fmInviteCard"><h3>Invită un membru</h3><p class="fm-muted">Introdu adresa de e-mail pe care persoana o va folosi la crearea contului.</p><form id="fmInviteForm"><label for="fmEmail">Adresă de e-mail</label><input id="fmEmail" type="email" placeholder="nume@exemplu.ro" required><p style="margin:12px 0 0"><button id="fmInviteBtn" type="submit">Generează invitația</button></p></form><div id="fmInviteResult" aria-live="polite"></div></div>
 <div class="fm-card"><h3>Membrii gospodăriei</h3><div id="fmMembers" class="fm-muted">Se încarcă…</div></div>
 <div class="fm-card"><h3>Cum intră un membru?</h3><ol><li>Primește linkul de invitație.</li><li>Își creează cont folosind exact adresa invitată.</li><li>Deschide din nou linkul pentru a accepta invitația.</li></ol><p class="fm-muted">Invitațiile expiră după 7 zile. Linkul este valabil doar pentru adresa de e-mail indicată.</p></div>
</section>
<script id="family-members-script">
(()=>{const $=id=>document.getElementById(id);let db,household,user;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function notice(s,bad=false){const n=$('fmInviteResult');if(n)n.innerHTML='<p class="fm-muted" style="color:'+(bad?'#b42318':'#166534')+'">'+esc(s)+'</p>';}
function addNav(){const nav=document.querySelector('.nav');if(!nav||document.querySelector('[data-tab="family"]'))return;const b=document.createElement('button');b.type='button';b.dataset.tab='family';b.textContent='Membrii familiei';nav.appendChild(b);b.addEventListener('click',show);}
function show(){const app=document.getElementById('app');if(app&&$('panel-family').parentElement!==app)app.appendChild($('panel-family'));document.querySelectorAll('#app .panel, #panel-family').forEach(p=>{p.hidden=true;p.style.removeProperty('display')});$('panel-family').hidden=false;$('panel-family').style.removeProperty('display');document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tab==='family'));load();}
async function load(){try{db=window.__budgetDb;if(!db)throw Error('Conexiunea la baza de date nu este disponibilă.');const auth=await db.auth.getUser();user=auth.data.user;if(!user)throw Error('Trebuie să te autentifici.');let h=await db.from('households').select('id,name,created_by').eq('created_by',user.id).maybeSingle();if(h.error)throw h.error;if(!h.data){const m=await db.from('household_members').select('household_id,role,display_name').eq('user_id',user.id).limit(1).maybeSingle();if(m.error)throw m.error;if(m.data){const x=await db.from('households').select('id,name,created_by').eq('id',m.data.household_id).single();if(x.error)throw x.error;h=x;}}
if(!h.data)throw Error('Nu am găsit gospodăria asociată contului.');household=h.data;$('fmHousehold').textContent=household.name||'Bugetul familiei';
const members=await db.from('household_members').select('user_id,display_name,role,joined_at').eq('household_id',household.id).order('joined_at');if(members.error)throw members.error;
$('fmMembers').innerHTML=(members.data||[]).map(m=>'<div class="fm-member"><div><strong>'+esc(m.display_name||'Membru')+'</strong><div class="fm-muted">'+(m.user_id===user.id?'Contul tău':'Membru')+'</div></div><span class="fm-muted">'+(m.role==='owner'?'Administrator':'Membru')+'</span></div>').join('')||'Nu există membri încă.';
const owner=household.created_by===user.id;$('fmInviteCard').hidden=!owner;
}catch(e){$('fmHousehold').textContent=e.message||String(e);$('fmMembers').textContent='Nu am putut încărca membrii.';}}
async function invite(e){e.preventDefault();const btn=$('fmInviteBtn');const email=$('fmEmail').value.trim().toLowerCase();if(!household||household.created_by!==user.id){notice('Doar administratorul bugetului poate trimite invitații.',true);return;}btn.disabled=true;btn.textContent='Se generează…';try{const token=crypto.randomUUID()+crypto.randomUUID().replaceAll('-','');const expires=new Date(Date.now()+7*86400000).toISOString();const {error}=await db.from('household_invites').insert({household_id:household.id,invite_email:email,invite_token:token,created_by:user.id,expires_at:expires});if(error)throw error;const link=location.origin+location.pathname+'?invite='+encodeURIComponent(token);$('fmInviteResult').innerHTML='<p>Invitația a fost creată pentru <strong>'+esc(email)+'</strong>.</p><p class="fm-token">'+esc(link)+'</p><button type="button" id="fmCopy">Copiază linkul invitației</button><p class="fm-muted">Trimite linkul persoanei invitate. Nu îl publica, deoarece conține codul de acces.</p>';$('fmCopy').onclick=async()=>{try{await navigator.clipboard.writeText(link);notice('Linkul a fost copiat.');}catch{notice('Nu am putut copia automat. Selectează și copiază linkul de mai sus.',true);}};$('fmEmail').value='';}catch(err){notice('Nu am putut crea invitația: '+(err.message||String(err)),true);}finally{btn.disabled=false;btn.textContent='Generează invitația';}}
async function acceptInvite(){const token=new URLSearchParams(location.search).get('invite');if(!token||!window.__budgetDb)return;const {data:{user:u}}=await window.__budgetDb.auth.getUser();if(!u)return;const {error}=await window.__budgetDb.rpc('accept_household_invite',{p_token:token});if(error){console.warn('Invitația nu a putut fi acceptată:',error.message);return;}history.replaceState({},'',location.pathname);alert('Ai intrat în bugetul familiei. Datele comune sunt acum disponibile în contul tău.');location.reload();}
document.addEventListener('DOMContentLoaded',()=>{const app=document.getElementById('app');if(app&&$('panel-family')&&$('panel-family').parentElement!==app)app.appendChild($('panel-family'));addNav();$('fmInviteForm')?.addEventListener('submit',invite);setTimeout(acceptInvite,1200);if(window.__budgetDb?.auth?.onAuthStateChange)window.__budgetDb.auth.onAuthStateChange((event,session)=>{if(session?.user)setTimeout(acceptInvite,500);});});
window.addEventListener('load',()=>{const app=document.getElementById('app');if(app&&$('panel-family')&&$('panel-family').parentElement!==app)app.appendChild($('panel-family'));addNav();});
const observer=new MutationObserver(addNav);observer.observe(document.documentElement,{childList:true,subtree:true});
})();
</script>`;
if(!html.includes('id="family-members-script"'))html=html.replace('</body>',familyUi+'</body>');

if(!html.includes('id="push-notifications-ui"'))html=html.replace('</body>',"\n<script id=\"push-notifications-ui\">\n(()=> {\n const VAPID_PUBLIC=\"BKlor3uwWnPdWUGj4BdA7noeC6zp12Cq1ISTP5UizO10GzpgmovmHFU8fGeaTq9XMPl0unlCjBQNHBuyonmE97Y\";\n const $=id=>document.getElementById(id);\n function keyBytes(s){const p=\"=\".repeat((4-s.length%4)%4);const raw=atob((s+p).replace(/-/g,\"+\").replace(/_/g,\"/\"));return Uint8Array.from(raw,c=>c.charCodeAt(0));}\n function mount(){\n  const panel=$(\"panel-bills\");if(!panel)return;\n  let card=$(\"pushReminderCard\");\n  if(!card){card=document.createElement(\"section\");card.id=\"pushReminderCard\";card.className=\"card\";card.style.cssText=\"margin:12px 0;padding:16px;border:1px solid #cbdcf0;border-radius:14px;background:linear-gradient(135deg,#f4f8fd,#fff);\";\n   card.innerHTML='<div style=\"display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap\"><div style=\"flex:1;min-width:190px\"><h3 style=\"margin:0 0 5px;color:#123b66\">Notificări facturi</h3><p id=\"pushReminderStatus\" style=\"margin:0;color:#526579;font-size:13px\">Primești o alertă cu o zi înainte și în ziua scadenței, dacă factura este încă neachitată.</p></div><button id=\"pushEnableButton\" type=\"button\" style=\"background:#123b66;color:white;border:0;border-radius:10px;padding:12px 16px;font-weight:700;cursor:pointer\">Activează notificările</button></div>';\n   panel.insertBefore(card,panel.firstChild);\n  }\n  const b=$(\"pushEnableButton\");if(b&&!b.dataset.bound){b.dataset.bound=\"1\";b.addEventListener(\"click\",activate);}\n  refreshStatus();\n }\n async function refreshStatus(){\n  const status=$(\"pushReminderStatus\"),button=$(\"pushEnableButton\");if(!status||!button)return;\n  if(!(\"serviceWorker\"in navigator)||!(\"PushManager\"in window)||!(\"Notification\"in window)){status.textContent=\"Acest browser nu permite notificări push. Pe iPhone, instalează aplicația pe ecranul principal și deschide-o de acolo.\";button.disabled=true;button.textContent=\"Indisponibil în browser\";return;}\n  if(Notification.permission===\"denied\"){status.textContent=\"Notificările sunt blocate în setările browserului. Permite-le din setările site-ului.\";button.textContent=\"Verifică permisiunile\";return;}\n  try{const reg=await navigator.serviceWorker.getRegistration(\"/\");const sub=reg&&await reg.pushManager.getSubscription();if(sub){status.textContent=\"Acest dispozitiv este abonat. Vei primi alerte pentru facturile neachitate.\";button.textContent=\"Notificările sunt active\";button.disabled=true;}}\n  catch(e){console.warn(\"Push status\",e);}\n }\n async function activate(){\n  const button=$(\"pushEnableButton\"),status=$(\"pushReminderStatus\");button.disabled=true;button.textContent=\"Se activează…\";\n  try{\n   if(!window.isSecureContext)throw Error(\"Notificările necesită conexiune HTTPS.\");\n   if(!(\"serviceWorker\"in navigator)||!(\"PushManager\"in window)||!(\"Notification\"in window))throw Error(\"Browserul nu acceptă notificări push. Pe iPhone, adaugă aplicația pe ecranul principal.\");\n   const db=window.__budgetDb;if(!db)throw Error(\"Conectează-te mai întâi în aplicație.\");\n   const {data:{user},error:userError}=await db.auth.getUser();if(userError||!user)throw Error(\"Sesiunea a expirat. Intră din nou în aplicație.\");\n   const {data:member,error:memberError}=await db.from(\"household_members\").select(\"household_id\").eq(\"user_id\",user.id).limit(1).single();\n   if(memberError||!member)throw Error(\"Nu am găsit bugetul familiei pentru acest cont.\");\n   const permission=await Notification.requestPermission();if(permission!==\"granted\")throw Error(\"Permisiunea pentru notificări nu a fost acordată.\");\n   const reg=await navigator.serviceWorker.register(\"/sw.js\");await navigator.serviceWorker.ready;\n   let sub=await reg.pushManager.getSubscription();if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:keyBytes(VAPID_PUBLIC)});\n   const j=sub.toJSON();const {error}=await db.from(\"push_subscriptions\").upsert({user_id:user.id,household_id:member.household_id,endpoint:j.endpoint,p256dh:j.keys.p256dh,auth:j.keys.auth,user_agent:navigator.userAgent,updated_at:new Date().toISOString()},{onConflict:\"endpoint\"});\n   if(error)throw error;\n   status.textContent=\"Notificările sunt activate pe acest dispozitiv. Vei primi alerte cu o zi înainte și în ziua scadenței.\";button.textContent=\"Notificările sunt active\";\n  }catch(e){status.textContent=e.message||String(e);button.textContent=\"Încearcă din nou\";button.disabled=false;}\n }\n document.addEventListener(\"DOMContentLoaded\",()=>{mount();setTimeout(mount,800);});\n window.addEventListener(\"load\",()=>setTimeout(mount,1200));\n const obs=new MutationObserver(()=>{if($(\"panel-bills\")&&!$(\"pushReminderCard\"))mount();});obs.observe(document.documentElement,{childList:true,subtree:true});\n})();\n</script>"+'</body>');







// Reconciliere: tranzacțiile din extras legate de o înregistrare manuală nu se dublează în totaluri.
html=html.replace("function uniqueTransactions(rows=transactions){return [...new Map(rows.filter(t=>t?.id).map(t=>[t.id,t])).values()];}","function uniqueTransactions(rows=transactions){return [...new Map(rows.filter(t=>t?.id&&!(['bank_import','meal_card_import'].includes(t.source)&&t.matched_transaction_id)).map(t=>[t.id,t])).values()];}");

html=html.replace("seen.add(sig);row.selected=!row.duplicate;","row.match=!row.duplicate?reconciliationMatch(row,accountId):null;seen.add(sig);row.selected=!row.duplicate;");
html=html.replace(":'Pregătit')+'</td></tr>'",":(x.match?'<span class=\\\"pill green\\\">Asociere: '+esc(x.match.description)+' · suma din extras '+money(x.amount)+'</span>':'Pregătit'))+'</td></tr>'");

// Centralizator comercianti: extrage numele comerciantului din formatele BCR/BT si cumuleaza tranzactiile distincte.
const merchantAggregation = String`
function merchantClean(value){
 let s=String(value||'').replace(/[·•|]/g,' ').replace(/\\s+/g,' ').trim();
 s=s.replace(/^(?:RO|IE|CZ|DE|GB)\\s+/i,'').replace(/^\\d{4,}[A-Z0-9]*\\s+/i,'');
 s=s.replace(/\\s+(?:RO|RON)\\s+\\d{3,}.*$/i,'').replace(/\\s+(?:BOTOSANI|SUCEAVA|BACAU|BUCURESTI|DUBLIN|BRNO|TALLINN)\\d*\\s*.*$/i,'').replace(/\\s+[A-Z]{2,5}\\d{2,}[A-Z0-9]*\\s+[A-Z]{2,}\\s*$/i,'').replace(/\\s+\\d{3,}\\s+[A-Z]{2,}\\s*$/i,'');
 s=s.replace(/\\s+(?:RRN|REF|TID|VALOARE TRANZACTIE|COMISION).*$/i,'').replace(/\\s+/g,' ').trim();
 return s.replace(/^[^A-Za-zÀ-ž]+|[^A-Za-zÀ-ž0-9)]+$/g,'').trim()||'Comerciant necunoscut';
}
function supplierName(value){
 const raw=String(value||'').trim();
 let candidate='';
 const loc=raw.match(/Locatie:\\s*(.+?)(?:\\s*Data[_ ]Ora:|$)/i);
 if(loc) candidate=loc[1];
 if(!candidate){
  const pos=raw.match(/TID[: ]+[^ ]+\\s+(.+?)(?:\\s+RRN:|\\s+REF:|\\s+valoare tranzactie:|\\s+comision tranzactie|$)/i);
  if(pos) candidate=pos[1].replace(/^POS\\s+\\d{1,2}\\/\\d{1,2}\\/\\d{4}\\s+/i,'');
 }
 if(!candidate){
  const val=raw.match(/(?:Plata la POS non-BT cu card VISA|Plata la POS)\\s*[·-]?\\s*(?:EPOS\\s+)?(?:\\d{1,2}\\/\\d{1,2}\\/\\d{4}\\s+)?(?:\\d+\\s+)?TID[: ]+[^ ]+\\s+(.+?)(?:\\s+valoare tranzactie:|\\s+RRN:|\\s+REF:|$)/i);
  if(val) candidate=val[1];
 }
 if(!candidate){
  const beneficiary=raw.match(/Beneficiar[: ]+(.+?)(?:;|,\\s*RO\\d{2}|\\s+REF:|$)/i);
  if(beneficiary)candidate=beneficiary[1];
 }
 if(!candidate) candidate=raw.replace(/^(?:Google Pay,?\\s*)?Tranzactie comerciant\\s*-\\s*/i,'').replace(/^(?:Plata la POS|Plata la POS non-BT cu card VISA)\\s*[·-]?\\s*/i,'');
 candidate=merchantClean(candidate);
 const n=candidate.normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase();
 const aliases=[
  ['kaufland','Kaufland'],['kvl','Kaufland'],['carrefour','Carrefour'],['lidl','Lidl'],['penny','Penny'],['pepco','Pepco'],['sinsay','Sinsay'],['dedeman','Dedeman'],
  ['notino','Notino'],['dr max','Dr. Max'],['help net','Help Net'],['luci farm','Luci Farm'],['far galenus','Far Galenus'],['doris cake','Doris Cake'],
  ['spartan','Spartan'],['burger king','Burger King'],['bolt','Bolt'],['google play','Google Play'],['google','Google'],['revolut','Revolut'],
  ['rci leasing','Leasing Auto'],['mobilize','Leasing Auto'],['leasing auto','Leasing Auto'],['eon','E.ON'],['nova apaserv','Nova Apaserv'],
  ['orange','Orange'],['yoxo','YOXO'],['imo tex','IMO Tex'],['geasim','Geasim'],['britannia','Britannia'],['market 12','Market 12'],
  ['produse industriale','Produse Industriale'],['panipan','Panipan'],['tinervis','Tinervis'],['popas cucorani','Popas Cucorani'],
  ['lukoil','Lukoil'],['petrom','Petrom'],['omv','OMV'],['apple','Apple'],['chatgpt','ChatGPT']
 ];
 for(const [needle,label] of aliases)if(n.includes(needle))return label;
 return candidate;
}
function supplierKey(value){return supplierName(value).normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();}
`;
html=html.replace(/function supplierName\(value\)\{[\s\S]*?\nfunction supplierKey\(value\)\{[\s\S]*?\n/,merchantAggregation+'\n');




// Raport vizual: totaluri pe comerciant, cu toate platile individuale pastrate.
html=html.replace('<section id="panel-expenses" class="panel" hidden>','<section id="panel-expenses" class="panel" hidden><div class="card" id="merchant-summary-card"><div class="section-summary"><div><h3>Cheltuieli grupate pe comerciant</h3><p class="subtle" id="merchant-summary-caption">Totalurile lunii, cu fiecare plată păstrată separat.</p></div><strong id="merchant-summary-total">0 RON</strong></div><div id="merchant-summary-content"></div></div>');
html=html.replace('function renderExpenses(){','function renderExpenses(){renderMerchantSummary();');




// Call the merchant report when the Expenses tab is selected; use that tab's month picker.
html=html.replace("if(tab==='incomes'||tab==='expenses')renderManualLedgers();","if(tab==='incomes'||tab==='expenses')renderManualLedgers();if(tab==='expenses')renderMerchantSummary();");
html=html.replace('const rows=uniqueTransactions().filter(t=>t.transaction_type==="expense"&&String(t.transaction_date||"").slice(0,7)===selectedMonth);','const month=document.getElementById("manualLedgerMonthExpense")?.value||manualLedgerMonth||selectedMonth;const rows=uniqueTransactions().filter(t=>t.transaction_type==="expense"&&String(t.transaction_date||"").slice(0,7)===month);');
html=html.replace('+" plăți distincte · "+monthLabel();','+" plăți distincte · "+monthLabel(month);');
html=html.replace('esc(monthLabel())+\'. Alege altă lună sau importă extrasul.','esc(monthLabel(month))+\'. Alege altă lună sau importă extrasul.');


const gmailInvoicesUi = String.raw`
function mountGmailInvoicesCard(){
 const panel=document.getElementById('panel-expenses')||document.getElementById('panel-bills');
 if(!panel)return;
 let card=document.getElementById('gmailInvoicesCard');
 if(!card){
  card=document.createElement('section');card.id='gmailInvoicesCard';card.className='card';
  card.style.cssText='margin:12px 0;padding:16px;border:1px solid #cbdcf0;border-radius:14px;background:linear-gradient(135deg,#f4f8fd,#fff)';
  card.innerHTML='<div style="display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap"><div style="flex:1;min-width:220px"><h3 style="margin:0 0 5px;color:#123b66">Import automat facturi – Gmail</h3><p id="gmailInvoicesStatus" style="margin:0;color:#526579;font-size:13px">Gmail conectat. Apasă Sincronizează acum pentru a căuta facturile E.ON.</p></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button id="gmailSyncButton" type="button" style="background:#123b66;color:white;border:0;border-radius:10px;padding:12px 16px;font-weight:700;cursor:pointer">Sincronizează acum</button><button id="gmailConnectButton" type="button" style="background:#eef3f8;color:#123b66;border:0;border-radius:10px;padding:12px 16px;font-weight:700;cursor:pointer">Reconectează Gmail</button></div></div><div style="margin-top:10px;color:#6b7280;font-size:12px">Cont: galatanucezar@gmail.com · Facturile importate rămân neachitate până la confirmarea plății.</div>';
  panel.insertBefore(card,panel.firstChild);
 }
 const btn=document.getElementById('gmailConnectButton');
 if(btn&&!btn.dataset.bound){btn.dataset.bound='1';btn.addEventListener('click',connectGmailInvoices);}
 const syncBtn=document.getElementById('gmailSyncButton');if(syncBtn&&!syncBtn.dataset.bound){syncBtn.dataset.bound='1';syncBtn.addEventListener('click',syncGmailInvoices);}
}
async function syncGmailInvoices(){
 const btn=document.getElementById('gmailSyncButton'),status=document.getElementById('gmailInvoicesStatus');
 const client=(typeof db!=='undefined')?db:window.db;
 if(!client){if(status)status.textContent='Conexiunea aplicației nu este disponibilă.';return;}
 if(btn){btn.disabled=true;btn.textContent='Se sincronizează…';}
 try{
  const {data:{user},error:userError}=await client.auth.getUser();if(userError||!user)throw new Error('Sesiunea a expirat. Autentifică-te din nou.');
  const {data:members,error:memberError}=await client.from('household_members').select('household_id').eq('user_id',user.id).limit(1);if(memberError)throw memberError;
  const householdId=members&&members[0]&&members[0].household_id;if(!householdId)throw new Error('Nu am găsit bugetul familiei.');
  const {data,error}=await client.functions.invoke('gmail-invoice-sync',{body:{household_id:householdId}});
  if(error)throw error;if(!data||!data.success)throw new Error(data&&data.error?data.error:'Sincronizarea nu a reușit.');
  if(status)status.textContent='Gata: '+data.imported+' facturi noi, '+data.duplicates+' deja existente, '+data.without_pdf+' fără PDF descărcat. Mesaje verificate: '+data.scanned+'.';
  if(typeof refresh==='function')await refresh();
 }catch(e){if(status)status.textContent='Eroare la sincronizare: '+(e&&e.message?e.message:'eroare necunoscută');}
 finally{if(btn){btn.disabled=false;btn.textContent='Sincronizează din nou';}}
}
async function connectGmailInvoices(){
 const btn=document.getElementById('gmailConnectButton'),status=document.getElementById('gmailInvoicesStatus');
 if(!window.db && typeof db==='undefined'){if(status)status.textContent='Conexiunea aplicației nu este disponibilă. Reîncarcă pagina și încearcă din nou.';return;}
 const client=(typeof db!=='undefined')?db:window.db;
 if(btn){btn.disabled=true;btn.textContent='Se pregătește conectarea…';}
 try{
  const {data:{user},error:userError}=await client.auth.getUser();
  if(userError||!user)throw new Error('Sesiunea a expirat. Autentifică-te din nou.');
  const {data:members,error:memberError}=await client.from('household_members').select('household_id').eq('user_id',user.id).limit(1);
  if(memberError)throw memberError;
  const householdId=members&&members[0]&&members[0].household_id;
  if(!householdId)throw new Error('Nu am găsit bugetul familiei pentru acest cont.');
  const {data,error}=await client.functions.invoke('gmail-oauth-start',{body:{household_id:householdId}});
  if(error)throw error;
  if(!data||!data.authorization_url)throw new Error(data&&data.error?data.error:'Google nu a returnat adresa de autorizare.');
  window.location.assign(data.authorization_url);
 }catch(e){
  if(status)status.textContent='Nu am putut porni conectarea: '+(e&&e.message?e.message:'eroare necunoscută');
  if(btn){btn.disabled=false;btn.textContent='Încearcă din nou';}
 }
}
function initGmailInvoicesCard(){mountGmailInvoicesCard();setTimeout(mountGmailInvoicesCard,700);}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initGmailInvoicesCard);else initGmailInvoicesCard();
const gmailInvoicesObserver=new MutationObserver(()=>{if(!document.getElementById('gmailInvoicesCard'))mountGmailInvoicesCard();});
gmailInvoicesObserver.observe(document.documentElement,{childList:true,subtree:true});
`;
html=html.replace('function renderBills(){',gmailInvoicesUi+'\nfunction renderBills(){');

fs.writeFileSync(path.join(out,'index.html'),html);fs.writeFileSync(path.join(out,'manifest.webmanifest'),JSON.stringify(appManifest,null,2));fs.writeFileSync(path.join(out,'app-icon.svg'),appIcon);const legacyMonogramSvg = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 928 1089\" role=\"img\" aria-label=\"Monograma GC\">\n<g fill=\"#282b91\" stroke=\"#111827\" stroke-width=\"2.2\" stroke-linejoin=\"round\" stroke-linecap=\"round\">\n<path d=\"M 231 793 L 238 832 L 246 857 L 260 890 L 273 914 L 288 937 L 304 958 L 324 980 L 354 1007 L 370 1019 L 404 1040 L 450 1061 L 483 1072 L 512 1079 L 571 1087 L 642 1087 L 699 1080 L 731 1073 L 754 1066 L 783 1055 L 814 1040 L 851 1017 L 889 987 L 911 966 L 927 948 L 927 881 L 908 881 L 894 901 L 878 920 L 844 953 L 808 980 L 768 1002 L 731 1016 L 681 1026 L 633 1027 L 600 1022 L 569 1012 L 544 999 L 517 979 L 496 957 L 475 927 L 458 891 L 452 875 L 445 848 L 440 816 L 342 816 L 289 808 L 255 800 L 233 792 Z\"/>\n<path d=\"M 922 311 L 891 311 L 887 334 L 879 351 L 868 361 L 859 365 L 842 366 L 825 363 L 755 338 L 724 330 L 684 323 L 633 319 L 586 321 L 541 328 L 503 338 L 457 356 L 430 370 L 408 384 L 381 404 L 337 445 L 307 481 L 274 534 L 259 568 L 247 607 L 252 621 L 264 642 L 282 666 L 303 686 L 324 700 L 347 710 L 373 717 L 401 720 L 427 720 L 428 650 L 432 611 L 438 579 L 441 572 L 445 553 L 451 535 L 460 515 L 406 515 L 404 513 L 404 436 L 504 435 L 519 421 L 540 405 L 574 386 L 605 375 L 640 369 L 679 370 L 713 377 L 749 391 L 765 400 L 783 413 L 800 428 L 818 447 L 829 461 L 845 486 L 866 531 L 876 562 L 881 584 L 883 586 L 922 586 Z\"/>\n<path d=\"M 748 1 L 722 1 L 715 27 L 707 42 L 694 56 L 684 61 L 676 63 L 660 63 L 642 59 L 591 39 L 563 30 L 530 22 L 494 16 L 455 13 L 424 13 L 385 16 L 334 25 L 308 32 L 271 45 L 242 58 L 211 75 L 185 92 L 160 111 L 114 155 L 86 189 L 63 223 L 43 260 L 29 292 L 14 338 L 5 383 L 1 418 L 1 466 L 4 495 L 13 536 L 29 580 L 46 613 L 62 638 L 84 666 L 116 699 L 143 721 L 175 742 L 198 754 L 229 767 L 268 779 L 300 786 L 334 791 L 375 794 L 427 794 L 474 791 L 543 781 L 610 764 L 661 746 L 695 731 L 695 552 L 699 535 L 705 523 L 714 513 L 725 505 L 735 500 L 760 494 L 793 493 L 793 462 L 427 462 L 427 493 L 457 494 L 483 500 L 493 505 L 504 513 L 510 520 L 516 531 L 519 542 L 519 727 L 515 730 L 490 738 L 455 745 L 435 747 L 388 746 L 369 743 L 341 735 L 321 726 L 304 716 L 288 704 L 266 682 L 257 671 L 238 640 L 220 596 L 211 564 L 205 535 L 199 489 L 197 458 L 198 387 L 207 316 L 220 264 L 227 243 L 240 212 L 264 171 L 283 147 L 304 126 L 327 108 L 347 96 L 370 85 L 399 75 L 418 71 L 441 68 L 481 68 L 504 71 L 527 76 L 548 83 L 569 92 L 587 102 L 611 119 L 625 131 L 650 157 L 663 174 L 684 207 L 696 232 L 707 259 L 715 285 L 747 286 L 749 227 Z\"/>\n</g></svg>";
fs.writeFileSync(path.join(out,'monograma-gc.svg'),legacyMonogramSvg);
fs.writeFileSync(path.join(out,'sw.js'),swSource);console.log('Sursa restaurata:',html.length,'bytes; PWA activată');
