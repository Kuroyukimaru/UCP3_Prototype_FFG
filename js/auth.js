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
        { id: 1, name: 'DI Yogyakarta', manager: 'Regina Rana Nabila', branch: 10 },
        { id: 2, name: 'Jawa Barat', manager: 'Putri Aulia Syafira Arif', branch: 5 },
        { id: 3, name: 'Sumatera Barat', manager: 'Faradila Fasya', branch: 3 },
        { id: 4, name: 'DKI Jakarta', manager: 'Nadia Putri', branch: 8 },
        { id: 5, name: 'Jawa Tengah', manager: 'Alya Rahma', branch: 4 },
        { id: 6, name: 'Jawa Timur', manager: 'Dinda Maharani', branch: 6 },
        { id: 7, name: 'Sulawesi Selatan', manager: 'Salsabila Putri', branch: 3 },
        { id: 8, name: 'Sumatera Utara', manager: 'Nabila Azzahra', branch: 4 },
        { id: 9, name: 'Kalimantan Timur', manager: 'Rizka Amelia', branch: 2 },
        { id: 10, name: 'Bali', manager: 'Intan Permata', branch: 5 },
        { id: 11, name: 'Aceh', manager: 'Siti Nurhaliza', branch: 2 },
        { id: 12, name: 'Sumatera Selatan', manager: 'Aulia Rahmawati', branch: 3 },
        { id: 13, name: 'Sulawesi Utara', manager: '-', branch: 2 },
        { id: 14, name: 'Kalimantan Selatan', manager: '-', branch: 3 },
        { id: 15, name: 'Riau', manager: '-', branch: 2 },
        { id: 16, name: 'Lampung', manager: 'Anisa Putri', branch: 4 },
        { id: 17, name: 'Kalimantan Barat', manager: 'Nisa Amalia', branch: 2 },
        { id: 18, name: 'Banten', manager: 'Maya Safitri', branch: 3 },
        { id: 19, name: 'Bengkulu', manager: '-', branch: 2 },
        { id: 20, name: 'Bangka Belitung', manager: '-', branch: 4 },
        { id: 21, name: 'Kepulauan Riau', manager: '-', branch: 2 }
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
            merged.push({
                id: Number(item.id) || (1000 + idx),
                name: String(item.name).trim(),
                manager: item.manager || '-',
                branch: branchCount,
                branchesList: Array.isArray(item.branches) ? item.branches : [],
                isNew: true
            });
        });

        BASE_GM_REGIONS.forEach(item => {
            const key = canonicalRegionKey(item.name);
            if (seen.has(key)) return;
            seen.add(key);
            merged.push({ ...item, isNew: false });
        });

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
        validatePrice(val, max = 500000, min = 1) {
            const digits = String(val || '').replace(/\D/g, '');
            const num = Number(digits);
            if (!digits || !Number.isFinite(num) || num < min || num > max) {
                return `Harga harus antara Rp ${min.toLocaleString('id-ID')} sampai Rp ${max.toLocaleString('id-ID')}.`;
            }
            return '';
        }
    };

    window.EatzMasterData = {
        BASE_GM_REGIONS,
        canonicalRegionKey,
        regionsMatch,
        getSavedRegions,
        getSavedAssignments,
        getAllRegions,
        getAllRegionNames,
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
