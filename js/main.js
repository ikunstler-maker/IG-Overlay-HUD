import { $, deepMerge } from './utils.js';
import { uiLang } from './ui-lang.js';
import { LOCALES, formatAgo, formatCount, randomComment } from './locales.js';
import { Nick, nickError } from './nicknames.js';
import { DEFAULT_STATE, loadState, replaceState, sanitizeState, state } from './state.js';
import { clearTextCaches, ensureFonts, wrapLines } from './text.js';
import { loadAllAvatars } from './avatars.js';
import { clipProgressAt, curList, displayTotal, getTimeline, invalidateTimeline, lists } from './timeline.js';
import { renderFrame } from './render.js';
import { stickerCenter, stickerHandle } from './stickers.js';
import { edit, layoutPreview, loop, pause, play, player, previewR, requestRender, seek, setupCanvasInteraction } from './preview.js';
import { addFiles } from './media-input.js';
import { renderClipList, setupClipDnD, setupFileDrop } from './clips-ui.js';
import { addSticker, buildStickerUI, setupStickerUI } from './stickers-ui.js';
import { afterFrameChange, applyReferencePreset, applyUi, bindControls, onStateChange, randomizeStats, refreshAvatarPreviews, setMode, setUiLang } from './settings-ui.js';
import { initPresets, presetsApi } from './presets.js';
import { initFbMedia } from './fb-media.js';
import { initFb, renderFb } from './fb-feed.js';
import { initFbPanel, addPostFromFiles } from './fb-panel.js';
import { initFbList } from './fb-list.js';
import { initFbEditor } from './fb-editor.js';
import { selectPath, setFbMode } from './fb-edit.js';
import { initFbRecord, isRecording, lastRecording } from './fb-record.js';
import { setStaticScenes } from './fb-fake.js';
import { fbState, replaceFbState, updateFb, DEFAULT_FB } from './fb-state.js';
import { setAppView } from './app-view.js';
import './fb-posts.js';
import './fb-blocks.js';
import './fb-profile.js';
import { exportJob, hasWebCodecs, lastExport, loadMediabunny, runExport, setupExportDialog } from './export.js';

/* =====================================================================
   Overlay Studio — Instagram Reels і Stories поверх ваших відео.
   Без збірки: index.html + styles.css + ES-модулі в js/ (цей файл — точка входу).
   Кадр (медіа + інтерфейс) малює ОДНА функція renderFrame() (js/render.js) —
   і в прев'ю, і під час експорту. Усі анімації залежать лише від часу таймлайну t.
   ===================================================================== */

// ============================== 19. Старт ==============================
async function init() {
  loadState();
  bindControls();
  setupClipDnD();
  setupFileDrop();
  setupExportDialog();
  setupStickerUI();
  setupCanvasInteraction();
  // the Facebook tab must never stop the Reels/Stories builder from starting
  for (const fn of [initFbPanel, initFbList, initFbEditor, initFb, initFbRecord, initFbMedia]) {
    try { fn(); } catch (err) { console.error('Facebook tab:', err); }
  }
  try { initPresets(); } catch (err) { console.error('Presets:', err); }
  applyUi();
  layoutPreview();
  new ResizeObserver(layoutPreview).observe($('#stageInner'));
  window.addEventListener('resize', layoutPreview);
  document.fonts?.addEventListener?.('loadingdone', () => { clearTextCaches(); refreshAvatarPreviews(); requestRender(); });
  requestAnimationFrame(loop);
  await ensureFonts();
  await loadAllAvatars();
  refreshAvatarPreviews();
  requestRender();
  // Mediabunny підвантажується у фоні, щоб експорт стартував швидше
  if (hasWebCodecs()) loadMediabunny().catch(() => {});
}

// Невеликий API для автоматичних перевірок у консолі/тестах
window.OverlayFb = { get state() { return fbState; }, replaceFbState, updateFb, DEFAULT_FB, renderFb, addPostFromFiles, setAppView, selectPath, setFbMode, isRecording, setStaticScenes, get lastRecording() { return lastRecording; } };
window.OverlayPresets = presetsApi;
window.ReelsStudio = {
  get state() { return state; },
  renderFrame, formatCount, formatAgo, randomizeStats, nickError, Nick, applyReferencePreset, addFiles, getTimeline,
  ensureFonts, loadAllAvatars, seek, play, pause, requestRender, setMode, setUiLang, addSticker, randomComment, LOCALES, wrapLines, sanitizeState, previewR, stickerHandle, stickerCenter,
  setState(patch) { replaceState(sanitizeState(deepMerge(DEFAULT_STATE, { ...state, ...patch }))); afterFrameChange(); onStateChange(); },
  renderTo(canvas, tt, opts = {}) {
    const tl = getTimeline();
    renderFrame(canvas.getContext('2d'), tt, state, canvas.width, canvas.height, { layers: opts.layers || player.layers(tl, tt), total: opts.total ?? displayTotal(), clipProgress: clipProgressAt(tl, tt), tl });
  },
  runExport, get lastExport() { return lastExport; }, get exportBusy() { return !!exportJob; },
  get clips() { return curList(); }, lists, get edit() { return edit; }, get uiLang() { return uiLang; },
  invalidate() { invalidateTimeline(); renderClipList(); buildStickerUI(); requestRender(); },
};

init();
