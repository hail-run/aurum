import {OZ,metals,currencies,example,positive,value,validItem,validSale,validState,fetchMarket,csv,excel} from './model.mjs';
const key='aurum-1.0';
const initial=()=>({version:1,market:example,items:[],history:[]});
let state=initial();
try {
  const saved=JSON.parse(localStorage.getItem(key));
  if(validState(saved)) state=saved;
} catch {}
const $=s=>document.querySelector(s);
const pages=['Markets','Valuation','Compare','Portfolio','Saved','Settings'];
const selected=new Set();
let page='Markets', editing, draft, saleId, fetching=false, failed=false;
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const num=(x,d=2)=>Number(x).toLocaleString('en-NZ',{maximumFractionDigits:d,minimumFractionDigits:d});
const money=x=>'NZ$'+num(x);
const date=x=>x&&Number.isFinite(Date.parse(x))?new Date(x).toLocaleString('en-NZ'):'—';
const status=message=>{$('#status').textContent=message;};
const btn=(label,action,id='')=>'<button type="button" data-action="'+action+'" data-id="'+escape(id)+'">'+label+'</button>';
const table=(heads,rows)=>'<div class="table"><table><thead><tr>'+heads.map(h=>'<th scope="col">'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const pairs=rows=>'<dl>'+rows.map(([k,v])=>'<dt>'+k+'</dt><dd>'+v+'</dd>').join('')+'</dl>';
function commit(next) {
  try {localStorage.setItem(key,JSON.stringify(next)); state=next; return true;}
  catch {status('Unable to save to this browser.');return false;}
}
const isHolding=i=>i.paid!==undefined && i.sale===undefined;
const today=()=>new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
function update(next) {
  const holdings=next.items.filter(isHolding);
  if(holdings.length || next.history.length) {
    const day=today();
    const total=holdings.reduce((sum,i)=>sum+value(i,next.market).melt,0);
    next={...next,history:[...next.history.filter(h=>h.date!==day),{date:day,value:total}]};
  }
  return commit(next);
}
function marketStatus() {
  const m=state.market;
  if(!m.fetched) return m.source;
  return (!navigator.onLine||failed||Date.now()-Date.parse(m.fetched)>900000?'Cached · ':'')+m.source;
}
function quoteFields(form) {
  return Object.fromEntries(Array.from(form.elements).filter(field=>field.name).map(field=>[field.name,field.value]));
}
function navigate(to,item,reset=false) {
  if(page==='Valuation' && $('#quote')) draft=quoteFields($('#quote'));
  if(item || reset) {editing=item;draft=item;}
  page=to;
  render();
  $('#main h1').focus();
}
function render() {
  $('#nav').replaceChildren(...pages.map(p=>{
    const b=document.createElement('button');b.textContent=p;
    if(p===page)b.setAttribute('aria-current','page');
    b.onclick=()=>navigate(p);return b;
  }));
  $('#main').innerHTML='<h1 tabindex="-1">'+(page==='Valuation'?'Quick valuation':page)+'</h1>';
  ({Markets:markets,Valuation:valuation,Compare:compare,Portfolio:portfolio,Saved:saved,Settings:settings})[page]();
}
function add(html){$('#main').insertAdjacentHTML('beforeend',html);}
function markets() {
  const m=state.market;
  add('<p class="muted">'+escape(marketStatus())+'</p><div class="cards">'+Object.keys(metals).map(k=>
    '<article class="card"><h2>'+k+'</h2><p class="price">'+money(m.spot[k])+'</p><small>per gram</small><p>'+money(m.spot[k]*OZ)+' / troy oz</p><small>'+date(m.quoteDates?.[k])+'</small></article>').join('')+'</div>'+
    '<div class="actions">'+(fetching?'<button disabled>Refreshing…</button>':btn('Refresh markets','refresh'))+'</div>'+
    '<section class="panel"><h2>Exchange rates</h2><p class="muted">NZD per unit · '+date(m.fxDate)+'</p>'+
    table(['Currency','NZD'],currencies.map(c=>[c,num(m.fx[c],4)]))+
    '<p><a href="https://gold-api.com/">Gold API</a> · <a href="https://www.exchangerate-api.com/">Rates by ExchangeRate-API</a></p></section>');
}
async function refresh() {
  if(fetching)return;
  fetching=true;
  if(page==='Markets')render();
  try {const m=await fetchMarket(); failed=false;if(update({...state,market:m}))status('Markets refreshed.');}
  catch{failed=true;status('Market refresh unavailable. Using '+(state.market.fetched?'cached rates.':state.market.source.toLowerCase()+'.'));}
  finally{fetching=false;if(page==='Markets')render();}
}
function valuation() {
  $('#main').append($('#valuation').content.cloneNode(true));
  const form=$('#quote'), fields=form.elements;
  fields.currency.innerHTML=currencies.map(c=>'<option>'+c+'</option>').join('');
  for(const [k,v] of Object.entries(draft??{})) if(fields.namedItem(k))fields.namedItem(k).value=v;
  fields.date.value ||= new Intl.DateTimeFormat('en-CA').format(new Date());
  function purity(reset=false){
    const metal=fields.metal.value, gold=metal==='Gold';
    const min={Gold:9,Silver:800,Platinum:850}[metal], max=gold?24:1000;
    Object.assign(fields.purity,{min,max,step:1});
    $('#purity-label').textContent=(gold?'Karat':'Fineness')+' ('+min+'–'+max+')';
    if(reset)fields.purity.value=gold?18:metal==='Silver'?925:950;
  }
  fields.metal.onchange=()=>purity(true);purity();
  form.addEventListener('invalid',event=>{
    const field=event.target;
    const label=field.labels?.[0]?.textContent.trim();
    $('#result').textContent=label ? label+': '+field.validationMessage : field.validationMessage;
  },true);
  form.addEventListener('input',()=>{$('#result').replaceChildren();});
  form.querySelector('[data-calculate]').onclick=()=>calculate();
  form.onsubmit=e=>{e.preventDefault();calculate();};
}
function calculate(action) {
  const form=$('#quote');if(!form.reportValidity())return;
  const d=quoteFields(form);
  const item={...d,id:editing?.id??'',
    title:d.title.trim()||d.metal+' '+d.mode.toLowerCase(),weight:+d.weight,price:+d.price,purity:+d.purity,paid:editing?.paid};
  if(!validItem(item)){status('Check the quote inputs.');return;}
  const v=value(item,state.market);
  if(action) {
    item.id ||= Array.from(crypto.getRandomValues(new Uint8Array(16)), byte=>byte.toString(16).padStart(2,'0')).join('');
    if(action==='purchase')item.paid??=v.cost;
    if(!update({...state,items:[...state.items.filter(i=>i.id!==item.id),item]}))return;
    editing=item;status(action==='purchase'?'Purchase recorded.':'Quote saved.');
  }
  const oldTarget=$('#target')?.value??15,oldPayout=$('#payout')?.value??85;
  $('#result').innerHTML='<div class="panel"><h2>Valuation</h2><p class="muted">'+escape(marketStatus())+'</p>'+
    pairs([['Fine metal',num(v.fine,3)+' g'],['Melt value',money(v.melt)],['NZD cost',money(v.cost)],['Premium over melt',num(v.premium)+'%']])+
    '<h2>Negotiation and resale</h2><div class="fields"><label>Target premium (%)<input id="target" type="number" min="-100" step="any" value="'+Number(oldTarget)+'"></label><label>Buyer payout (%)<input id="payout" type="number" min="0.01" max="100" step="any" value="'+Number(oldPayout)+'"></label></div><div id="scenario"></div></div>';
  function scenarios(){
    const t=$('#target'),p=$('#payout');
    const n=value(item,state.market,+t.value,+p.value);
    $('#scenario').innerHTML=t.value&&p.value&&t.validity.valid&&p.validity.valid?
      pairs([['Offer in quote currency',escape(item.currency)+' '+num(n.offer/state.market.fx[item.currency])],['Offer in NZD',money(n.offer)],['Estimated resale',money(n.resale)],['Break-even spot per gram',money(n.breakEven)]]):'Enter valid scenario percentages.';
  }
  $('#target').oninput=$('#payout').oninput=scenarios;
  scenarios();
  $('#result').focus();
  $('#result').scrollIntoView({block:'nearest'});
}
function records(items, allowSale=false) {
  return table(['Item','Metal','Cost','Melt value','Premium','Actions'],items.map(i=>{
    const v=value(i,state.market);
    return [escape(i.title),i.metal,money(v.cost),money(v.melt),num(v.premium)+'%',
      btn('Open','open',i.id)+' '+(allowSale?btn('Record sale','sale',i.id)+' ':'')+btn('Remove','remove',i.id)];
  }));
}
function saved() {
  const quotes=state.items.filter(i=>i.paid===undefined);
  add(quotes.length?records(quotes):'<p class="empty">Saved quotes will appear here.</p>');
}
function compare() {
  const available=state.items.filter(i=>!i.sale);
  add('<p class="muted">Select quotes or purchases to rank by premium over melt value.</p>');
  if(!available.length){add('<p class="empty">Save a quote to start comparing.</p>');return;}
  add('<div class="panel">'+available.map(i=>'<label style="display:block"><input type="checkbox" data-compare="'+escape(i.id)+'" '+(selected.has(i.id)?'checked':'')+'> '+escape(i.title)+'</label>').join('')+'</div><div id="rank"></div>');
  function rank(){
    const items=available.filter(i=>selected.has(i.id)).sort((a,b)=>value(a,state.market).premium-value(b,state.market).premium);
    $('#rank').innerHTML=items.length?records(items):'';
  }
  for(const c of document.querySelectorAll('[data-compare]'))c.onchange=()=>{if(c.checked)selected.add(c.dataset.compare);else selected.delete(c.dataset.compare);rank();};
  rank();
}
function portfolio(){
  const items=state.items.filter(isHolding);
  const cost=items.reduce((s,i)=>s+i.paid,0), melt=items.reduce((s,i)=>s+value(i,state.market).melt,0);
  add('<div class="cards">'+[['Cost',cost],['Melt value',melt],['Gain / loss',melt-cost]].map(([k,v])=>'<div class="card"><h2>'+k+'</h2><p class="price">'+money(v)+'</p></div>').join('')+'</div>');
  add(items.length?'<section class="panel"><h2>Holdings</h2>'+records(items,true)+'</section><section class="panel"><h2>Allocation by melt value</h2>'+
    pairs(Object.keys(metals).map(m=>[m,num(100*items.filter(i=>i.metal===m).reduce((s,i)=>s+value(i,state.market).melt,0)/melt,1)+'%']))+
    '<h2>Price scenario</h2><label>Spot price change (%)<input type="number" min="-100" id="shock" value="0"></label><div id="shock-result"></div></section>':'<p class="empty">Recorded purchases will appear here.</p>');
  if(items.length){
    const scenario=()=>{const input=$('#shock');const total=melt*(1+Number(input.value)/100);$('#shock-result').innerHTML=input.value&&input.validity.valid?pairs([['Scenario value',money(total)],['Gain / loss',money(total-cost)]]):'';};
    $('#shock').oninput=scenario;scenario();
  }
  if(saleId) saleForm(items.find(i=>i.id===saleId));
  const sold=state.items.filter(i=>i.sale).sort((a,b)=>b.sale.date.localeCompare(a.sale.date));
  add('<section class="panel"><h2>Sales history</h2>'+(sold.length?table(['Item','Sale date','Purchase cost','Sale price','Realised gain / loss'],sold.map(i=>[escape(i.title),escape(i.sale.date),money(i.paid),money(i.sale.price),money(i.sale.price-i.paid)])):'<p class="muted">Recorded sales will appear here.</p>')+'</section>');
  const h=[...state.history].sort((a,b)=>a.date.localeCompare(b.date));
  const min=Math.min(...h.map(p=>p.value)), max=Math.max(...h.map(p=>p.value));
  const pts=h.map((p,i)=>[5+i*490/Math.max(1,h.length-1),145-(max===min?70:(p.value-min)*135/(max-min))]);
  add('<section class="panel"><h2>Portfolio history</h2>'+(h.length?'<svg class="chart" viewBox="0 0 500 150" preserveAspectRatio="none" role="img" aria-label="Portfolio melt value by date"><polyline points="'+pts.map(p=>p.join(',')).join(' ')+'"/>'+pts.map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="2" fill="#e3bd71"/>').join('')+'</svg><details><summary>View dated values</summary>'+table(['Date','Melt value'],h.map(p=>[escape(p.date),money(p.value)]))+'</details>':'<p class="muted">Daily snapshots appear after a purchase is recorded.</p>')+'</section>');
}
function saleForm(item){
  if(!item) return;
  add('<form id="sale-form"><h2>Record sale</h2><p>'+escape(item.title)+'</p>'+
    '<div class="fields"><label>Sale price (NZD)<input name="price" type="number" min="0.01" step="0.01" required></label>'+
    '<label>Sale date<input name="date" type="date" max="'+today()+'" value="'+today()+'" required></label></div>'+
    '<p id="sale-error" role="status"></p><div class="actions">'+btn('Save sale','save-sale')+' '+btn('Cancel','cancel-sale')+'</div></form>');
  $('#sale-form').onsubmit=event=>{event.preventDefault();saveSale();};
}
function saveSale(){
  const form=$('#sale-form');
  if(!form) return;
  const sale={price:form.elements.price.valueAsNumber,date:form.elements.date.value};
  if(!form.reportValidity() || !validSale(sale) || sale.date>today()){
    $('#sale-error').textContent='Enter a positive NZD sale price and a valid date up to today.';
    return;
  }
  if(!state.items.some(i=>i.id===saleId && isHolding(i))) return;
  if(update({...state,items:state.items.map(i=>i.id===saleId?{...i,sale}:i)})){
    selected.delete(saleId);saleId=undefined;render();status('Sale recorded.');
  }
}
function settings(){
  add('<section class="panel"><h2>Export and backup</h2><div class="actions">'+btn('Export CSV','csv')+btn('Export Excel','excel')+btn('Back up data','backup')+'</div>'+
    '<label>Restore a backup<input type="file" id="restore" accept=".json,application/json"></label></section>');
  add('<form id="manual"><h2>Manual market rates</h2><div class="fields">'+[...Object.keys(metals).map(k=>[k,state.market.spot[k]]),...currencies.slice(1).map(k=>[k,state.market.fx[k]])].map(([k,v])=>'<label>'+k+(k in metals?' (NZD/g)':' (NZD per unit)')+'<input name="'+k+'" type="number" min="0.000001" step="any" value="'+v+'" required></label>').join('')+'</div><div class="actions"><button>Save manual rates</button></div></form>');
  $('#manual').onsubmit=e=>{
    e.preventDefault();
    const data=new FormData(e.target), mapped=keys=>Object.fromEntries(keys.map(k=>[k,+data.get(k)]));
    const market={spot:mapped(Object.keys(metals)),fx:{...mapped(currencies.slice(1)),NZD:1},source:'Manual rates'};
    if(update({...state,market}))status('Manual market rates saved.');
  };
  $('#restore').onchange=async e=>{
    const input=e.target,file=input.files[0];if(!file)return;
    try {
      const data=JSON.parse(await file.text());if(!validState(data))throw Error();
      if(confirm('Replace the current Aurum data with this backup?')&&commit(data)){selected.clear();editing=draft=saleId=undefined;status('Backup restored.');render();}
    }catch{status('Invalid Aurum backup.');}
    finally{input.value='';}
  };
}
function download(name,type,content){
  const url=URL.createObjectURL(new Blob([content],{type}));
  const a=document.createElement('a');a.download=name;a.href=url;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function exportRows(){
  return [['Title','Status','Metal','Mode','Purity','Weight','Unit','Price','Currency','NZD cost','NZD melt','Premium %','Dealer','Category','Brand','Type','Colour','Construction','Date','Sale date','Sale price NZD','Realised gain/loss NZD'],...state.items.map(i=>{
    const v=value(i,state.market);
    return [i.title,i.sale?'Sold':i.paid===undefined?'Quote':'Purchase',i.metal,i.mode,i.purity,i.weight,i.unit,i.price,i.currency,v.cost,v.melt,v.premium,i.dealer,i.category,i.brand,i.type,i.colour,i.construction,i.date,i.sale?.date,i.sale?.price,i.sale?i.sale.price-i.paid:undefined];
  })];
}
$('#main').addEventListener('click',e=>{
  const b=e.target.closest('[data-action]');if(!b)return;
  const action=b.dataset.action,id=b.dataset.id;
  if(action==='sale'){saleId=id;render();$('#sale-form input')?.focus();}
  if(action==='cancel-sale'){saleId=undefined;render();}
  if(action==='save-sale')saveSale();
  if(action==='refresh')refresh();
  if(['save','purchase'].includes(action))calculate(action);
  if(action==='open')navigate('Valuation',state.items.find(i=>i.id===id));
  if(action==='remove'){
    const cell=b.closest('td');
    const original=Array.from(cell.childNodes);
    cell.innerHTML='<p>Delete this record?</p>'+btn('Delete record','confirm-remove',id)+' '+btn('Cancel','cancel-remove');
    cell.querySelector('[data-action="cancel-remove"]').onclick=()=>{
      cell.replaceChildren(...original);
      b.focus();
    };
    cell.querySelector('[data-action="cancel-remove"]').focus();
  }
  if(action==='confirm-remove'&&update({...state,items:state.items.filter(i=>i.id!==id)})){
    selected.delete(id);
    if(saleId===id) saleId=undefined;
    render();
    $('#main h1').focus();
    status('Record removed.');
  }
  if(action==='backup')download('aurum-backup.json','application/json',JSON.stringify(state,null,2));
  if(action==='csv')download('aurum.csv','text/csv;charset=utf-8',csv(exportRows()));
  if(action==='excel')download('aurum-excel.xml','application/xml',excel(exportRows()));
});
$('#quick').onclick=()=>navigate('Valuation',undefined,true);
render();
if(navigator.onLine && state.market.source!=='Manual rates' && !(Date.now()-Date.parse(state.market.fetched)<60000))refresh();
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>status('Offline installation is unavailable in this browser.'));
