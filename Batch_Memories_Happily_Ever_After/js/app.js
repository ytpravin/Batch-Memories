/**
 * Main application controller for Batch Memories: Our Happily Ever After.
 * Uses safe DOM builders (textContent only) for all rendered user data.
 */

(function () {
  const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
  const CATEGORIES = ["All", "Late-Night Laughs", "Campus Tales", "Inside Jokes", "Last Days"];
  const SCENE_THEMES = {
    lanterns: {
      label: "Twilight Lanterns",
      icon: "🏮",
      gradient: "linear-gradient(135deg, #0b132b 0%, #22366b 50%, #d97724 100%)",
    },
    clocktower: {
      label: "Clock Tower Dusk",
      icon: "🕰️",
      gradient: "linear-gradient(135deg, #0f1b38 0%, #2a3f78 60%, #f4a236 100%)",
    },
    stargazing: {
      label: "Rooftop Starlight",
      icon: "🌙",
      gradient: "linear-gradient(135deg, #070d1f 0%, #1a2d5a 58%, #f4a236 100%)",
    },
    chai: {
      label: "Midnight Canteen",
      icon: "☕",
      gradient: "linear-gradient(135deg, #162447 0%, #1f4068 55%, #e4893c 100%)",
    },
  };

  let state = window.BatchStorage.loadState();
  let activeAlbumIdx = 0;
  let activeAlbumMediaIdx = 0;
  let activeCategory = "All";
  let letterSearch = "";
  let activeChapterIdx = 0;
  let uploadedImageDataUrl = "";
  let wasSongPlayingBeforeVideo = false;

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (typeof text === "string") node.textContent = text;
    return node;
  }

  function showToast(message) {
    const existing = document.getElementById("app-toast");
    if (existing) existing.remove();
    const toast = el("div", "toast", message);
    toast.id = "app-toast";
    toast.setAttribute("role", "status");
    document.body.appendChild(toast);
    window.setTimeout(() => toast.remove(), 3200);
  }

  function updateHeroStats() {
    const aCount = document.getElementById("stat-albums");
    const mCount = document.getElementById("stat-album-items");
    const pCount = document.getElementById("stat-polaroids");
    const lCount = document.getElementById("stat-letters");
    const wCount = document.getElementById("stat-lanterns");
    const albums = state.albums || [];
    const totalMedia = albums.reduce((sum, alb) => sum + alb.items.length, 0);
    if (aCount) aCount.textContent = String(albums.length);
    if (mCount) mCount.textContent = String(totalMedia);
    if (pCount) pCount.textContent = String(state.polaroids.length);
    if (lCount) lCount.textContent = String(state.letters.length);
    if (wCount) wCount.textContent = String(state.wishes.length);
  }

  /* ---- Memories Albums ---- */
  function formatAlbumBadge(album) {
    const parts = [];
    if (album.photoCount > 0) parts.push(`${album.photoCount} Photos`);
    if (album.videoCount > 0) parts.push(`${album.videoCount} Video`);
    return parts.join(" · ");
  }

  function renderAlbums() {
    const selectorGrid = document.getElementById("album-selector-grid");
    const galleryGrid = document.getElementById("album-gallery-grid");
    const activeTitle = document.getElementById("album-active-title");
    const activeDesc = document.getElementById("album-active-desc");
    const activeCount = document.getElementById("album-active-count");
    const albums = state.albums || [];

    if (!selectorGrid || !galleryGrid || albums.length === 0) return;
    if (activeAlbumIdx >= albums.length) activeAlbumIdx = 0;
    const currentAlbum = albums[activeAlbumIdx];

    selectorGrid.replaceChildren();
    albums.forEach((album, idx) => {
      const card = el(
        "button",
        idx === activeAlbumIdx ? "album-cover-card active" : "album-cover-card"
      );
      card.type = "button";
      card.setAttribute("role", "tab");
      card.setAttribute("aria-selected", String(idx === activeAlbumIdx));

      const thumb = el("div", "album-cover-thumb");
      const img = document.createElement("img");
      img.src = album.cover;
      img.alt = album.title;
      img.loading = "lazy";
      thumb.appendChild(img);

      const meta = el("div", "album-cover-meta");
      meta.appendChild(el("h3", "", album.title));
      meta.appendChild(el("p", "album-cover-subtitle", album.subtitle));
      meta.appendChild(el("span", "album-badge", formatAlbumBadge(album)));

      card.appendChild(thumb);
      card.appendChild(meta);
      card.addEventListener("click", () => {
        activeAlbumIdx = idx;
        renderAlbums();
      });
      selectorGrid.appendChild(card);
    });

    if (activeTitle) activeTitle.textContent = currentAlbum.title;
    if (activeDesc) activeDesc.textContent = currentAlbum.description;
    if (activeCount) activeCount.textContent = formatAlbumBadge(currentAlbum);

    galleryGrid.replaceChildren();
    currentAlbum.items.forEach((item, mediaIdx) => {
      const tile = el("button", "album-tile");
      tile.type = "button";
      tile.setAttribute("aria-label", `Open ${item.caption}`);

      const mediaBox = el("div", "album-tile-media");
      if (item.kind === "video") {
        const video = document.createElement("video");
        video.src = item.src;
        video.muted = true;
        video.preload = "metadata";
        mediaBox.appendChild(video);
        mediaBox.appendChild(el("span", "album-video-pill", "▶ Video"));
      } else {
        const img = document.createElement("img");
        img.src = item.src;
        img.alt = item.caption;
        img.loading = "lazy";
        mediaBox.appendChild(img);
      }

      tile.appendChild(mediaBox);
      tile.appendChild(el("div", "album-tile-caption", item.caption));
      tile.addEventListener("click", () => openAlbumLightbox(mediaIdx));
      galleryGrid.appendChild(tile);
    });
  }

  function renderAlbumLightboxFrame() {
    const albums = state.albums || [];
    const currentAlbum = albums[activeAlbumIdx];
    if (!currentAlbum) return;

    const item = currentAlbum.items[activeAlbumMediaIdx];
    const titleEl = document.getElementById("album-lightbox-title");
    const mediaEl = document.getElementById("album-lightbox-media");
    const counterEl = document.getElementById("album-lightbox-counter");
    const prevBtn = document.getElementById("album-prev-btn");
    const nextBtn = document.getElementById("album-next-btn");
    const pinBtn = document.getElementById("album-pin-btn");
    if (!item || !mediaEl || !titleEl) return;

    titleEl.textContent = `${currentAlbum.title} — ${item.caption}`;
    mediaEl.replaceChildren();

    if (item.kind === "video") {
      const audioEl = document.getElementById("farewell-audio");
      if (audioEl && !audioEl.paused) {
        wasSongPlayingBeforeVideo = true;
        audioEl.pause();
        syncSongUi(false);
      }
      const video = document.createElement("video");
      video.src = item.src;
      video.controls = true;
      video.autoplay = true;
      video.playsInline = true;
      mediaEl.appendChild(video);
      if (pinBtn) pinBtn.hidden = true;
    } else {
      const img = document.createElement("img");
      img.src = item.src;
      img.alt = item.caption;
      mediaEl.appendChild(img);
      if (pinBtn) pinBtn.hidden = false;
    }

    if (counterEl) {
      counterEl.textContent = `${activeAlbumMediaIdx + 1} of ${currentAlbum.items.length}`;
    }
    if (prevBtn) prevBtn.disabled = activeAlbumMediaIdx === 0;
    if (nextBtn) nextBtn.disabled = activeAlbumMediaIdx === currentAlbum.items.length - 1;
  }

  function openAlbumLightbox(mediaIdx) {
    activeAlbumMediaIdx = mediaIdx;
    renderAlbumLightboxFrame();
    openModal("album-lightbox-modal");
  }

  /* ---- Polaroid Memory Wall ---- */
  function renderCategoryFilters() {
    const container = document.getElementById("polaroid-filters");
    if (!container) return;
    container.replaceChildren();

    for (const cat of CATEGORIES) {
      const btn = el("button", cat === activeCategory ? "pill active" : "pill", cat);
      btn.type = "button";
      btn.addEventListener("click", () => {
        activeCategory = cat;
        renderCategoryFilters();
        renderPolaroids();
      });
      container.appendChild(btn);
    }
  }

  function buildPolaroidArt(item) {
    const frame = el("div", "polaroid-frame");
    if (item.imageDataUrl) {
      const img = document.createElement("img");
      img.src = item.imageDataUrl;
      img.alt = item.title;
      frame.appendChild(img);
      return frame;
    }

    const art = el("div", "polaroid-art");
    art.style.background = item.gradient || SCENE_THEMES.lanterns.gradient;
    art.appendChild(el("span", "polaroid-art-badge", item.category));
    art.appendChild(el("span", "polaroid-art-icon", item.icon || "✨"));
    art.appendChild(el("span", "polaroid-art-scene", item.sceneLabel || "Campus Memory"));
    frame.appendChild(art);
    return frame;
  }

  function renderPolaroids() {
    const grid = document.getElementById("polaroid-grid");
    if (!grid) return;
    grid.replaceChildren();

    const filtered =
      activeCategory === "All"
        ? state.polaroids
        : state.polaroids.filter((p) => p.category === activeCategory);

    if (filtered.length === 0) {
      grid.appendChild(el("p", "section-subtitle", "No memories in this chapter yet—pin the first one!"));
      return;
    }

    for (const item of filtered) {
      const card = el("article", "polaroid-card");
      card.style.setProperty("--tilt", `${item.tilt ?? 0}deg`);
      card.tabIndex = 0;
      card.setAttribute("role", "button");
      card.setAttribute("aria-label", `Open memory: ${item.title}`);

      card.appendChild(buildPolaroidArt(item));
      card.appendChild(el("h3", "polaroid-caption", item.title));
      card.appendChild(el("p", "polaroid-snippet", item.caption));

      const footer = el("div", "polaroid-footer");
      footer.appendChild(el("span", "", `${item.author} · ${item.dateLabel}`));

      const likeBtn = el("button", "like-btn", `♥ ${item.likes}`);
      likeBtn.type = "button";
      likeBtn.setAttribute("aria-label", `Love memory ${item.title}`);
      likeBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        item.likes += 1;
        window.BatchStorage.saveState(state);
        likeBtn.textContent = `♥ ${item.likes}`;
      });

      footer.appendChild(likeBtn);
      card.appendChild(footer);

      const openDetail = () => openPolaroidLightbox(item);
      card.addEventListener("click", openDetail);
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openDetail();
        }
      });

      grid.appendChild(card);
    }
  }

  /* ---- Handwritten Letters ---- */
  function renderLetters() {
    const grid = document.getElementById("letters-grid");
    if (!grid) return;
    grid.replaceChildren();

    const query = letterSearch.trim().toLowerCase();
    const filtered = state.letters.filter((l) => {
      if (!query) return true;
      return (
        l.from.toLowerCase().includes(query) ||
        l.to.toLowerCase().includes(query) ||
        l.message.toLowerCase().includes(query)
      );
    });

    if (filtered.length === 0) {
      grid.appendChild(el("p", "section-subtitle", "No matching handwritten letters found."));
      return;
    }

    for (const letter of filtered) {
      const card = el("article", "letter-card");
      card.appendChild(el("div", "wax-seal", letter.sealIcon || "🏮"));
      card.appendChild(el("div", "letter-to", `To: ${letter.to}`));
      card.appendChild(el("p", "letter-body", `“${letter.message}”`));

      const meta = el("div", "letter-meta");
      meta.appendChild(el("strong", "", `— ${letter.from}`));
      meta.appendChild(el("span", "", letter.timestamp));
      card.appendChild(meta);

      grid.appendChild(card);
    }
  }

  /* ---- Living Yearbook ---- */
  function renderYearbook() {
    const tabsEl = document.getElementById("chapter-tabs");
    const spreadEl = document.getElementById("storybook-spread");
    const indicatorEl = document.getElementById("chapter-indicator");
    const prevBtn = document.getElementById("prev-chapter-btn");
    const nextBtn = document.getElementById("next-chapter-btn");

    if (!tabsEl || !spreadEl) return;
    const chapters = state.chapters;
    const current = chapters[activeChapterIdx];

    tabsEl.replaceChildren();
    chapters.forEach((ch, idx) => {
      const tab = el("button", idx === activeChapterIdx ? "chapter-tab active" : "chapter-tab");
      tab.type = "button";
      tab.appendChild(el("strong", "", ch.roman));
      tab.appendChild(el("span", "", ch.title));
      tab.addEventListener("click", () => {
        activeChapterIdx = idx;
        renderYearbook();
      });
      tabsEl.appendChild(tab);
    });

    spreadEl.replaceChildren();
    const left = el("div", "book-page book-page-left");
    left.appendChild(el("div", "chapter-numeral", current.roman));
    left.appendChild(el("h3", "chapter-heading", current.title));
    left.appendChild(el("p", "chapter-sub", current.subtitle));
    left.appendChild(el("p", "chapter-narrative", current.narrative));
    left.appendChild(el("blockquote", "chapter-quote", current.quote));

    const right = el("div", "book-page book-page-right");
    right.appendChild(el("h4", "chapter-highlights-title", "Moments Etched in Gold"));
    const list = el("ul", "chapter-list");
    for (const h of current.highlights) {
      list.appendChild(el("li", "", `✦ ${h}`));
    }
    right.appendChild(list);

    spreadEl.appendChild(left);
    spreadEl.appendChild(right);

    if (indicatorEl) {
      indicatorEl.textContent = `${current.roman} of ${chapters.length} · ${current.title}`;
    }
    if (prevBtn) prevBtn.disabled = activeChapterIdx === 0;
    if (nextBtn) nextBtn.disabled = activeChapterIdx === chapters.length - 1;
  }

  function renderSuperlatives() {
    const grid = document.getElementById("superlatives-grid");
    if (!grid) return;
    grid.replaceChildren();

    for (const sup of state.superlatives) {
      const card = el("div", "superlative-card");
      card.appendChild(el("div", "superlative-icon", sup.icon));
      card.appendChild(el("div", "superlative-award", sup.award));
      card.appendChild(el("div", "superlative-winner", sup.winner));
      grid.appendChild(card);
    }
  }

  /* ---- Sky Lantern Wishes ---- */
  function spawnFloatingLantern() {
    const sky = document.getElementById("lantern-sky-layer");
    if (!sky) return;
    const lantern = el("div", "floating-wish-lantern");
    lantern.style.left = `${10 + Math.random() * 80}%`;
    lantern.appendChild(el("div", "lantern-body"));
    sky.appendChild(lantern);
    window.setTimeout(() => lantern.remove(), 7200);
  }

  function renderWishes() {
    const list = document.getElementById("wish-constellation");
    if (!list) return;
    list.replaceChildren();

    for (const w of state.wishes) {
      const chip = el("div", "wish-chip");
      chip.appendChild(el("span", "", `🏮 “${w.wish}”`));
      chip.appendChild(el("strong", "", `— ${w.author}`));
      list.appendChild(chip);
    }
  }

  /* ---- Modals ---- */
  function openModal(id) {
    const modal = document.getElementById(id);
    if (!modal) return;
    modal.hidden = false;
    const focusTarget = modal.querySelector("button, input, textarea, select");
    if (focusTarget) focusTarget.focus();
  }

  function closeAllModals() {
    let hadVideoOpen = false;
    document.querySelectorAll("#album-lightbox-media video").forEach((vid) => {
      hadVideoOpen = true;
      vid.pause();
    });
    document.querySelectorAll(".modal-backdrop").forEach((m) => {
      m.hidden = true;
    });
    if (hadVideoOpen && wasSongPlayingBeforeVideo) {
      wasSongPlayingBeforeVideo = false;
      const audioEl = document.getElementById("farewell-audio");
      if (audioEl) {
        audioEl.play().then(() => syncSongUi(true)).catch(() => {});
      }
    }
  }

  /* ---- Farewell Song Player ---- */
  function syncSongUi(isPlaying) {
    const eq = document.getElementById("music-eq");
    const statusEl = document.getElementById("music-track-status");
    const toggleBtn = document.getElementById("player-toggle-btn");
    const navBtn = document.getElementById("nav-song-btn");
    const heroBtn = document.getElementById("hero-song-btn");

    if (eq) eq.classList.toggle("playing", isPlaying);
    if (statusEl) {
      statusEl.textContent = isPlaying ? "Now Playing · Farewell Melody" : "Farewell Melody · Paused";
    }
    if (toggleBtn) toggleBtn.textContent = isPlaying ? "⏸ Pause" : "▶ Play";
    if (navBtn) navBtn.textContent = isPlaying ? "⏸ Pause Song" : "🎵 Play Song";
    if (heroBtn) heroBtn.textContent = isPlaying ? "⏸ Pause Farewell Song" : "🎵 Play Farewell Song";
  }

  function toggleFarewellSong() {
    const audioEl = document.getElementById("farewell-audio");
    if (!audioEl) return;
    if (audioEl.paused) {
      audioEl
        .play()
        .then(() => {
          syncSongUi(true);
          showToast("🎵 Playing: Our Happily Ever After (Farewell Melody)");
        })
        .catch(() => {
          showToast("Click Play in the music bar to start the farewell song.");
        });
    } else {
      audioEl.pause();
      wasSongPlayingBeforeVideo = false;
      syncSongUi(false);
    }
  }

  function openPolaroidLightbox(item) {
    const body = document.getElementById("lightbox-body");
    const title = document.getElementById("lightbox-title");
    if (!body || !title) return;

    title.textContent = item.title;
    body.replaceChildren();

    const media = el("div", "lightbox-photo");
    if (item.imageDataUrl) {
      const img = document.createElement("img");
      img.src = item.imageDataUrl;
      img.alt = item.title;
      media.appendChild(img);
    } else {
      const art = el("div", "polaroid-art");
      art.style.background = item.gradient || SCENE_THEMES.lanterns.gradient;
      art.appendChild(el("span", "polaroid-art-badge", item.category));
      art.appendChild(el("span", "polaroid-art-icon", item.icon || "✨"));
      art.appendChild(el("span", "polaroid-art-scene", item.sceneLabel || "Campus Memory"));
      media.appendChild(art);
    }

    body.appendChild(media);
    body.appendChild(el("p", "lightbox-caption", item.caption));
    body.appendChild(
      el(
        "p",
        "lightbox-meta",
        `Shared by ${item.author} · ${item.dateLabel} · ♥ ${item.likes} loves`
      )
    );

    openModal("lightbox-modal");
  }

  /* ---- Event Wiring ---- */
  function bindEvents() {
    document.querySelectorAll("[data-open-modal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        openModal(btn.getAttribute("data-open-modal"));
      });
    });

    document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) closeAllModals();
      });
    });

    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", closeAllModals);
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeAllModals();
        return;
      }
      const albumModal = document.getElementById("album-lightbox-modal");
      if (albumModal && !albumModal.hidden) {
        const currentAlbum = (state.albums || [])[activeAlbumIdx];
        if (!currentAlbum) return;
        if (e.key === "ArrowLeft" && activeAlbumMediaIdx > 0) {
          activeAlbumMediaIdx -= 1;
          renderAlbumLightboxFrame();
        } else if (
          e.key === "ArrowRight" &&
          activeAlbumMediaIdx < currentAlbum.items.length - 1
        ) {
          activeAlbumMediaIdx += 1;
          renderAlbumLightboxFrame();
        }
      }
    });

    const albumPrevBtn = document.getElementById("album-prev-btn");
    const albumNextBtn = document.getElementById("album-next-btn");
    const albumPinBtn = document.getElementById("album-pin-btn");
    if (albumPrevBtn) {
      albumPrevBtn.addEventListener("click", () => {
        if (activeAlbumMediaIdx > 0) {
          activeAlbumMediaIdx -= 1;
          renderAlbumLightboxFrame();
        }
      });
    }
    if (albumNextBtn) {
      albumNextBtn.addEventListener("click", () => {
        const currentAlbum = (state.albums || [])[activeAlbumIdx];
        if (currentAlbum && activeAlbumMediaIdx < currentAlbum.items.length - 1) {
          activeAlbumMediaIdx += 1;
          renderAlbumLightboxFrame();
        }
      });
    }
    if (albumPinBtn) {
      albumPinBtn.addEventListener("click", () => {
        const currentAlbum = (state.albums || [])[activeAlbumIdx];
        const item = currentAlbum && currentAlbum.items[activeAlbumMediaIdx];
        if (!item || item.kind !== "image") return;
        const tilt = Number(((Math.random() * 4.4) - 2.2).toFixed(1));
        state.polaroids.unshift({
          id: `pol-alb-${Date.now()}`,
          title: item.caption,
          caption: `Pinned from ${currentAlbum.title}.`,
          author: "Batch Album",
          category: "Campus Tales",
          dateLabel: "Album Keepsake",
          imageDataUrl: item.src,
          likes: 1,
          tilt,
        });
        window.BatchStorage.saveState(state);
        activeCategory = "All";
        renderCategoryFilters();
        renderPolaroids();
        updateHeroStats();
        closeAllModals();
        showToast("Album photo pinned to the Memory Wall!");
      });
    }

    const searchInput = document.getElementById("letter-search");
    if (searchInput) {
      searchInput.addEventListener("input", (e) => {
        letterSearch = e.target.value;
        renderLetters();
      });
    }

    const prevBtn = document.getElementById("prev-chapter-btn");
    const nextBtn = document.getElementById("next-chapter-btn");
    if (prevBtn) {
      prevBtn.addEventListener("click", () => {
        if (activeChapterIdx > 0) {
          activeChapterIdx -= 1;
          renderYearbook();
        }
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener("click", () => {
        if (activeChapterIdx < state.chapters.length - 1) {
          activeChapterIdx += 1;
          renderYearbook();
        }
      });
    }

    // Image upload validation for Polaroids
    const fileInput = document.getElementById("polaroid-file");
    if (fileInput) {
      fileInput.addEventListener("change", () => {
        uploadedImageDataUrl = "";
        const file = fileInput.files && fileInput.files[0];
        if (!file) return;
        if (!file.type.startsWith("image/")) {
          showToast("Please select a valid image file.");
          fileInput.value = "";
          return;
        }
        if (file.size > MAX_IMAGE_BYTES) {
          showToast("Image must be 2 MB or smaller for local keepsake storage.");
          fileInput.value = "";
          return;
        }
        const reader = new FileReader();
        reader.onload = () => {
          uploadedImageDataUrl = typeof reader.result === "string" ? reader.result : "";
        };
        reader.readAsDataURL(file);
      });
    }

    // Pin Polaroid Form
    const polaroidForm = document.getElementById("polaroid-form");
    if (polaroidForm) {
      polaroidForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const title = document.getElementById("polaroid-title").value.trim();
        const caption = document.getElementById("polaroid-caption").value.trim();
        const author = document.getElementById("polaroid-author").value.trim() || "Batchmate";
        const category = document.getElementById("polaroid-category").value;
        const themeKey = document.getElementById("polaroid-scene").value;
        const scene = SCENE_THEMES[themeKey] || SCENE_THEMES.lanterns;

        if (!title || !caption) return;

        const tilt = Number(((Math.random() * 4.4) - 2.2).toFixed(1));
        state.polaroids.unshift({
          id: `pol-${Date.now()}`,
          title,
          caption,
          author,
          category,
          dateLabel: "Just pinned",
          sceneLabel: scene.label,
          icon: scene.icon,
          gradient: scene.gradient,
          imageDataUrl: uploadedImageDataUrl || undefined,
          likes: 1,
          tilt,
        });

        window.BatchStorage.saveState(state);
        uploadedImageDataUrl = "";
        polaroidForm.reset();
        closeAllModals();
        activeCategory = "All";
        renderCategoryFilters();
        renderPolaroids();
        updateHeroStats();
        showToast("Polaroid pinned to the Memory Wall!");
      });
    }

    // Write Letter Form
    const letterForm = document.getElementById("letter-form");
    if (letterForm) {
      letterForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const from = document.getElementById("letter-from").value.trim();
        const to = document.getElementById("letter-to").value.trim() || "The Batch";
        const sealIcon = document.getElementById("letter-seal").value;
        const message = document.getElementById("letter-message").value.trim();

        if (!from || !message) return;

        state.letters.unshift({
          id: `let-${Date.now()}`,
          from,
          to,
          message,
          sealIcon,
          timestamp: "Pinned just now",
        });

        window.BatchStorage.saveState(state);
        letterForm.reset();
        closeAllModals();
        renderLetters();
        updateHeroStats();
        showToast("Your handwritten letter is now sealed on the board!");
      });
    }

    // Sky Lantern Wish Form
    const wishForm = document.getElementById("lantern-form");
    if (wishForm) {
      wishForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const author = document.getElementById("wish-author").value.trim() || "Friend";
        const wish = document.getElementById("wish-text").value.trim();
        if (!wish) return;

        state.wishes.unshift({ id: `w-${Date.now()}`, author, wish });
        window.BatchStorage.saveState(state);
        wishForm.reset();
        spawnFloatingLantern();
        renderWishes();
        updateHeroStats();
        showToast("Your glowing lantern has risen into the twilight sky!");
      });
    }

    const audioEl = document.getElementById("farewell-audio");
    const volSlider = document.getElementById("player-volume");
    if (audioEl && volSlider) {
      audioEl.volume = Number(volSlider.value) || 0.65;
      volSlider.addEventListener("input", () => {
        audioEl.volume = Number(volSlider.value);
      });
    }

    ["nav-song-btn", "hero-song-btn", "player-toggle-btn"].forEach((btnId) => {
      const btn = document.getElementById(btnId);
      if (btn) btn.addEventListener("click", toggleFarewellSong);
    });

    // Export & Reset
    const exportBtn = document.getElementById("export-keepsake-btn");
    if (exportBtn) {
      exportBtn.addEventListener("click", () => {
        window.BatchStorage.exportKeepsake(state);
        showToast("Downloaded batch-memories-keepsake.json!");
      });
    }

    const resetBtn = document.getElementById("reset-demo-btn");
    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        state = window.BatchStorage.resetState();
        activeCategory = "All";
        letterSearch = "";
        const sInput = document.getElementById("letter-search");
        if (sInput) sInput.value = "";
        renderAll();
        showToast("Restored the original fairytale keepsake collection.");
      });
    }
  }

  function renderAll() {
    updateHeroStats();
    renderAlbums();
    renderCategoryFilters();
    renderPolaroids();
    renderLetters();
    renderYearbook();
    renderSuperlatives();
    renderWishes();
  }

  document.addEventListener("DOMContentLoaded", () => {
    window.TwilightCanvas.init("twilight-canvas");
    renderAll();
    bindEvents();
  });
})();
