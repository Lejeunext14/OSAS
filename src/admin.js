import { AuthEngine } from './authEngine.js';

document.addEventListener('DOMContentLoaded', () => {
    // 1. SECURITY GUARD: Ensure only Admins can access this page
    const session = AuthEngine.getCurrentUser();
    if (!session || session.user.role !== 'Admin') {
        console.warn('Unauthorized access attempt to Admin Dashboard.');
        window.location.href = 'index.html';
        return;
    }

    // 2. UI INITIALIZATION
    const userDisplayName = document.getElementById('user-display-name');
    const userAccountLabel = document.getElementById('user-account-label');
    const logoutBtn = document.getElementById('logout-button');

    if (userDisplayName) userDisplayName.textContent = session.user.profile.firstName || 'Admin';
    if (userAccountLabel) userAccountLabel.textContent = session.user.accountId;

    // 3. NAVIGATION / ROUTING (Simple Hash-based)
    const navLinks = document.querySelectorAll('[data-view]');
    const views = document.querySelectorAll('.dashboard-view');

    function switchView(viewId) {
        views.forEach(v => v.classList.add('hidden'));
        const targetView = document.getElementById(`view-${viewId}`);
        if (targetView) targetView.classList.remove('hidden');

        // Update active sidebar state
        navLinks.forEach(link => {
            if (link.getAttribute('data-view') === viewId) {
                link.classList.add('bg-primary-900', 'text-white');
                link.classList.remove('text-gray-900', 'hover:bg-gray-100');
            } else {
                link.classList.remove('bg-primary-900', 'text-white');
                link.classList.add('text-gray-900', 'hover:bg-gray-100');
            }
        });
    }

    navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const viewId = link.getAttribute('data-view');
            switchView(viewId);
            window.location.hash = viewId;
        });
    });

    // Handle initial hash or default to overview
    const initialView = window.location.hash.replace('#', '') || 'overview';
    switchView(initialView);

    // 4. LOGOUT
    logoutBtn?.addEventListener('click', (e) => {
        e.preventDefault();
        AuthEngine.logout();
    });
});
