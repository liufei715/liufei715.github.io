const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const cover = document.querySelector('.home-cover');
if (cover) {
  const poster = cover.querySelector('.cover-poster');
  const video = cover.querySelector('.cover-video');
  let inView = false;
  let unavailable = false;

  function syncCover() {
    if (motionPreference.matches || unavailable) {
      video.pause();
      cover.removeAttribute('data-cover-ready');
      return;
    }
    if (!inView || document.hidden) {
      video.pause();
      return;
    }
    if (!poster.complete) return;
    if (!video.hasAttribute('src')) video.src = video.dataset.src;
    // The poster stays visible until playback starts.
    video.play().catch(() => {});
  }

  function updatePoster() {
    cover.toggleAttribute('data-poster-error', !poster.naturalWidth);
    syncCover();
  }

  video.addEventListener('playing', () => {
    if (motionPreference.matches || unavailable) return;
    cover.setAttribute('data-cover-ready', '');
  });
  video.addEventListener('error', () => {
    unavailable = true;
    syncCover();
  });
  poster.addEventListener('load', updatePoster);
  poster.addEventListener('error', updatePoster);
  document.addEventListener('visibilitychange', syncCover);
  motionPreference.addEventListener('change', syncCover);
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting && entry.intersectionRatio >= 0.25;
    syncCover();
  }, {threshold: 0.25}).observe(cover.querySelector('.cover-frame'));
  if (poster.complete) updatePoster();
}

for (const section of document.querySelectorAll('[data-scroll-scene="wall"]')) {
  const scene = section.querySelector('.opening-inner');
  const poster = section.querySelector('.cinema-poster');
  const video = section.querySelector('.cinema-video');
  const progressBar = section.querySelector('.track i');
  const guide = section.querySelector('.wall-guide');
  const guideLabel = guide.querySelector('span');
  const leftBio = section.querySelector('.wall-bio--left');
  const rightBio = section.querySelector('.wall-bio--right');
  const singleBio = leftBio && !rightBio;
  const fps = Number(video.dataset.fps);
  const startFrame = Number(video.dataset.startFrame || 0);
  const endFrame = Number(video.dataset.endFrame ?? Infinity);

  function lastSceneFrame() {
    return Math.min(endFrame, Math.round(video.duration * fps) - 1) - startFrame;
  }

  const scrollBeats = [
    [0, 0],
    [0.11, 1.45],
    [0.19, 2.18],
    [0.23, 2.52],
    [0.39, 5.45],
    [0.60, 7.06],
    [0.74, 8.56],
    [0.82, 8.93],
    [0.93, 9.47],
    [0.97, 9.78],
    [1, Infinity]
  ];
  // Follow the face through the original orbit and leave room for each bio.
  const framingBeats = [
    [0, 0, 50],
    [2.18, 0, 50],
    [2.52, 0, 47],
    [4.50, 0, 47],
    [5.46, 0.25, 55],
    [6.92, 0.25, 58],
    [7.52, 0, 55],
    [8.10, -0.35, 48],
    [8.86, -1, 39],
    [9.48, -1, 39],
    [10, -0.55, 39]
  ];
  let animationFrame = 0;
  let loadTimeout = 0;
  let seekTimeout = 0;
  let desiredFrame = 0;
  let requestedFrame = startFrame > 0 ? -1 : 0;
  let unavailable = false;
  let inView = false;
  let download = null;
  let videoURL = '';

  function clampProgress(value) {
    return Math.max(0, Math.min(1, value));
  }

  function easeProgress(progress) {
    return progress * progress * (3 - 2 * progress);
  }

  function showBiography(panel, time, start, fullStart, fullEnd, end) {
    if (!panel) return;
    const visibility = easeProgress(clampProgress(Math.min(
      (time - start) / (fullStart - start),
      (end - time) / (end - fullEnd)
    )));
    panel.style.setProperty('--bio-visibility', visibility);
    panel.style.setProperty('--bio-offset', `${(1 - visibility) * 12}px`);
  }

  function frameScene(time) {
    const nextBeat = framingBeats.findIndex(([at], index) => index > 0 && at >= time);
    const endIndex = nextBeat === -1 ? framingBeats.length - 1 : nextBeat;
    const [start, fromOffset, fromFocus] = framingBeats[endIndex - 1];
    const [end, toOffset, toFocus] = framingBeats[endIndex];
    const progress = easeProgress(clampProgress((time - start) / (end - start)));
    let offset = fromOffset + (toOffset - fromOffset) * progress;
    const focus = fromFocus + (toFocus - fromFocus) * progress;
    if (singleBio) offset = Math.max(0, offset);
    video.style.setProperty('--wall-desktop-focus', `${50 - offset * 50}%`);
    video.style.setProperty('--wall-focus', `${focus}%`);
    video.style.setProperty('--wall-shift', `${offset * 7}%`);
    video.style.setProperty('--wall-scale', 1 + Math.abs(offset) * 0.14);
  }

  function paintVideoFrame() {
    const time = Math.max(0, video.currentTime - startFrame / fps);
    if (singleBio) {
      showBiography(leftBio, time, 5.15, 5.58, 7.0, 7.46);
    } else {
      showBiography(leftBio, time, 5.15, 5.58, 7.0, 7.46);
      showBiography(rightBio, time, 8.35, 8.91, 9.49, 9.91);
    }
    frameScene(time);
    const sceneDuration = (lastSceneFrame() + 1) / fps;
    const exitStart = 9.72;
    const exitShade = sceneDuration > exitStart
      ? easeProgress(clampProgress((time - exitStart) / (sceneDuration - exitStart)))
      : 0;
    scene.style.setProperty('--wall-exit-shade', exitShade);
    const landed = time >= exitStart;
    const message = time < 1.20 ? '向下滚动' : landed ? '下滑查看精选作品' : '';
    if (guideLabel.textContent !== message) {
      guideLabel.textContent = message;
      guide.toggleAttribute('data-landed', landed);
    }
  }

  function disableScene() {
    clearTimeout(loadTimeout);
    clearTimeout(seekTimeout);
    download?.abort();
    download = null;
    const position = scrollY;
    const previousHeight = section.offsetHeight;
    const bounds = section.getBoundingClientRect();
    section.removeAttribute('data-video-ready');
    section.removeAttribute('data-scroll');
    if (video.hasAttribute('src')) {
      video.removeAttribute('src');
      video.load();
    }
    if (videoURL) {
      URL.revokeObjectURL(videoURL);
      videoURL = '';
    }
    desiredFrame = 0;
    requestedFrame = startFrame > 0 ? -1 : 0;
    // Keep the selected work in place if the visitor has already left the hero.
    const removedHeight = previousHeight - section.offsetHeight;
    if (removedHeight > 0 && bounds.top < 0) {
      const sceneEnd = position + bounds.top + scene.offsetHeight;
      const nextPosition = bounds.bottom > 0 ? Math.max(sceneEnd, position - removedHeight) : position - removedHeight;
      window.scrollTo(0, Math.max(0, Math.min(position, nextPosition)));
    }
  }

  function failVideo() {
    if (!download && !videoURL) return;
    unavailable = true;
    disableScene();
  }

  function seekToLatestFrame() {
    if (!section.hasAttribute('data-scroll') || !video.hasAttribute('src') || video.readyState < 1 || video.seeking) return;
    if (desiredFrame !== requestedFrame) {
      requestedFrame = desiredFrame;
      // Target the midpoint of each encoded frame for deterministic reverse seeking.
      const sourceFrame = startFrame + requestedFrame;
      video.currentTime = sourceFrame ? (sourceFrame + 0.5) / fps : 0;
      clearTimeout(seekTimeout);
      seekTimeout = setTimeout(failVideo, 8000);
    } else if (video.readyState >= 2) {
      clearTimeout(loadTimeout);
      paintVideoFrame();
      section.setAttribute('data-video-ready', '');
    }
  }

  function paint() {
    animationFrame = 0;
    if (!inView || document.hidden || !section.hasAttribute('data-scroll')) return;
    const bounds = section.getBoundingClientRect();
    const travel = Math.max(1, bounds.height - scene.offsetHeight);
    const progress = clampProgress(-bounds.top / travel);
    const lastFrame = lastSceneFrame();
    if (lastFrame >= 0) {
      // Give each airborne pose a longer stretch of scroll for reading.
      const nextBeat = scrollBeats.findIndex(([position], index) => index > 0 && position >= progress);
      const [start, from] = scrollBeats[nextBeat - 1];
      const [end, to] = scrollBeats[nextBeat];
      const startFrame = Math.min(lastFrame, from * fps);
      const endFrame = Math.min(lastFrame, to * fps);
      desiredFrame = Math.round(startFrame + (endFrame - startFrame) * (progress - start) / (end - start));
      seekToLatestFrame();
    }
    progressBar.style.transform = `scaleX(${progress})`;
  }

  function requestPaint() {
    if (inView && !animationFrame && !document.hidden && section.hasAttribute('data-scroll')) {
      animationFrame = requestAnimationFrame(paint);
    }
  }

  async function loadVideo() {
    if (!inView || !section.hasAttribute('data-scroll') || download || videoURL) return;
    const request = new AbortController();
    download = request;
    loadTimeout = setTimeout(failVideo, 12000);
    try {
      // This short clip is loaded once so both directions can seek even on static hosts.
      const response = await fetch(video.dataset.src, {signal: request.signal});
      if (!response.ok) throw new Error('Scene video unavailable');
      const film = await response.blob();
      if (request.signal.aborted) return;
      videoURL = URL.createObjectURL(film);
      video.preload = 'auto';
      video.src = videoURL;
    } catch {
      if (!request.signal.aborted) failVideo();
    } finally {
      if (download === request) download = null;
    }
  }

  function syncPreference() {
    if (motionPreference.matches || unavailable) {
      disableScene();
      return;
    }
    section.setAttribute('data-scroll', '');
    if (poster.complete) loadVideo();
    requestPaint();
  }

  function updatePoster() {
    section.toggleAttribute('data-cover-failed', poster.complete && !poster.naturalWidth);
    loadVideo();
  }

  poster.addEventListener('load', updatePoster);
  poster.addEventListener('error', updatePoster);
  video.addEventListener('loadedmetadata', requestPaint);
  video.addEventListener('loadeddata', requestPaint);
  video.addEventListener('seeked', () => {
    paintVideoFrame();
    clearTimeout(seekTimeout);
    requestPaint();
  });
  video.addEventListener('error', failVideo);
  window.addEventListener('scroll', requestPaint, {passive: true});
  window.addEventListener('resize', requestPaint);
  motionPreference.addEventListener('change', syncPreference);
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    if (inView) {
      if (poster.complete) loadVideo();
      requestPaint();
    }
  }, {rootMargin: '400px 0px'}).observe(section);
  syncPreference();
  if (poster.complete) updatePoster();
}

// Map a CSS rectangle onto the photographed screen, including its perspective.
function screenTransform([[x0,y0],[x1,y1],[x2,y2],[x3,y3]], width, height) {
  const dx1 = x1-x2, dx2 = x3-x2, dy1 = y1-y2, dy2 = y3-y2;
  const dx = x0-x1+x2-x3, dy = y0-y1+y2-y3;
  const determinant = dx1*dy2 - dx2*dy1;
  const g = (dx*dy2 - dx2*dy) / determinant;
  const h = (dx1*dy - dx*dy1) / determinant;
  return `matrix3d(${[
    (x1-x0+g*x1)/width, (y1-y0+g*y1)/width, 0, g/width,
    (x3-x0+h*x3)/height, (y3-y0+h*y3)/height, 0, h/height,
    0, 0, 1, 0, x0, y0, 0, 1
  ].join(',')})`;
}

const projectScenes = [...document.querySelectorAll('.chapter-sequence')].map(section => {
  const film = section.querySelector('.chapter-film');
  const poster = film.querySelector('img');
  const tail = film.querySelector('.chapter-tail');
  const video = film.querySelector('video');
  const preview = section.querySelector('.chapter-preview');
  const photo = preview.querySelector('img');
  const stage = section.querySelector('.chapter-stage');
  const corners = section.dataset.corners.split(' ').map(pair => pair.split(',').map(Number));
  const radius = Number(section.dataset.radius);
  const foreground = section.querySelector('.chapter-foreground');
  const ratio = Number(section.dataset.sceneRatio);
  stage.style.setProperty('--chapter-ratio', ratio);
  const handoffTime = Number(video?.dataset.handoffTime);
  let playingFrame = false;
  let finished = false;
  let unavailable = false;
  let playRequested = false;
  let active = false;

  const blend = (start, end, progress) => {
    const value = Math.max(0, Math.min(1, (progress - start) / (end - start)));
    return value * value * (3 - 2 * value);
  };
  const lerp = (from, to, progress) => from + (to - from) * progress;

  function place(layer, x, y, width, height, radius, baseWidth, baseHeight) {
    const baseWidthValue = `${baseWidth}px`;
    const baseHeightValue = `${baseHeight}px`;
    if (layer.style.getPropertyValue('--chapter-base-width') !== baseWidthValue) {
      layer.style.setProperty('--chapter-base-width', baseWidthValue);
    }
    if (layer.style.getPropertyValue('--chapter-base-height') !== baseHeightValue) {
      layer.style.setProperty('--chapter-base-height', baseHeightValue);
    }
    layer.style.setProperty('--chapter-transform', `translate3d(${x}px, ${y}px, 0) scale(${width / baseWidth}, ${height / baseHeight})`);
    layer.style.setProperty('--chapter-radius', `${radius}px`);
  }

  function pause() {
    if (!video) return;
    playRequested = false;
    if (!video.paused) video.pause();
  }

  function syncPlayback(top, height, progress) {
    if (!video || unavailable || finished) return;
    // Start loading before the stage reaches the middle of the viewport.
    if (top < height * 1.22 && progress < 0.53 && !video.hasAttribute('src')) {
      const speed = Number(video.dataset.speed);
      video.preload = 'auto';
      video.defaultPlaybackRate = speed;
      video.src = video.dataset.src;
      video.playbackRate = speed;
    }
    if (!active || document.hidden || top > height * 0.53 || progress >= 0.53) {
      pause();
    } else if (video.hasAttribute('src') && video.paused && !playRequested) {
      playRequested = true;
      video.play().catch(error => {
        if (error.name === 'AbortError') return;
        unavailable = true;
        playingFrame = false;
        requestProjectPaint();
      }).finally(() => { playRequested = false; });
    }
  }

  function finishFilm() {
    finished = true;
    pause();
    requestProjectPaint();
  }

  function checkFilmTime() {
    if (!finished && video.currentTime >= handoffTime) finishFilm();
  }

  function measure() {
    if (!section.hasAttribute('data-motion')) return null;
    return {
      bounds: stage.getBoundingClientRect(),
      viewHeight: window.innerHeight,
    };
  }

  function paint(layout) {
    if (!layout) return;
    const {bounds, viewHeight} = layout;
    const {width, height} = bounds;
    if (!width || !height) return;
    const gutter = Math.max(12, Math.min(width * 0.04, 64));
    // Use the stage's passage through the viewport without adding empty scroll space.
    const travel = Math.max(1, viewHeight * 0.44);
    const progress = Math.max(0, Math.min(1, 1 - bounds.top / travel));
    const expand = blend(0.58, 0.85, progress);
    const shade = blend(0.49, 0.77, progress);
    const handoff = finished ? 1 : blend(0.34, 0.53, progress);
    const hasTail = tail?.complete && tail.naturalWidth > 0;
    const hasPoster = poster.complete && poster.naturalWidth > 0;
    const hasPhoto = photo.complete && photo.naturalWidth > 0;
    const stillFallback = !hasPoster && !hasTail && !playingFrame;
    const reveal = hasPhoto ? blend(0.53, 0.575, progress) : 0;

    const frameWidth = Math.min(width - 2 * gutter, height * ratio);
    const frameHeight = frameWidth / ratio;
    const frameTop = (height - frameHeight) / 2;
    // Keep the screen aligned with the prop as the background moves forward.
    const push = 1 + blend(0.38, 0.68, progress) * 0.075;
    const sceneWidth = frameWidth * push;
    const sceneHeight = frameHeight * push;
    const sceneX = (width - sceneWidth) / 2;
    const sceneY = frameTop - (sceneHeight - frameHeight) / 2;
    place(film, sceneX, sceneY, sceneWidth, sceneHeight, 20 * (1 - shade), frameWidth, frameHeight);
    film.style.setProperty('--chapter-video-alpha', Number(playingFrame && !unavailable));
    film.style.setProperty('--chapter-tail-alpha', hasTail ? handoff : 0);
    film.style.setProperty('--chapter-nodes-alpha', blend(0, 0.3, progress) * (1 - shade));
    stage.style.setProperty('--chapter-shade', hasPhoto ? shade : 0);

    const photoRatio = photo.naturalWidth / photo.naturalHeight || 16 / 9;
    const fullWidth = Math.min(width, height * photoRatio);
    const fullHeight = fullWidth / photoRatio;
    const fullX = (width - fullWidth) / 2;
    const fullY = (height - fullHeight) / 2;
    // Only the matching end still has this aperture. On a failed still, reveal the full artwork.
    const release = hasTail ? expand : 1;
    const target = [[0,0],[1,0],[1,1],[0,1]];
    const quad = corners.map(([x,y], i) => [
      lerp(sceneX + x * sceneWidth, fullX + target[i][0] * fullWidth, release),
      lerp(sceneY + y * sceneHeight, fullY + target[i][1] * fullHeight, release)
    ]);
    const edge = (a,b) => Math.hypot(quad[a][0]-quad[b][0], quad[a][1]-quad[b][1]);
    const planeWidth = (edge(0,1) + edge(3,2)) / 2;
    const planeHeight = (edge(0,3) + edge(1,2)) / 2;
    const scale = Math.max(planeWidth / fullWidth, planeHeight / fullHeight);
    const corner = sceneWidth * radius * (1 - release);
    preview.style.setProperty('--chapter-base-width', `${fullWidth}px`);
    preview.style.setProperty('--chapter-base-height', `${fullHeight}px`);
    preview.style.setProperty('--chapter-radius', `${100*corner/planeWidth}% / ${100*corner/planeHeight}%`);
    preview.style.setProperty('--chapter-transform', screenTransform(quad, fullWidth, fullHeight));
    preview.style.setProperty('--chapter-crop', `scale(${scale*fullWidth/planeWidth}, ${scale*fullHeight/planeHeight})`);
    const alpha = stillFallback ? 1 : reveal;
    preview.style.setProperty('--chapter-preview-alpha', alpha);
    preview.style.setProperty('--chapter-preview-visibility', alpha > 0 ? 'visible' : 'hidden');
    if (foreground) {
      place(foreground, sceneX, sceneY, sceneWidth, sceneHeight, 0, frameWidth, frameHeight);
      foreground.style.opacity = hasTail ? alpha * (1 - blend(0.58, 0.65, progress)) : 0;
    }
    syncPlayback(bounds.top, viewHeight, progress);
  }

  function setActive(value) {
    active = value;
    if (!active) pause();
    requestProjectPaint();
  }

  video?.addEventListener('playing', () => {
    playingFrame = true;
    requestProjectPaint();
  });
  if (Number.isFinite(handoffTime)) video.addEventListener('timeupdate', checkFilmTime);
  video?.addEventListener('ended', finishFilm);
  video?.addEventListener('error', () => {
    unavailable = true;
    playingFrame = false;
    requestProjectPaint();
  });
  photo.addEventListener('load', requestProjectPaint);
  photo.addEventListener('error', requestProjectPaint);
  for (const image of film.querySelectorAll('img')) {
    image.addEventListener('load', requestProjectPaint);
    image.addEventListener('error', requestProjectPaint);
  }
  return {section, stage, measure, paint, pause, setActive};
});

let projectFrame = 0;
const nearbyProjects = new Set();
function requestProjectPaint() {
  if (!nearbyProjects.size || projectFrame || motionPreference.matches || document.hidden) return;
  projectFrame = requestAnimationFrame(() => {
    projectFrame = 0;
    // Read every visible scene before writing styles to avoid repeated layout flushes.
    const layouts = [...nearbyProjects].map(scene => [scene, scene.measure()]);
    for (const [scene, layout] of layouts) scene.paint(layout);
  });
}

if (projectScenes.length) {
  const scenesBySection = new Map(projectScenes.map(scene => [scene.section, scene]));
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const scene = scenesBySection.get(entry.target);
      if (entry.isIntersecting) nearbyProjects.add(scene);
      else nearbyProjects.delete(scene);
      scene.setActive(entry.isIntersecting);
    }
  }, {rootMargin: '240px 0px'});
  const resizeObserver = new ResizeObserver(requestProjectPaint);

  function syncProjectMotion() {
    for (const scene of projectScenes) {
      scene.section.toggleAttribute('data-motion', !motionPreference.matches);
      if (motionPreference.matches) scene.pause();
    }
    requestProjectPaint();
  }

  for (const scene of projectScenes) {
    observer.observe(scene.section);
    resizeObserver.observe(scene.stage);
  }
  window.addEventListener('scroll', requestProjectPaint, {passive: true});
  window.addEventListener('resize', requestProjectPaint);
  document.addEventListener('visibilitychange', requestProjectPaint);
  motionPreference.addEventListener('change', syncProjectMotion);
  syncProjectMotion();
}

for (const film of document.querySelectorAll('.chapter-stage--film .chapter-film')) {
  const video = film.querySelector('video');
  const frameAttribute = 'data-playing-frame';
  let nearView = false;
  let inView = false;
  let unavailable = false;

  function syncFilm() {
    if (motionPreference.matches || unavailable) {
      video.pause();
      film.removeAttribute(frameAttribute);
      return;
    }
    if (!nearView || document.hidden) {
      video.pause();
      return;
    }
    if (!video.hasAttribute('src')) {
      video.preload = 'metadata';
      video.src = video.dataset.src;
    }
    if (!inView) {
      video.pause();
      return;
    }
    if (!video.ended && video.paused) {
      video.play().catch(() => film.removeAttribute(frameAttribute));
    }
  }

  video.addEventListener('playing', () => {
    if (inView && !document.hidden && !motionPreference.matches) {
      film.setAttribute(frameAttribute, '');
    }
  });
  video.addEventListener('ended', () => film.removeAttribute(frameAttribute));
  video.addEventListener('error', () => {
    unavailable = true;
    syncFilm();
  });
  document.addEventListener('visibilitychange', syncFilm);
  motionPreference.addEventListener('change', syncFilm);
  new IntersectionObserver(([entry]) => {
    nearView = entry.isIntersecting;
    syncFilm();
  }, {rootMargin: '220px 0px'}).observe(film);
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting && entry.intersectionRatio >= 0.4;
    syncFilm();
  }, {threshold: 0.4}).observe(film);
}

const workDeckItems = document.querySelectorAll('.work-deck-item');
const cardHoverPreference = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');

for (const item of workDeckItems) {
  function tiltCard(event) {
    if (event.pointerType !== 'mouse' || !cardHoverPreference.matches) return;

    // The card face tilts independently of the area used to track the pointer.
    const {left, top, width, height} = item.getBoundingClientRect();
    const x = Math.max(-1, Math.min(1, (event.clientX - left) * 2 / width - 1));
    const y = Math.max(-1, Math.min(1, (event.clientY - top) * 2 / height - 1));
    item.style.setProperty('--card-pointer-x', x.toFixed(3));
    item.style.setProperty('--card-pointer-y', y.toFixed(3));
    item.toggleAttribute('data-card-hover', true);
  }

  const resetTilt = () => item.removeAttribute('data-card-hover');
  item.addEventListener('pointerenter', tiltCard);
  item.addEventListener('pointermove', tiltCard);
  item.addEventListener('pointerleave', resetTilt);
  item.addEventListener('pointercancel', resetTilt);
}

if (workDeckItems.length) {
  cardHoverPreference.addEventListener('change', () => {
    if (cardHoverPreference.matches) return;
    for (const item of workDeckItems) item.removeAttribute('data-card-hover');
  });
}

for (const group of document.querySelectorAll('.work-group')) {
  const status = group.querySelector('.work-deck-status');
  if (!status) continue;

  const grid = group.querySelector('.work-grid');
  const controls = group.querySelector('.work-deck-controls');
  const cards = Array.from(grid.querySelectorAll('.work-deck-item'), item => ({
    item,
    link: item.querySelector('.work-card'),
    select: item.querySelector('.work-deck-select')
  }));
  const count = cards.length;
  const positions = ['left-far', 'left', 'center', 'right', 'right-far'];
  let current = 0;

  function showCard(index, {updateURL = false, focusCard = false} = {}) {
    current = (index + count) % count;

    cards.forEach(({item, link, select}, position) => {
      let distance = (position - current + count) % count;
      if (distance > (count - 1) / 2 && count !== 2) distance -= count;
      if (count === 2) distance = position - current;
      const slot = positions[distance + 2] || 'hidden';
      if (item.dataset.position !== slot) item.removeAttribute('data-card-hover');
      item.dataset.position = slot;
      link.inert = slot !== 'center';
      select.hidden = slot === 'center' || slot === 'hidden';
    });

    const {link} = cards[current];
    status.textContent = `第 ${current + 1} 件，共 ${count} 件，${link.querySelector('h3').textContent}`;

    if (updateURL) history.replaceState(history.state, '', `#${link.id}`);
    if (focusCard) link.focus({preventScroll: true});
  }

  function restoreCard() {
    const index = cards.findIndex(({link}) => `#${link.id}` === location.hash);
    if (index < 0) return;
    showCard(index);
    cards[index].link.scrollIntoView({block: 'start'});
  }

  const initial = cards.findIndex(({link}) => `#${link.id}` === location.hash);
  showCard(Math.max(0, initial));
  grid.dataset.deck = '';
  controls.hidden = false;

  for (const button of controls.querySelectorAll('[data-deck-step]')) {
    button.addEventListener('click', () => {
      showCard(current + Number(button.dataset.deckStep), {updateURL: true});
    });
  }

  cards.forEach(({select}, index) => {
    select.addEventListener('click', () => showCard(index, {updateURL: true, focusCard: true}));
  });
  group.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const step = {ArrowLeft: -1, ArrowRight: 1}[event.key];
    if (!step) return;
    event.preventDefault();
    showCard(current + step, {updateURL: true, focusCard: grid.contains(event.target)});
  });
  window.addEventListener('hashchange', restoreCard);
}

const caseDirectory = document.querySelector('.case-sidebar--sticky-directory .case-contents');
if (caseDirectory) {
  const sidebar = caseDirectory.parentElement;
  const gallery = sidebar.nextElementSibling;
  const entries = [...caseDirectory.querySelectorAll('a[href^="#"]')].map(link => ({
    link,
    figure: document.getElementById(link.hash.slice(1))
  })).filter(entry => entry.figure);
  let currentLink;
  let directoryFrame = 0;

  function syncCaseDirectory() {
    directoryFrame = 0;
    const first = entries[0];
    if (!first) return;

    const anchorInset = parseFloat(getComputedStyle(first.figure).scrollMarginBlockStart);
    const readingLine = Math.max(anchorInset + 2, window.innerHeight / 4);
    let current = first;
    for (const entry of entries) {
      if (entry.figure.getBoundingClientRect().top > readingLine) break;
      current = entry;
    }

    // The document can end before the last figure reaches the reading line.
    const scroller = document.scrollingElement;
    const last = entries[entries.length - 1];
    if (scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2) {
      const focusedTarget = entries.find(({link, figure}) => link.hash === location.hash &&
        figure === document.activeElement);
      const endEntry = focusedTarget || last;
      const endTop = endEntry.figure.getBoundingClientRect().top;
      if (endTop > readingLine && endTop < scroller.clientHeight) current = endEntry;
    }

    if (currentLink === current.link) return;
    currentLink?.removeAttribute('aria-current');
    currentLink = current.link;
    currentLink.setAttribute('aria-current', 'location');

    if (!caseDirectory.contains(document.activeElement) && sidebar.scrollHeight > sidebar.clientHeight) {
      const bounds = sidebar.getBoundingClientRect();
      const item = currentLink.getBoundingClientRect();
      // Move only the sidebar so that tracking never changes the page's scroll position.
      if (item.top < bounds.top) sidebar.scrollTop += item.top - bounds.top;
      if (item.bottom > bounds.bottom) sidebar.scrollTop += item.bottom - bounds.bottom;
    }
  }

  function queueCaseDirectory() {
    if (!directoryFrame) directoryFrame = requestAnimationFrame(syncCaseDirectory);
  }

  window.addEventListener('scroll', queueCaseDirectory, {passive: true});
  window.addEventListener('resize', queueCaseDirectory);
  window.addEventListener('hashchange', queueCaseDirectory);
  new ResizeObserver(queueCaseDirectory).observe(gallery);
  queueCaseDirectory();
}

const caseReturn = document.querySelector('[data-return]');
if (caseReturn) {
  const params = new URLSearchParams(location.search);
  const source = params.get('from');
  const homeNavigation = document.querySelector('template[data-home-navigation]');
  const fromHome = source === 'home' && homeNavigation !== null;
  const requestedOrigin = params.get('origin');
  const published = (caseReturn.dataset.origins || caseReturn.dataset.return).split(' ');
  const origin = (fromHome || source === 'index') && published.includes(requestedOrigin)
    ? requestedOrigin
    : caseReturn.dataset.return;

  if (fromHome) {
    document.querySelector('.case-navigation')?.replaceWith(homeNavigation.content);
    caseReturn.href = `index.html#chapter-${origin}`;
    caseReturn.querySelector('[data-return-label]').textContent = '返回首页精选';
  } else {
    caseReturn.href = `work.html#work-${origin}`;
  }

  // Keep the visitor's entry point when following several adjacent projects.
  for (const link of document.querySelectorAll('.case-neighbor')) {
    const url = new URL(link.href);
    url.searchParams.set('origin', origin);
    link.href = url.href;
  }
}
for (const interlude of document.querySelectorAll('.wall')) {
  const frames = [['wall','作品墙'],['kick','飞踢定格'],['orbit','侧面定格'],['exit','穿过缺口']];
  const picture = interlude.querySelector('img');
  const controls = [...interlude.querySelectorAll('button')];
  let frame = 0;
  function show(next) {
    frame = Math.min(frames.length - 1, Math.max(0, next));
    picture.src = `media/${frames[frame][0]}.webp`;
    picture.alt = frames[frame][1];
    interlude.querySelector('output').textContent = picture.alt;
    controls[0].disabled = frame === 0;
    controls[1].disabled = frame === frames.length - 1;
  }
  for (const button of controls) button.onclick = () => show(frame + Number(button.dataset.frame));
  picture.onpointermove = event => {
    if (event.pointerType !== 'mouse' || motionPreference.matches || ![1, 2].includes(frame)) return;
    const next = event.offsetX < picture.clientWidth / 2 ? 1 : 2;
    if (next !== frame) show(next);
  };
}
for (const picture of document.images) {
  const fallback = () => picture.classList.add('image-error');
  picture.addEventListener('error', fallback);
  picture.addEventListener('load', () => picture.classList.remove('image-error'));
  if (picture.complete && !picture.naturalWidth) fallback();
}
