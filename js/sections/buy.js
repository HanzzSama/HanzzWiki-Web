// Download / Release section: 3 separate visual version cards synced with sticky right-hand release selector
import { isReducedMotion } from '../core/reduced-motion.js';

const RELEASES = {
  'v0.3.0': {
    id: 'v0.3.0',
    finish: 'chalk',
    size: '48 MB',
    shaShort: 'sha256: 9f4c2a8b…7e1d',
    shaFull: '9f4c2a8b6d10e43a218c9b7f5a3d8e20c4f19b82a6d37e1d',
    notes: [
      'Enam modul lokal: AI Assistant, Calendar, Inbox, Chat, Note, Finance',
      'Waktu startup turun ke ~40 ms pada Windows 11 x64',
      'Peningkatan indeks pencarian offline tanpa telemetri',
    ],
  },
  'v0.2.4': {
    id: 'v0.2.4',
    finish: 'sage',
    size: '44 MB',
    shaShort: 'sha256: 4b71d9e0…3a8f',
    shaFull: '4b71d9e0c83a519f2d74e6c1b8a095d472f10e6c83b23a8f',
    notes: [
      'Dukungan penuh arsip lokal & sinkronisasi kalender offline',
      'Konsumsi RAM lebih rendah untuk laptop kerja 4–8 GB',
      'Perbaikan stabilitas impor arsip WhatsApp berukuran besar',
    ],
  },
  'v0.1.9': {
    id: 'v0.1.9',
    finish: 'butter',
    size: '39 MB',
    shaShort: 'sha256: 7c05e12f…9b44',
    shaFull: '7c05e12fa98b341c6e02d7f8a1b54c29d80e6f31a4b29b44',
    notes: [
      'Fondasi awal workspace desktop ringan tanpa ketergantungan cloud',
      'Kompatibel dengan Windows 10 build 19041 ke atas',
      'Tersedia dalam paket portabel tanpa modifikasi registry',
    ],
  },
};

const FORMAT_LABELS = {
  exe: '.exe (Installer)',
  msi: '.msi (Enterprise)',
  zip: 'portable (.zip)',
};

export function initBuy(root, deps) {
  const { store, sound, scroll } = deps;
  if (!root) return;

  const statusEl = root.querySelector('[data-buy-status]');
  const versionBtns = Array.from(root.querySelectorAll('[data-version-btn]'));
  const releaseCards = Array.from(root.querySelectorAll('[data-release-card]'));
  const formatBtns = Array.from(root.querySelectorAll('[data-format-btn]'));
  const formatLabelEl = root.querySelector('[data-format-label]');
  const notesList = root.querySelector('[data-release-notes]');
  const checksumValEl = root.querySelector('[data-checksum-val]');
  const copyBtn = root.querySelector('[data-copy-checksum]');
  const downloadCta = root.querySelector('[data-download-cta]');

  let activeVersion = 'v0.3.0';
  let activeFormat = 'exe';
  let manualLockUntil = 0;

  // Sync audio status label
  sound.subscribe((s) => {
    if (statusEl) statusEl.textContent = s.playing ? 'Playing' : 'Listen';
  });

  // Per-card parallax + cursor spotlight state driven on the single gsap.ticker clock
  const cardStates = releaseCards.map((card) => ({
    card,
    spot: card.querySelector('[data-card-spot]'),
    art: card.querySelector('.version-art'),
    watermark: card.querySelector('.version-stage__watermark'),
    // Smoothed parallax values
    scale: 1,
    artScale: 1,
    artY: 0,
    wmY: 0,
    opacity: 1,
    // Cursor offset target & current
    hoverX: 0,
    hoverY: 0,
    curHoverX: 0,
    curHoverY: 0,
  }));

  cardStates.forEach((st) => {
    st.card.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      const r = st.card.getBoundingClientRect();
      const lx = e.clientX - r.left;
      const ly = e.clientY - r.top;
      const nx = lx / Math.max(1, r.width) - 0.5;
      const ny = ly / Math.max(1, r.height) - 0.5;

      if (st.spot) {
        st.spot.style.transform = `translate3d(${lx.toFixed(1)}px, ${ly.toFixed(1)}px, 0)`;
      }
      if (!isReducedMotion()) {
        st.hoverX = nx * 12;
        st.hoverY = ny * 8;
      }
    });

    st.card.addEventListener('pointerleave', () => {
      st.hoverX = 0;
      st.hoverY = 0;
    });
  });

  function updateUI() {
    const rel = RELEASES[activeVersion] || RELEASES['v0.3.0'];
    const ext = activeFormat === 'zip' ? '-portable.zip' : `.${activeFormat}`;

    if (formatLabelEl) formatLabelEl.textContent = FORMAT_LABELS[activeFormat] || FORMAT_LABELS.exe;
    if (checksumValEl) checksumValEl.textContent = rel.shaShort;
    if (downloadCta) downloadCta.textContent = `Download ${rel.id} · ${rel.size}`;

    // Update filename inside every visual card to match chosen format
    releaseCards.forEach((card) => {
      const id = card.getAttribute('data-release-card');
      const selected = id === rel.id;
      card.classList.toggle('is-selected', selected);
      card.setAttribute('aria-pressed', selected ? 'true' : 'false');
      const fnEl = card.querySelector('[data-card-filename]');
      if (fnEl) {
        fnEl.textContent = `HanzzWiki-${id.replace('v', '')}-x64${ext}`;
      }
    });

    if (notesList) {
      notesList.innerHTML = '';
      rel.notes.forEach((text) => {
        const li = document.createElement('li');
        li.textContent = text;
        notesList.appendChild(li);
      });
    }

    versionBtns.forEach((btn) => {
      const selected = btn.getAttribute('data-version-btn') === rel.id;
      btn.setAttribute('aria-checked', selected ? 'true' : 'false');
      btn.setAttribute('tabindex', selected ? '0' : '-1');
    });

    formatBtns.forEach((btn) => {
      const selected = btn.getAttribute('data-format-btn') === activeFormat;
      btn.setAttribute('aria-checked', selected ? 'true' : 'false');
      btn.setAttribute('tabindex', selected ? '0' : '-1');
    });

    store.set({ finish: rel.finish });
  }

  versionBtns.forEach((btn, idx) => {
    btn.addEventListener('click', () => {
      activeVersion = btn.getAttribute('data-version-btn');
      manualLockUntil = performance.now() + 1000;
      updateUI();
      const targetCard = releaseCards.find((c) => c.getAttribute('data-release-card') === activeVersion);
      if (targetCard) {
        scroll.scrollTo(targetCard, { offset: -96 });
      }
    });

    btn.addEventListener('keydown', (e) => {
      let nextIdx = -1;
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') nextIdx = (idx + 1) % versionBtns.length;
      if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') nextIdx = (idx - 1 + versionBtns.length) % versionBtns.length;
      if (nextIdx >= 0) {
        e.preventDefault();
        versionBtns[nextIdx].focus();
        activeVersion = versionBtns[nextIdx].getAttribute('data-version-btn');
        manualLockUntil = performance.now() + 1000;
        updateUI();
      }
    });
  });

  // Single-clock parallax scroll scale in-out + scroll-spy for version cards
  if (cardStates.length) {
    let lastNow = performance.now();
    let buyVisible = true;
    let lastStateKey = '';

    if (typeof IntersectionObserver !== 'undefined') {
      const buyIO = new IntersectionObserver(
        (entries) => {
          buyVisible = entries[0] ? entries[0].isIntersecting : true;
          if (buyVisible) lastNow = performance.now();
        },
        { threshold: 0, rootMargin: '160px 0px' }
      );
      buyIO.observe(root);
    }

    function tickBuyCards() {
      if (!buyVisible || document.hidden) return;

      const now = performance.now();
      const dt = Math.min(0.033, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;

      const rootRect = root.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      if (rootRect.bottom < -120 || rootRect.top > vh + 120) return;

      const focalY = vh * 0.48;
      const halfSpan = vh * 0.62;
      const reduced = isReducedMotion();
      const smooth = reduced ? 1 : 1 - Math.exp(-9 * dt);

      let bestId = activeVersion;
      let bestDist = Infinity;
      let nextKey = '';

      for (let i = 0; i < cardStates.length; i += 1) {
        const st = cardStates[i];
        const r = st.card.getBoundingClientRect();
        const centerY = r.top + r.height * 0.5;
        const signed = Math.max(-1, Math.min(1, (centerY - focalY) / halfSpan));
        const dist = Math.abs(signed);
        const absPx = Math.abs(centerY - vh * 0.44);

        if (absPx < bestDist) {
          bestDist = absPx;
          bestId = st.card.getAttribute('data-release-card');
        }

        const focus = 1 - dist;
        const bell = focus * focus * (3 - 2 * focus);

        const targetScale = reduced ? 1 : 0.91 + 0.09 * bell;
        const targetArtScale = reduced ? 1 : 0.92 + 0.14 * bell;
        const targetArtY = reduced ? 0 : signed * -22;
        const targetWmY = reduced ? 0 : signed * 18;
        const targetOp = reduced ? 1 : 0.72 + 0.28 * bell;

        st.scale += (targetScale - st.scale) * smooth;
        st.artScale += (targetArtScale - st.artScale) * smooth;
        st.artY += (targetArtY - st.artY) * smooth;
        st.wmY += (targetWmY - st.wmY) * smooth;
        st.opacity += (targetOp - st.opacity) * smooth;
        st.curHoverX += (st.hoverX - st.curHoverX) * smooth;
        st.curHoverY += (st.hoverY - st.curHoverY) * smooth;

        const scStr = st.scale.toFixed(4);
        const opStr = st.opacity.toFixed(3);
        const axStr = st.curHoverX.toFixed(1);
        const ayStr = (st.artY + st.curHoverY).toFixed(1);
        const asStr = st.artScale.toFixed(4);
        const wmStr = st.wmY.toFixed(1);
        nextKey += `${scStr},${opStr},${axStr},${ayStr},${asStr},${wmStr}|`;

        if (st._lastCardT !== scStr) {
          st.card.style.transform = `translate3d(0, 0, 0) scale(${scStr})`;
          st._lastCardT = scStr;
        }
        if (st._lastOp !== opStr) {
          st.card.style.opacity = opStr;
          st._lastOp = opStr;
        }
        if (st.art) {
          const artT = `translate3d(${axStr}px, ${ayStr}px, 0) scale(${asStr})`;
          if (st._lastArtT !== artT) {
            st.art.style.transform = artT;
            st._lastArtT = artT;
          }
        }
        if (st.watermark && st._lastWmT !== wmStr) {
          st.watermark.style.transform = `translate3d(0, ${wmStr}px, 0)`;
          st._lastWmT = wmStr;
        }
      }

      if (nextKey === lastStateKey && now >= manualLockUntil) return;
      lastStateKey = nextKey;

      if (now >= manualLockUntil && rootRect.bottom >= 120 && rootRect.top <= vh - 120) {
        if (bestId && bestId !== activeVersion) {
          activeVersion = bestId;
          updateUI();
        }
      }
    }

    gsap.ticker.add(tickBuyCards);
    tickBuyCards();
  }

  releaseCards.forEach((card) => {
    const select = (e) => {
      if (e && e.target && e.target.closest('button')) return;
      activeVersion = card.getAttribute('data-release-card');
      updateUI();
    };
    card.addEventListener('click', select);
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        select(e);
      }
    });
  });

  formatBtns.forEach((btn, idx) => {
    btn.addEventListener('click', () => {
      activeFormat = btn.getAttribute('data-format-btn');
      updateUI();
    });

    btn.addEventListener('keydown', (e) => {
      let nextIdx = -1;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') nextIdx = (idx + 1) % formatBtns.length;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') nextIdx = (idx - 1 + formatBtns.length) % formatBtns.length;
      if (nextIdx >= 0) {
        e.preventDefault();
        formatBtns[nextIdx].focus();
        activeFormat = formatBtns[nextIdx].getAttribute('data-format-btn');
        updateUI();
      }
    });
  });

  // One-click copy SHA-256
  if (copyBtn) {
    let copyTimer = null;
    copyBtn.addEventListener('click', () => {
      const rel = RELEASES[activeVersion] || RELEASES['v0.3.0'];
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(rel.shaFull).catch(() => {});
      }
      copyBtn.textContent = 'Disalin';
      copyBtn.classList.add('is-copied');
      clearTimeout(copyTimer);
      copyTimer = setTimeout(() => {
        copyBtn.textContent = 'Salin';
        copyBtn.classList.remove('is-copied');
      }, 1600);
    });
  }

  updateUI();

  // One-open accordion
  const accordion = root.querySelector('[data-accordion]');
  if (accordion) {
    const triggers = Array.from(accordion.querySelectorAll('.accordion__trigger'));

    function setOpen(targetTrigger, open) {
      const panel = document.getElementById(targetTrigger.getAttribute('aria-controls'));
      targetTrigger.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (!panel) return;
      panel.style.height = open ? `${panel.scrollHeight}px` : '0px';
    }

    triggers.forEach((trigger) => {
      trigger.addEventListener('click', () => {
        const willOpen = trigger.getAttribute('aria-expanded') !== 'true';
        triggers.forEach((t) => setOpen(t, false));
        if (willOpen) setOpen(trigger, true);
        setTimeout(() => scroll.refresh(), 440);
      });
    });
  }
}
