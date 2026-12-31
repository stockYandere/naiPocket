(function () {
  'use strict';
  let size=[1,3].includes(state.autoSettings?.groupSize) ? state.autoSettings.groupSize : 2;
  const peopleLabel=()=>['','한 명','두 명','세 명'][size];
  const countTag=()=>size===1?'1girl':size+'girls';
  const settingsKey=()=>['','solo','duo','trio'][size];
  let catalog, groups, builtins, fields, traits;
  function selectCatalog() {
    catalog=size===1 ? window.NAISoloCatalog : size===3 ? window.NAITrioCatalog : window.NAIDuoCatalog;
    groups=catalog.groups.concat('내 패키지');
    builtins=new Map(catalog.rows.map(row=>[row.id,row]));
    fields=['title','scene',...['a','b','c'].slice(0,size)];
    traits=new Map(catalog.rows.map(row=>[row.id,describe(row)]));
  }
  selectCatalog();
  const groupLabel = group => catalog.labels[group] || group;
  const identity = NAIAutoUI.characterIdentity;
  const known = new Set(NAIAutoUI.builtinCharacterNames().map(identity));
  const q = id => document.querySelector('#' + id);
  const last = {id:'', pair:''};
  let bagKey = '', regularBag = [], kissBag = [], position = 0, kissAt = 0;

  // Save catalog edits and the latest pair independently of regular character slots.
  function settings() {
    const auto = state.autoSettings;
    if (!auto[settingsKey()] || typeof auto[settingsKey()] !== 'object' || Array.isArray(auto[settingsKey()])) auto[settingsKey()] = {};
    const data = auto[settingsKey()];
    for (const k of ['off','stars','changes','confirmed']) if (!Array.isArray(data[k])) data[k] = [];
    return data;
  }
  function active() { return state.autoSettings?.[settingsKey()]?.enabled === true; }
  function save(change) {
    const data = settings(), before = JSON.stringify(data);
    change(data);
    NAIDraft.mark();
    if (NAIDraft.flush()) return true;
    state.autoSettings[settingsKey()] = JSON.parse(before);
    NAIDraft.mark();
    toast(size+'인 설정 저장 실패 · 저장 공간을 확인해 주세요.');
    return false;
  }
  function toggle(list, value) {
    const i = list.indexOf(value);
    if (i < 0) list.push(value);
    else list.splice(i, 1);
  }
  function allRows() {
    const edits = new Map();
    for (const row of settings().changes) {
      if (!row || typeof row.id !== 'string' || !fields.every(k => typeof row[k] === 'string' && row[k].trim())) continue;
      const base = builtins.get(row.id);
      if (base || /^user-/.test(row.id)) edits.set(row.id, {...row, group:base ? base.group : '내 패키지'});
    }
    return catalog.rows.map(row => edits.get(row.id) || row).concat([...edits.values()].filter(row => !builtins.has(row.id)));
  }
  function eligibleRows() {
    const cfg = settings(), stars = new Set(cfg.stars);
    return allRows().filter(row => !cfg.off.includes(row.group) && (!cfg.onlyStars || stars.has(row.id)));
  }

  // An entry can contain an old outfit, position or cosplay tag. Use the name only.
  function nameOf(entry) {
    const names = [], plain = [];
    let male = false, female = false;
    NAIPromptCleanup.walk(entry.prompt, false, (tag, negative) => {
      if (negative) return;
      tag = tag.replace(/^character\s*:\s*/i, '').replace(/[ _]*\(cosplay\)$/i,'').trim();
      const key = identity(tag);
      if (NAICharacterExclusions.isExcluded(key) || /^(?:\d*boys?|male|man|men|male_focus|player_character_\(miside\))$/.test(key)) {
        male = true;
      } else if (/^(?:1?girl|female|woman)$/.test(key)) female = true;
      else if (known.has(key) || /_\(.+\)$/.test(key) && !/_\((?:style|medium|cosplay|place)\)$/.test(key)) names.push(tag);
      else if (!/^(?:solo|solo_focus|multiple_girls|\d+girls|female_focus|artist:.*|copyright:.*|cosplay)$/.test(key)) plain.push(tag);
    });
    if (male || names.length > 1) return null;
    const name = names[0] || plain[0];
    if (!name || /[|\n]/.test(name)) return null;
    const key = identity(name);
    return {name, key, work:entry.copyright || '', female:female || known.has(key)};
  }
  let peopleCache;
  function pool() {
    const source = NAIAutoUI.characterPool(), flags = JSON.stringify(settings().confirmed);
    if (peopleCache && peopleCache.source === source && peopleCache.flags === flags) return peopleCache.people;
    const map = new Map(), confirmed = new Set(settings().confirmed);
    for (const entry of source) {
      const item = nameOf(entry);
      if (item && (!map.has(item.key) || item.female)) map.set(item.key, item);
    }
    const candidates = [...map.values()];
    const people = {available:candidates.filter(c => c.female || confirmed.has(c.key)),
      unknown:candidates.filter(c => !c.female)};
    peopleCache = {source,flags,people};
    return people;
  }
  function problem(people, rows, pair=locked()) {
    if (!manualMain().trim()) return '메인 프롬프트를 입력해 주세요.';
    if (!pair && people.available.length < size) return size+'인 후보 부족 · 그룹·작품 필터와 인물 설정 확인';
    if (!rows.length) return size+'인 설정에서 사용할 패키지를 선택해 주세요.';
    return '';
  }
  function mixEnabled() { return settings().mixEnabled === true; }
  function batchMode() {
    if (!mixEnabled()) return locked() ? 'fixed' : 'random';
    return settings().mixRows?.some?.(r => r?.random === true) ? 'mixed' : 'fixed';
  }
  function autoPlan(total, start=0, first=0) {
    if (!mixEnabled()) return null;
    const rows = settings().mixRows;
    if (!Array.isArray(rows) || rows.some(r=>!r || (r.random !== true && !validPair(r.names)))) return null;
    return NAIDuoMix.plan(NAIDuoMix.remainingRows(rows,first),total,start);
  }
  function validate(auto=false) {
    if (auto && mixEnabled()) {
      const batch = autoPlan(state.autoSettings.count);
      if (!batch) return '조합별 비율과 인물을 확인해 주세요.';
      const needsPool = batch.blocks.some(block=>block.random && block.count>0);
      return needsPool ? problem(pool(),eligibleRows(),null) : problem(null,eligibleRows(),true);
    }
    return problem(pool(),eligibleRows());
  }
  // Keep the shuffle as the tie breaker. A skipped card keeps its place
  // near the front, so common poses do not pile up at the end of a cycle.
  const recent = [];
  function describe(row) {
    const action = row.motion || row.a.match(/(?:source|target|mutual)#([^,]+)/)?.[1] || '';
    const family = [
      /hug|arms around|embrace/, /another's (?:hand|wrist)|holding hands|interlocked fingers|hand to hand|guiding hand|pinky swear/,
      /cheek|another's (?:face|chin)/, /another's hair|headpat|another's head/,
      /eye contact|looking at another|facing another/, /feeding|sharing food/,
      /carry|carrying|piggyback|lifting person/, /chasing|running|racing/,
      /kiss/, /another's shoulder|another's arm/, /dancing|spinning/
    ].findIndex(pattern => pattern.test(action));
    // User edits are free-form and can change the original pose and setting.
    const setting = builtins.get(row.id)===row ? row.setting || row.id.split('-')[0] : row.scene;
    const frame = size===1 ? row.mood : row.scene.split(', ').pop();
    return {id:row.id, group:row.group, setting, action, family, frame};
  }
  function penalty(card) {
    if (card.id === last.id) return Infinity;
    let score=0;
    for (let i=0; i<recent.length; i++) {
      const prev=recent[i];
      if (card.setting===prev.setting) score+=12-i;
      if (i<6 && card.action && card.action===prev.action) score+=2*(6-i);
      if (i<3 && card.family>=0 && card.family===prev.family) score+=3-i;
      if (i<2 && card.frame===prev.frame) score+=2-i;
      if (i===0 && card.group===prev.group) score++;
    }
    return score;
  }
  function take(bag, rows) {
    if (!bag.length) {
      for (const row of rows) bag.push(row.id);
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [bag[i],bag[j]] = [bag[j],bag[i]];
      }
    }
    // Resolve current rows by ID even if the user edited one after shuffling.
    const byId = new Map(rows.map(row=>[row.id,row]));
    let best, index, min=Infinity;
    for (let i=bag.length-1; i>=0; i--) {
      const row=byId.get(bag[i]);
      const card=builtins.get(row.id)===row ? traits.get(row.id) : describe(row);
      const score=penalty(card);
      if (!best || score<min) {
        best=card; index=i; min=score;
        if (!score) break;
      }
    }
    bag.splice(index,1);
    recent.unshift(best);
    if (recent.length>12) recent.pop();
    last.id=best.id;
    return byId.get(best.id);
  }
  // A random phase gives one lip kiss per 50 draws from the default set.
  // Keep explicit favorites and user-written packages under the user's control.
  function drawRow(rows) {
    const normal=[], rare=[];
    const favorites=settings().onlyStars;
    for (const row of rows) {
      const lip = size===2 && !favorites && row===builtins.get(row.id) && /#(?:tiptoe )?kiss(?:,|$)/.test(row.a);
      (lip ? rare : normal).push(row);
    }
    const key = JSON.stringify([normal.map(r=>r.id),rare.map(r=>r.id)]);
    if (key!==bagKey) {
      regularBag=[]; kissBag=[]; position=0;
      kissAt=Math.floor(Math.random()*50);
      bagKey=key;
    }
    if (rare.length && (!normal.length || position++ % 50===kissAt)) return take(kissBag,rare);
    return take(regularBag,normal);
  }
  // Use the actual character editors. Keep the regular slot set separate from the
  // current pair so a scheduled save cannot overwrite the user's normal setup.
  let original = null;
  function regular() { return original || state; }
  function installSlots(slots) {
    if (!original) {
      original = {
        characters:state.characters, positionMode:state.positionMode,
        positionsInitialized:state.positionsInitialized, positionEditorIndex:state.positionEditorIndex,
        currentCharacterIndex:state.currentCharacterIndex, currentCharTab:state.currentCharTab
      };
    }
    state.characters = slots.map(slot => NAICharacters.normalizeCharacter(slot));
    state.positionMode = 'ai';
    state.positionsInitialized = false;
    state.currentCharacterIndex = state.currentCharacterIndex < slots.length ? state.currentCharacterIndex : 0;
    state.positionEditorIndex = state.currentCharacterIndex;
    state.currentCharTab = 'positive';
    if (state.activePanel === 2) openPanel(2);
  }
  function restoreSlots() {
    if (!original) return;
    Object.assign(state,original);
    original = null;
    if (state.activePanel === 2) openPanel(2);
  }
  function prepareManualEdit() {
    if (!active()) return true;
    if (state.generating) {
      toast(size+'인 생성을 멈춘 뒤 적용해 주세요.');
      return false;
    }
    return setActive(false);
  }
  // Only remove text that we inserted. The same words in a user's prompt are
  // never removal candidates. Each inserted tag owns its preceding delimiter.
  let previousMain = state.mainPositive;
  function trackMain() {
    const current = state.mainPositive;
    const marks = state.autoSettings?.[settingsKey()]?.sceneMarks;
    if (Array.isArray(marks) && previousMain !== current) {
      // Retain unchanged ranges on either side of a text edit. Once edited, a
      // tag belongs to the user, even if it still resembles the package tag.
      let left = 0, end = previousMain.length;
      const delta = current.length - end;
      while (left < end && previousMain[left] === current[left]) left++;
      while (end > left && end + delta > left && previousMain[end-1] === current[end+delta-1]) end--;
      state.autoSettings[settingsKey()].sceneMarks = marks.filter(mark => {
        if (mark.at >= end) mark.at += delta;
        else if (mark.at + mark.text.length > left) return false;
        return true;
      });
    }
    previousMain = current;
  }
  function manualMain(removed) {
    trackMain();
    let main = state.mainPositive;
    const marks = state.autoSettings?.[settingsKey()]?.sceneMarks;
    if (!Array.isArray(marks)) return main;
    for (let i=marks.length-1; i>=0; i--) {
      const {at,text,separator} = marks[i], end = at + text.length;
      if (main.slice(at,end) !== text || !/^\s*(?:,|\n|$)/.test(main.slice(end))) continue;
      const before = main.slice(0,at);
      if (before.trim() && !/[,\n]\s*$/.test(before)) continue;
      // An insertion just before a tag can change its delimiter, e.g. when
      // appending one more manual tag at the end of the first line.
      const delimiter = before.endsWith(separator) ? separator : (before.match(/,\s*$|\n[ \t]*$/) || [''])[0];
      if (removed) removed.unshift(text);
      main = before.slice(0,before.length-delimiter.length) + main.slice(end);
    }
    return main;
  }
  function syncMain() {
    previousMain = state.mainPositive;
    if (state.activePanel === 1 && state.currentMainTab === 'positive') {
      const input = q('mainPrompt');
      if (input && input.value !== previousMain) {
        const {selectionStart, selectionEnd, scrollTop} = input;
        input.value = previousMain;
        if (input.setSelectionRange) input.setSelectionRange(selectionStart,selectionEnd);
        input.scrollTop = scrollTop;
      }
    }
  }
  function sceneKey(tag) { return tag.trim().toLowerCase().replace(/[ _]+/g,' '); }
  function sceneTags(scene, main) {
    const seen = new Set();
    NAIPromptCleanup.walk(main,false,(tag,negative) => {
      if (!negative) seen.add(sceneKey(tag));
    });
    const extra = NAIPromptCleanup.mapTags(scene,false,tag => {
      const key = sceneKey(tag);
      if (seen.has(key)) return '';
      seen.add(key);
      return tag;
    });
    return NAIPromptCleanup.split(extra).map(part => part.trim()).filter(Boolean);
  }
  function installScene(scene) {
    let main = manualMain();
    const marks = [];
    for (const text of sceneTags(scene, main)) {
      const separator = marks.length ? ', ' : /[,\n]\s*$/.test(main) ? '\n' : ',\n';
      marks.push({at:main.length + separator.length,text,separator});
      main += separator + text;
    }
    settings().sceneMarks = marks;
    state.mainPositive = main;
    syncMain();
  }
  function outfitPrompt(role, scene) {
    const common = new Set();
    NAIPromptCleanup.walk(scene,false,tag => common.add(sceneKey(tag)));
    const tags = NAIPromptCleanup.mapTags(role, false, tag =>
      common.has(sceneKey(tag)) || sceneKey(tag) === 'alternate costume' ? '' : tag);
    return ['alternate costume', tags.trim()].filter(Boolean).join(', ');
  }
  // One independent cycle per group size, shared by single and batch draws.
  // Each view is paired with a crop so a camera angle never implies a wide shot.
  const crops=['upper body','cowboy shot','portrait'];
  const angles=['from above','from below','from side'];
  const sequence=[
    ...Array(6).fill('upper body'),...Array(4).fill('cowboy shot'),'full body',
    ...angles.flatMap(view=>crops.map(crop=>view+', '+crop))
  ];
  const cycles=new Map();
  function drawFrame(row,retry){
    if(state.autoSettings.themeFraming===false)return '';
    // Explicit camera directions always win over automatic framing.
    const preset=new Set();
    const collect=(tag,negative)=>{if(!negative)preset.add(sceneKey(tag));};
    NAIPromptCleanup.walk(manualMain(),false,collect);
    if(builtins.get(row.id)!==row){
      for(const key of fields.slice(1))NAIPromptCleanup.walk(row[key],false,collect);
    }
    if([...angles,...crops,'from behind','profile','dutch angle','pov','over the shoulder','full body','wide shot','close-up','very wide shot','panorama'].some(t=>preset.has(t)))return '';
    let cycle=cycles.get(size);
    if(!cycle){
      cycle={bag:[],last:'',id:''};
      cycles.set(size,cycle);
    }
    if(retry && cycle.id===row.id)return cycle.last;
    if(!cycle.bag.length)cycle.bag=sequence.slice();
    const bag=cycle.bag;
    // Avoid adjacent duplicates, including across cycles. Leave enough other
    // cards to separate the copies of the most frequent remaining frame.
    const counts=new Map();
    for(const f of bag)counts.set(f,(counts.get(f)||0)+1);
    const forced=bag.find(f=>counts.get(f)*2>bag.length);
    const choices=bag.filter(f=>f!==cycle.last && (!forced || f===forced));
    const picked=choices[Math.floor(Math.random()*choices.length)];
    bag.splice(bag.indexOf(picked),1);
    cycle.id=row.id;
    cycle.last=picked;
    return picked;
  }
  function draw(plannedPair, retryId, randomBlock=false) {
    // A mixed batch can coexist with a locked pair for the single-image button.
    let names = randomBlock ? null : plannedPair || locked();
    const fixed = !!names;
    const people = names ? null : pool(), rows = eligibleRows(), error = problem(people,rows,names);
    if (error) return {error};
    if (!names) {
      const list = people.available.slice();
      const chosen=[];
      while(chosen.length<size-1)chosen.push(list.splice(Math.floor(Math.random()*list.length),1)[0]);
      const groupKey=person=>JSON.stringify([...chosen,person].map(c=>c.key).sort());
      const others=list.length>1 ? list.filter(c=>groupKey(c)!==last.pair) : list;
      const final=others[Math.floor(Math.random()*others.length)];
      last.pair=groupKey(final);
      names=[...chosen,final].map(c=>c.name);
    }
    const row = (retryId && rows.find(r=>r.id===retryId)) || drawRow(rows);
    const frame=drawFrame(row,retryId===row.id);
    const scene=frame ? row.scene+', '+frame : row.scene;
    const color = state.autoSettings.colorThemes === true ? NAIColorThemes.draw(retryId===row.id) : null;
    const themedScene = color ? scene+', '+color.prompt : scene;
    const roles = [row.a,row.b,row.c].slice(0,size);
    if (!(fixed && settings().fixedRoles)) {
      for(let i=roles.length-1;i>0;i--){
        const j=Math.floor(Math.random()*(i+1));
        [roles[i],roles[j]]=[roles[j],roles[i]];
      }
    }
    const tail = size === 1 ? sceneTags(themedScene, state.mainPositive) : [];
    const slots = names.map((name, i) => ({
      fixedPrompt:[size===3?'girl, adult woman':'girl', name, outfitPrompt(roles[i],scene), ...tail].join(', '),
      randomPrompt:'', negative:'', x:size===1 ? 0.5 : size===3 ? [0.2,0.5,0.8][i] : (i ? 0.7 : 0.3), y:0.5
    }));
    if (size !== 1) installScene(themedScene);
    installSlots(slots);
    settings().lastSlots = slots;
    NAIDraft.mark();
    const request = NAIAutoUI.buildRequest();
    request.duo = {id:row.id, title:row.title, names:names.slice()};
    if(frame)request.duo.frame=frame;
    if(color)request.duo.colorTheme=color.name;
    return {request};
  }
  // An explicit lock snapshots just the names. Filters apply again after unlocking.
  function validPair(names, count=size) {
    return Array.isArray(names) && names.length === count && names.every(name =>
      typeof name === 'string' && name.trim() && name.length <= 500 && !/[,|\r\n]/.test(name) &&
      !NAICharacterExclusions.isExcluded(identity(name))) && new Set(names.map(identity)).size === count;
  }
  function locked() {
    const names = settings().pair;
    return validPair(names) ? names : null;
  }
  function lock(names) {
    if (state.generating && !(active() && NAIAutoUI.isRunning())) {
      toast('생성 후 다시 눌러 주세요.');
      return false;
    }
    if (names && !validPair(names)) return false;
    if (!save(data => {
      data.pair = names ? names.slice() : null;
      if (names) data.enabled = true;
    })) return false;
    sync();
    if (mixEnabled()) {toast('단일 생성 설정 변경 · 자동생성은 조합별 비율 유지');return true;}
    toast(names ? size+'인 고정 · 다음 생성부터 적용' : '고정 해제 · '+peopleLabel()+'을 다시 추첨해요.');
    return true;
  }
  function history(request) {
    const control = q('duoHistory'), duo = request.duo;
    const count=duo?.names?.length;
    const visible = (count===1||count===2||count===3) && validPair(duo.names,count);
    control.classList.toggle('hidden', !visible);
    if (!visible) {control.onclick = null; return;}
    const same = count===size && active() && locked() && locked().every((n,i) => n === duo.names[i]);
    control.textContent = (same ? '고정 해제' : count===1?'이 인물 고정':'이 조합 고정') + ' · ' + duo.title + (duo.colorTheme ? ' · '+duo.colorTheme : '');
    control.onclick = () => {
      if (count!==size && !switchSize(count)) return;
      if (lock(same ? null : duo.names)) history(request);
    };
  }
  let picked = [], candidates = [];
  function renderPicker() {
    const header = q('duoPicked'), list = q('duoPickRows');
    const search = q('duoSearch').value.trim().toLowerCase().replace(/_/g,' ');
    header.innerHTML = '';
    for (let i=0; i<size; i++) {
      const name = picked[i];
      const b = button(header, name ? name.replace(/_/g,' ') + ' ×' : (i+1) + '번째 선택', () => {
        if (name) { picked.splice(i,1); renderPicker(); }
      });
      b.disabled = !name;
    }
    const top = list.scrollTop;
    list.innerHTML = '';
    for (const c of candidates) {
      if (!(c.name + ' ' + c.work).replace(/_/g,' ').toLowerCase().includes(search)) continue;
      const i = picked.findIndex(n => identity(n) === c.key);
      const b = button(list,c.name.replace(/_/g,' '), () => {
        if (i >= 0) picked.splice(i,1);
        else if (picked.length < size) {
          picked.push(c.name);
          q('duoSearch').value = '';
        }
        renderPicker();
      },i >= 0);
      b.disabled = i < 0 && picked.length === size;
    }
    if (!list.children.length) list.textContent = '해당 후보가 없어요. 캐릭터 그룹과 작품 필터를 확인해 주세요.';
    list.scrollTop = top;
    q('duoLock').disabled = !validPair(picked);
  }
  let mixPickIndex = null;
  function pickPair(index=null, names=[]) {
    mixPickIndex=index;
    picked = names.slice();
    candidates = pool().available;
    q('duoSearch').value = '';
    q('duoLock').textContent=index===null ? '선택한 '+peopleLabel()+' 고정' : '이 조합 사용';
    if(size===1)q('duoLock').textContent=index===null?'이 인물 고정':'이 인물 사용';
    show('Picker',size===1 ? '고정할 인물 선택' : (index===null ? '고정할 ' : '조합에 넣을 ')+peopleLabel()+' 선택');
    renderPicker();
  };
  q('duoPick').onclick = () => pickPair();
  q('duoSearch').oninput = () => {q('duoPickRows').scrollTop = 0; renderPicker();};
  q('duoLock').onclick = () => {
    if (mixPickIndex!==null) { if (validPair(picked)) mix.picked(mixPickIndex,picked);return; }
    if (lock(picked)) home();
  };
  q('duoUnlock').onclick = () => { if (lock(null)) home(); };
  function sync() {
    q('duoToggle').setAttribute('aria-pressed', String(active()));
    const label=mixEnabled() ? (batchMode()==='mixed' ? '혼합' : '목록') : locked() ? '고정' : '랜덤';
    q('duoToggle').textContent=size+'인 '+(active()?label:size===1?'개별':'OFF');
    q('duoSettings').setAttribute('aria-label','1인 · 2인 · 3인 설정');
  }
  function setActive(value) {
    if (state.generating) { toast('생성이 끝난 뒤 바꿀 수 있어요.'); return; }
    const before = state.mainPositive;
    if (!value) state.mainPositive = manualMain();
    if (!save(cfg => {
      cfg.enabled = value;
      if (!value) {
        delete cfg.lastSlots;
        delete cfg.sceneMarks;
      }
    })) {
      state.mainPositive = before;
      syncMain();
      return false;
    }
    if (!value) {
      syncMain();
      restoreSlots();
    }
    sync();
    toast(value ? (validate(true) || q('duoToggle').textContent + ' · 메인에 '+countTag()+' 직접 입력') : size===1?'개별 랜덤 · 기존 캐릭터 설정 사용':size+'인 OFF · 원래 캐릭터 사용');
    return true;
  }
  window.NAIDuo = {active, validate, autoPlan, mixEnabled, draw, pool, allRows, eligibleRows, setActive, history, regular, trackMain, prepareManualEdit};
  const saved = active() && settings().lastSlots;
  if (Array.isArray(saved) && saved.length === size && saved.every(slot =>
      slot && typeof slot.fixedPrompt === 'string' && slot.fixedPrompt.trim())) {
    // Older solo drafts stored the scene in main. Move only untouched, marked tags.
    if (size === 1 && settings().sceneMarks?.length) {
      const moved = [];
      state.mainPositive = manualMain(moved);
      delete settings().sceneMarks;
      saved[0].fixedPrompt = [saved[0].fixedPrompt, ...moved].join(', ');
      syncMain();
      NAIDraft.mark();
    }
    installSlots(saved);
  }
  q('duoToggle').onclick = () => setActive(!active());
  sync();

  const modal = q('duoModal');
  const panes = ['Home','List','Edit','People','Picker','Mix','Colors'];
  let current = 'Home', filter = '', editing = null, previous = 'Home';
  function show(pane, title) {
    current = pane;
    for (const key of panes) q('duo'+key).classList.toggle('hidden', key !== pane);
    q('duoBack').classList.toggle('hidden', pane === 'Home');
    q('duoTitle').textContent = title;
    modal.classList.remove('hidden');
  }
  function button(parent, label, handler, pressed) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.onclick = handler;
    if (pressed !== undefined) b.setAttribute('aria-pressed',String(pressed));
    parent.appendChild(b);
    return b;
  }
  const mix = NAIDuoMix.editor({q,show,button,settings,save,locked,validPair,pickPair,sync,home,modal,identity,pool,batchMode,peopleLabel,groupSize:()=>size});
  window.NAIDuo.updateMixView = () => {
    if (current==='Mix' && mix.live() && !modal.classList.contains('hidden')) mix.update();
  };
  q('duoMixOpen').onclick = () => mix.open(false,'fixed');
  q('duoMixed').onclick = () => mix.open(false,'mixed');
  function useRandom(live) {
    const progress = live && NAIAutoUI.mixStatus();
    if (live ? !progress : state.generating) return;
    const people = pool();
    const error = problem(people, eligibleRows(), null);
    const notice = q(current==='Mix' ? 'mixNotice' : 'duoPlan');
    if (error) { notice.textContent = error; return; }
    if (current==='Mix' && !mix.canLeave()) return;
    if (!save(data => {
      data.enabled = true;
      data.pair = null;
      data.mixEnabled = false;
    })) { notice.textContent = '저장 실패 · 기존 설정을 유지해요.'; return; }
    sync();
    if (live) NAIAutoUI.updateMix(true);
    modal.classList.add('hidden');
    toast(people.available.length === size ? (size===1?'후보가 한 명이라 같은 인물만 나와요.':'후보가 '+peopleLabel()+'이라 같은 조합만 나와요.') :
      progress?.paused ? '재개하면 매번 '+peopleLabel()+'을 뽑아요.' : '다음 생성부터 매번 '+peopleLabel()+'을 뽑아요.');
  }
  q('duoRandom').onclick = () => useRandom(false);
  q('mixRandom').onclick = () => useRandom(mix.live());
  // Each switch is shared by the three theme modes, never individual random.
  function themeSwitch(id,key,defaultValue,label){
    const input=q(id);
    const sync=()=>{input.checked=state.autoSettings[key] ?? defaultValue;};
    input.onchange=()=>{
      const auto=state.autoSettings, before=auto[key];
      auto[key]=input.checked;
      NAIDraft.mark();
      if(!NAIDraft.flush()){
        auto[key]=before;
        sync();
        NAIDraft.mark();
        toast(label+' 설정을 저장하지 못해 이전 설정을 유지해요.');
      }
      updateHelp();
    };
    return sync;
  }
  const syncColor=themeSwitch('duoColor','colorThemes',false,'색감');
  const syncFrame=themeSwitch('duoFrame','themeFraming',true,'구도');
  function updateHelp(){
    const target=size===1?'C1':'메인';
    const framing=state.autoSettings.themeFraming!==false;
    const color=state.autoSettings.colorThemes===true;
    const additions=[framing?'구도':'',color?'색감':''].filter(Boolean);
    const tip=target+' 끝에 장소'+(additions.length?' · '+additions.join(' · '):'')+' 추가.';
    const help=tip+(framing?' 상반신 30% · 카우보이숏 20% · 전신 5% · 시점 조합 45%.':'');
    q('soloInfo').textContent=active()?help:'원래 캐릭터와 랜덤 설정을 사용해요. 캐릭터 탭에서 랜덤 항목을 고르세요.';
    q('groupHelp').textContent=help+' 의상과 행동은 각 캐릭터에 넣어요.';
  }
  q('colorBrowse').textContent = NAIColorThemes.rows.length+'종 보기';
  q('colorBrowse').onclick = () => {
    const list = q('colorRows');
    if (!list.children.length) {
      let heading;
      for (const row of NAIColorThemes.rows) {
        if (heading!==row.label) {
          heading = row.label;
          const title = document.createElement('h3');
          title.textContent = heading;
          list.appendChild(title);
        }
        const card = document.createElement('article'), strip = document.createElement('i');
        const [a,b,c] = row.swatches;
        strip.style.background = 'linear-gradient(90deg, #'+a+' 33%, #'+b+' 33% 67%, #'+c+' 67%)';
        card.appendChild(strip);
        const name = document.createElement('strong'), tags = document.createElement('p');
        name.textContent = row.name;
        tags.textContent = row.prompt;
        card.appendChild(name);
        card.appendChild(tags);
        list.appendChild(card);
      }
    }
    show('Colors','색감 테마 모음');
    q('duoColors').scrollTop = 0;
  };
  function home() {
    show('Home', '인물 · 상황 설정');
    syncColor();
    syncFrame();
    updateHelp();
    q('duoSize1').setAttribute('aria-pressed',String(size===1));
    q('soloOptions').classList.toggle('hidden',size!==1);
    q('soloInfo').classList.toggle('hidden',size!==1);
    q('soloTheme').setAttribute('aria-pressed',String(active()));
    q('soloIndividual').setAttribute('aria-pressed',String(!active()));
    q('groupOptions').classList.toggle('hidden',size===1 && !active());
    q('groupHelp').classList.toggle('hidden',size===1);
    q('duoSize2').setAttribute('aria-pressed',String(size===2));
    q('duoSize3').setAttribute('aria-pressed',String(size===3));
    q('duoCountHint').textContent='메인 인원 태그는 '+countTag()+'로 직접 입력하세요.';
    q('duoCountHint').classList.toggle('hidden',new RegExp('(?:^|[,\\s])'+countTag()+'(?:$|[,\\s])','i').test(manualMain()));
    const cfg = settings(), people = pool(), rows = allRows(), count = eligibleRows().length;
    const names = locked();
    const useMix=mixEnabled(), mode=batchMode();
    for (const [id,key] of [['duoRandom','random'],['duoMixed','mixed'],['duoMixOpen','fixed']]) {
      q(id).setAttribute('aria-pressed',String(active() && mode===key));
    }
    const batch=autoPlan(state.autoSettings.count);
    let fixedNumber=0;
    const summary=batch && batch.blocks.map(b=>{
      const label=b.random?'랜덤':'고정'+(++fixedNumber);
      return b.count ? label+' '+b.count+'장' : '';
    }).filter(Boolean);
    q('duoPlan').textContent = !active() ? size+'인 OFF · 자동생성 방식을 선택하세요.' :
      batch ? '자동생성 · '+(summary.length<=4 ? summary.join(' → ') :
        summary.length+'개 구간 · 총 '+state.autoSettings.count+'장') :
      useMix ? '조합과 비율을 확인하세요.' : names ? '자동생성 · 한 조합 고정' :
      '자동생성 · 매번 '+peopleLabel()+' 랜덤';
    q('duoPick').textContent = useMix ? (names?'한 장 조합 변경':'한 장만 고정') : (names?'조합 변경':'한 조합 고정');
    q('duoUnlock').classList.toggle('hidden',!names);
    q('duoPairLabel').textContent = (useMix?'단일 생성 · ':'') + (names ? names.join(' + ') + ' 고정' :
      people.available.length === size ? '후보가 '+peopleLabel()+'이라 같은 조합만 나와요. 그룹이나 작품 필터를 넓혀 보세요.' :
      '켜진 그룹과 작품 필터에서 매번 '+peopleLabel()+' 추첨');
    if(size===1){
      q('duoPick').textContent=names?'고정 인물 변경':'한 명 고정';
      if(!names)q('duoPairLabel').textContent=(useMix?'단일 생성 · ':'')+(people.available.length===1?'후보가 한 명이라 같은 인물만 나와요.':'그룹·작품 필터에서 매번 한 명 추첨');
      if(!useMix && names)q('duoPlan').textContent='자동생성 · 한 명 고정';
    }
    q('duoRoles').classList.toggle('hidden',size===1 || (!names && !useMix));
    q('duoRoles').textContent = cfg.fixedRoles ? (size===3?'역할 고정 ABC':'역할 고정 A · B') : '역할 무작위';
    q('duoStats').textContent = '랜덤 후보 ' + people.available.length + '명 · 장면 ' + count + ' / ' + rows.length + '개';
    q('duoHint').textContent = (useMix ? validate(true) : problem(people, eligibleRows())) || (size===1 ? '생성할 때마다 다른 장면을 먼저 뽑아요. 즐겨찾기만 쓰려면 ★만을 켜세요.' : size===3 ? '세 사람의 의상과 행동은 C1·C2·C3에 나눠 넣어요.' : '기본 패키지는 메인에 yuri를 넣어요. 한 바퀴 돌 때까지 같은 장면은 반복하지 않아요.');
    q('duoPeopleOpen').classList.toggle('hidden', !people.unknown.length);
    q('duoPeopleOpen').textContent = '사용자 캐릭터 확인 (' + people.unknown.length + ')';
    q('duoOnly').setAttribute('aria-pressed', String(!!cfg.onlyStars));
    q('duoOnly').textContent = '★만 ' + (cfg.onlyStars ? 'ON' : 'OFF');
    const box = q('duoGroups');
    box.innerHTML = '';
    for (const group of groups) {
      const n = rows.filter(row => row.group === group).length;
      if (!n) continue;
      button(box,groupLabel(group) + ' ' + n, () => {
        save(data => toggle(data.off,group));
        home();
      }, !cfg.off.includes(group));
    }
  }
  function peopleView() {
    show('People','사용자 캐릭터 확인');
    const list = q('duoCandidates');
    list.innerHTML = '';
    for (const c of pool().unknown) {
      button(list,c.name, () => {
        save(data => toggle(data.confirmed,c.key));
        peopleView();
      }, settings().confirmed.includes(c.key));
    }
  }
  function listView(reset) {
    show('List',size===1?'1인 테마 목록':size===3?'3인 상황 목록':'백합 · 로맨스 패키지');
    const list = q('duoRows'), cfg = settings(), rows = allRows();
    if (reset) {
      filter = '';
      q('duoFind').value = '';
      q('duoFilter').value = '';
    }
    const term = q('duoFind').value.toLowerCase().trim(), stars = new Set(cfg.stars);
    const top = reset ? 0 : list.scrollTop;
    list.innerHTML = '';
    for (const row of rows) {
      if (filter && !(filter === '*' ? stars.has(row.id) : row.group === filter)) continue;
      if (term && ![groupLabel(row.group),row.title,row.scene,row.a,row.b,row.c||''].join(' ').toLowerCase().includes(term)) continue;
      const line = document.createElement('div');
      line.className = 'duo-row';
      const star = button(line, stars.has(row.id) ? '★' : '☆', () => {
        save(data => toggle(data.stars,row.id));
        listView(false);
      }, stars.has(row.id));
      star.setAttribute('aria-label',row.title + ' 즐겨찾기');
      button(line,row.title, () => edit(row));
      list.appendChild(line);
    }
    if (!list.children.length) list.textContent = '해당 패키지가 없어요.';
    list.scrollTop = top;
  }
  function edit(row) {
    previous = current;
    editing = row;
    show('Edit',row ? '패키지 편집' : '내 패키지 추가');
    q('duoRoleB').classList.toggle('hidden',size===1);
    q('duoTagTips').classList.toggle('hidden',size===1);
    q('sceneLabel').textContent=(size===1?'C1 끝':'메인')+' · 장소와 분위기 (직접 쓴 구도 우선)';
    q('roleALabel').textContent=size===1?'C1 · 의상과 행동, 표정':'역할 A · 의상과 행동';
    q('duoRoleC').classList.toggle('hidden',size!==3);
    for (const k of fields) q('duo-'+k).value = row ? row[k] : '';
    q('duoError').textContent = '';
    q('duoRemove').classList.toggle('hidden',!row || (builtins.has(row.id) && !settings().changes.some(x => x.id === row.id)));
    q('duoRemove').textContent = row && builtins.has(row.id) ? '원본 복원' : '삭제';
    q('duoEdit').scrollTop = 0;
  }
  function dirty() {
    return fields.some(k => q('duo-'+k).value !== (editing ? editing[k] : ''));
  }
  function leaveEdit() {
    if (previous === 'List') listView(false);
    else home();
  }
  function back(close) {
    if (current==='Picker' && mixPickIndex!==null && !close) {mix.resume();return;}
    if ((current==='Mix'||(current==='Picker'&&mixPickIndex!==null)) && !mix.canLeave()) return;
    if (current==='Mix' && mix.live()) close=true;
    if (current === 'Edit' && dirty() && !confirm('저장하지 않은 변경을 버릴까요?')) return;
    if (close || current === 'Home') modal.classList.add('hidden');
    else if (current === 'Edit') leaveEdit();
    else home();
  }
  q('duoSave').onclick = () => {
    const row = editing ? {...editing} : {id:'user-' + Date.now().toString(36),group:'내 패키지'};
    for (const k of fields) {
      row[k] = q('duo-'+k).value.trim();
      if (!row[k] || (k !== 'title' && row[k].includes('|'))) {
        q('duoError').textContent = '모든 항목을 채우고 프롬프트에서 | 기호를 빼 주세요.';
        q('duo-'+k).focus();
        return;
      }
    }
    if (save(data => {
      data.changes = data.changes.filter(old => old.id !== row.id).concat(row);
    })) leaveEdit();
    else q('duoError').textContent = '저장하지 못했어요. 내용을 확인해 주세요.';
  };
  q('duoRemove').onclick = () => {
    if (!editing || !confirm(q('duoRemove').textContent+'할까요?')) return;
    if (save(data => {
      data.changes = data.changes.filter(row => row.id !== editing.id);
      if (!builtins.has(editing.id)) data.stars = data.stars.filter(id => id !== editing.id);
    })) leaveEdit();
  };
  function resetGroups(){
    q('duoFilter').innerHTML='';
    for(const group of ['', '*', ...groups]){
      const option=document.createElement('option');
      option.value=group;
      option.textContent=!group?'전체':group==='*'?'★ 즐겨찾기':groupLabel(group);
      q('duoFilter').appendChild(option);
    }
  }
  function switchSize(next){
    if(next===size)return true;
    if(state.generating){toast('생성이 끝난 뒤 인원수를 바꾸세요.');return false;}
    const auto=state.autoSettings, prev=size, before=state.mainPositive;
    const snapshot=JSON.stringify([auto.solo,auto.duo,auto.trio,auto.count]);
    const old=settings();
    const enabled=active();
    state.mainPositive=manualMain();
    if(prev===1)old.individual=!enabled;
    old.enabled=false;
    old.lastCount=auto.count;
    delete old.sceneMarks;
    delete old.lastSlots;
    size=auto.groupSize=next;
    const firstVisit=!auto[settingsKey()];
    const cfg=settings();
    if(firstVisit)cfg.confirmed=old.confirmed.slice();
    cfg.enabled=next===1 ? !cfg.individual : enabled;
    if(Number.isInteger(cfg.lastCount) && cfg.lastCount>0 && cfg.lastCount<=9999)auto.count=cfg.lastCount;
    previousMain=state.mainPositive;
    NAIDraft.mark();
    if(!NAIDraft.flush()){
      [auto.solo,auto.duo,auto.trio,auto.count]=JSON.parse(snapshot);
      size=auto.groupSize=prev;
      state.mainPositive=previousMain=before;
      NAIDraft.mark();
      toast('인원 변경 저장 실패 · 기존 설정 유지');
      return false;
    }
    bagKey='';last.pair='';last.id='';recent.length=0;
    selectCatalog();resetGroups();syncMain();restoreSlots();sync();
    if(state.activePanel===4)openPanel(4);
    return true;
  }
  resetGroups();
  q('duoSize1').onclick=()=>{if(switchSize(1))home();};
  q('soloTheme').onclick=()=>{if(active()||setActive(true))home();};
  q('soloIndividual').onclick=()=>{if(!active()||setActive(false))home();};
  q('duoSize2').onclick=()=>{if(switchSize(2))home();};
  q('duoSize3').onclick=()=>{if(switchSize(3))home();};
  q('duoFilter').onchange = () => {filter = q('duoFilter').value; q('duoRows').scrollTop = 0; listView(false);};
  q('duoFind').oninput = () => {q('duoRows').scrollTop = 0; listView(false);};
  q('duoRoles').onclick = () => {save(data => {data.fixedRoles = !data.fixedRoles;}); home();};
  q('duoOnly').onclick = () => {save(data => { data.onlyStars = !data.onlyStars; }); home();};
  q('duoAll').onclick = () => {save(data => { data.off = []; data.onlyStars = false; }); home();};
  q('duoNone').onclick = () => {save(data => { data.off = groups.slice(); }); home();};
  q('duoPeopleOpen').onclick = peopleView;
  q('duoBrowse').onclick = () => listView(true);
  q('duoNew').onclick = () => edit(null);
  q('duoBack').onclick = () => back(false);
  q('duoClose').onclick = () => back(true);
  q('duoSettings').onclick = () => {
    if (active() && NAIAutoUI.isRunning()) {mix.open(true);return;}
    if (state.generating) {toast('생성이 끝난 뒤 설정할 수 있어요.'); return;}
    home();
  };
  modal.classList.add('hidden');
  const oldBack = NAIApp.handleSystemBack;
  NAIApp.handleSystemBack = function () {
    if (modal.classList.contains('hidden')) return oldBack.call(this);
    back(false);
    return true;
  };
}());
