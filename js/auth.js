/* =========================================================
   EATZ & CHILLZ — PROTOTYPE AUTH & SESSION HELPER
   Penyimpanan sesi sementara via sessionStorage
   Data transaksi/master tetap di localStorage
========================================================= */

(() => {
    'use strict';

    const SESSION_KEY = 'eatz_chillz_session';
    const SCRIPT_URL = document.currentScript?.src || '';
    const ROOT_URL = SCRIPT_URL
        ? new URL('../', SCRIPT_URL).href
        : new URL('/', window.location.href).href;

    const ROLE_HOME = {
        GM: 'UX1/gm/kelola-menu.html',
        RM: 'UX3/rm/Cabang/daftar-cabang.html'
    };

    const DEMO_ACCOUNTS = [
        {
            username: 'gm',
            password: '123',
            role: 'GM',
            roleLabel: 'General Manager',
            name: "FFG Team's",
            region: 'Nasional'
        },
        {
            username: 'rm.yogya',
            password: '123',
            role: 'RM',
            roleLabel: 'Regional Manager',
            name: 'Regina Rana Nabila',
            region: 'Yogyakarta'
        },
        {
            username: 'rm.jabar',
            password: '123',
            role: 'RM',
            roleLabel: 'Regional Manager',
            name: 'Putri Aulia Syafira Arif',
            region: 'Jawa Barat'
        },
        {
            username: 'rm.sumbar',
            password: '123',
            role: 'RM',
            roleLabel: 'Regional Manager',
            name: 'Faradila Fasya',
            region: 'Sumatra Barat'
        }
    ];

    function resolveUrl(relativePath) {
        return new URL(relativePath.replace(/^\/+/, ''), ROOT_URL).href;
    }

    function getSession() {
        try {
            const raw = sessionStorage.getItem(SESSION_KEY);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (!parsed || !parsed.role) return null;
            return parsed;
        } catch (err) {
            console.error('Gagal membaca sesi login:', err);
            return null;
        }
    }

    function setSession(user) {
        const sessionData = {
            username: user.username || '',
            role: user.role === 'RM' ? 'RM' : 'GM',
            roleLabel: user.role === 'RM' ? 'Regional Manager' : 'General Manager',
            name: user.name || (user.role === 'RM' ? 'Regional Manager' : 'General Manager'),
            region: user.role === 'RM' ? (user.region || 'Yogyakarta') : 'Nasional',
            loginAt: new Date().toISOString()
        };
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(sessionData));
        return sessionData;
    }

    function clearSession() {
        sessionStorage.removeItem(SESSION_KEY);
    }

    function authenticate(username, password, roleOverride, regionOverride) {
        const cleanUser = String(username || '').trim().toLowerCase();
        const cleanPass = String(password || '').trim();

        const exact = DEMO_ACCOUNTS.find(
            acc => acc.username.toLowerCase() === cleanUser && acc.password === cleanPass
        );
        if (exact) {
            return setSession({
                ...exact,
                region: exact.role === 'RM' && regionOverride ? regionOverride : exact.region
            });
        }

        // Mode prototype fleksibel: izinkan login cepat dengan role terpilih jika password '123' atau 'admin'
        if (cleanUser && (cleanPass === '123' || cleanPass === 'admin' || cleanPass === 'eatz123')) {
            const chosenRole = roleOverride === 'RM' ? 'RM' : 'GM';
            return setSession({
                username: cleanUser,
                role: chosenRole,
                name: chosenRole === 'GM' ? "FFG Team's" : cleanUser.replace(/\./g, ' '),
                region: chosenRole === 'RM' ? (regionOverride || 'Yogyakarta') : 'Nasional'
            });
        }

        return null;
    }

    function getHomeUrl(role) {
        return resolveUrl(ROLE_HOME[role === 'RM' ? 'RM' : 'GM']);
    }

    function redirectToLogin() {
        window.location.replace(resolveUrl('index.html'));
    }

    function detectRequiredRole() {
        const scriptTag = document.querySelector('script[src*="auth.js"][data-role]');
        if (scriptTag) {
            const explicit = scriptTag.getAttribute('data-role')?.toUpperCase();
            if (explicit === 'GM' || explicit === 'RM') return explicit;
        }
        const path = window.location.pathname.toLowerCase();
        if (/\/ux\d+\/gm\//.test(path)) return 'GM';
        if (/\/ux\d+\/rm\//.test(path)) return 'RM';
        return null;
    }

    function requireAuth(requiredRole) {
        const session = getSession();
        if (!session) {
            redirectToLogin();
            return null;
        }
        if (requiredRole && session.role !== requiredRole) {
            window.location.replace(getHomeUrl(session.role));
            return null;
        }
        return session;
    }

    function logout(skipConfirm = false) {
        if (!skipConfirm && !window.confirm('Apakah Anda yakin ingin logout?')) {
            return false;
        }
        clearSession();
        window.location.href = resolveUrl('index.html');
        return true;
    }

    function applySessionUI(session) {
        if (!session) return;
        const displayName = (session.role === 'GM' && (!session.name || session.name === 'Budi Santoso' || session.name === 'General Manager'))
            ? "FFG Team's"
            : session.name;

        document.querySelectorAll('[data-auth-name]').forEach(el => {
            el.textContent = displayName;
        });
        document.querySelectorAll('[data-auth-role]').forEach(el => {
            el.textContent = session.roleLabel;
        });
        document.querySelectorAll('[data-auth-region]').forEach(el => {
            el.textContent = session.region;
        });
    }

    function initSidebar(container) {
        const root = container || document.getElementById('sidebar-container');
        if (!root) return;
        const sidebar = root.querySelector('.sidebar');
        if (!sidebar) return;

        applySessionUI(getSession());

        const normalizePath = (p) => String(p || '').replace(/\/+$/, '').replace(/\.html$/i, '').toLowerCase();
        const currentPath = normalizePath(window.location.pathname);
        const links = sidebar.querySelectorAll('.nav-link, .nav-subitem');

        links.forEach(link => {
            const rawHref = link.getAttribute('href');
            if (!rawHref || rawHref === '#') return;

            // Pastikan link absolut dari root tetap valid walaupun di subpath
            const resolvedHref = rawHref.startsWith('/')
                ? resolveUrl(rawHref)
                : new URL(rawHref, window.location.href).href;
            link.setAttribute('href', resolvedHref);

            const targetPath = normalizePath(new URL(resolvedHref).pathname);
            const isDashboardDuplicate =
                link.dataset.page === 'Dashboard' &&
                Array.from(links).some(other =>
                    other !== link &&
                    other.getAttribute('href') &&
                    normalizePath(new URL(other.getAttribute('href'), resolvedHref).pathname) === currentPath
                );

            const isNestedUsulanRm =
                link.dataset.page === 'Usulan Menu' &&
                currentPath.includes('/ux1/rm/usulan-menu/');

            const isActive = !isDashboardDuplicate && (currentPath === targetPath || isNestedUsulanRm);
            link.classList.toggle('active', isActive);
            if (isActive) {
                const parentGroup = link.closest('.nav-group');
                if (parentGroup) {
                    parentGroup.open = true;
                    const summary = parentGroup.querySelector(':scope > summary');
                    if (summary) summary.classList.add('active');
                }
            }
        });

        if (!sidebar.dataset.authToggleBound) {
            sidebar.dataset.authToggleBound = 'true';
            sidebar.querySelectorAll('.nav-group').forEach(group => {
                group.addEventListener('toggle', () => {
                    if (!group.open) return;
                    sidebar.querySelectorAll('.nav-group').forEach(other => {
                        if (other !== group) other.open = false;
                    });
                });
            });
        }
    }

    function watchSidebar() {
        const container = document.getElementById('sidebar-container');
        if (!container) return;
        initSidebar(container);

        const observer = new MutationObserver(() => {
            if (container.querySelector('.sidebar')) {
                initSidebar(container);
            }
        });
        observer.observe(container, { childList: true });
    }

    // Delegasi global tombol logout pada sidebar (mencegah halaman yang tidak pasang listener sendiri gagal logout)
    document.addEventListener('click', (event) => {
        const logoutBtn = event.target.closest('#logoutButton, .logout');
        if (!logoutBtn) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        logout(false);
    }, true);

    // Jalankan proteksi halaman otomatis untuk halaman GM / RM
    const requiredRole = detectRequiredRole();
    let currentSession = null;
    if (requiredRole) {
        currentSession = requireAuth(requiredRole);
    } else {
        currentSession = getSession();
    }

    document.addEventListener('DOMContentLoaded', () => {
        applySessionUI(getSession() || currentSession);
        watchSidebar();
    });

    const BASE_GM_REGIONS = [
        { id: 1, name: 'DI Yogyakarta', manager: 'Regina Rana Nabila', branch: 10, businesses: ['Dine-in', 'Coffee Shop', 'Express', 'Snack Stall', 'Drink Stall'] },
        { id: 2, name: 'Jawa Barat', manager: 'Putri Aulia Syafira Arif', branch: 5, businesses: ['Dine-in', 'Coffee Shop', 'Express', 'Drink Stall'] },
        { id: 3, name: 'Sumatera Barat', manager: 'Faradila Fasya', branch: 3, businesses: ['Dine-in', 'Express', 'Snack Stall'] },
        { id: 4, name: 'DKI Jakarta', manager: 'Nadia Putri', branch: 8, businesses: ['Dine-in', 'Coffee Shop', 'Express', 'Snack Stall'] },
        { id: 5, name: 'Jawa Tengah', manager: 'Alya Rahma', branch: 4, businesses: ['Dine-in', 'Coffee Shop', 'Snack Stall'] },
        { id: 6, name: 'Jawa Timur', manager: 'Dinda Maharani', branch: 6, businesses: ['Dine-in', 'Coffee Shop', 'Express', 'Drink Stall'] },
        { id: 7, name: 'Sulawesi Selatan', manager: 'Salsabila Putri', branch: 3, businesses: ['Dine-in', 'Coffee Shop', 'Express'] },
        { id: 8, name: 'Sumatera Utara', manager: 'Nabila Azzahra', branch: 4, businesses: ['Dine-in', 'Coffee Shop', 'Express'] },
        { id: 9, name: 'Kalimantan Timur', manager: 'Rizka Amelia', branch: 2, businesses: ['Coffee Shop', 'Express', 'Snack Stall'] },
        { id: 10, name: 'Bali', manager: 'Intan Permata', branch: 5, businesses: ['Dine-in', 'Coffee Shop', 'Snack Stall', 'Drink Stall'] },
        { id: 11, name: 'Aceh', manager: 'Siti Nurhaliza', branch: 2, businesses: ['Dine-in', 'Coffee Shop'] },
        { id: 12, name: 'Sumatera Selatan', manager: 'Aulia Rahmawati', branch: 3, businesses: ['Dine-in', 'Express', 'Drink Stall'] },
        { id: 13, name: 'Sulawesi Utara', manager: '-', branch: 2, businesses: ['Coffee Shop', 'Snack Stall'] },
        { id: 14, name: 'Kalimantan Selatan', manager: '-', branch: 3, businesses: ['Dine-in', 'Express', 'Drink Stall'] },
        { id: 15, name: 'Riau', manager: '-', branch: 2, businesses: ['Dine-in', 'Coffee Shop'] },
        { id: 16, name: 'Lampung', manager: 'Anisa Putri', branch: 4, businesses: ['Dine-in', 'Snack Stall', 'Drink Stall'] },
        { id: 17, name: 'Kalimantan Barat', manager: 'Nisa Amalia', branch: 2, businesses: ['Dine-in', 'Coffee Shop'] },
        { id: 18, name: 'Banten', manager: 'Maya Safitri', branch: 3, businesses: ['Dine-in', 'Coffee Shop', 'Express', 'Snack Stall'] },
        { id: 19, name: 'Bengkulu', manager: '-', branch: 2, businesses: ['Dine-in', 'Drink Stall'] },
        { id: 20, name: 'Bangka Belitung', manager: '-', branch: 4, businesses: ['Express', 'Snack Stall', 'Drink Stall'] },
        { id: 21, name: 'Kepulauan Riau', manager: '-', branch: 2, businesses: ['Express', 'Drink Stall'] }
    ];

    const REGION_ALIAS_MAP = {
        'yogyakarta': 'di yogyakarta',
        'di yogyakarta': 'di yogyakarta',
        'jakarta': 'dki jakarta',
        'dki jakarta': 'dki jakarta',
        'sumatra barat': 'sumatera barat',
        'sumatera barat': 'sumatera barat',
        'sumatra utara': 'sumatera utara',
        'sumatera utara': 'sumatera utara',
        'sumatra selatan': 'sumatera selatan',
        'sumatera selatan': 'sumatera selatan'
    };

    const SEEDED_NICS = [
        '3310200102030123', '3404011234567890', '3404021234567891', '3404031234567892',
        '3404041234567893', '3404051234567894', '3404061234567895', '3404071234567896',
        '3404081234567897', '3404091234567898', '3404101234567899', '3404111234567890',
        '3404121234567891', '3404131234567892', '3404141234567893', '3404151234567894',
        '3404151234567898', '3404161234567899', '3404171234567800'
    ];

    function canonicalRegionKey(name) {
        const clean = String(name || '').trim().toLowerCase();
        return REGION_ALIAS_MAP[clean] || clean;
    }

    function regionsMatch(a, b) {
        if (!a || !b) return false;
        return canonicalRegionKey(a) === canonicalRegionKey(b);
    }

    function getSavedRegions() {
        try {
            const raw = JSON.parse(localStorage.getItem('eatzRegions') || '[]');
            return Array.isArray(raw) ? raw.filter(r => r && r.name) : [];
        } catch {
            return [];
        }
    }

    function getSavedAssignments() {
        try {
            const raw = JSON.parse(localStorage.getItem('eatzAssignments') || '[]');
            return Array.isArray(raw) ? raw : [];
        } catch {
            return [];
        }
    }

    function getAllRegions() {
        const saved = getSavedRegions();
        const assignments = getSavedAssignments();
        const merged = [];
        const seen = new Set();

        saved.forEach((item, idx) => {
            const key = canonicalRegionKey(item.name);
            if (!key || seen.has(key)) return;
            seen.add(key);
            const branchCount = typeof item.branchCount === 'number'
                ? item.branchCount
                : Array.isArray(item.branches) ? item.branches.length : 0;
            const customBiz = Array.isArray(item.businesses) && item.businesses.length
                ? item.businesses
                : ['Dine-in', 'Coffee Shop'];
            merged.push({
                id: Number(item.id) || (1000 + idx),
                name: String(item.name).trim(),
                manager: item.manager || '-',
                branch: branchCount,
                branchesList: Array.isArray(item.branches) ? item.branches : [],
                businesses: customBiz,
                isNew: true
            });
        });

        BASE_GM_REGIONS.forEach(item => {
            const key = canonicalRegionKey(item.name);
            if (seen.has(key)) return;
            seen.add(key);
            merged.push({ ...item, businesses: [...(item.businesses || [])], isNew: false });
        });

        try {
            const extraBranches = JSON.parse(localStorage.getItem('eatz_branches') || '[]');
            if (Array.isArray(extraBranches)) {
                extraBranches.forEach(b => {
                    if (!b?.region || !b?.business) return;
                    const reg = merged.find(r => regionsMatch(r.name, b.region));
                    const normBiz = String(b.business).replace(/\s*-\s*/g, '-').trim();
                    const canonicalBiz = /dine/i.test(normBiz) ? 'Dine-in' : normBiz;
                    if (reg && Array.isArray(reg.businesses) && !reg.businesses.includes(canonicalBiz)) {
                        reg.businesses.push(canonicalBiz);
                    }
                });
            }
        } catch {}

        merged.forEach(reg => {
            const assignHit = assignments.find(a =>
                (a.regionName && regionsMatch(a.regionName, reg.name)) ||
                (a.regionId && Number(a.regionId) === Number(reg.id))
            );
            if (assignHit && assignHit.rmName) {
                reg.manager = assignHit.rmName;
            }
            reg.status = (reg.manager && String(reg.manager).trim() !== '' && String(reg.manager).trim() !== '-')
                ? 'Ditugaskan'
                : 'Belum Ditugaskan';
        });

        return merged;
    }

    function getRegionNamesForBusinesses(selectedBusinesses) {
        const allRegs = getAllRegions();
        if (!Array.isArray(selectedBusinesses) || selectedBusinesses.length === 0) {
            return [];
        }
        return allRegs
            .filter(r => selectedBusinesses.some(b => (r.businesses || []).includes(b)))
            .map(r => r.name);
    }

    function getAllRegionNames() {
        return getAllRegions().map(r => r.name);
    }

    function populateRegionSelect(selectEl, defaultLabel) {
        if (!selectEl) return;
        const currentVal = selectEl.value;
        const regions = getAllRegionNames();
        selectEl.innerHTML = '';
        if (defaultLabel !== null && defaultLabel !== undefined) {
            const def = document.createElement('option');
            def.value = defaultLabel === 'Semua Region' && selectEl.id === 'regionSelect' ? 'Semua Region' : '';
            def.textContent = defaultLabel;
            selectEl.appendChild(def);
        }
        regions.forEach(name => {
            const opt = document.createElement('option');
            opt.value = name;
            opt.textContent = name;
            selectEl.appendChild(opt);
        });
        if (currentVal && Array.from(selectEl.options).some(o => o.value === currentVal)) {
            selectEl.value = currentVal;
        }
    }

    function getAllRegisteredNiks(extraList = []) {
        const nikSet = new Set(SEEDED_NICS);
        for (let seed = 1; seed <= 20; seed++) {
            const genNik = `34040${String((seed * 7319) % 900000 + 100000)}${String(seed).padStart(5, '0')}`.slice(0, 16);
            nikSet.add(genNik);
        }
        try {
            const rms = JSON.parse(localStorage.getItem('eatz_rm_data') || '[]');
            if (Array.isArray(rms)) rms.forEach(r => r?.nik && nikSet.add(String(r.nik).trim()));
        } catch {}
        try {
            const staff = JSON.parse(localStorage.getItem('eatz_staff') || '[]');
            if (Array.isArray(staff)) staff.forEach(s => s?.nik && nikSet.add(String(s.nik).trim()));
        } catch {}
        if (Array.isArray(extraList)) {
            extraList.forEach(n => n && nikSet.add(String(n).trim()));
        }
        return nikSet;
    }

    const EatzValidators = {
        hasDigits(val) {
            return /\d/.test(String(val || ''));
        },
        validateName(val, label = 'Nama') {
            const clean = String(val || '').trim();
            if (!clean) return `${label} wajib diisi.`;
            if (/\d/.test(clean)) return `${label} tidak boleh mengandung angka!`;
            return '';
        },
        validatePhone(val) {
            const raw = String(val || '').trim();
            if (!raw) return 'Nomor telepon wajib diisi.';
            if (/[^\d]/.test(raw)) return 'Nomor telepon hanya boleh berisi angka.';
            if (!raw.startsWith('08')) return 'Nomor telepon harus diawali dengan 08.';
            if (raw.length < 11 || raw.length > 13) return 'Nomor telepon minimal 11 digit dan maksimal 13 digit.';
            return '';
        },
        validateNik(val, extraNiks = []) {
            const raw = String(val || '').trim();
            if (!raw) return 'NIK wajib diisi.';
            if (!/^\d+$/.test(raw)) return 'NIK tidak boleh berisi huruf atau karakter selain angka!';
            if (raw.length !== 16) return 'NIK harus berjumlah tepat 16 digit angka!';
            if (getAllRegisteredNiks(extraNiks).has(raw)) {
                return 'NIK sudah terdaftar pada akun lain! Gunakan NIK yang berbeda.';
            }
            return '';
        },
        validatePrice(val, max = 500000, min = 5000) {
            const digits = String(val || '').replace(/\D/g, '');
            const num = Number(digits);
            if (!digits || !Number.isFinite(num) || num < min || num > max) {
                return `Harga harus antara Rp ${min.toLocaleString('id-ID')} sampai Rp ${max.toLocaleString('id-ID')}.`;
            }
            return '';
        }
    };

    function inferSelectIconSvg(select) {
        const key = `${select.id || ''} ${select.getAttribute('aria-label') || ''}`.toLowerCase();
        if (/region/.test(key)) {
            return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12Z"/><circle cx="12" cy="10" r="2.5"/></svg>';
        }
        if (/business|bentuk/.test(key)) {
            return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>';
        }
        if (/cabang|branch/.test(key)) {
            return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10h18v10H3z"/><path d="M2 10l2-6h16l2 6"/><path d="M8 20v-6h8v6"/></svg>';
        }
        if (/status/.test(key)) {
            return '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m9 12 2 2 4-4"/></svg>';
        }
        if (/role|jenis|personel|bm|rm|manager|compare|menu/.test(key)) {
            return '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-3.3 3.1-5.5 7-5.5s7 2.2 7 5.5"/></svg>';
        }
        if (/sort|urut/.test(key)) {
            return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h13M3 12h9M3 18h5"/><path d="M17 8v10M14 15l3 3 3-3"/></svg>';
        }
        return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16v11H4z"/><path d="M8 11h3v3H8zM13 11h3v3h-3z"/></svg>';
    }

    function injectNeumorphicSelectStyles() {
        if (document.getElementById('eatz-ui-dropdown-style')) return;
        const style = document.createElement('style');
        style.id = 'eatz-ui-dropdown-style';
        style.textContent = `
            .eatz-select-wrap {
                position: relative;
                display: inline-flex;
                align-items: center;
                gap: 10px;
                min-width: 0;
                max-width: 100%;
                height: 46px;
                padding: 0 14px;
                border: 1px solid rgba(255, 255, 255, .82);
                border-radius: 14px;
                background: #FAF8F5;
                box-shadow: 4px 4px 9px rgba(163, 155, 148, .18), -4px -4px 9px rgba(255, 255, 255, .95);
                transition: border-color .2s ease, box-shadow .2s ease;
                z-index: 8;
            }
            .toolbar-right > .eatz-select-wrap,
            .toolbar > .eatz-select-wrap {
                min-width: 165px;
            }
            .branch-toolbar > .eatz-select-wrap,
            .region-toolbar > .eatz-select-wrap {
                width: 100%;
                min-width: 0;
            }
            .eatz-select-wrap.full-width,
            .filter-group .eatz-select-wrap,
            .menu-form-group .eatz-select-wrap,
            .form-group .eatz-select-wrap,
            .field .eatz-select-wrap,
            .compare-slot .eatz-select-wrap {
                display: flex;
                width: 100%;
            }
            .eatz-select-wrap:hover,
            .eatz-select-wrap.open {
                border-color: rgba(233, 101, 43, .45);
            }
            .eatz-select-wrap.open {
                z-index: 950;
            }
            .eatz-select-icon {
                display: flex;
                align-items: center;
                justify-content: center;
                flex: 0 0 18px;
                width: 18px;
                height: 18px;
                color: #E9652B;
                pointer-events: none;
            }
            .eatz-select-icon svg {
                width: 18px;
                height: 18px;
                stroke: currentColor;
                stroke-width: 1.8;
                fill: none;
                stroke-linecap: round;
                stroke-linejoin: round;
            }
            .eatz-select-native {
                position: absolute !important;
                inset: 0 !important;
                width: 1px !important;
                height: 1px !important;
                opacity: 0 !important;
                pointer-events: none !important;
            }
            .eatz-select-trigger {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 10px;
                flex: 1;
                min-width: 0;
                height: 100%;
                padding: 0;
                border: 0 !important;
                outline: none;
                background: transparent !important;
                box-shadow: none !important;
                color: #302C28;
                font-size: 13px;
                font-weight: 650;
                text-align: left;
                cursor: pointer;
            }
            .eatz-select-trigger:disabled {
                opacity: .55;
                cursor: not-allowed;
            }
            .eatz-select-value {
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
            }
            .eatz-select-chevron {
                flex: 0 0 9px;
                width: 9px;
                height: 9px;
                margin: -4px 2px 0 4px;
                border-right: 1.8px solid #E9652B;
                border-bottom: 1.8px solid #E9652B;
                transform: rotate(45deg);
                transition: transform .2s ease, margin .2s ease;
            }
            .eatz-select-wrap.open .eatz-select-chevron {
                margin: 4px 2px 0 4px;
                transform: rotate(225deg);
            }
            .eatz-select-menu {
                position: absolute;
                top: calc(100% + 10px);
                left: 0;
                z-index: 1200;
                display: flex;
                flex-direction: column;
                gap: 4px;
                width: 100%;
                min-width: 190px;
                max-height: 260px;
                padding: 8px;
                overflow-x: hidden;
                overflow-y: auto;
                border: 1px solid #E5DED8;
                border-radius: 14px;
                background: #FAF8F5;
                box-shadow: 8px 8px 18px rgba(163, 155, 148, .22), -8px -8px 18px #FFFFFF;
                opacity: 0;
                visibility: hidden;
                pointer-events: none;
                transform: translateY(-5px);
                transition: .18s ease;
            }
            .eatz-select-wrap.open .eatz-select-menu {
                opacity: 1;
                visibility: visible;
                pointer-events: auto;
                transform: translateY(0);
            }
            .eatz-select-option {
                display: flex;
                align-items: center;
                justify-content: space-between;
                width: 100%;
                min-height: 36px;
                padding: 8px 12px;
                border: 0;
                border-radius: 8px;
                background: transparent;
                color: #302C28;
                font-size: 12.5px;
                font-weight: 500;
                text-align: left;
                cursor: pointer;
                transition: .15s ease;
            }
            .eatz-select-option:hover,
            .eatz-select-option[aria-selected="true"] {
                background: #FFF2E9;
                color: #E9652B;
            }
            .eatz-select-option[aria-selected="true"] {
                font-weight: 700;
            }
            .eatz-select-option:disabled {
                opacity: .45;
                cursor: not-allowed;
            }
        `;
        document.head.appendChild(style);
    }

    function syncOneEatzSelect(select) {
        const wrap = select.closest('.eatz-select-wrap');
        if (!wrap) return;
        const valSpan = wrap.querySelector('.eatz-select-value');
        const menu = wrap.querySelector('.eatz-select-menu');
        const trigger = wrap.querySelector('.eatz-select-trigger');
        if (!valSpan || !menu || !trigger) return;

        const opts = Array.from(select.options);
        const selOpt = opts[select.selectedIndex] || opts[0];
        valSpan.textContent = selOpt ? selOpt.textContent.trim() : '-';
        trigger.disabled = !!select.disabled;

        menu.innerHTML = '';
        opts.forEach((opt, idx) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'eatz-select-option';
            btn.textContent = opt.textContent.trim();
            btn.disabled = !!opt.disabled;
            btn.setAttribute('role', 'option');
            btn.setAttribute('aria-selected', String(idx === select.selectedIndex));
            btn.addEventListener('click', () => {
                if (opt.disabled) return;
                select.selectedIndex = idx;
                select.dispatchEvent(new Event('change', { bubbles: true }));
                wrap.classList.remove('open');
                trigger.setAttribute('aria-expanded', 'false');
                syncOneEatzSelect(select);
            });
            menu.appendChild(btn);
        });
    }

    function shouldSkipNeumorphicSelect(select) {
        if (!select || select.multiple) return true;
        if (
            window.MenuApp ||
            document.getElementById('loginForm') ||
            select.closest('.neo-select-wrap') ||
            select.closest('.filter-control') ||
            select.closest('.custom-filter') ||
            select.closest('.rows-dropdown') ||
            select.closest('.table-footer') ||
            select.closest('.branch-footer') ||
            (select.id && document.querySelector(`[data-select="${select.id}"]`)) ||
            select.dataset.neoEnhanced === 'true' ||
            select.dataset.eatzEnhanced === 'true' ||
            select.dataset.skipNeo === 'true' ||
            select.classList.contains('neo-select-native') ||
            select.classList.contains('native-select') ||
            select.classList.contains('popover-select') ||
            select.classList.contains('rows-select') ||
            /^(pageSize|rowsPerPage|regionRows|rmRows|branchRows|bmRowsPerPage|branchRowsPerPage|staffRowsPerPage)$/i.test(select.id || '')
        ) {
            return true;
        }
        return false;
    }

    function enhanceOneSelect(select) {
        if (shouldSkipNeumorphicSelect(select)) return;
        select.dataset.eatzEnhanced = 'true';

        const existingNeuWrap = select.closest('.neu-select-wrap');
        let existingSvgHtml = '';
        if (existingNeuWrap) {
            const svg = existingNeuWrap.querySelector(':scope > svg');
            if (svg) {
                existingSvgHtml = svg.outerHTML;
                svg.remove();
            }
        }

        const wrap = document.createElement('div');
        wrap.className = 'eatz-select-wrap';
        if (existingNeuWrap) {
            existingNeuWrap.replaceWith(wrap);
        } else {
            select.parentNode.insertBefore(wrap, select);
        }

        const iconSpan = document.createElement('span');
        iconSpan.className = 'eatz-select-icon';
        iconSpan.setAttribute('aria-hidden', 'true');
        iconSpan.innerHTML = existingSvgHtml || inferSelectIconSvg(select);

        const trigger = document.createElement('button');
        trigger.type = 'button';
        trigger.className = 'eatz-select-trigger';
        trigger.setAttribute('aria-haspopup', 'listbox');
        trigger.setAttribute('aria-expanded', 'false');

        const valueEl = document.createElement('span');
        valueEl.className = 'eatz-select-value';
        const chev = document.createElement('span');
        chev.className = 'eatz-select-chevron';
        chev.setAttribute('aria-hidden', 'true');
        trigger.append(valueEl, chev);

        const menu = document.createElement('div');
        menu.className = 'eatz-select-menu';
        menu.setAttribute('role', 'listbox');

        select.classList.add('eatz-select-native');
        wrap.append(iconSpan, trigger, menu, select);

        trigger.addEventListener('click', (e) => {
            e.stopPropagation();
            if (select.disabled) return;
            const wasOpen = wrap.classList.contains('open');
            document.querySelectorAll('.eatz-select-wrap.open').forEach(w => {
                w.classList.remove('open');
                w.querySelector('.eatz-select-trigger')?.setAttribute('aria-expanded', 'false');
            });
            if (!wasOpen) {
                syncOneEatzSelect(select);
                wrap.classList.add('open');
                trigger.setAttribute('aria-expanded', 'true');
            }
        });

        select.addEventListener('change', () => syncOneEatzSelect(select));

        const obs = new MutationObserver(() => syncOneEatzSelect(select));
        obs.observe(select, { childList: true, attributes: true, attributeFilter: ['disabled'] });

        syncOneEatzSelect(select);
    }

    function initNeumorphicSelects() {
        if (window.MenuApp) return;
        injectNeumorphicSelectStyles();
        document.querySelectorAll('select').forEach(enhanceOneSelect);

        if (!document.body.dataset.eatzSelectGlobalBound) {
            document.body.dataset.eatzSelectGlobalBound = 'true';
            document.addEventListener('click', (e) => {
                if (!e.target.closest('.eatz-select-wrap')) {
                    document.querySelectorAll('.eatz-select-wrap.open').forEach(w => {
                        w.classList.remove('open');
                        w.querySelector('.eatz-select-trigger')?.setAttribute('aria-expanded', 'false');
                    });
                }
            });
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape') {
                    document.querySelectorAll('.eatz-select-wrap.open').forEach(w => {
                        w.classList.remove('open');
                        w.querySelector('.eatz-select-trigger')?.setAttribute('aria-expanded', 'false');
                    });
                }
            });
        }
    }

    const BREADCRUMB_MAP = [
        { match: '/ux1/gm/kelola-menu.html', trail: [{ label: 'Menu' }, { label: 'Kelola Menu' }] },
        { match: '/ux1/gm/tambah-menu.html', trail: [{ label: 'Menu' }, { label: 'Kelola Menu', href: 'kelola-menu.html' }, { label: 'Tambah Menu' }] },
        { match: '/ux1/gm/ubah-menu.html', trail: [{ label: 'Menu' }, { label: 'Kelola Menu', href: 'kelola-menu.html' }, { label: 'Ubah Menu' }] },
        { match: '/ux1/gm/usulan-menu/kelola-usulangm.html', trail: [{ label: 'Menu' }, { label: 'Usulan Menu' }] },
        { match: '/ux1/gm/pajak/kelola-tarif.html', trail: [{ label: 'Pengaturan Tarif' }, { label: 'Daftar Tarif' }] },
        { match: '/ux1/gm/pajak/tambah-tarif.html', trail: [{ label: 'Pengaturan Tarif' }, { label: 'Daftar Tarif', href: 'kelola-tarif.html' }, { label: 'Tambah Daftar Tarif' }] },
        { match: '/ux1/gm/pajak/ubah-tarif.html', trail: [{ label: 'Pengaturan Tarif' }, { label: 'Daftar Tarif', href: 'kelola-tarif.html' }, { label: 'Ubah Daftar Tarif' }] },
        { match: '/ux1/rm/usulan-menu/usulan-menu.html', trail: [{ label: 'Usulan Menu' }, { label: 'Usulan Menu Khusus' }] },
        { match: '/ux1/rm/usulan-menu/tambah-usulan.html', trail: [{ label: 'Usulan Menu' }, { label: 'Usulan Menu Khusus', href: 'usulan-menu.html' }, { label: 'Tambah Usulan Menu' }] },
        { match: '/ux2/gm/laporan-keuntungangm.html', trail: [{ label: 'Laporan' }, { label: 'Keuntungan' }] },
        { match: '/ux2/gm/laporan-trenmakanangm.html', trail: [{ label: 'Laporan' }, { label: 'Tren Makanan' }] },
        { match: '/ux2/rm/laporan-keuntunganrm.html', trail: [{ label: 'Laporan' }, { label: 'Keuntungan' }] },
        { match: '/ux2/rm/laporan-trenmakananrm.html', trail: [{ label: 'Laporan' }, { label: 'Tren Makanan' }] },
        { match: '/ux3/gm/cabang/daftar-cabang.html', trail: [{ label: 'Cabang' }, { label: 'Daftar Cabang' }] },
        { match: '/ux3/gm/cabang/detail-cabang.html', trail: [{ label: 'Cabang' }, { label: 'Daftar Cabang', href: 'daftar-cabang.html' }, { label: 'Detail Cabang' }] },
        { match: '/ux3/gm/rm/daftar-rm.html', trail: [{ label: 'RM & Regional' }, { label: 'Regional Manager' }] },
        { match: '/ux3/gm/rm/tambah-rm.html', trail: [{ label: 'RM & Regional' }, { label: 'Regional Manager', href: 'daftar-rm.html' }, { label: 'Tambah Regional Manager' }] },
        { match: '/ux3/gm/region/daftar-region.html', trail: [{ label: 'RM & Regional' }, { label: 'Regional' }] },
        { match: '/ux3/gm/region/tambah-region.html', trail: [{ label: 'RM & Regional' }, { label: 'Regional', href: 'daftar-region.html' }, { label: 'Tambah Region' }] },
        { match: '/ux3/gm/assign/assign.html', trail: [{ label: 'RM & Regional' }, { label: 'Assign' }] },
        { match: '/ux3/rm/cabang/daftar-cabang.html', trail: [{ label: 'Cabang' }, { label: 'Daftar Cabang' }] },
        { match: '/ux3/rm/staff/kelola-staff.html', trail: [{ label: 'Kelola Personel' }, { label: 'Personel' }] },
        { match: '/ux3/rm/staff/penugasan.html', trail: [{ label: 'Kelola Personel' }, { label: 'Penugasan' }] }
    ];

    function injectUnifiedChromeStyles() {
        if (document.getElementById('eatz-ui-chrome-style')) return;
        const style = document.createElement('style');
        style.id = 'eatz-ui-chrome-style';
        style.textContent = `
            header.topbar,
            header.page-header,
            header.report-header {
                position: sticky !important;
                top: 0 !important;
                z-index: 100 !important;
                display: flex !important;
                align-items: center !important;
                justify-content: space-between !important;
                gap: 16px !important;
                width: 100% !important;
                min-height: 80px !important;
                height: 80px !important;
                padding: 0 32px !important;
                border-bottom: 1px solid #E8E2DC !important;
                background: rgba(250, 248, 245, .96) !important;
                backdrop-filter: blur(12px) !important;
                box-shadow: 0 4px 12px rgba(25, 24, 23, .04) !important;
            }
            header.topbar .header-left,
            header.topbar .topbar-left,
            header.page-header .header-left,
            header.report-header .header-left {
                display: flex !important;
                align-items: center !important;
                gap: 16px !important;
                min-width: 0 !important;
            }
            header.page-header .page-heading,
            header.topbar .topbar-heading,
            header.topbar .breadcrumb,
            header.topbar .topbar-title,
            header.report-header .report-heading {
                display: flex !important;
                flex-direction: column !important;
                align-items: flex-start !important;
                justify-content: center !important;
                gap: 4px !important;
                margin: 0 !important;
                padding: 0 !important;
                transform: none !important;
                min-width: 0 !important;
                text-align: left !important;
            }
            header.page-header .page-heading h1,
            header.topbar .topbar-heading h1,
            header.topbar .topbar-title h2,
            header.topbar .breadcrumb .breadcrumb-title,
            header.report-header .report-heading h1 {
                margin: 0 !important;
                padding: 0 !important;
                color: #302C28 !important;
                font-size: 20px !important;
                font-weight: 700 !important;
                line-height: 1.25 !important;
                letter-spacing: -.01em !important;
            }
            header.page-header .page-heading p,
            header.page-header .page-heading .page-subtitle,
            header.topbar .topbar-heading p,
            header.topbar .topbar-title span,
            header.topbar .breadcrumb strong,
            header.report-header .report-heading p {
                margin: 0 !important;
                padding: 0 !important;
                color: #85817D !important;
                font-size: 12px !important;
                font-weight: 500 !important;
                line-height: 1.3 !important;
            }
            header.topbar .account,
            header.topbar .topbar-account,
            header.topbar .topbar-profile,
            header.page-header .profile,
            header.report-header .report-profile {
                display: flex !important;
                align-items: center !important;
                gap: 12px !important;
                margin: 0 !important;
                padding: 0 !important;
                color: #302C28 !important;
                font-size: 14px !important;
                font-weight: 700 !important;
                line-height: 1.2 !important;
                white-space: nowrap !important;
                flex-shrink: 0 !important;
            }
            header.topbar .account > span,
            header.topbar .topbar-account .account-name,
            header.topbar .topbar-profile > span,
            header.page-header .profile > span:last-child,
            header.report-header .report-profile > span:last-child {
                color: #302C28 !important;
                font-size: 14px !important;
                font-weight: 700 !important;
            }
            header.topbar .avatar,
            header.topbar .account-avatar,
            header.topbar .profile-icon,
            header.topbar .profile-avatar,
            header.page-header .profile-icon,
            header.page-header .profile-avatar,
            header.report-header .profile-icon,
            header.report-header .profile-avatar,
            header.report-header .report-avatar {
                display: grid !important;
                place-items: center !important;
                width: 40px !important;
                height: 40px !important;
                min-width: 40px !important;
                min-height: 40px !important;
                margin: 0 !important;
                padding: 0 !important;
                border: 1px solid rgba(255, 255, 255, .85) !important;
                border-radius: 9999px !important;
                background: #FAF8F5 !important;
                color: #E9652B !important;
                box-shadow: 4px 4px 8px rgba(163, 155, 148, .18), -4px -4px 8px #FFFFFF !important;
                flex-shrink: 0 !important;
            }
            header .profile-icon svg,
            header .profile-avatar svg,
            header .avatar svg,
            header .account-avatar svg,
            header .report-avatar svg {
                width: 24px !important;
                height: 24px !important;
                stroke: #E9652B !important;
                stroke-width: 1.5 !important;
                fill: none !important;
                display: block !important;
            }
            header .profile-divider,
            header .account-divider,
            header .eatz-nav-divider {
                display: block !important;
                width: 1px !important;
                height: 24px !important;
                background: #E8E2DC !important;
                flex-shrink: 0 !important;
            }
            .page-breadcrumb,
            .eatz-breadcrumb {
                display: flex !important;
                flex-wrap: wrap !important;
                align-items: center !important;
                gap: 8px !important;
                margin: 0 0 16px 0 !important;
                padding: 0 !important;
                color: #85817D !important;
                font-size: 12px !important;
                font-weight: 600 !important;
                line-height: 1.4 !important;
            }
            .page-breadcrumb a,
            .eatz-breadcrumb a {
                color: #85817D !important;
                text-decoration: none !important;
                font-weight: 600 !important;
                transition: color .18s ease !important;
            }
            .page-breadcrumb a:hover,
            .eatz-breadcrumb a:hover {
                color: #E9652B !important;
            }
            .page-breadcrumb strong,
            .eatz-breadcrumb strong {
                color: #191817 !important;
                font-weight: 700 !important;
            }
            /* CONSISTENT TABLES & ORANGE EYE ACTION BUTTONS ACROSS ALL UX1/UX3 PAGES */
            .table-card {
                position: relative;
                width: 100%;
                padding: 20px !important;
                overflow: visible !important;
                border: 1px solid rgba(255, 255, 255, .82) !important;
                border-radius: 18px !important;
                background: #FAF8F5 !important;
                box-shadow: 5px 5px 14px rgba(163, 155, 148, .20), -5px -5px 14px #FFFFFF !important;
            }
            .table-card .table-scroll {
                width: 100%;
                overflow-x: auto;
                border-radius: 12px !important;
            }
            .table-card .table-scroll table {
                width: 100%;
                border-collapse: separate !important;
                border-spacing: 0 !important;
                background: transparent !important;
            }
            .table-card .table-scroll thead,
            .table-card .table-scroll thead tr,
            .table-card .table-scroll thead th {
                background: #FFF2E9 !important;
            }
            .table-card .table-scroll thead th {
                height: 50px !important;
                padding: 12px 16px !important;
                border-bottom: none !important;
                color: #302C28 !important;
                font-size: 12.5px !important;
                font-weight: 750 !important;
                vertical-align: middle !important;
                white-space: nowrap;
            }
            .table-card .table-scroll thead th:first-child {
                border-radius: 10px 0 0 10px !important;
            }
            .table-card .table-scroll thead th:last-child {
                border-radius: 0 10px 10px 0 !important;
            }
            .table-card .table-scroll tbody td {
                height: 58px !important;
                min-height: 58px !important;
                padding: 12px 16px !important;
                border-bottom: 1px solid #EDE7E1 !important;
                color: #302C28 !important;
                font-size: 13px !important;
                font-weight: 550 !important;
                vertical-align: middle !important;
                background: transparent !important;
            }
            .table-card .table-scroll tbody tr:last-child td {
                border-bottom: none !important;
            }
            .table-card .table-scroll tbody tr:hover td {
                background: rgba(255, 242, 233, .55) !important;
            }
            .table-card .table-footer {
                padding: 16px 4px 2px !important;
                margin-top: 8px !important;
                min-height: 54px !important;
                border-top: 1px solid #EDE7E1 !important;
                border-radius: 0 !important;
                background: transparent !important;
            }
            .table-scroll .actions .detail,
            .table-scroll .actions .view,
            .table-scroll .actions .btn-view,
            .table-scroll .actions .action-view,
            .view-button,
            .eye-btn,
            .action-btn:not(.action-edit):not(.action-delete):not(.secondary):not(.danger):not(.primary) {
                display: inline-grid !important;
                place-items: center !important;
                width: 38px !important;
                min-width: 38px !important;
                height: 38px !important;
                min-height: 38px !important;
                padding: 0 !important;
                border: 1px solid rgba(255, 255, 255, .85) !important;
                border-radius: 12px !important;
                background: #FAF8F5 !important;
                color: #E9652B !important;
                box-shadow: 4px 4px 8px rgba(163, 155, 148, .18), -4px -4px 8px #FFFFFF !important;
                transition: background .18s ease, transform .18s ease !important;
            }
            .table-scroll .actions .detail:hover,
            .table-scroll .actions .view:hover,
            .table-scroll .actions .btn-view:hover,
            .table-scroll .actions .action-view:hover,
            .view-button:hover,
            .eye-btn:hover,
            .action-btn:not(.action-edit):not(.action-delete):not(.secondary):not(.danger):not(.primary):hover {
                background: #FFF2E9 !important;
                color: #E9652B !important;
                transform: translateY(-2px);
            }
            .table-scroll .actions .detail svg,
            .table-scroll .actions .view svg,
            .table-scroll .actions .btn-view svg,
            .table-scroll .actions .action-view svg,
            .view-button svg,
            .eye-btn svg,
            .action-btn:not(.action-edit):not(.action-delete):not(.secondary):not(.danger):not(.primary) svg {
                width: 18px !important;
                height: 18px !important;
                stroke: #E9652B !important;
                fill: none !important;
            }
            .branch-view {
                display: inline-grid !important;
                place-items: center !important;
                width: 30px !important;
                height: 30px !important;
                border-radius: 8px !important;
                background: #FAF8F5 !important;
                color: #E9652B !important;
                border: 1px solid rgba(255, 255, 255, .85) !important;
                box-shadow: 3px 3px 6px rgba(163, 155, 148, .18), -3px -3px 6px #FFFFFF !important;
            }
            .branch-view svg {
                width: 15px !important;
                height: 15px !important;
                stroke: #E9652B !important;
                fill: none !important;
            }
            @media (max-width: 768px) {
                .table-card {
                    padding: 14px !important;
                }
                header.topbar,
                header.page-header,
                header.report-header {
                    min-height: 72px !important;
                    height: 72px !important;
                    padding: 0 16px !important;
                }
            }
        `;
        document.head.appendChild(style);
    }

    function injectUnifiedTypographyStyles() {
        if (!document.getElementById('eatz-itim-font')) {
            const link = document.createElement('link');
            link.id = 'eatz-itim-font';
            link.rel = 'stylesheet';
            link.href = 'https://fonts.googleapis.com/css2?family=Itim&display=swap';
            document.head.appendChild(link);
        }
        if (document.getElementById('eatz-ui-typography-style')) return;
        const style = document.createElement('style');
        style.id = 'eatz-ui-typography-style';
        style.textContent = `
            html,
            body,
            button,
            input,
            select,
            textarea,
            h1, h2, h3, h4, h5, h6,
            p, span, a, label, li, th, td, div, nav, aside, header, footer, strong, small, b, text, tspan {
                font-family: 'Itim', "DM Sans", Arial, sans-serif !important;
            }
            body {
                font-size: 14px;
                line-height: 1.5;
            }
            /* CONSISTENT CONTENT CONTAINER PADDING (8PT GRID: 24px / 32px / 40px) */
            main .content,
            main .page-content,
            main .page-container,
            main .report-content {
                padding: 24px 32px 40px !important;
            }
            /* CONSISTENT BREADCRUMB SPACING (12px, 8px BELOW) */
            .page-breadcrumb,
            .eatz-breadcrumb {
                font-size: 12px !important;
                line-height: 1.4 !important;
                margin: 0 0 8px 0 !important;
            }
            /* CONSISTENT PAGE MAIN TITLE WRAPPERS (24px BELOW) */
            main .content > .page-heading,
            main .content > .menu-form-page > .menu-form-heading,
            main .page-content > .page-title,
            main .page-container .section-heading,
            main .page-container .section-top-row {
                margin: 0 0 24px 0 !important;
            }
            /* CONSISTENT STANDALONE PAGE TITLES (32px, 24px BELOW) */
            main .page-content > h2.content-title,
            main .page-container > h2.page-title {
                font-size: 32px !important;
                line-height: 1.25 !important;
                font-weight: 700 !important;
                letter-spacing: 0 !important;
                color: #302C28 !important;
                margin: 0 0 24px 0 !important;
            }
            /* CONSISTENT WRAPPED PAGE TITLES (32px, 0 MARGIN; WRAPPER HANDLES 24px) */
            main .content .page-heading h1,
            main .content .menu-form-heading h1,
            main .page-content > .page-title h2,
            main .page-content .branch-heading h2,
            main .page-content .branch-title h2,
            main .page-container .section-heading h2,
            main .page-container .section-top-row h2 {
                font-size: 32px !important;
                line-height: 1.25 !important;
                font-weight: 700 !important;
                letter-spacing: 0 !important;
                color: #302C28 !important;
                margin: 0 !important;
            }
            /* CONSISTENT PAGE SUBTITLE (14px, 8px BELOW TITLE) */
            main .content .page-heading .subtitle,
            main .content .page-heading p,
            main .content .menu-form-heading p,
            main .page-content > .page-title p,
            main .page-content .branch-subtitle {
                margin: 8px 0 0 0 !important;
                font-size: 14px !important;
                line-height: 1.5 !important;
                font-weight: 400 !important;
                color: #77716B !important;
            }
            /* CONSISTENT SECTION / CARD / MODAL TITLES (20px & 16px) */
            main .report-content .region-title,
            main .report-content .branch-title,
            main .page-content .food-title,
            .menu-section-heading h2,
            .modal-heading h2,
            .modal-header h2,
            .detail-modal-header h2,
            .popup-title,
            .menu-result-title {
                font-size: 20px !important;
                line-height: 1.3 !important;
                font-weight: 700 !important;
            }
            .panel-title,
            .form-card-head,
            .info-card h3,
            .detail-info-card h3,
            .chart-title,
            .ai-heading h4 {
                font-size: 16px !important;
                line-height: 1.4 !important;
                font-weight: 700 !important;
            }
            /* CONSISTENT TABLE & FILTER CONTROL TYPOGRAPHY (14px BODY, 12px CAPTION/BADGES) */
            .table-card .table-scroll thead th {
                font-size: 14px !important;
                line-height: 1.35 !important;
            }
            .table-card .table-scroll tbody td {
                font-size: 14px !important;
                line-height: 1.45 !important;
            }
            .stat-top {
                font-size: 14px !important;
            }
            .stat-value {
                font-size: 32px !important;
                line-height: 1.1 !important;
            }
            .control,
            .search-wrap .control,
            .search-box input,
            .neo-select-trigger,
            .custom-dropdown-trigger,
            .eatz-select-trigger,
            .filter-button {
                font-size: 14px !important;
            }
            .badge,
            .status,
            .multi-tag,
            .multi-tag-more,
            .table-info,
            .rows-label,
            .eatz-footer-info-mirror {
                font-size: 12px !important;
            }
            @media (max-width: 768px) {
                main .content,
                main .page-content,
                main .page-container,
                main .report-content {
                    padding: 16px 16px 32px !important;
                }
                main .page-content > h2.content-title,
                main .page-container > h2.page-title,
                main .content .page-heading h1,
                main .content .menu-form-heading h1,
                main .page-content > .page-title h2,
                main .page-container .section-heading h2,
                main .page-container .section-top-row h2 {
                    font-size: 24px !important;
                }
            }
        `;
        document.head.appendChild(style);
    }

    function initUnifiedChrome() {
        injectUnifiedTypographyStyles();
        if (document.getElementById('loginForm')) return;
        if (!document.getElementById('sidebar-container') && !document.querySelector('.sidebar')) return;
        const header = document.querySelector('header.topbar, header.page-header, header.report-header');
        if (!header) return;

        injectUnifiedChromeStyles();

        const avatarEl = header.querySelector('.profile-icon, .profile-avatar, .avatar, .account-avatar, .report-avatar');
        if (avatarEl) {
            avatarEl.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="9.5" r="3"/><path d="M6.4 18.2c1.2-2.2 3.1-3.3 5.6-3.3s4.4 1.1 5.6 3.3"/></svg>';
            const rightContainer = avatarEl.parentElement;
            if (rightContainer && !rightContainer.querySelector('.profile-divider, .account-divider, .eatz-nav-divider')) {
                const div = document.createElement('span');
                div.className = 'eatz-nav-divider';
                div.setAttribute('aria-hidden', 'true');
                avatarEl.after(div);
            }
        }

        const contentRoot = document.querySelector('main .content, main .page-content, main .page-container, main .report-content');
        if (!contentRoot) return;
        if (contentRoot.querySelector('.page-breadcrumb, .eatz-breadcrumb')) return;

        const normalizeRoute = (p) => String(p || '').replace(/\/+$/, '').replace(/\.html$/i, '').toLowerCase();
        const pathNorm = normalizeRoute(window.location.pathname);
        const entry = BREADCRUMB_MAP.find(item => pathNorm.endsWith(normalizeRoute(item.match)));
        if (!entry) return;

        const nav = document.createElement('nav');
        nav.className = 'page-breadcrumb eatz-breadcrumb';
        nav.setAttribute('aria-label', 'Breadcrumb');

        entry.trail.forEach((crumb, idx) => {
            if (idx > 0) {
                const sep = document.createElement('span');
                sep.innerHTML = '&rsaquo;';
                sep.setAttribute('aria-hidden', 'true');
                nav.appendChild(sep);
            }
            const isLast = idx === entry.trail.length - 1;
            if (isLast) {
                const strong = document.createElement('strong');
                strong.textContent = crumb.label;
                nav.appendChild(strong);
            } else if (crumb.href) {
                const link = document.createElement('a');
                link.href = crumb.href;
                link.textContent = crumb.label;
                nav.appendChild(link);
            } else {
                const span = document.createElement('span');
                span.textContent = crumb.label;
                nav.appendChild(span);
            }
        });

        contentRoot.prepend(nav);
    }

    function injectUnifiedPaginationStyles() {
        if (document.getElementById('eatz-ui-pagination-style')) return;
        const style = document.createElement('style');
        style.id = 'eatz-ui-pagination-style';
        style.textContent = `
            .food-card,
            .table-wrapper,
            .branch-table-box {
                overflow: visible !important;
            }
            .table-footer,
            .branch-footer {
                position: relative;
                z-index: 25;
                display: flex !important;
                flex-direction: row !important;
                align-items: center !important;
                justify-content: space-between !important;
                flex-wrap: wrap !important;
                gap: 15px !important;
                width: 100% !important;
                min-height: 62px !important;
                padding: 16px 6px 4px !important;
                margin-top: 8px !important;
                border-top: 1px solid #EDE7E1 !important;
                border-radius: 0 0 18px 18px !important;
                background: transparent !important;
                color: #85817D !important;
                font-size: 12px !important;
            }
            .table-wrapper > .table-footer,
            .food-card > .table-footer,
            .branch-table-box > .table-footer,
            .neu-card > .table-footer {
                padding: 16px 20px !important;
                margin-top: 0 !important;
            }
            .table-card .table-footer {
                padding: 16px 4px 2px !important;
                margin-top: 8px !important;
            }
            .table-footer .footer-left,
            .table-footer .eatz-footer-left,
            .branch-footer .footer-left,
            .branch-footer .eatz-footer-left {
                display: flex !important;
                align-items: center !important;
                gap: 16px !important;
                flex-wrap: wrap !important;
                min-width: 0;
            }
            .table-footer .table-info,
            .branch-footer .table-info,
            .table-footer .eatz-footer-info-mirror {
                margin: 0 !important;
                color: #85817D !important;
                font-size: 12px !important;
                font-weight: 600 !important;
                white-space: nowrap;
            }
            .rows-dropdown,
            .eatz-rows-dropdown,
            .eatz-rows-group {
                position: relative !important;
                display: inline-flex !important;
                align-items: center !important;
                gap: 12px !important;
                height: 40px !important;
                width: auto !important;
                min-width: 0 !important;
                z-index: 60;
            }
            .rows-dropdown .rows-label,
            .eatz-rows-dropdown .rows-label,
            .eatz-rows-group .rows-label {
                color: #6B655F !important;
                font-size: 13px !important;
                font-weight: 700 !important;
                white-space: nowrap !important;
            }
            .rows-dropdown > select,
            .eatz-rows-dropdown > select {
                position: absolute !important;
                width: 1px !important;
                min-width: 1px !important;
                max-width: 1px !important;
                height: 1px !important;
                padding: 0 !important;
                margin: 0 !important;
                border: 0 !important;
                opacity: 0 !important;
                pointer-events: none !important;
            }
            .table-footer div.rows-select,
            .branch-footer div.rows-select {
                position: relative !important;
                display: inline-flex !important;
                align-items: center !important;
                width: auto !important;
                min-width: 0 !important;
                height: 40px !important;
                padding: 0 !important;
                border: 0 !important;
                background: transparent !important;
                z-index: 65;
            }
            .rows-dropdown .rows-trigger,
            .rows-dropdown .rows-dropdown-trigger,
            .eatz-rows-dropdown .rows-trigger,
            .table-footer div.rows-select .rows-trigger,
            .branch-footer div.rows-select .rows-trigger {
                display: flex !important;
                align-items: center !important;
                justify-content: space-between !important;
                gap: 22px !important;
                min-width: 78px !important;
                width: auto !important;
                height: 40px !important;
                padding: 0 14px !important;
                border: 1px solid #E5DFD9 !important;
                border-radius: 12px !important;
                background: #FFFFFF !important;
                color: #E9652B !important;
                font-size: 13px !important;
                font-weight: 800 !important;
                box-shadow: 0 2px 6px rgba(25, 24, 23, .05) !important;
                cursor: pointer !important;
                transition: .2s ease !important;
            }
            .rows-dropdown .rows-trigger:hover,
            .rows-dropdown.open .rows-trigger,
            .rows-dropdown .rows-dropdown-trigger:hover,
            .rows-dropdown.open .rows-dropdown-trigger,
            .eatz-rows-dropdown .rows-trigger:hover,
            .eatz-rows-dropdown.open .rows-trigger,
            .table-footer div.rows-select .rows-trigger:hover,
            .table-footer div.rows-select.open .rows-trigger,
            .branch-footer div.rows-select .rows-trigger:hover,
            .branch-footer div.rows-select.open .rows-trigger {
                border-color: rgba(233, 101, 43, .45) !important;
                background: #FFF2E9 !important;
                color: #E9652B !important;
            }
            .rows-dropdown .rows-arrow,
            .eatz-rows-dropdown .rows-arrow,
            .table-footer div.rows-select .rows-arrow,
            .branch-footer div.rows-select .rows-arrow {
                display: inline-block !important;
                width: 8px !important;
                height: 8px !important;
                border: 0 !important;
                border-right: 1.8px solid #E9652B !important;
                border-bottom: 1.8px solid #E9652B !important;
                transform: rotate(45deg) translateY(-2px) !important;
                transition: .2s ease !important;
                flex-shrink: 0 !important;
            }
            .rows-dropdown.open .rows-arrow,
            .eatz-rows-dropdown.open .rows-arrow,
            .table-footer div.rows-select.open .rows-arrow,
            .branch-footer div.rows-select.open .rows-arrow {
                transform: rotate(225deg) translate(-2px, -2px) !important;
            }
            .rows-dropdown .rows-menu,
            .rows-dropdown .rows-dropdown-menu,
            .eatz-rows-dropdown .rows-menu,
            .table-footer div.rows-select .rows-menu,
            .branch-footer div.rows-select .rows-menu {
                display: none;
                position: absolute !important;
                right: 0 !important;
                left: auto !important;
                bottom: calc(100% + 10px) !important;
                top: auto !important;
                width: 86px !important;
                padding: 7px !important;
                border: 1px solid #E5DFD9 !important;
                border-radius: 13px !important;
                background: #FFFFFF !important;
                box-shadow: 7px 7px 17px rgba(163, 155, 148, .22), -5px -5px 14px #FFFFFF !important;
                z-index: 950 !important;
            }
            .eatz-rows-dropdown.open-down .rows-menu {
                bottom: auto !important;
                top: calc(100% + 10px) !important;
            }
            .rows-dropdown.open .rows-menu,
            .rows-dropdown.open .rows-dropdown-menu,
            .eatz-rows-dropdown.open .rows-menu,
            .table-footer div.rows-select.open .rows-menu,
            .branch-footer div.rows-select.open .rows-menu {
                display: block !important;
            }
            .rows-dropdown .rows-option,
            .rows-dropdown .rows-dropdown-option,
            .eatz-rows-dropdown .rows-option,
            .table-footer div.rows-select .rows-option,
            .branch-footer div.rows-select .rows-option {
                display: flex !important;
                align-items: center !important;
                width: 100% !important;
                height: 36px !important;
                padding: 0 11px !important;
                border: none !important;
                border-radius: 9px !important;
                background: transparent !important;
                color: #302C28 !important;
                font-size: 12px !important;
                font-weight: 600 !important;
                text-align: left !important;
                cursor: pointer !important;
                transition: .18s ease !important;
            }
            .rows-dropdown .rows-option:hover,
            .rows-dropdown .rows-option.active,
            .rows-dropdown .rows-dropdown-option:hover,
            .rows-dropdown .rows-dropdown-option.active,
            .eatz-rows-dropdown .rows-option:hover,
            .eatz-rows-dropdown .rows-option.active,
            .table-footer div.rows-select .rows-option:hover,
            .table-footer div.rows-select .rows-option.active,
            .branch-footer div.rows-select .rows-option:hover,
            .branch-footer div.rows-select .rows-option.active {
                background: #FFF2E9 !important;
                color: #E9652B !important;
            }
            .rows-dropdown .rows-option.active,
            .rows-dropdown .rows-dropdown-option.active,
            .eatz-rows-dropdown .rows-option.active,
            .table-footer div.rows-select .rows-option.active,
            .branch-footer div.rows-select .rows-option.active {
                font-weight: 800 !important;
            }
            .table-footer .pagination,
            .table-footer .page-boxes,
            .branch-footer .pagination {
                display: flex !important;
                align-items: center !important;
                justify-content: flex-end !important;
                gap: 8px !important;
                margin-left: auto !important;
                flex-wrap: wrap;
            }
            .table-footer .pagination > .page-boxes {
                margin-left: 0 !important;
            }
            .table-footer .page-number,
            .table-footer .page-arrow,
            .table-footer .page-button,
            .table-footer .page-box,
            .branch-footer .page-button {
                display: grid !important;
                place-items: center !important;
                width: 36px !important;
                min-width: 36px !important;
                height: 36px !important;
                padding: 0 !important;
                border: 1px solid #EBE5DF !important;
                border-radius: 10px !important;
                background: #FFFFFF !important;
                color: #191817 !important;
                box-shadow: 0 3px 8px rgba(25, 24, 23, .06) !important;
                font-size: 13px !important;
                font-weight: 700 !important;
                line-height: 1 !important;
                cursor: pointer !important;
                transition: .18s ease !important;
            }
            .table-footer .page-arrow,
            .table-footer .page-box.arrow,
            .table-footer .eatz-page-arrow,
            .branch-footer .eatz-page-arrow {
                color: #6B655F !important;
                font-size: 17px !important;
            }
            .table-footer .eatz-page-arrow svg,
            .branch-footer .eatz-page-arrow svg {
                width: 15px !important;
                height: 15px !important;
                stroke: currentColor !important;
                stroke-width: 2 !important;
                fill: none !important;
            }
            .table-footer .page-number:hover:not(.active):not(:disabled),
            .table-footer .page-arrow:hover:not(:disabled),
            .table-footer .page-button:hover:not(.active):not(:disabled),
            .table-footer .page-box:hover:not(.active):not(:disabled),
            .branch-footer .page-button:hover:not(.active):not(:disabled) {
                background: #FFF2E9 !important;
                color: #E9652B !important;
                border-color: rgba(233, 101, 43, .3) !important;
            }
            .table-footer .page-number.active,
            .table-footer .page-button.active,
            .table-footer .page-box.active,
            .branch-footer .page-button.active {
                border-color: #E9652B !important;
                background: #E9652B !important;
                color: #FFFFFF !important;
                font-size: 13px !important;
                font-weight: 800 !important;
                box-shadow: 0 4px 10px rgba(233, 101, 43, .28) !important;
            }
            .table-footer .page-arrow:disabled,
            .table-footer .page-button:disabled,
            .table-footer .page-box:disabled,
            .table-footer .page-number:disabled,
            .branch-footer .page-button:disabled {
                opacity: .4 !important;
                cursor: not-allowed !important;
            }
            @media (max-width: 768px) {
                .table-footer,
                .branch-footer {
                    align-items: flex-start !important;
                    flex-direction: column !important;
                }
                .table-footer .pagination,
                .table-footer .page-boxes,
                .branch-footer .pagination {
                    width: 100% !important;
                    margin-left: 0 !important;
                    justify-content: flex-start !important;
                }
            }
        `;
        document.head.appendChild(style);
    }

    function tagPaginationArrows(container) {
        if (!container) return;
        container.querySelectorAll('button').forEach(btn => {
            if (btn.classList.contains('active')) return;
            const txt = btn.textContent.trim();
            if (btn.querySelector('svg') || /^[‹›«»<>]$/.test(txt)) {
                btn.classList.add('eatz-page-arrow');
            }
        });
    }

    function createCustomRowsDropdownForSelect(select) {
        const wrap = document.createElement('div');
        wrap.className = 'rows-dropdown eatz-rows-dropdown';

        const label = document.createElement('span');
        label.className = 'rows-label';
        label.textContent = 'Baris Per Halaman';

        select.dataset.skipNeo = 'true';
        select.parentNode.insertBefore(wrap, select);
        wrap.append(label, select);

        const trigger = document.createElement('button');
        trigger.type = 'button';
        trigger.className = 'rows-trigger';
        trigger.setAttribute('aria-haspopup', 'listbox');
        trigger.setAttribute('aria-expanded', 'false');

        const selectedEl = document.createElement('span');
        selectedEl.className = 'eatz-rows-selected';

        const arrowEl = document.createElement('span');
        arrowEl.className = 'rows-arrow';
        arrowEl.setAttribute('aria-hidden', 'true');
        trigger.append(selectedEl, arrowEl);

        const menu = document.createElement('div');
        menu.className = 'rows-menu';
        menu.setAttribute('role', 'listbox');

        wrap.append(trigger, menu);

        const sync = () => {
            const opts = Array.from(select.options);
            const cur = select.value || opts[0]?.value || '5';
            selectedEl.textContent = cur;
            menu.innerHTML = '';
            opts.forEach(opt => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'rows-option' + (opt.value === cur ? ' active' : '');
                btn.dataset.value = opt.value;
                btn.textContent = opt.textContent.trim() || opt.value;
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    select.value = opt.value;
                    select.dispatchEvent(new Event('change', { bubbles: true }));
                    wrap.classList.remove('open', 'open-down');
                    trigger.setAttribute('aria-expanded', 'false');
                    sync();
                });
                menu.appendChild(btn);
            });
        };

        trigger.addEventListener('click', (e) => {
            e.stopPropagation();
            const opening = !wrap.classList.contains('open');
            document.querySelectorAll('.eatz-rows-dropdown.open, .rows-dropdown.open, .rows-select.open').forEach(el => {
                el.classList.remove('open', 'open-down');
                el.querySelector('.rows-trigger, .rows-dropdown-trigger')?.setAttribute('aria-expanded', 'false');
            });
            if (opening) {
                sync();
                const rect = trigger.getBoundingClientRect();
                if (rect.top < 220) wrap.classList.add('open-down');
                wrap.classList.add('open');
                trigger.setAttribute('aria-expanded', 'true');
            }
        });

        select.addEventListener('change', sync);
        new MutationObserver(sync).observe(select, { childList: true });
        sync();
        return wrap;
    }

    function initUnifiedPagination() {
        if (document.getElementById('loginForm')) return;
        const footers = document.querySelectorAll('.table-footer, .branch-footer');
        if (!footers.length) return;

        injectUnifiedPaginationStyles();

        footers.forEach(footer => {
            if (footer.dataset.eatzFooterHarmonized === 'true') return;
            footer.dataset.eatzFooterHarmonized = 'true';

            const pag = footer.querySelector(':scope > .pagination, :scope > .page-boxes')
                || footer.querySelector('.pagination, .page-boxes');

            if (pag) {
                tagPaginationArrows(pag);
                new MutationObserver(() => tagPaginationArrows(pag)).observe(pag, { childList: true, subtree: true });
            }

            let infoEl = footer.querySelector('.table-info, [id$="TableInfo"], #tableInfo');
            if (!infoEl) {
                const scope = footer.closest('section, .food-section, .table-section') || footer.parentElement?.parentElement;
                const srcInfo = scope?.querySelector('#tableInfo, #foodInformation, .table-info');
                if (srcInfo) {
                    const mirror = document.createElement('span');
                    mirror.className = 'table-info eatz-footer-info-mirror';
                    const syncMirror = () => {
                        mirror.textContent = srcInfo.textContent.trim();
                    };
                    syncMirror();
                    new MutationObserver(syncMirror).observe(srcInfo, { childList: true, characterData: true, subtree: true });
                    infoEl = mirror;
                }
            }

            let rowsWidget = footer.querySelector('.rows-dropdown');
            if (rowsWidget) {
                const labelEl = rowsWidget.querySelector('.rows-label');
                if (labelEl) labelEl.textContent = 'Baris Per Halaman';
                const leftBox = footer.querySelector('.footer-left');
                if (leftBox && infoEl && !leftBox.contains(infoEl)) {
                    leftBox.appendChild(infoEl);
                }
                return;
            }

            const existingRowsSelect = footer.querySelector('#rowsSelect, .rows-select:not(select)');
            if (existingRowsSelect) {
                const trig = existingRowsSelect.querySelector('.rows-trigger');
                if (trig) {
                    const oldSvg = trig.querySelector('svg');
                    if (oldSvg) {
                        const arrow = document.createElement('span');
                        arrow.className = 'rows-arrow';
                        arrow.setAttribute('aria-hidden', 'true');
                        oldSvg.replaceWith(arrow);
                    }
                }
                const group = document.createElement('div');
                group.className = 'rows-dropdown eatz-rows-group';
                const lbl = document.createElement('span');
                lbl.className = 'rows-label';
                lbl.textContent = 'Baris Per Halaman';
                group.append(lbl, existingRowsSelect);
                rowsWidget = group;
            } else {
                const nativeSelect = footer.querySelector('select');
                if (nativeSelect) {
                    rowsWidget = createCustomRowsDropdownForSelect(nativeSelect);
                }
            }

            const leftBox = document.createElement('div');
            leftBox.className = 'footer-left eatz-footer-left';
            if (rowsWidget) leftBox.appendChild(rowsWidget);
            if (infoEl) leftBox.appendChild(infoEl);

            const legacyContainers = Array.from(footer.children).filter(el => el !== pag && el !== leftBox);
            footer.prepend(leftBox);
            if (pag && pag.parentElement !== footer) {
                footer.appendChild(pag);
            }
            legacyContainers.forEach(el => {
                if (el !== pag && el !== leftBox) el.remove();
            });
        });

        if (!document.body.dataset.eatzRowsGlobalBound) {
            document.body.dataset.eatzRowsGlobalBound = 'true';
            document.addEventListener('click', (e) => {
                if (!e.target.closest('.eatz-rows-dropdown')) {
                    document.querySelectorAll('.eatz-rows-dropdown.open').forEach(el => {
                        el.classList.remove('open', 'open-down');
                        el.querySelector('.rows-trigger')?.setAttribute('aria-expanded', 'false');
                    });
                }
            });
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape') {
                    document.querySelectorAll('.eatz-rows-dropdown.open').forEach(el => {
                        el.classList.remove('open', 'open-down');
                        el.querySelector('.rows-trigger')?.setAttribute('aria-expanded', 'false');
                    });
                }
            });
        }
    }

    if (typeof document !== 'undefined') {
        const bootEatzUI = () => {
            try { initUnifiedChrome(); } catch {}
            setTimeout(() => {
                try { initUnifiedPagination(); } catch {}
                try { initNeumorphicSelects(); } catch {}
            }, 0);
        };
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', bootEatzUI);
        } else {
            bootEatzUI();
        }
    }

    window.EatzUI = {
        initNeumorphicSelects,
        initUnifiedChrome,
        initUnifiedPagination,
        syncSelect: syncOneEatzSelect
    };

    window.EatzMasterData = {
        BASE_GM_REGIONS,
        canonicalRegionKey,
        regionsMatch,
        getSavedRegions,
        getSavedAssignments,
        getAllRegions,
        getAllRegionNames,
        getRegionNamesForBusinesses,
        populateRegionSelect,
        getAllRegisteredNiks
    };

    window.EatzValidators = EatzValidators;

    window.EatzAuth = {
        SESSION_KEY,
        DEMO_ACCOUNTS,
        resolveUrl,
        getSession,
        setSession,
        clearSession,
        authenticate,
        getHomeUrl,
        requireAuth,
        logout,
        applySessionUI,
        initSidebar
    };
})();
