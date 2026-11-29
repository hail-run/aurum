export const OZ = 31.1034768;
export const metals = { Gold:'XAU', Silver:'XAG', Platinum:'XPT' };
export const currencies = ['NZD','USD','AUD','QAR','AED','GBP','EUR','EGP','JOD'];
export const example = { spot:{Gold:214.31,Silver:2.1,Platinum:82}, fx:{NZD:1,USD:1.75,AUD:1.09,QAR:.481,AED:.477,GBP:2.25,EUR:2,EGP:.035,JOD:2.47}, source:'Example rates' };
export const positive = n => Number.isFinite(n) && n > 0;
export function value(item, market, target = 15, payout = 85) {
  const fine = item.weight * (item.unit === 'oz' ? OZ : 1) * item.purity / (item.metal === 'Gold' ? 24 : 1000);
  const melt = fine * market.spot[item.metal];
  const cost = item.paid ?? item.price * market.fx[item.currency];
  return {fine,melt,cost,premium:100*(cost/melt-1), offer:melt*(1+target/100), resale:melt*payout/100, breakEven:cost/(fine*payout/100)};
}
export function validSale(sale) {
  if (!sale || !positive(sale.price) || typeof sale.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(sale.date)) return false;
  const timestamp = Date.parse(sale.date);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0,10) === sale.date;
}
export function validItem(i) {
  return i && Object.hasOwn(metals,i.metal) && currencies.includes(i.currency) && ['g','oz'].includes(i.unit) &&
    positive(i.weight) && positive(i.price) && Number.isInteger(i.purity) &&
    i.purity >= ({Gold:9,Silver:800,Platinum:850})[i.metal] && i.purity <= (i.metal==='Gold'?24:1000) &&
    (i.paid===undefined || positive(i.paid)) &&
    (i.sale===undefined || (positive(i.paid) && validSale(i.sale))) && typeof i.id==='string' && typeof i.title==='string';
}
export function validState(s) {
  return s?.version === 1 && Array.isArray(s.items) && s.items.every(validItem) &&
    new Set(s.items.map(i=>i.id)).size===s.items.length &&
    Array.isArray(s.history) && s.history.every(h=>h && typeof h.date==='string' && Number.isFinite(Date.parse(h.date)) && Number.isFinite(h.value) && h.value>=0) &&
    s.market && typeof s.market.source==='string' &&
    Object.keys(metals).every(m=>positive(s.market.spot?.[m])) &&
    currencies.every(c=>positive(s.market.fx?.[c])) && s.market.fx.NZD===1;
}
export async function fetchMarket(get = fetch) {
  async function json(url) {
    const response = await get(url,{signal:AbortSignal.timeout(10000),cache:'no-store'});
    if (!response.ok) throw Error('Market data unavailable');
    return response.json();
  }
  const symbols = Object.entries(metals);
  const [exchange,...quotes] = await Promise.all([
    json('https://open.er-api.com/v6/latest/USD'),
    ...symbols.map(([,symbol])=>json('https://api.gold-api.com/price/'+symbol))
  ]);
  const r = exchange.rates;
  if (exchange.result!=='success' || !currencies.every(c=>positive(r?.[c])) ||
      !positive(exchange.time_last_update_unix) || quotes.some((q,i)=>q.symbol!==symbols[i][1] || !positive(q.price) || !Number.isFinite(Date.parse(q.updatedAt)))) {
    throw Error('Invalid market response');
  }
  return { source:'Gold API · ExchangeRate-API', fetched:new Date().toISOString(),
    fxDate:new Date(exchange.time_last_update_unix*1000).toISOString(),
    quoteDates:Object.fromEntries(symbols.map(([m],i)=>[m,quotes[i].updatedAt])),
    fx:Object.fromEntries(currencies.map(c=>[c,r.NZD/r[c]])),
    spot:Object.fromEntries(symbols.map(([m],i)=>[m,quotes[i].price*r.NZD/OZ])) };
}
export function csv(rows) {
  return '\uFEFF'+rows.map(row=>row.map(v=>{
    const safe=typeof v==='string' && /^\s*[=+\-@]/.test(v)?"'"+v:String(v??'');
    return '"'+safe.replaceAll('"','""')+'"';
  }).join(',')).join('\r\n');
}
export function excel(rows) {
  const xml = s=>String(s??'').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'').replace(/[<>&]/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;'})[c]);
  return '<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?>'+
    '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Aurum"><Table>'+
    rows.map(row=>'<Row>'+row.map(v=>'<Cell><Data ss:Type="'+(typeof v==='number'?'Number':'String')+'">'+xml(v)+'</Data></Cell>').join('')+'</Row>').join('')+
    '</Table></Worksheet></Workbook>';
}
