/*
  archive.js: Archive 페이지의 검색과 분류 목록
  종 목록은 archive_hemiptera/coleoptera/neuroptera.html에만 있고, 여기서는 그 내용을 읽어 씁니다.
  종을 추가하거나 고칠 때 이 파일은 건드리지 않아도 됩니다.
*/
const query = document.querySelector('#query');
const tree = document.querySelector('#tree');
const params = new URLSearchParams(location.search);
// 대소문자, 띄어쓰기, 한글 입력 방식 차이를 없애고 비교합니다.
const normalize = value => value.trim().toLowerCase().normalize('NFC').replace(/\s+/g, ' ');

// 목록 HTML에서 종 이름과 상위 분류를 읽어 검색용으로 정리합니다.
function records(root) {
  return Array.from(root.querySelectorAll('.species-item'), node => {
    const ancestors = [];
    let family = '';
    const names = label => Array.from(label.querySelectorAll('.name, .italic-name, .ko-name'), span => span.textContent).join(' ');
    let text = names(node);
    let parent = node.closest('details');
    while (parent) {
      ancestors.push(parent);
      const label = parent.querySelector('summary');
      if (label.querySelector('.rank')?.textContent === 'Family') family = label.querySelector('.name').textContent;
      text += ' ' + names(label);
      parent = parent.parentElement.closest('details');
    }
    return { node, family, ancestors, text: normalize(text) };
  });
}

// ----- 체크리스트 페이지: 검색, 과(Family) 선택, 펼치기/접기 -----
function checklist() {
  const species = records(tree);
  const branches = [...tree.querySelectorAll('details')];
  const defaults = new Set(branches.filter(branch => branch.open));
  const family = document.querySelector('#family');
  const families = new Set(species.map(item => item.family).filter(Boolean));
  for (const name of [...families].sort()) family.add(new Option(name, name));

  function filter() {
    const term = normalize(query.value);
    const filtered = term || family.value;
    const visible = new Set();
    let count = 0;
    for (const item of species) {
      item.node.hidden = !item.text.includes(term) || Boolean(family.value && family.value !== item.family);
      if (!item.node.hidden) {
        count++;
        for (const parent of item.ancestors) visible.add(parent);
      }
    }
    for (const branch of branches) {
      branch.parentElement.hidden = Boolean(filtered && !visible.has(branch));
      branch.open = filtered ? visible.has(branch) : defaults.has(branch);
    }
    document.querySelector('#count').textContent = count ? count + ' of ' + species.length + ' species' : 'No matches';
    // 검색어를 주소에 남겨서 링크로 공유할 수 있게 합니다.
    const url = new URL(location.href);
    for (const [key, value] of [['q', query.value], ['family', family.value]]) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    if (location.protocol !== 'file:') history.replaceState(null, '', url);
  }
  query.addEventListener('input', filter);
  family.addEventListener('change', filter);
  document.querySelector('[data-action="expand"]').onclick = () => {
    for (const branch of branches) branch.open = !branch.parentElement.hidden;
  };
  document.querySelector('[data-action="collapse"]').onclick = () => {
    for (const branch of branches) branch.open = false;
  };
  document.querySelector('[data-action="reset"]').onclick = () => {
    family.value = '';
    query.value = '';
    filter();
    query.focus();
  };
  // 많이 내려가면 "맨 위로" 버튼이 나타납니다.
  const top = document.querySelector('.float');
  window.addEventListener('scroll', () => { top.hidden = window.scrollY < 500; }, { passive: true });
  query.value = params.get('q') || '';
  family.value = params.get('family') || '';
  filter();
  // 첫 화면 검색 결과에서 넘어왔으면 그 종으로 바로 이동합니다.
  const selected = species.find(item => !item.node.hidden &&
    normalize(item.node.querySelector('.italic-name').textContent) === normalize(query.value));
  if (selected && !location.hash) {
    selected.node.tabIndex = -1;
    selected.node.focus({ preventScroll: true });
    selected.node.scrollIntoView({ block: 'center' });
  }
}

// ----- Archive 첫 화면: 세 목록을 한꺼번에 검색 -----
function globalSearch() {
  const results = document.querySelector('#results');
  const status = results.querySelector('p');
  const list = results.querySelector('div');
  const groups = [...document.querySelectorAll('.group')];
  const pages = results.querySelector('.pages');
  let ready;
  const showResults = createPager(pages, () => window.innerWidth <= 860 ? 4 : 6, items => {
    list.replaceChildren();
    for (const { node, group } of items) {
      const row = document.createElement('a');
      const url = new URL(group.href);
      url.searchParams.set('q', node.querySelector('.italic-name').textContent.trim());
      row.href = url;
      const label = document.createElement('span');
      label.append(...node.cloneNode(true).childNodes);
      const name = document.createElement('small');
      name.textContent = group.querySelector('h2').textContent.trim() + ' →';
      row.append(label, name);
      list.append(row);
    }
  });

  async function load(group) {
    const response = await fetch(group.href);
    if (!response.ok) throw Error(response.status);
    const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
    return records(doc).map(item => ({ ...item, group }));
  }

  async function searchAll() {
    const term = normalize(query.value);
    results.hidden = !term;
    showResults([]);
    document.querySelector('.groups').hidden = Boolean(term);
    if (!term) return;
    status.textContent = 'Searching…';
    try {
      ready ??= Promise.all(groups.map(load));
      const items = (await ready).flat();
      if (term !== normalize(query.value)) return;
      const matches = items.filter(item => item.text.includes(term));
      status.textContent = matches.length ? matches.length + ' matching species' : 'No matches';
      showResults(matches);
    } catch {
      document.querySelector('.groups').hidden = false;
      ready = null;
      status.textContent = 'Search unavailable';
    }
  }
  if (params.has('q')) query.value = params.get('q');
  query.addEventListener('input', searchAll);
  window.addEventListener('pageshow', searchAll);
}

// 분류 목록이 있는 페이지면 체크리스트, 아니면 첫 화면입니다.
if (tree) checklist();
else globalSearch();
