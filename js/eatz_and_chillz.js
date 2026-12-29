/* =========================================================
   EATZ & CHILLZ
   MENU MANAGEMENT SYSTEM
   Shared JavaScript
========================================================= */

(() => {
    'use strict';

    const STORAGE_KEY = 'eatz_chillz_menus';
    const SCRIPT_URL = document.currentScript?.src || '';
    const SIDEBAR_PATH = SCRIPT_URL
        ? new URL('../component/sidebar-GM.html', SCRIPT_URL).href
        : '../component/sidebar-GM.html';

    const MAX_IMAGE_SIZE = 2 * 1024 * 1024;
    const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg'];

    const DEFAULT_MENUS = [
        { id: 1, name: 'Kopi Susu Gula Aren', category: 'Kopi', business: 'Coffee Shop', region: 'Yogyakarta', price: 28000, description: 'Kopi susu creamy dengan perpaduan espresso dan gula aren.', image: '' },
        { id: 2, name: 'Cheese Coin Cake', category: 'Makanan', business: 'Dine-in', region: 'Jawa Barat', price: 22000, description: 'Cheese Coin Cake dengan rasa keju yang lezat.', image: '' },
        { id: 3, name: 'Es Teh Manis', category: 'Minuman', business: 'Dine-in', region: 'Sumatra Barat', price: 18000, description: 'Es teh manis yang segar.', image: '' },
        { id: 4, name: 'Milk Tea & Boba', category: 'Minuman', business: 'Express', region: 'Jawa Barat', price: 25000, description: 'Milk tea dengan tambahan boba.', image: '' },
        { id: 5, name: 'Jas Jus Strawberry', category: 'Minuman Instan', business: 'Drink Stall', region: 'Yogyakarta', price: 20000, description: 'Minuman instan rasa strawberry.', image: '' },
        { id: 6, name: 'Kentang Goreng', category: 'Snack', business: 'Snack Stall', region: 'Yogyakarta', price: 16000, description: 'Kentang goreng renyah.', image: '' },
        { id: 7, name: 'Cappuccino', category: 'Kopi', business: 'Coffee Shop', region: 'Jawa Barat', price: 24000, description: 'Kopi cappuccino dengan foam susu.', image: '' },
        { id: 8, name: 'Ayam Bakar Madu', category: 'Makanan', business: 'Dine-in', region: 'Sumatra Barat', price: 32000, description: 'Ayam bakar dengan saus madu.', image: '' },
        { id: 9, name: 'Lemon Tea', category: 'Minuman', business: 'Drink Stall', region: 'Yogyakarta', price: 17000, description: 'Teh lemon segar.', image: '' },
        { id: 10, name: 'Roti Bakar Cokelat', category: 'Snack', business: 'Express', region: 'Jawa Barat', price: 19000, description: 'Roti bakar dengan cokelat.', image: '' }
    ];

    const state = {
        menus: loadMenus(),
        currentPage: 1,
        pageWindowStart: 1,
        uploadedImage: '',
        sidebarPromise: null
    };

    /* =====================================================
       STORAGE
    ===================================================== */

    const BUSINESS_TYPES = [
        'Dine-in',
        'Coffee Shop',
        'Express',
        'Snack Stall',
        'Drink Stall'
    ];

    const CATEGORY_RULES = {
        'Dine-in': ['Makanan', 'Minuman', 'Kopi', 'Snack', 'Minuman Instan'],
        'Coffee Shop': ['Makanan', 'Minuman', 'Kopi', 'Snack', 'Minuman Instan'],
        'Express': ['Makanan', 'Minuman', 'Kopi', 'Snack', 'Minuman Instan'],
        'Snack Stall': ['Snack'],
        'Drink Stall': ['Minuman Instan']
    };

    const MIN_MENU_PRICE = 5000;
    const MAX_MENU_PRICE = 500000;

    function splitMultiField(rawArr, rawStr) {
        if (Array.isArray(rawArr) && rawArr.length) {
            return rawArr.map(v => String(v || '').trim()).filter(Boolean);
        }
        return String(rawStr || '')
            .split(',')
            .map(v => v.trim())
            .filter(Boolean);
    }

    function normalizeMenuRecord(menu) {
        const businesses = splitMultiField(menu.businesses, menu.business);
        const regions = splitMultiField(menu.regions, menu.region);
        const rec = {
            id: Number(menu.id),
            name: String(menu.name || ''),
            category: String(menu.category || ''),
            businesses,
            business: businesses.join(', '),
            regions,
            region: regions.join(', '),
            price: Number(menu.price) || 0,
            description: String(menu.description || ''),
            image: typeof menu.image === 'string' ? menu.image : ''
        };
        if (typeof menu.baseDaily === 'number' && Number.isFinite(menu.baseDaily)) {
            rec.baseDaily = menu.baseDaily;
        }
        return rec;
    }

    function cloneDefaults() {
        return DEFAULT_MENUS.map(menu => normalizeMenuRecord(menu));
    }

    function loadMenus() {
        if (window.EatzMasterData && typeof window.EatzMasterData.getAllMenus === 'function') {
            return window.EatzMasterData.getAllMenus().map(normalizeMenuRecord);
        }
        try {
            const saved = localStorage.getItem(STORAGE_KEY);

            if (!saved) return cloneDefaults();

            const parsed = JSON.parse(saved);

            if (!Array.isArray(parsed)) return cloneDefaults();

            return parsed
                .filter(menu =>
                    menu &&
                    menu.id !== undefined &&
                    typeof menu.name === 'string'
                )
                .map(menu => normalizeMenuRecord(menu));
        } catch (error) {
            console.error('Gagal membaca data menu:', error);
            return cloneDefaults();
        }
    }

    function saveMenus() {
        try {
            if (window.EatzMasterData && typeof window.EatzMasterData.saveAllMenus === 'function') {
                const ok = window.EatzMasterData.saveAllMenus(state.menus);
                if (!ok) throw new Error('Quota or storage error');
                return true;
            }
            localStorage.setItem(STORAGE_KEY, JSON.stringify(state.menus));
            return true;
        } catch (error) {
            console.error('Gagal menyimpan data menu:', error);

            showPopup(
                'error',
                'Penyimpanan Gagal',
                'Data tidak dapat disimpan. Coba gunakan foto yang lebih kecil atau hapus beberapa foto menu.'
            );

            return false;
        }
    }

    function getMenuById(id) {
        return state.menus.find(
            menu => Number(menu.id) === Number(id)
        );
    }

    /* =====================================================
       GENERAL HELPERS
    ===================================================== */

    function money(value) {
        return 'Rp ' + Number(value || 0).toLocaleString('id-ID');
    }

    function escapeHTML(value) {
        return String(value ?? '').replace(/[&<>"']/g, char => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#039;'
        })[char]);
    }

    function showToast(message) {
        const toast = document.getElementById('toast');

        if (!toast) return;

        toast.textContent = message;
        toast.classList.add('show');

        clearTimeout(showToast.timeout);

        showToast.timeout = setTimeout(() => {
            toast.classList.remove('show');
        }, 3000);
    }

    /* =====================================================
       POPUP
    ===================================================== */

    function showPopup(type, title, message, callback = null, options = {}) {
        const overlay = document.getElementById('popupOverlay');

        if (!overlay) {
            alert(`${title}\n\n${message}`);
            if (callback) callback();
            return;
        }

        const card = overlay.querySelector('.popup-card');
        const icon = document.getElementById('popupIcon');
        const heading = document.getElementById('popupTitle');
        const description = document.getElementById('popupMessage');
        const actions = document.getElementById('popupActions');
        const rule = document.getElementById('popupRule');

        const popupType = String(type || '').toLowerCase();
        const isSuccess = popupType === 'success';
        const isRuleError = popupType === 'rule-error';

        if (card) {
            card.classList.remove('success', 'error', 'warning', 'info', 'rule-error');
            card.classList.add(popupType);
            if (isRuleError) card.classList.add('error');
        }

        if (icon) {
            icon.textContent =
                isSuccess ? '✓' :
                popupType === 'warning' ? '!' :
                popupType === 'info' ? 'i' : '×';

            if (isSuccess) {
                icon.style.setProperty('border-color', '#16A34A', 'important');
                icon.style.setProperty('background-color', '#DCFCE7', 'important');
                icon.style.setProperty('color', '#16A34A', 'important');
            } else if (isRuleError || popupType === 'error') {
                icon.style.setProperty('border-color', '#DC2626', 'important');
                icon.style.setProperty('background-color', '#FEE2E2', 'important');
                icon.style.setProperty('color', '#DC2626', 'important');
            } else {
                icon.style.removeProperty('border-color');
                icon.style.removeProperty('background-color');
                icon.style.removeProperty('color');
            }
        }

        if (heading) heading.textContent = title;
        if (description) description.textContent = message;

        if (rule) {
            if (options.showRules) {
                rule.style.display = 'block';
                rule.innerHTML = `
                    <div class="popup-rule-title"><span class="popup-rule-bang">!</span> Aturan Bentuk Usaha:</div>
                    <ul>
                        <li><strong>Snack Stall</strong> hanya dapat menggunakan kategori <strong>Snack</strong></li>
                        <li><strong>Drink Stall</strong> hanya dapat menggunakan kategori <strong>Minuman Instan</strong></li>
                    </ul>
                `;
            } else {
                rule.style.display = 'none';
                rule.innerHTML = '';
            }
        }

        if (actions) {
            actions.innerHTML = '';

            const button = document.createElement('button');
            button.type = 'button';
            button.className = isRuleError ? 'btn btn-rule-fix' : 'btn btn-primary';
            button.textContent = options.buttonText || (callback
                ? 'Kembali ke daftar menu'
                : 'Tutup');

            if (isSuccess) {
                button.style.setProperty('background-color', '#16A34A', 'important');
                button.style.setProperty('border-color', '#16A34A', 'important');
                button.style.setProperty('color', '#FFFFFF', 'important');

                button.addEventListener('mouseenter', function () {
                    this.style.setProperty('background-color', '#15803D', 'important');
                });

                button.addEventListener('mouseleave', function () {
                    this.style.setProperty('background-color', '#16A34A', 'important');
                });
            } else if (isRuleError || popupType === 'error') {
                button.style.setProperty('background-color', '#DC2626', 'important');
                button.style.setProperty('border-color', '#DC2626', 'important');
                button.style.setProperty('color', '#FFFFFF', 'important');

                button.addEventListener('mouseenter', function () {
                    this.style.setProperty('background-color', '#B91C1C', 'important');
                });

                button.addEventListener('mouseleave', function () {
                    this.style.setProperty('background-color', '#DC2626', 'important');
                });
            }

            button.addEventListener('click', () => {
                closePopup();
                if (callback) callback();
            });

            actions.appendChild(button);
        }

        overlay.classList.add('show');
        overlay.setAttribute('aria-hidden', 'false');
    }

    function closePopup() {
        const overlay = document.getElementById('popupOverlay');

        if (!overlay) return;

        overlay.classList.remove('show');
        overlay.setAttribute('aria-hidden', 'true');
    }

    /* =====================================================
       SIDEBAR
    ===================================================== */

    async function initSidebar() {
        const container = document.getElementById('sidebar-container');

        if (!container) {
            console.warn('Elemen #sidebar-container tidak ditemukan.');
            return;
        }

        if (state.sidebarPromise) {
            await state.sidebarPromise;
            return;
        }

        state.sidebarPromise = (async () => {
            try {
                const response = await fetch(SIDEBAR_PATH, {
                    cache: 'no-cache'
                });

                if (!response.ok) {
                    throw new Error(
                        `Sidebar gagal dimuat: ${response.status} ${response.statusText}`
                    );
                }

                container.innerHTML = await response.text();

                initSidebarNavigation();

            } catch (error) {
                console.error('Gagal memuat sidebar:', error);

                container.innerHTML = `
                    <div class="sidebar-error">
                        Sidebar gagal dimuat.
                    </div>
                `;
            }
        })();

        await state.sidebarPromise;
    }

    function initSidebarNavigation() {
        const container = document.getElementById('sidebar-container');
        if (!container) return;

        container.querySelectorAll('.nav-submenu').forEach(sub => {
            sub.hidden = false;
            sub.removeAttribute('hidden');
        });

        if (window.EatzAuth && typeof window.EatzAuth.initSidebar === 'function') {
            window.EatzAuth.initSidebar(container);
            return;
        }

        const normalizePath = (p) => String(p || '').replace(/\\/g, '/').replace(/\/+$/, '').replace(/\.html$/i, '').toLowerCase();
        const currentPath = normalizePath(window.location.pathname);
        const effectivePath = (currentPath.endsWith('/ux1/gm/tambah-menu') || currentPath.endsWith('/ux1/gm/ubah-menu'))
            ? currentPath.replace(/\/ux1\/gm\/(tambah-menu|ubah-menu)$/, '/ux1/gm/kelola-menu')
            : currentPath;

        const links = container.querySelectorAll('a.nav-link, a.nav-subitem');
        links.forEach(link => {
            const href = link.getAttribute('href');
            if (!href || href === '#') return;
            let target;
            try {
                target = new URL(href, window.location.origin);
            } catch {
                return;
            }
            const targetPath = normalizePath(target.pathname);
            const isDashboardDuplicate =
                link.dataset.page === 'Dashboard' &&
                Array.from(links).some(other =>
                    other !== link &&
                    other.getAttribute('href') &&
                    normalizePath(new URL(other.getAttribute('href'), window.location.origin).pathname) === effectivePath
                );
            const active = !isDashboardDuplicate && targetPath === effectivePath;
            link.classList.toggle('active', active);
            if (!active) return;

            const group = link.closest('.nav-group');
            if (group) {
                group.open = true;
                const parent = group.querySelector(':scope > summary, .nav-parent');
                if (parent) {
                    parent.classList.add('active');
                    parent.setAttribute('aria-expanded', 'true');
                }
            }
        });
    }

        /* =====================================================
       FILTER AND SEARCH
    ===================================================== */

    function getFilteredMenus() {
        const search = (
            document.getElementById('search')?.value || ''
        ).toLowerCase().trim();

        const category = document.getElementById('filterCategory')?.value || '';
        const business = document.getElementById('filterBusiness')?.value || '';
        const region = document.getElementById('filterRegion')?.value || '';

        return state.menus.filter(menu => {
            const matchesSearch = menu.name.toLowerCase().includes(search);
            const matchesCategory = !category || menu.category === category;
            const matchesBusiness = !business || (menu.businesses || []).includes(business);
            const matchesRegion = !region || (menu.regions || []).some(r =>
                window.EatzMasterData ? window.EatzMasterData.regionsMatch(r, region) : r === region
            );

            return (
                matchesSearch &&
                matchesCategory &&
                matchesBusiness &&
                matchesRegion
            );
        });
    }

    /* =====================================================
       STATISTICS
    ===================================================== */

    function renderStatistics() {
        const categories = {
            'Makanan': 'countMakanan',
            'Minuman': 'countMinuman',
            'Kopi': 'countKopi',
            'Snack': 'countSnack',
            'Minuman Instan': 'countInstan'
        };

        Object.entries(categories).forEach(([category, id]) => {
            const element = document.getElementById(id);

            if (!element) return;

            element.textContent = state.menus.filter(
                menu => menu.category === category
            ).length;
        });
    }

    /* =====================================================
       TABLE
    ===================================================== */

    function renderCompactTags(items, variant, activeFilter = '') {
        let list = Array.isArray(items) ? items.filter(Boolean) : [];
        const isRegion = variant === 'region';
        const cls = isRegion ? ' region' : '';

        if (activeFilter && list.length > 1) {
            const matchIdx = list.findIndex(item => isRegion && window.EatzMasterData
                ? window.EatzMasterData.regionsMatch(item, activeFilter)
                : String(item).trim().toLowerCase() === String(activeFilter).trim().toLowerCase());
            if (matchIdx > 0) {
                list = [list[matchIdx], ...list.slice(0, matchIdx), ...list.slice(matchIdx + 1)];
            }
        }

        if (!list.length) {
            return `<div class="multi-tags"><span class="multi-tag${cls}">-</span></div>`;
        }

        if (list.length === 1) {
            return `<div class="multi-tags"><span class="multi-tag${cls} multi-tag-primary" title="${escapeHTML(list[0])}">${escapeHTML(list[0])}</span></div>`;
        }

        const remaining = list.length - 1;
        const label = isRegion ? 'Region' : 'Bentuk Usaha';

        return `
            <div class="multi-tags">
                <span class="multi-tag${cls} multi-tag-primary" title="${escapeHTML(list[0])}">${escapeHTML(list[0])}</span>
                <button
                    type="button"
                    class="multi-tag-more${cls}"
                    data-tag-popover="${escapeHTML(variant)}"
                    data-tag-title="${escapeHTML(label)}"
                    data-tag-items="${escapeHTML(JSON.stringify(list))}"
                    title="${escapeHTML(list.join(', '))}"
                    aria-expanded="false"
                    aria-label="Lihat semua ${escapeHTML(label.toLowerCase())} (${list.length})">
                    +${remaining}
                </button>
            </div>
        `;
    }

    function getMultiTagPopover() {
        let pop = document.getElementById('multiTagPopover');
        if (!pop) {
            pop = document.createElement('div');
            pop.id = 'multiTagPopover';
            pop.className = 'multi-popover';
            pop.hidden = true;
            pop.setAttribute('role', 'dialog');
            pop.innerHTML = `
                <div class="multi-popover-header">
                    <span class="multi-popover-title"></span>
                    <button type="button" class="multi-popover-close" aria-label="Tutup">×</button>
                </div>
                <div class="multi-popover-list"></div>
            `;
            document.body.appendChild(pop);

            pop.querySelector('.multi-popover-close')?.addEventListener('click', closeMultiTagPopover);
        }
        return pop;
    }

    function closeMultiTagPopover() {
        const pop = document.getElementById('multiTagPopover');
        if (pop) pop.hidden = true;
        document.querySelectorAll('.multi-tag-more[aria-expanded="true"]').forEach(btn => {
            btn.setAttribute('aria-expanded', 'false');
        });
    }

    function openMultiTagPopover(triggerBtn) {
        const pop = getMultiTagPopover();
        const wasOpen = triggerBtn.getAttribute('aria-expanded') === 'true' && !pop.hidden;
        closeMultiTagPopover();
        if (wasOpen) return;

        let items = [];
        try {
            items = JSON.parse(triggerBtn.dataset.tagItems || '[]');
        } catch (e) {
            items = [];
        }
        if (!items.length) return;

        const isRegion = triggerBtn.dataset.tagPopover === 'region';
        const title = triggerBtn.dataset.tagTitle || (isRegion ? 'Region' : 'Bentuk Usaha');
        const cls = isRegion ? ' region' : '';

        pop.querySelector('.multi-popover-title').textContent = `${title} (${items.length})`;
        pop.querySelector('.multi-popover-list').innerHTML = items
            .map(item => `<span class="multi-tag${cls}">${escapeHTML(item)}</span>`)
            .join('');

        pop.hidden = false;
        triggerBtn.setAttribute('aria-expanded', 'true');

        const rect = triggerBtn.getBoundingClientRect();
        const popRect = pop.getBoundingClientRect();
        const margin = 10;

        let left = rect.left;
        if (left + popRect.width > window.innerWidth - margin) {
            left = Math.max(margin, window.innerWidth - popRect.width - margin);
        }
        left = Math.max(margin, left);

        let top = rect.bottom + 8;
        if (top + popRect.height > window.innerHeight - margin) {
            const above = rect.top - popRect.height - 8;
            if (above >= margin) top = above;
        }

        pop.style.left = `${left}px`;
        pop.style.top = `${top}px`;
    }

    function renderTable() {
        closeMultiTagPopover();
        const tbody = document.getElementById('menuRows');

        if (!tbody) return;

        const pageSize = Math.max(
            1,
            Number(document.getElementById('pageSize')?.value || 5)
        );

        const data = getFilteredMenus();
        const activeBusiness = document.getElementById('filterBusiness')?.value || '';
        const activeRegion = document.getElementById('filterRegion')?.value || '';
        const totalPages = Math.max(1, Math.ceil(data.length / pageSize));

        state.currentPage = Math.min(
            Math.max(1, state.currentPage),
            totalPages
        );

        const start = (state.currentPage - 1) * pageSize;
        const displayed = data.slice(start, start + pageSize);

        if (!displayed.length) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="7">
                        <div class="empty-state">
                            Tidak ada menu yang sesuai dengan pencarian.
                        </div>
                    </td>
                </tr>
            `;
        } else {
            tbody.innerHTML = displayed.map((menu, index) => `
                <tr>
                    <td class="number">${start + index + 1}</td>

                    <td>
                        <span class="menu-name">
                            ${escapeHTML(menu.name)}
                        </span>
                    </td>

                    <td>
                        <span class="category">
                            ${escapeHTML(menu.category)}
                        </span>
                    </td>

                    <td>
                        ${renderCompactTags(menu.businesses, 'business', activeBusiness)}
                    </td>
                    <td>
                        ${renderCompactTags(menu.regions, 'region', activeRegion)}
                    </td>
                    <td class="price">${money(menu.price)}</td>

                    <td>
                        <div class="actions">
                            <button
                                type="button"
                                class="icon-btn detail"
                                data-action="detail"
                                data-id="${Number(menu.id)}"
                                title="Lihat Detail"
                                aria-label="Lihat detail menu">

                                <svg viewBox="0 0 24 24" aria-hidden="true">
                                    <path d="M2.5 12s3.3-6 9.5-6 9.5 6 9.5 6-3.3 6-9.5 6-9.5-6-9.5-6Z"/>
                                    <circle cx="12" cy="12" r="2.7"/>
                                </svg>
                            </button>

                            <button
                                type="button"
                                class="icon-btn edit"
                                data-action="edit"
                                data-id="${Number(menu.id)}"
                                title="Ubah Menu"
                                aria-label="Ubah menu">

                                <svg viewBox="0 0 24 24" aria-hidden="true">
                                    <path d="m14 5 5 5"/>
                                    <path d="M4 20l4.5-1 11-11a2.1 2.1 0 0 0-3-3l-11 11L4 20Z"/>
                                    <path d="M13 6l5 5"/>
                                </svg>
                            </button>

                            <button
                                type="button"
                                class="icon-btn delete"
                                data-action="delete"
                                data-id="${Number(menu.id)}"
                                title="Hapus Menu"
                                aria-label="Hapus menu">

                                <svg viewBox="0 0 24 24" aria-hidden="true">
                                    <path d="M4 7h16"/>
                                    <path d="M9 7V4h6v3"/>
                                    <path d="m6 7 1 14h10l1-14"/>
                                    <path d="M10 11v6m4-6v6"/>
                                </svg>
                            </button>
                        </div>
                    </td>
                </tr>
            `).join('');
        }

        const info = document.getElementById('tableInfo');

        if (info) {
            info.textContent = data.length
                ? `Menampilkan ${start + 1} sampai ${Math.min(start + pageSize, data.length)} dari ${data.length} data`
                : 'Menampilkan 0 sampai 0 dari 0 data';
        }

        renderMenuPagination(totalPages, data.length);
        renderStatistics();
    }

    function renderMenuPagination(totalPages, totalItems) {
        const container = document.getElementById('paginationContainer');
        if (!container) return;
        container.innerHTML = '';

        const MAX_PAGE_BOXES = 5;
        if (totalPages <= MAX_PAGE_BOXES) {
            state.pageWindowStart = 1;
        } else {
            const maxStart = totalPages - MAX_PAGE_BOXES + 1;
            if (state.pageWindowStart > maxStart) state.pageWindowStart = maxStart;
            if (state.pageWindowStart < 1) state.pageWindowStart = 1;
            if (state.currentPage < state.pageWindowStart) {
                state.pageWindowStart = state.currentPage;
            } else if (state.currentPage > state.pageWindowStart + MAX_PAGE_BOXES - 1) {
                state.pageWindowStart = state.currentPage - MAX_PAGE_BOXES + 1;
            }
        }

        const windowEnd = Math.min(totalPages, state.pageWindowStart + MAX_PAGE_BOXES - 1);

        const prevBtn = document.createElement('button');
        prevBtn.type = 'button';
        prevBtn.className = 'page-arrow';
        prevBtn.textContent = '‹';
        prevBtn.title = 'Halaman sebelumnya';
        prevBtn.setAttribute('aria-label', 'Halaman sebelumnya');
        prevBtn.disabled = state.currentPage <= 1 || totalItems === 0;
        prevBtn.addEventListener('click', () => {
            if (state.currentPage > 1) {
                state.currentPage--;
                renderTable();
            }
        });
        container.appendChild(prevBtn);

        for (let p = state.pageWindowStart; p <= windowEnd; p++) {
            const numBtn = document.createElement('button');
            numBtn.type = 'button';
            numBtn.className = 'page-number' + (p === state.currentPage ? ' active' : '');
            numBtn.textContent = String(p);
            numBtn.setAttribute('aria-label', `Halaman ${p}`);
            numBtn.addEventListener('click', () => {
                state.currentPage = p;
                renderTable();
            });
            container.appendChild(numBtn);
        }

        const nextBtn = document.createElement('button');
        nextBtn.type = 'button';
        nextBtn.className = 'page-arrow';
        nextBtn.textContent = '›';
        nextBtn.title = 'Halaman berikutnya';
        nextBtn.setAttribute('aria-label', 'Halaman berikutnya');
        nextBtn.disabled = state.currentPage >= totalPages || totalItems === 0;
        nextBtn.addEventListener('click', () => {
            if (state.currentPage < totalPages) {
                state.currentPage++;
                renderTable();
            }
        });
        container.appendChild(nextBtn);
    }

    function changePage(direction) {
        const data = getFilteredMenus();

        const pageSize = Math.max(
            1,
            Number(document.getElementById('pageSize')?.value || 5)
        );

        const totalPages = Math.max(1, Math.ceil(data.length / pageSize));

        state.currentPage += Number(direction) || 0;
        state.currentPage = Math.min(
            Math.max(state.currentPage, 1),
            totalPages
        );

        document.getElementById('pageSize')?.addEventListener('change', syncRowsDropdown);

        initRowsDropdown();
        renderTable();
    }

    function resetFilters() {
        [
            'search',
            'filterCategory',
            'filterBusiness',
            'filterRegion'
        ].forEach(id => {
            const element = document.getElementById(id);

            if (element) element.value = '';
        });

        state.currentPage = 1;

        document.getElementById('pageSize')?.addEventListener('change', syncRowsDropdown);

        initRowsDropdown();
        renderTable();
        syncDropdowns();
    }

    function initListPage() {
        const tbody = document.getElementById('menuRows');

        if (!tbody) return;

        if (window.EatzMasterData) {
            window.EatzMasterData.populateRegionSelect(document.getElementById('filterRegion'), 'Semua Region');
        }

        document.getElementById('pageSize')?.addEventListener('change', syncRowsDropdown);

        initRowsDropdown();
        renderTable();

        [
            'search',
            'filterCategory',
            'filterBusiness',
            'filterRegion',
            'pageSize'
        ].forEach(id => {
            const element = document.getElementById(id);

            if (!element || element.dataset.menuBound === 'true') return;

            element.dataset.menuBound = 'true';

            element.addEventListener(
                id === 'search' ? 'input' : 'change',
                () => {
                    state.currentPage = 1;
                    document.getElementById('pageSize')?.addEventListener('change', syncRowsDropdown);

        initRowsDropdown();
        renderTable();
                    syncDropdowns();
                }
            );
        });

        if (tbody.dataset.menuBound !== 'true') {
            tbody.dataset.menuBound = 'true';

            tbody.addEventListener('click', event => {
                const tagMoreBtn = event.target.closest('[data-tag-popover]');
                if (tagMoreBtn) {
                    event.stopPropagation();
                    openMultiTagPopover(tagMoreBtn);
                    return;
                }

                const button = event.target.closest('[data-action]');

                if (!button) return;

                const id = Number(button.dataset.id);
                const action = button.dataset.action;

                if (action === 'detail') viewMenu(id);
                if (action === 'edit') goToEdit(id);
                if (action === 'delete') confirmDelete(id);
            });
        }

        if (document.body.dataset.multiTagPopoverBound !== 'true') {
            document.body.dataset.multiTagPopoverBound = 'true';

            document.addEventListener('click', event => {
                if (!event.target.closest('#multiTagPopover') && !event.target.closest('[data-tag-popover]')) {
                    closeMultiTagPopover();
                }
            });

            document.addEventListener('keydown', event => {
                if (event.key === 'Escape') {
                    closeMultiTagPopover();
                }
            });

            window.addEventListener('resize', closeMultiTagPopover);
            document.querySelector('.table-scroll')?.addEventListener('scroll', closeMultiTagPopover);
        }
    }

        /* =====================================================
       FORM VALIDATION
    ===================================================== */

    function getCheckedValues(groupId) {
        const box = document.getElementById(groupId);
        if (!box) return [];
        return Array.from(box.querySelectorAll('input[type="checkbox"]:checked:not([data-select-all])'))
            .map(cb => cb.value)
            .filter(Boolean);
    }

    function setCheckedValues(groupId, values, selectAllId) {
        const box = document.getElementById(groupId);
        if (!box) return;
        const set = new Set((values || []).map(v => String(v).trim()));
        const boxes = Array.from(box.querySelectorAll('input[type="checkbox"]:not([data-select-all])'));
        boxes.forEach(cb => {
            cb.checked = set.has(cb.value) ||
                (window.EatzMasterData && Array.from(set).some(s => window.EatzMasterData.regionsMatch(s, cb.value)));
        });
        const allCb = selectAllId ? document.getElementById(selectAllId) : null;
        if (allCb) {
            allCb.checked = boxes.length > 0 && boxes.every(cb => cb.checked);
        }
    }

    function hasBusinessCategoryConflict(businesses) {
        return Array.isArray(businesses) &&
            businesses.includes('Snack Stall') &&
            businesses.includes('Drink Stall');
    }

    function getAllowedCategoriesForBusinesses(businesses) {
        if (!businesses || businesses.length === 0) return [];
        const allCats = ['Makanan', 'Minuman', 'Kopi', 'Snack', 'Minuman Instan'];
        return allCats.filter(cat =>
            businesses.every(b => (CATEGORY_RULES[b] || []).includes(cat))
        );
    }

    function validateMenu(data) {
        if (!data.name) {
            return { message: 'Nama menu wajib diisi.' };
        }

        if (window.EatzValidators && window.EatzValidators.hasDigits(data.name)) {
            return { message: 'Nama menu tidak boleh mengandung angka!' };
        }

        if (!data.businesses || data.businesses.length === 0) {
            return { message: 'Pilih minimal satu Jenis Bentuk Usaha.' };
        }

        if (!data.regions || data.regions.length === 0) {
            return { message: 'Pilih minimal satu Region.' };
        }

        if (hasBusinessCategoryConflict(data.businesses)) {
            return {
                ruleError: true,
                message: 'Menu tidak dapat ditambahkan karena tidak sesuai aturan bentuk usaha'
            };
        }

        if (!data.category) {
            return { message: 'Kategori menu wajib dipilih.' };
        }

        const allowedCats = getAllowedCategoriesForBusinesses(data.businesses);
        if (!allowedCats.includes(data.category)) {
            return {
                ruleError: true,
                message: 'Menu tidak dapat ditambahkan karena tidak sesuai aturan bentuk usaha'
            };
        }

        if (!Number.isFinite(data.price) || data.price < MIN_MENU_PRICE || data.price > MAX_MENU_PRICE) {
            return { message: `Harga menu minimal Rp ${formatNumberWithDots(MIN_MENU_PRICE)} dan maksimal Rp ${formatNumberWithDots(MAX_MENU_PRICE)}.` };
        }

        return null;
    }

    function getFormData() {
        const priceValue = document.getElementById('menuPrice')?.value || '';
        const cleanPrice = priceValue.replace(/\D/g, '');
        const businessSelect = document.getElementById('menuBusiness');
        const regionSelect = document.getElementById('menuRegion');

        const businesses = document.getElementById('businessCheckboxGrid')
            ? getCheckedValues('businessCheckboxGrid')
            : (businessSelect?.value ? [businessSelect.value] : []);

        const regions = document.getElementById('regionCheckboxGrid')
            ? getCheckedValues('regionCheckboxGrid')
            : (regionSelect?.value ? [regionSelect.value] : []);

        return {
            name: document.getElementById('menuName')?.value.trim() || '',
            businesses,
            business: businesses.join(', '),
            regions,
            region: regions.join(', '),
            category: document.getElementById('menuCategory')?.value || '',
            price: Number(cleanPrice),
            description: document.getElementById('menuDescription')?.value.trim() || '',
            image: state.uploadedImage
        };
    }

    /* =====================================================
       IMAGE PREVIEW
    ===================================================== */

    function setImagePreview(image) {
        const preview = document.getElementById('imagePreview');
        const upload = document.getElementById('uploadBox');
        const placeholder = document.getElementById('uploadPlaceholder');

        if (preview && image) {
            preview.src = image;
            preview.hidden = false;

            placeholder?.classList.add('hidden');
            upload?.classList.add('has-image');
        } else {
            if (preview) {
                preview.removeAttribute('src');
                preview.hidden = true;
            }

            placeholder?.classList.remove('hidden');
            upload?.classList.remove('has-image');
        }
    }

    function formatNumberWithDots(value) {
        const digits = String(value ?? '').replace(/\D/g, '');
        if (!digits) return '';
        const cleaned = digits.replace(/^0+(?=\d)/, '');
        return cleaned.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    }

    function setFormData(menu) {
        const fields = {
            menuName: menu.name,
            menuBusiness: menu.business,
            menuRegion: menu.region,
            menuCategory: menu.category,
            menuPrice: formatNumberWithDots(menu.price || 0),
            menuDescription: menu.description
        };

        Object.entries(fields).forEach(([id, value]) => {
            const element = document.getElementById(id);

            if (element) element.value = value ?? '';
        });

        if (document.getElementById('businessCheckboxGrid')) {
            const bizVals = menu.businesses || splitMultiField(null, menu.business);
            setCheckedValues('businessCheckboxGrid', bizVals, 'selectAllBusiness');
            updateScopeCounter('businessCheckboxGrid', 'businessCountBadge', 'businessDropdownLabel', 'Pilih Bentuk Usaha');
            refreshRegionsForSelectedBusinesses();
        }
        if (document.getElementById('regionCheckboxGrid')) {
            setCheckedValues('regionCheckboxGrid', menu.regions || splitMultiField(null, menu.region), 'selectAllRegion');
            updateScopeCounter('regionCheckboxGrid', 'regionCountBadge', 'regionDropdownLabel', 'Pilih Region');
        }

        state.uploadedImage = menu.image || '';

        updateCategoryOptions(menu.category);
        setImagePreview(state.uploadedImage);
        updateDescriptionCounter();
    }

    function updateDescriptionCounter() {
        const description = document.getElementById('menuDescription');
        const counter = document.getElementById('descriptionCounter');

        if (!description || !counter) return;

        const maxLength = description.maxLength > 0
            ? description.maxLength
            : 500;

        counter.textContent = `${description.value.length}/${maxLength}`;
    }

    function updateScopeCounter(gridId, badgeId, labelId, placeholderText) {
        const badge = document.getElementById(badgeId);
        const labelEl = document.getElementById(labelId);
        const checked = getCheckedValues(gridId);
        if (badge) badge.textContent = `${checked.length} dipilih`;
        if (labelEl) {
            const totalCbs = document.querySelectorAll(`#${gridId} input[type="checkbox"]:not([data-select-all])`).length;
            if (checked.length === 0) {
                labelEl.textContent = placeholderText;
                labelEl.classList.add('placeholder');
            } else if (totalCbs > 0 && checked.length === totalCbs) {
                labelEl.textContent = `Semua terpilih (${checked.length})`;
                labelEl.classList.remove('placeholder');
            } else if (checked.length <= 2) {
                labelEl.textContent = checked.join(', ');
                labelEl.classList.remove('placeholder');
            } else {
                labelEl.textContent = `${checked.slice(0, 2).join(', ')} (+${checked.length - 2} lainnya)`;
                labelEl.classList.remove('placeholder');
            }
        }
    }

    function closeMultiDropdowns(except = null) {
        document.querySelectorAll('.multi-dropdown.open').forEach(dd => {
            if (dd === except) return;
            dd.classList.remove('open');
            dd.querySelector('.multi-dropdown-trigger')?.setAttribute('aria-expanded', 'false');
        });
    }

    function refreshRegionsForSelectedBusinesses() {
        const regionGrid = document.getElementById('regionCheckboxGrid');
        const allRegCb = document.getElementById('selectAllRegion');
        if (!regionGrid) return;

        const selectedBusinesses = getCheckedValues('businessCheckboxGrid');
        const previouslyChecked = new Set(getCheckedValues('regionCheckboxGrid'));

        if (selectedBusinesses.length === 0) {
            regionGrid.innerHTML = `<div class="scope-empty">Pilih minimal 1 Jenis Bentuk Usaha terlebih dahulu untuk melihat region yang tersedia.</div>`;
            if (allRegCb) {
                allRegCb.checked = false;
                allRegCb.disabled = true;
            }
            updateScopeCounter('regionCheckboxGrid', 'regionCountBadge', 'regionDropdownLabel', 'Pilih Bentuk Usaha dahulu');
            return;
        }

        const regions = window.EatzMasterData
            ? window.EatzMasterData.getRegionNamesForBusinesses(selectedBusinesses)
            : [];

        if (regions.length === 0) {
            regionGrid.innerHTML = `<div class="scope-empty">Tidak ada region dengan bentuk usaha terpilih.</div>`;
            if (allRegCb) {
                allRegCb.checked = false;
                allRegCb.disabled = true;
            }
            updateScopeCounter('regionCheckboxGrid', 'regionCountBadge', 'regionDropdownLabel', 'Tidak ada region tersedia');
            return;
        }

        if (allRegCb) allRegCb.disabled = false;

        regionGrid.innerHTML = regions.map(name => {
            const keepChecked = previouslyChecked.has(name) ||
                (window.EatzMasterData && Array.from(previouslyChecked).some(p => window.EatzMasterData.regionsMatch(p, name)));
            return `
                <label class="scope-cb-item">
                    <input type="checkbox" name="menuRegionCb" value="${escapeHTML(name)}" ${keepChecked ? 'checked' : ''}>
                    <span>${escapeHTML(name)}</span>
                </label>
            `;
        }).join('');

        const cbs = Array.from(regionGrid.querySelectorAll('input[type="checkbox"]'));
        if (allRegCb) allRegCb.checked = cbs.length > 0 && cbs.every(c => c.checked);
        updateScopeCounter('regionCheckboxGrid', 'regionCountBadge', 'regionDropdownLabel', 'Pilih Region');
    }

    function renderCheckboxScopes() {
        refreshRegionsForSelectedBusinesses();

        const initDropdownToggle = (dropdownId, triggerId) => {
            const dd = document.getElementById(dropdownId);
            const trigger = document.getElementById(triggerId);
            if (!dd || !trigger || trigger.dataset.menuBound === 'true') return;
            trigger.dataset.menuBound = 'true';
            trigger.addEventListener('click', e => {
                e.stopPropagation();
                closeDropdowns();
                const opening = !dd.classList.contains('open');
                closeMultiDropdowns(opening ? dd : null);
                dd.classList.toggle('open', opening);
                trigger.setAttribute('aria-expanded', String(opening));
            });
            dd.querySelector('.multi-dropdown-menu')?.addEventListener('click', e => {
                e.stopPropagation();
            });
        };

        initDropdownToggle('businessDropdown', 'businessDropdownTrigger');
        initDropdownToggle('regionDropdown', 'regionDropdownTrigger');

        if (document.body.dataset.multiDropdownBound !== 'true') {
            document.body.dataset.multiDropdownBound = 'true';
            document.addEventListener('click', e => {
                if (!e.target.closest('.multi-dropdown')) {
                    closeMultiDropdowns();
                }
            });
            document.addEventListener('keydown', e => {
                if (e.key === 'Escape') closeMultiDropdowns();
            });
        }

        const bindGroup = (gridId, selectAllId, badgeId, labelId, placeholderText, onChange) => {
            const grid = document.getElementById(gridId);
            const allCb = document.getElementById(selectAllId);
            if (!grid) return;

            const syncAll = () => {
                const cbs = Array.from(grid.querySelectorAll('input[type="checkbox"]'));
                if (allCb) allCb.checked = cbs.length > 0 && cbs.every(c => c.checked);
                updateScopeCounter(gridId, badgeId, labelId, placeholderText);
                if (onChange) onChange();
            };

            grid.addEventListener('change', syncAll);
            if (allCb && allCb.dataset.menuBound !== 'true') {
                allCb.dataset.menuBound = 'true';
                allCb.addEventListener('change', () => {
                    grid.querySelectorAll('input[type="checkbox"]').forEach(cb => {
                        cb.checked = allCb.checked;
                    });
                    syncAll();
                });
            }
            syncAll();
        };

        bindGroup('businessCheckboxGrid', 'selectAllBusiness', 'businessCountBadge', 'businessDropdownLabel', 'Pilih Bentuk Usaha', () => {
            refreshRegionsForSelectedBusinesses();
            updateCategoryOptions();
        });
        bindGroup('regionCheckboxGrid', 'selectAllRegion', 'regionCountBadge', 'regionDropdownLabel', 'Pilih Bentuk Usaha dahulu');
    }

    function submitMenu(event) {
        event.preventDefault();

        const form = document.getElementById('menuForm');
        if (!form) return;

        const data = getFormData();
        const editId = Number(form.dataset.editId || 0);
        const existingMenu = editId ? getMenuById(editId) : null;

        const validation = validateMenu(data);

        if (validation) {
            if (validation.ruleError) {
                showPopup(
                    'rule-error',
                    editId ? 'Gagal Mengubah Menu' : 'Gagal Menambahkan Menu',
                    editId
                        ? 'Menu tidak dapat diubah karena tidak sesuai aturan bentuk usaha'
                        : 'Menu tidak dapat ditambahkan karena tidak sesuai aturan bentuk usaha',
                    null,
                    { showRules: true, buttonText: 'Perbaiki lagi Formnya' }
                );
            } else {
                showPopup('error', 'Data Menu Belum Valid', validation.message || validation);
            }
            return;
        }

        if (!data.description) {
            showPopup('error', 'Data Menu Belum Valid', 'Deskripsi menu wajib diisi.');
            return;
        }

        if (!data.image && !existingMenu?.image) {
            showPopup(
                'error',
                'Foto Menu Belum Diunggah',
                'Silakan pilih foto menu terlebih dahulu.'
            );
            return;
        }

        if (!data.image && existingMenu?.image) {
            data.image = existingMenu.image;
        }

        if (editId) {
            const index = state.menus.findIndex(
                menu => Number(menu.id) === editId
            );

            if (index === -1) {
                showPopup(
                    'error',
                    'Menu Tidak Ditemukan',
                    'Data menu tidak tersedia.'
                );
                return;
            }

            state.menus[index] = {
                ...state.menus[index],
                ...data
            };
        } else {
            const nextId = state.menus.reduce(
                (max, menu) => Math.max(max, Number(menu.id) || 0),
                0
            ) + 1;

            state.menus.unshift({
                id: nextId,
                ...data
            });
        }

        if (!saveMenus()) return;

        showPopup(
            'success',
            editId ? 'Menu Berhasil Diubah' : 'Menu Berhasil Ditambahkan',
            editId
                ? 'Perubahan menu berhasil disimpan dan diperbarui di daftar menu.'
                : 'Menu baru berhasil disimpan dan kini tersedia di daftar menu.',
            backToList
        );
    }

    function initFormPage() {
        const form = document.getElementById('menuForm');

        if (!form) return;

        renderCheckboxScopes();

        if (form.dataset.menuBound !== 'true') {
            form.dataset.menuBound = 'true';
            form.addEventListener('submit', submitMenu);
        }

        const menuNameInput = document.getElementById('menuName');
        if (menuNameInput && menuNameInput.dataset.menuBound !== 'true') {
            menuNameInput.dataset.menuBound = 'true';
            menuNameInput.addEventListener('input', () => {
                if (window.EatzValidators && window.EatzValidators.hasDigits(menuNameInput.value)) {
                    menuNameInput.setCustomValidity('Nama menu tidak boleh mengandung angka!');
                    menuNameInput.classList.add('is-invalid');
                } else {
                    menuNameInput.setCustomValidity('');
                    menuNameInput.classList.remove('is-invalid');
                }
            });
        }

        const menuPriceInput = document.getElementById('menuPrice');
        if (menuPriceInput && menuPriceInput.dataset.menuBound !== 'true') {
            menuPriceInput.dataset.menuBound = 'true';
            menuPriceInput.addEventListener('input', () => {
                const formatted = formatNumberWithDots(menuPriceInput.value);
                menuPriceInput.value = formatted;
                const digits = formatted.replace(/\D/g, '');
                const num = Number(digits);
                if (digits && (num < MIN_MENU_PRICE || num > MAX_MENU_PRICE)) {
                    menuPriceInput.setCustomValidity(`Harga harus antara Rp ${formatNumberWithDots(MIN_MENU_PRICE)} sampai Rp ${formatNumberWithDots(MAX_MENU_PRICE)}.`);
                    menuPriceInput.classList.add('is-invalid');
                } else {
                    menuPriceInput.setCustomValidity('');
                    menuPriceInput.classList.remove('is-invalid');
                }
            });
        }

        const imageInput = document.getElementById('menuImage');

        if (imageInput && imageInput.dataset.menuBound !== 'true') {
            imageInput.dataset.menuBound = 'true';

            imageInput.addEventListener('change', event => {
                const file = event.target.files?.[0];

                if (!file) return;

                if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
                    showPopup(
                        'error',
                        'Format Foto Tidak Sesuai',
                        'Gunakan format PNG, JPG, atau JPEG.'
                    );

                    imageInput.value = '';
                    return;
                }

                if (file.size > MAX_IMAGE_SIZE) {
                    showPopup(
                        'error',
                        'Ukuran Foto Terlalu Besar',
                        'Ukuran foto maksimal 2 MB.'
                    );

                    imageInput.value = '';
                    return;
                }

                const reader = new FileReader();

                reader.onload = result => {
                    state.uploadedImage = String(
                        result.target?.result || ''
                    );

                    setImagePreview(state.uploadedImage);
                };

                reader.onerror = () => {
                    showPopup(
                        'error',
                        'Foto Gagal Dibaca',
                        'Silakan pilih ulang foto menu.'
                    );

                    imageInput.value = '';
                };

                reader.readAsDataURL(file);
            });
        }

        const description = document.getElementById('menuDescription');

        if (description && description.dataset.menuBound !== 'true') {
            description.dataset.menuBound = 'true';
            description.addEventListener('input', updateDescriptionCounter);
        }

        const isEditPage = /ubah-menu/i.test(window.location.pathname);
        let editId = new URLSearchParams(location.search).get('id');

        if (!editId && isEditPage) {
            try {
                editId = sessionStorage.getItem('eatz_edit_menu_id') || localStorage.getItem('eatz_edit_menu_id') || '';
            } catch {}
        }

        if (editId) {
            const menu = getMenuById(editId);

            if (!menu) {
                showPopup(
                    'error',
                    'Menu Tidak Ditemukan',
                    'Data menu yang ingin diubah tidak ditemukan.',
                    backToList
                );

                return;
            }

            try {
                sessionStorage.setItem('eatz_edit_menu_id', String(menu.id));
                localStorage.setItem('eatz_edit_menu_id', String(menu.id));
            } catch {}

            form.dataset.editId = menu.id;

            setFormData(menu);

            const title = document.getElementById('formTitle');
            const subtitle = document.getElementById('formSubtitle');
            const button = document.getElementById('saveButton');

            if (title) title.textContent = 'Ubah Menu';

            if (subtitle) {
                subtitle.textContent = 'Perbarui informasi menu yang sudah terdaftar.';
            }

            if (button) button.textContent = 'Simpan Perubahan';
        }

        const business = document.getElementById('menuBusiness');

        if (business && business.dataset.menuBound !== 'true') {
            business.dataset.menuBound = 'true';
            business.addEventListener('change', updateCategoryOptions);
        }

        updateCategoryOptions();
        updateDescriptionCounter();
    }

    function updateCategoryOptions(preferredCategory) {
        const business = document.getElementById('menuBusiness');
        const category = document.getElementById('menuCategory');
        const conflictWarn = document.getElementById('businessConflictWarning');

        if (!category) return;

        const selectedBusinesses = document.getElementById('businessCheckboxGrid')
            ? getCheckedValues('businessCheckboxGrid')
            : (business?.value ? [business.value] : []);

        const conflict = hasBusinessCategoryConflict(selectedBusinesses);
        if (conflictWarn) {
            conflictWarn.style.display = conflict ? 'block' : 'none';
        }

        const allowedCategories = getAllowedCategoriesForBusinesses(selectedBusinesses);
        const currentVal = preferredCategory !== undefined ? preferredCategory : category.value;

        category.disabled = selectedBusinesses.length === 0;

        [...category.options].forEach(option => {
            if (!option.value) return;
            option.disabled = conflict ? false : !allowedCategories.includes(option.value);
        });

        if (conflict) {
            if (currentVal && [...category.options].some(o => o.value === currentVal)) {
                category.value = currentVal;
            }
        } else if (currentVal && allowedCategories.includes(currentVal)) {
            category.value = currentVal;
        } else if (category.selectedOptions[0]?.disabled || selectedBusinesses.length === 0) {
            category.value = '';
        }

        syncDropdowns();
    }

        /* =====================================================
       DETAIL MENU
    ===================================================== */

    function viewMenu(id) {
        const menu = getMenuById(id);

        if (!menu) return;

        showPopup(
            'info',
            menu.name,
            `Kategori: ${menu.category}
Bentuk usaha: ${menu.business}
Region: ${menu.region}
Harga: ${money(menu.price)}
Deskripsi: ${menu.description || '-'}`
        );
    }

    /* =====================================================
       EDIT MENU
    ===================================================== */

    function goToEdit(id) {
        const menu = getMenuById(id);
        if (!menu) return;

        try {
            sessionStorage.setItem('eatz_edit_menu_id', String(menu.id));
            localStorage.setItem('eatz_edit_menu_id', String(menu.id));
        } catch {}

        location.href = `ubah-menu.html?id=${encodeURIComponent(menu.id)}`;
    }

    /* =====================================================
       DELETE MENU
    ===================================================== */

    function confirmDelete(id) {
        const menu = getMenuById(id);

        if (!menu) return;

        const overlay = document.getElementById('deleteOverlay');
        const name = document.getElementById('deleteMenuName');
        const message = document.getElementById('deletePopupMessage');
        const confirmButton = document.getElementById('confirmDelete');

        if (!overlay) {
            showPopup(
                'error',
                'Popup Tidak Ditemukan',
                'Popup konfirmasi hapus tidak tersedia.'
            );
            return;
        }

        if (name) {
            name.textContent = menu.name;
        }

        if (message) {
            message.innerHTML =
                'Apakah kamu yakin ingin menghapus menu <strong>' +
                escapeHTML(menu.name) +
                '</strong>? Data yang dihapus tidak dapat dikembalikan.';
        }

        overlay.classList.add('show');
        overlay.setAttribute('aria-hidden', 'false');

        if (confirmButton) {
            confirmButton.onclick = function () {
                deleteMenu(id);
            };
        }
    }

    function deleteMenu(id) {
        const menu = getMenuById(id);

        if (!menu) return;

        const previousMenus = [...state.menus];

        state.menus = state.menus.filter(
            item => Number(item.id) !== Number(id)
        );

        if (!saveMenus()) {
            state.menus = previousMenus;
            return;
        }

        closeDeletePopup();

        const pageSize = Math.max(
            1,
            Number(document.getElementById('pageSize')?.value || 5)
        );

        const filteredCount = getFilteredMenus().length;
        const totalPages = Math.max(1, Math.ceil(filteredCount / pageSize));

        state.currentPage = Math.min(state.currentPage, totalPages);

        document.getElementById('pageSize')?.addEventListener('change', syncRowsDropdown);

        initRowsDropdown();
        renderTable();

        const successOverlay = document.getElementById('successOverlay');

        if (successOverlay) {
            successOverlay.classList.add('show');
            successOverlay.setAttribute('aria-hidden', 'false');
        } else {
            showToast('Menu berhasil dihapus.');
        }
    }

    function closeDeletePopup() {
        const overlay = document.getElementById('deleteOverlay');

        if (!overlay) return;

        overlay.classList.remove('show');
        overlay.setAttribute('aria-hidden', 'true');
    }

    /* =====================================================
       NAVIGATION
    ===================================================== */

    function backToList() {
        try {
            sessionStorage.removeItem('eatz_edit_menu_id');
            localStorage.removeItem('eatz_edit_menu_id');
        } catch {}

        const basePath = new URL('.', window.location.href);

        location.href = new URL('kelola-menu.html', basePath).href;
    }

    /* =====================================================
       CUSTOM DROPDOWN
    ===================================================== */

    function selectDropdownOption(select, wrap, index) {
        const option = select.options[index];

        if (!option || option.disabled) return;

        select.selectedIndex = index;

        select.dispatchEvent(
            new Event('change', { bubbles: true })
        );

        syncDropdowns();
        closeDropdowns();

        wrap.querySelector('.neo-select-trigger')?.focus();
    }

    function syncDropdowns() {
        document.querySelectorAll('.neo-select-wrap').forEach(wrap => {
            const select = wrap.querySelector('select');
            const value = wrap.querySelector('.neo-select-value');
            const menu = wrap.querySelector('.neo-select-menu');

            if (!select || !value || !menu) return;

            value.textContent =
                select.selectedOptions[0]?.textContent.trim() || '';

            const options = [...select.options];

            let renderedOptions = [
                ...menu.querySelectorAll('.neo-select-option')
            ];

            if (renderedOptions.length !== options.length) {
                menu.innerHTML = '';

                options.forEach((option, index) => {
                    const item = document.createElement('button');

                    item.type = 'button';
                    item.className = 'neo-select-option';
                    item.setAttribute('role', 'option');

                    item.addEventListener('click', () => {
                        selectDropdownOption(select, wrap, index);
                    });

                    menu.appendChild(item);
                });

                renderedOptions = [
                    ...menu.querySelectorAll('.neo-select-option')
                ];
            }

            renderedOptions.forEach((item, index) => {
                const option = options[index];

                item.textContent = option?.textContent.trim() || '';
                item.disabled = !option || option.disabled;

                item.setAttribute(
                    'aria-selected',
                    String(index === select.selectedIndex)
                );
            });
        });
    }

    function closeDropdowns(except = null) {
        document.querySelectorAll('.neo-select-wrap.open').forEach(wrap => {
            if (wrap === except) return;

            wrap.classList.remove('open');

            wrap.querySelector('.neo-select-trigger')
                ?.setAttribute('aria-expanded', 'false');
        });
    }

    function openDropdown(wrap, trigger) {
        closeDropdowns(wrap);

        wrap.classList.add('open');
        trigger.setAttribute('aria-expanded', 'true');

        const menu = wrap.querySelector('.neo-select-menu');

        if (menu) {
            const selected = menu.querySelector(
                '[aria-selected="true"]:not(:disabled)'
            );

            selected?.scrollIntoView({
                block: 'nearest'
            });
        }
    }

    function toggleDropdown(wrap, trigger) {
        const isOpen = wrap.classList.contains('open');

        if (isOpen) {
            closeDropdowns();
        } else {
            openDropdown(wrap, trigger);
        }
    }

    function syncRowsDropdown() {
        const pageSize = document.getElementById('pageSize');
        const rowsSelected = document.getElementById('rowsSelected');
        const rowsMenu = document.getElementById('rowsMenu');
        if (!pageSize || !rowsSelected || !rowsMenu) return;
        rowsSelected.textContent = pageSize.value;
        rowsMenu.querySelectorAll('.rows-option').forEach(opt => {
            opt.classList.toggle('active', opt.dataset.value === pageSize.value);
        });
    }

    function initRowsDropdown() {
        const rowsDropdown = document.getElementById('rowsDropdown');
        const rowsTrigger = document.getElementById('rowsTrigger');
        const rowsMenu = document.getElementById('rowsMenu');
        const pageSize = document.getElementById('pageSize');
        if (!rowsDropdown || !rowsTrigger || !rowsMenu || !pageSize) return;
        if (rowsDropdown.dataset.rowsBound === 'true') return;
        rowsDropdown.dataset.rowsBound = 'true';

        rowsTrigger.addEventListener('click', event => {
            event.stopPropagation();
            closeDropdowns();
            const isOpen = rowsDropdown.classList.toggle('open');
            rowsTrigger.setAttribute('aria-expanded', String(isOpen));
        });

        rowsMenu.querySelectorAll('.rows-option').forEach(opt => {
            opt.addEventListener('click', () => {
                pageSize.value = opt.dataset.value;
                pageSize.dispatchEvent(new Event('change', { bubbles: true }));
                rowsDropdown.classList.remove('open');
                rowsTrigger.setAttribute('aria-expanded', 'false');
            });
        });

        document.addEventListener('click', event => {
            if (!event.target.closest('#rowsDropdown')) {
                rowsDropdown.classList.remove('open');
                rowsTrigger.setAttribute('aria-expanded', 'false');
            }
        });

        syncRowsDropdown();
    }

    function initCustomDropdowns() {
        document.querySelectorAll('select').forEach(select => {
            if (
                select.dataset.neoEnhanced === 'true' ||
                select.dataset.eatzEnhanced === 'true' ||
                select.closest('.eatz-select-wrap') ||
                select.dataset.skipNeo === 'true' ||
                select.id === 'pageSize'
            ) return;

            select.dataset.neoEnhanced = 'true';

            const wrap = document.createElement('div');
            wrap.className = 'neo-select-wrap';

            const trigger = document.createElement('button');

            trigger.type = 'button';
            trigger.className = 'neo-select-trigger';
            trigger.setAttribute('aria-haspopup', 'listbox');
            trigger.setAttribute('aria-expanded', 'false');

            const value = document.createElement('span');
            value.className = 'neo-select-value';

            const chevron = document.createElement('span');
            chevron.className = 'neo-select-chevron';
            chevron.setAttribute('aria-hidden', 'true');

            trigger.append(value, chevron);

            const menu = document.createElement('div');
            menu.className = 'neo-select-menu';
            menu.setAttribute('role', 'listbox');

            wrap.append(trigger, menu);

            select.parentNode.insertBefore(wrap, select);

            select.classList.add('neo-select-native');

            wrap.appendChild(select);

            trigger.addEventListener('click', () => {
                toggleDropdown(wrap, trigger);
            });

            trigger.addEventListener('keydown', event => {
                if (
                    event.key === 'ArrowDown' ||
                    event.key === 'ArrowUp'
                ) {
                    event.preventDefault();

                    if (!wrap.classList.contains('open')) {
                        openDropdown(wrap, trigger);
                    }

                    const options = [
                        ...menu.querySelectorAll('.neo-select-option:not(:disabled)')
                    ];

                    const selectedIndex = options.findIndex(
                        item => item.getAttribute('aria-selected') === 'true'
                    );

                    const nextIndex = event.key === 'ArrowDown'
                        ? Math.min(selectedIndex + 1, options.length - 1)
                        : Math.max(selectedIndex - 1, 0);

                    options[nextIndex]?.focus();
                }

                if (event.key === 'Escape') {
                    closeDropdowns();
                    trigger.focus();
                }
            });

            select.addEventListener('change', syncDropdowns);
        });

        if (document.body.dataset.neoDropdownBound !== 'true') {
            document.body.dataset.neoDropdownBound = 'true';

            document.addEventListener('click', event => {
                if (!event.target.closest('.neo-select-wrap')) {
                    closeDropdowns();
                }
            });

            document.addEventListener('keydown', event => {
                if (event.key === 'Escape') {
                    closeDropdowns();
                }
            });
        }

        syncDropdowns();
    }

    /* =====================================================
       GLOBAL EVENT BINDINGS
    ===================================================== */

    function bindAction(selector, callback) {
        document.querySelectorAll(selector).forEach(button => {
            if (button.dataset.menuBound === 'true') return;

            button.dataset.menuBound = 'true';

            button.addEventListener('click', callback);
        });
    }

    function initGlobalActions() {
        bindAction('[data-action="add"]', () => {
            const target = new URL('tambah-menu.html', window.location.href);
            location.href = target.href;
        });

        bindAction(
            '[data-action="back"], [data-action="cancel"]',
            backToList
        );

        bindAction(
            '[data-action="close-popup"]',
            closePopup
        );

        bindAction(
            '[data-action="close-delete"]',
            closeDeletePopup
        );

        bindAction(
            '[data-action="close-success"]',
            () => {
                const overlay = document.getElementById('successOverlay');

                if (overlay) {
                    overlay.classList.remove('show');
                    overlay.setAttribute('aria-hidden', 'true');
                }
            }
        );
    }

    /* =====================================================
       INITIALIZATION
    ===================================================== */

    async function init() {
        await initSidebar();

        initListPage();
        initFormPage();
        initCustomDropdowns();
        initGlobalActions();
    }

    /* =====================================================
       PUBLIC API
    ===================================================== */

    window.MenuApp = {
        init,
        renderTable,
        changePage,
        resetFilters,
        closePopup,
        backToList,
        getById: getMenuById,
        getMenus: () => state.menus
    };

    /* =====================================================
       GLOBAL FUNCTIONS
       For inline HTML handlers
    ===================================================== */

    window.changePage = changePage;
    window.resetFilters = resetFilters;
    window.closePopup = closePopup;
    window.backToList = backToList;
    window.closeDeletePopup = closeDeletePopup;

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();