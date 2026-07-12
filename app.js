/**
 * MediScanAI Presentation — app.js
 * Navigation, animations GSAP, mode présentateur, interactions tactiles
 */

(function () {
  'use strict';

  // ─── Configuration ───────────────────────────────────────────
  const TOTAL_SLIDES = 18;
  const AUTO_ANIMATE_DELAY = 1000; // ms après entrée slide
  const SWIPE_THRESHOLD = 50;

  // Notes présentateur par slide
  const PRESENTER_NOTES = {
    1: 'Introduire MediScanAI v2.0 — système d\'aide au diagnostic de fractures cervicales. Mentionner le contexte PFE/recherche clinique.',
    2: 'Insister sur l\'enjeu neurologique. Rappeler l\'avertissement : outil d\'aide à la décision, validation médicale obligatoire.',
    3: 'Vue d\'ensemble du flux : DICOM → 3 modèles IA → visualisation → rapport PDF. Stack technique full-stack.',
    4: 'Architecture client-serveur : React communique avec FastAPI. Les modèles PyTorch tournent côté backend.',
    5: 'Couches backend : routes → services → modèles → cache SQLite. DicomService orchestre le parsing DICOM.',
    6: 'Frontend synchronisé via Zustand : viewer 2D Cornerstone + viewer 3D Three.js + panel scores.',
    7: 'Pipeline complet d\'orchestration — montrer l\'ordre séquentiel des 3 modèles.',
    8: 'Modèle 1 : DenseNet-121 2.5D, recall 99.5% au seuil 0.15. Seuils cliniques normal/incertain/élevé.',
    9: 'Modèle 2 : Faster R-CNN pour localisation. Seuil 0.50, NMS 0.30, max 3 détections.',
    10: 'Modèle 3 : classification C1–C7, accuracy 95.07%. Format 2.5D identique au modèle 1.',
    11: 'Communication séquentielle : M1 filtre → M2 localise → M3 identifie la vertèbre.',
    12: 'Grad-CAM sur features.norm5 pour interprétabilité clinique.',
    13: 'Reconstruction 3D indépendante de l\'IA : Marching Cubes, seuil 200 HU, cache v11_final.',
    14: 'Viewer 3D Three.js : matériau os ivoire, labels C1–C7, colorisation risque.',
    15: 'Données d\'entrée DICOM : parsing pydicom, conversion HU, volume 3D trié par Z.',
    16: 'Sorties : JSON scores, PNG Grad-CAM, mesh JSON, PDF ReportLab, stats SQLite.',
    17: 'Métriques clés : Recall 99.5%, Accuracy 95.07%. 7 modules applicatifs livrés.',
    18: 'Perspectives : validation multi-centres, intégration PACS. Remerciements et questions.'
  };

  // ─── État ────────────────────────────────────────────────────
  let currentSlide = 1;
  let isTransitioning = false;
  let presenterMode = false;
  let timerInterval = null;
  let timerSeconds = 0;
  let touchStartX = 0;

  // ─── Éléments DOM ────────────────────────────────────────────
  const slides = document.querySelectorAll('.slide');
  const btnPrev = document.getElementById('btn-prev');
  const btnNext = document.getElementById('btn-next');
  const btnFullscreen = document.getElementById('btn-fullscreen');
  const btnPresenter = document.getElementById('btn-presenter');
  const navDots = document.getElementById('nav-dots');
  const navProgress = document.getElementById('nav-progress');
  const currentSlideEl = document.getElementById('currentSlide');
  const totalSlidesEl = document.getElementById('totalSlides');
  const presenterNotes = document.getElementById('presenter-notes');
  const notesContent = document.getElementById('notes-content');
  const presenterTimer = document.getElementById('presenter-timer');

  // ─── Initialisation ──────────────────────────────────────────
  function init() {
    totalSlidesEl.textContent = TOTAL_SLIDES;
    createNavDots();
    updateUI();
    bindEvents();
    revealSlideItems(slides[0]);
    scheduleAutoAnimate(currentSlide);
  }

  /** Crée les dots de navigation */
  function createNavDots() {
    navDots.innerHTML = '';
    for (let i = 1; i <= TOTAL_SLIDES; i++) {
      const dot = document.createElement('button');
      dot.className = 'nav-dot' + (i === 1 ? ' active' : '');
      dot.setAttribute('aria-label', `Slide ${i}`);
      dot.dataset.slide = i;
      dot.addEventListener('click', () => goToSlide(i));
      navDots.appendChild(dot);
    }
  }

  /** Met à jour l'interface (compteurs, boutons) */
  function updateUI() {
    currentSlideEl.textContent = currentSlide;
    navProgress.textContent = `${currentSlide} / ${TOTAL_SLIDES}`;
    btnPrev.disabled = currentSlide === 1;
    btnNext.disabled = currentSlide === TOTAL_SLIDES;

    document.querySelectorAll('.nav-dot').forEach((dot, i) => {
      dot.classList.toggle('active', i + 1 === currentSlide);
    });

    if (presenterMode) {
      notesContent.textContent = PRESENTER_NOTES[currentSlide] || '';
    }
  }

  /** Navigation vers une slide */
  function goToSlide(n) {
    if (isTransitioning || n < 1 || n > TOTAL_SLIDES || n === currentSlide) return;

    isTransitioning = true;
    const direction = n > currentSlide ? 1 : -1;
    const prevSlide = slides[currentSlide - 1];
    const nextSlide = slides[n - 1];

    // Sortie slide courante
    prevSlide.classList.remove('active');
    if (direction > 0) prevSlide.classList.add('exit-left');

    // Reset anim-items de la slide précédente
    resetSlideAnimations(prevSlide);

    setTimeout(() => {
      prevSlide.classList.remove('exit-left');
      nextSlide.classList.add('active');
      currentSlide = n;
      updateUI();
      revealSlideItems(nextSlide);
      scheduleAutoAnimate(n);
      isTransitioning = false;
    }, 300);
  }

  function nextSlide() { goToSlide(currentSlide + 1); }
  function prevSlide() { goToSlide(currentSlide - 1); }

  /** Révèle les éléments avec stagger GSAP */
  function revealSlideItems(slideEl) {
    const items = slideEl.querySelectorAll('.anim-item');
    gsap.fromTo(items,
      { opacity: 0, y: 20 },
      {
        opacity: 1,
        y: 0,
        duration: 0.5,
        stagger: 0.08,
        ease: 'power2.out',
        onComplete: () => items.forEach(el => el.classList.add('revealed'))
      }
    );
  }

  /** Reset animations d'une slide */
  function resetSlideAnimations(slideEl) {
    slideEl.querySelectorAll('.anim-item').forEach(el => {
      el.classList.remove('revealed');
      gsap.set(el, { opacity: 0, y: 20 });
    });
    // Reset classes d'animation
    slideEl.querySelectorAll('.lit, .active, .animated, .visible').forEach(el => {
      el.classList.remove('lit', 'active', 'animated', 'visible');
    });
  }

  /** Planifie l'animation auto après délai */
  function scheduleAutoAnimate(slideNum) {
    clearTimeout(window._autoAnimTimer);
    window._autoAnimTimer = setTimeout(() => {
      const slide = slides[slideNum - 1];
      const btn = slide.querySelector('.btn-animate');
      if (btn) {
        const animType = btn.dataset.animate;
        runAnimation(animType, slide);
      }
    }, AUTO_ANIMATE_DELAY);
  }

  // ─── Animations par slide ────────────────────────────────────

  /** Point d'entrée des animations */
  function runAnimation(type, slideEl) {
    if (!type) return;
    const animators = {
      'stats': animateStats,
      'pipeline-overview': animatePipelineOverview,
      'arch-flow': animateArchFlow,
      'backend-layers': animateBackendLayers,
      'frontend-sync': animateFrontendSync,
      'ia-pipeline': animateIAPipeline,
      'model1': animateModel1,
      'model2': animateModel2,
      'model3': animateModel3,
      'inter-model': animateInterModel,
      'gradcam': animateGradCAM,
      'marching': animateMarching,
      'viewer3d': animateViewer3D,
      'input-table': () => animateTable(slideEl, '#input-table'),
      'output-table': () => animateTable(slideEl, '#output-table'),
      'results': animateResults
    };

    const fn = animators[type];
    if (fn) fn(slideEl);
  }

  /** Compteurs animés (slide 2) */
  function animateStats(slideEl) {
    slideEl.querySelectorAll('.stat-number[data-count]').forEach(el => {
      const target = parseInt(el.dataset.count, 10);
      gsap.to({ val: 0 }, {
        val: target,
        duration: 1.5,
        ease: 'power2.out',
        onUpdate: function () {
          el.textContent = Math.round(this.targets()[0].val);
        }
      });
    });
  }

  /** Pipeline overview séquentiel (slide 3) */
  function animatePipelineOverview(slideEl) {
    const steps = slideEl.querySelectorAll('.pipeline-step');
    const tl = gsap.timeline();
    steps.forEach((step, i) => {
      tl.to(step, {
        scale: 1.05,
        duration: 0.3,
        onStart: () => step.classList.add('active'),
        onComplete: () => {
          if (i < steps.length - 1) step.classList.remove('active');
        }
      }, i * 0.4);
    });
    tl.to(steps[steps.length - 1], { scale: 1, duration: 0.2 });
  }

  /** Flux de données architecture (slide 4) */
  function animateArchFlow(slideEl) {
    const blocks = ['arch-frontend', 'arch-api', 'arch-data'];
    const particles = slideEl.querySelectorAll('.data-particle');
    const tl = gsap.timeline();

    blocks.forEach((id, i) => {
      const block = slideEl.querySelector('#' + id);
      tl.to(block, {
        duration: 0.4,
        onStart: () => block.classList.add('lit'),
        onComplete: () => { if (i < blocks.length - 1) block.classList.remove('lit'); }
      }, i * 0.8);

      if (particles[i]) {
        const startY = i === 0 ? 5 : 30;
        const endY = i === 0 ? 25 : 55;
        tl.fromTo(particles[i],
          { attr: { cy: startY }, opacity: 0 },
          { attr: { cy: endY }, opacity: 1, duration: 0.6, ease: 'power1.inOut' },
          i * 0.8
        );
        tl.to(particles[i], { opacity: 0, duration: 0.2 }, i * 0.8 + 0.6);
      }
    });

    tl.to(slideEl.querySelector('#arch-data'), { onComplete: () => {} }); // garde dernier block lit
  }

  /** Couches backend séquentielles (slide 5) */
  function animateBackendLayers(slideEl) {
    const layers = slideEl.querySelectorAll('.layer-block');
    const tl = gsap.timeline();
    layers.forEach((layer, i) => {
      tl.to(layer, {
        duration: 0.5,
        onStart: () => layer.classList.add('lit'),
        onComplete: () => { if (i < layers.length - 1) layer.classList.remove('lit'); }
      }, i * 0.5);
    });
  }

  /** Sync frontend (slide 6) */
  function animateFrontendSync(slideEl) {
    const panels = slideEl.querySelectorAll('.sync-panel');
    const bars = slideEl.querySelectorAll('.mini-bar');
    const tl = gsap.timeline();

    panels.forEach((panel, i) => {
      tl.to(panel, {
        duration: 0.4,
        onStart: () => panel.classList.add('lit'),
        onComplete: () => panel.classList.remove('lit')
      }, i * 0.6);
    });

    tl.to(bars, {
      scaleY: 1,
      duration: 0.6,
      stagger: 0.1,
      ease: 'elastic.out(1, 0.5)',
      transformOrigin: 'bottom'
    }, 1.2);
  }

  /** Pipeline IA vertical (slide 7) */
  function animateIAPipeline(slideEl) {
    const steps = slideEl.querySelectorAll('.ia-step');
    const tl = gsap.timeline();
    steps.forEach((step, i) => {
      tl.to(step, {
        duration: 0.35,
        onStart: () => step.classList.add('lit'),
        onComplete: () => { if (i < steps.length - 1) step.classList.remove('lit'); }
      }, i * 0.35);
    });
  }

  /** Modèle 1 — coupes + jauge (slide 8) */
  function animateModel1(slideEl) {
    const slices = slideEl.querySelectorAll('.slice-thumb');
    const marker = slideEl.querySelector('.gauge-marker');
    const gaugeVal = slideEl.querySelector('#gauge-value');
    const countUp = slideEl.querySelector('.count-up[data-target="99.5"]');

    // Coupes qui glissent
    gsap.to(slices, {
      opacity: 1,
      y: 0,
      duration: 0.4,
      stagger: 0.1,
      ease: 'power2.out'
    });

    // Jauge vers 0.72 (élevé)
    gsap.to(marker, {
      left: '72%',
      duration: 1.2,
      ease: 'power2.inOut',
      delay: 0.5
    });

    gsap.to({ val: 0 }, {
      val: 0.72,
      duration: 1.2,
      delay: 0.5,
      ease: 'power2.inOut',
      onUpdate: function () {
        gaugeVal.textContent = this.targets()[0].val.toFixed(2);
      }
    });

    animateCountUp(countUp, 99.5, 1.5, 0.8);
    drawMiniNetwork(slideEl);
  }

  /** Dessine un mini réseau de neurones stylisé */
  function drawMiniNetwork(slideEl) {
    const svg = slideEl.querySelector('.nn-svg');
    if (!svg) return;

    const inputLayer = svg.querySelector('.input-layer');
    const hiddenLayer = svg.querySelector('.hidden-layer');
    const outputLayer = svg.querySelector('.output-layer');

    [inputLayer, hiddenLayer, outputLayer].forEach(g => g.innerHTML = '');

    const layers = [
      { g: inputLayer, x: 20, count: 4 },
      { g: hiddenLayer, x: 100, count: 5 },
      { g: outputLayer, x: 180, count: 1 }
    ];

    const nodes = [];
    layers.forEach(layer => {
      for (let i = 0; i < layer.count; i++) {
        const y = 15 + i * (50 / Math.max(layer.count - 1, 1));
        const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        circle.setAttribute('cx', layer.x);
        circle.setAttribute('cy', y);
        circle.setAttribute('r', 4);
        circle.setAttribute('fill', '#1e2d4a');
        circle.setAttribute('stroke', '#00d4ff');
        circle.setAttribute('stroke-width', '1');
        layer.g.appendChild(circle);
        nodes.push({ x: layer.x, y, el: circle });
      }
    });

    // Connexions
    layers[0].g.parentNode.querySelectorAll('line').forEach(l => l.remove());
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 5; j++) {
        const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        line.setAttribute('x1', 20);
        line.setAttribute('y1', 15 + i * 16.67);
        line.setAttribute('x2', 100);
        line.setAttribute('y2', 15 + j * 12.5);
        line.setAttribute('stroke', '#1e2d4a');
        line.setAttribute('stroke-width', '0.5');
        svg.insertBefore(line, inputLayer);
      }
    }

    // Signal qui traverse
    gsap.to(svg.querySelectorAll('circle'), {
      attr: { fill: '#00d4ff' },
      duration: 0.2,
      stagger: { each: 0.08, from: 'start' },
      repeat: 1,
      yoyo: true,
      delay: 0.8
    });
  }

  /** Modèle 2 — bounding box RCNN (slide 9) */
  function animateModel2(slideEl) {
    const bbox = slideEl.querySelector('#detection-box');
    const tl = gsap.timeline();

    tl.fromTo(bbox,
      { opacity: 0, scale: 0.5, transformOrigin: 'center' },
      { opacity: 1, scale: 1, duration: 0.6, ease: 'back.out(1.7)' }
    );

    // Dessin progressif des bords
    tl.fromTo(bbox,
      { borderWidth: 0 },
      { borderWidth: 2, duration: 0.4 },
      0
    );

    // Handles qui apparaissent
    tl.fromTo(slideEl.querySelectorAll('.bbox-handle'),
      { scale: 0, opacity: 0 },
      { scale: 1, opacity: 1, duration: 0.2, stagger: 0.05, ease: 'back.out(2)' },
      0.4
    );
  }

  /** Modèle 3 — softmax bars + vertèbre pulse (slide 10) */
  function animateModel3(slideEl) {
    const bars = slideEl.querySelectorAll('.softmax-bar');
    const vertebrae = slideEl.querySelectorAll('.vertebra');
    const countUp = slideEl.querySelector('.count-up[data-target="95.07"]');

    bars.forEach((bar, i) => {
      setTimeout(() => bar.classList.add('animated'), i * 80);
    });

    vertebrae.forEach(v => v.classList.remove('active'));
    const c5 = slideEl.querySelector('.vertebra[data-v="C5"]');
    setTimeout(() => c5.classList.add('active'), 600);

    animateCountUp(countUp, 95.07, 1.5, 0.5);
  }

  /** Communication inter-modèles (slide 11) */
  function animateInterModel(slideEl) {
    const blocks = slideEl.querySelectorAll('.im-block');
    const flows = slideEl.querySelectorAll('.im-flow');
    const tl = gsap.timeline();

    blocks.forEach((block, i) => {
      tl.to(block, {
        duration: 0.6,
        onStart: () => block.classList.add('lit'),
        onComplete: () => { if (i < blocks.length - 1) block.classList.remove('lit'); }
      }, i * 1.0);

      if (flows[i]) {
        tl.to(flows[i], {
          duration: 0.3,
          onStart: () => flows[i].classList.add('lit'),
          onComplete: () => flows[i].classList.remove('lit')
        }, i * 1.0 + 0.6);
      }
    });
  }

  /** Grad-CAM heatmap (slide 12) */
  function animateGradCAM(slideEl) {
    const overlay = slideEl.querySelector('#gradcam-overlay');
    gsap.fromTo(overlay,
      { opacity: 0, scale: 0.3, transformOrigin: '45% 50%' },
      {
        opacity: 1,
        scale: 1,
        duration: 1.2,
        ease: 'power2.out'
      }
    );

    // Pulse radial
    gsap.to(overlay, {
      opacity: 0.7,
      duration: 0.8,
      repeat: 2,
      yoyo: true,
      ease: 'sine.inOut',
      delay: 1.2
    });
  }

  /** Marching Cubes morphing (slide 13) */
  function animateMarching(slideEl) {
    const stages = slideEl.querySelectorAll('.morph-stage');
    const tl = gsap.timeline();

    stages.forEach((stage, i) => {
      tl.to(stage, {
        duration: 0.5,
        onStart: () => stage.classList.add('lit'),
        onComplete: () => { if (i < stages.length - 1) stage.classList.remove('lit'); }
      }, i * 0.7);
    });
  }

  /** Viewer 3D rotation (slide 14) */
  function animateViewer3D(slideEl) {
    const svg = slideEl.querySelector('.spine-3d-svg');
    if (!svg) return;

    gsap.fromTo(svg,
      { rotation: 0, transformOrigin: '50% 50%' },
      {
        rotation: 8,
        duration: 2.5,
        ease: 'sine.inOut',
        yoyo: true,
        repeat: 1
      }
    );
  }

  /** Tableau stagger (slides 15-16) */
  function animateTable(slideEl, selector) {
    const rows = slideEl.querySelectorAll(selector + ' .table-row');
    rows.forEach((row, i) => {
      setTimeout(() => row.classList.add('visible'), i * 150);
    });
  }

  /** Résultats count-up (slide 17) */
  function animateResults(slideEl) {
    const cards = slideEl.querySelectorAll('.result-card');
    cards.forEach((card, i) => {
      setTimeout(() => card.classList.add('lit'), i * 200);
    });

    slideEl.querySelectorAll('.count-up').forEach(el => {
      const target = parseFloat(el.dataset.target);
      animateCountUp(el, target, 1.8, 0.3);
    });
  }

  /** Utilitaire count-up animé */
  function animateCountUp(el, target, duration, delay) {
    if (!el) return;
    gsap.to({ val: 0 }, {
      val: target,
      duration: duration,
      delay: delay || 0,
      ease: 'power2.out',
      onUpdate: function () {
        const v = this.targets()[0].val;
        el.textContent = Number.isInteger(target) ? Math.round(v) : v.toFixed(2);
      }
    });
  }

  // ─── Mode présentateur ───────────────────────────────────────

  function togglePresenterMode() {
    presenterMode = !presenterMode;
    document.body.classList.toggle('presenter-mode', presenterMode);
    presenterNotes.classList.toggle('hidden', !presenterMode);
    presenterTimer.classList.toggle('hidden', !presenterMode);

    if (presenterMode) {
      notesContent.textContent = PRESENTER_NOTES[currentSlide] || '';
      startTimer();
    } else {
      stopTimer();
    }
  }

  function startTimer() {
    timerSeconds = 0;
    updateTimerDisplay();
    timerInterval = setInterval(() => {
      timerSeconds++;
      updateTimerDisplay();
    }, 1000);
  }

  function stopTimer() {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
  }

  function updateTimerDisplay() {
    const m = Math.floor(timerSeconds / 60).toString().padStart(2, '0');
    const s = (timerSeconds % 60).toString().padStart(2, '0');
    presenterTimer.textContent = `${m}:${s}`;
  }

  // ─── Plein écran ─────────────────────────────────────────────

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen();
    }
  }

  // ─── Swipe tactile ───────────────────────────────────────────

  function handleTouchStart(e) {
    touchStartX = e.changedTouches[0].screenX;
  }

  function handleTouchEnd(e) {
    const diff = touchStartX - e.changedTouches[0].screenX;
    if (Math.abs(diff) > SWIPE_THRESHOLD) {
      if (diff > 0) nextSlide();
      else prevSlide();
    }
  }

  // ─── Événements ──────────────────────────────────────────────

  function bindEvents() {
    btnPrev.addEventListener('click', prevSlide);
    btnNext.addEventListener('click', nextSlide);
    btnFullscreen.addEventListener('click', toggleFullscreen);
    btnPresenter.addEventListener('click', togglePresenterMode);

    // Boutons Animer
    document.querySelectorAll('.btn-animate').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const slide = btn.closest('.slide');
        runAnimation(btn.dataset.animate, slide);
      });
    });

    // Clavier
    document.addEventListener('keydown', (e) => {
      switch (e.key) {
        case 'ArrowRight':
        case 'ArrowDown':
        case ' ':
        case 'PageDown':
          e.preventDefault();
          nextSlide();
          break;
        case 'ArrowLeft':
        case 'ArrowUp':
        case 'PageUp':
          e.preventDefault();
          prevSlide();
          break;
        case 'Home':
          e.preventDefault();
          goToSlide(1);
          break;
        case 'End':
          e.preventDefault();
          goToSlide(TOTAL_SLIDES);
          break;
        case 'f':
        case 'F':
          e.preventDefault();
          toggleFullscreen();
          break;
        case 'Escape':
          if (document.fullscreenElement) document.exitFullscreen();
          break;
        case 'p':
        case 'P':
          e.preventDefault();
          togglePresenterMode();
          break;
      }
    });

    // Swipe mobile
    document.addEventListener('touchstart', handleTouchStart, { passive: true });
    document.addEventListener('touchend', handleTouchEnd, { passive: true });

    // Molette (optionnel, désactivé pour éviter scroll accidentel)
    // document.addEventListener('wheel', ...)
  }

  // ─── Lancement ───────────────────────────────────────────────
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
