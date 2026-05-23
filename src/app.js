import { AuthEngine } from './authEngine.js';

document.addEventListener('DOMContentLoaded', () => {
    const loginForm = document.getElementById('login-form');
    const accountIdInput = document.getElementById('account-id');
    const passwordInput = document.getElementById('password');
    const errorMessage = document.getElementById('error-message');

    // Check if already logged in
    const currentSession = AuthEngine.getCurrentUser();
    if (currentSession) {
        handlePostLogin(currentSession.user);
    }

    loginForm?.addEventListener('submit', (e) => {
        e.preventDefault();
        errorMessage.classList.add('hidden');

        const accountId = accountIdInput.value;
        const password = passwordInput.value;

        const user = AuthEngine.login(accountId, password);

        if (user) {
            handlePostLogin(user);
        } else {
            errorMessage.textContent = 'Invalid account identifier or password.';
            errorMessage.classList.remove('hidden');
        }
    });

    function handlePostLogin(user) {
        // Simulated redirection logic based on user role
        if (user.role === 'Admin') {
            window.location.href = 'admin.html';
            return;
        }

        let message = `Welcome back, ${user.profile.firstName || user.profile.orgName}!`;
        alert(message);
        
        // In a real app, this would route to /dashboard, etc.
        console.log('User Context:', user);
    }
});
