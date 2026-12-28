(function () {
  'use strict';
  var PAGE_SIZE = 6;
  var page = 0;
  var total = 0;
  var records = [];
  var previewRecord = null;
  var previewIndex = -1;

  function q(selector) { return document.querySelector(selector); }
  function bridge() { return window.AndroidNovelAI || null; }
  function maxPage() { return Math.max(0, Math.ceil(total / PAGE_SIZE) - 1); }
  function label(record, index) {
    var date = Number(record.modifiedAt) > 0 ? new Date(Number(record.modifiedAt)) : null;
    return date && !isNaN(date.getTime())
      ? (date.getMonth() + 1) + '/' + date.getDate() + ' · #' + (page * PAGE_SIZE + index + 1)
      : '#' + (page * PAGE_SIZE + index + 1);
  }
  function render() {
    var grid = q('#archiveGrid');
    if (!records.length) {
      grid.innerHTML = '<div class="archive-empty">' + (filter ? '이 캐릭터의 그림이 없습니다.' : '보관된 이전 그림이 없습니다.') + '</div>';
    } else {
      grid.innerHTML = records.map(function (record, index) {
        return '<button class="archive-item" data-archive-index="' + index + '" aria-label="이전 그림 열기">' +
          '<img src="' + cachedThumbnailUrl(record.cacheId) + '" alt="이전 생성 그림">' +
          '<span>' + label(record, index) + '</span></button>';
      }).join('');
      grid.querySelectorAll('[data-archive-index]').forEach(bindItem);
    }
    q('#archivePage').textContent = total ? (page + 1) + ' / ' + (maxPage() + 1) : '0 / 0';
    updateSelection();
  }
  var snapshot = [], view = [], filter = null, catalog = null;
  var selected = new Set(), selecting = false, deleting = null, scan = 0;
  function isOpen() { return !q('#archiveModal').classList.contains('hidden'); }
  function pickerOpen() { return !q('#archivePicker').classList.contains('hidden'); }
  function identity(text) { return NAIAutoUI.characterIdentity(text); }

  function readIndex() {
    var android = bridge();
    if (!android) return [];
    if (android.archiveIndex) return JSON.parse(android.archiveIndex());
    // Compatibility with the paged bridge used by older builds.
    var rows = [];
    if (android.listArchivedImages) {
      for (var i = 0; i < 42; i++) {
        var result = JSON.parse(android.listArchivedImages(i, 24));
        if (!result.items || !result.items.length) break;
        rows.push.apply(rows, result.items);
        if (rows.length >= result.total) break;
      }
    }
    return rows;
  }
  function metadata(rows, promptsOnly) {
    var android = bridge();
    if (android && android.archiveMetadata) {
      return JSON.parse(android.archiveMetadata(JSON.stringify(rows.map(function (r) { return r.cacheId; })), promptsOnly));
    }
    return promptsOnly ? rows.map(positiveTexts) : rows;
  }
  function positiveTexts(record) {
    var request = record.meta && record.meta.request || {};
    return [request.prompt || ''].concat((request.characters || []).map(function (c) { return c && c.positive || ''; }));
  }
  function identify(row, texts) {
    if (row.tags) return;
    if (!catalog) catalog = NAIPromptCharacters.buildCatalog();
    row.tags = new Set();
    row.names = NAIPromptCharacters.extract(texts, catalog, row.tags);
  }
  function showTags(row, record) {
    identify(row, positiveTexts(record));
    var box = q('#archiveTags');
    box.innerHTML = '';
    row.names.forEach(function (name) {
      var b = document.createElement('button');
      b.textContent = name.prompt.replace(/_/g, ' ') + ' 모아보기';
      b.onclick = function () {
        closePreview();
        startScan({key:identity(name.prompt), label:name.prompt});
      };
      box.appendChild(b);
    });
    box.classList.toggle('hidden', !row.names.length);
  }
  function load() {
    view = filter ? snapshot.filter(function (r) { return r.tags && r.tags.has(filter.key); }) : snapshot;
    total = view.length;
    page = Math.min(page, maxPage());
    records = view.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
    render();
  }
  function resetIndex() {
    try { snapshot = readIndex(); }
    catch (_) { snapshot = []; toast('기록소를 불러오지 못했습니다.'); }
    load();
  }
  function open() {
    page = 0;
    filter = catalog = null;
    selecting = false;
    selected.clear();
    q('#settingsModal').classList.add('hidden');
    q('#archiveModal').classList.remove('hidden');
    resetIndex();
  }
  function closePicker() {
    scan++;
    q('#archivePicker').classList.add('hidden');
  }
  function applyFilter(next) {
    closePicker();
    filter = next;
    page = 0;
    selected.clear();
    selecting = false;
    load();
  }
  function showNames() {
    var box = q('#archiveNames'), names = new Map(), query = q('#archiveSearch').value.trim();
    var term = identity(query);
    box.innerHTML = '';
    snapshot.forEach(function (row) {
      row.names.forEach(function (name) {
        var key = identity(name.prompt);
        if (term && key.indexOf(term) < 0 && identity(name.copyright).indexOf(term) < 0) return;
        if (!names.has(key)) names.set(key,{key:key,label:name.prompt,count:0});
        names.get(key).count++;
      });
    });
    // Exact tag search also works for a manually typed name outside the catalog.
    if (term && !names.has(term)) {
      var count = snapshot.filter(function (r) { return r.tags.has(term); }).length;
      if (count) names.set(term,{key:term,label:query,count:count});
    }
    var sorted = Array.from(names.values()).sort(function (a,b) {
      return (b.key === term) - (a.key === term) || b.count - a.count || a.label.localeCompare(b.label);
    });
    q('#archiveProgress').textContent = sorted.length ? sorted.length + '개 이름 · 그림 많은 순' : '일치하는 이름이 없습니다. 이름 태그 전체를 입력해 보세요.';
    sorted.forEach(function (name) {
      var b = document.createElement('button'), count = document.createElement('small');
      b.textContent = name.label.replace(/_/g, ' ');
      count.textContent = name.count + '장';
      b.appendChild(count);
      b.onclick = function () { applyFilter(name); };
      box.appendChild(b);
    });
    box.scrollTop = 0;
  }
  function startScan(shortcut) {
    var current = ++scan, pending = snapshot.filter(function (row) { return !row.tags; });
    q('#archivePicker').classList.remove('hidden');
    q('#archiveSearch').value = '';
    q('#archiveSearch').disabled = true;
    q('#archiveNames').innerHTML = '';
    function batch() {
      if (current !== scan) return;
      if (!pending.length) {
        if (shortcut) { applyFilter(shortcut); return; }
        q('#archiveSearch').disabled = false;
        showNames();
        return;
      }
      q('#archiveProgress').textContent = '캐릭터 확인 중 · ' + (snapshot.length - pending.length) + ' / ' + snapshot.length;
      var part = pending.splice(0, 20);
      try {
        var texts = metadata(part, true);
        if (texts.length !== part.length) throw new Error();
        part.forEach(function (row, i) { identify(row, texts[i]); });
      } catch (_) {
        q('#archiveProgress').textContent = '정보를 읽지 못했습니다. 기록소를 다시 열어 주세요.';
        return;
      }
      setTimeout(batch, 0);
    }
    batch();
  }
  function pageSelected() { return records.every(function (row) { return selected.has(row.cacheId); }); }
  function updateSelection() {
    var n = selected.size, busy = !!deleting, on = selecting;
    q('#archiveSummary').textContent = busy ? '지우는 중…' : on ? n + '장 선택 · ' + total + '장 중' :
      filter ? total + '장 · 전체 ' + snapshot.length.toLocaleString() + '장' : total.toLocaleString() + ' / 1,000장 영구 보관';
    q('#archiveFilter').textContent = on ? (pageSelected() ? '이 페이지 해제' : '이 페이지 선택') :
      filter ? filter.label.replace(/_/g, ' ') : '캐릭터별 보기 ▾';
    q('#archiveReset').classList.toggle('hidden', on || !filter);
    q('#archiveSelect').textContent = on ? '취소' : '선택';
    q('#archiveDelete').textContent = on ? n + '장 삭제' : filter ? '결과 모두 지우기' : '모두 지우기';
    q('#archiveDelete').disabled = busy || !(on ? n : total);
    q('#archiveFilter').disabled = busy || !snapshot.length;
    q('#archiveSelect').disabled = busy || !total;
    q('#archiveReset').disabled = busy;
    q('#archivePrev').disabled = page <= 0 || busy;
    q('#archiveNext').disabled = page >= maxPage() || busy;
    q('#archiveGrid').querySelectorAll('[data-archive-index]').forEach(function (button) {
      var row = records[Number(button.dataset.archiveIndex)];
      button.disabled = busy;
      if (on) button.setAttribute('aria-pressed', String(selected.has(row.cacheId)));
      else button.removeAttribute('aria-pressed');
      button.setAttribute('aria-label', on ? '그림 선택' : '이전 그림 열기');
    });
  }
  function toggle(row) {
    selecting = true;
    if (selected.has(row.cacheId)) selected.delete(row.cacheId);
    else selected.add(row.cacheId);
    updateSelection();
  }
  function cancelSelection() {
    selected.clear();
    selecting = false;
    updateSelection();
  }
  function bindItem(button) {
    var index = Number(button.dataset.archiveIndex), row = records[index];
    var timer, held = false, drag, x, y;
    function stop() { clearTimeout(timer); }
    button.oncontextmenu = function (event) { event.preventDefault(); };
    button.onpointerdown = function (event) {
      stop();
      held = false;
      drag = null;
      if (event.isPrimary === false || event.button !== 0 || deleting) return;
      x = event.clientX; y = event.clientY;
      timer = setTimeout(function () {
        if (!isOpen() || deleting || records[index] !== row || !button.isConnected) return;
        held = true;
        toggle(row);
        drag = {pointer:event.pointerId, add:selected.has(row.cacheId)};
        if (button.setPointerCapture && button.hasPointerCapture && event.pointerId != null) {
          try { button.setPointerCapture(event.pointerId); } catch (_) { drag = null; }
        }
      }, 450);
    };
    button.onpointermove = function (event) {
      if (drag && event.pointerId === drag.pointer) {
        var hit = document.elementFromPoint(event.clientX, event.clientY);
        var tile = hit && hit.closest('[data-archive-index]');
        var target = tile && records[Number(tile.dataset.archiveIndex)];
        if (target && selected.has(target.cacheId) !== drag.add) toggle(target);
        return;
      }
      if (Math.abs(x-event.clientX) > 12 || Math.abs(y-event.clientY) > 12) stop();
    };
    button.onpointerleave = stop;
    button.onpointercancel = button.onpointerup = function () { stop(); drag = null; };
    button.onclick = function () {
      stop();
      if (held) { held = false; return; }
      if (deleting) return;
      if (selecting) toggle(row);
      else openRecord(row, page * PAGE_SIZE + index);
    };
  }
  function removeReferences(removed) {
    state.history = state.history.filter(function (item) { return !removed.has(item.cacheId); });
    if (!selectedHistory()) state.selectedHistoryId = state.history.length ? state.history[0].id : null;
    [state.promptSet && state.promptSet.items, state.lyricSequence && state.lyricSequence.lines].forEach(function (rows) {
      (rows || []).forEach(function (row) {
        if (removed.has(row.cacheId)) row.cacheId = '';
      });
    });
    renderHistory();
    renderCurrentImage();
    persistHistory();
  }
  function onDeleted(ids) {
    if (!deleting) return;
    var removed = new Set(ids.filter(function (id) { return deleting.has(id); }));
    var failed = deleting.size - removed.size;
    deleting = null;
    snapshot = snapshot.filter(function (r) { return !removed.has(r.cacheId); });
    if (removed.size) removeReferences(removed);
    selected.clear();
    selecting = false;
    if (isOpen()) { if (filter) load(); else resetIndex(); }
    toast(failed ? removed.size + '장 삭제 · ' + failed + '장 실패' : removed.size + '장을 지웠습니다.');
  }
  function deleteImages() {
    if (deleting) return;
    var ids = selecting ? Array.from(selected) : view.map(function (r) { return r.cacheId; });
    if (!ids.length) return;
    var scope = (filter ? '「' + filter.label + '」 ' : '') + (selecting ? '선택한 그림' : filter ? '검색 결과 전체' : '기록소 전체');
    if (!window.confirm(scope + ' ' + ids.length.toLocaleString() + '장을 지울까요?\n앱의 생성 기록과 연결된 미리보기도 삭제되며 복구할 수 없습니다. 갤러리에 저장한 파일은 유지됩니다.')) return;
    deleting = new Set(ids);
    updateSelection();
    try { bridge().deleteArchivedImages(JSON.stringify(ids)); }
    catch (_) { onDeleted([]); }
  }
  function handleBack() {
    if (pickerOpen()) { closePicker(); return true; }
    if (!isOpen() || previewRecord) return false;
    if (deleting) return true;
    if (selecting) { cancelSelection(); return true; }
    if (filter) { applyFilter(null); return true; }
    return false;
  }
  function closePreview() {
    q('#archivePreviewModal').classList.add('hidden');
    q('#archivePreviewImage').removeAttribute('src');
    previewRecord = null;
    previewIndex = -1;
  }
  function close() {
    if (deleting) return;
    closePicker();
    closePreview();
    selected.clear();
    snapshot = view = records = [];
    catalog = filter = null;
    selecting = false;
    q('#archiveModal').classList.add('hidden');
  }
  function recordFileName(record) {
    if (record.fileName) return record.fileName;
    var mime = String(record.mimeType || 'image/png');
    var extension = mime.indexOf('jpeg') >= 0 ? '.jpg' : mime.indexOf('webp') >= 0 ? '.webp' : '.png';
    return 'novelai_archive_' + (Number(record.modifiedAt) || Date.now()) + extension;
  }
  function previewInfo(record, index) {
    var date = Number(record.modifiedAt) > 0 ? new Date(Number(record.modifiedAt)) : null;
    var dateText = date && !isNaN(date.getTime()) ? date.toLocaleString('ko-KR') : '보관된 이미지';
    return dateText + ' · ' + (index + 1).toLocaleString() + ' / ' + total.toLocaleString() + ' · 원본';
  }
  function updatePreviewControls() {
    q('#archivePreviewPrev').disabled = previewIndex <= 0;
    q('#archivePreviewNext').disabled = previewIndex < 0 || previewIndex >= total - 1;
  }
  function openRecord(record, index) {
    if (!record || !record.cacheId) return;
    try {
      previewRecord = Object.assign({}, record, metadata([record], false)[0] || {}, {cacheId:record.cacheId});
    } catch (_) { previewRecord = record; }
    showTags(record, previewRecord);
    previewIndex = Math.max(0, Number(index) || 0);
    q('#archivePreviewInfo').textContent = previewInfo(record, previewIndex);
    q('#archivePreviewImage').removeAttribute('src');
    q('#archivePreviewImage').src = cachedImageUrl(record.cacheId);
    var saving = pendingCachedSaves.has(previewRecord.cacheId);
    q('#saveArchiveImage').textContent = saving ? '저장 중…' : '저장하기';
    q('#saveArchiveImage').disabled = saving;
    updatePreviewControls();
    q('#archivePreviewModal').classList.remove('hidden');
  }
  function movePreview(direction) {
    var targetIndex = previewIndex + direction;
    if (targetIndex < 0 || targetIndex >= total) return;
    var targetPage = Math.floor(targetIndex / PAGE_SIZE);
    var targetLocalIndex = targetIndex % PAGE_SIZE;
    if (targetPage !== page) {
      page = targetPage;
      load();
    }
    if (records[targetLocalIndex]) openRecord(records[targetLocalIndex], targetIndex);
  }
  function savePreview() {
    if (!previewRecord || !previewRecord.cacheId || pendingCachedSaves.has(previewRecord.cacheId)) return;
    var android = bridge();
    var button = q('#saveArchiveImage');
    if (!android || (typeof android.saveCachedImageAs !== 'function' && typeof android.saveCachedImage !== 'function')) {
      toast('이전 그림을 저장할 수 없습니다.');
      return;
    }
    button.disabled = true;
    button.textContent = '저장 중…';
    pendingCachedSaves.set(previewRecord.cacheId, previewRecord);
    try {
      if (typeof android.saveCachedImageAs === 'function') {
        android.saveCachedImageAs(previewRecord.cacheId, recordFileName(previewRecord));
      } else {
        android.saveCachedImage(previewRecord.cacheId, recordFileName(previewRecord));
      }
    } catch (error) {
      pendingCachedSaves.delete(previewRecord.cacheId);
      button.disabled = false;
      button.textContent = '저장하기';
      toast('저장 실패 · ' + (error && error.message ? error.message : '알 수 없는 오류'));
    }
  }
  function onSaved(cacheId) {
    if (!previewRecord || previewRecord.cacheId !== String(cacheId || '')) return;
    q('#saveArchiveImage').textContent = '저장됨';
    q('#saveArchiveImage').disabled = false;
  }
  function onSaveError(cacheId) {
    if (!previewRecord || previewRecord.cacheId !== String(cacheId || '')) return;
    q('#saveArchiveImage').textContent = '다시 저장하기';
    q('#saveArchiveImage').disabled = false;
  }

  closePicker();
  q('#archivePickerClose').onclick = closePicker;
  q('#archivePicker').addEventListener('click', function (e) { if (e.target.id === 'archivePicker') closePicker(); });
  q('#archiveSearch').oninput = showNames;
  q('#archiveReset').onclick = function () { applyFilter(null); };
  q('#archiveFilter').onclick = function () {
    if (!selecting) return startScan();
    var clear = pageSelected();
    records.forEach(function (r) { if (clear) selected.delete(r.cacheId); else selected.add(r.cacheId); });
    updateSelection();
  };
  q('#archiveSelect').onclick = function () {
    if (selecting) return cancelSelection();
    selecting = true;
    updateSelection();
  };
  q('#archiveDelete').onclick = deleteImages;
  q('#openArchiveFromSettings').onclick = open;
  q('#closeArchive').onclick = close;
  q('#archiveModal').addEventListener('click', function (event) {
    if (event.target.id === 'archiveModal') close();
  });
  q('#closeArchivePreview').onclick = closePreview;
  q('#archivePreviewModal').addEventListener('click', function (event) {
    if (event.target.id === 'archivePreviewModal') closePreview();
  });
  q('#archivePreviewPrompt').onclick = function () {
    if (previewRecord) showImagePrompt(previewRecord, true);
  };
  q('#saveArchiveImage').onclick = savePreview;
  q('#archivePreviewPrev').onclick = function () { movePreview(-1); };
  q('#archivePreviewNext').onclick = function () { movePreview(1); };
  q('#archivePrev').onclick = function () { if (page > 0) { page--; load(); } };
  q('#archiveNext').onclick = function () { if (page < maxPage()) { page++; load(); } };
  window.NAIArchive = { open: open, close: close, closePreview: closePreview,
    handleBack: handleBack, onDeleted: onDeleted, onSaved: onSaved, onSaveError: onSaveError, refresh: function () {
    if (isOpen() && !previewRecord && !pickerOpen() && !filter && !selecting && !deleting && page === 0) resetIndex();
  }};
}());
