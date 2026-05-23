(function() {
    document.addEventListener('DOMContentLoaded', () => {
        const session = window.AuthEngine.getCurrentUser();
        if (!session || session.user.role !== 'Student') {
            window.location.href = './index.html';
            return;
        }

        const userDisplayName = document.getElementById('user-display-name');
        const userAccountLabel = document.getElementById('user-account-label');
        const logoutBtn = document.getElementById('logout-button');

        if (userDisplayName) userDisplayName.textContent = `${session.user.profile.firstName} ${session.user.profile.lastName}`;
        if (userAccountLabel) userAccountLabel.textContent = session.user.accountId;

        const navLinks = document.querySelectorAll('[data-view]');
        const views = document.querySelectorAll('.dashboard-view');

        function switchView(viewId) {
            views.forEach(v => v.classList.add('hidden'));
            document.getElementById(`view-${viewId}`)?.classList.remove('hidden');
            navLinks.forEach(link => {
                const isActive = link.getAttribute('data-view') === viewId;
                link.classList.toggle('bg-primary-900', isActive);
                link.classList.toggle('text-white', isActive);
            });
        }

        navLinks.forEach(link => link.addEventListener('click', (e) => {
            const viewId = link.getAttribute('data-view');
            switchView(viewId);
            window.location.hash = viewId;
        }));

        switchView(window.location.hash.replace('#', '') || 'overview');
        logoutBtn?.addEventListener('click', (e) => {
            e.preventDefault();
            window.AuthEngine.logout();
        });
    });
})();
