/* Preserve the established Coverflow geometry and expose predictable actions. */
(() => {
  'use strict';
  const wrap = document.getElementById('coverflow');
  if (!wrap) return;
  const cards = Array.from(wrap.querySelectorAll('.cf-card'));
  const projects = JSON.parse(document.getElementById('project-data').textContent);
  const indexes = Array.from(document.querySelectorAll('[data-project-index]'));
  const preview = document.getElementById('project-preview');
  const live = document.getElementById('project-live');
  const GAP = 8, TILT = 12, SIDE_TILT = 8, SCALE_STEP = 0.16, DEPTH = 240, MAX_VISIBLE = 2;
  const DIM = 1 - 60/100;
  let active = 0;
  let touchStart;
  let swiped = false;

  function openCase(trigger) {
    if (projects[active].id === 'weibo') {
      document.getElementById('workflow').focus({preventScroll: true});
      if (location.hash === '#workflow') document.getElementById('workflow').scrollIntoView();
      else location.hash = 'workflow';
      return;
    }
    document.dispatchEvent(new CustomEvent('portfolio:open-case', {detail: {id: projects[active].id, trigger}}));
  }

  function render() {
    const project = projects[active];
    document.getElementById('rail-status').textContent = String(active + 1).padStart(2, '0') + ' / ' + String(cards.length).padStart(2, '0');
    for (const [id, key] of [['work-category', 'category'], ['work-caption-title', 'name'], ['work-caption-text', 'description'], ['project-focus', 'focus'], ['project-flow', 'flow']]) {
      document.getElementById(id).textContent = project[key];
    }
    live.href = project.url;
    live.setAttribute('aria-label', '在线体验' + project.name + '（新标签页）');
    const isShowcase = project.id === 'weibo';
    preview.href = isShowcase ? '#workflow' : project.url;
    preview.firstChild.textContent = isShowcase ? '查看作品详情 ' : '阅读案例 ';
    preview.setAttribute('aria-label', '查看' + project.name + '作品详情');
    if (isShowcase) preview.removeAttribute('aria-haspopup');
    else preview.setAttribute('aria-haspopup', 'dialog');
    indexes.forEach((button, i) => button.setAttribute('aria-pressed', String(i === active)));
    cards.forEach((card, i) => {
      let rel = i - active;
      if (rel > cards.length/2) rel -= cards.length;
      if (rel < -cards.length/2) rel += cards.length;
      const distance = Math.abs(rel);
      const visible = distance <= MAX_VISIBLE;
      const scale = Math.max(0.4, 1 - distance*SCALE_STEP);
      card.style.transform = 'translate(-50%,-50%) translateX(' + rel*(GAP*30) + 'px) translateZ(' + -distance*DEPTH + 'px) rotateY(' + -rel*TILT + 'deg) rotateZ(' + rel*SIDE_TILT + 'deg) scale(' + scale + ')';
      card.style.opacity = visible ? '1' : '0';
      card.style.pointerEvents = visible ? 'auto' : 'none';
      card.querySelector('.cf-dim').style.opacity = rel === 0 ? '0' : String(DIM);
      card.setAttribute('aria-hidden', String(!visible));
      card.setAttribute('aria-pressed', String(i === active));
      card.setAttribute('aria-label', projects[i].name + (i === active ? '，查看作品详情' : '，切换到此项目'));
      card.tabIndex = visible ? 0 : -1;
    });
  }

  function select(index) {
    if (active === index) return;
    active = index;
    render();
  }

  function step(direction) { select((active + direction + cards.length) % cards.length); }
  cards.forEach((card, i) => {
    function activate() {
      if (i === active) openCase(card);
      else select(i);
    }
    card.addEventListener('click', activate);
    card.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); activate(); }
    });
  });
  wrap.addEventListener('keydown', event => {
    if (event.key === 'ArrowRight') {event.preventDefault(); step(1);}
    if (event.key === 'ArrowLeft') {event.preventDefault(); step(-1);}
  });
  document.getElementById('rail-prev').addEventListener('click', () => step(-1));
  document.getElementById('rail-next').addEventListener('click', () => step(1));
  indexes.forEach((button, i) => button.addEventListener('click', () => select(i)));
  preview.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    openCase(preview);
  });
  wrap.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch') {touchStart = {x: event.clientX, y: event.clientY}; swiped = false;}
  });
  wrap.addEventListener('pointerup', event => {
    if (!touchStart) return;
    const dx = event.clientX - touchStart.x, dy = event.clientY - touchStart.y;
    touchStart = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)*1.4) {swiped = true; step(dx < 0 ? 1 : -1);}
  });
  wrap.addEventListener('pointercancel', () => {touchStart = null;});
  wrap.addEventListener('click', event => {
    if (swiped) {event.preventDefault(); event.stopImmediatePropagation(); swiped = false;}
  }, true);
  render();
})();
