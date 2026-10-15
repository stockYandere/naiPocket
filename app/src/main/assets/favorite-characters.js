(function () {
  'use strict';
  var PAGE_SIZE = 6, pages = {set:0,import:0}, targets = {set:0,import:0}, all = false, undoState = null;
  var filters={set:'all',import:'all'}, destinations={set:'auto',import:'auto'};
  var categories=NAIAutoUI.categories.concat([{key:'custom',label:'직접'}]);
  function categoryOf(e) { return categories.some(function(c){return c.key===e.category;})?e.category:'characters'; }
  function q(s) { return document.querySelector(s); }
  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  function identity(v) { return NAIAutoUI.characterIdentity(v); }
  function esc(v) { return String(v || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
  function list(category) {
    NAIAutoUI.ensureState();
    var seen = Object.create(null), source = Array.isArray(state.autoSettings.tagFavorites)?state.autoSettings.tagFavorites:state.autoSettings.characterFavorites;
    var entries = (Array.isArray(source) ? source : []).slice(0,300).filter(function(e){return e && typeof e.prompt==='string' && e.prompt.trim() && e.prompt.length<=500;}).map(function(e){return {category:categoryOf(e),prompt:e.prompt.trim(),copyright:String(e.copyright||'').slice(0,120),label:String(e.label||'').slice(0,50),pinned:e.pinned===true};}).filter(function(e){var key=e.category+'|'+identity(e.prompt);if(seen[key])return false;seen[key]=true;return true;});
    state.autoSettings.tagFavorites=entries;
    state.autoSettings.characterFavorites=entries.filter(function(e){return e.category==='characters';}).map(function(e){return {prompt:e.prompt,copyright:e.copyright};});
    return category?entries.filter(function(e){return e.category===category;}):entries;
  }
  function isFavorite(prompt,category) { return list(category||'characters').some(function(e){return identity(e.prompt)===identity(prompt);}); }
  function toggle(entry,category) {
    if(!entry || !String(entry.prompt||'').trim() || String(entry.prompt).length>500)return false;
    category=categoryOf({category:category||entry.category});
    var before=clone(list()), found=isFavorite(entry.prompt,category);
    if(!found && before.length>=300){toast('태그 즐겨찾기는 300개까지 등록할 수 있습니다.');return false;}
    state.autoSettings.tagFavorites=found?before.filter(function(e){return e.category!==category||identity(e.prompt)!==identity(entry.prompt);}):before.concat([{category:category,prompt:String(entry.prompt).trim(),copyright:String(entry.copyright||'').slice(0,120),label:String(entry.label||'').slice(0,50),pinned:entry.pinned===true}]);list();
    if(!NAIRandomPreferences.flush()){state.autoSettings.tagFavorites=before;list();toast('즐겨찾기를 저장하지 못했습니다.');return false;}
    NAIDraft.mark();NAIDraft.flush();renderVisible();return true;
  }
  function update(entry,changes){
    var before=clone(list()), target=state.autoSettings.tagFavorites.find(function(e){return e.category===categoryOf(entry)&&identity(e.prompt)===identity(entry.prompt);});
    if(!target)return false;
    if(typeof changes.label==='string')target.label=changes.label.trim().slice(0,50);
    if(typeof changes.pinned==='boolean')target.pinned=changes.pinned;
    if(!NAIRandomPreferences.flush()){state.autoSettings.tagFavorites=before;list();toast('즐겨찾기를 저장하지 못했습니다.');return false;}NAIDraft.mark();NAIDraft.flush();renderVisible();return true;
  }
  function starHtml(entry,category) {
    var enabled=isFavorite(entry.prompt,category);
    return '<button type="button" class="character-favorite-star'+(enabled?' selected':'')+'" data-character-favorite="'+esc(entry.id)+'" aria-label="'+esc(entry.prompt)+' 즐겨찾기 '+(enabled?'해제':'등록')+'" aria-pressed="'+enabled+'">'+(enabled?'★':'☆')+'</button>';
  }
  function append(prompt, addition) {
    var present=Object.create(null), duplicate=Object.create(null);
    NAIPromptCleanup.walk(prompt,false,function(tag){present[identity(tag)]=true;});
    NAIPromptCleanup.walk(addition,false,function(tag){if(present[identity(tag)])duplicate[String(tag).trim().replace(/\\([()])/g,'$1').toLowerCase().replace(/_/g,' ').replace(/\s+/g,' ')]='identity';});
    var missing=NAIPromptCleanup.filter(addition,false,duplicate).trim();
    if(!missing)return String(prompt||'');
    var base=String(prompt||'').trim();
    return base+(base?( /[,\n]$/.test(base)?' ':', '):'')+missing;
  }
  function snapshot(kind, entire) {
    return kind==='set'?NAIPromptSet.cleanupSnapshot(entire):state.pendingImport?[clone(state.pendingImport)]:[];
  }
  function signature(items) {
    return JSON.stringify(items.map(function(item){return {id:item.id||'',mainPositive:item.mainPositive||'',mainNegative:item.mainNegative||'',characters:item.characters||[],settings:item._settings};}));
  }
  function commit(kind, items, entire) {
    if(kind==='set')return NAIPromptSet.applyCleanupSnapshot(items,entire);
    if(!state.pendingImport || !items[0])return false;
    var mainChanged=state.pendingImport.mainPositive!==items[0].mainPositive, charsChanged=JSON.stringify(state.pendingImport.characters||[])!==JSON.stringify(items[0].characters||[]);
    state.pendingImport.characters=items[0].characters;
    state.pendingImport.mainPositive=items[0].mainPositive;
    if(mainChanged){
      state.pendingImport.promptCleanupApplied=!!items[0].promptCleanupApplied;
      var useMain=!!items[0].mainPositive||state.pendingImport.promptCleanupApplied;
      setImportOption('MainPositive',useMain,useMain,items[0].mainPositive?'프롬프트 감지됨 · 즐겨찾기 적용':'값 없음');
    }
    var hasCharacters=items[0].characters.length>0;
    if(charsChanged)setImportOption('Characters',hasCharacters,hasCharacters,hasCharacters?items[0].characters.length+'명 · 즐겨찾기 태그 추가':'캐릭터 데이터 없음');
    q('#applyImport').disabled=!state.pendingImport.hasStructuredMeta&&!hasCharacters&&!items[0].mainPositive;
    return true;
  }
  function apply(kind, entry, target, entire, destination) {
    if(kind==='set' && (NAIPromptSet.isRunning()||state.generating)){toast('생성을 중단한 뒤 태그를 추가해 주세요.');return false;}
    if(!entry || !isFavorite(entry.prompt,categoryOf(entry)))return false;
    destination=destination||destinations[kind]||'auto';
    if(window.NAIUX&&NAIUX.shouldReplace(kind,entry))return NAIUX.replaceFavorite(kind,entry,target,entire,destination);
    var main=destination==='main'||destination==='auto'&&categoryOf(entry)!=='characters';
    var items=snapshot(kind,entire), before=clone(items), count=0;
    if(!items.length)return false;
    target=(entire===true||entire==='all'||entire==='selected'||entire&&Array.isArray(entire.ids)&&entire.ids.length>1)?0:Math.max(0,Math.min(31,Number(target)||0));
    for(var i=0;i<items.length;i++){
      var item=items[i], chars=item.characters||(item.characters=[]), index=Math.min(target,chars.length), limit=String(item.model||state.model).indexOf('V4.5')>=0?6:32;
      if(main){var mainText=append(item.mainPositive,entry.prompt);if(mainText!==String(item.mainPositive||'')){item.mainPositive=mainText;count++;}continue;}
      if(index>=limit){toast('이 모델의 캐릭터 수 제한에 도달했습니다.');return false;}
      var c=chars[index] || {positive:'',negative:'',x:.5,y:.5}, text=append(c.positive,entry.prompt);
      if(text!==String(c.positive||'')){c.positive=text;chars[index]=c;count++;}
    }
    if(!count){toast('이미 해당 프롬프트에 들어 있습니다.');return false;}
    if(!commit(kind,items,entire)){toast('태그 추가를 저장하지 못했습니다.');return false;}
    if(signature(snapshot(kind,entire))!==signature(items)){commit(kind,before,entire);toast('태그 추가가 반영되지 않아 이전 내용을 복원했습니다.');return false;}
    undoState={kind:kind,all:entire,before:before,after:signature(snapshot(kind,entire))};
    toast((kind==='set'?count+'장 · ':'')+(main?'메인':'C'+(target+1))+'에 즐겨찾기를 추가했습니다.');renderPicker(kind);return true;
  }
  function canUndo(kind){return !!undoState&&undoState.kind===kind&&undoState.after===signature(snapshot(kind,undoState.all));}
  function undo(kind) {
    if(window.NAIUX&&NAIUX.canUndo(kind))return NAIUX.undo(kind);
    if(!undoState||undoState.kind!==kind||undoState.after!==signature(snapshot(kind,undoState.all)))return false;
    if(kind==='set'&&(NAIPromptSet.isRunning()||state.generating))return false;
    if(!commit(kind,clone(undoState.before),undoState.all))return false;
    undoState=null;renderPicker(kind);toast('태그 추가를 되돌렸습니다.');return true;
  }
  function button(text, click, className) {
    var b=document.createElement('button');b.type='button';b.textContent=text;b.className=className||'';b.onclick=click;return b;
  }
  function renderCompactSet(box) {
    if(!state.promptSet||!state.promptSet.items.length){box.innerHTML='';return;}
    var entries=list().sort(function(a,b){return Number(b.pinned)-Number(a.pinned);});
    var target=NAIPromptSet.inlineTarget('setInlineCharacter').index, ref=NAIUX.reference(), items=snapshot('set',ref);
    box.innerHTML='';
    var head=document.createElement('div');head.className='character-favorite-head';
    var title=document.createElement('strong');title.textContent='★ 즐겨찾기'+(NAIUX.shouldReplace('set',{category:'characters'})?' · 교체':'');head.appendChild(title);
    var scope=document.createElement('select');scope.id='setFavoriteScope';scope.setAttribute('aria-label','즐겨찾기 적용 범위');
    [{value:'current',label:'현재 이미지'},{value:'all',label:'전체 '+state.promptSet.items.length+'장'},{value:'selected',label:'선택 '+(state.promptSet.selectedIds||[]).length+'장'}].forEach(function(entry){var option=document.createElement('option');option.value=entry.value;option.textContent=entry.label;scope.appendChild(option);});
    scope.value=NAIUX.scopeValue();scope.onchange=function(){if(this.value==='selected')NAIUX.openSelection();else if(NAIUX.setScope(this.value))NAIPromptSet.render();};head.appendChild(scope);
    if(canUndo('set')||NAIUX.canUndo('set'))head.appendChild(button('되돌리기',function(){undo('set');},'character-favorite-undo'));
    var more=button('태그·문구',function(){NAIUX.openTags('set');});more.id='setTagTools';head.appendChild(more);box.appendChild(head);
    var rows=document.createElement('div');rows.className='character-favorite-rows';
    entries.forEach(function(entry){var main=entry.category!=='characters', ci=ref.ids.length>1?0:target;
      var added=items.length&&items.every(function(item){var c=(item.characters||[])[ci],text=main?item.mainPositive:c&&c.positive;return typeof text==='string'&&append(text,entry.prompt)===text;});
      var choice=button((entry.pinned?'★ ':'')+(entry.label||entry.prompt),function(){apply('set',entry,target,NAIUX.reference(),'auto');},'character-favorite-choice'+(added?' active':''));
      choice.title=entry.prompt;choice.setAttribute('aria-label',entry.prompt+' '+(main?'메인':'C'+(ci+1))+'에 추가');choice.setAttribute('aria-pressed',!!added);rows.appendChild(choice);
    });
    if(!entries.length){var empty=document.createElement('small');empty.className='character-favorite-empty';empty.textContent='태그·문구에서 등록하거나 랜덤 태그의 ☆을 누르세요.';rows.appendChild(empty);}
    box.appendChild(rows);
  }
  function renderPicker(kind) {
    var box=q(kind==='set'?'#setCharacterFavorites':'#importCharacterFavorites');if(!box)return;
    if(kind==='set'&&window.NAIUX){renderCompactSet(box);return;}
    var favorites=list(), entries=(filters[kind]==='all'?favorites:favorites.filter(function(e){return e.category===filters[kind];})).sort(function(a,b){return Number(b.pinned)-Number(a.pinned);}), items=snapshot(kind,false), item=items[0], chars=item&&item.characters||[];
    var target=targets[kind]=Math.min(targets[kind],chars.length,31), entire=kind==='set'&&(window.NAIUX?NAIUX.scopeValue()!=='current':all);
    if(entire)target=0;
    box.innerHTML='';
    var head=document.createElement('div');head.className='character-favorite-head';
    var title=document.createElement('strong');title.textContent='★ 태그 즐겨찾기';head.appendChild(title);
    head.appendChild(button('＋등록',function(){var text=prompt('즐겨찾는 태그 입력',''),category=filters[kind]==='all'?'custom':filters[kind];if(text&&text.trim()){if(isFavorite(text,category)){toast('이미 즐겨찾기에 등록되어 있습니다.');return;}if(text.trim().length>500){toast('즐겨찾는 태그는 500글자까지 등록할 수 있습니다.');return;}toggle({prompt:text,category:category});}},'tag-favorite-register'));
    var undoButton=button('되돌리기',function(){undo(kind);},'character-favorite-undo');
    undoButton.disabled=!canUndo(kind)&&!(window.NAIUX&&NAIUX.canUndo(kind));head.appendChild(undoButton);box.appendChild(head);
    head.appendChild(button('관리',function(){if(window.NAIUX)NAIUX.openTags(kind,'manage');}));
    if(kind==='set'&&!window.NAIUX){
      var scopes=document.createElement('div');scopes.className='character-favorite-scopes';
      scopes.appendChild(button('현재 번호',function(){all=false;renderPicker(kind);},!all?'active':''));
      scopes.appendChild(button('세트 전체',function(){all=true;renderPicker(kind);},all?'active':''));box.appendChild(scopes);
    }
    var tabs=document.createElement('div');tabs.className='tag-favorite-categories';
    [{key:'all',label:'전체'}].concat(categories.filter(function(c){return favorites.some(function(e){return e.category===c.key;});})).forEach(function(c){tabs.appendChild(button(c.label,function(){filters[kind]=c.key;pages[kind]=0;renderPicker(kind);},filters[kind]===c.key?'active':''));});box.appendChild(tabs);
    if(window.NAIUX)box.appendChild(NAIUX.replacementControl(kind));
    var destinationsRow=document.createElement('div');destinationsRow.className='tag-favorite-destinations';
    [{key:'auto',label:'자동 위치'},{key:'main',label:'메인'},{key:'character',label:'캐릭터'}].forEach(function(d){destinationsRow.appendChild(button(d.label,function(){destinations[kind]=d.key;renderPicker(kind);},destinations[kind]===d.key?'active':''));});box.appendChild(destinationsRow);
    var hint=document.createElement('small');hint.className='tag-favorite-destination-hint';hint.textContent=destinations[kind]==='auto'?'캐릭터 태그 → C'+(target+1)+' · 나머지 → 메인':destinations[kind]==='main'?'메인 긍정 프롬프트에 추가':'C'+(target+1)+' 긍정 프롬프트에 추가';box.appendChild(hint);
    if(destinations[kind]!=='main'&&entries.some(function(e){return destinations[kind]==='character'||e.category==='characters';})){
    var nav=document.createElement('div');nav.className='character-favorite-target';
    var prev=button('‹',function(){targets[kind]=Math.max(0,target-1);renderPicker(kind);});prev.disabled=entire||target===0;prev.setAttribute('aria-label','이전 캐릭터 칸');nav.appendChild(prev);
    var label=document.createElement('span');label.textContent='C'+(target+1)+'에 추가'+(target>=chars.length?' · 새 칸':'');nav.appendChild(label);
    var next=button('›',function(){targets[kind]=target+1;renderPicker(kind);});next.disabled=entire||target>=chars.length-1;next.setAttribute('aria-label','다음 캐릭터 칸');nav.appendChild(next);
    var extra=button('＋',function(){targets[kind]=chars.length;renderPicker(kind);});extra.disabled=entire||target===chars.length||chars.length>=(String(item&&item.model||state.model).indexOf('V4.5')>=0?6:32);extra.setAttribute('aria-label','새 캐릭터 칸에 추가');nav.appendChild(extra);box.appendChild(nav);
    }
    var rows=document.createElement('div');rows.className='character-favorite-rows';
    var pageSize=PAGE_SIZE;
    var pageCount=Math.max(1,Math.ceil(entries.length/pageSize));pages[kind]=Math.min(pages[kind],pageCount-1);
    var appliedItems=entire?snapshot(kind,window.NAIUX?NAIUX.reference():true):items;
    entries.slice(pages[kind]*pageSize,(pages[kind]+1)*pageSize).forEach(function(entry){
      var main=destinations[kind]==='main'||destinations[kind]==='auto'&&entry.category!=='characters';
      var added=appliedItems.length&&appliedItems.every(function(item){var c=(item.characters||[])[target],text=main?String(item.mainPositive||''):c&&c.positive;return typeof text==='string'&&append(text,entry.prompt)===text;});
      var label=categories.find(function(c){return c.key===entry.category;}).label;
      var b=button((entry.pinned?'★ ':'')+(entry.label||entry.prompt),function(){apply(kind,entry,target,kind==='set'&&window.NAIUX?NAIUX.reference():entire);},'character-favorite-choice'+(added?' active':''));b.title=label+' · '+entry.prompt+(entry.copyright?' · '+entry.copyright:'');b.setAttribute('aria-label',entry.prompt+' '+(main?'메인':'C'+(target+1))+'에 추가');b.setAttribute('aria-pressed',!!added);rows.appendChild(b);
    });box.appendChild(rows);
    if(!entries.length){var empty=document.createElement('small');empty.textContent='랜덤 태그 목록에서 ☆을 누르거나 ＋등록을 이용하세요.';empty.className='character-favorite-empty';box.appendChild(empty);box.appendChild(button('태그 목록',function(){NAIAutoUI.openData(filters[kind]==='all'||filters[kind]==='custom'?'characters':filters[kind]);NAIAutoUI.openFullList();}));}
    if(pageCount>1){
      var pager=document.createElement('div');pager.className='character-favorite-pager';
      var back=button('‹',function(){pages[kind]--;renderPicker(kind);});back.disabled=!pages[kind];pager.appendChild(back);
      var page=document.createElement('span');page.textContent=(pages[kind]+1)+' / '+pageCount;pager.appendChild(page);
      var forward=button('›',function(){pages[kind]++;renderPicker(kind);});forward.disabled=pages[kind]>=pageCount-1;pager.appendChild(forward);box.appendChild(pager);
    }
  }
  function renderVisible() { if(window.NAIUX)NAIUX.refreshQuick(); if(!q('#promptSetModal').classList.contains('hidden'))renderPicker('set');if(state.pendingImport)renderPicker('import'); }
  var oldImport=openMetadataImport;
  openMetadataImport=async function(file,isCurrent){await oldImport(file,isCurrent);if((!isCurrent||isCurrent())&&state.pendingImport){targets.import=0;pages.import=0;renderPicker('import');}};
  list();
  window.addEventListener('resize',renderVisible);
  window.NAITagFavorites=window.NAICharacterFavorites={list:list,toggle:toggle,isFavorite:isFavorite,starHtml:starHtml,renderPicker:renderPicker,apply:apply,undo:undo,update:update,append:append,canUndo:canUndo};
}());
