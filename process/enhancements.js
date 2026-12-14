(() => {
  'use strict';

  const navLinks = document.querySelectorAll('.site-header nav a');
  function syncPage() {
    const wasArchive = document.body.dataset.page === 'work';
    const onArchive = location.hash === '#work' || location.hash === '#archive';
    document.body.dataset.page = onArchive ? 'work' : 'home';
    for (const link of navLinks) {
      const target = onArchive ? '#work' : location.hash;
      if (link.hash === target) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
    if (onArchive) document.getElementById('work').scrollIntoView({behavior: 'instant'});
    else if (wasArchive) document.getElementById(location.hash.slice(1) || 'top')?.scrollIntoView();
  }
  window.addEventListener('hashchange', syncPage);
  syncPage();

  document.querySelectorAll('[data-image-frame] img, .archive-image img, .online-work-image img, .cover-window img').forEach(image => {
    function showFallback() {
      image.hidden = true;
      const fallback = image.parentElement.querySelector('.ed-image__fallback, .cover-unavailable');
      if (fallback) fallback.hidden = false;
      else image.parentElement.classList.add('image-unavailable');
    }
    image.addEventListener('error', showFallback);
    if (image.complete && !image.naturalWidth) showFallback();
  });

  const copy = document.getElementById('copy-phone');
  const feedback = document.getElementById('copy-feedback');
  copy.addEventListener('click', async () => {
    const phone = document.querySelector('.contact-phone').href.replace('tel:+86', '');
    copy.disabled = true;
    copy.textContent = '复制中…';
    try {
      await navigator.clipboard.writeText(phone);
      feedback.textContent = '号码已复制，可以粘贴使用。';
    } catch {
      feedback.textContent = '浏览器未允许复制，请长按或选择电话号码。';
    } finally {
      copy.disabled = false;
      copy.textContent = '复制号码 ＋';
    }
  });

  const spatial = document.getElementById('spatial-archive');
  const spatialStatus = document.getElementById('spatial-status');
  let spatialAttempts = 0;
  spatial.hidden = false;
  spatial.addEventListener('toggle', async () => {
    if (!spatial.open || spatial.getAttribute('aria-busy') === 'true' || spatial.classList.contains('is-ready')) return;
    spatial.setAttribute('aria-busy', 'true');
    spatialStatus.textContent = '正在载入轮播…';
    try {
      const moduleUrl = new URL('./portfolio.js?v=work-showcase', document.baseURI);
      if (spatialAttempts++) moduleUrl.searchParams.set('retry', spatialAttempts);
      await import(moduleUrl.href);
      spatial.classList.add('is-ready');
      spatialStatus.textContent = '';
    } catch {
      spatialStatus.textContent = '轮播暂不可用，可以合上后重试。上方项目入口仍可使用。';
    } finally {
      spatial.removeAttribute('aria-busy');
    }
  });

  const motion = document.getElementById('motion-toggle');
  const ringStatus = document.getElementById('ring-status');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  motion.hidden = reducedMotion.matches;
  motion.addEventListener('click', async () => {
    motion.disabled = true;
    ringStatus.textContent = '正在加载圆环动效。';
    try {
      await import('./ring.js');
      if (motion.hidden) ringStatus.textContent = '当前设备显示静态圆环。';
      else ringStatus.textContent = '';
    } catch {
      ringStatus.textContent = '圆环动效无法加载，当前显示静态圆环。';
      motion.hidden = true;
    } finally {
      motion.disabled = false;
    }
  }, {once: true});
  document.getElementById('figure-canvas').addEventListener('webglcontextlost', () => {
    document.querySelector('.ed-hero-mark .figure-stage').classList.add('has-static-ring');
    motion.hidden = true;
    ringStatus.textContent = '圆环动效中断，当前显示静态圆环。';
  });
  reducedMotion.addEventListener('change', event => {
    if (event.matches && motion.getAttribute('aria-pressed') === 'false') motion.click();
    if (event.matches) motion.hidden = true;
  });
})();
