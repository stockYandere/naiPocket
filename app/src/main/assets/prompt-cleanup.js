(function () {
  'use strict';
  var source = 'main', scope = 'all', page = 0, candidates = [], previewSignature = '', undoState = null;
  var labels = {rule:'내 규칙',identity:'캐릭터',appearance:'외형',nsfw:'NSFW',review:'확인 후보'};
  var appearance = new Set(('long hair|short hair|medium hair|very long hair|absurdly long hair|hair over one eye|hair over eyes|hair between eyes|bangs|blunt bangs|swept bangs|parted bangs|asymmetrical bangs|curtained hair|braided bangs|ahoge|antenna hair|twintails|twin tails|low twintails|high twintails|short twintails|ponytail|high ponytail|low ponytail|side ponytail|braid|single braid|twin braids|side braid|french braid|crown braid|hair bun|double bun|single hair bun|bob cut|hime cut|pixie cut|undercut|shaved head|bald|drill hair|twin drills|ringlets|wavy hair|curly hair|straight hair|fluffy hair|messy hair|spiked hair|slicked back hair|dreadlocks|mullet|two-tone hair|multicolored hair|gradient hair|streaked hair|colored tips|colored inner hair|hair intakes|sidelocks|widow\'s peak|heterochromia|tsurime|tareme|slit pupils|vertical pupils|horizontal pupils|no pupils|white pupils|colored sclera|black sclera|pointy ears|elf ears|animal ears|cat ears|fox ears|wolf ears|dog ears|rabbit ears|horse ears|bear ears|horns|single horn|antlers|oni horns|demon horns|dragon horns|tail|cat tail|fox tail|wolf tail|dog tail|rabbit tail|horse tail|dragon tail|demon tail|multiple tails|wings|angel wings|demon wings|bat wings|fair skin|pale skin|dark skin|dark-skinned female|tan|tanned skin|colored skin|freckles|mole|mole under eye|mole under mouth|scar|facial scar|facial mark|facial tattoo|fang|fangs|sharp teeth|thick eyebrows|thin eyebrows|bushy eyebrows|slim|slender|petite|muscular|toned|chubby|plump|tall female|short stature|wide hips|narrow waist|large breasts|medium breasts|small breasts|flat chest|huge breasts|gigantic breasts|mature female|beard|mustache|stubble').split('|'));
  var nsfw = new Set(('nsfw|nude|naked|nudity|completely nude|topless|bottomless|naked apron|naked shirt|naked towel|no clothes|no panties|no bra|nipples|areolae|pussy|vulva|penis|testicles|anus|genitals|cum|semen|precum|vaginal fluid|sex|sexual intercourse|vaginal|anal|oral|fellatio|cunnilingus|paizuri|handjob|footjob|masturbation|orgasm|climax|ejaculation|penetration|sex toy|dildo|vibrator|butt plug|bondage|bdsm|fetish|ahegao|spread pussy|pussy juice|breast sucking|breast grab|nipple stimulation|nipple penetration|panties aside|clothes lift|shirt lift|skirt lift|dress lift|upskirt|exposed breasts|breasts out|underboob|sideboob|crotch focus|pussy focus|ass focus|breast focus|breasts focus|sexual invitation|presenting|presenting pussy|presenting anus|presenting breasts|spread legs|legs spread|leg spread|spread anus|spread ass|ass grab|nipple tweak|nipple pull|panty pull|panties pull|panties around one leg|panties around legs|panties down|bra lift|bra aside|open crotch|crotchless panties|crotchless swimsuit|micro bikini|micro panties|see-through underwear|wet panties|wet underwear|cum on body|cum on face|cum in mouth|cum inside|cum on breasts|cum on pussy|cum on ass|cum on clothes|facial|tentacle sex|futanari|futa|shemale|sexually suggestive|suggestive|erotic|lewd|porn|pornographic|hentai|uncensored|explicit|rating:explicit|rating:questionable|rating:e|rating:q').split('|'));
  var review = new Set(('bikini|swimsuit|underwear|panties|bra|lingerie|cleavage|see-through|transparent clothes|wet clothes|seductive smile|seductive|hair ornament|hair ribbon|hairclip|hair flower|hair bow|hairband|headband|eyepatch|glasses|tattoo').split('|'));
  function q(s) { return document.querySelector(s); }
  function canonical(s) { return String(s || '').trim().replace(/\\([()])/g,'$1').toLowerCase().replace(/_/g,' ').replace(/\s+/g,' '); }
  function clone(value) { return JSON.parse(JSON.stringify(value)); }
  function split(text) {
    var result = [], start = 0, depth = 0, weights = 0, tagStart = true;
    for (var i = 0; i < text.length; i++) {
      if (text[i] === '\\') { i++; tagStart = false; continue; }
      // A numeric suffix in artist:name153 :: is not a new weight opener.
      var weighted = tagStart && text.slice(i).match(/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)\s*::/);
      if (weighted) { weights++; i += weighted[0].length - 1; tagStart = true; continue; }
      if (text.slice(i,i+2) === '::' && weights) { weights--; i++; tagStart = true; continue; }
      if ('({['.indexOf(text[i]) >= 0) { depth++; tagStart = true; continue; }
      if (')}]'.indexOf(text[i]) >= 0) { depth = Math.max(0,depth-1); tagStart = false; continue; }
      if (text[i] === ',' || text[i] === '\n' || text[i] === '\r') {
        if (!depth && !weights) { result.push(text.slice(start,i)); start = i+1; }
        tagStart = true;
      } else if (!/\s/.test(text[i])) tagStart = false;
    }
    result.push(text.slice(start)); return result;
  }
  function wrapper(raw) {
    var text = raw.trim(), weight = text.match(/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)\s*::/);
    if (weight) {
      var levels = 1, tagStart = true;
      for (var n=weight[0].length;n<text.length;n++) {
        if(text[n]==='\\'){n++;tagStart=false;continue;}
        var nested=tagStart && text.slice(n).match(/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)\s*::/);
        if(nested){levels++;n+=nested[0].length-1;tagStart=true;continue;}
        if(text.slice(n,n+2)==='::'){
          levels--;if(!levels){if(!/^:+$/.test(text.slice(n)))break;return{before:weight[0],body:text.slice(weight[0].length,n),after:text.slice(n),negative:Number.parseFloat(weight[0])<=0};}n++;tagStart=true;continue;
        }
        if(',\n\r({['.indexOf(text[n])>=0)tagStart=true;
        else if(!/\s/.test(text[n]))tagStart=false;
      }
    }
    var pairs = {'{':'}','[':']','(':')'}, end = pairs[text[0]];
    if (!end || text[text.length-1] !== end) return null;
    var depth = 0;
    for (var i = 0; i < text.length; i++) {
      if (text[i] === '\\') { i++; continue; }
      if (text[i] === text[0]) depth++;
      if (text[i] === end && --depth === 0 && i !== text.length-1) return null;
    }
    return {before:text[0],body:text.slice(1,-1),after:end,negative:false};
  }
  function walk(text, negative, visit) {
    split(String(text || '')).forEach(function (raw) {
      if (!raw.trim()) return;
      var w = wrapper(raw); if (w) walk(w.body, negative || w.negative, visit);
      else visit(raw.trim(),negative);
    });
  }
  function filter(text, negative, selected) {
    text = String(text || ''); var changed = false, kept = [];
    split(text).forEach(function (raw) {
      if (!raw.trim()) return;
      var w = wrapper(raw), value = raw;
      if (w) {
        var inside = filter(w.body, negative || w.negative, selected);
        if (inside !== w.body) { changed = true; value = inside.trim() ? w.before + inside + w.after : ''; }
      } else if (selected[canonical(raw)] && !(negative && (selected[canonical(raw)] === 'nsfw'||selected[canonical(raw)]==='rule'&&window.NAIUX&&!NAIUX.isRule(raw,true)))) { changed = true; value = ''; }
      if (value.trim()) kept.push(value.trim());
    });
    return changed ? kept.join(/\n/.test(text) ? ',\n' : ', ') : text;
  }
  function mapTags(text,negative,visitor){
    text=String(text||'');var changed=false,kept=[];
    split(text).forEach(function(raw){if(!raw.trim())return;var w=wrapper(raw),value=raw;if(w){var inside=mapTags(w.body,negative||w.negative,visitor);if(inside!==w.body){changed=true;value=inside.trim()?w.before+inside+w.after:'';}}else{value=visitor(raw.trim(),negative);if(value!==raw.trim())changed=true;}if(value&&value.trim())kept.push(value.trim());});return changed?kept.join(/\n/.test(text)?',\n':', '):text;
  }
  // Preserve separators and whitespace outside edited tags, including weighted groups.
  function editTag(text, find, replacement) {
    var key = canonical(find);
    function edit(group) {
      var result = '', cursor = 0, gap = '', removed = false;
      split(group).forEach(function (raw) {
        var separator = group.charAt(cursor + raw.length);
        cursor += raw.length + 1;
        var tag = raw.trim(), value = tag, w = wrapper(raw);
        if (w) {
          var inside = edit(w.body);
          if (inside !== w.body) value = inside.trim() ? w.before + inside + w.after : '';
        } else if (tag && canonical(tag) === key) value = replacement;
        if (tag && !value) {
          removed = true;
          return;
        }
        if (!tag) {
          if (!removed) gap += raw + separator;
          return;
        }
        // Keep the formatting immediately before this tag unless removal left it first.
        result += (removed && !result ? '' : gap + raw.slice(0,raw.indexOf(tag))) +
          value + raw.slice(raw.indexOf(tag) + tag.length);
        gap = separator;
        removed = false;
      });
      return result + (removed ? '' : gap);
    }
    return key ? edit(text) : text;
  }
  function knownCharacters() {
    var names = Object.create(null);
    NAIAutoUI.characterCatalog().forEach(function (entry) { names[canonical(entry.prompt)] = true; names[canonical(NAIAutoUI.characterIdentity(entry.prompt))] = true; });
    return names;
  }
  function classify(tag, negative, known) {
    var k = canonical(tag); known = known || Object.create(null);
    if(window.NAIUX&&NAIUX.isRule(tag,negative))return 'rule';
    if (/^(?:artist|style|lora|embedding|creator)\s*:/.test(k)) return null;
    if (nsfw.has(k) || /^(?:cum on|cum in|cum inside|cum dripping|cum leaking|cum covered|nipple|pussy|penis|anal sex|vaginal sex)(?: |$)/.test(k)) return negative ? null : 'nsfw';
    if (known[k] || known[canonical(k.replace(/^character\s*:\s*/,''))] || /^character\s*:/.test(k) || /^copyright\s*:/.test(k)) return 'identity';
    if (appearance.has(k) || /^(?:black|white|grey|gray|silver|red|orange|blonde|blond|yellow|green|blue|purple|pink|brown|aqua|teal|cyan|multicolored|two-tone|gradient|rainbow|platinum blonde|light brown|dark brown|dark blue|light blue) (?:hair|eyes|eye|skin)$/.test(k) || /^(?:cat|fox|wolf|dog|rabbit|horse|bear|lion|tiger|deer|cow|sheep|mouse|dragon|demon) (?:ears|tail)$/.test(k)) return 'appearance';
    if (/^[^():]+\s*\([^()]+\)$/.test(k) && !/\((?:style|medium|cosplay|cosplayer|artist|place)\)$/.test(k)) return 'review';
    return review.has(k) && !(negative && /^(?:bikini|swimsuit|underwear|panties|bra|lingerie|cleavage|see-through|transparent clothes|wet clothes|seductive smile|seductive)$/.test(k)) ? 'review' : null;
  }
  function snapshot() {
    if (source === 'set') return NAIPromptSet.cleanupSnapshot(scope);
    if (source === 'import') return state.pendingImport ? [clone(state.pendingImport)] : [];
    return [{mainPositive:state.mainPositive,mainNegative:state.mainNegative,characters:clone(state.characters)}];
  }
  function fields(item, visitor) {
    ['mainPositive','mainNegative'].forEach(function (name) { visitor(item,name,name === 'mainNegative'); });
    (item.characters || []).forEach(function (character) {
      if (typeof character.fixedPrompt === 'string') { visitor(character,'fixedPrompt',false); visitor(character,'randomPrompt',false); }
      else visitor(character,'positive',false);
      visitor(character,'negative',true);
    });
  }
  function fingerprint(items) {
    return JSON.stringify(items.map(function (item) { var values = [item.id || '', item.sourceName || '',item._settings||null]; fields(item,function(o,k,n){values.push([k,o[k] || '',n]);}); return values; }));
  }
  function selectedMap() { var selected = Object.create(null); candidates.forEach(function(c){if(c.selected)selected[c.key]=c.kind;}); return selected; }
  function refresh(preserveSelection) {
    var previous=Object.create(null);if(preserveSelection)candidates.forEach(function(c){previous[c.key]=c.selected;});
    var items = snapshot(), known = knownCharacters(), found = Object.create(null);
    items.forEach(function (item) { fields(item,function(object,key,negative) { walk(object[key],negative,function(tag,excluded) {
      var kind = classify(tag,excluded,known); if (!kind) return;
      var k = canonical(tag); if (!found[k]) found[k] = {key:k,tag:tag,kind:kind,count:0,selected:kind !== 'review'}; found[k].count++;
    }); }); });
    candidates = Object.keys(found).map(function(k){if(preserveSelection)found[k].selected=previous[k]===true;return found[k];}); page = 0; previewSignature = fingerprint(items);
    q('#cleanupHint').textContent = (source === 'set' ? (window.NAIUX?NAIUX.scopeLabel()+' ':scope==='all'?'세트 전체 ':'현재 번호 ') : source === 'import' ? '불러온 이미지 ' : '현재 메인·캐릭터 ') + items.length + '개 · 부정의 NSFW 제외 태그는 유지';
    ['identity','appearance','nsfw'].forEach(function(kind){q('#cleanup'+kind).checked=true;});q('#cleanupClearCharacter').checked=false;
    render();
    if(window.NAIUX)NAIUX.renderCleanupFavorites(source);
  }
  function render() {
    var selected = candidates.filter(function(c){return c.selected;}).length, rows = q('#cleanupRows'); rows.innerHTML = '';
    ['identity','appearance','nsfw'].forEach(function(kind){var matches=candidates.filter(function(c){return c.kind===kind;}),input=q('#cleanup'+kind),checked=matches.filter(function(c){return c.selected;}).length;input.checked=!matches.length||checked===matches.length;input.indeterminate=checked>0&&checked<matches.length;});
    var pages = Math.max(1,Math.ceil(candidates.length/6)); page = Math.max(0,Math.min(page,pages-1));
    candidates.slice(page*6,page*6+6).forEach(function(c){
      var row = document.createElement('label'); row.className = 'cleanup-row';
      var check = document.createElement('input'); check.type = 'checkbox'; check.checked = c.selected; check.onchange = function(){c.selected=check.checked;render();};
      var text = document.createElement('span'); text.textContent = c.tag;
      var hint = document.createElement('small'); hint.textContent = labels[c.kind] + ' · ' + c.count + '곳';
      row.appendChild(check);row.appendChild(text);row.appendChild(hint);rows.appendChild(row);
    });
    if (!candidates.length) rows.innerHTML = '<p class="cleanup-empty">삭제 후보가 없습니다. 새로운 이름이나 문장형 표현은 자동으로 찾지 못할 수 있습니다.</p>';
    q('#cleanupSummary').textContent = candidates.length + '종 발견 · ' + selected + '종 삭제 선택' + (q('#cleanupClearCharacter').checked ? ' · 캐릭터 긍정칸 전체 비우기' : '');
    q('#cleanupPage').textContent = (page+1)+' / '+pages; q('#cleanupPrev').disabled=!page;q('#cleanupNext').disabled=page>=pages-1;
    q('#applyCleanup').disabled=!selected && !(q('#cleanupClearCharacter').checked && snapshot().some(function(item){return(item.characters||[]).some(function(c){return String(c.fixedPrompt||c.positive||'').trim()||String(c.randomPrompt||'').trim();});}));
    q('#undoCleanup').disabled=!undoState || undoState.source!==source || undoState.scope!==scope || undoState.after!==fingerprint(snapshot());
  }
  function commit(items) {
    if (source === 'set') return NAIPromptSet.applyCleanupSnapshot(items,scope);
    if (source === 'import') {
      if (!state.pendingImport || !items[0]) return false;
      Object.assign(state.pendingImport,{mainPositive:items[0].mainPositive,mainNegative:items[0].mainNegative,characters:items[0].characters,promptCleanupApplied:true});
      q('#importStatus').textContent = '프롬프트 정리 완료 · 선택 항목 적용을 누르면 반영됩니다.';
      return true;
    }
    var before = {mainPositive:state.mainPositive,mainNegative:state.mainNegative,characters:state.characters};
    Object.assign(state,{mainPositive:items[0].mainPositive,mainNegative:items[0].mainNegative,characters:items[0].characters});
    state.characters.forEach(function(c){NAICharacters.syncPositive(c);});
    NAIDraft.mark(); if (!NAIDraft.flush()) { Object.assign(state,before); return false; }
    if(state.activePanel===1||state.activePanel===2)openPanel(state.activePanel);
    return true;
  }
  function apply() {
    if (source === 'set' && NAIPromptSet.isRunning()) { toast('세트 생성을 중단한 뒤 정리해 주세요.'); return; }
    var items = snapshot(); if (fingerprint(items)!==previewSignature) { refresh();toast('프롬프트가 바뀌어 후보를 다시 확인했습니다.');return; }
    var before=clone(items), selected=selectedMap();
    items.forEach(function(item){fields(item,function(object,key,negative){object[key]=q('#cleanupClearCharacter').checked && object!==item && !negative ? '' : filter(object[key],negative,selected);});});
    if(fingerprint(items)===fingerprint(before)){toast('삭제할 태그를 선택해 주세요.');return;}
    if(!commit(items)){toast('정리 내용을 저장하지 못했습니다.');return;}
    if(fingerprint(snapshot())!==fingerprint(items)){commit(before);refresh();toast('정리 내용이 반영되지 않아 이전 내용을 복원했습니다.');return;}
    undoState={source:source,scope:scope,before:before,after:fingerprint(snapshot())};
    refresh();toast('선택한 태그를 정리했습니다. 이전으로는 되돌리기로 복원할 수 있습니다.');
  }
  function undo() {
    if(!undoState||undoState.source!==source||undoState.scope!==scope||undoState.after!==fingerprint(snapshot())){toast('프롬프트가 바뀌어 되돌릴 수 없습니다.');return;}
    if(source==='set'&&NAIPromptSet.isRunning()){toast('세트 생성을 중단한 뒤 되돌려 주세요.');return;}
    if(commit(clone(undoState.before))){undoState=null;refresh();toast('정리 전 프롬프트를 복원했습니다.');}
  }
  function open(kind) {
    source = kind==='import' ? 'import' : kind==='set' ? 'set' : 'main';scope=source==='set'&&window.NAIUX?NAIUX.reference():'all';
    if(source==='set'&&NAIPromptSet.isRunning()){toast('세트 생성을 중단한 뒤 정리해 주세요.');return false;}
    if(!snapshot().length){toast('정리할 프롬프트가 없습니다.');return false;}
    q('#cleanupScopeRow').classList.toggle('hidden',source!=='set');
    if(source==='set'&&window.NAIUX)NAIUX.renderScope(q('#cleanupScopeRow'),function(){scope=NAIUX.reference();refresh();});
    if(window.NAIUX)NAIUX.bindSetTools(source);
    q('#cleanupExtraTools').open=false;
    q('#cleanupClearCharacter').checked=false;
    refresh();q('#promptCleanupModal').classList.remove('hidden');return true;
  }
  function close(){q('#promptCleanupModal').classList.add('hidden');}
  function isOpen(){return !q('#promptCleanupModal').classList.contains('hidden');}
  q('#cleanupClearCharacter').onchange=render;
  q('#closeCleanup').onclick=close;q('#applyCleanup').onclick=apply;q('#undoCleanup').onclick=undo;
  q('#cleanupPrev').onclick=function(){page--;render();};q('#cleanupNext').onclick=function(){page++;render();};
  ['identity','appearance','nsfw'].forEach(function(kind){q('#cleanup'+kind).onchange=function(){var checked=this.checked;candidates.forEach(function(c){if(c.kind===kind)c.selected=checked;});render();};});
  q('#cleanupAll').onclick=function(){scope='all';if(window.NAIUX)NAIUX.setScope('all');this.classList.add('active');q('#cleanupCurrent').classList.remove('active');refresh();};
  q('#cleanupCurrent').onclick=function(){scope='current';if(window.NAIUX)NAIUX.setScope('current');this.classList.add('active');q('#cleanupAll').classList.remove('active');refresh();};
  q('#cleanupImport').onclick=function(){open('import');};
  var oldBind=bindPanel;
  bindPanel=function(n){oldBind(n);if(n===1||n===2){var button=q('#cleanupCurrentPrompts');if(button)button.onclick=function(){open('main');};}};
  var oldRender=renderPanel;
  renderPanel=function(n){var html=oldRender(n);if(n===1||n===2)html=html.replace(/(<button[^>]*data-(?:main|char)-tab="negative"[\s\S]*?<\/button>)/,'$1<button id="cleanupCurrentPrompts" class="prompt-character-trigger">정리</button>').replace('prompt-character-tabs','prompt-character-tabs cleanup-tabs');if(n===2&&html.indexOf('id="cleanupCurrentPrompts"')<0)html=html.replace('<button id="addCharacter"','<button id="cleanupCurrentPrompts" class="prompt-set-compact">정리</button><button id="addCharacter"');return html;};
  var oldBack=NAIApp.handleSystemBack;
  NAIApp.handleSystemBack=function(){if(isOpen()){close();return true;}return oldBack?oldBack.call(this):false;};
  q('#promptCleanupModal').classList.add('hidden');
  window.NAIPromptCleanup={open:open,close:close,isOpen:isOpen,source:function(){return source;},refresh:refresh,filter:filter,split:split,editTag:editTag,mapTags:mapTags,classify:classify,walk:walk,candidates:function(){return clone(candidates);},apply:apply,undo:undo};
}());
