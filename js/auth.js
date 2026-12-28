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
