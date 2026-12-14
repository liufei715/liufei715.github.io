/* Case reading is shared by the work gallery and its focused image dialog. */
(() => {
  'use strict';
  const projectData = document.getElementById('project-data');
  const archiveData = document.getElementById('archive-data');
  const projects = projectData ? JSON.parse(projectData.textContent) : [];
  const archive = archiveData ? JSON.parse(archiveData.textContent) : [];
  const dialog = document.getElementById('project-dialog');
  const body = document.getElementById('case-body');
  let returnTarget;

  function element(tag, className, content) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (content) node.textContent = content;
    return node;
  }

  function figure(source, alt, caption, className = '', dimensions = {}) {
    const frame = element('figure', 'case-figure' + (className ? ' ' + className : ''));
    const image = element('img');
    const status = element('figcaption', '', '正在加载界面…');
    const retry = element('button', 'image-retry', '重新加载图片');
    image.alt = alt;
    if (dimensions.width) image.width = dimensions.width;
    if (dimensions.height) image.height = dimensions.height;
    image.decoding = 'async';
    image.loading = 'lazy';
    retry.type = 'button';
    retry.hidden = true;
    frame.setAttribute('aria-busy', 'true');
    const slowLoad = setTimeout(() => {
      if (frame.getAttribute('aria-busy') === 'true') status.textContent = '图片加载较慢，可以继续阅读下方内容，或打开原项目。';
    }, 8000);
    image.addEventListener('load', () => {
      clearTimeout(slowLoad);
      image.hidden = false;
      status.textContent = caption;
      frame.setAttribute('aria-busy', 'false');
      retry.hidden = true;
    });
    image.addEventListener('error', () => {
      clearTimeout(slowLoad);
      image.hidden = true;
      frame.setAttribute('aria-busy', 'false');
      status.textContent = '图片暂时无法加载。可以重试，或通过下方入口查看原项目。';
      retry.hidden = false;
    });
    retry.addEventListener('click', () => {
      status.textContent = '正在重新加载…';
      frame.setAttribute('aria-busy', 'true');
      retry.hidden = true;
      image.src = source + '?retry=' + Date.now();
    });
    image.src = source;
    frame.append(image, status, retry);
    return frame;
  }

  function pageGallery(work) {
    const gallery = element('section', 'case-gallery');
    gallery.append(element('h3', 'case-section-title', '高清页面'));
    work.pages.forEach((page, index) => {
      const item = element('article', 'case-gallery-item');
      const label = element('p', 'case-gallery-label', String(index + 1).padStart(2, '0') + ' / ' + page.title);
      item.append(label, figure(page.image, page.alt, page.caption, 'case-gallery-figure', {width: page.width, height: page.height}));
      gallery.append(item);
    });
    return gallery;
  }

  function open(id, trigger) {
    const project = projects.find(item => item.id === id);
    const work = project || archive.find(item => item.id === id);
    if (!work) return;
    returnTarget = trigger || document.activeElement;
    document.getElementById('dialog-title').textContent = work.name;
    document.getElementById('dialog-kicker').textContent = work.type;
    body.replaceChildren();
    body.append(element('p', 'case-lead', project ? work.title : work.desc));
    if (project) {
      const question = element('section', 'case-question');
      question.append(element('h3', '', '任务与挑战'), element('p', '', work.question));
      body.append(question);
      body.append(figure(work.image, work.alt, '项目界面 / 本地保留的实际页面截图。'));
      const decisions = element('section', 'case-decisions');
      decisions.append(element('h3', 'case-section-title', '界面中的取舍'));
      work.decisions.forEach(([title, text], index) => {
        const article = element('article', 'case-decision');
        const copy = element('div');
        copy.append(element('h4', '', title), element('p', '', text));
        article.append(element('span', 'case-number', String(index + 1).padStart(2, '0')), copy);
        decisions.append(article);
      });
      body.append(decisions);
      if (work.detailImage) body.append(figure(work.detailImage, work.detailAlt, work.detailCaption));
      const flow = element('section', 'case-flow');
      flow.append(element('h3', 'case-section-title', '沿着任务，走一遍'));
      const steps = element('ol');
      work.flow.split(' → ').forEach(step => steps.append(element('li', '', step)));
      flow.append(steps);
      body.append(flow);
    } else {
      if (work.pages?.length) body.append(pageGallery(work));
      else body.append(figure(work.image, work.alt, '作品原稿 / 来自刘飞提供的 Figma 作品整理。'));
      if (work.detailImage) {
        const fullBoard = element('section', 'case-full-board');
        fullBoard.append(element('h3', 'case-section-title', work.detailTitle || '完整作品板'));
        const viewport = element('div', 'case-board-viewport');
        viewport.append(figure(
          work.detailImage,
          work.detailAlt || work.alt,
          work.detailCaption || '完整作品板 / Figma 原稿中的全部页面。',
          'case-figure-board',
          {width: work.detailWidth, height: work.detailHeight}
        ));
        fullBoard.append(viewport);
        const openBoard = element('a', 'case-board-link', '在新标签打开完整作品板 ');
        openBoard.append(document.querySelector('#dialog-live svg').cloneNode(true));
        openBoard.href = work.detailImage;
        openBoard.target = '_blank';
        openBoard.rel = 'noopener noreferrer';
        openBoard.setAttribute('aria-label', '在新标签打开' + work.name + '完整作品板');
        fullBoard.append(openBoard);
        body.append(fullBoard);
      }
    }
    document.getElementById('dialog-note').textContent = project ? work.note : 'Figma 设计原稿，图中数据用于界面展示；完整页面见原文件。';
    const link = document.getElementById('dialog-live');
    link.href = work.url;
    const arrow = link.querySelector('svg');
    link.replaceChildren(project ? '在线体验 ' : '查看 Figma 原稿 ', arrow);
    link.setAttribute('aria-label', (project ? '在线体验' : '在 Figma 查看') + work.name + '（新标签页）');
    dialog.showModal();
    dialog.scrollTop = 0;
  }

  if (typeof dialog.showModal === 'function') {
    document.querySelectorAll('[data-case]').forEach(trigger => {
      const id = trigger.dataset.case;
      if (![...projects, ...archive].some(entry => entry.id === id)) return;
      trigger.setAttribute('aria-haspopup', 'dialog');
      trigger.addEventListener('click', event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        open(id, trigger);
      });
    });
  }
  document.getElementById('dialog-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => {
    if (returnTarget && returnTarget.isConnected) returnTarget.focus({preventScroll: true});
  });
  dialog.addEventListener('keydown', event => {
    if (event.key !== 'Tab') return;
    const controls = Array.from(dialog.querySelectorAll('a[href],button:not(:disabled)')).filter(node => !node.hidden && node.getClientRects().length);
    const first = controls[0], last = controls[controls.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog)) {
      event.preventDefault(); last.focus();
    } else if (!event.shiftKey && (document.activeElement === last || document.activeElement === dialog)) {
      event.preventDefault(); first.focus();
    }
  });
  document.addEventListener('portfolio:open-case', event => {
    if (typeof dialog.showModal === 'function') open(event.detail.id, event.detail.trigger);
  });
})();
