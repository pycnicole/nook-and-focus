import { getTodayKey, bookToMarkdown, downloadFile } from './storage.js';

export function createBookshelfController({ getData, save, onBooksChanged, refreshIcons }) {
  let currentFilter = 'all';
  let searchQuery = '';
  let sortBy = 'updated';
  let activeBookId = null;
  let editingBookId = null;

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function updateDoorUI() {
    const data = getData();
    const doorsWrapper = document.getElementById('cabinet-doors');
    const doorBtnText = document.getElementById('door-btn-text');
    const doorBtn = document.getElementById('btn-toggle-door');
    if (!doorsWrapper) return;

    const closed = data.settings.isDoorClosed;
    doorsWrapper.classList.toggle('is-closed', closed);

    if (doorBtnText) {
      doorBtnText.textContent = closed ? '🔓 打開書櫃門' : '🚪 關上書櫃門';
    }
    if (doorBtn) {
      doorBtn.classList.toggle('border-nook-accent/50', closed);
      doorBtn.classList.toggle('text-nook-accent', closed);
      doorBtn.classList.toggle('text-nook-muted', !closed);
    }
  }

  function setDoorClosed(closed) {
    const data = getData();
    if (data.settings.isDoorClosed === closed) return;
    data.settings.isDoorClosed = closed;
    save();
    updateDoorUI();
  }

  function toggleDoor() {
    const data = getData();
    setDoorClosed(!data.settings.isDoorClosed);
  }

  function getFilteredAndSortedBooks() {
    const { books } = getData();
    const q = searchQuery.trim().toLowerCase();

    let list = books.filter(b => {
      if (currentFilter !== 'all' && b.status !== currentFilter) return false;
      if (q) {
        return b.title.toLowerCase().includes(q) || b.author.toLowerCase().includes(q);
      }
      return true;
    });

    list = [...list];
    if (sortBy === 'focus') {
      list.sort((a, b) => (b.focusMinutes || 0) - (a.focusMinutes || 0));
    } else if (sortBy === 'title') {
      list.sort((a, b) => a.title.localeCompare(b.title, 'zh-Hant'));
    } else {
      list.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    }
    return list;
  }

  function render() {
    const container = document.getElementById('bookshelf-container');
    if (!container) return;

    const { books } = getData();
    const filtered = getFilteredAndSortedBooks();

    const summaryEl = document.getElementById('shelf-summary');
    if (summaryEl) {
      summaryEl.textContent = `目前顯示 ${filtered.length} 本書（總館藏 ${books.length} 本）`;
    }

    const booksPerRow = 7;
    const shelves = [];
    for (let i = 0; i < filtered.length; i += booksPerRow) {
      shelves.push(filtered.slice(i, i + booksPerRow));
    }
    while (shelves.length < 2) {
      shelves.push([]);
    }

    container.innerHTML = shelves
      .map(shelfBooks => {
        if (shelfBooks.length === 0) {
          return `<div class="bookshelf-row"><span class="text-xs text-nook-muted m-auto pb-4">這層書架目前空空的...</span></div>`;
        }
        const spines = shelfBooks
          .map(book => {
            const h = book.height || '146px';
            const w = book.width || '38px';
            const focusHint = book.focusMinutes ? ` · 已專注 ${book.focusMinutes}m` : '';
            return `<div class="book-spine" data-book-id="${book.id}"
              style="background-color: ${book.color}; height: ${h}; width: ${w};"
              title="《${escapeHtml(book.title)}》${focusHint}">
              <span class="book-spine-title">${escapeHtml(book.title)}</span>
            </div>`;
          })
          .join('');
        return `<div class="bookshelf-row">${spines}</div>`;
      })
      .join('');

    container.querySelectorAll('.book-spine').forEach(spine => {
      spine.addEventListener('click', () => {
        const id = spine.getAttribute('data-book-id');
        const book = getData().books.find(b => b.id === id);
        if (book) openDetailModal(book);
      });
    });
  }

  function renderBookNotes(book) {
    const listEl = document.getElementById('modal-notes-list');
    if (!listEl) return;

    const notes = Array.isArray(book.notes) ? book.notes : [];
    if (notes.length === 0) {
      listEl.innerHTML = `<li class="text-xs text-nook-muted text-center py-3">尚未新增任何閱讀摘錄</li>`;
      return;
    }

    listEl.innerHTML = notes
      .map(
        n => `<li class="bg-nook-bg border border-nook-border rounded-xl px-3 py-2.5 flex items-start justify-between gap-2 group">
          <div class="text-xs">
            <span class="text-[10px] text-nook-accent block mb-0.5">${escapeHtml(n.createdAt)}</span>
            <p class="text-nook-text/90 leading-relaxed whitespace-pre-line">${escapeHtml(n.text)}</p>
          </div>
          <button type="button" data-del-note="${n.id}" class="text-nook-muted hover:text-red-400 text-xs opacity-60 group-hover:opacity-100 cursor-pointer shrink-0" title="刪除摘錄">✕</button>
        </li>`
      )
      .join('');

    listEl.querySelectorAll('[data-del-note]').forEach(btn => {
      btn.addEventListener('click', () => {
        const noteId = btn.getAttribute('data-del-note');
        book.notes = book.notes.filter(n => n.id !== noteId);
        book.updatedAt = Date.now();
        save();
        renderBookNotes(book);
      });
    });
  }

  function openDetailModal(book) {
    activeBookId = book.id;
    const statusMap = { read: '已讀完', reading: '閱讀中', wishlist: '想看清單' };

    document.getElementById('modal-book-title').textContent = book.title;
    document.getElementById('modal-book-author').textContent = book.author;
    document.getElementById('modal-book-status').textContent = statusMap[book.status] || '館藏';
    document.getElementById('modal-book-focus').innerHTML =
      `<i data-lucide="clock" class="w-3 h-3 text-nook-accent"></i> 已專注 ${book.focusMinutes || 0} mins`;
    document.getElementById('modal-book-note').textContent = book.note || '尚未寫下閱讀筆記。';

    const coverEl = document.getElementById('modal-book-cover');
    if (coverEl) {
      coverEl.style.backgroundColor = book.color;
      coverEl.textContent = book.title.slice(0, 6);
    }

    renderBookNotes(book);

    const modal = document.getElementById('book-modal');
    if (modal) {
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }
    refreshIcons();
  }

  function closeDetailModal() {
    const modal = document.getElementById('book-modal');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }

  function selectColorSwatch(colorCode) {
    document.querySelectorAll('.color-swatch').forEach(s => {
      const match = s.getAttribute('data-color') === colorCode;
      s.classList.toggle('ring-2', match);
      s.classList.toggle('ring-offset-2', match);
      s.classList.toggle('ring-offset-nook-card', match);
      s.classList.toggle('ring-nook-accent', match);
      s.classList.toggle('opacity-70', !match);
    });
    const colorInput = document.getElementById('input-book-color');
    if (colorInput) colorInput.value = colorCode;
  }

  function openFormModal(bookToEdit = null) {
    const addModal = document.getElementById('add-book-modal');
    const formTitle = document.getElementById('book-form-title');
    const submitBtn = document.getElementById('btn-submit-book');

    if (bookToEdit) {
      editingBookId = bookToEdit.id;
      if (formTitle) formTitle.innerHTML = '<span>✏️ 編輯書籍資訊</span>';
      if (submitBtn) submitBtn.textContent = '儲存修改';
      document.getElementById('input-book-title').value = bookToEdit.title;
      document.getElementById('input-book-author').value = bookToEdit.author;
      document.getElementById('input-book-status').value = bookToEdit.status;
      document.getElementById('input-book-note').value =
        bookToEdit.note === '尚未寫下閱讀筆記。' ? '' : (bookToEdit.note || '');
      selectColorSwatch(bookToEdit.color || '#2C4A52');
    } else {
      editingBookId = null;
      if (formTitle) formTitle.innerHTML = '<span>＋ 放上一本新書</span>';
      if (submitBtn) submitBtn.textContent = '上架到書櫃';
      document.getElementById('add-book-form')?.reset();
      selectColorSwatch('#2C4A52');
    }

    if (addModal) {
      addModal.classList.remove('hidden');
      addModal.classList.add('flex');
    }
  }

  function closeFormModal() {
    const addModal = document.getElementById('add-book-modal');
    if (!addModal) return;
    addModal.classList.add('hidden');
    addModal.classList.remove('flex');
    editingBookId = null;
  }

  function appendNoteToBook(bookId, text) {
    const book = getData().books.find(b => b.id === bookId);
    if (!book || !text.trim()) return false;
    if (!Array.isArray(book.notes)) book.notes = [];
    book.notes.unshift({
      id: 'n_' + Date.now(),
      text: text.trim(),
      createdAt: getTodayKey()
    });
    book.updatedAt = Date.now();
    save();
    return true;
  }

  function bindEvents() {
    document.getElementById('btn-toggle-door')?.addEventListener('click', toggleDoor);
    document.getElementById('cabinet-doors')?.addEventListener('click', () => {
      if (getData().settings.isDoorClosed) toggleDoor();
    });

    document.querySelectorAll('.shelf-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.shelf-tab').forEach(t => {
          t.classList.remove('active', 'bg-nook-accent', 'text-nook-bg', 'font-medium');
          t.classList.add('text-nook-muted');
        });
        tab.classList.add('active', 'bg-nook-accent', 'text-nook-bg', 'font-medium');
        tab.classList.remove('text-nook-muted');
        currentFilter = tab.getAttribute('data-filter');
        render();
      });
    });

    document.getElementById('book-search')?.addEventListener('input', e => {
      searchQuery = e.target.value;
      render();
    });

    document.getElementById('book-sort')?.addEventListener('change', e => {
      sortBy = e.target.value;
      render();
    });

    // 書籍詳情 Modal
    document.getElementById('btn-close-modal')?.addEventListener('click', closeDetailModal);
    document.getElementById('book-modal')?.addEventListener('click', e => {
      if (e.target.id === 'book-modal') closeDetailModal();
    });

    document.getElementById('quick-note-form')?.addEventListener('submit', e => {
      e.preventDefault();
      const input = document.getElementById('quick-note-input');
      const book = getData().books.find(b => b.id === activeBookId);
      if (book && appendNoteToBook(book.id, input.value)) {
        input.value = '';
        renderBookNotes(book);
        render();
      }
    });

    document.getElementById('btn-export-book-md')?.addEventListener('click', () => {
      const book = getData().books.find(b => b.id === activeBookId);
      if (!book) return;
      const safeName = book.title.replace(/[\\/:*?"<>|]/g, '_');
      downloadFile(`${safeName}.md`, bookToMarkdown(book), 'text/markdown;charset=utf-8');
    });

    document.getElementById('btn-delete-book')?.addEventListener('click', () => {
      if (!activeBookId) return;
      const data = getData();
      data.books = data.books.filter(b => b.id !== activeBookId);
      save();
      render();
      onBooksChanged?.();
      closeDetailModal();
    });

    document.getElementById('btn-edit-book')?.addEventListener('click', () => {
      const targetBook = getData().books.find(b => b.id === activeBookId);
      if (!targetBook) return;
      closeDetailModal();
      openFormModal(targetBook);
    });

    // 新增 / 編輯 Modal
    document.getElementById('btn-open-add-book')?.addEventListener('click', () => {
      if (getData().settings.isDoorClosed) setDoorClosed(false);
      openFormModal(null);
    });
    document.getElementById('btn-close-add-modal')?.addEventListener('click', closeFormModal);
    document.getElementById('add-book-modal')?.addEventListener('click', e => {
      if (e.target.id === 'add-book-modal') closeFormModal();
    });

    document.querySelectorAll('.color-swatch').forEach(swatch => {
      swatch.addEventListener('click', () => selectColorSwatch(swatch.getAttribute('data-color')));
    });

    document.getElementById('add-book-form')?.addEventListener('submit', e => {
      e.preventDefault();
      const title = document.getElementById('input-book-title').value.trim();
      const author = document.getElementById('input-book-author').value.trim();
      const status = document.getElementById('input-book-status').value;
      const color = document.getElementById('input-book-color').value;
      const note = document.getElementById('input-book-note').value.trim();
      if (!title || !author) return;

      const data = getData();
      if (editingBookId) {
        const target = data.books.find(b => b.id === editingBookId);
        if (target) {
          target.title = title;
          target.author = author;
          target.status = status;
          target.color = color;
          target.note = note || '尚未寫下閱讀筆記。';
          target.updatedAt = Date.now();
        }
      } else {
        data.books.unshift({
          id: 'b_' + Date.now(),
          title,
          author,
          status,
          color,
          height: `${Math.floor(Math.random() * 20) + 136}px`,
          width: `${Math.floor(Math.random() * 8) + 35}px`,
          note: note || '尚未寫下閱讀筆記。',
          focusMinutes: 0,
          notes: [],
          updatedAt: Date.now()
        });
      }

      save();
      render();
      onBooksChanged?.();
      e.target.reset();
      closeFormModal();
    });
  }

  return {
    render,
    updateDoorUI,
    setDoorClosed,
    toggleDoor,
    appendNoteToBook,
    closeModals: () => {
      closeDetailModal();
      closeFormModal();
    },
    bindEvents
  };
}
