'use strict';
const assert = require('assert');
const {createContext,evaluate}=require('./ui-smoke');
function call(app,method,...args){return evaluate(app,`NAIAutoUI.${method}(${args.map(x=>JSON.stringify(x)).join(',')})`);}
function groups(app,c){return JSON.parse(evaluate(app,`JSON.stringify(NAIAutoUI.libraryGroups(${JSON.stringify(c)}))`));}
function hide(app){['#characterRandomModal','#autoGroupActionModal','#autoEditModal','#autoFullListModal','#autoDataModal','#autoPreviewModal','#copyrightModal'].forEach(id=>app.document.querySelector(id).classList.add('hidden'));}
async function run(){
 const app=createContext();hide(app);
 evaluate(app,'state.characters[0].randomEnabled=true;NAIAutoUI.setCharacterRandomCategories(0,["characters","weather"],["characters"])');
 const before=evaluate(app,'JSON.stringify(state.characters.map(c=>[c.randomSettingsId,c.randomEnabled,c.randomCategories,c.randomSequentialCategories]))');
 const list=app.document.querySelector('#autoGroupList'),button=app.document.createElement('button');button.dataset.group='builtin2';
 const manage=app.document.createElement('button');manage.dataset.groupManage='builtin2';list.querySelectorAll=s=>s==='[data-group]'?[button]:s==='[data-group-manage]'?[manage]:[];call(app,'openData','characters');
 button.click();assert(!app.document.querySelector('#autoFullListModal').classList.contains('hidden'),'one tap did not open list');manage.click();
 assert(!app.document.querySelector('#autoGroupActionModal').classList.contains('hidden'),'builtin hold did not open actions');
 app.document.querySelector('#editAutoGroupEntries').click();
 assert(app.document.querySelector('#autoFullListSummary').textContent.includes('기본 2'));
 assert(!app.document.querySelector('#autoFullListModal').classList.contains('hidden'));
 manage.click();app.context.prompt=()=> '내 캐릭터';
 app.document.querySelector('#renameAutoGroupAction').click();
 assert.strictEqual(groups(app,'characters').find(g=>g.id==='builtin2').name,'내 캐릭터');
 const noDraft=createContext('{broken',[],app.savedPreferences);
 assert.strictEqual(groups(noDraft,'characters').find(g=>g.id==='builtin2').name,'내 캐릭터');
 manage.click();app.document.querySelector('#deleteAutoGroupAction').click();
 assert(!groups(app,'characters').some(g=>g.id==='builtin2'));
 assert(!groups(createContext('',[],app.savedPreferences),'characters').some(g=>g.id==='builtin2'));
 assert.strictEqual(evaluate(app,'JSON.stringify(state.characters.map(c=>[c.randomSettingsId,c.randomEnabled,c.randomCategories,c.randomSequentialCategories]))'),before);
 assert(call(app,'deleteLibraryGroup','characters','builtin'));
 assert.strictEqual(groups(app,'characters').length,0);
 call(app,'openFullList');
 assert.strictEqual(app.document.querySelector('#deleteAutoGroup').disabled,true);
 assert.strictEqual(app.document.querySelector('#saveAutoData').disabled,true);
 const user=call(app,'addGroup','characters','새 그룹');
 assert(call(app,'saveLibraryEntry','characters','new_character','my work',''));
 assert(groups(app,'characters').some(g=>g.id===user.id));
 assert(!groups(createContext(app.savedDraft,[],app.savedPreferences),'characters').some(g=>g.builtin));

 // All built-in categories support group names, per-entry ON/OFF, editing and permanent removal.
 const edit=createContext();hide(edit);
 for(const category of ['characters','outfits','locations','emotions','actions','compositions','weather']){
   app.document.querySelector('#autoDataCategory').value=category;
   assert(call(edit,'renameLibraryGroup',category,'builtin','내 '+category));
   const group=groups(edit,category).find(g=>g.id==='builtin'),entry=group.entries[0];
   assert(call(edit,'setEntryEnabled',category,'builtin',entry.id,false));
   assert.strictEqual(groups(edit,category).find(g=>g.id==='builtin').entries[0].enabled,false);
   const restored=createContext('',[],edit.savedPreferences);
   assert.strictEqual(groups(restored,category).find(g=>g.id==='builtin').entries[0].enabled,false);
   assert(call(edit,'setEntryEnabled',category,'builtin',entry.id,true));
   assert.strictEqual(groups(edit,category).find(g=>g.id==='builtin').entries[0].enabled,true);
 }
 edit.document.querySelector('#autoDataCategory').value='weather';call(edit,'openFullList','builtin');
 const weather=groups(edit,'weather')[0].entries[0],entryList=edit.document.querySelector('#autoDataList');
 const row=edit.document.createElement('button');row.dataset.entry=weather.id;
 const checkbox=edit.document.createElement('input');checkbox.dataset.entryEnable=weather.id;
 entryList.querySelectorAll=s=>s==='[data-entry]'?[row]:s==='[data-entry-enable]'?[checkbox]:[];
 call(edit,'openFullList','builtin');checkbox.checked=false;checkbox.onchange();
 assert(!call(edit,'activePool','weather').some(e=>e.id===weather.id));
 row.onclick({detail:1});edit.document.querySelector('#autoEditPrompt').value='custom rain';
 edit.document.querySelector('#confirmAutoEdit').click();
 assert(groups(edit,'weather')[0].entries.some(e=>e.prompt==='custom rain'&&e.enabled===false),'edit re-enabled excluded tag');
 checkbox.checked=true;checkbox.onchange();
 assert(call(edit,'activePool','weather').some(e=>e.prompt==='custom rain'));

 // Detailed editing stays on character panel and returns unsaved category/sequential choices intact.
 const detail=createContext();hide(detail);evaluate(detail,'openPanel(2)');
 const categoryList=detail.document.querySelector('#characterRandomCategoryList');
 const picked=detail.document.createElement('input');picked.dataset.characterRandomCategory='weather';picked.checked=true;
 const seq=detail.document.createElement('input');seq.dataset.characterSequentialCategory='weather';seq.checked=true;seq.disabled=false;
 const link=detail.document.createElement('button');link.dataset.characterRandomDetails='weather';
 categoryList.querySelectorAll=s=>s==='[data-character-random-category]'?[picked]:s==='[data-character-sequential-category]'?[seq]:s==='[data-character-random-details]'?[link]:[];
 call(detail,'openCharacterRandomSettings',0);link.click();
 assert.strictEqual(evaluate(detail,'state.activePanel'),2);
 assert(detail.document.querySelector('#characterRandomModal').classList.contains('hidden'));
 assert(!detail.document.querySelector('#autoDataModal').classList.contains('hidden'));
 assert.strictEqual(detail.document.querySelector('#autoDataCategory').value,'weather');
 detail.document.querySelector('#closeAutoDataModal').click();
 assert(!detail.document.querySelector('#characterRandomModal').classList.contains('hidden'));
 assert(/data-character-random-category="weather" checked/.test(categoryList.innerHTML));
 assert(/data-character-sequential-category="weather" checked/.test(categoryList.innerHTML));
 detail.document.querySelector('#applyCharacterRandom').click();
 assert.strictEqual(evaluate(detail,'JSON.stringify(state.characters[0].randomCategories)'),'["weather"]');
 assert.strictEqual(evaluate(detail,'JSON.stringify(state.characters[0].randomSequentialCategories)'),'["weather"]');
 const reopened=createContext(detail.savedDraft,[],detail.savedPreferences);
 assert.strictEqual(evaluate(reopened,'JSON.stringify(state.characters[0].randomCategories)'),'["weather"]');
 call(detail,'openCharacterRandomSettings',0);link.click();
 assert(call(detail,'closeTopModal'));assert(!detail.document.querySelector('#characterRandomModal').classList.contains('hidden'),'Back did not return to character settings');
 detail.document.querySelector('#cancelCharacterRandom').click();
 assert.strictEqual(evaluate(detail,'JSON.stringify(state.characters[0].randomCategories)'),'["weather"]');
 console.log('Random group/detail tests passed: visible builtin management, list/rename/delete, persistent group removal/names, empty-group recovery, all categories ON/OFF/editing, disabled-tag edit stability, and character detail return/apply/Back without resetting choices.');
}
run().catch(error=>{console.error(error);process.exitCode=1});

// The catalog is a single built-in group. Only the English prompt is sent.
{
 const a=createContext();
 const catalog=groups(a,'outfits').filter(g=>g.id==='outfitCatalog');
 assert.strictEqual(catalog.length,1);
 const rows=catalog[0].entries;
 assert.strictEqual(rows.length,160);
 assert.strictEqual(new Set(rows.map(e=>e.prompt)).size,160);
 assert.deepStrictEqual(rows.map(e=>[e.label,e.prompt]),JSON.parse(evaluate(a,'JSON.stringify(NAIOutfits.catalog.map(x=>[x.name,x.text]))')));
 call(a,'openData','outfits');
 call(a,'openFullList','outfitCatalog');
 assert(a.document.querySelector('#autoFullListSummary').textContent.includes('한글 의상 도감 · 160개'));
 for(const term of ['ㅁㅂㅅㄴ','마법 소녀','magical girl']){
   call(a,'searchEntries',term,false);
   assert(a.document.querySelector('#autoDataList').innerHTML.includes('마법소녀'));
 }
 for (const group of groups(a,'outfits')) call(a,'setGroupEnabled','outfits',group.id,group.id==='outfitCatalog');
 assert.strictEqual(call(a,'activePool','outfits').length,160);
 evaluate(a,'state.characters[0].fixedPrompt="hero";state.characters[0].randomEnabled=true;NAIAutoUI.setCharacterRandomCategories(0,["outfits"],["outfits"]);');
 for (let i=0;i<161;i++){
   const expected=rows[i%160].prompt;
   assert.strictEqual(a.context.NAIAutoUI.generateRandom(()=>.8,i).prompt,expected);
   assert.strictEqual(a.context.NAIAutoUI.buildRequest().characters[0].positive,'hero, '+expected);
 }
 call(a,'setCharacterRandomCategories',0,['outfits'],[]);
 for(let i=0;i<160;i++)assert.strictEqual(a.context.NAIAutoUI.generateRandom(()=>(i+.5)/160,0).prompt,rows[i].prompt);
 call(a,'setEntryEnabled','outfits','outfitCatalog',rows[0].id,false);
 const restored=createContext(a.savedDraft,[],a.savedPreferences);
 assert.strictEqual(call(restored,'activePool','outfits').length,159);
 assert(!call(restored,'activePool','outfits').some(e=>e.prompt===rows[0].prompt));
 call(restored,'setGroupEnabled','outfits','outfitCatalog',false);
 assert.strictEqual(call(createContext(restored.savedDraft,[],restored.savedPreferences),'activePool','outfits').length,0);
 assert.strictEqual(evaluate(restored,'NAIOutfits.catalog.length'),160);
 console.log('Outfit group tests passed: all 160 random and sequential draws, lookup, settings and restart.');
}

// Adding the optional pose group must not change an existing action pool.
{
 const fs=require('fs'), path=require('path');
 const assets=path.resolve(__dirname,'../app/src/main/assets');
 const tags={};
 require('vm').runInNewContext(fs.readFileSync(path.join(assets,'tag-data.js'),'utf8'),{window:tags});
 const general=new Set(tags.NAITagData.split('\n').filter(t=>t.startsWith('g')).map(t=>t.slice(1).replace(/_/g,' ')));
 const a=createContext(), api=a.context.NAIAutoUI;
 const original=fs.readFileSync(path.join(assets,'random/action.txt'),'utf8').trim().split(/\r?\n/);
 assert.deepStrictEqual(Array.from(api.activePool('actions'),e=>e.prompt),original);
 const group=groups(a,'actions').find(g=>g.id==='builtin2');
 assert.strictEqual(group.name,'캐릭터 포즈');
 assert.strictEqual(group.enabled,false);
 const rows=group.entries;
 assert.strictEqual(rows.length,80);
 assert.strictEqual(new Set(rows.map(e=>e.label)).size,80);
 assert.strictEqual(new Set(original.concat(rows.map(e=>e.prompt)).map(p=>p.replace(/_/g,' '))).size,original.length+80);
 assert.strictEqual(rows.filter(e=>!e.prompt.includes(',')).length,72);
 for(const row of rows){
   const parts=row.prompt.split(', ');
   assert(parts.length<=2 && parts.every(t=>general.has(t)),row.prompt);
 }
 api.openData('actions');
 api.openFullList('builtin2');
 for(const [q,tag] of [['ㅇㄹㅈ','wariza'],['요코즈와리','yokozuwari'],['손가락하트','finger heart'],['finger_heart','finger heart'],['정좌','seiza, hands on lap']]){
   api.searchEntries(q,false);
   assert(a.document.querySelector('#autoDataList').innerHTML.includes(tag),q);
 }
 api.setGroupEnabled('actions','builtin2',true);
 assert.strictEqual(api.activePool('actions').length,original.length+80);
 api.setGroupEnabled('actions','builtin',false);
 evaluate(a,'state.characters[0].fixedPrompt="hero";state.characters[0].randomEnabled=true;NAIAutoUI.setCharacterRandomCategories(0,["actions"],["actions"]);');
 rows.forEach((row,i)=>{
   assert.strictEqual(api.generateRandom(()=>0,i).prompt,row.prompt);
   assert.strictEqual(api.buildRequest().characters[0].positive,'hero, '+row.prompt);
 });
 api.setCharacterRandomCategories(0,['actions'],[]);
 rows.forEach((row,i)=>assert.strictEqual(api.generateRandom(()=>(i+.5)/80,0).prompt,row.prompt));
 api.setEntryEnabled('actions','builtin2',rows[0].id,false);
 const restart=createContext(a.savedDraft,[],a.savedPreferences);
 assert.strictEqual(call(restart,'activePool','actions').length,79);
 assert(!call(restart,'activePool','actions').some(e=>e.prompt==='wariza'));
 // Simulate a saved installation without the new group, using only a custom action.
 const old=JSON.stringify({version:8,autoLibrary:{version:2,groups:{actions:[{id:'custom',name:'내 행동',enabled:true,entries:['my pose']}]}}});
 const legacy=createContext(old,[],JSON.stringify({version:1,characters:[],builtinEnabled:{actions:false},builtin2Enabled:{outfits:true}}));
 assert.deepStrictEqual(Array.from(call(legacy,'activePool','actions'),e=>e.prompt),['my pose']);
 assert(groups(legacy,'outfits').find(g=>g.id==='builtin2').enabled);
 console.log('Pose group passed: opt-in upgrade, general tags, Korean lookup, 80 sequential/random prompts, persistence.');
}

// A 0.11.58 profile with an edited outfit and two enabled location groups.
{
 const old=JSON.stringify({version:1,characters:[],builtinEnabled:{outfitCatalog:false},
   builtin2Enabled:{locations:true,actions:true},
   builtinEdits:{outfits:{outfitCatalog:{'outfitCatalog:메이드':{prompt:'my maid'}}}},
   entryDisabled:{outfits:{outfitCatalog:['outfitCatalog:메이드']}}});
 const a=createContext('',[],old), api=a.context.NAIAutoUI;
 const outfit=groups(a,'outfits').find(g=>g.id==='outfitCatalog');
 const maid=outfit.entries.find(e=>e.label==='메이드');
 assert(!outfit.enabled && !maid.enabled && maid.prompt==='my maid');
 assert(groups(a,'actions').find(g=>g.id==='builtin2').enabled);
 assert(groups(a,'locations').find(g=>g.id==='builtin2').enabled);
 const fs=require('fs'), path=require('path'), tags={};
 require('vm').runInNewContext(fs.readFileSync(path.resolve(__dirname,'../app/src/main/assets/tag-data.js'),'utf8'),{window:tags});
 const dictionary=new Set(tags.NAITagData.split('\n').filter(t=>t[0]==='g').map(t=>t.slice(1).replace(/_/g,' ')));
 const specs=[
   ['compositions',40,'ㅅㅅㅈ','vanishing point'],
   ['locations',60,'철길 건널목','railroad crossing, railroad tracks'],
   ['emotions',48,'아련한 미소','sad smile'],
   ['weather',40,'dappled_sunlight','dappled sunlight']
 ];
 const rowsByCategory={};
 evaluate(a,'state.characters[0].fixedPrompt="hero"; state.characters[0].randomEnabled=true;');
 for(const [c,count,q,prompt] of specs){
   const id=c+'Catalog', gs=groups(a,c), group=gs.find(g=>g.id===id);
   assert.strictEqual(group.enabled,false);
   const rows=rowsByCategory[c]=group.entries;
   assert.strictEqual(rows.length,count);
   assert.strictEqual(new Set(rows.map(e=>e.label)).size,count);
   const keys=new Set(gs.filter(g=>g.id!==id).flatMap(g=>g.entries.map(e=>e.prompt.replace(/_/g,' '))));
   for(const e of rows){
     assert(!keys.has(e.prompt),e.prompt);
     keys.add(e.prompt);
     assert(e.prompt.split(', ').every(t=>dictionary.has(t)),e.prompt);
   }
   api.openData(c);
   api.openFullList(id);
   api.searchEntries(q,false);
   const html=a.document.querySelector('#autoDataList').innerHTML;
   assert.strictEqual((html.match(/data-entry="/g)||[]).length,1,q);
   assert(html.includes(prompt),q);
   for (const g of gs) api.setGroupEnabled(c,g.id,g.id===id);
   assert.strictEqual(api.activePool(c).length,count);
   api.setCharacterRandomCategories(0,[c],[c]);
   rows.forEach((e,i)=>{
     assert.strictEqual(api.generateRandom(()=>0,i).prompt,e.prompt);
     assert.strictEqual(api.buildRequest().characters[0].positive,'hero, '+e.prompt);
   });
   api.setCharacterRandomCategories(0,[c],[]);
   rows.forEach((e,i)=>assert.strictEqual(api.generateRandom(()=>(i+.5)/rows.length,0).prompt,e.prompt));
 }
 const keys=Object.keys(rowsByCategory);
 api.setCharacterRandomCategories(0,keys,[]);
 const req=api.generateRandom(()=>0,0).characters[0];
 for(const c of keys) assert.strictEqual(req.selections[c],rowsByCategory[c][0].prompt);
 api.setEntryEnabled('locations','locationsCatalog',rowsByCategory.locations[0].id,false);
 api.setGroupEnabled('weather','weatherCatalog',false);
 const restart=createContext(a.savedDraft,[],a.savedPreferences);
 for(const [c,count] of specs){
   assert.strictEqual(call(restart,'activePool',c).length,c==='weather'?0:c==='locations'?count-1:count);
 }
 console.log('All four optional scene groups passed: upgrade, dictionary, search, random and sequential prompts, restart.');
}

// Exercise all three stock groups. Old names must not return via the bundled fallback.
{
 const app=createContext(), api=app.context.NAIAutoUI;
 const stock=groups(app,'outfits');
 const all=stock.flatMap(g=>g.entries);
 assert.strictEqual(all.length,72+292+160);
 for(const e of all){
   assert(!/helmet|armor|armour|military uniform|track suit|combat boots|cycling|ski goggles|wetsuit|knee-length cycling shorts|track pants|tactical clothes|snowboard|chest guard|chest protector|breastplate|pauldrons/i.test(e.prompt.replace(/_/g,' ')),e.prompt);
 }
 const outfits=stock.find(g=>g.id==='outfitCatalog').entries;
 const lookup=name=>outfits.find(e=>e.label===name).prompt;
 for(const name of ['배구 선수','테니스 선수','피겨 스케이터','육상 선수','발레리나','리듬체조 선수','요가복','롤러 디스코']){
   assert(!/hood|goggles|mask|hat\b|visor|helmet|coat|jacket/.test(lookup(name)));
 }
 assert(lookup('배구 선수').includes('tight shirt, short shorts'));
 assert(lookup('테니스 선수').includes('sleeveless shirt, pleated skirt'));
 for(const name of ['발레코어','리본 코케트','오프숄더 니트','어깨트임 원피스','프렌치 걸리','페어리코어'])assert(lookup(name));
 for(const name of ['갑옷','기사 드레스','사이클','스노보더','승마','전술 요원'])assert.strictEqual(app.context.NAIOutfits.search(name).length,0);
 const saved=JSON.stringify({version:1,characters:[],builtinEdits:{outfits:{outfitCatalog:{
   'outfitCatalog:기사 드레스':{prompt:'my own gown'},
   'outfitCatalog:배구 선수':{prompt:'volleyball uniform, shorts, knee pads, sneakers'}
 }}},entryDisabled:{outfits:{outfitCatalog:['outfitCatalog:기사 드레스']}}});
 const old=createContext('',[],saved);
 const upgraded=groups(old,'outfits').find(g=>g.id==='outfitCatalog').entries;
 assert(upgraded.some(e=>e.prompt==='my own gown'&&!e.enabled));
 assert.strictEqual(upgraded.find(e=>e.label==='배구 선수').prompt,lookup('배구 선수'));
 assert(!old.context.NAIAutoUI.activePool('outfits').some(e=>e.prompt==='my own gown'));
 console.log('Wardrobe refresh passed: catalog, basic, coordinates, light sportswear, old edit preservation.');
}
