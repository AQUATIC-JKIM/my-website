/*
  site.js: 모든 페이지가 함께 쓰는 동작
  햄버거 메뉴, Contact 팝업, 발표 필터, Works 탭, Research 휴대폰 카드, 사진 크게 보기
  페이지에 해당 요소가 없으면 그 부분은 건너뜁니다.
*/

// 아이폰은 글자가 작은 입력창을 누르면 화면을 확대합니다. 그것만 막고 두 손가락 확대는 그대로 됩니다.
if (CSS.supports('-webkit-touch-callout', 'none')) document.querySelector('meta[name=viewport]').content += ', maximum-scale=1';

// ----- 햄버거 메뉴 -----
// 버튼으로 열고, 링크를 누르거나 Esc를 누르거나 창이 넓어지면 닫힙니다.
const burger = document.querySelector('.burger');
if (burger) {
  // 메뉴가 열린 동안 뒤쪽은 누르거나 선택할 수 없게 합니다.
  const behind = document.querySelectorAll('main, footer, .skip');
  const setMenu = open => {
    burger.setAttribute('aria-expanded', open);
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Menu');
    document.documentElement.classList.toggle('menu-open', open);
    for (const part of behind) part.inert = open;
  };
  burger.addEventListener('click', () => setMenu(burger.getAttribute('aria-expanded') !== 'true'));
  document.querySelector('#nav').addEventListener('click', event => { if (event.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || burger.getAttribute('aria-expanded') !== 'true') return;
    setMenu(false);
    burger.focus();
  });
  matchMedia('(max-width: 800px)').addEventListener('change', () => setMenu(false));
}

// ----- Contact 팝업 -----
// 하단 연락처를 복사해 보여 주므로, 하단(footer)만 고치면 팝업도 같이 바뀝니다.
const contactLink = document.querySelector('.contact-link');
if (contactLink) {
  const popup = document.createElement('dialog');
  popup.id = 'contact-popup';
  popup.setAttribute('aria-labelledby', 'contact-title');
  popup.innerHTML = '<div class="card"><header><h2 id="contact-title">Contact</h2><button type="button" class="circle" aria-label="Close"><svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M5 5l14 14M5 19 19 5"/></svg></button></header></div>';
  for (const part of document.querySelectorAll('footer :is(.affiliation, .emails, .socials)')) popup.firstChild.append(part.cloneNode(true));
  // 팝업에서는 이름 옆의 ©연도를 뺍니다.
  const name = popup.querySelector('strong').lastChild;
  name.data = name.data.replace(/©\d*\s*/, '');
  document.body.append(popup);
  contactLink.addEventListener('click', event => {
    event.preventDefault();
    popup.showModal();
  });
  // X 버튼이나 바깥 어두운 부분을 누르면 닫습니다.
  popup.addEventListener('click', event => { if (event.target === popup || event.target.closest('button')) popup.close(); });
  popup.addEventListener('close', () => burger.focus());
}

// ----- 긴 목록을 이전/다음으로 나누기 (Archive 검색 결과에서 사용) -----
function createPager(controls, size, render) {
  const [previous, next] = controls.querySelectorAll('button');
  let items = [];
  let start = 0;
  function display(offset) {
    const limit = size();
    const pages = Math.ceil(items.length / limit);
    start = Math.floor(offset / limit) * limit;
    controls.hidden = pages <= 1;
    controls.querySelector('span').textContent = (start / limit + 1) + ' / ' + pages;
    previous.disabled = start === 0;
    next.disabled = start + limit >= items.length;
    render(items.slice(start, start + limit));
  }
  previous.onclick = () => display(start - size());
  next.onclick = () => display(start + size());
  const narrow = matchMedia('(max-width: 860px)');
  narrow.addEventListener('change', () => display(start));
  return (results, selected) => {
    items = results;
    display(Math.max(0, items.indexOf(selected)));
  };
}

// ----- Presentations 필터: 구분(All/Oral/Poster)과 연도 -----
const yearSelect = document.querySelector('#year');
const typeFilters = document.querySelectorAll('.switch button');
function showTalks(items) {
  for (const section of document.querySelectorAll('.year')) {
    for (const talk of section.querySelectorAll('.talk')) talk.hidden = !items.includes(talk);
    section.hidden = !section.querySelector('.talk:not([hidden])');
  }
}
function filterTalks(type) {
  // 고른 연도에 없는 구분은 누를 수 없게 합니다.
  const selectedYear = yearSelect.value;
  for (const option of typeFilters) {
    const scope = selectedYear ? document.getElementById(selectedYear) : document;
    option.disabled = option.textContent !== 'All' && !scope.querySelector('[data-type="' + option.textContent + '"]');
    if (option.disabled && type === option.textContent) type = 'All';
  }
  for (const option of typeFilters) option.setAttribute('aria-pressed', option.textContent === type);
  const matches = [...document.querySelectorAll('.talk')].filter(talk =>
    (!selectedYear || talk.closest('.year').id === selectedYear) &&
    (type === 'All' || type === talk.dataset.type)
  );
  showTalks(matches);
}
if (yearSelect) {
  for (const button of typeFilters) button.addEventListener('click', () => filterTalks(button.textContent));
  yearSelect.addEventListener('change', () => {
    filterTalks(document.querySelector('.switch [aria-pressed=true]').textContent);
    if (location.hash) history.replaceState(null, '', '#presentations');
  });
  filterTalks('All');
}

// ----- Works 탭 -----
// 한 페이지에 논문과 발표가 다 있고, 주소 끝의 #publications / #presentations로 바뀝니다.
const views = document.querySelectorAll('[data-view]');
const tabs = document.querySelectorAll('.tabs a');
function showView() {
  const id = location.hash.slice(1);
  const named = [...views].find(view => view.dataset.view === id);
  const shown = named || document.getElementById(id)?.closest('[data-view]');
  if (!shown && document.querySelector('.tabs [aria-current]')) return;
  const current = shown || views[0];
  for (const view of views) view.hidden = view !== current;
  for (const tab of tabs) {
    if (tab.hash.slice(1) === current.dataset.view) tab.setAttribute('aria-current', 'true');
    else tab.removeAttribute('aria-current');
  }
  if (named) scrollTo(0, 0);
}
if (views.length) {
  // 탭 옆의 개수는 항목 수를 세어 자동으로 표시합니다.
  tabs.forEach((tab, i) => { tab.querySelector('small').textContent = views[i].querySelectorAll('.paper, .talk').length; });
  window.addEventListener('hashchange', showView);
  showView();
}

// ----- 알약 버튼: 선택한 항목으로 배경이 미끄러짐 -----
for (const pill of document.querySelectorAll('.switch')) {
  const place = () => {
    const chosen = pill.querySelector('[aria-current], [aria-pressed=true]');
    if (!chosen?.offsetWidth) return;
    pill.style.setProperty('--x', chosen.offsetLeft + 'px');
    pill.style.setProperty('--w', chosen.offsetWidth + 'px');
    // 처음 자리는 바로 잡고, 그다음 변경부터 움직입니다.
    requestAnimationFrame(() => requestAnimationFrame(() => pill.classList.add('ready')));
  };
  place();
  new MutationObserver(place).observe(pill, { subtree: true, attributeFilter: ['aria-current', 'aria-pressed'] });
  new ResizeObserver(place).observe(pill);
}

// ----- Research 휴대폰 카드 -----
// 누르면 사진 아래로 설명 전체가 펼쳐지고, 다시 누르면 접힙니다.
for (const card of document.querySelectorAll('.topic')) {
  const more = card.querySelector('.more');
  const title = card.querySelector('h2');
  const text = card.querySelector('p');
  const timing = { duration: 380, easing: 'cubic-bezier(.32, .72, 0, 1)' };
  let motions = [];
  // 카드 위쪽에서 제목 글자까지의 거리
  const titleTop = () => {
    const words = document.createRange();
    words.selectNodeContents(title);
    return words.getBoundingClientRect().top - card.getBoundingClientRect().top;
  };
  card.addEventListener('click', () => {
    // 화살표가 없는 화면(태블릿, PC)이거나 글을 선택하는 중이면 그대로 둡니다.
    if (!more.offsetParent || String(getSelection())) return;
    const height = card.offsetHeight;
    const top = titleTop();
    for (const motion of motions) motion.cancel();
    card.classList.remove('closing');
    const open = card.classList.toggle('open');
    more.setAttribute('aria-expanded', open);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const heights = [{ height: height + 'px' }, { height: card.offsetHeight + 'px' }];
    const endTop = titleTop();
    // 접을 때는 카드가 다 줄어든 뒤에 원래 배치로 돌아갑니다.
    card.classList.toggle('closing', !open);
    const restTop = titleTop();
    const slide = [top, endTop].map(y => ({ transform: 'translateY(' + (y - restTop) + 'px)' }));
    motions = [
      card.animate(heights, timing),
      title.animate(slide, timing),
      text.animate({ opacity: open ? [0, 1] : [1, 0] }, { ...timing, fill: 'forwards' })
    ];
    if (open) return;
    const [shrink, , fade] = motions;
    shrink.onfinish = () => {
      card.classList.remove('closing');
      fade.cancel();
      motions = [text.animate({ opacity: [0, 1] }, 180)];
    };
  });
}

// ----- 논문·발표 하나를 바로 가리키는 주소(works.html#talk-3 등) 처리 -----
function revealTarget() {
  const target = document.getElementById(location.hash.slice(1));
  if (!target) return;
  const year = target.closest('.year');
  if (year) {
    yearSelect.value = year.id;
    filterTalks('All');
  }
  const fold = target.matches('.fold') ? target : target.querySelector(':scope > .fold');
  if (fold) {
    fold.open = true;
    target.scrollIntoView({block: 'nearest'});
  }
}
window.addEventListener('hashchange', revealTarget);
revealTarget();

// ----- 사진 크게 보기와 홈 슬라이드 -----
function enableViewer(dialog) {
  const showcase = document.querySelector('.showcase');
  const slides = Array.from(document.querySelectorAll('.showcase li'), item => ({
    src: item.dataset.src,
    original: item.dataset.original,
    alt: ''
  }));
  const photo = new Image();
  const frame = dialog.querySelector('.full-photo');
  photo.draggable = false;
  frame.append(photo);
  let items = slides;
  let index = 0;
  let drag;
  let moved = false;

  function setZoom(active) {
    frame.setAttribute('aria-pressed', active);
    drag = null;
    moved = false;
  }
  function setOrigin(x, y) {
    const clamp = value => Math.min(1, Math.max(0, value)) * 100 + '%';
    photo.style.transformOrigin = clamp(x) + ' ' + clamp(y);
  }
  frame.addEventListener('click', event => {
    if (event.detail && moved) return;
    if (frame.ariaPressed === 'true') return setZoom(false);
    const box = frame.getBoundingClientRect();
    if (event.detail) setOrigin((event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height);
    else setOrigin(.5, .5);
    setZoom(true);
  });
  frame.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    moved = false;
    if (frame.ariaPressed !== 'true') return;
    frame.setPointerCapture(event.pointerId);
    const [x, y] = getComputedStyle(photo).transformOrigin.split(' ').map(parseFloat);
    drag = { x, y, startX: event.clientX, startY: event.clientY };
  });
  frame.addEventListener('pointermove', event => {
    if (!drag || !frame.hasPointerCapture(event.pointerId)) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!moved && Math.hypot(dx, dy) < 4) return;
    moved = true;
    // 2.5배 확대 상태에서 손가락(마우스)을 따라 사진이 움직이게 하는 계산입니다.
    setOrigin((drag.x - dx / 1.5) / photo.width, (drag.y - dy / 1.5) / photo.height);
  });
  frame.addEventListener('lostpointercapture', () => { drag = null; });

  // 홈 사진 아래의 점 버튼. 사진 수만큼 자동으로 만들어집니다.
  const dots = slides.map((slide, number) => {
    const dot = document.createElement('button');
    dot.setAttribute('aria-label', 'Show photo ' + (number + 1));
    dot.setAttribute('aria-current', number === index);
    dot.addEventListener('click', () => {
      setPlaying(false);
      index = number;
      render();
    });
    showcase.querySelector('.dots').append(dot);
    return dot;
  });

  // 홈 사진 자동 넘김: 6초마다 바뀌고, 방문자가 직접 넘기면 멈춥니다.
  const autoplay = showcase?.querySelector('[data-action="autoplay"]');
  let playing = false;
  let timer;
  let upcoming;
  function restartTimer() {
    clearTimeout(timer);
    if (!playing) return;
    upcoming = new Image();
    upcoming.src = slides[(index + 1) % slides.length].src;
    timer = setTimeout(() => {
      const busy = dialog.open || document.hidden || !upcoming.complete ||
        (matchMedia('(hover: hover)').matches && showcase.querySelector('.stage').matches(':hover')) ||
        showcase.querySelector(':focus-visible:not(.autoplay)');
      if (!busy) {
        index = (index + 1) % slides.length;
        render(900);
      }
      restartTimer();
    }, 6000);
  }
  function setPlaying(active) {
    if (!autoplay) return;
    playing = active;
    autoplay.setAttribute('aria-label', playing ? 'Pause slideshow' : 'Play slideshow');
    autoplay.querySelector('path').setAttribute('d', playing ? 'M8.5 6.5v11M15.5 6.5v11' : 'M9 6.5l9 5.5-9 5.5z');
    // 화면 낭독기에는 방문자가 직접 고른 사진만 알립니다.
    showcase.querySelector('.fig').setAttribute('aria-live', playing ? 'off' : 'polite');
    restartTimer();
  }
  if (autoplay) {
    autoplay.hidden = false;
    autoplay.addEventListener('click', () => setPlaying(!playing));
    showcase.querySelector('.stage').addEventListener('pointerleave', restartTimer);
    showcase.addEventListener('focusout', restartTimer);
    dialog.addEventListener('close', restartTimer);
    setPlaying(!matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function render(fade = 280) {
    const item = items[index];
    if (showcase) {
      const button = showcase.querySelector('.photo');
      const image = button.querySelector('img');
      dots.forEach((dot, number) => dot.setAttribute('aria-current', number === index));
      if (image.getAttribute('src') !== item.src) {
        image.src = item.src;
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
          image.animate([{opacity: .2}, {opacity: 1}], {duration: fade, easing: 'ease-out'});
        }
      }
      image.alt = item.alt;
      button.setAttribute('aria-label', 'Enlarge photo ' + (index + 1));
      showcase.querySelector('.fig').textContent = (index + 1) + ' / ' + slides.length;
    }
    if (dialog.open) {
      setZoom(false);
      photo.src = item.original;
      photo.alt = item.alt;
      dialog.querySelector('.original').href = item.original;
      dialog.querySelector('.position').textContent = (index + 1) + ' / ' + items.length;
    }
  }

  // 사진을 누르면 같은 data-group의 사진끼리 묶어서 크게 보여 줍니다.
  for (const button of document.querySelectorAll('.photo')) {
    button.addEventListener('click', () => {
      if (!showcase) {
        const group = [...document.querySelectorAll('.photo')].filter(other => other.dataset.group === button.dataset.group);
        items = group.map(item => ({
          original: item.dataset.full,
          alt: item.querySelector('img').alt
        }));
        index = group.indexOf(button);
      }
      dialog.showModal();
      render();
      dialog.querySelector('[data-action="close"]').focus();
    });
  }

  function move(step) {
    setPlaying(false);
    index = (index + step + items.length) % items.length;
    render();
  }
  // 이전/다음 버튼, 키보드 화살표, 손가락 밀기
  for (const region of [showcase, dialog].filter(Boolean)) {
    region.querySelector('[data-action="next"]').addEventListener('click', () => move(1));
    region.querySelector('[data-action="prev"]').addEventListener('click', () => move(-1));
    region.addEventListener('keydown', event => {
      if (event.key === 'ArrowRight') move(1);
      if (event.key === 'ArrowLeft') move(-1);
      if (event.target.closest('.dots') && ['ArrowLeft', 'ArrowRight'].includes(event.key)) dots[index].focus();
    });
    let start;
    region.addEventListener('touchstart', event => {
      start = event.touches.length === 1 && frame.ariaPressed !== 'true' ? event.touches[0] : null;
    }, { passive: true });
    region.addEventListener('touchend', event => {
      if (!start) return;
      const dx = event.changedTouches[0].clientX - start.clientX;
      const dy = event.changedTouches[0].clientY - start.clientY;
      if (Math.abs(dx) > 50 && Math.abs(dx) > 2 * Math.abs(dy)) move(dx < 0 ? 1 : -1);
      start = null;
    });
  }
  dialog.addEventListener('close', () => setZoom(false));
  dialog.querySelector('[data-action="close"]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
}

const viewer = document.querySelector('#viewer');
if (viewer) enableViewer(viewer);
