import {test} from 'node:test';
import assert from 'node:assert/strict';
import {OZ,example,value,validItem,validSale,validState,fetchMarket,csv,excel,currencies} from './model.mjs';
const chain = {id:'1',title:'Cuban chain',metal:'Gold',purity:18,weight:36.41,unit:'g',price:16130,currency:'QAR'};
test('values the Doha chain and derives negotiation and resale figures',()=>{
  const v=value(chain,example,20,80);
  assert.ok(Math.abs(v.fine-27.3075)<1e-10);
  assert.equal(v.cost,16130*.481);
  assert.ok(Math.abs(v.melt-5852.270325)<.01);
  assert.ok(Math.abs(v.offer/v.melt-1.2)<1e-12);
  assert.ok(Math.abs(v.resale/v.melt-.8)<1e-12);
  assert.ok(Math.abs(v.breakEven*v.fine*.8-v.cost)<1e-9);
});
test('handles troy ounces, fineness and fixed acquisition cost',()=>{
  for(const metal of ['Silver','Platinum']){
    const i={...chain,metal,weight:1,purity:999,unit:'oz',paid:100};
    assert.ok(validItem(i));
    assert.ok(Math.abs(value(i,example).fine-OZ*.999)<1e-10);
    assert.equal(value(i,example).cost,100);
  }
});
test('rejects invalid or duplicate backup records and invalid rates',()=>{
  const s={version:1,history:[],items:[chain],market:example};
  assert.ok(validState(s));
  assert.equal(validState({...s,items:[chain,chain]}),false);
  assert.equal(validState({...s,items:[{...chain,purity:999}]}),false);
  assert.equal(validState({...s,market:{...example,fx:{...example.fx,NZD:2}}}),false);
});
test('converts provider quote and FX data and rejects bad feeds',async()=>{
  const rates=Object.fromEntries(currencies.map(c=>[c,1]));rates.NZD=2;rates.QAR=4;
  const quote=async url=>({ok:true,json:async()=>url.endsWith('/USD')?{result:'success',rates,time_last_update_unix:1700000000}:{symbol:url.slice(-3),price:OZ,updatedAt:'2026-11-29T00:00:00Z'}});
  const m=await fetchMarket(quote);
  assert.equal(m.spot.Gold,2);
  assert.equal(m.fx.QAR,.5);
  await assert.rejects(fetchMarket(async()=>({ok:false})));
  await assert.rejects(fetchMarket(async()=>({ok:true,json:async()=>({})})));
});
test('exports literal Excel strings and prevents common CSV formula injection',()=>{
  assert.match(csv([['=2+2','a"b']]),/"'=2\+2","a""b"/);
  assert.match(excel([['<Gold>',15]]),/&lt;Gold&gt;.*ss:Type="Number">15/);
});

test('validates sales while accepting existing purchases and backups',()=>{
  const purchase={...chain,paid:7700};
  const sale={price:8200,date:'2026-11-29'};
  assert.ok(validItem(purchase));
  assert.ok(validItem({...purchase,sale}));
  assert.ok(validState({version:1,items:[{...purchase,sale}],history:[],market:example}));
  assert.equal(validItem({...chain,sale}),false);
  assert.equal(validSale({...sale,price:0}),false);
  assert.equal(validSale({...sale,date:'2026-02-30'}),false);
});
