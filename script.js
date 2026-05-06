/* ============================================
   NUSANTARA — Horizontal Scroll Engine
   Smooth scroll with background transitions
   + Vertical detail panel reveal
   ============================================ */

(function () {
    'use strict';

    // ---- DOM Elements ----
    const container = document.getElementById('horizontalContainer');
    const track = document.getElementById('scrollTrack');
    const panels = document.querySelectorAll('.panel');
    const bgLayers = document.querySelectorAll('.bg-layer');
    const progressBar = document.getElementById('scrollProgress');
    const indicatorCurrent = document.querySelector('.indicator-current');
    const dots = document.querySelectorAll('.dot');
    const navLinks = document.querySelectorAll('.nav-link');
    const detailPanels = document.querySelectorAll('.panel-detail');
    const detailHints = document.querySelectorAll('.detail-hint');

    // ---- State ----
    let currentX = 0;
    let targetX = 0;
    let currentSection = 0;
    let totalPanels = panels.length;
    let panelWidth = window.innerWidth;
    let maxScroll = (totalPanels - 1) * panelWidth;
    let touchStartX = 0;
    let touchStartY = 0;
    let isDragging = false;
    let dragStartX = 0;
    let dragStartScrollX = 0;
    let velocity = 0;
    let lastX = 0;
    let lastTime = 0;

    // Detail state
    let detailOpen = false;
    let scrollAccumulator = 0;
    const DETAIL_THRESHOLD = 80;  // Amount of scroll needed to trigger detail
    let isSnapped = true;         // Whether we're snapped to a panel

    // ---- Smooth scroll config ----
    const LERP_FACTOR = 0.08;
    const WHEEL_SPEED = 1.2;
    const TOUCH_MULTIPLIER = 1.0;
    const DECEL_RATE = 0.94;
    const MIN_VELOCITY = 0.5;

    // ---- Initialize ----
    function init() {
        updateDimensions();
        requestAnimationFrame(animate);
        bindEvents();
        updateSectionUI(0);
        panels[0].classList.add('in-view');
    }

    function updateDimensions() {
        panelWidth = window.innerWidth;
        maxScroll = (totalPanels - 1) * panelWidth;
    }

    // ---- Check if snapped to a panel ----
    function checkSnapped() {
        const nearest = Math.round(targetX / panelWidth) * panelWidth;
        isSnapped = Math.abs(targetX - nearest) < 5;
        return isSnapped;
    }

    // ---- Toggle Detail Panel ----
    function openDetail(sectionIndex) {
        if (detailOpen) return;
        detailOpen = true;
        scrollAccumulator = 0;

        const panel = panels[sectionIndex];
        const detail = panel.querySelector('.panel-detail');
        const hint = panel.querySelector('.detail-hint');

        if (detail) detail.classList.add('active');
        if (hint) hint.classList.add('hidden');
    }

    function closeDetail(sectionIndex) {
        if (!detailOpen) return;
        detailOpen = false;
        scrollAccumulator = 0;

        const panel = panels[sectionIndex];
        const detail = panel.querySelector('.panel-detail');
        const hint = panel.querySelector('.detail-hint');

        if (detail) detail.classList.remove('active');
        if (hint) hint.classList.remove('hidden');
    }

    function closeAllDetails() {
        detailOpen = false;
        scrollAccumulator = 0;
        detailPanels.forEach(d => d.classList.remove('active'));
        detailHints.forEach(h => h.classList.remove('hidden'));
    }

    // ---- Animation Loop ----
    function animate() {
        const diff = targetX - currentX;

        if (Math.abs(diff) > 0.5) {
            currentX += diff * LERP_FACTOR;
        } else {
            currentX = targetX;
        }

        track.style.transform = `translate3d(${-currentX}px, 0, 0)`;

        const progress = (currentX / maxScroll) * 100;
        progressBar.style.width = `${Math.min(100, Math.max(0, progress))}%`;

        const newSection = Math.round(currentX / panelWidth);
        if (newSection !== currentSection && newSection >= 0 && newSection < totalPanels) {
            // Section changed — close any open detail
            closeDetail(currentSection);
            currentSection = newSection;
            updateSectionUI(currentSection);
        }

        updatePanelVisibility();
        updateParallax();

        requestAnimationFrame(animate);
    }

    // ---- Wheel Handler ----
    function onWheel(e) {
        e.preventDefault();

        const deltaY = e.deltaY;
        const deltaX = e.deltaX;

        // If detail is open, only listen for scroll up to close it
        if (detailOpen) {
            if (deltaY < -20) {
                closeDetail(currentSection);
            }
            return;
        }

        // Check if snapped
        if (checkSnapped()) {
            // Accumulate vertical scroll to potentially open detail
            if (deltaY > 0) {
                // Scrolling down
                scrollAccumulator += deltaY;
                if (scrollAccumulator > DETAIL_THRESHOLD) {
                    openDetail(currentSection);
                    return;
                }
            } else {
                // Scrolling up — reset accumulator, allow horizontal
                scrollAccumulator = 0;
            }
        } else {
            scrollAccumulator = 0;
        }

        // Horizontal scroll (use deltaY for horizontal movement)
        const delta = Math.abs(deltaX) > Math.abs(deltaY) ? deltaX : deltaY;
        targetX += delta * WHEEL_SPEED;
        targetX = Math.max(0, Math.min(maxScroll, targetX));
    }

    // ---- Touch Handlers ----
    function onTouchStart(e) {
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
        isDragging = true;
        dragStartX = e.touches[0].clientX;
        dragStartScrollX = targetX;
        velocity = 0;
        lastX = dragStartX;
        lastTime = Date.now();
    }

    function onTouchMove(e) {
        if (!isDragging) return;

        const currentTouchX = e.touches[0].clientX;
        const currentTouchY = e.touches[0].clientY;
        const diffX = Math.abs(currentTouchX - touchStartX);
        const diffY = currentTouchY - touchStartY; // signed

        // If detail is open
        if (detailOpen) {
            // Swipe up (positive diffY means finger moved down = scroll up)
            if (diffY > 60) {
                closeDetail(currentSection);
            }
            e.preventDefault();
            return;
        }

        // Detect vertical swipe down to open detail
        if (checkSnapped() && diffY < -60 && Math.abs(diffY) > diffX) {
            openDetail(currentSection);
            e.preventDefault();
            return;
        }

        // Only handle horizontal swipes
        if (diffX > Math.abs(diffY)) {
            e.preventDefault();
        }

        const deltaX = dragStartX - currentTouchX;
        targetX = dragStartScrollX + deltaX * TOUCH_MULTIPLIER;
        targetX = Math.max(-panelWidth * 0.15, Math.min(maxScroll + panelWidth * 0.15, targetX));

        const now = Date.now();
        const dt = now - lastTime;
        if (dt > 0) {
            velocity = (lastX - currentTouchX) / dt * 16;
        }
        lastX = currentTouchX;
        lastTime = now;
    }

    function onTouchEnd() {
        isDragging = false;

        if (detailOpen) return;

        if (Math.abs(velocity) > MIN_VELOCITY) {
            applyMomentum();
        } else {
            snapToNearest();
        }
    }

    function applyMomentum() {
        function step() {
            if (Math.abs(velocity) < MIN_VELOCITY || isDragging) {
                snapToNearest();
                return;
            }

            targetX += velocity;
            targetX = Math.max(0, Math.min(maxScroll, targetX));
            velocity *= DECEL_RATE;

            requestAnimationFrame(step);
        }
        step();
    }

    function snapToNearest() {
        const nearest = Math.round(targetX / panelWidth) * panelWidth;
        targetX = Math.max(0, Math.min(maxScroll, nearest));
    }

    // ---- Mouse Drag ----
    function onMouseDown(e) {
        if (e.target.closest('a, button, .meta-arrow, .closing-arrow')) return;
        if (detailOpen) return;

        isDragging = true;
        dragStartX = e.clientX;
        dragStartScrollX = targetX;
        velocity = 0;
        lastX = e.clientX;
        lastTime = Date.now();
        document.body.style.cursor = 'grabbing';
        e.preventDefault();
    }

    function onMouseMove(e) {
        if (!isDragging) return;

        const deltaX = dragStartX - e.clientX;
        targetX = dragStartScrollX + deltaX;
        targetX = Math.max(-panelWidth * 0.1, Math.min(maxScroll + panelWidth * 0.1, targetX));

        const now = Date.now();
        const dt = now - lastTime;
        if (dt > 0) {
            velocity = (lastX - e.clientX) / dt * 16;
        }
        lastX = e.clientX;
        lastTime = now;
    }

    function onMouseUp() {
        if (!isDragging) return;
        isDragging = false;
        document.body.style.cursor = '';

        if (Math.abs(velocity) > MIN_VELOCITY) {
            applyMomentum();
        } else {
            snapToNearest();
        }
    }

    // ---- Keyboard ----
    function onKeyDown(e) {
        if (detailOpen) {
            if (e.key === 'Escape' || e.key === 'ArrowUp') {
                e.preventDefault();
                closeDetail(currentSection);
            }
            return;
        }

        if (e.key === 'ArrowRight') {
            e.preventDefault();
            goToSection(Math.min(currentSection + 1, totalPanels - 1));
        } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            goToSection(Math.max(currentSection - 1, 0));
        } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            openDetail(currentSection);
        }
    }

    // ---- Navigate to Section ----
    function goToSection(index) {
        closeAllDetails();
        targetX = index * panelWidth;
        targetX = Math.max(0, Math.min(maxScroll, targetX));
    }

    // ---- Update UI based on current section ----
    function updateSectionUI(index) {
        bgLayers.forEach((layer, i) => {
            layer.setAttribute('data-active', i === index ? 'true' : 'false');
        });

        indicatorCurrent.textContent = String(index + 1).padStart(2, '0');

        dots.forEach((dot, i) => {
            dot.classList.toggle('active', i === index);
        });
    }

    // ---- Panel visibility for animations ----
    function updatePanelVisibility() {
        panels.forEach((panel, index) => {
            const panelLeft = index * panelWidth;
            const panelCenter = panelLeft + panelWidth / 2;
            const viewCenter = currentX + panelWidth / 2;
            const distance = Math.abs(panelCenter - viewCenter);

            if (distance < panelWidth * 0.7) {
                panel.classList.add('in-view');
            } else {
                panel.classList.remove('in-view');
            }
        });
    }

    // ---- Parallax on image cards ----
    function updateParallax() {
        panels.forEach((panel, index) => {
            const panelLeft = index * panelWidth;
            const offset = currentX - panelLeft;
            const ratio = offset / panelWidth;

            const cards = panel.querySelectorAll('.panel-image-card');
            cards.forEach(card => {
                const parallaxX = ratio * -40;
                const parallaxY = ratio * 15;
                card.style.setProperty('--parallax-x', `${parallaxX}px`);
                card.style.setProperty('--parallax-y', `${parallaxY}px`);
            });
        });
    }

    // ---- Bind Events ----
    function bindEvents() {
        container.addEventListener('wheel', onWheel, { passive: false });

        container.addEventListener('touchstart', onTouchStart, { passive: true });
        container.addEventListener('touchmove', onTouchMove, { passive: false });
        container.addEventListener('touchend', onTouchEnd, { passive: true });

        container.addEventListener('mousedown', onMouseDown);
        window.addEventListener('mousemove', onMouseMove);
        window.addEventListener('mouseup', onMouseUp);

        window.addEventListener('keydown', onKeyDown);

        window.addEventListener('resize', () => {
            updateDimensions();
            targetX = currentSection * panelWidth;
            currentX = targetX;
        });

        dots.forEach(dot => {
            dot.addEventListener('click', () => {
                const index = parseInt(dot.getAttribute('data-index'));
                goToSection(index);
            });
        });

        navLinks.forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const index = parseInt(link.getAttribute('data-section'));
                goToSection(index);
                navLinks.forEach(l => l.classList.remove('active'));
                link.classList.add('active');
            });
        });

        const scrollHint = document.getElementById('scrollHint');
        if (scrollHint) {
            scrollHint.addEventListener('click', () => goToSection(1));
            scrollHint.style.cursor = 'pointer';
        }

        // Click on detail hint to open detail
        detailHints.forEach((hint, i) => {
            hint.style.cursor = 'pointer';
            hint.addEventListener('click', () => {
                if (checkSnapped() && currentSection === i) {
                    openDetail(i);
                }
            });
        });
    }

    // ---- Start ----
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();
