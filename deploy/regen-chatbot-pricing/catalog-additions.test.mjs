import test from 'node:test';
import assert from 'node:assert/strict';
import {applyCatalogAdditions, fullPricelist} from './catalog-additions.mjs';
const fixture = () => ({available:true,prices:[
 {product:'Retatrutide',strength:'10 mg',packages:{'Basic Package':{IDR:1599000},'Cartridge Set':{IDR:1099000},'Pen Complete Package':{IDR:2799000}}},
 {product:'Retatrutide + Cagritlintide ',strength:'10mg + 1,5mg',packages:{'Basic Package':{IDR_status:'out of stock'},'Cartridge Set':{IDR:2099000,USD:114},'Pen Complete Package':{IDR:3099000,USD:169}}},
 {product:'Cagrilintide',strength:'3mg',packages:{'Basic Package':{IDR_status:'out of stock'},'Cartridge Set':{IDR:1299000,USD:130},'Pen Complete Package':{IDR:2299000,USD:180}}},
 {product:'NAD+',strength:'1000 mg',packages:{'Basic Package':{IDR:1330000},'Cartridge Set':{IDR:1530000,EUR:130,GBP:110,AUD:200,SGD:180,USD:140,MYR:580},'Pen Complete Package':{IDR:2530000}}},
 {product:'NAD+',strength:'500 mg',packages:{'Cartridge Set':{IDR:1362000}}},
]});

test('retains independent product prices and never mutates the input catalogue',()=>{
 const source=fixture(),snapshot=structuredClone(source),result=applyCatalogAdditions(source);
 assert.deepEqual(source,snapshot);
 assert.deepEqual(result.prices[0],source.prices[0]);
 assert.deepEqual(result.prices[4],source.prices[4]);
 assert.equal(result.prices.length,source.prices.length);
 result.prices[1].packages['Cartridge Set'].IDR=1;
 assert.equal(source.prices[1].packages['Cartridge Set'].IDR,2099000);
});
test('Cagrilintide 3 mg and the Reta/Cagri combination expose only requested packages',()=>{
 const result=applyCatalogAdditions(fixture());
 assert.equal(result.prices[1].product,'Retatrutide + Cagrilintide');
 assert.equal(result.prices[1].strength,'10 mg + 1,5 mg');
 for(const row of result.prices.slice(1,3))assert.deepEqual(Object.keys(row.packages),['Cartridge Set','Pen Complete Package']);
 assert.equal(result.prices[2].strength,'3 mg');
 assert.equal(result.prices[2].packages['Cartridge Set'].IDR,1299000);
});
test('NAD+ 1000 mg Nasal Spray follows Cartridge prices in all seven currencies',()=>{
 const source=fixture(),result=applyCatalogAdditions(source),row=result.prices[3];
 assert.deepEqual(row.packages['Nasal Spray'],source.prices[3].packages['Cartridge Set']);
 assert.notEqual(row.packages['Nasal Spray'],source.prices[3].packages['Cartridge Set']);
 assert.equal(result.prices[4].packages['Nasal Spray'],undefined);
});
test('future Sheet changes propagate without hardcoded amounts or stale fallback',()=>{
 const source=fixture();source.prices[3].packages['Cartridge Set']={IDR:1654321,USD:150};
 const result=applyCatalogAdditions(source);
 assert.deepEqual(result.prices[3].packages['Nasal Spray'],{IDR:1654321,USD:150});
 source.prices[3].packages['Cartridge Set']={IDR_status:'out of stock'};
 assert.equal(applyCatalogAdditions(source).prices[3].packages['Nasal Spray'],undefined);
 assert.match(fullPricelist(result),/Nasal Spray: Rp1\.654\.321/);
});
test('failed sources stay failed and do not manufacture requested products',()=>{
 const failed={available:false,reason:'timeout',prices:[]};assert.equal(applyCatalogAdditions(failed),failed);
 const empty={available:true,prices:[]};assert.deepEqual(applyCatalogAdditions(empty),empty);
 assert.match(fullPricelist(failed),/belum bisa dibaca/);
});
test('pricelist renders the requested variants with exact current IDR and regional prices',()=>{
 const data=applyCatalogAdditions(fixture()),idr=fullPricelist(data),usd=fullPricelist(data,'USD');
 assert.match(idr,/\*Cagrilintide 3 mg\*\n\u2022 Cartridge Set: Rp1\.299\.000\n\u2022 Pen Complete Package: Rp2\.299\.000/);
 assert.match(idr,/\*Retatrutide \+ Cagrilintide 10 mg \+ 1,5 mg\*\n\u2022 Cartridge Set: Rp2\.099\.000\n\u2022 Pen Complete Package: Rp3\.099\.000/);
 assert.match(idr,/Nasal Spray: Rp1\.530\.000/);
 assert.match(usd,/Nasal Spray: USD 140/);
 assert.doesNotMatch(idr,/out of stock|tidak tersedia/);
});
test('canonical combination names and decimal dots are accepted without duplicating products',()=>{
 const source=fixture();source.prices[1].product='Retatrutide + Cagrilintide';source.prices[1].strength='10 mg + 1.5 mg';
 const once=applyCatalogAdditions(source),twice=applyCatalogAdditions(once);assert.deepEqual(twice,once);
});
