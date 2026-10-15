'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const {createContext,evaluate}=require('./ui-smoke');
const catalog=JSON.parse(fs.readFileSync(path.join(__dirname,'../research/bundle-catalog.json'),'utf8'));
const call=(app,method,...args)=>evaluate(app,`NAIAutoUI.${method}(${args.map(v=>JSON.stringify(v)).join(',')})`);
const groups=(app,c)=>JSON.parse(evaluate(app,`JSON.stringify(NAIAutoUI.libraryGroups(${JSON.stringify(c)}))`));
const get=(app,c,g)=>groups(app,c).find(x=>x.id===g);
const pool=(app,c)=>JSON.parse(evaluate(app,`JSON.stringify(NAIAutoUI.activePool(${JSON.stringify(c)}))`));
const specs=[['outfits','builtin2',292],['locations','builtin2',160]];
const app=createContext();
const original=JSON.parse(app.savedPreferences);
// Upgrade must preserve previous character selections and existing group ON/OFF.
original.characters[0].randomEnabled=true;
original.characters[0].randomCategories=['outfits','locations'];
original.characters[0].randomSequentialCategories=['outfits'];
original.builtinEnabled.outfits=false;
original.builtinEnabled.locations=false;
original.builtin2Enabled.characters=false;
delete original.builtin2Enabled.outfits;
delete original.builtin2Enabled.locations;

const upgrade=createContext('',[],JSON.stringify(original));
assert.strictEqual(get(upgrade,'characters','builtin2').enabled,false);
const controls=evaluate(upgrade,'JSON.stringify(state.characters.map(c=>[c.randomEnabled,c.randomCategories,c.randomSequentialCategories]))');
for(const [category,id,count] of specs){
 const g=get(upgrade,category,id);
 assert.strictEqual(g.entries.length,count);
 assert.strictEqual(g.enabled,false,'new group changed existing generation selection');
 assert.strictEqual(pool(upgrade,category).length,0);
}
for(const [category,id] of specs){
 assert(call(upgrade,'setGroupEnabled',category,id,true));
 assert(get(upgrade,category,id).entries.every(e=>pool(upgrade,category).some(x=>x.prompt===e.prompt)));
}
assert.strictEqual(evaluate(upgrade,'JSON.stringify(state.characters.map(c=>[c.randomEnabled,c.randomCategories,c.randomSequentialCategories]))'),controls);
// Generation takes one whole bundle, not a comma-split single word.
const first=get(upgrade,'outfits','builtin2').entries[0].prompt;
const generated=evaluate(upgrade,'NAIAutoUI.generateRandom(function(){return 0},0)');
assert.strictEqual(generated.characters[0].selections.outfits,first);
assert(generated.characters[0].prompt.includes(first));
for(const [category,id] of specs){
 const entry=get(upgrade,category,id).entries[0];
 assert(call(upgrade,'setEntryEnabled',category,id,entry.id,false));
 upgrade.document.querySelector('#autoDataCategory').value=category;
 call(upgrade,'openFullList',id);
 assert(call(upgrade,'saveLibraryEntry',category,'custom '+category+' '+id+', extra detail','',entry.id));
 assert(call(upgrade,'renameLibraryGroup',category,id,'내 '+category+' '+id));
}
// Missing and corrupt prompt drafts cannot lose bundled group controls/overrides.
for(const draft of ['', '{broken']){
 const reopened=createContext(draft,[],upgrade.savedPreferences);
 assert.strictEqual(evaluate(reopened,'JSON.stringify(state.characters.map(c=>[c.randomEnabled,c.randomCategories,c.randomSequentialCategories]))'),controls);
 for(const [category,id,count] of specs){
  const g=get(reopened,category,id);
  assert.strictEqual(g.enabled,true);assert.strictEqual(g.entries.length,count);
  assert.strictEqual(g.name,'내 '+category+' '+id);
  assert.strictEqual(g.entries[0].enabled,false);
  assert(g.entries[0].prompt.startsWith('custom '));
  assert(!pool(reopened,category).some(e=>e.prompt===g.entries[0].prompt));
 }
}
// Tag removal after an edit stays removed, including across fresh random IDs.
for(const [category,id,count] of specs){
 const entry=get(upgrade,category,id).entries[0];
 upgrade.document.querySelector('#autoDataCategory').value=category;
 call(upgrade,'openFullList',id);
 assert(call(upgrade,'removeLibraryEntry',category,entry.id));
 assert.strictEqual(get(createContext('',[],upgrade.savedPreferences),category,id).entries.length,count-1);
}
assert(call(upgrade,'setGroupEnabled','outfits','builtin2',false));
assert.strictEqual(get(createContext('',[],upgrade.savedPreferences),'outfits','builtin2').enabled,false);
assert(call(upgrade,'deleteLibraryGroup','locations','builtin2'));
assert(!get(createContext('',[],upgrade.savedPreferences),'locations','builtin2'));

const clothing=new Set(['cardigan','camisole','sweater','collared shirt','blazer','t-shirt','striped shirt','frilled shirt','jacket','tank top','sweater vest','trench coat','cropped jacket','blouse','off-shoulder shirt','hoodie','turtleneck sweater','suit jacket','waistcoat','crop top','aran sweater','peacoat','duffel coat','poncho','dress shirt','sleeveless turtleneck','dress','sweater dress','sundress','pink shirt','white shirt']);
for(const row of catalog){
 const tags=row.prompt.split(', ');
 assert(tags.length>=3);assert.strictEqual(new Set(tags).size,tags.length);
 assert(row.prompt.length<=500);
 if(row.category==='outfits')assert(tags.some(t=>clothing.has(t)),'accessory-only outfit: '+row.family);
 assert(!tags.includes('no humans'),'location would remove requested characters');
}
assert.strictEqual(catalog.filter(r=>r.category==='fantasy').length,20);
assert.strictEqual(catalog.filter(r=>r.category==='locations').length+20,160);
assert(catalog.filter(r=>r.category==='outfits').length<=300);
console.log('Curated bundle tests passed: counts, indivisible generation, safe upgrade, both groups ON/OFF/edit/rename/exclude/delete persistence, missing/corrupt drafts, and retained character settings.');
