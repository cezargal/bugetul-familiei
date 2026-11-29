const fs=require('fs');const zlib=require('zlib');const path=require('path');const dir=path.join(__dirname,'.source-parts');const parts=fs.readdirSync(dir).filter(x=>x.startsWith('part-')&&x.endsWith('.txt')).sort();if(parts.length!==25)throw new Error('Sursa incompleta: '+parts.length+'/25');const compressed=Buffer.from(parts.map(x=>fs.readFileSync(path.join(dir,x),'utf8')).join(''),'base64');let html=zlib.gunzipSync(compressed).toString('utf8');const nav='data-tab="accounts">Conturi și carduri</button>';if(!html.includes(nav))throw new Error('Nu am găsit poziția pentru meniul Facturi și rate');if(!html.includes('data-tab="bills"'))html=html.replace(nav,nav+'<button data-tab="bills">Facturi și rate</button>');
html=html.replace('<button data-tab="bills">Facturi și rate</button>','<button data-tab="bills">Facturi și rate</button><button data-tab="incomes">Încasări</button><button data-tab="expenses">Cheltuieli</button>');html=html.replace("active='overview'","active='bills'");html=html.replace("function showApp(){ $('auth').hidden=true;$('app').hidden=false; }","function showApp(){ $('auth').hidden=true;$('app').hidden=false;switchTab('bills'); }");const simplify='<style id="simple-bills-mode">.nav [data-tab]:not([data-tab="bills"]):not([data-tab="incomes"]):not([data-tab="expenses"]){display:none!important}.panel:not(#panel-bills):not(#panel-incomes):not(#panel-expenses){display:none!important}#workspace>.hero,#workspace>.grid,#workspace>.month-health,#workspace>p.subtle{display:none!important}</style>';if(!html.includes('id="simple-bills-mode"'))html=html.replace('</head>',simplify+'</head>');
// Replace the legacy income and expense ledgers with simple manual-entry forms.
const incomePanel = `<section id="panel-incomes" class="panel" hidden><div class="section-summary"><div><h3>Încasări</h3><p id="incomeMonthCount" class="subtle"></p></div><strong id="incomeMonthTotal" class="green">0 RON</strong></div><form id="manualIncomeForm" class="card plan-form"><div class="field"><label>Cine încasează</label><select id="manualIncomeCategory" required></select></div><div class="field"><label>Detalii (opțional)</label><input id="manualIncomeDescription" placeholder="Ex.: salariu luna noiembrie"></div><div class="field"><label>Sumă (RON)</label><input id="manualIncomeAmount" type="number" min="0.01" step="0.01" required></div><div class="field"><label>Data încasării</label><input id="manualIncomeDate" type="date" required></div><button type="submit">Adaugă încasarea</button></form><div class="card table-card"><table><thead><tr><th>Data</th><th>Încasare</th><th class="right">Sumă</th></tr></thead><tbody id="manualIncomeRows"></tbody></table></div></section>`;
const expensePanel = `<section id="panel-expenses" class="panel" hidden><div class="section-summary"><div><h3>Cheltuieli</h3><p id="expenseMonthCount" class="subtle"></p></div><strong id="expenseMonthTotal" class="red">0 RON</strong></div><form id="manualExpenseForm" class="card plan-form"><div class="field"><label>Cheltuială / furnizor</label><input id="manualExpenseDescription" required placeholder="Ex.: YOXO, Orange, combustibil"></div><div class="field"><label>Categorie</label><select id="manualExpenseCategory"></select></div><div class="field"><label>Sumă (RON)</label><input id="manualExpenseAmount" type="number" min="0.01" step="0.01" required></div><div class="field"><label>Data plății</label><input id="manualExpenseDate" type="date" required></div><button type="submit">Adaugă cheltuiala</button></form><div class="card table-card"><table><thead><tr><th>Data</th><th>Cheltuială</th><th class="right">Sumă</th></tr></thead><tbody id="manualExpenseRows"></tbody></table></div></section>`;
html=html.replace(/<section id="panel-expenses" class="panel"[\s\S]*?<\/section>\s*<section id="panel-incomes" class="panel"[\s\S]*?<\/section>/, expensePanel+incomePanel);
html=html.replace(/<section id="panel-incomes" class="panel"[\s\S]*?<\/section>/, incomePanel);
html=html.replace(".in('source',['bank_import','meal_card_import'])","");
html=html.replace("['bank_import','meal_card_import'].includes(t.source)&&String(t.transaction_date)","String(t.transaction_date)");
const manualCode = `
function renderManualLedgers(){
 const rows=monthTransactions();
 for(const type of ['income','expense']){
  const list=rows.filter(t=>t.transaction_type===type).sort((a,b)=>String(b.transaction_date).localeCompare(String(a.transaction_date)));
  const total=list.reduce((sum,t)=>sum+Number(t.amount),0);
  const prefix=type==='income'?'income':'expense';
  $(prefix+'MonthTotal').textContent=money(total);
  $(prefix+'MonthCount').textContent=list.length+' înregistrări · '+monthLabel();
  $('manual'+(type==='income'?'Income':'Expense')+'Rows').innerHTML=list.map(t=>'<tr><td>'+esc(t.transaction_date)+'</td><td>'+esc(t.description)+'</td><td class="amount">'+money(t.amount)+'</td></tr>').join('')||'<tr><td colspan="3" class="empty">Nu există înregistrări în această lună.</td></tr>';
 }
}
function fillManualCategories(){
 const income=$('manualIncomeCategory'),expense=$('manualExpenseCategory');
 if(income)income.innerHTML=categories.filter(c=>c.category_type==='income').map(c=>'<option value="'+c.id+'">'+esc(c.name)+'</option>').join('');
 if(expense)expense.innerHTML='<option value="">Fără categorie</option>'+categories.filter(c=>c.category_type==='expense').map(c=>'<option value="'+c.id+'">'+esc(c.name)+'</option>').join('');
}
async function saveManualLedger(type,e){
 e.preventDefault();
 const income=type==='income',prefix=income?'manualIncome':'manualExpense';
 const category=$(prefix+'Category').value||null;
 const description=income?(categories.find(c=>c.id===category)?.name||'Încasare')+($('manualIncomeDescription').value.trim()?' · '+$('manualIncomeDescription').value.trim():''):$('manualExpenseDescription').value.trim();
 const row={household_id:household.id,transaction_type:type,amount:Number($(prefix+'Amount').value),transaction_date:$(prefix+'Date').value,description,category_id:category,source:'manual',created_by:user.id};
 const {error}=await db.from('transactions').insert(row);
 if(error){msg('Nu am putut salva înregistrarea: '+error.message,true);return;}
 e.target.reset();$(prefix+'Date').value=dateNow();fillManualCategories();
 msg(income?'Încasarea a fost adăugată.':'Cheltuiala a fost adăugată.');await refresh();
}
`;
html=html.replace('function renderBills(){',manualCode+'\nfunction renderBills(){');
html=html.replace("if(tab==='bills')renderBills();","if(tab==='bills')renderBills();if(tab==='incomes'||tab==='expenses')renderManualLedgers();");
html=html.replace("renderSelects();renderAccounts();renderTransactions();renderBills();","renderSelects();fillManualCategories();renderAccounts();renderTransactions();renderBills();renderManualLedgers();");
html=html.replace("document.addEventListener('DOMContentLoaded',()=>{","document.addEventListener('DOMContentLoaded',()=>{ $('manualIncomeForm')?.addEventListener('submit',e=>saveManualLedger('income',e));$('manualExpenseForm')?.addEventListener('submit',e=>saveManualLedger('expense',e));if($('manualIncomeDate'))$('manualIncomeDate').value=dateNow();if($('manualExpenseDate'))$('manualExpenseDate').value=dateNow();");

html=html.replace("await refresh();\\n}\\nasync function createFamily","await refresh();\\n if($('notice').textContent==='Se verifică datele...')msg('');\\n}\\nasync function createFamily");
html=html.replace("async function signIn(e){e.preventDefault();msg('Se verifică datele...');const {error}=await db.auth.signInWithPassword({email:$('inEmail').value.trim(),password:$('inPass').value});if(error)msg(error.message,true);else await boot();}","async function signIn(e){e.preventDefault();msg('Se verifică datele...');const {error}=await db.auth.signInWithPassword({email:$('inEmail').value.trim(),password:$('inPass').value});if(error)msg(error.message,true);else {await boot();if($('notice').textContent==='Se verifică datele...')msg('');}}");

html=html.replace('<button type="submit" style="width:100%">Intră în aplicație</button>','<button id="loginButton" type="button" style="width:100%">Intră în aplicație</button>');
html=html.replace("async function signIn(e){e.preventDefault();msg('Se verifică datele...');const {error}=await db.auth.signInWithPassword({email:$('inEmail').value.trim(),password:$('inPass').value});if(error)msg(error.message,true);else {await boot();if($('notice').textContent==='Se verifică datele...')msg('');}}","async function signIn(e){e?.preventDefault?.();const button=$('loginButton');try{if(button){button.disabled=true;button.textContent='Se conectează...';}msg('Se verifică datele...');const email=$('inEmail').value.trim(),password=$('inPass').value;if(!email||!password){msg('Completează adresa de e-mail și parola.',true);return;}const {error}=await db.auth.signInWithPassword({email,password});if(error){msg('Autentificare eșuată: '+error.message,true);return;}await boot();if($('notice').textContent==='Se verifică datele...')msg('');}catch(err){msg('Eroare la autentificare: '+(err?.message||String(err)),true);}finally{if(button){button.disabled=false;button.textContent='Intră în aplicație';}}}");
html=html.replace("$('signinBox').addEventListener('submit',signIn);","$('signinBox').addEventListener('submit',signIn);$('loginButton').addEventListener('click',signIn);");
html=html.replace("document.addEventListener('DOMContentLoaded',()=>{","window.addEventListener('error',e=>{const n=document.getElementById('notice');if(n)n.textContent='Eroare în aplicație: '+(e.message||'JavaScript');});\ndocument.addEventListener('DOMContentLoaded',()=>{");
html=html.replace("$('expenseCategoryFilter').addEventListener('change',renderExpenses);","");
html=html.replace("if(tab==='transactions')renderTransactions();if(tab==='expenses')renderExpenses();if(tab==='incomes')renderIncomes();","if(tab==='transactions')renderTransactions();");
const out=path.join(__dirname,'dist');fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'index.html'),html);console.log('Sursa restaurata:',html.length,'bytes; aplicația este simplificată la Facturi și rate');