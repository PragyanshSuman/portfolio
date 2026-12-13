const playBtn = document.getElementById('play-btn');
const audioEl = document.getElementById('audio-source');
const trackInfo = document.querySelector('.track-info p');
const root = document.documentElement;
const customCursor = document.getElementById('custom-cursor');
const customCursorTrail = document.getElementById('custom-cursor-trail');
const marquee = document.getElementById('marquee');
const freqCanvas = document.getElementById('freq-canvas');
const footer = document.querySelector('footer');
const globalBeatsCanvas = document.getElementById('global-beats-canvas');
const globalBeatsCtx = globalBeatsCanvas ? globalBeatsCanvas.getContext('2d') : null;

let audioCtx = null;
let analyser = null;
let dataArray = null;
let isPlaying = false;

// Custom Cursor Logic
window.addEventListener('mousemove', (e) => {
    if(customCursor) {
        customCursor.style.left = e.clientX + 'px';
        customCursor.style.top = e.clientY + 'px';
    }
    if(customCursorTrail) {
        // Small delay for trail effect is handled by CSS transition
        customCursorTrail.style.left = e.clientX + 'px';
        customCursorTrail.style.top = e.clientY + 'px';
    }
});

// Hover states for cursor (delegated, so cards rendered later are covered too)
document.addEventListener('mouseover', (e) => {
    if (customCursor) customCursor.classList.toggle('hover', !!e.target.closest('a, button, .project-card'));
});

// Basic Audio setup
function initAudio() {
    if (audioCtx) return;
    
    // Create audio context
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    analyser = audioCtx.createAnalyser();
    
    // Configure analyser
    analyser.fftSize = 512;
    analyser.smoothingTimeConstant = 0.85;
    
    const source = audioCtx.createMediaElementSource(audioEl);
    source.connect(analyser);
    analyser.connect(audioCtx.destination);
    
    dataArray = new Uint8Array(analyser.frequencyBinCount);
}

playBtn.addEventListener('click', () => {
    if (!audioCtx) {
        initAudio();
    }
    
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
    
    if (isPlaying) {
        audioEl.pause();
        playBtn.innerHTML = '<span class="icon">▶</span> START EXPERIENCE';
        isPlaying = false;
        trackInfo.textContent = 'PAUSED';
    } else {
        audioEl.play().then(() => {
            playBtn.innerHTML = '<span class="icon">⏸</span> PAUSE EXPERIENCE';
            isPlaying = true;
            trackInfo.textContent = 'NOW PLAYING: PAPER SKIES (ORIGINAL)';
        }).catch(err => {
            console.error("Audio playback failed", err);
            trackInfo.textContent = 'ERROR PLAYING AUDIO';
        });
    }
});

// Beat detection variables
let hitStrength = 0;
let lastHitTime = 0;

function getAverage(arr, start, end) {
    let sum = 0;
    for (let i = start; i < end; i++) sum += arr[i];
    return sum / (end - start);
}

function updateLoop() {
    requestAnimationFrame(updateLoop);
    
    let bassN = 0, midN = 0, trebleN = 0;

    if (isPlaying && analyser) {
        analyser.getByteFrequencyData(dataArray);
        
        // Extract bands
        const bass = getAverage(dataArray, 0, 15);
        const mid = getAverage(dataArray, 15, 60);
        const treble = getAverage(dataArray, 60, 150);
        
        // Normalize bands (0 to 1)
        bassN = bass / 255;
        midN = mid / 255;
        trebleN = treble / 255;
        
        // Beat detection logic (simple threshold)
        const now = performance.now();
        if (bassN > 0.8 && (now - lastHitTime > 250)) {
            hitStrength = 1;
            lastHitTime = now;
            
            // Trigger impact frame on extremely heavy beats
            if (bassN > 0.95) {
                const impactFrame = document.getElementById('impact-frame');
                if (impactFrame) {
                    impactFrame.classList.add('active');
                    setTimeout(() => impactFrame.classList.remove('active'), 50); // fast flash
                }
            }
        }
        
        // Draw frequency bar visualizer in footer
        drawFreqCanvas(dataArray);
        // Draw the global always-on beats (bright when music plays)
        drawGlobalBeats(dataArray);
    }
    
    // Decay hit strength
    hitStrength *= 0.88;
    if (hitStrength < 0.01) hitStrength = 0;
    
    // Always draw global beats even when idle (dim)
    if (!isPlaying) drawGlobalBeats(null);
    
    // Update CSS Variables
    root.style.setProperty('--bass', bassN.toFixed(3));
    root.style.setProperty('--mid', midN.toFixed(3));
    root.style.setProperty('--treble', trebleN.toFixed(3));
    root.style.setProperty('--hit', hitStrength.toFixed(3));
}

// Start the render loop immediately for ambient effects
requestAnimationFrame(updateLoop);

// Background Canvas Logic (Particles & Rings) removed as requested.

function resizeCanvases() {
    if (freqCanvas) {
        freqCanvas.width = freqCanvas.parentElement.offsetWidth;
        freqCanvas.height = freqCanvas.parentElement.offsetHeight;
    }
    if (globalBeatsCanvas) {
        globalBeatsCanvas.width = window.innerWidth;
        globalBeatsCanvas.height = globalBeatsCanvas.offsetHeight;
    }
}
window.addEventListener('resize', resizeCanvases);

// Frequency Bar Visualizer Logic
const freqCtx = freqCanvas ? freqCanvas.getContext('2d') : null;

function drawFreqCanvas(data) {
    if (!freqCtx || !freqCanvas) return;
    freqCtx.clearRect(0, 0, freqCanvas.width, freqCanvas.height);
    
    const barWidth = (freqCanvas.width / data.length) * 2.5;
    let barHeight;
    let x = 0;
    
    for(let i = 0; i < data.length; i++) {
        barHeight = data[i] * (freqCanvas.height / 255);
        
        // Coloring based on frequency band
        if (i < 15) {
            freqCtx.fillStyle = '#ff2a85'; // Bass
        } else if (i < 60) {
            freqCtx.fillStyle = '#00f0ff'; // Mid
        } else {
            freqCtx.fillStyle = '#ffeb00'; // Treble
        }
        
        freqCtx.fillRect(x, freqCanvas.height - barHeight, barWidth, barHeight);
        x += barWidth + 1;
    }
}

// Global always-on beats — draws every frame, uses flat idle bars when no music
function drawGlobalBeats(data) {
    if (!globalBeatsCtx || !globalBeatsCanvas) return;
    globalBeatsCtx.clearRect(0, 0, globalBeatsCanvas.width, globalBeatsCanvas.height);

    const barCount = 128;
    const barWidth = globalBeatsCanvas.width / barCount - 1;
    const h = globalBeatsCanvas.height;

    for (let i = 0; i < barCount; i++) {
        const val = data ? data[i] : 8; // Use real data or tiny idle bar
        const barHeight = (val / 255) * h;

        if (i < 15) {
            globalBeatsCtx.fillStyle = '#ff2a85';
        } else if (i < 60) {
            globalBeatsCtx.fillStyle = '#00f0ff';
        } else {
            globalBeatsCtx.fillStyle = '#ffeb00';
        }

        globalBeatsCtx.fillRect(i * (barWidth + 1), h - barHeight, barWidth, barHeight);
    }

    // Brighten when music is playing, stay subtle when idle
    if (globalBeatsCanvas) {
        globalBeatsCanvas.style.opacity = isPlaying ? '0.55' : '0.18';
    }
}

// Initial sizing
setTimeout(resizeCanvases, 100);

// ============================================================
// Selected Work: comic-panel grid + "case file" project view
// ============================================================
const workGrid = document.getElementById('work-grid');
const projectView = document.getElementById('project-view');
const closeProjectBtn = document.getElementById('close-project');
const prevBtn = document.getElementById('pv-prev');
const nextBtn = document.getElementById('pv-next');
const pv = {
    page: document.getElementById('pv-page'),
    issue: document.getElementById('pv-issue'),
    kicker: document.getElementById('pv-kicker'),
    title: document.getElementById('project-title'),
    tagline: document.getElementById('pv-tagline'),
    stage: document.getElementById('pv-stage'),
    thumbs: document.getElementById('pv-thumbs'),
    story: document.getElementById('pv-story'),
    links: document.getElementById('pv-links'),
    highlights: document.getElementById('pv-highlights'),
    stack: document.getElementById('pv-stack'),
    prevName: document.getElementById('pv-prev-name'),
    nextName: document.getElementById('pv-next-name'),
};
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const ext = (href, cls, label) => `<a class="${cls}" href="${href}" target="_blank" rel="noopener">${label}</a>`;

// Cover: a screenshot, or a drawn pop-art panel on a spinning sunburst
function artHTML(p) {
    const c = p.cover;
    if (c.img) return `<img class="cover-img" src="${c.img}" alt="${esc(c.alt)}" loading="lazy" decoding="async">`;
    const layers = c.art === 'lexileap'
        ? `<img class="art-layer" src="assets/projects/lexileap-trace.svg" alt="">
           <img class="art-tiger" src="assets/projects/lexi-tiger.webp" alt="">
           <span class="art-letter l1">A</span><span class="art-letter l2">b</span><span class="art-letter l3">C</span>`
        : `<img class="art-layer" src="assets/projects/${c.art}-art.svg" alt="">`;
    return `<div class="art art-${c.art}" role="img" aria-label="${esc(p.title)} cover illustration">${layers}<span class="art-bubble">${esc(c.bubble)}</span></div>`;
}

function cardHTML(p, i, reverse) {
    const cls = ['project-card', p.layout === 'feature' && 'is-feature', p.layout === 'wide' && 'is-wide', reverse && 'is-reverse'].filter(Boolean).join(' ');
    return `
    <article class="${cls}" data-project="${p.id}" style="--pc:${p.accent}; --d:${(i % 3) * 90}ms">
        <div class="pc-cover">
            ${artHTML(p)}
            <span class="pc-issue">#${pad(i + 1)}</span>
            ${p.live ? '<span class="pc-live">LIVE!</span>' : ''}
        </div>
        <div class="pc-body">
            <p class="pc-kicker">${esc(p.kicker)}</p>
            <h3 class="pc-title">${esc(p.title)}</h3>
            <p class="pc-tagline">${esc(p.tagline)}</p>
            ${p.layout ? `<ul class="pc-points">${p.highlights.slice(0, 3).map(([t]) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
            <ul class="pc-tags">${p.tags.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
            <div class="pc-actions">
                ${p.live ? ext(p.live, 'pc-btn is-live', 'LIVE ↗') : ''}
                ${ext(p.code, 'pc-btn', `${esc(p.codeLabel || 'CODE')} ↗`)}
                <button class="pc-btn pc-open" type="button" aria-haspopup="dialog">CASE FILE ▸</button>
            </div>
        </div>
    </article>`;
}

const moreHTML = `
    <aside class="more-card">
        <p class="more-kicker">TO BE CONTINUED…</p>
        <h3>MORE ON GITHUB</h3>
        <p>Experiments, side quests and everything in between.</p>
        ${ext(GH, 'btn more-btn', '@PragyanshSuman ↗')}
    </aside>`;

function renderWorkGrid() {
    if (!workGrid || typeof PROJECTS === 'undefined') return;
    let features = 0;
    const html = PROJECTS.map((p, i) => {
        const reverse = p.layout === 'feature' && features++ % 2 === 1;
        // The GitHub panel sits beside the last project to close out the grid
        return (i === PROJECTS.length - 1 ? moreHTML : '') + cardHTML(p, i, reverse);
    });
    workGrid.innerHTML = html.join('');

    // Panels pop in as they scroll into view
    if ('IntersectionObserver' in window && !reduceMotion) {
        const io = new IntersectionObserver((entries) => {
            entries.forEach((en) => {
                if (!en.isIntersecting) return;
                en.target.classList.replace('reveal-pending', 'revealed');
                io.unobserve(en.target);
            });
        }, { threshold: 0.12 });
        workGrid.querySelectorAll('.project-card, .more-card').forEach((el) => {
            el.classList.add('reveal-pending');
            io.observe(el);
        });
    }
}
renderWorkGrid();

workGrid && workGrid.addEventListener('click', (e) => {
    const card = e.target.closest('.project-card');
    if (!card || e.target.closest('a')) return; // external links open normally
    openProject(card.dataset.project, card);
});

let currentIndex = -1;
let zoomApplied = false;
let openTimer = null;

function renderProject(i) {
    const p = PROJECTS[i];
    const n = PROJECTS.length;
    currentIndex = i;
    projectView.style.setProperty('--pv-accent', p.accent);
    pv.issue.textContent = `ISSUE #${pad(i + 1)} / ${pad(n)}`;
    pv.kicker.textContent = p.kicker;
    pv.title.textContent = p.title;
    pv.title.setAttribute('data-text', p.title);
    pv.tagline.textContent = p.tagline;
    pv.story.textContent = p.story;

    const shots = p.gallery || [];
    if (shots.length) {
        pv.stage.innerHTML = `<img class="pv-shot" src="${shots[0].src}" alt="${esc(shots[0].alt)}">`;
        pv.thumbs.innerHTML = shots.length < 2 ? '' : shots.map((s, k) =>
            `<button class="pv-thumb${k === 0 ? ' is-active' : ''}" type="button" data-src="${s.src}" data-alt="${esc(s.alt)}" aria-label="Show ${esc(s.alt)}">
                <img src="${s.src}" alt="" loading="lazy">
            </button>`).join('');
    } else {
        pv.stage.innerHTML = artHTML(p);
        pv.thumbs.innerHTML = '';
    }

    pv.highlights.innerHTML = p.highlights.map(([t, d]) => `<li><strong>${esc(t)}</strong><span>${esc(d)}</span></li>`).join('');
    pv.stack.innerHTML = p.stack.map((s) => `<li>${esc(s)}</li>`).join('');
    pv.links.innerHTML = [
        p.live && ext(p.live, 'btn pv-link is-live', 'LIVE DEMO ↗'),
        p.extra && ext(p.extra.href, 'btn pv-link', `${esc(p.extra.label)} ↗`),
        ext(p.code, 'btn pv-link is-code', `${esc(p.codeLabel || 'VIEW CODE')} ↗`),
    ].filter(Boolean).join('');

    pv.prevName.textContent = PROJECTS[(i - 1 + n) % n].title;
    pv.nextName.textContent = PROJECTS[(i + 1) % n].title;
}

pv.thumbs.addEventListener('click', (e) => {
    const t = e.target.closest('.pv-thumb');
    if (!t) return;
    const shot = pv.stage.querySelector('.pv-shot');
    shot.src = t.dataset.src;
    shot.alt = t.dataset.alt;
    pv.thumbs.querySelectorAll('.pv-thumb').forEach((b) => b.classList.toggle('is-active', b === t));
});

// The comic "iris" opens from (and closes back into) the card's centre
function setOrigin(el) {
    const r = el ? el.getBoundingClientRect() : null;
    const visible = r && r.bottom > 0 && r.top < window.innerHeight;
    projectView.style.setProperty('--ox', visible ? `${r.left + r.width / 2}px` : '50%');
    projectView.style.setProperty('--oy', visible ? `${r.top + r.height / 2}px` : '50%');
}

function openProject(id, trigger) {
    const i = PROJECTS.findIndex((p) => p.id === id);
    if (i < 0) return;
    renderProject(i);
    setOrigin(trigger);

    // With music on, the footer visualizer swallows the screen first (the "audio beats" dive)
    let delay = 0;
    if (isPlaying && !reduceMotion) {
        footer.classList.add('transitioning');
        freqCanvas.classList.add('zoom-in');
        zoomApplied = true;
        delay = 700;
    }
    clearTimeout(openTimer);
    openTimer = setTimeout(() => {
        projectView.classList.add('active');
        projectView.setAttribute('aria-hidden', 'false');
        document.body.classList.add('pv-open');
        projectView.scrollTop = 0;
        closeProjectBtn.focus({ preventScroll: true });
    }, delay);
}

function closeProject() {
    clearTimeout(openTimer);
    if (!projectView.classList.contains('active')) return;
    const card = workGrid.querySelector(`[data-project="${PROJECTS[currentIndex].id}"]`);
    setOrigin(card);
    projectView.classList.remove('active');
    projectView.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('pv-open');
    if (card) card.querySelector('.pc-open').focus({ preventScroll: true });

    if (zoomApplied) {
        zoomApplied = false;
        setTimeout(() => {
            freqCanvas.classList.remove('zoom-in');
            setTimeout(() => footer.classList.remove('transitioning'), 1200);
        }, 300);
    }
}

function stepProject(dir) {
    const n = PROJECTS.length;
    pv.page.classList.remove('flip-next', 'flip-prev');
    void pv.page.offsetWidth; // restart the page-flip animation
    pv.page.classList.add(dir > 0 ? 'flip-next' : 'flip-prev');
    renderProject((currentIndex + dir + n) % n);
    projectView.scrollTop = 0;
}

closeProjectBtn.addEventListener('click', closeProject);
prevBtn.addEventListener('click', () => stepProject(-1));
nextBtn.addEventListener('click', () => stepProject(1));

document.addEventListener('keydown', (e) => {
    if (!projectView.classList.contains('active')) return;
    if (e.key === 'Escape') closeProject();
    else if (e.key === 'ArrowRight') stepProject(1);
    else if (e.key === 'ArrowLeft') stepProject(-1);
    else if (e.key === 'Tab') {
        // Keep keyboard focus inside the open case file
        const f = [...projectView.querySelectorAll('a[href], button')].filter((el) => el.offsetParent !== null);
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
});

/* --- Guitar transition (kept for reference, disabled per earlier request) ---
const guitarOverlay = document.getElementById('guitar-overlay');
const guitar = document.getElementById('transition-guitar');
const stringsIdle = document.getElementById('guitar-strings-idle');
const stringsActive = document.getElementById('guitar-strings-active');
Open:  guitarOverlay.classList.add('active'); guitar.classList.add('pop-in');
       +500ms swap idle→active strings; +1100ms swap back and guitar.classList.add('zoom-in');
       +1500ms projectView.classList.add('active');
Close: +300ms guitar.classList.remove('zoom-in'); +600ms remove 'pop-in' and overlay 'active'.
*/

// ============================================================
// Profile extras: typewriter role, stat count-up, copy email, nav highlight
// ============================================================
(function typewriter() {
    const el = document.getElementById('typer');
    if (!el) return;
    const phrases = [
        'AI agents that test themselves',
        'offline-first reading apps',
        'civic tech for neighbourhoods',
        'literacy apps for kids',
        'dashboards students actually use',
        'platforms that rescue food',
    ];
    if (reduceMotion) return; // keep the first phrase, static
    let p = 0, i = phrases[0].length, deleting = true;
    function tick() {
        const word = phrases[p];
        i += deleting ? -1 : 1;
        el.textContent = word.slice(0, i);
        let delay = deleting ? 28 : 55;
        if (!deleting && i === word.length) { deleting = true; delay = 2000; }
        else if (deleting && i === 0) { deleting = false; p = (p + 1) % phrases.length; delay = 300; }
        setTimeout(tick, delay);
    }
    setTimeout(tick, 2200);
})();

(function countUp() {
    const nums = document.querySelectorAll('.stat-strip [data-count]');
    if (!nums.length || reduceMotion || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
            if (!en.isIntersecting) return;
            io.unobserve(en.target);
            const el = en.target, target = +el.dataset.count, suffix = el.dataset.suffix || '';
            const t0 = performance.now(), dur = 1100;
            (function step(now) {
                const k = Math.min(1, (now - t0) / dur);
                el.textContent = Math.round(target * (1 - Math.pow(1 - k, 3))) + (k === 1 ? suffix : '');
                if (k < 1) requestAnimationFrame(step);
            })(t0);
        });
    }, { threshold: 0.6 });
    nums.forEach((n) => io.observe(n));
})();

(function copyEmail() {
    const btn = document.getElementById('copy-email');
    const hint = document.getElementById('copy-hint');
    if (!btn) return;
    btn.addEventListener('click', async () => {
        const email = btn.dataset.email;
        try {
            await navigator.clipboard.writeText(email);
            hint.textContent = 'COPIED! ✓';
            btn.classList.add('copied');
        } catch {
            window.location.href = `mailto:${email}`; // clipboard blocked: fall back to the mail app
            return;
        }
        setTimeout(() => { hint.textContent = 'CLICK TO COPY'; btn.classList.remove('copied'); }, 2000);
    });
})();

(function navHighlight() {
    const links = [...document.querySelectorAll('.nav-links a')];
    if (!links.length || !('IntersectionObserver' in window)) return;
    const byId = new Map(links.map((a) => [a.getAttribute('href').slice(1), a]));
    const io = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
            if (!en.isIntersecting) return;
            links.forEach((a) => a.classList.toggle('is-current', a === byId.get(en.target.id)));
        });
    }, { rootMargin: '-45% 0px -50% 0px' });
    byId.forEach((_, id) => { const s = document.getElementById(id); if (s) io.observe(s); });
})();
