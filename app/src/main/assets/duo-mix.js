(function () {
  'use strict';

  // Largest remainders, with registration order as the tie breaker. Integer
  // arithmetic keeps ties stable even when the weights do not add up to 100.
  function allocate(rows, total) {
    if (!Number.isInteger(total) || total < 1 || total > 9999) return null;
    if (!Array.isArray(rows) || !rows.length || rows.some(r =>
      !r || !Number.isInteger(r.weight) || r.weight < 0 || r.weight > 9999)) return null;
    const sum = rows.reduce((n,r) => n+r.weight,0);
    if (!sum) return null;
    const counts = rows.map(r => Math.floor(total*r.weight/sum));
    const extra = total - counts.reduce((a,b) => a+b,0);
    const order = rows.map((r,i) => ({i, remainder:total*r.weight % sum}));
    order.sort((a,b) => b.remainder-a.remainder || a.i-b.i);
    for (let j=0;j<extra;j++) counts[order[j].i]++;
    return counts;
  }

  // Index by completed images. A request error must not advance the pair.
  function plan(rows, total, start=0) {
    const counts = allocate(rows,total);
    if (!counts) return null;
    let end = start;
    const blocks = rows.map((r,i) => {
      end += counts[i];
      return {random:r.random===true, names:r.random===true ? null : r.names.slice(), end, count:counts[i]};
    });
    return {blocks,start,total};
  }
  function blockAt(batch, completed) {
    if (!batch || completed < batch.start) return null;
    const index = batch.start + (completed-batch.start) % batch.total;
    return batch.blocks.find(b => index < b.end);
  }
  // Keep original indices even when resizing twice in the same run.
  function remainingRows(rows, first) {
    return rows.map((row,i)=>i<first ? {...row,weight:0} : row);
  }
  function editor({q,show,button,settings,save,locked,validPair,pickPair,sync,home,modal,identity,pool,batchMode,peopleLabel,groupSize}) {
    let rows=[], outputs=[], live=false, initial='', initialRows='', editingTotal=false;
    let mode, randomSlot, editingList;
    const copyRow=r=>r.random===true ? {random:true,weight:r.weight} : {names:r.names.slice(),weight:r.weight};
    const count=q('mixCount'), list=q('mixRows'), notice=q('mixNotice');
    const content=()=>JSON.stringify([editingList,mode,rows]);
    const changedRows=()=>content()!==initialRows;
    const snapshot=()=>JSON.stringify([content(),live&&!editingTotal?null:String(count.value)]);
    const status=()=>live ? NAIAutoUI.mixStatus() : null;
    const pairKey=names=>JSON.stringify(names.map(identity).sort());
    function update() {
      const progress=status();
      for(const [id,key] of [['mixRandom','random'],['mixMixed','mixed'],['mixFixed','fixed']]){
        q(id).setAttribute('aria-pressed',String(mode===key));
      }
      q('mixAdd').textContent=groupSize()===1?'＋ 고정 인물 추가':'＋ 고정 조합 추가';
      q('mixAdd').classList.toggle('hidden',!editingList);
      const paused=!!progress?.paused;
      const editable=paused && !progress.infinite;
      if(editable && !editingTotal){
        count.value=progress.target;
        initial=JSON.stringify([initialRows,String(progress.target)]);
      }
      editingTotal=editable;
      if(live&&!editable)count.value=progress ? progress.remaining : 0;
      count.disabled=live&&!editable;
      count.min=editable ? progress.completed+1 : 1;
      const unit=live&&!editable ? (progress?.infinite ? '주기' : '남은') : '총';
      q('mixUnit').textContent=unit;
      count.setAttribute('aria-label',unit+' 생성 장수');
      const target=Number(count.value);
      const total=editable ? target-progress.completed : target;
      const resized=editable && target!==progress.target;
      const keepOrder=live && !!progress && !changedRows();
      const first=keepOrder && !progress.infinite ? progress.first : 0;
      const planned=remainingRows(rows,first);
      const counts=keepOrder && !resized && progress.pending ? progress.pending : allocate(planned,total);
      const sum=planned.reduce((n,r)=>n+r.weight,0);
      const countOnly=!editingList;
      const randomIndex=rows.findIndex(r=>r.random);
      const needsPair=editingList && !rows.some(r=>!r.random);
      const noCandidates=editingList && randomIndex>=0 && counts?.[randomIndex]>0 && pool().available.length<groupSize();
      const invalidSplit=mode==='mixed' && !keepOrder && counts &&
        (!counts[randomIndex] || counts[randomIndex]===total);
      const validTarget=Number.isInteger(target)&&target<=9999&&total>0;
      const valid=(!live||!!progress) && validTarget &&
        (countOnly ? resized : !!counts && !needsPair && !noCandidates && !invalidSplit &&
          rows.every(r=>r.random || validPair(r.names)));
      const empty=counts && counts.slice(first).filter(n=>n===0).length;
      const pause=q('mixPause');
      pause.classList.toggle('hidden',!live||!progress);
      pause.textContent=paused?'적용 후 재개':progress?.pausing?'완료 대기':'일시중지';
      pause.setAttribute('data-resume',String(paused));
      pause.disabled=!!progress?.pausing || (paused&&!valid&&snapshot()!==initial);
      q('mixStatus').textContent=live
        ? !progress ? '자동생성이 끝났어요.' : progress.completed+'장 완료 · '+
          (paused ? '일시중지'+(editable && validTarget?' · '+total+'장 남음':'') :
           progress.pausing ? '현재 장 완료 후 일시중지' : progress.waiting ? '대기 중' : '1장 생성 중')
        : '위에서부터 순서대로 · 비율 합계 '+(Number.isFinite(sum)?sum:0)+' → 100%';
      outputs.forEach((output,i)=>{
        output.textContent=i<first?'완료':counts && !countOnly
          ? (100*planned[i].weight/sum).toFixed(1)+'%\n'+counts[i]+'장' : '—';
        output.classList.toggle('zero',!!counts && counts[i]===0);
      });
      q('mixSave').disabled=!valid;
      q('mixStart').disabled=!valid;
      q('mixSave').textContent=paused?'적용만':live?'다음 장부터 적용':'저장만';
      q('mixStart').textContent=valid ? total+'장 자동생성' : '자동생성';
      notice.textContent=live && !progress ? '자동생성을 다시 시작해 주세요.' :
        editable && !validTarget ? '전체 목표는 '+(progress.completed+1)+'~9999장으로 입력하세요.' :
        live && !total ? '변경할 장수가 없어요.' :
        paused && progress.infinite ? '총 장수를 정하려면 4번 탭에서 무한 반복을 해제하세요.' :
        countOnly ? '위에서 방식을 바꾸거나 일시중지 후 총 장수를 조절하세요.' :
        needsPair ? '‘'+q('mixAdd').textContent+'’로 '+peopleLabel()+'을 고르세요.' :
        !validTarget ? '총 장수는 1~9999 사이로 입력하세요.' :
        invalidSplit ? '총 장수와 비율을 조절해 랜덤과 고정에 각각 1장 이상 배정하세요.' :
        noCandidates ? '랜덤 후보가 '+peopleLabel()+' 미만이에요. 그룹과 작품 필터를 확인하세요.' :
        !valid ? '비율은 0~9999 정수로 입력하고 한 조합 이상에 1 이상을 넣으세요.' :
        (empty ? empty+'개 조합은 0장입니다. ' : '')+
        (paused ? keepOrder ? '장수만 바꾸면 진행 중인 조합부터 남은 장수를 나눠요.' :
          '조합이나 비율을 바꾸면 전체 조합에 남은 장수를 다시 나눠요.' :
          live ? '장수 변경은 일시중지를 누르세요. 비율은 다음 장부터 적용돼요.' :
          '왼쪽 숫자는 비율이에요. ↑↓로 순서를 바꾸고 이름을 눌러 수정하세요.');
      return valid;
    }
    function move(i,j) {
      if(j<0 || j>=rows.length)return;
      [rows[i],rows[j]]=[rows[j],rows[i]];
      render();
      const target=list.children[j];
      if(target.scrollIntoView)target.scrollIntoView({block:'nearest'});
    }
    function render() {
      const top=list.scrollTop;
      list.innerHTML='';
      outputs=[];
      if(!editingList) {
        list.textContent=mode==='random' ? '매번 '+peopleLabel()+' 랜덤 · '+pool().available.length+'명 중 추첨' :
          '고정 한 조합 · '+locked().join(' + ');
        update();
        return;
      }
      rows.forEach((r,i)=>{
        const card=document.createElement('div'), bar=document.createElement('div');
        card.className=r.random?'mix-row random-row':'mix-row';
        if(r.random){
          const label=document.createElement('div');
          label.className='mix-names';
          label.textContent=(i+1)+'. 매번 '+peopleLabel()+' 랜덤 · 후보 '+pool().available.length+'명';
          card.appendChild(label);
        } else {
          const label=r.names.map(n=>n.replace(/_/g,' ')).join('\n＋ ');
          const pair=button(card,(i+1)+'. '+label,()=>pickPair(i,r.names));
          pair.className='mix-names';
        }
        bar.className='mix-controls';
        const input=document.createElement('input');
        input.type='number'; input.inputMode='numeric'; input.min='0'; input.max='9999';
        input.value=Number.isFinite(r.weight)?r.weight:'';
        input.setAttribute('aria-label',(i+1)+'번 조합 비율');
        input.onfocus=()=>{if(input.select)input.select();};
        input.oninput=()=>{r.weight=input.value===''?NaN:Number(input.value);update();};
        bar.appendChild(input);
        const output=document.createElement('output');
        outputs.push(output);
        bar.appendChild(output);
        for (const direction of [-1,1]) {
          const b=button(bar,direction<0?'↑':'↓',()=>move(i,i+direction));
          b.disabled=i+direction<0 || i+direction>=rows.length;
          b.setAttribute('aria-label',(i+1)+'번 조합 '+(direction<0?'위로':'아래로'));
        }
        const del=button(bar,'×',()=>{rows.splice(i,1);render();});
        del.disabled=!!r.random;
        del.setAttribute('aria-label',(i+1)+'번 조합 삭제');
        card.appendChild(bar);
        list.appendChild(card);
      });
      list.scrollTop=top;
      update();
    }
    function resume() {
      show('Mix',live?'남은 장수 · 조합':groupSize()+'인 자동생성');
      q('mixStart').classList.toggle('hidden',live);
      q('mixOff').classList.toggle('hidden',live || !settings().mixEnabled || !locked());
      q('mixOff').textContent=groupSize()===1?'한 명만':'한 조합만';
      count.disabled=live;
      render();
    }
    // Keep one random segment and the same ordered fixed list when switching tabs.
    function choose(next) {
      const index=rows.findIndex(r=>r.random);
      if(index>=0)randomSlot={index,weight:rows.splice(index,1)[0].weight};
      mode=next;
      editingList=true;
      if(mode==='mixed')rows.splice(randomSlot.index,0,{random:true,weight:randomSlot.weight});
    }
    function open(running=false, next=batchMode()) {
      live=running;
      const cfg=settings();
      randomSlot=cfg.randomSlot || {index:0,weight:10};
      rows=(Array.isArray(cfg.mixRows)?cfg.mixRows:[]).filter(r=>r && (r.random===true || validPair(r.names)))
        .map(copyRow);
      const pair=locked();
      if (!rows.some(r=>!r.random) && pair) rows.push({names:pair.slice(),weight:10});
      choose(next);
      editingList=!live || settings().mixEnabled===true;
      editingTotal=false;initialRows=content();
      count.value=state.autoSettings.count;
      initial=snapshot();
      resume();
      list.scrollTop=0;
    }
    function picked(index,names) {
      if(rows.some((row,i)=>i!==index && !row.random && pairKey(row.names)===pairKey(names))){
        toast(groupSize()===1?'이미 등록한 인물이에요. 기존 비율을 조정하세요.':'같은 '+peopleLabel()+'이 이미 있어요. 해당 조합의 비율을 조정하세요.');
        return;
      }
      const add=index===rows.length;
      rows[index]={names:names.slice(),weight:add?10:rows[index].weight};
      resume();
      if(add)list.scrollTop=list.scrollHeight;
    }
    function commit(start) {
      if(!update())return;
      const auto=state.autoSettings;
      const oldCount=auto.count, oldInfinite=auto.infinite;
      const changePlan=!live || changedRows();
      if(!live || editingTotal){auto.count=Number(count.value);auto.infinite=false;}
      if(!save(data=>{
        if(!changePlan)return;
        data.mixRows=rows.map(copyRow);
        const index=rows.findIndex(r=>r.random);
        data.randomSlot=index>=0 ? {index,weight:rows[index].weight} : randomSlot;
        data.mixEnabled=true;
        data.enabled=true;
      })){
        auto.count=oldCount;
        auto.infinite=oldInfinite;
        return;
      }
      modal.classList.add('hidden');
      sync();
      if(live){
        NAIAutoUI.updateMix(changePlan);
        if(start)NAIAutoUI.resume();
        else toast(status()?.paused?'변경 적용 · 일시중지 유지':'다음 장부터 새 조합을 적용해요.');
      }else{
        if(state.activePanel===4)openPanel(4);
        if(start)NAIAutoUI.start();
        else toast('조합 저장 완료 · 자동생성 '+auto.count+'장');
      }
    }
    count.onfocus=()=>{if(count.select)count.select();};
    count.oninput=update;
    q('mixPause').onclick=()=>{
      if(!status()?.paused){NAIAutoUI.pause();return;}
      if(snapshot()===initial){
        modal.classList.add('hidden');
        NAIAutoUI.resume();
      }else commit(true);
    };
    q('mixMixed').onclick=()=>{choose('mixed');render();list.scrollTop=0;};
    q('mixFixed').onclick=()=>{choose('fixed');render();list.scrollTop=0;};
    q('mixAdd').onclick=()=>pickPair(rows.length);
    q('mixSave').onclick=()=>commit(false);
    q('mixStart').onclick=()=>commit(true);
    q('mixOff').onclick=()=>{
      if(snapshot()!==initial && !confirm('저장하지 않은 조합 변경을 취소할까요?'))return;
      if(!save(data=>{data.mixEnabled=false;}))return;
      sync();
      home();
      toast('비율 사용 해제 · 등록한 조합은 보관해요.');
    };
    return {open,resume,picked,update,live:()=>live,canLeave:()=>snapshot()===initial||confirm('저장하지 않은 조합 변경을 취소할까요?')};
  }
  window.NAIDuoMix = {allocate,plan,blockAt,remainingRows,editor};
}());
