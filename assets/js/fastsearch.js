import * as params from '@params';

const resList = document.getElementById('searchResults');
const sInput = document.getElementById('searchInput');
const statusEl = document.getElementById('searchStatus');

const fuseOpts = params.fuseOpts || {};
const limit = Number(opt('limit', 10)) || 10;
const indexURL = '../index.json';
const initialHint = '输入关键词，可搜索标题、标签、摘要和正文。';

let fuse = null;
let indexReady = false;
let composing = false;
let debounceTimer = null;
let activeIndex = -1;

function opt(name, fallback) {
    const key = name.toLowerCase();
    return fuseOpts[key] ?? fuseOpts[name] ?? fallback;
}

function esc(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function escapeRegExp(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function highlight(text, query) {
    let html = esc(text);
    const terms = query.trim().split(/\s+/).filter(Boolean).sort((a, b) => b.length - a.length);
    for (const term of terms) {
        const re = new RegExp(escapeRegExp(esc(term)), 'gi');
        html = html.replace(re, (match) => '\u0000' + match + '\u0001');
    }
    return html.replace(/\u0000/g, '<mark>').replace(/\u0001/g, '</mark>');
}

function makeSnippet(item, query) {
    const content = String(item.content || '').replace(/\s+/g, ' ').trim();
    const summary = String(item.summary || '').replace(/\s+/g, ' ').trim();
    const source = content || summary;
    const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let index = -1;
    let matchLength = 0;

    for (const term of terms) {
        const found = source.toLowerCase().indexOf(term);
        if (found >= 0 && (index < 0 || found < index)) {
            index = found;
            matchLength = term.length;
        }
    }

    let snippet;
    if (index >= 0) {
        const start = Math.max(0, index - 45);
        const end = Math.min(source.length, index + matchLength + 85);
        snippet = (start > 0 ? '…' : '') + source.slice(start, end) + (end < source.length ? '…' : '');
    } else {
        snippet = summary || source.slice(0, 120);
        if (snippet.length > 140) snippet = snippet.slice(0, 140) + '…';
    }

    return highlight(snippet, query);
}

function sectionLabel(item) {
    return item.sectionTitle || item.section || '';
}

function render(results, query) {
    resList.innerHTML = '';
    activeIndex = -1;

    if (!query) {
        statusEl.textContent = initialHint;
        return;
    }

    if (!results.length) {
        statusEl.textContent = `没有找到与 “${query}” 相关的内容。`;
        return;
    }

    const shown = results.slice(0, limit);
    statusEl.textContent = results.length > limit
        ? `找到 ${results.length} 篇相关文章，显示前 ${limit} 篇。`
        : `找到 ${results.length} 篇相关文章。`;

    const fragment = document.createDocumentFragment();
    for (const { item } of shown) {
        const li = document.createElement('li');
        li.className = 'post-entry search-entry';

        const section = sectionLabel(item);
        const tags = (item.tags || [])
            .map((tag) => `<span class="search-tag">#${esc(tag)}</span>`)
            .join('');
        const meta = [
            item.date ? `<span>${esc(item.date)}</span>` : '',
            tags ? `<span class="search-tags">${tags}</span>` : ''
        ].filter(Boolean).join('');

        li.innerHTML =
            '<header class="entry-header">' +
                `<h2 class="entry-hint-parent">${highlight(item.title || '', query)}</h2>` +
                (section ? `<span class="search-section">${esc(section)}</span>` : '') +
            '</header>' +
            `<p class="search-snippet">${makeSnippet(item, query)}</p>` +
            (meta ? `<footer class="search-meta">${meta}</footer>` : '') +
            `<a class="entry-link" href="${esc(item.permalink)}" aria-label="打开 ${esc(item.title || '文章')}"></a>`;

        fragment.appendChild(li);
    }
    resList.appendChild(fragment);
}

function runSearch() {
    const query = sInput.value.trim();
    if (!query) {
        render([], '');
        return;
    }

    if (!indexReady || !fuse) {
        statusEl.textContent = '搜索索引加载中，请稍候…';
        return;
    }

    render(fuse.search(query), query);
}

function scheduleSearch() {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(runSearch, 120);
}

function setActive(index) {
    const items = resList.querySelectorAll('.search-entry');
    items.forEach((li, i) => li.classList.toggle('focus', i === index));
    activeIndex = index;

    if (index >= 0 && items[index]) {
        const link = items[index].querySelector('.entry-link');
        if (link) link.focus();
    }
}

function reset() {
    sInput.value = '';
    resList.innerHTML = '';
    activeIndex = -1;
    statusEl.textContent = initialHint;
    sInput.focus();
}

async function loadIndex() {
    try {
        const response = await fetch(indexURL);
        if (!response.ok) throw new Error(`search index: ${response.status}`);
        const data = await response.json();

        if (!window.Fuse) throw new Error('Fuse.js not loaded');

        fuse = new window.Fuse(data, {
            isCaseSensitive: opt('isCaseSensitive', false),
            includeScore: opt('includeScore', true),
            minMatchCharLength: opt('minMatchCharLength', 1),
            shouldSort: opt('shouldSort', true),
            findAllMatches: opt('findAllMatches', true),
            keys: opt('keys', ['title', 'tags', 'summary', 'sectionTitle', 'content']),
            location: opt('location', 0),
            threshold: opt('threshold', 0.35),
            distance: opt('distance', 200),
            ignoreLocation: opt('ignoreLocation', true),
            ignoreFieldNorm: true
        });
        indexReady = true;

        if (sInput.value.trim()) runSearch();
    } catch (error) {
        statusEl.textContent = '搜索索引加载失败，请刷新页面后重试。';
        console.error(error);
    }
}

sInput.addEventListener('compositionstart', () => {
    composing = true;
});

sInput.addEventListener('compositionend', () => {
    composing = false;
    scheduleSearch();
});

sInput.addEventListener('input', () => {
    if (!composing) scheduleSearch();
});

sInput.addEventListener('search', () => {
    if (!sInput.value) reset();
});

document.addEventListener('keydown', (event) => {
    const items = resList.querySelectorAll('.search-entry');
    if (!items.length) return;

    if (event.key === 'ArrowDown') {
        event.preventDefault();
        setActive(Math.min(activeIndex + 1, items.length - 1));
    } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        if (activeIndex <= 0) {
            setActive(-1);
            sInput.focus();
        } else {
            setActive(activeIndex - 1);
        }
    } else if (event.key === 'Enter' && activeIndex >= 0) {
        event.preventDefault();
        items[activeIndex].querySelector('.entry-link').click();
    } else if (event.key === 'Escape') {
        reset();
    }
});

sInput.focus();
loadIndex();
