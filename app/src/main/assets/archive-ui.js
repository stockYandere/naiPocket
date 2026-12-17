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
      grid.innerHTML = '<div class="archive-empty">보관된 이전 그림이 없습니다.</div>';
    } else {
      grid.innerHTML = records.map(function (record, index) {
        return '<button class="archive-item" data-archive-index="' + index + '" aria-label="이전 그림 열기">' +
          '<img src="' + cachedThumbnailUrl(record.cacheId) + '" alt="이전 생성 그림">' +
          '<span>' + label(record, index) + '</span></button>';
      }).join('');
      Array.prototype.forEach.call(grid.querySelectorAll('[data-archive-index]'), function (button) {
        button.onclick = function () {
          var index = Number(button.dataset.archiveIndex);
          openRecord(records[index], page * PAGE_SIZE + index);
        };
      });
    }
    q('#archiveSummary').textContent = total.toLocaleString() + ' / 1,000장 영구 보관';
    q('#archivePage').textContent = total ? (page + 1) + ' / ' + (maxPage() + 1) : '0 / 0';
    q('#archivePrev').disabled = page <= 0;
    q('#archiveNext').disabled = page >= maxPage();
  }
  function load() {
    var android = bridge();
    records = [];
    total = 0;
    if (android && typeof android.listArchivedImages === 'function') {
      try {
        var response = JSON.parse(android.listArchivedImages(page, PAGE_SIZE) || '{}');
        total = Math.max(0, Number(response.total) || 0);
        page = Math.max(0, Math.min(Number(response.page) || 0, maxPage()));
        records = Array.isArray(response.items) ? response.items : [];
      } catch (ignored) {}
    }
    render();
  }
  function open() {
    page = 0;
    q('#settingsModal').classList.add('hidden');
    q('#archiveModal').classList.remove('hidden');
    load();
  }
  function closePreview() {
    q('#archivePreviewModal').classList.add('hidden');
    q('#archivePreviewImage').removeAttribute('src');
    previewRecord = null;
    previewIndex = -1;
  }
  function close() {
    closePreview();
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
    previewRecord = record;
    previewIndex = Math.max(0, Number(index) || 0);
    q('#archivePreviewInfo').textContent = previewInfo(record, previewIndex);
    q('#archivePreviewImage').removeAttribute('src');
    q('#archivePreviewImage').src = cachedImageUrl(record.cacheId);
    q('#saveArchiveImage').textContent = '저장하기';
    q('#saveArchiveImage').disabled = false;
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
    if (!previewRecord || !previewRecord.cacheId) return;
    var android = bridge();
    var button = q('#saveArchiveImage');
    if (!android || (typeof android.saveCachedImageAs !== 'function' && typeof android.saveCachedImage !== 'function')) {
      toast('이전 그림을 저장할 수 없습니다.');
      return;
    }
    button.disabled = true;
    button.textContent = '저장 중…';
    try {
      if (typeof android.saveCachedImageAs === 'function') {
        android.saveCachedImageAs(previewRecord.cacheId, recordFileName(previewRecord));
      } else {
        android.saveCachedImage(previewRecord.cacheId, recordFileName(previewRecord));
      }
    } catch (error) {
      button.disabled = false;
      button.textContent = '저장하기';
      toast('저장 실패 · ' + (error && error.message ? error.message : '알 수 없는 오류'));
    }
  }
  function onSaved(cacheId) {
    if (!previewRecord || previewRecord.cacheId !== String(cacheId || '')) return;
    q('#saveArchiveImage').textContent = '저장됨';
    q('#saveArchiveImage').disabled = true;
  }
  function onSaveError(cacheId) {
    if (!previewRecord || previewRecord.cacheId !== String(cacheId || '')) return;
    q('#saveArchiveImage').textContent = '다시 저장하기';
    q('#saveArchiveImage').disabled = false;
  }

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
    onSaved: onSaved, onSaveError: onSaveError, refresh: function () {
    if (!q('#archiveModal').classList.contains('hidden')) load();
  }};
}());
