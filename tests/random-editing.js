'use strict';
const assert = require('assert');
const { createContext, evaluate } = require('./ui-smoke');

function select(app, category, group) {
  app.document.querySelector('#autoDataCategory').value = category;
  evaluate(app, `NAIAutoUI.openFullList(${JSON.stringify(group)})`);
}
function firstRowId(app) {
  return /data-entry="([^"]+)"/.exec(app.document.querySelector('#autoDataList').innerHTML)[1];
}
function pool(app, category) {
  return JSON.parse(evaluate(app, `JSON.stringify(NAIAutoUI.activePool(${JSON.stringify(category)}))`));
}
function edit(app, category, value, work, id) {
  return evaluate(app, `NAIAutoUI.saveLibraryEntry(${JSON.stringify(category)},${JSON.stringify(value)},${JSON.stringify(work)},${JSON.stringify(id)})`);
}

async function run() {
  const app = createContext();
  evaluate(app, 'state.characters[0].randomEnabled=true;NAIAutoUI.setCharacterRandomCategories(0,["characters","outfits"],["outfits"])');
  const controlsBefore = evaluate(app, 'JSON.stringify(state.characters.map(c=>[c.randomSettingsId,c.randomEnabled,c.randomCategories,c.randomSequentialCategories]))');
  select(app, 'characters', 'builtin2');
  const originalId = firstRowId(app);
  const originalPrompt = pool(app,'characters').find(e=>e.id===originalId).prompt;

  // Bind the actual displayed row and exercise its hold gesture, edit modal and confirmation.
  const list = app.document.querySelector('#autoDataList');
  const row = app.document.createElement('button'); row.dataset.entry = originalId;
  const realQuerySelectorAll = list.querySelectorAll;
  list.querySelectorAll = () => [row];
  evaluate(app, 'NAIAutoUI.openFullList("builtin2")');
  row.onpointerdown({clientX:20,clientY:40});
  await new Promise(resolve => setTimeout(resolve,570));
  row.onpointerup({clientX:20,clientY:40});
  assert.strictEqual(app.document.querySelector('#autoEditModal').classList.contains('hidden'), false);
  assert.strictEqual(app.document.querySelector('#autoEditPrompt').disabled, false);
  assert.strictEqual(app.document.querySelector('#autoEditCopyright').disabled, false);
  assert.strictEqual(app.document.querySelector('#confirmAutoEdit').classList.contains('hidden'), false);
  app.document.querySelector('#autoEditPrompt').value = 'custom_character_(reverse:1999)';
  app.document.querySelector('#autoEditCopyright').value = 'custom reverse';
  app.document.querySelector('#confirmAutoEdit').click();
  // Restore the real lookup so later renders do not receive the stubbed row.
  list.querySelectorAll = realQuerySelectorAll;
  assert(pool(app,'characters').some(e=>e.prompt==='custom_character_(reverse:1999)' && e.copyright==='custom reverse'));
  assert(!pool(app,'characters').some(e=>e.prompt===originalPrompt));
  assert(app.document.querySelector('#autoDataList').innerHTML.includes('custom_character_'));
  assert(evaluate(app, 'NAIAutoUI.copyrightGroups().some(g=>g.label==="custom reverse")'));
  assert.strictEqual(evaluate(app, 'JSON.stringify(state.characters.map(c=>[c.randomSettingsId,c.randomEnabled,c.randomCategories,c.randomSequentialCategories]))'), controlsBefore);

  const restarted = createContext('', [], app.savedPreferences);
  assert(pool(restarted,'characters').some(e=>e.prompt==='custom_character_(reverse:1999)'));
  assert(!pool(restarted,'characters').some(e=>e.prompt===originalPrompt));
  select(restarted,'characters','builtin2');
  const modified = pool(restarted,'characters').find(e=>e.prompt==='custom_character_(reverse:1999)');
  assert(edit(restarted,'characters','changed_again','another work',modified.id));
  const twice = createContext('{broken',[],restarted.savedPreferences);
  assert(pool(twice,'characters').some(e=>e.prompt==='changed_again'&&e.copyright==='another work'));
  assert(!pool(twice,'characters').some(e=>e.prompt==='custom_character_(reverse:1999)'));
  select(twice,'characters','builtin2');
  const changed = pool(twice,'characters').find(e=>e.prompt==='changed_again');
  assert(evaluate(twice,`NAIAutoUI.removeLibraryEntry("characters",${JSON.stringify(changed.id)})`));
  const deleted = createContext('',[],twice.savedPreferences);
  assert(!pool(deleted,'characters').some(e=>[originalPrompt,'changed_again'].includes(e.prompt)), 'delete after rename restored original');

  // Every original builtin category, plus builtin 2, can be edited and then removed.
  for (const category of ['characters','outfits','locations','emotions','actions','compositions','weather']) {
    select(app,category,'builtin');
    const id = firstRowId(app), name = 'edited_'+category;
    assert(edit(app,category,name,'edited work',id), category+' rejected builtin edit');
    assert(pool(app,category).some(e=>e.prompt===name));
    assert(evaluate(app,`NAIAutoUI.removeLibraryEntry(${JSON.stringify(category)},${JSON.stringify(id)})`));
    assert(!pool(createContext('',[],app.savedPreferences),category).some(e=>e.prompt===name));
  }
  const user = createContext();
  evaluate(user,'NAIAutoUI.addGroup("outfits","my tags")');
  const added = edit(user,'outfits','first dress','','');
  assert(added);
  assert(edit(user,'outfits','second dress','',added.id));
  const userRestart = createContext(user.savedDraft,[],user.savedPreferences);
  assert(pool(userRestart,'outfits').some(e=>e.prompt==='second dress'));
  const userGroupId = evaluate(userRestart,'state.autoLibrary.groups.outfits[0].id');
  select(userRestart,'outfits',userGroupId);
  assert(evaluate(userRestart,`NAIAutoUI.removeLibraryEntry("outfits",${JSON.stringify(added.id)})`));
  assert(!pool(createContext(userRestart.savedDraft,[],userRestart.savedPreferences),'outfits').some(e=>e.prompt==='second dress'));

  // Direct additions to both bundled character groups use the same persistent overlay.
  const direct=createContext();
  for (const groupId of ['builtin','builtin2']) {
    select(direct,'characters',groupId);
    const button=direct.document.querySelector('#saveAutoData');
    assert.strictEqual(button.disabled,false);
    const getGroup=app=>JSON.parse(evaluate(app,'JSON.stringify(NAIAutoUI.libraryGroups("characters"))')).find(g=>g.id===groupId);
    const before=getGroup(direct).entries.length;
    const tag='test_new_'+groupId+'_(reverse:1999)';
    direct.document.querySelector('#autoDataPrompt').value=tag;
    direct.document.querySelector('#autoDataCopyright').value='Reverse:1999';
    button.click();
    assert.strictEqual(direct.document.querySelector('#autoDataCopyright').value,'Reverse:1999');
    assert.strictEqual(getGroup(direct).entries.length,before+1);
    assert(getGroup(direct).entries.some(e=>e.prompt===tag&&e.copyright==='Reverse:1999'));
    assert(direct.document.querySelector('#autoDataList').innerHTML.includes(tag));
    assert.strictEqual(edit(direct,'characters',tag,'Reverse:1999',''),null);
    assert.strictEqual(getGroup(direct).entries.length,before+1);
    const restored=createContext('',[],direct.savedPreferences);
    assert(getGroup(restored).entries.some(e=>e.prompt===tag));
  }

  // Remember the add form independently of the selected group, current draft and entry editor.
  const workApp=createContext();
  select(workApp,'characters','builtin2');
  const get=id=>workApp.document.querySelector('#'+id);
  const choice=workApp.document.createElement('button');
  choice.dataset.workChoice='0';
  get('autoWorkChoices').querySelectorAll=selector=>selector==='[data-work-choice]'?[choice]:[];
  get('autoDataWorkPick').click();
  get('autoWorkSearch').value='reverse:1999';
  get('autoWorkSearch').oninput();
  choice.click();
  assert.strictEqual(get('autoDataCopyright').value,'Reverse:1999');
  assert.strictEqual(get('autoEntrySearch').value,'Reverse:1999');
  for(const name of ['first new member','second new member']){
    get('autoDataPrompt').value=name;
    get('saveAutoData').click();
    assert(get('autoDataList').innerHTML.includes(name));
    assert.strictEqual(get('autoEntrySearch').value,'Reverse:1999');
    assert(pool(workApp,'characters').some(e=>e.prompt===name&&e.copyright==='Reverse:1999'));
  }
  const restart=createContext('',[],workApp.savedPreferences);
  select(restart,'characters','builtin');
  assert.strictEqual(restart.document.querySelector('#autoDataCopyright').value,'Reverse:1999');
  assert.strictEqual(restart.document.querySelector('#autoEntrySearch').value,'Reverse:1999');
  select(workApp,'outfits','builtin');
  assert.strictEqual(get('autoEntrySearch').value,'');
  select(workApp,'characters','builtin2');
  assert.strictEqual(get('autoEntrySearch').value,'Reverse:1999');
  get('autoEntrySearch').value='';get('autoEntrySearch').oninput();
  select(workApp,'characters','builtin');
  assert.strictEqual(get('autoDataCopyright').value,'Reverse:1999');
  assert.strictEqual(get('autoEntrySearch').value,'');
  for(const title of ['새 작품 2 <Test>','']){
    get('autoDataCopyright').value=title;
    get('autoDataCopyright').oninput();
    evaluate(workApp,'NAIDraft.flush()');
    const reopened=createContext(workApp.savedDraft,[],workApp.savedPreferences);
    select(reopened,'characters','builtin2');
    assert.strictEqual(reopened.document.querySelector('#autoDataCopyright').value,title);
    assert.strictEqual(reopened.document.querySelector('#autoEntrySearch').value,'');
  }

  // Invalid edits retain the original and a failed large draft cannot lose the builtin override.
  const safe = createContext(); select(safe,'weather','builtin');
  const target = firstRowId(safe), before = JSON.stringify(pool(safe,'weather'));
  assert.strictEqual(edit(safe,'weather','   ','',target), null);
  const duplicate = pool(safe,'weather').find(e=>e.id!==target).prompt;
  assert.strictEqual(edit(safe,'weather',duplicate,'',target), null);
  assert.strictEqual(JSON.stringify(pool(safe,'weather')), before);
  safe.bridge.saveDraft = () => false;
  assert(edit(safe,'weather','survives_failed_draft','',target));
  assert(pool(createContext('',[],safe.savedPreferences),'weather').some(e=>e.prompt==='survives_failed_draft'));
  console.log('Random editing tests passed: hold-to-edit UI, all builtin categories, builtin 2, user groups, rename then delete, restart and damaged draft, duplicates and random control preservation.');
}
run().catch(error=>{console.error(error);process.exitCode=1});
