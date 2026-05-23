(() => {
    document.addEventListener('DOMContentLoaded', () => {
        const loginForm = document.getElementById('login-form');
        const accountIdInput = document.getElementById('account-id');
        const passwordInput = document.getElementById('password');
        const errorMessage = document.getElementById('error-message');
        const submitBtn = document.getElementById('login-submit-btn');
        const btnText = document.getElementById('btn-text');
        const btnLoader = document.getElementById('btn-loader');

        // Check if already logged in
        const currentSession = window.AuthEngine.getCurrentUser();
        if (currentSession) {
            console.log('Active session detected on login page. Auto-redirecting to:', currentSession.user.role);
            handlePostLogin(currentSession.user);
        }

        loginForm?.addEventListener('submit', (e) => {
            e.preventDefault();
            
            // Prevent double-submit
            if (submitBtn.disabled) {
                console.warn('Form already submitting, ignoring duplicate submit');
                return;
            }
            
            // Clear previous errors
            errorMessage.classList.add('hidden');
            
            // Disable button and show loading
            submitBtn.disabled = true;
            btnText.classList.add('hidden');
            btnLoader.classList.remove('hidden');

            const accountId = accountIdInput.value.trim();
            const password = passwordInput.value.trim();

            console.log('Manual login attempt for:', accountId);
            const user = window.AuthEngine.login(accountId, password);

            if (user) {
                console.log('Manual login success. Redirecting...');
                handlePostLogin(user);
            } else {
                console.error('Login failed for account:', accountId);
                errorMessage.textContent = 'Invalid account identifier or password.';
                errorMessage.classList.remove('hidden');
                
                // Re-enable button on error
                submitBtn.disabled = false;
                btnText.classList.remove('hidden');
                btnLoader.classList.add('hidden');
            }
        });

        function handlePostLogin(user) {
            console.log('Redirection initiated for role:', user.role);
            // Bridge session via URL for file:// protocol support
            const sessionBridge = btoa(encodeURIComponent(JSON.stringify(user)));
            const target = (page) => `./${page}?session=${sessionBridge}`;

            switch (user.role) {
                case 'Admin':
                    window.location.href = target('admin.html');
                    break;
                case 'Student':
                    window.location.href = target('student.html');
                    break;
                case 'Organization':
                    window.location.href = target('organization.html');
                    break;
                default:
                    console.error('Unrecognized role:', user.role);
                    // Re-enable button on error
                    submitBtn.disabled = false;
                    btnText.classList.remove('hidden');
                    btnLoader.classList.add('hidden');
            }
        }
    });
})();
