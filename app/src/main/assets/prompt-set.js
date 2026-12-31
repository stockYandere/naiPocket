(function () {
  'use strict';

  var MAX_ITEMS = 200;
  var MAX_MV = 1000;
  function boardCue(cue) {
    if (cue == null) return null;
    if (!Number.isSafeInteger(cue.start_ms) || !Number.isSafeInteger(cue.end_ms) ||
        cue.start_ms < 0 || cue.end_ms <= cue.start_ms || typeof cue.text !== 'string') return null;
    return {start_ms:cue.start_ms,end_ms:cue.end_ms,text:cue.text};
  }
  function sendMv() {
    if (run.active) return toast('생성을 마치거나 중단한 뒤 전송하세요.');
    var items=promptSet().items, plan=items[0] && items[0].mvPlan;
    if(!items.length || !items.every(function(i){return i.storyboard && i.mvPlan===plan && (!plan || i.mvFrame);})) return toast('스토리보드 세트를 확인하세요.');
    var pictures=[];
    items.forEach(function(item,index){
      if(item.cacheId) pictures.push({id:plan ? item.mvFrame : (index+1)+'-A',cache:item.cacheId});
    });
    if(!pictures.length) return toast('먼저 그림을 생성하세요.');
    if(pictures.length<items.length && !confirm('최신 그림 '+pictures.length+'장을 보내고, 나머지 '+(items.length-pictures.length)+'칸은 비워 둘까요?'))return;
    var job=plan ? {plan_id:plan,pictures:pictures} : {cues:items.map(function(i){return boardCue(i.mvCue);}),pictures:pictures};
    window.AndroidNovelAI.sendMvFrames(JSON.stringify(job));
  }
  var importSerial = 0;
  var mainImport = null, mainBatch = null, batchUndo = null;
  var MAX_PROMPT = 12000;
  var MAX_PREVIEW_LENGTH = 70000;
  var PAGE_SIZE = 5;
  // Zero is reserved for ordinary auto-generation. Never reuse a ticket on restart.
  var nextTicket = Date.now();
  var run = {
    active: false, waiting: false, stop: false, queue: [], position: 0,
    completed: 0, failures: 0, attempts: 0, currentIndex: -1,
    sentSignature: '', sentRequest: null, timer: null, ticket: 0
  };
  var awaitingNotification = false;
  var pendingStart = null;
  var reviewPage = 0;
  var inlineTab = {main:'positive',character:'positive'}, inlineCharacter = 0, inlineUndo = null;
  var editor = {
    mode: 'main', tab: 'positive', characterIndex: 0, draft: null
  };

  function q(selector, root) {
    return (root || document).querySelector(selector);
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function cleanBase(name) {
    var value = String(name || 'prompt_set').replace(/\.[^.]+$/, '').trim();
    return value.slice(0, 72) || 'prompt_set';
  }

  function cleanPrompt(value) {
    return String(value || '').slice(0, MAX_PROMPT);
  }

  function normalizeStatus(value) {
    if (value === 'done' || value === 'failed') return value;
    if (value === 'generating' && run.active) return value;
    return 'pending';
  }

  function normalizeCharacter(value) {
    value = value && typeof value === 'object' ? value : {};
    return {
      positive: cleanPrompt(value.positive),
      negative: cleanPrompt(value.negative),
      x: Number.isFinite(Number(value.x)) ? Math.max(0, Math.min(1, Number(value.x))) : 0.5,
      y: Number.isFinite(Number(value.y)) ? Math.max(0, Math.min(1, Number(value.y))) : 0.5
    };
  }

  function supportedModel(value) {
    var model = String(value || '');
    if (model === 'NovelAI V5 Full' || model === 'NovelAI V5 Curated' || model === 'NovelAI V4.5 Full') {
      return model;
    }
    return state.model || 'NovelAI V5 Full';
  }

  function supportedSampler(value) {
    if (window.NAISettings && typeof NAISettings.normalizeSampler === 'function') {
      return NAISettings.normalizeSampler(value || state.sampler);
    }
    return String(value || state.sampler || 'k_euler_ancestral');
  }

  // An image read with a known effort keeps it; otherwise the global choice applies.
  function itemWireId(item) {
    if (item.model === 'NovelAI V5 Full' && item.effort) {
      return item.effort === 'medium' ? 'nai-diffusion-5-full-medium' : 'nai-diffusion-5-full';
    }
    return modelWireId(item.model);
  }

  function normalizeItem(value, index) {
    value = value && typeof value === 'object' ? value : {};
    var characters = Array.isArray(value.characters)
      ? value.characters.slice(0, 32).map(normalizeCharacter) : [];
    var sourcePreview = String(value.sourcePreview || '');
    return {
      id: String(value.id || ('prompt_set_' + index + '_' + Date.now().toString(36))),
      sourceName: String(value.sourceName || ('image_' + (index + 1))).slice(0, 160),
      mainPositive: cleanPrompt(value.mainPositive),
      mainNegative: cleanPrompt(value.mainNegative),
      characters: characters,
      model: supportedModel(value.model),
      effort: value.effort === 'medium' || value.effort === 'high' ? value.effort : '',
      sampler: supportedSampler(value.sampler),
      width: Math.max(64, Number(value.width) || Number(state.width) || 832),
      height: Math.max(64, Number(value.height) || Number(state.height) || 1216),
      steps: Math.max(1, Math.min(50, Number(value.steps) || Number(state.steps) || 23)),
      scale: Math.max(0, Math.min(10, Number.isFinite(Number(value.scale)) ? Number(value.scale) : (Number(state.scale) || 7))),
      seed: NAISeed.parse(value.seed),
      storyboard: value.storyboard === true, mvCue:boardCue(value.mvCue),
      mvPlan: String(value.mvPlan||''), mvFrame: String(value.mvFrame||''),
      positionMode:value.positionMode==='custom'?'custom':'ai',
      detectedSummary: String(value.detectedSummary || '값 없음').slice(0, 240),
      sourcePreview: sourcePreview.length <= MAX_PREVIEW_LENGTH &&
        /^data:image\/(?:jpeg|webp|png);base64,/i.test(sourcePreview) ? sourcePreview : '',
      status: normalizeStatus(value.status),
      generatedCount: Math.max(0, Number(value.generatedCount) || 0),
      cacheId: String(value.cacheId || ''),
      fileName: String(value.fileName || ''),
      error: String(value.error || '').slice(0, 300)
    };
  }

  function normalizeSet() {
    var source = state.promptSet && typeof state.promptSet === 'object' ? state.promptSet : {};
    var items = Array.isArray(source.items)
      ? source.items.slice(0, source.items[0] && source.items[0].mvPlan ? MAX_MV : MAX_ITEMS).map(normalizeItem) : [];
    state.promptSet = {
      version: 2,
      title: String(source.title || (items.length ? cleanBase(items[0].sourceName) + ' 세트' : '프롬프트 세트')).slice(0, 100),
      currentIndex: Math.max(0, Math.min(Math.max(0, items.length - 1), Number(source.currentIndex) || 0)),
      items: items,
      selectedIds: Array.isArray(source.selectedIds) ? source.selectedIds.filter(function(id){return items.some(function(item){return item.id===id;});}) : [],
      updatedAt: String(source.updatedAt || '')
    };
    updateEntry();
    return state.promptSet;
  }

  function promptSet() {
    return normalizeSet();
  }

  function persist(flush) {
    var set = promptSet();
    set.updatedAt = new Date().toISOString();
    if (!window.NAIDraft) return;
    NAIDraft.mark();
    if (flush === true) return NAIDraft.flush();
  }

  function updateEntry() {
    var button = q('#openPromptSet');
    if (!button) return;
    var count = state.promptSet && Array.isArray(state.promptSet.items)
      ? state.promptSet.items.length : 0;
    button.disabled = count === 0;
    button.textContent = count ? '세트 ' + count : '세트';
  }

  function statusLabel(item) {
    if (item.status === 'done') return item.generatedCount > 1 ? item.generatedCount + '장' : '완료';
    if (item.status === 'failed') return '실패';
    if (item.status === 'generating') return '생성 중';
    return item.generatedCount ? item.generatedCount + '장 · 수정' : '대기';
  }

  function counts(set) {
    var done = 0;
    var failed = 0;
    set.items.forEach(function (item) {
      if (item.status === 'done') done += 1;
      if (item.status === 'failed') failed += 1;
    });
    return { done: done, failed: failed };
  }

  function preview(value, empty) {
    var text = String(value || '').trim();
    if (!text) return empty || '비어 있음';
    return text.length > 520 ? text.slice(0, 520) + '…' : text;
  }

  function charactersPreview(item) {
    if (!item.characters.length) return '캐릭터 프롬프트 없음';
    return item.characters.map(function (character, index) {
      return 'C' + (index + 1) + ' · ' + preview(character.positive, '긍정 프롬프트 없음');
    }).join('\n\n');
  }

  function pageBar(set) {
    var current = set.currentIndex;
    var start = Math.floor(current / PAGE_SIZE) * PAGE_SIZE;
    var end = Math.min(set.items.length, start + PAGE_SIZE);
    var html = '<button class="prompt-set-page-button prompt-set-page-arrow" data-set-move="-1">‹</button>';
    for (var index = start; index < end; index += 1) {
      html += '<button class="prompt-set-page-button' + (index === current ? ' active' : '') +
        '" data-set-index="' + index + '">' + (index + 1) + '</button>';
    }
    html += '<button class="prompt-set-page-button prompt-set-page-arrow" data-set-move="1">›</button>';
    return html;
  }

  function render() {
    var set = promptSet();
    var body = q('#promptSetBody');
    if (!body) return;
    q('#undoMainBatch').classList.toggle('hidden', !canUndoBatch(set));
    if (!set.items.length) {
      q('#previewPromptSetResult').disabled = true;
      body.innerHTML = '<div class="prompt-set-empty"><strong>저장된 프롬프트 세트가 없습니다.</strong>' +
        '<span>불러오기에서 이미지를 선택하세요.</span></div>';
      q('#promptSetSummary').textContent = '여러 이미지의 생성 정보를 번호별로 편집합니다.';
      return;
    }
    var item = set.items[set.currentIndex];
    var stats = counts(set);
    q('#previewPromptSetResult').disabled = !item.cacheId;
    q('#promptSetSummary').textContent = (item.mvFrame ? item.mvFrame + ' · ' : '') + set.items.length + '개 · 완료 ' + stats.done +
      (stats.failed ? ' · 실패 ' + stats.failed : '') +
      (run.active ? ' · ' + run.completed + '/' + run.queue.length + (run.waiting ? ' 대기' : ' 생성 중') : '');
    body.innerHTML = '<div class="prompt-set-project">' +
      '<div class="prompt-set-project-bar">' +
      '<button id="collectPromptSetCharacters" class="prompt-set-compact prompt-set-collect">그룹에 추가</button>' +
      '<button id="cleanupPromptSet" class="prompt-set-compact">프롬프트 정리</button>' +
      (item.storyboard ? '<button id="sendMv" class="prompt-set-compact">MVTool 전송</button>' : '<button id="replacePromptSet" class="prompt-set-compact">새 이미지</button>') +
      '<button id="clearPromptSet" class="prompt-set-compact prompt-set-delete"' +
      (run.active ? ' disabled' : '') + '>전체 삭제</button></div>' +
      '<div class="prompt-set-page-bar">' + pageBar(set) + '</div>' +
      '<div class="prompt-set-editor-grid">' + inlineCard(item,'main') + inlineCard(item,'character') + '</div>' +
      '<div id="setCharacterFavorites" class="character-favorite-picker set-tag-favorites"></div>' +
      '<div class="prompt-set-actions"><button id="generatePromptSetCurrent" class="action"' +
      (run.active ? ' disabled' : '') + '>현재 번호 생성</button><button id="generatePromptSetAll" class="action primary">' +
      (run.active ? '연속 생성 중단' : window.NAIUX&&NAIUX.scopeValue()==='selected'?NAIUX.scopeLabel()+' 생성':'전체 연속 생성') + '</button></div></div>';
    q('#generatePromptSetAll').classList.toggle('hidden',set.items.length===1&&!run.active);
    bindRendered();
    bindInline(item);
    if(window.NAICharacterFavorites)NAICharacterFavorites.renderPicker('set');
  }

  function bindRendered() {
    var set = promptSet();
    Array.prototype.forEach.call(q('#promptSetBody').querySelectorAll('[data-set-index]'), function (button) {
      button.onclick = function () { setCurrent(Number(button.dataset.setIndex)); };
    });
    Array.prototype.forEach.call(q('#promptSetBody').querySelectorAll('[data-set-move]'), function (button) {
      button.onclick = function () { setCurrent(set.currentIndex + Number(button.dataset.setMove)); };
    });
    q('#cleanupPromptSet').onclick = function () { if (window.NAIPromptCleanup) NAIPromptCleanup.open('set'); };
    q('#collectPromptSetCharacters').onclick = openCharacterCollector;
    q('#clearPromptSet').onclick = deleteSet;
    q('#openMainBatch').onclick = function () { openMainBatch(false); };
    q('#importSetMain').onclick = function () {
      if (mainImportBusy()) { q('#promptSetSummary').textContent = '생성을 마친 뒤 이미지를 불러오세요.'; return; }
      q('#setMainImageFile').click();
    };
    if(q('#sendMv')) q('#sendMv').onclick=sendMv;
    if(q('#replacePromptSet')) q('#replacePromptSet').onclick = function () {
      if (run.active) { toast('연속 생성을 중단한 뒤 새 이미지를 선택해 주세요.'); return; }
      q('#imageFileInput').click();
    };

    q('#generatePromptSetCurrent').onclick = function () { start([promptSet().currentIndex]); };
    q('#generatePromptSetAll').onclick = function () {
      if (run.active) stopRun('사용자 중단');
      else {var set=promptSet(),ids=window.NAIUX&&NAIUX.scopeValue()==='selected'?NAIUX.reference().ids:null;start(set.items.map(function(item,index){return !ids||ids.indexOf(item.id)>=0?index:-1;}).filter(function(index){return index>=0;}));}
    };
  }

  function setCurrent(index) {
    var set = promptSet();
    set.currentIndex = Math.max(0, Math.min(set.items.length - 1, Number(index) || 0));
    persist(true);
    render();
  }

  function open() {
    var set = promptSet();
    if (!set.items.length) {
      q('#imageFileInput').click();
      return;
    }
    render();
    q('#promptSetModal').classList.remove('hidden');
  }

  function close() {
    closeMainBatch();
    closeMainImport();
    if (window.NAIHistoryViewer && NAIHistoryViewer.isOpen()) NAIHistoryViewer.close();
    closeSourcePreview();
    closeReview();
    closePromptEditor();
    q('#promptSetModal').classList.add('hidden');
    persist(true);
  }

  function isOpen() {
    return !q('#promptSetModal').classList.contains('hidden');
  }

  function openResultPreview() {
    var set = promptSet(), current = set.items[set.currentIndex];
    if (!current || !current.cacheId || !window.NAIHistoryViewer) return false;
    var results = set.items.filter(function (item) { return !!item.cacheId; }).map(function (item) {
      return state.history.find(function (record) { return record.cacheId === item.cacheId; }) || {
        id: 'set_result_' + item.id + '_' + item.cacheId,
        cacheId: item.cacheId, fileName: item.fileName,
        meta: { preferredFileName: item.fileName, sequenceIndex: set.items.indexOf(item) + 1 },
        saveState: ''
      };
    });
    return NAIHistoryViewer.openItems(results, results.findIndex(function (item) { return item.cacheId === current.cacheId; }));
  }

  function syncGeneratedPrompts(request) {
    if (!request) return;
    var previous = state.characters || [];
    state.mainPositive = String(request.prompt || '');
    state.mainNegative = String(request.negativePrompt || '');
    state.characters = (request.characters || []).map(function (character, index) {
      return NAICharacters.normalizeCharacter(NAIRandomPreferences.inherit({
        fixedPrompt: String(character.positive || ''), randomPrompt: '',
        negative: String(character.negative || ''), x: character.x, y: character.y
      }, previous[index]));
    });
    state.positionMode = request.positionMode === 'custom' ? 'custom' : 'ai';
    if (state.positionMode === 'custom') state.positionsInitialized = true;
    NAICharacters.normalizeState();
    if (state.activePanel === 1 || state.activePanel === 2) {
      panelContent.innerHTML = renderPanel(state.activePanel);
      bindPanel(state.activePanel);
      if (window.NAIUX) NAIUX.refreshQuick();
    }
  }

  function markPending(item) {
    if (item.status === 'done' || item.status === 'failed') item.status = 'pending';
    item.error = '';
  }

  function cloneEditorDraft(item) {
    return {
      mainPositive: item.mainPositive,
      mainNegative: item.mainNegative,
      characters: item.characters.map(function (character) {
        return normalizeCharacter(character);
      })
    };
  }

  function collectionTexts(item) {
    var result = [item.mainPositive, item.mainNegative];
    (item.characters || []).forEach(function (character) {
      result.push(character.positive, character.negative);
    });
    return result;
  }

  function collectionSources() {
    var set = promptSet();
    if (!set.items.length) return [];
    var editing = editor.draft && !q('#promptSetPromptModal').classList.contains('hidden');
    if (editing) saveEditorValue();
    var current = editing ? editor.draft : set.items[set.currentIndex];
    var all = [];
    set.items.forEach(function (item, index) {
      all = all.concat(collectionTexts(index === set.currentIndex ? current : item));
    });
    var suffix = editing ? ' · 편집 중인 내용 기준' : '';
    if(window.NAIUX){var selected=cleanupSnapshot(NAIUX.reference()),texts=[];selected.forEach(function(item){texts=texts.concat(collectionTexts(item));});return [{label:NAIUX.scopeLabel(),hint:'상단에서 선택한 적용 범위의 메인·캐릭터 긍정/부정'+suffix,texts:texts}];}
    return [
      {label: '현재 번호', hint: (set.currentIndex + 1) + '번의 메인·모든 캐릭터 긍정/부정' + suffix, texts: collectionTexts(current)},
      {label: '세트 전체', hint: '세트 ' + set.items.length + '개의 메인·모든 캐릭터 긍정/부정' + suffix, texts: all}
    ];
  }

  function scopedItems(set, scope) {
    if(scope && typeof scope==='object' && Array.isArray(scope.ids))return set.items.filter(function(item){return scope.ids.indexOf(item.id)>=0;});
    if(scope===true || scope==='all')return set.items;
    if(scope==='selected')return set.items.filter(function(item){return set.selectedIds.indexOf(item.id)>=0;});
    return set.items[set.currentIndex] ? [set.items[set.currentIndex]] : [];
  }
  function cleanupSnapshot(scope) {
    var set = promptSet(), editing = editor.draft && !q('#promptSetPromptModal').classList.contains('hidden');
    if (editing) saveEditorValue();
    return scopedItems(set,scope).map(function(item){
      var value = editing && item.id === set.items[set.currentIndex].id ? editor.draft : item;
      return {id:item.id,sourceName:item.sourceName,model:item.model,_settings:{model:item.model,sampler:item.sampler,width:item.width,height:item.height,steps:item.steps,scale:item.scale},mainPositive:value.mainPositive,mainNegative:value.mainNegative,characters:JSON.parse(JSON.stringify(value.characters))};
    });
  }
  function applyCleanupSnapshot(incoming, scope, quiet) {
    if (run.active || state.generating) return false;
    var set = promptSet(), before = JSON.parse(JSON.stringify(set));
    var expected = scopedItems(set,scope);
    if (!expected.length || expected.length !== incoming.length || expected.some(function(item,i){return !item || item.id !== incoming[i].id;})) return false;
    if(incoming.some(function(item){return typeof item.mainPositive!=='string'||typeof item.mainNegative!=='string'||item.mainPositive.length>MAX_PROMPT||item.mainNegative.length>MAX_PROMPT||(item.characters||[]).some(function(c){return String(c.positive||'').length>MAX_PROMPT||String(c.negative||'').length>MAX_PROMPT;});}))return false;
    incoming.forEach(function(cleaned){
      var item = set.items.find(function(value){return value.id === cleaned.id;});
      var value = {mainPositive:cleaned.mainPositive,mainNegative:cleaned.mainNegative,characters:cleaned.characters.map(normalizeCharacter)};
      if(cleaned._settings){var normalized=normalizeItem(Object.assign({},item,cleaned._settings),0);['model','sampler','width','height','steps','scale'].forEach(function(k){if(item[k]!==normalized[k]){item[k]=normalized[k];markPending(item);}});}
      if(JSON.stringify(cloneEditorDraft(item))!==JSON.stringify(value)){Object.assign(item,value);markPending(item);}
    });
    set.updatedAt = new Date().toISOString();
    if (window.NAIDraft) { NAIDraft.mark(); if (!NAIDraft.flush()) {state.promptSet=before;return false;} }
    var editing = editor.draft && !q('#promptSetPromptModal').classList.contains('hidden');
    if(editing){editor.draft=cloneEditorDraft(set.items[set.currentIndex]);editor.characterIndex=Math.min(editor.characterIndex,Math.max(0,editor.draft.characters.length-1));renderPromptEditor();}
    if(!quiet)render();return true;
  }
  function inlineTarget(id){return id==='setInlineCharacter'?{character:true,index:Math.min(inlineCharacter,Math.max(0,state.promptSet.items[state.promptSet.currentIndex].characters.length-1)),key:inlineTab.character}:{character:false,key:inlineTab.main==='negative'?'mainNegative':'mainPositive'};}
  function inlineCard(item,kind){
    var main=kind==='main',tab=inlineTab[kind],ci=Math.min(inlineCharacter,Math.max(0,item.characters.length-1)),c=item.characters[ci];
    var value=main?(tab==='positive'?item.mainPositive:item.mainNegative):(c?(tab==='positive'?c.positive:c.negative):'');
    var nav=main?'<div class="ux-inline-nav main-batch-nav"><button id="importSetMain" aria-label="이미지 불러오기 · 메인 일괄 교체"'+(run.active?' disabled':'')+'>이미지 불러오기</button><button id="openMainBatch"'+(run.active?' disabled':'')+'>일괄 수정</button></div>':'<div class="ux-inline-nav"><button data-inline-move="-1" aria-label="이전 캐릭터">‹</button><span id="setInlineCharacterCount">'+(item.characters.length?'C'+(ci+1)+' / '+item.characters.length:'캐릭터 없음')+'</span><button data-inline-move="1" aria-label="다음 캐릭터">›</button><button id="setInlineAdd" aria-label="캐릭터 추가">＋</button></div>';
    return '<section class="prompt-set-editor-button ux-inline-card" data-inline-card="'+kind+'"><strong>'+(main?'메인 프롬프트':'캐릭터 프롬프트')+'</strong><div class="ux-inline-tabs"><button data-inline-kind="'+kind+'" data-inline-tab="positive" class="'+(tab==='positive'?'active':'')+'">긍정</button><button data-inline-kind="'+kind+'" data-inline-tab="negative" class="'+(tab==='negative'?'active':'')+'">부정</button><button data-inline-expand="'+kind+'" aria-label="프롬프트 크게 편집">확대</button></div>'+nav+'<textarea id="setInline'+(main?'Main':'Character')+'" class="prompt-set-preview ux-inline-input" maxlength="'+MAX_PROMPT+'" aria-label="'+(main?'메인':'C'+(ci+1))+' '+(tab==='positive'?'긍정':'부정')+'" placeholder="'+(main?'메인 프롬프트':'캐릭터 태그를 입력하세요')+'"'+(run.active?' disabled':'')+'>'+escapeHtml(value)+'</textarea></section>';
  }
  function rememberInline(){
    var set=state.promptSet, item=set.items[set.currentIndex];
    if(!inlineUndo || inlineUndo.id!==item.id || inlineUndo.after!==itemSignature(item))inlineUndo={id:item.id,before:Object.assign({id:item.id,sourceName:item.sourceName,model:item.model},cloneEditorDraft(item)),after:itemSignature(item)};
  }
  function updateInline(kind,value){
    if(run.active || state.generating)return false;
    var set=promptSet(),item=set.items[set.currentIndex],before=JSON.parse(JSON.stringify(set));
    if(!item)return false;
    rememberInline();
    value=cleanPrompt(value);
    if(kind==='main')item[inlineTab.main==='positive'?'mainPositive':'mainNegative']=value;
    else{var ci=Math.min(inlineCharacter,Math.max(0,item.characters.length-1));if(!item.characters[ci])item.characters[ci]=normalizeCharacter({});item.characters[ci][inlineTab.character]=value;}
    markPending(item);set.updatedAt=new Date().toISOString();NAIDraft.mark();
    if(!NAIDraft.flush()){state.promptSet=before;toast('편집 내용을 저장하지 못했습니다.');return false;}
    batchUndo = null; q('#undoMainBatch').classList.add('hidden');
    inlineUndo.after=itemSignature(item);q('#setInlineUndo').disabled=false;q('#setInlineCharacterCount').textContent=item.characters.length?'C'+(Math.min(inlineCharacter,item.characters.length-1)+1)+' / '+item.characters.length:'캐릭터 없음';return true;
  }
  function undoInline(){
    var set=promptSet(),item=set.items[set.currentIndex];
    if(!inlineUndo||item.id!==inlineUndo.id||itemSignature(item)!==inlineUndo.after)return false;
    if(!applyCleanupSnapshot([inlineUndo.before],false))return false;inlineUndo=null;render();return true;
  }
  function bindInline(item){
    q('#setInlineUndo').disabled=!inlineUndo||inlineUndo.id!==item.id||inlineUndo.after!==itemSignature(item);
    q('#setInlineUndo').onclick=function(){if(undoInline()&&window.NAIPromptCleanup)NAIPromptCleanup.close();};
    ['main','character'].forEach(function(kind){var input=q(kind==='main'?'#setInlineMain':'#setInlineCharacter');input.onfocus=rememberInline;input.oninput=function(){if(!updateInline(kind,input.value)){var now=promptSet().items[promptSet().currentIndex];input.value=kind==='main'?now[inlineTab.main==='positive'?'mainPositive':'mainNegative']:(now.characters[Math.min(inlineCharacter,Math.max(0,now.characters.length-1))]||{})[inlineTab.character]||'';}};});
    Array.prototype.forEach.call(q('#promptSetBody').querySelectorAll('[data-inline-tab]'),function(b){b.onclick=function(){inlineTab[b.dataset.inlineKind]=b.dataset.inlineTab;render();};});
    Array.prototype.forEach.call(q('#promptSetBody').querySelectorAll('[data-inline-expand]'),function(b){b.onclick=function(){openPromptEditor(b.dataset.inlineExpand);};});
    Array.prototype.forEach.call(q('#promptSetBody').querySelectorAll('[data-inline-move]'),function(b){b.disabled=Number(b.dataset.inlineMove)<0?inlineCharacter<=0:inlineCharacter>=item.characters.length-1;b.onclick=function(){inlineCharacter=Math.max(0,Math.min(item.characters.length-1,inlineCharacter+Number(b.dataset.inlineMove)));render();};});
    q('#setInlineAdd').onclick=function(){if(run.active||state.generating)return;rememberInline();var values=cleanupSnapshot(false);if(values[0].characters.length>=(String(item.model).indexOf('V4.5')>=0?6:32)){toast('캐릭터 수 제한에 도달했습니다.');return;}values[0].characters.push(normalizeCharacter({}));if(applyCleanupSnapshot(values,false)){inlineCharacter=values[0].characters.length-1;inlineUndo.after=itemSignature(state.promptSet.items[state.promptSet.currentIndex]);render();}};
    q('#setInlineDelete').disabled=!item.characters.length;
    q('#setInlineDelete').onclick=function(){if(run.active||state.generating)return;rememberInline();var values=cleanupSnapshot(false);values[0].characters.splice(Math.min(inlineCharacter,values[0].characters.length-1),1);if(applyCleanupSnapshot(values,false)){inlineCharacter=Math.max(0,inlineCharacter-1);inlineUndo.after=itemSignature(promptSet().items[promptSet().currentIndex]);render();if(window.NAIPromptCleanup)NAIPromptCleanup.close();}};
  }
  function openCharacterCollector() {
    if (window.NAIPromptCharacters) NAIPromptCharacters.openPromptSet();
  }

  function editorValue() {
    if (!editor.draft) return '';
    if (editor.mode === 'main') {
      return editor.tab === 'positive' ? editor.draft.mainPositive : editor.draft.mainNegative;
    }
    var character = editor.draft.characters[editor.characterIndex];
    if (!character) return '';
    return editor.tab === 'positive' ? character.positive : character.negative;
  }

  function saveEditorValue() {
    if (!editor.draft) return;
    var value = cleanPrompt(q('#promptSetPromptEditor').value);
    if (editor.mode === 'main') {
      if (editor.tab === 'positive') editor.draft.mainPositive = value;
      else editor.draft.mainNegative = value;
      return;
    }
    var character = editor.draft.characters[editor.characterIndex];
    if (!character) return;
    if (editor.tab === 'positive') character.positive = value;
    else character.negative = value;
  }

  function renderCharacterNav() {
    var nav = q('#promptSetCharacterNav');
    var actions = q('#promptSetCharacterActions');
    var pages = q('#promptSetCharacterPages');
    var isCharacter = editor.mode === 'character';
    nav.classList.toggle('hidden', !isCharacter);
    actions.classList.toggle('hidden', !isCharacter);
    if (!isCharacter) return;
    var length = editor.draft.characters.length;
    var start = Math.floor(editor.characterIndex / PAGE_SIZE) * PAGE_SIZE;
    var end = Math.min(length, start + PAGE_SIZE);
    var html = '';
    for (var index = start; index < end; index += 1) {
      html += '<button type="button" data-set-character="' + index + '" class="' +
        (index === editor.characterIndex ? 'active' : '') + '">C' + (index + 1) + '</button>';
    }
    pages.innerHTML = html;
    q('#promptSetCharacterPrev').disabled = editor.characterIndex <= 0;
    q('#promptSetCharacterNext').disabled = editor.characterIndex >= length - 1;
    q('#deletePromptSetCharacter').disabled = length <= 1;
    Array.prototype.forEach.call(pages.querySelectorAll('[data-set-character]'), function (button) {
      button.onclick = function () {
        saveEditorValue();
        editor.characterIndex = Number(button.dataset.setCharacter) || 0;
        renderPromptEditor();
      };
    });
  }

  function renderPromptEditor() {
    var itemNumber = promptSet().currentIndex + 1;
    q('#promptSetPromptTitle').textContent = editor.mode === 'main'
      ? itemNumber + '번 메인 프롬프트'
      : itemNumber + '번 캐릭터 C' + (editor.characterIndex + 1);
    q('#promptSetPromptHint').textContent = editor.mode === 'main'
      ? '일괄 수정은 지금 보는 한 칸에만 적용돼요.'
      : '캐릭터별 긍정·부정 프롬프트를 수정합니다.';
    q('#expandMainBatch').classList.toggle('hidden', editor.mode !== 'main');
    q('#applyPromptSetPrompt').textContent = editor.mode === 'main' ? '현재 적용' : '적용';
    q('#promptSetPositive').classList.toggle('active', editor.tab === 'positive');
    q('#promptSetNegative').classList.toggle('active', editor.tab === 'negative');
    q('#promptSetPromptModal .prompt-set-prompt-card').classList.toggle('character-mode', editor.mode === 'character');
    renderCharacterNav();
    q('#promptSetPromptEditor').dataset.outfitTarget = (editor.mode === 'main' ? 'main' : 'C' + editor.characterIndex) + ':' + editor.tab;
    q('#promptSetPromptEditor').value = editorValue();
  }

  function openPromptEditor(mode) {
    var set = promptSet();
    var item = set.items[set.currentIndex];
    editor.mode = mode === 'character' ? 'character' : 'main';
    editor.tab = inlineTab[editor.mode];
    editor.characterIndex = Math.min(inlineCharacter,Math.max(0,item.characters.length-1));
    editor.draft = cloneEditorDraft(item);
    if (editor.mode === 'character' && !editor.draft.characters.length) {
      editor.draft.characters.push(normalizeCharacter({}));
    }
    renderPromptEditor();
    q('#promptSetPromptModal').classList.remove('hidden');
  }

  function closePromptEditor() {
    q('#promptSetPromptModal').classList.add('hidden');
    q('#promptSetPromptModal .prompt-set-prompt-card').classList.remove('character-mode');
    editor.draft = null;
  }

  function openSourcePreview() {
    var set = promptSet();
    var item = set.items[set.currentIndex];
    if (!item || !item.sourcePreview) {
      toast('이 세트에는 원본 미리보기가 없습니다. 새 이미지로 다시 불러오면 저장됩니다.');
      return;
    }
    q('#promptSetSourcePreviewImage').src = item.sourcePreview;
    q('#promptSetSourcePreviewName').textContent = item.sourceName;
    q('#promptSetSourcePreviewModal').classList.remove('hidden');
  }

  function closeSourcePreview() {
    q('#promptSetSourcePreviewModal').classList.add('hidden');
    q('#promptSetSourcePreviewImage').removeAttribute('src');
    q('#promptSetSourcePreviewName').textContent = '';
  }

  function deleteSet() {
    var set = promptSet();
    if (!set.items.length) return;
    if (run.active) {
      toast('연속 생성을 중단한 뒤 세트를 삭제해 주세요.');
      return;
    }
    if (!confirm('현재 프롬프트 세트 ' + set.items.length + '개를 삭제할까요?\n생성 결과와 갤러리 파일은 삭제되지 않습니다.')) return;
    pendingStart = null;
    awaitingNotification = false;
    inlineUndo = null;
    inlineCharacter = 0;
    reviewPage = 0;
    closeSourcePreview();
    closeReview();
    closePromptEditor();
    state.promptSet = {
      version: 2, title: '프롬프트 세트', currentIndex: 0, items: [],
      updatedAt: new Date().toISOString()
    };
    updateEntry();
    persist(true);
    q('#promptSetModal').classList.add('hidden');
    toast('프롬프트 세트를 삭제했습니다.');
  }

  function applyPromptEditor() {
    if (!editor.draft) return closePromptEditor();
    saveEditorValue();
    var set = promptSet();
    var item = set.items[set.currentIndex];
    var before = itemSignature(item);
    item.mainPositive = editor.draft.mainPositive;
    item.mainNegative = editor.draft.mainNegative;
    item.characters = editor.draft.characters.map(normalizeCharacter);
    if (before !== itemSignature(item)) markPending(item);
    persist(true);
    closePromptEditor();
    render();
  }

  function addEditorCharacter() {
    saveEditorValue();
    if (editor.draft.characters.length >= 32) {
      toast('캐릭터는 최대 32명까지 추가할 수 있습니다.');
      return;
    }
    editor.draft.characters.push(normalizeCharacter({}));
    editor.characterIndex = editor.draft.characters.length - 1;
    renderPromptEditor();
  }

  function deleteEditorCharacter() {
    saveEditorValue();
    if (editor.draft.characters.length <= 1) return;
    editor.draft.characters.splice(editor.characterIndex, 1);
    editor.characterIndex = Math.max(0, Math.min(editor.characterIndex, editor.draft.characters.length - 1));
    renderPromptEditor();
  }

  function openReview() {
    reviewPage = Math.floor(promptSet().currentIndex / PAGE_SIZE);
    renderReview();
    q('#promptSetReviewModal').classList.remove('hidden');
  }

  function closeReview() {
    q('#promptSetReviewModal').classList.add('hidden');
  }

  function renderReview() {
    var set = promptSet();
    var pageCount = Math.max(1, Math.ceil(set.items.length / PAGE_SIZE));
    reviewPage = Math.max(0, Math.min(pageCount - 1, reviewPage));
    var start = reviewPage * PAGE_SIZE;
    var rows = '';
    for (var slot = 0; slot < PAGE_SIZE; slot += 1) {
      var index = start + slot;
      var item = set.items[index];
      if (!item) {
        rows += '<div></div>';
        continue;
      }
      rows += '<button class="prompt-set-review-row" data-set-review-index="' + index + '"><strong>' +
        (index + 1) + '</strong><span class="prompt-set-review-text"><strong>' + escapeHtml(item.sourceName) +
        '</strong><small>' + escapeHtml(preview(item.mainPositive, '메인 프롬프트 없음')) +
        '</small></span><span class="prompt-set-status ' + item.status + '">' + statusLabel(item) + '</span></button>';
    }
    q('#promptSetReviewList').innerHTML = rows;
    q('#promptSetReviewSummary').textContent = set.items.length + '개 · ' + (reviewPage + 1) + ' / ' + pageCount + '페이지';
    var pages = '';
    for (var page = 0; page < pageCount; page += 1) {
      pages += '<button class="prompt-set-page-button' + (page === reviewPage ? ' active' : '') +
        '" data-set-review-page="' + page + '">' + (page + 1) + '</button>';
    }
    q('#promptSetReviewPages').innerHTML = pages;
    Array.prototype.forEach.call(q('#promptSetReviewList').querySelectorAll('[data-set-review-index]'), function (button) {
      button.onclick = function () {
        closeReview();
        setCurrent(Number(button.dataset.setReviewIndex));
      };
    });
    Array.prototype.forEach.call(q('#promptSetReviewPages').querySelectorAll('[data-set-review-page]'), function (button) {
      button.onclick = function () { reviewPage = Number(button.dataset.setReviewPage) || 0; renderReview(); };
    });
  }

  function emptyMeta(file, message) {
    return {
      sourceName: file.name,
      mainPositive: '', mainNegative: '', characters: [],
      model: state.model, sampler: state.sampler,
      width: state.width, height: state.height, steps: state.steps, scale: state.scale,
      detectedSummary: message || '메타데이터 없음', status: 'pending', error: ''
    };
  }

  function itemFromMeta(file, meta, index, sourcePreview) {
    return normalizeItem({
      sourceName: file.name,
      sourcePreview: sourcePreview || '',
      seed:meta.seed,positionMode:meta.positionMode,
      mainPositive: meta.mainPositive,
      mainNegative: meta.mainNegative,
      characters: meta.characters,
      model: meta.model || state.model,
      effort: meta.effort || '',
      sampler: meta.sampler || state.sampler,
      width: meta.width || state.width,
      height: meta.height || state.height,
      steps: meta.steps == null ? state.steps : meta.steps,
      scale: meta.scale == null ? state.scale : meta.scale,
      detectedSummary: meta.detectedSummary || '값 없음',
      status: 'pending'
    }, index);
  }

  function readFileAsDataUrl(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(String(reader.result || '')); };
      reader.onerror = function () { reject(reader.error || new Error('이미지 읽기 실패')); };
      reader.readAsDataURL(file);
    });
  }

  function drawPreview(image, maxEdge, quality) {
    var width = Number(image.naturalWidth || image.width) || 1;
    var height = Number(image.naturalHeight || image.height) || 1;
    var scale = Math.min(1, maxEdge / Math.max(width, height));
    var canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    var context = canvas.getContext('2d');
    if (!context) return '';
    context.fillStyle = '#080a0e';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', quality);
  }

  async function createSourcePreview(file, compact) {
    var dataUrl = await readFileAsDataUrl(file);
    return new Promise(function (resolve) {
      var image = new Image();
      image.onload = function () {
        try {
          var result = drawPreview(image, compact ? 240 : 420, compact ? 0.48 : 0.62);
          if (result.length > (compact ? 16000 : MAX_PREVIEW_LENGTH)) result = drawPreview(image, compact ? 160 : 300, compact ? 0.4 : 0.48);
          resolve(result.length <= (compact ? 16000 : MAX_PREVIEW_LENGTH) ? result : '');
        } catch (ignored) { resolve(''); }
      };
      image.onerror = function () { resolve(''); };
      image.src = dataUrl;
    });
  }

  function closeMainBatch() {
    mainBatch = null;
    q('#mainBatchModal').classList.add('hidden');
  }

  function openMainBatch(expanded) {
    if (mainImportBusy()) return toast('생성을 마친 뒤 일괄 수정하세요.');
    var set = promptSet(), item = set.items[set.currentIndex];
    if (!item || (expanded && (!editor.draft || editor.mode !== 'main'))) return;
    if (expanded) saveEditorValue();
    var tab = expanded ? editor.tab : inlineTab.main;
    var key = tab === 'positive' ? 'mainPositive' : 'mainNegative';
    var field = expanded ? q('#promptSetPromptEditor') : q('#setInlineMain');
    var selected = field.selectionEnd > field.selectionStart ? field.value.slice(field.selectionStart, field.selectionEnd).trim() : '';
    var scope = q('#mainBatchScope');
    scope.innerHTML = '<option value="all">전체 ' + set.items.length + '장</option>' +
      '<option value="selected"' + (set.selectedIds.length ? '' : ' disabled') + '>선택 ' + set.selectedIds.length + '장</option>';
    scope.value = window.NAIUX && NAIUX.scopeValue() === 'selected' && set.selectedIds.length ? 'selected' : 'all';
    mainBatch = {
      key: key, tab: tab, expanded: expanded, source: item.id, serial: importSerial,
      rows: set.items.map(function (row) { return {id: row.id, value: row[key]}; }),
      draft: expanded ? editor.draft[key] : item[key], selected: set.selectedIds.slice()
    };
    q('#mainBatchTitle').textContent = '메인 ' + (tab === 'positive' ? '긍정' : '부정') + ' 일괄 수정';
    q('#mainBatchSource').textContent = (set.currentIndex + 1) + '번에서 복사할 내용';
    q('#mainBatchValue').value = expanded ? editor.draft[key] : item[key];
    q('#mainBatchFind').value = selected.length <= 500 ? selected : '';
    q('#mainBatchReplace').value = '';
    q('#mainBatchExact').checked = true;
    q('#mainBatchModal').classList.remove('hidden');
    setBatchMode(!selected || selected.length > 500);
  }

  function setBatchMode(copy) {
    mainBatch.copy = copy;
    q('#mainBatchTags').classList.toggle('active', !copy);
    q('#mainBatchCopy').classList.toggle('active', copy);
    q('#mainBatchSearch').classList.toggle('hidden', copy);
    q('#mainBatchFull').classList.toggle('hidden', !copy);
    previewMainBatch();
  }

  function previewMainBatch() {
    if (!mainBatch) return;
    var batch = mainBatch, selected = q('#mainBatchScope').value === 'selected';
    var exact = q('#mainBatchExact').checked;
    var find = q('#mainBatchFind').value, replacement = q('#mainBatchReplace').value;
    var full = q('#mainBatchValue').value, changes = [], overflow = false;
    var ready = batch.copy || !!find.trim();
    var memo = new Map();
    if (ready) batch.rows.forEach(function (row, i) {
      if (selected && batch.selected.indexOf(row.id) < 0) return;
      var old = row.id === batch.source ? batch.draft : row.value, value = full;
      if (!batch.copy) {
        if (overflow) return;
        if (!memo.has(old)) {
          var edited = exact ? NAIPromptCleanup.editTag(old, find, replacement.trim()) : old.split(find).join(replacement);
          if (edited.length > MAX_PROMPT) { overflow = true; return; }
          memo.set(old, edited);
        }
        value = memo.get(old);
      }
      if (value.length > MAX_PROMPT) { overflow = true; return; }
      if (value !== row.value && (batch.copy || value !== old)) changes.push({index:i, value:value});
    });
    q('#mainBatchHint').textContent = batch.copy
      ? '대상 번호의 메인 ' + (batch.tab === 'positive' ? '긍정' : '부정') + ' 전체를 위 내용으로 교체해요. 캐릭터와 생성 설정은 유지돼요.'
      : exact ? '가중치는 유지하고 일치하는 태그만 바꿔요.' : '문장 안에서도 대소문자와 띄어쓰기가 같은 부분을 모두 바꿔요.';
    q('#mainBatchCount').textContent = overflow ? '12,000자 초과' : !ready ? '찾을 문구를 입력하세요' :
      changes.length ? changes.length + '장 변경 예정' : '바뀌는 내용이 없어요';
    q('#applyMainBatch').disabled = overflow || !changes.length;
    q('#applyMainBatch').textContent = !batch.copy && !replacement.trim() ? '일괄 삭제' : '일괄 적용';
    return overflow ? [] : changes;
  }

  function saveMainBatch(set, items) {
    state.promptSet = Object.assign({}, set, {items:items, updatedAt:new Date().toISOString()});
    NAIDraft.mark();
    if (NAIDraft.flush()) return true;
    state.promptSet = set;
    NAIDraft.mark();
    return false;
  }

  function applyMainBatch() {
    var batch = mainBatch;
    if (!batch) return;
    var status = q('#mainBatchCount');
    if (mainImportBusy()) { status.textContent = '생성 중에는 바꿀 수 없어요.'; return; }
    var set = promptSet(), key = batch.key;
    if (batch.serial !== importSerial || set.items.length !== batch.rows.length ||
        !set.items[set.currentIndex] || set.items[set.currentIndex].id !== batch.source ||
        set.items.some(function (item,i) { return item.id !== batch.rows[i].id || item[key] !== batch.rows[i].value; })) {
      closeMainBatch();
      q('#promptSetSummary').textContent = '세트가 바뀌었어요. 다시 열어 주세요.';
      return;
    }
    var changes = previewMainBatch();
    if (!changes.length) return;
    var empty = changes.filter(function (change) { return !change.value.trim(); }).length;
    if (empty && !confirm(empty + '장의 메인 ' + (batch.tab === 'positive' ? '긍정' : '부정') + '이 비게 돼요. 계속할까요?')) return;
    var items = set.items.slice();
    changes.forEach(function (change) {
      var row = Object.assign({}, items[change.index]);
      row[key] = change.value;
      markPending(row);
      items[change.index] = row;
    });
    if (!saveMainBatch(set, items)) { status.textContent = '저장 실패 · 다시 시도하세요.'; return; }
    batchUndo = {key:key, serial:importSerial, changes:changes.map(function (change) {
      var old = set.items[change.index];
      return {index:change.index, id:old.id, value:old[key], status:old.status, error:old.error,
        after:itemSignature(items[change.index]), count:old.generatedCount};
    })};
    inlineUndo = null;
    closeMainBatch();
    if (batch.expanded) {
      inlineTab.main = batch.tab;
      var other = key === 'mainPositive' ? 'mainNegative' : 'mainPositive';
      var current = items[set.currentIndex];
      if (current[key] !== batch.rows[set.currentIndex].value || batch.copy && current[key] === q('#mainBatchValue').value) editor.draft[key] = current[key];
      if (editor.draft[other] !== current[other] || editor.draft[key] !== current[key]) {
        renderPromptEditor();
      } else closePromptEditor();
    }
    render();
    q('#promptSetSummary').textContent = '메인 ' + (batch.tab === 'positive' ? '긍정' : '부정') + ' · ' + changes.length + '장 수정';
  }

  function canUndoBatch(set) {
    return batchUndo && !mainImportBusy() && batchUndo.serial === importSerial &&
      batchUndo.changes.every(function (change) {
        var item = set.items[change.index];
        return item && item.id === change.id && item.status === 'pending' &&
          item.generatedCount === change.count && itemSignature(item) === change.after;
      });
  }

  function undoMainBatch() {
    var set = promptSet();
    if (!canUndoBatch(set)) return render();
    var items = set.items.slice();
    batchUndo.changes.forEach(function (change) {
      var item = Object.assign({}, items[change.index], {status:change.status, error:change.error});
      item[batchUndo.key] = change.value;
      items[change.index] = item;
    });
    if (!saveMainBatch(set, items)) { q('#promptSetSummary').textContent = '되돌리기 저장 실패'; return; }
    batchUndo = null;
    render();
  }

  function mainImportBusy() {
    return run.active || awaitingNotification || state.generating ||
      (window.NAIAutoUI && NAIAutoUI.isRunning()) ||
      (window.NAILyricSequence && NAILyricSequence.isRunning());
  }

  function closeMainImport() {
    mainImport = null;
    q('#setMainImportModal').classList.add('hidden');
    q('#setMainPositive').value = q('#setMainNegative').value = '';
    q('#applySetMainImport').disabled = true;
  }

  async function readMainImport() {
    var input = q('#setMainImageFile'), files = Array.from(input.files || []);
    input.value = '';
    if (!files.length || !isOpen()) return;
    if (files.length !== 1 || !isLikelyImageFile(files[0])) {
      q('#promptSetSummary').textContent = '메인을 가져올 이미지를 한 장만 선택하세요.';
      return;
    }
    var set = promptSet();
    if (!set.items.length || mainImportBusy()) return;
    var draft = mainImport = {serial: ++importSerial, ids: set.items.map(function (item) { return item.id; })};
    var positive = q('#setMainPositive'), negative = q('#setMainNegative');
    var hint = q('#setMainImportHint'), apply = q('#applySetMainImport');
    positive.value = negative.value = '';
    positive.disabled = negative.disabled = apply.disabled = true;
    apply.textContent = set.items.length + '개 일괄 적용';
    hint.textContent = '이미지에서 메인 프롬프트를 읽고 있어요…';
    q('#setMainImportModal').classList.remove('hidden');
    try {
      var meta = await readImageMetadata(files[0]);
      if (mainImport !== draft || draft.serial !== importSerial) return;
      if (typeof meta.mainPositive !== 'string' || typeof meta.mainNegative !== 'string' ||
          (!meta.mainPositive.trim() && !meta.mainNegative.trim())) {
        hint.textContent = '메인 프롬프트가 없어요. 생성 정보가 담긴 원본 이미지를 선택하세요.';
        return;
      }
      if (meta.mainPositive.length > MAX_PROMPT || meta.mainNegative.length > MAX_PROMPT) {
        hint.textContent = '이미지의 메인 프롬프트가 12,000자를 초과해 불러올 수 없어요.';
        return;
      }
      positive.value = meta.mainPositive;
      negative.value = meta.mainNegative;
      positive.disabled = negative.disabled = apply.disabled = false;
      hint.textContent = '모든 번호의 긍정·부정을 함께 바꿔요. 캐릭터와 생성 설정은 유지해요.';
    } catch (error) {
      if (mainImport === draft) hint.textContent = '이미지를 읽지 못했어요. 다른 원본 이미지를 선택하세요.';
    }
  }

  function applyMainImport() {
    var apply = q('#applySetMainImport'), hint = q('#setMainImportHint');
    if (!mainImport || apply.disabled) return;
    if (mainImportBusy()) { hint.textContent = '생성이 끝나면 다시 적용하세요.'; return; }
    var set = promptSet();
    if (mainImport.serial !== importSerial || set.items.length !== mainImport.ids.length ||
        set.items.some(function (item, i) { return item.id !== mainImport.ids[i]; })) {
      closeMainImport();
      q('#promptSetSummary').textContent = '세트가 바뀌었어요. 이미지를 다시 불러오세요.';
      return;
    }
    var positive = q('#setMainPositive').value, negative = q('#setMainNegative').value;
    if (!positive.trim() && !negative.trim()) { hint.textContent = '메인 프롬프트를 입력하세요.'; return; }
    if ((!positive.trim() || !negative.trim()) &&
        !confirm('전체 ' + set.items.length + '개의 메인 ' + (positive.trim() ? '부정' : '긍정') + '을 비우고 적용할까요?')) return;

    // Keep the original set intact until the complete replacement has been saved.
    var items = set.items.map(function (item) {
      if (item.mainPositive === positive && item.mainNegative === negative) return item;
      var next = Object.assign({}, item, {mainPositive: positive, mainNegative: negative});
      markPending(next);
      return next;
    });
    state.promptSet = Object.assign({}, set, {items: items, updatedAt: new Date().toISOString()});
    NAIDraft.mark();
    if (!NAIDraft.flush()) {
      state.promptSet = set;
      NAIDraft.mark();
      hint.textContent = '저장하지 못해 기존 세트를 유지했어요. 다시 적용하세요.';
      return;
    }
    inlineUndo = null;
    closeMainImport();
    render();
    q('#promptSetSummary').textContent += ' · 메인 일괄 적용 완료';
  }

  async function importFiles(fileList, options) {
    options = options || {};
    if (mainBatch) closeMainBatch();
    if (mainImport) closeMainImport();
    var shared = typeof options.loadFile === 'function';
    var ticket = ++importSerial;
    function current() { return ticket === importSerial && (!options.isCurrent || options.isCurrent()); }
    if (run.active || state.generating) {
      toast('진행 중인 생성을 먼저 중단해 주세요.');return;
    }
    var files = Array.prototype.slice.call(fileList || []);
    if (!shared) files = files.filter(isLikelyImageFile);
    if (files.length > MAX_ITEMS) { toast('한 세트에는 최대 ' + MAX_ITEMS + '장까지 불러올 수 있습니다.');return; }
    if (!files.length) return;
    if (files.length === 1) {
      var single = shared ? await options.loadFile(files[0]) : files[0];
      if (!single || !current()) return;
      await openMetadataImport(single, function () { return current() && !run.active && !state.generating; });
      if (current() && !run.active && !state.generating && state.pendingImportFile === single) {
        close();
        if (window.NAIPromptCleanup) NAIPromptCleanup.close();
      }
      return;
    }
    if (promptSet().items.length && !confirm('현재 프롬프트 세트를 새 이미지로 교체할까요?')) return;
    toast(files.length + '장의 생성 정보를 분석하고 있습니다…');
    var items = [], failures = 0;
    for (var index = 0; index < files.length; index += 1) {
      if (!current()) return;
      var file = shared ? await options.loadFile(files[index]) : files[index];
      if (!file || !current()) return;
      var meta = null, sourcePreview = '';
      try { meta = await readImageMetadata(file); }
      catch (error) { failures += 1;meta = emptyMeta(file, '분석 실패'); }
      if (!current()) return;
      try { sourcePreview = await createSourcePreview(file, shared); } catch (ignored) {}
      items.push(itemFromMeta(file, meta, index, sourcePreview));
      if (shared) toast('프롬프트 세트 분석 ' + (index + 1) + ' / ' + files.length + '장');
    }
    if (!current()) return;
    if (run.active || state.generating) { toast('진행 중인 생성을 먼저 중단해 주세요.');return; }
    var previousSet=state.promptSet;
    state.promptSet = {
      version: 2,
      title: options.title ? String(options.title).slice(0, 100) : cleanBase(files[0].name) + (files.length > 1 ? ' 외 ' + (files.length - 1) + '장' : ''),
      currentIndex: 0, items: items, updatedAt: new Date().toISOString()
    };
    if(window.NAIUX&&NAIUX.scopeValue()==='selected')NAIUX.setScope('current');
    NAIDraft.mark();if(!NAIDraft.flush()){state.promptSet=previousSet;toast('불러온 세트를 저장하지 못했습니다.');return;}closeImport();open();
    toast(files.length + '개 프롬프트 세트 생성' + (failures ? ' · 분석 실패 ' + failures + '개' : ''));
  }

  function importStoryboard(raw) {
    if (run.active || state.generating || (window.NAIAutoUI && NAIAutoUI.isRunning()) ||
        (window.NAILyricSequence && NAILyricSequence.isRunning())) {
      toast('진행 중인 생성을 마친 뒤 다시 보내 주세요.'); return false;
    }
    var rows;
    try { rows = JSON.parse(raw); } catch (error) { rows = null; }
    var plan = rows && rows[0] && rows[0].plan_id;
    var seen = new Set();
    if (plan && !/^[0-9]{10,18}-[a-f0-9]{24}$/.test(plan)) {toast('연출 번호가 올바르지 않습니다.');return false;}
    if (!Array.isArray(rows) || !rows.length || rows.length > (plan?MAX_MV:MAX_ITEMS)) {
      toast('스토리보드 컷 수를 확인하세요.'); return false;
    }
    var positioned = 0;
    var base = NAIAutoUI.buildRequest();
    var limit = String(state.model).indexOf('V4.5') >= 0 ? 6 : 32;
    var items = [];
    for (var index = 0; index < rows.length; index++) {
      var row = rows[index];
      if (row && (row.plan_id!==plan || (plan && (!/^[0-9A-Z]{1,6}-[0-9A-Z]{1,4}$/.test(row.frame_id||'') || seen.has(row.frame_id))))) {
        toast('중복되거나 다른 연출의 그림입니다.');return false;
      }
      if(row && !plan && row.cue!=null && !boardCue(row.cue)) {
        toast((index+1)+'번 컷의 자막 시간이 올바르지 않아요.');return false;
      }
      if(row && plan) seen.add(row.frame_id);
      // Old senders provide one prompt, which represents C1.
      var slots = row && (row.characters === undefined ? [row.prompt] : row.characters);
      if (!row || row.order !== index + 1 || !Array.isArray(slots) || !slots.length ||
          slots.length > limit || slots.some(function (text) {
            return typeof text !== 'string' || !text.trim() || text.length > MAX_PROMPT;
          })) {
        toast((index + 1) + '번 컷의 순번 또는 캐릭터 프롬프트를 확인하세요 (최대 ' + limit + '명).'); return false;
      }
      // Slots are one-based. Never create extra characters for unused markers.
      var placed = false;
      var characters = slots.map(function (text, slot) {
        var position = plan ? {} : (base.characters[slot] || {});
        var point = plan && row.character_positions && row.character_positions[slot + 1];
        if (slot < limit && point && Number.isFinite(point.x) && Number.isFinite(point.y) &&
            point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= 1) {
          position = point;
          placed = true;
        }
        return {positive: text.trim(), negative: '', x: position.x, y: position.y};
      });
      if (placed) positioned++;
      items.push(normalizeItem({
        sourceName: (plan ? row.frame_id : String(row.order).padStart(3, '0')) + '.png', storyboard: true,
        mvPlan:plan, mvFrame:plan ? row.frame_id : '', mvCue:plan ? null : row.cue,
        mainPositive: base.prompt, mainNegative: base.negativePrompt, characters: characters,
        model: state.model, effort: state.effort, sampler: base.sampler, seed: base.seed,
        positionMode: plan ? (placed ? 'custom' : 'ai') : base.positionMode, width: base.width, height: base.height, steps: base.steps,
        scale: base.scale, detectedSummary: 'MV Storyboard'
      }, index));
    }
    if (promptSet().items.length && !confirm('현재 프롬프트 세트를 스토리보드 ' + rows.length + '컷으로 교체할까요?')) return false;
    closeMainBatch();
    closeMainImport();
    ++importSerial;
    var previous = state.promptSet;
    if(plan && previous && previous.items) {
      var byFrame=new Map(previous.items.filter(function(i){return i.mvPlan===plan;}).map(function(i){return [i.mvFrame,i];}));
      items.forEach(function(item){
        var old=byFrame.get(item.mvFrame);
        if(old && old.cacheId && itemSignature(old)===itemSignature(item)){
          item.cacheId=old.cacheId;item.fileName=old.fileName;item.generatedCount=old.generatedCount;item.status=old.status;
        }
      });
    }
    state.promptSet = {version: 2, title: 'MV Storyboard', currentIndex: 0, items: items, updatedAt: new Date().toISOString()};
    NAIDraft.mark();
    if (!NAIDraft.flush()) { state.promptSet = previous; NAIDraft.mark(); toast('스토리보드 저장 실패'); return false; }
    if (window.NAIUX && NAIUX.scopeValue() === 'selected') NAIUX.setScope('current');
    closeImport(); open(); toast(rows.length + '컷을 대기열에 담았습니다.' + (positioned ? ' · 위치 지정 ' + positioned + '컷' : '')); return true;
  }

  function itemSignature(item) {
    return JSON.stringify({
      p: item.mainPositive, n: item.mainNegative,
      c: item.characters.map(function (character) { return [character.positive, character.negative]; }),
      positions: item.storyboard && item.positionMode === 'custom' ?
        item.characters.map(function (character) { return [character.x, character.y]; }) : null,
      m: item.model, e: item.effort, s: item.sampler, w: item.width, h: item.height,
      st: item.steps, sc: item.scale
    });
  }

  function buildRequest(index) {
    var item = promptSet().items[index];
    if (!item) return null;
    var count = item.characters.length;
    var request = {
      prompt: String(item.mainPositive || '').trim(),
      negativePrompt: String(item.mainNegative || '').trim(),
      characters: item.characters.map(function (character, characterIndex) {
        return {
          positive: String(character.positive || '').trim(),
          negative: String(character.negative || '').trim(),
          x: Number.isFinite(Number(character.x)) ? Number(character.x) : (characterIndex + 1) / (count + 1),
          y: Number.isFinite(Number(character.y)) ? Number(character.y) : 0.5
        };
      }),
      positionMode: 'ai',
      model: itemWireId(item), sampler: item.sampler,
      width: item.width, height: item.height, steps: item.steps, scale: item.scale
    };
    if (item.storyboard) {
      request.positionMode = item.positionMode;
      if (item.seed !== null) request.seed = item.seed;
    }
    return request;
  }

  function start(indices) {
    if (run.active || state.generating) {
      toast('이미 생성 작업이 진행 중입니다.');
      return;
    }
    if (window.NAIAutoUI && NAIAutoUI.isRunning && NAIAutoUI.isRunning()) {
      toast('일반 자동생성을 먼저 중단해 주세요.');
      return;
    }
    if (window.NAILyricSequence && NAILyricSequence.isRunning && NAILyricSequence.isRunning()) {
      toast('가사 연속 생성을 먼저 중단해 주세요.');
      return;
    }
    if (!window.AndroidNovelAI || !AndroidNovelAI.generateImage) {
      toast('Android APK에서 생성할 수 있습니다.');
      return;
    }
    if (AndroidNovelAI.hasToken && AndroidNovelAI.hasToken() !== true) {
      openSettings();
      toast('먼저 API 키를 연결해 주세요.');
      return;
    }
    var set = promptSet();
    indices = (indices || []).filter(function (index) {
      return Number.isInteger(index) && index >= 0 && index < set.items.length;
    });
    if (!indices.length) return;
    for (var position = 0; position < indices.length; position += 1) {
      if (!String(set.items[indices[position]].mainPositive || '').trim()) {
        setCurrent(indices[position]);
        toast((indices[position] + 1) + '번의 메인 긍정 프롬프트를 입력해 주세요.');
        return;
      }
    }
    if (indices.length > 1 && AndroidNovelAI.isBackgroundExecutionAllowed &&
        AndroidNovelAI.isBackgroundExecutionAllowed() !== true) {
      toast('배터리 제한 중 · 다른 앱에서도 이어가려면 계정에서 백그라운드 실행을 설정해 주세요.');
    }
    pendingStart = indices.slice();
    if (AndroidNovelAI.prepareAutoGenerationNotification &&
        AndroidNovelAI.prepareAutoGenerationNotification() !== true) {
      awaitingNotification = true;
      toast('알림 권한을 허용하면 프롬프트 세트 생성을 시작합니다.');
      return;
    }
    begin(indices);
  }

  function begin(indices) {
    pendingStart = null;
    awaitingNotification = false;
    if (window.NAIDuo && !NAIDuo.prepareManualEdit()) return;
    clearWait();
    run.active = true;
    run.stop = false;
    run.queue = indices.slice();
    run.position = 0;
    run.completed = 0;
    run.failures = 0;
    run.attempts = 0;
    run.currentIndex = -1;
    run.sentSignature = '';
    run.sentRequest = null;
    setGenerating(true);
    startForeground();
    render();
    next();
  }

  function notificationText() {
    if (run.stop) return '프롬프트 세트 중단 대기';
    if (run.waiting) return '다음 프롬프트 대기';
    return '프롬프트 세트 생성 중';
  }

  function startForeground() {
    try {
      if (AndroidNovelAI.startAutoGenerationForeground) {
        AndroidNovelAI.startAutoGenerationForeground(run.completed, run.queue.length, false, notificationText());
      }
    } catch (ignored) {}
  }

  function updateForeground() {
    if (!run.active || run.stop) return;
    try {
      if (AndroidNovelAI.updateAutoGenerationForeground) {
        AndroidNovelAI.updateAutoGenerationForeground(run.completed, run.queue.length, false, notificationText());
      }
    } catch (ignored) {}
  }

  function stopForeground() {
    try {
      if (window.AndroidNovelAI && AndroidNovelAI.stopAutoGenerationForeground) {
        AndroidNovelAI.stopAutoGenerationForeground();
      }
    } catch (ignored) {}
  }

  function completeForeground(completed, target) {
    try {
      if (window.AndroidNovelAI && AndroidNovelAI.completeAutoGenerationForeground) {
        AndroidNovelAI.completeAutoGenerationForeground(completed, target, '프롬프트 세트 완료');
      }
    } catch (ignored) {}
  }

  function next() {
    if (!run.active) return;
    if (run.stop || run.position >= run.queue.length) {
      finish(run.stop ? '사용자 중단' : '완료');
      return;
    }
    var set = promptSet();
    var index = run.queue[run.position];
    var item = set.items[index];
    if (!item || !String(item.mainPositive || '').trim()) {
      if (item) item.status = 'pending';
      if (item) set.currentIndex = index;
      persist(true);
      finish('프롬프트 입력 필요');
      return;
    }
    run.waiting = false;
    run.currentIndex = index;
    run.sentSignature = itemSignature(item);
    item.status = 'generating';
    item.error = '';
    set.currentIndex = index;
    persist(true);
    updateForeground();
    if (isOpen()) render();
    try {
      var request = buildRequest(index);
      run.sentRequest = JSON.parse(JSON.stringify(request));
      state.pendingGenerationRequest = JSON.parse(JSON.stringify(run.sentRequest));
      AndroidNovelAI.generateImage(JSON.stringify(request));
    } catch (error) {
      handleError({ message: error.message || '요청 실패' });
    }
  }

  function preferredFileName(item) {
    return cleanBase(item.sourceName) + '_variant_' + String(item.generatedCount + 1).padStart(3, '0') + '.png';
  }

  function handleSuccess(payload) {
    try {
      var result = JSON.parse(payload);
      if (!result.cacheId || !result.thumbnailDataUrl) throw new Error('임시 이미지 데이터가 없습니다.');
      var set = promptSet();
      var index = run.currentIndex;
      var item = set.items[index];
      if (!item) throw new Error('프롬프트 세트 항목을 찾을 수 없습니다.');
      var fileName = preferredFileName(item);
      var historyItem = addGeneratedImage(result, generationResultMeta({
        fileName: fileName, preferredFileName: fileName, seed: result.seed, model: result.model,
        auto: true, promptSet: true, promptSetItemId: item.id,
        promptSetSourceName: item.sourceName, sequenceIndex: index + 1,
        generatedAt: new Date().toISOString()
      }));
      item.generatedCount += 1;
      item.status = itemSignature(item) === run.sentSignature ? 'done' : 'pending';
      item.cacheId = String(result.cacheId || '');
      item.fileName = fileName;
      item.error = '';
      syncGeneratedPrompts(historyItem.meta.request || run.sentRequest);
      run.completed += 1;
      run.attempts = 0;
      run.position += 1;
      if (persist(true) === false) toast('생성은 완료되었지만 편집 내용을 저장하지 못했습니다.');
      if (run.stop || run.position >= run.queue.length) finish(run.stop ? '사용자 중단' : '완료');
      else scheduleNext();
    } catch (error) {
      handleError({ message: error.message || '생성 결과 처리 오류' });
    }
  }

  function errorObject(payload) {
    if (payload && typeof payload === 'object') return payload;
    try { return JSON.parse(payload); } catch (ignored) { return { message: String(payload || '') }; }
  }

  function handleError(payload) {
    state.pendingGenerationRequest = null;
    var error = errorObject(payload);
    var message = String(error.message || '알 수 없는 오류');
    var fatal = error.status === 401 || error.status === 402 || error.status === 403 ||
      /auth|token|anlas|subscription|quota/i.test(message);
    var item = promptSet().items[run.currentIndex];
    run.attempts += 1;
    if (!fatal && !run.stop && run.attempts < 3) {
      if (item) item.status = 'pending';
      persist(true);
      toast('생성 오류 · 잠시 후 재시도합니다.');
      scheduleNext(true);
      return;
    }
    if (item) {
      item.status = 'failed';
      item.error = message.slice(0, 300);
    }
    run.failures += 1;
    run.attempts = 0;
    run.position += 1;
    persist(true);
    if (fatal || run.stop || run.position >= run.queue.length) {
      finish(fatal ? '인증 또는 잔여량 오류' : (run.stop ? '사용자 중단' : '완료'));
      toast(message);
    } else scheduleNext();
  }

  function clearWait() {
    clearTimeout(run.timer);
    run.timer = null;
    run.ticket = 0;
    run.waiting = false;
  }

  function nextFromNativeTimer(ticket) {
    if (!run.active || !run.waiting || run.stop || ticket !== run.ticket) return;
    clearWait();
    next();
  }

  function scheduleNext(retryCurrent) {
    if (!run.active || run.stop) return;
    clearWait();
    run.waiting = true;
    var ticket = run.ticket = ++nextTicket;
    updateForeground();
    if (isOpen()) render();
    var configured = Number(state.autoSettings && state.autoSettings.interval);
    var delay = Math.max(0.5, Math.min(10, Number.isFinite(configured) ? configured : 2));
    if (retryCurrent) delay = Math.max(delay, 1.5);
    var delayMs = Math.round(delay * 1000);
    var scheduled = false;
    try {
      scheduled = AndroidNovelAI.schedulePromptSetNext &&
        AndroidNovelAI.schedulePromptSetNext(delayMs, ticket) === true;
    } catch (ignored) {}
    // Recover a missed broadcast when the WebView is active. Only one callback can win.
    run.timer = setTimeout(function () { nextFromNativeTimer(ticket); }, delayMs + (scheduled ? 2000 : 0));
  }

  function stopRun(reason) {
    if (!run.active) return;
    run.stop = true;
    if (run.waiting) finish(reason || '중단');
    else {
      stopForeground();
      if (isOpen()) render();
    }
  }

  function finish(reason) {
    flushBalance();
    clearWait();
    var current = promptSet().items[run.currentIndex];
    if (current && current.status === 'generating') current.status = 'pending';
    var completed = run.completed;
    var failures = run.failures;
    var target = run.queue.length;
    run.active = false;
    run.stop = false;
    run.queue = [];
    run.position = 0;
    run.currentIndex = -1;
    run.sentSignature = '';
    run.sentRequest = null;
    if (reason === '완료') completeForeground(completed, target);
    else stopForeground();
    setGenerating(false);
    persist(true);
    if (isOpen()) render();
    toast('프롬프트 세트 ' + reason + ' · ' + completed + '장' + (failures ? ' · 실패 ' + failures : ''));
  }

  function installCallbacks() {
    var previousSuccess = window.NAIApp.onGenerationSuccess;
    var previousError = window.NAIApp.onGenerationError;
    window.NAIApp.onGenerationSuccess = function (payload) {
      if (run.active) return handleSuccess(payload);
      return previousSuccess.call(this, payload);
    };
    window.NAIApp.onGenerationError = function (payload) {
      if (run.active) return handleError(payload);
      return previousError.call(this, payload);
    };
    if (window.NAIAutoUI) {
      var previousPermission = NAIAutoUI.onNotificationPermissionResult;
      var previousStop = NAIAutoUI.stopFromNotification;
      var previousNativeError = NAIAutoUI.stopFromNativeError;
      NAIAutoUI.onNotificationPermissionResult = function (granted) {
        if (awaitingNotification) {
          var indices = pendingStart;
          awaitingNotification = false;
          pendingStart = null;
          if (granted === true && indices && indices.length) begin(indices);
          else toast('알림 권한이 필요합니다.');
          return;
        }
        return previousPermission(granted);
      };
      NAIAutoUI.stopFromNotification = function () {
        if (run.active) return stopRun('알림에서 중단');
        return previousStop();
      };
      NAIAutoUI.stopFromNativeError = function () {
        if (run.active) return finish('백그라운드 알림 오류');
        return previousNativeError();
      };
    }
    var previousBack = window.NAIApp.handleSystemBack;
    window.NAIApp.handleSystemBack = function () {
      if (mainBatch) { closeMainBatch(); return true; }
      if (mainImport) { closeMainImport(); return true; }
      if (!q('#promptSetSourcePreviewModal').classList.contains('hidden')) {
        closeSourcePreview();
        return true;
      }
      if (!q('#promptSetPromptModal').classList.contains('hidden')) {
        closePromptEditor();
        return true;
      }
      if (!q('#promptSetReviewModal').classList.contains('hidden')) {
        closeReview();
        return true;
      }
      if (isOpen()) {
        close();
        return true;
      }
      return previousBack ? previousBack.call(this) : false;
    };
  }

  q('#expandMainBatch').onclick = function () { openMainBatch(true); };
  q('#closeMainBatch').onclick = q('#cancelMainBatch').onclick = closeMainBatch;
  q('#mainBatchTags').onclick = function () { setBatchMode(false); };
  q('#mainBatchCopy').onclick = function () { setBatchMode(true); };
  q('#mainBatchFind').oninput = q('#mainBatchReplace').oninput = q('#mainBatchValue').oninput = previewMainBatch;
  q('#mainBatchExact').onchange = q('#mainBatchScope').onchange = previewMainBatch;
  q('#applyMainBatch').onclick = applyMainBatch;
  q('#undoMainBatch').onclick = undoMainBatch;
  q('#setMainImageFile').onchange = readMainImport;
  q('#cancelSetMainImport').onclick = q('#closeSetMainImport').onclick = closeMainImport;
  q('#applySetMainImport').onclick = applyMainImport;
  q('#openPromptSet').onclick = open;
  q('#closePromptSet').onclick = close;
  q('#previewPromptSetResult').onclick = openResultPreview;
  q('#closePromptSetReview').onclick = closeReview;
  q('#closePromptSetPrompt').onclick = closePromptEditor;
  q('#cancelPromptSetPrompt').onclick = closePromptEditor;
  q('#applyPromptSetPrompt').onclick = applyPromptEditor;
  q('#collectPromptSetEditorCharacters').onclick = openCharacterCollector;
  q('#promptSetPositive').onclick = function () { saveEditorValue(); editor.tab = 'positive'; renderPromptEditor(); };
  q('#promptSetNegative').onclick = function () { saveEditorValue(); editor.tab = 'negative'; renderPromptEditor(); };
  q('#promptSetCharacterPrev').onclick = function () {
    saveEditorValue(); editor.characterIndex = Math.max(0, editor.characterIndex - 1); renderPromptEditor();
  };
  q('#promptSetCharacterNext').onclick = function () {
    saveEditorValue(); editor.characterIndex = Math.min(editor.draft.characters.length - 1, editor.characterIndex + 1); renderPromptEditor();
  };
  q('#addPromptSetCharacter').onclick = addEditorCharacter;
  q('#deletePromptSetCharacter').onclick = deleteEditorCharacter;
  q('#promptSetSourcePreviewModal').onclick = function (event) {
    if (event.target !== q('#promptSetSourcePreviewImage')) closeSourcePreview();
  };
  normalizeSet();
  installCallbacks();

  window.NAIPromptSet = {
    open: open,
    close: close,
    render: render,
    isOpen:isOpen,
    setCurrent:setCurrent,
    updateInline:updateInline,
    inlineTarget:inlineTarget,
    undoInline:undoInline,
    importFiles: importFiles,
    importStoryboard: importStoryboard,
    normalize: normalizeSet,
    buildRequest: buildRequest,
    startAll: function () { start(promptSet().items.map(function (_, index) { return index; })); },
    startCurrent: function () { start([promptSet().currentIndex]); },
    nextFromNativeTimer: nextFromNativeTimer,
    stop: stopRun,
    isRunning: function () { return run.active; },
    openPromptEditor: openPromptEditor,
    collectionSources: collectionSources,
    cleanupSnapshot: cleanupSnapshot,
    applyCleanupSnapshot: applyCleanupSnapshot,
    openReview: openReview,
    openSourcePreview: openSourcePreview,
    openResultPreview: openResultPreview,
    closeSourcePreview: closeSourcePreview,
    deleteSet: deleteSet
  };
}());
