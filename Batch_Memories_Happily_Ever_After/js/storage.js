/**
 * Safe localStorage state manager for Batch Memories.
 */

window.BatchStorage = (function () {
  const STORAGE_KEY = "batch_memories_happily_ever_after_v2";

  function cloneSeed() {
    return JSON.parse(JSON.stringify(window.BATCH_SEED_DATA));
  }

  function loadState() {
    const seed = cloneSeed();
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return seed;
      const parsed = JSON.parse(raw);
      return {
        polaroids: Array.isArray(parsed.polaroids) ? parsed.polaroids : seed.polaroids,
        letters: Array.isArray(parsed.letters) ? parsed.letters : seed.letters,
        chapters: seed.chapters,
        superlatives: seed.superlatives,
        albums: seed.albums,
        wishes: Array.isArray(parsed.wishes) ? parsed.wishes : seed.wishes,
      };
    } catch (_err) {
      return seed;
    }
  }

  function saveState(state) {
    try {
      const payload = {
        polaroids: state.polaroids,
        letters: state.letters,
        wishes: state.wishes,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      return true;
    } catch (_err) {
      return false;
    }
  }

  function resetState() {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch (_err) {
      // Ignore storage errors in restricted environments
    }
    return cloneSeed();
  }

  function exportKeepsake(state) {
    const dataStr = JSON.stringify(
      {
        title: "Batch Memories: Our Happily Ever After",
        exportedAt: new Date().toISOString(),
        polaroids: state.polaroids,
        letters: state.letters,
        wishes: state.wishes,
      },
      null,
      2
    );
    const blob = new Blob([dataStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "batch-memories-keepsake.json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  return {
    loadState,
    saveState,
    resetState,
    exportKeepsake,
  };
})();
