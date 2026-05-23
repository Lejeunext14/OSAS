(function() {
    document.addEventListener('DOMContentLoaded', () => {
        console.log('Admin Dashboard loaded. Validating session...');
        const session = window.AuthEngine.getCurrentUser();
        
        if (!session) {
            console.warn('No session found. Redirecting to login.');
            window.location.href = './index.html';
            return;
        }

        if (session.user.role !== 'Admin') {
            console.warn('Role mismatch. Required: Admin, Found:', session.user.role);
            window.location.href = './index.html';
            return;
        }

        console.log('Session validated. Welcome, Admin.');

        const userDisplayName = document.getElementById('user-display-name');
        const userAccountLabel = document.getElementById('user-account-label');
        const logoutBtn = document.getElementById('logout-button');
        const studentTableBody = document.getElementById('student-table-body');
        const orgTableBody = document.getElementById('org-table-body');
        const studentSearchInput = document.getElementById('student-search');
        const statusCheckboxes = document.querySelectorAll('#filterDropdown input[type="checkbox"]');

        if (userDisplayName) userDisplayName.textContent = session.user.profile.firstName || 'Admin';
        if (userAccountLabel) userAccountLabel.textContent = session.user.accountId;

        function renderStudents() {
            if (!studentTableBody) return;
            const searchTerm = studentSearchInput?.value.toLowerCase() || '';
            const activeStatuses = Array.from(statusCheckboxes).filter(cb => cb.checked).map(cb => cb.value);

            const filteredStudents = window.USER_REGISTRY.users.filter(user => {
                if (user.role !== 'Student') return false;
                const fullName = `${user.profile.firstName} ${user.profile.lastName}`.toLowerCase();
                return (fullName.includes(searchTerm) || user.accountId.toLowerCase().includes(searchTerm)) && activeStatuses.includes(user.profile.status);
            });

            studentTableBody.innerHTML = filteredStudents.map(student => `
                <tr class="bg-white border-b hover:bg-gray-50">
                    <th scope="row" class="px-6 py-4 font-medium text-gray-900">${student.profile.firstName} ${student.profile.lastName}</th>
                    <td class="px-6 py-4 font-mono">${student.accountId}</td>
                    <td class="px-6 py-4">${student.profile.GTID}</td>
                    <td class="px-6 py-4">${getStatusBadge(student.profile.status)}</td>
                    <td class="px-6 py-4"><button onclick="alert('Editing ${student.profile.firstName}')" class="text-primary-600 hover:underline">Edit</button></td>
                </tr>
            `).join('');
        }

        function renderOrganizations() {
            if (!orgTableBody) return;
            const filteredOrgs = window.USER_REGISTRY.users.filter(user => user.role === 'Organization');
            orgTableBody.innerHTML = filteredOrgs.map(org => `
                <tr class="bg-white border-b hover:bg-gray-50">
                    <th scope="row" class="px-6 py-4 font-medium text-gray-900">${org.profile.orgName}</th>
                    <td class="px-6 py-4 font-mono">${org.accountId}</td>
                    <td class="px-6 py-4">${org.profile.category}</td>
                    <td class="px-6 py-4">${getStatusBadge(org.profile.status)}</td>
                    <td class="px-6 py-4"><button onclick="alert('Managing ${org.profile.orgName}')" class="text-primary-600 hover:underline">Manage</button></td>
                </tr>
            `).join('');
        }

        function getStatusBadge(status) {
            const colors = { 'Active': 'bg-green-100 text-green-800', 'Suspended': 'bg-red-100 text-red-800', 'Pending': 'bg-yellow-100 text-yellow-800' };
            return `<span class="${colors[status] || 'bg-gray-100'} text-xs font-medium px-2.5 py-0.5 rounded">${status}</span>`;
        }

        studentSearchInput?.addEventListener('input', renderStudents);
        statusCheckboxes.forEach(cb => cb.addEventListener('change', renderStudents));

        const navLinks = document.querySelectorAll('[data-view]');
        const views = document.querySelectorAll('.dashboard-view');

        function switchView(viewId) {
            views.forEach(v => v.classList.add('hidden'));
            document.getElementById(`view-${viewId}`)?.classList.remove('hidden');
            if (viewId === 'students') renderStudents();
            if (viewId === 'organizations') renderOrganizations();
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
