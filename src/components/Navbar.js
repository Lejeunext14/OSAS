/**
 * Base Component Class
 * Simulates a React-like component structure.
 */
class OMSCComponent {
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        this.state = {};
    }

    setState(newState) {
        this.state = { ...this.state, ...newState };
        this.render();
    }

    render() {
        if (this.container) {
            this.container.innerHTML = this.template();
            this.afterRender();
        }
    }

    template() { return ``; }
    afterRender() {}
}

window.UI = {
    /**
     * Navbar Component
     */
    Navbar: class extends OMSCComponent {
        template() {
            const user = window.Core.Auth.getCurrentUser();
            return `
                <nav class="fixed top-0 z-50 w-full bg-white border-b border-gray-200">
                    <div class="px-3 py-3 lg:px-5">
                        <div class="flex items-center justify-between">
                            <div class="flex items-center">
                                <span class="text-xl font-bold text-primary-900">OMSC Sync</span>
                            </div>
                            <div class="flex items-center gap-4">
                                <span class="text-sm font-medium text-gray-700">${user?.accountId || ''}</span>
                                <button id="nav-logout" class="text-sm text-red-600 font-semibold hover:underline">Logout</button>
                            </div>
                        </div>
                    </div>
                </nav>
            `;
        }
        afterRender() {
            document.getElementById('nav-logout')?.addEventListener('click', () => window.Core.Auth.logout());
        }
    },

    /**
     * Sidebar Component
     */
    Sidebar: class extends OMSCComponent {
        template() {
            const items = this.state.items || [];
            return `
                <aside class="fixed top-0 left-0 z-40 w-64 h-screen pt-20 transition-transform bg-white border-r border-gray-200">
                    <div class="h-full px-3 pb-4 overflow-y-auto">
                        <ul class="space-y-2 font-medium">
                            ${items.map(item => `
                                <li>
                                    <a href="#${item.view}" data-view="${item.view}" class="flex items-center p-2 text-gray-900 rounded-lg hover:bg-gray-100">
                                        <span class="ms-3">${item.label}</span>
                                    </a>
                                </li>
                            `).join('')}
                        </ul>
                    </div>
                </aside>
            `;
        }
    }
};
