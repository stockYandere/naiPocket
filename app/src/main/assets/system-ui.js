(function () {
  'use strict';

  // Cancel only WebView defaults. Keep the app's own long-press handlers running.
  function preventNonEditableSelection(event) {
    var target = event.target;
    if (target.nodeType === 3) target = target.parentElement;
    if (target && target.matches && target.matches('input:read-write, textarea:read-write')) return;
    event.preventDefault();
  }
  document.addEventListener('selectstart', preventNonEditableSelection, true);
  document.addEventListener('contextmenu', preventNonEditableSelection, true);

  function query(selector) {
    return document.querySelector(selector);
  }

  function bridge() {
    return window.AndroidNovelAI || null;
  }

  function backgroundExecutionAllowed() {
    var android = bridge();
    if (!android || typeof android.isBackgroundExecutionAllowed !== 'function') return false;
    try {
      return android.isBackgroundExecutionAllowed() === true;
    } catch (ignored) {
      return false;
    }
  }

  function updateBackgroundExecutionStatus(allowed) {
    var status = query('#backgroundExecutionStatus');
    var button = query('#openBackgroundExecutionSettings');
    if (!status || !button) return;
    status.textContent = allowed ? '배터리 제한 해제됨' : '배터리 제한 중 · 설정 필요';
    status.classList.toggle('allowed', allowed);
    button.textContent = allowed ? '완료' : '설정';
    button.disabled = allowed;
  }

  function closeBackgroundSetup(markAsShown) {
    var modal = query('#backgroundSetupModal');
    if (modal) modal.classList.add('hidden');
    var android = bridge();
    if (markAsShown && android && typeof android.dismissBackgroundSetup === 'function') {
      try { android.dismissBackgroundSetup(); } catch (ignored) {}
    }
  }

  function requestBackgroundExecution() {
    var android = bridge();
    closeBackgroundSetup(false);
    if (!android || typeof android.requestBackgroundExecution !== 'function') {
      toast('Android APK에서 설정할 수 있습니다.');
      return;
    }
    try {
      android.requestBackgroundExecution();
    } catch (error) {
      toast('백그라운드 설정을 열지 못했습니다.');
    }
  }

  function showBackgroundSetupIfNeeded() {
    var allowed = backgroundExecutionAllowed();
    updateBackgroundExecutionStatus(allowed);
    if (allowed) return;
    var android = bridge();
    if (!android || typeof android.shouldShowBackgroundSetup !== 'function') return;
    try {
      if (android.shouldShowBackgroundSetup() === true) {
        query('#backgroundSetupModal').classList.remove('hidden');
      }
    } catch (ignored) {}
  }

  function closePositionEditorFromBack() {
    var modal = query('#positionModal');
    if (!modal || modal.classList.contains('hidden')) return false;
    modal.classList.add('hidden');
    var app = query('.app');
    if (app) app.classList.remove('positioning');
    return true;
  }

  function handleSystemBack() {
    if (window.NAIHistoryViewer && window.NAIHistoryViewer.isOpen()) {
      window.NAIHistoryViewer.close();
      return true;
    }
    var historyReuseModal = query('#historyReuseModal');
    if (historyReuseModal && !historyReuseModal.classList.contains('hidden')) {
      closeHistoryReuse(true);
      return true;
    }
    var historyPromptModal = query('#historyPromptModal');
    if (historyPromptModal && !historyPromptModal.classList.contains('hidden')) {
      closeHistoryPrompt();
      return true;
    }
    if (window.NAIArchive && window.NAIArchive.handleBack()) return true;
    var archivePreviewModal = query('#archivePreviewModal');
    if (archivePreviewModal && !archivePreviewModal.classList.contains('hidden')) {
      if (window.NAIArchive && typeof window.NAIArchive.closePreview === 'function') {
        window.NAIArchive.closePreview();
      } else {
        archivePreviewModal.classList.add('hidden');
      }
      return true;
    }
    var archiveModal = query('#archiveModal');
    if (archiveModal && !archiveModal.classList.contains('hidden')) {
      if (window.NAIArchive) window.NAIArchive.close();
      else archiveModal.classList.add('hidden');
      return true;
    }
    if (window.NAIAutoUI && typeof window.NAIAutoUI.closeTopModal === 'function' &&
        window.NAIAutoUI.closeTopModal()) return true;
    var backgroundModal = query('#backgroundSetupModal');
    if (backgroundModal && !backgroundModal.classList.contains('hidden')) {
      closeBackgroundSetup(true);
      return true;
    }
    if (closePositionEditorFromBack()) return true;
    var importModal = query('#importModal');
    if (importModal && !importModal.classList.contains('hidden')) {
      closeImport();
      return true;
    }
    var settingsModal = query('#settingsModal');
    if (settingsModal && !settingsModal.classList.contains('hidden')) {
      closeSettings();
      return true;
    }
    return false;
  }

  query('#allowBackgroundExecution').onclick = requestBackgroundExecution;
  query('#openBackgroundExecutionSettings').onclick = requestBackgroundExecution;
  query('#laterBackgroundSetup').onclick = function () { closeBackgroundSetup(true); };
  query('#closeBackgroundSetup').onclick = function () { closeBackgroundSetup(true); };
  query('#backgroundSetupModal').addEventListener('click', function (event) {
    if (event.target.id === 'backgroundSetupModal') closeBackgroundSetup(true);
  });
  query('#openSettings').addEventListener('click', function () {
    updateBackgroundExecutionStatus(backgroundExecutionAllowed());
  });

  window.NAIApp.handleSystemBack = handleSystemBack;
  window.NAIApp.onBackgroundPermissionStatus = function (allowed) {
    updateBackgroundExecutionStatus(allowed === true);
  };
  window.NAISystemUI = {
    handleSystemBack: handleSystemBack,
    backgroundExecutionAllowed: backgroundExecutionAllowed,
    showBackgroundSetupIfNeeded: showBackgroundSetupIfNeeded
  };

  window.addEventListener('DOMContentLoaded', showBackgroundSetupIfNeeded);
}());
