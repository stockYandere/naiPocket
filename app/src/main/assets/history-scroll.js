(function () {
  'use strict';

  // When enabled, the main viewer follows the first visible thumbnail.
  // Keep native scrolling (including momentum) and the existing tap actions.
  var programmaticTop = null;

  function rowGeometry() {
    var first = historySlots.firstElementChild;
    if (!first) return null;
    var height = first.getBoundingClientRect().height;
    var gap = 6;
    if (typeof window.getComputedStyle === 'function') {
      var measured = parseFloat(window.getComputedStyle(historySlots).rowGap);
      if (Number.isFinite(measured)) gap = measured;
    }
    return height > 0 ? { height: height, gap: gap, step: height + gap } : null;
  }

  function updateTail() {
    historySlots.classList.toggle('has-images', state.history.length > 0);
    var geometry = rowGeometry();
    if (!geometry) return;
    // This blank tail lets even the final thumbnail reach the top of the rail.
    historySlots.style.setProperty('--history-tail-space',
      Math.max(0, historySlots.clientHeight - geometry.height - geometry.gap) + 'px');
  }

  function followScroll() {
    var top = Math.max(0, historySlots.scrollTop || 0);
    if (programmaticTop !== null && Math.abs(top - programmaticTop) < 0.5) return;
    programmaticTop = null;
    if (state.historyFollowScroll === false || !state.history.length || state.activePanel !== 0) return;
    var geometry = rowGeometry();
    if (!geometry) return;
    var index = Math.min(state.history.length - 1,
      Math.floor((top + geometry.gap) / geometry.step));
    var item = state.history[index];
    if (item && item.id !== state.selectedHistoryId) selectHistory(item.id);
  }

  var previousRenderHistory = renderHistory;
  renderHistory = function (preservePrependAnchor) {
    previousRenderHistory(preservePrependAnchor);
    updateTail();
    // Adding a generated image adjusts the scroll anchor. That is not a swipe.
    programmaticTop = Math.max(0, historySlots.scrollTop || 0);
  };

  var previousOpenPanel = openPanel;
  openPanel = function (panelNumber) {
    previousOpenPanel(panelNumber);
    if (panelNumber === 0) updateTail();
  };
  var previousSetHistoryVisible = setHistoryVisible;
  setHistoryVisible = function (visible) {
    previousSetHistoryVisible(visible);
    if (visible) updateTail();
  };

  historySlots.addEventListener('scroll', followScroll, { passive: true });
  var followCheckbox = document.querySelector('#historyFollowScroll');
  followCheckbox.checked = state.historyFollowScroll !== false;
  followCheckbox.onchange = function () {
    state.historyFollowScroll = followCheckbox.checked;
    persistHistory();
    toast(followCheckbox.checked
      ? '따라가기 켬: 기록을 스크롤하면 맨 위에 보이는 그림이 크게 표시됩니다.'
      : '따라가기 끔: 기록에서 직접 누른 그림만 크게 표시됩니다.');
  };
  window.addEventListener('resize', updateTail);
}());
