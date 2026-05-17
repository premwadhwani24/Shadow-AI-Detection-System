const API_BASE = 'http://127.0.0.1:8000/api';

const app = {
    chartInstance: null,
    currentUser: null,
    currentRole: null,

    init() {
        this.checkAuth();
        this.setupNavigation();
        this.setupThemeToggle();
        this.setupSearch();
    },

    checkAuth() {
        const sessionRole = localStorage.getItem('shadowai-role');
        const sessionUser = localStorage.getItem('shadowai-user');
        
        if (sessionRole) {
            this.currentRole = sessionRole;
            this.currentUser = sessionUser || 'Admin';
            this.routeToDashboard();
        } else {
            // Show login screen
            document.getElementById('login-screen').style.display = 'flex';
            document.getElementById('admin-app').style.display = 'none';
            document.getElementById('user-app').style.display = 'none';
        }
    },

    async login(e) {
        e.preventDefault();
        
        const userField = document.getElementById('login-username').value;
        const passField = document.getElementById('login-password').value;
        const errorDiv = document.getElementById('login-error');
        const btn = document.getElementById('login-btn');
        
        errorDiv.style.display = 'none';
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Authenticating...';
        btn.disabled = true;

        try {
            const res = await fetch(`${API_BASE}/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username: userField, password: passField })
            });
            
            if (res.ok) {
                const data = await res.json();
                localStorage.setItem('shadowai-role', data.role);
                localStorage.setItem('shadowai-user', data.username || 'Admin');
                
                this.currentRole = data.role;
                this.currentUser = data.username || 'Admin';
                
                this.routeToDashboard();
            } else {
                throw new Error("Invalid credentials");
            }
        } catch (error) {
            errorDiv.textContent = "Invalid username or password.";
            errorDiv.style.display = 'block';
        } finally {
            btn.innerHTML = 'Login';
            btn.disabled = false;
        }
    },

    logout() {
        localStorage.removeItem('shadowai-role');
        localStorage.removeItem('shadowai-user');
        this.currentRole = null;
        this.currentUser = null;
        
        // Reset forms
        document.getElementById('login-form').reset();
        
        // Stop fetching data if it was running
        if(this.refreshInterval) {
            clearInterval(this.refreshInterval);
        }
        
        // Go back to auth view
        this.checkAuth();
    },

    routeToDashboard() {
        document.getElementById('login-screen').style.display = 'none';
        
        if (this.currentRole === 'admin') {
            document.getElementById('admin-app').style.display = 'flex';
            document.getElementById('user-app').style.display = 'none';
            
            // Start Admin Data Lifecycle
            this.refreshData();
            this.refreshInterval = setInterval(() => this.refreshData(), 30000);
            
        } else if (this.currentRole === 'user') {
            document.getElementById('admin-app').style.display = 'none';
            document.getElementById('user-app').style.display = 'flex';
            
            // Setup User Dashboard Details
            document.getElementById('user-welcome-name').textContent = this.currentUser;
            document.getElementById('user-avatar').src = `https://ui-avatars.com/api/?name=${this.currentUser}&background=random`;
            // default identity for their simulator
            const simUserField = document.getElementById('user-sim-user');
            if(simUserField) simUserField.value = this.currentUser;
            
            this.fetchUserPolicies();
        }
    },

    toggleTheme() {
        document.getElementById('theme-btn').click(); // proxy to the existing implementation
        
        // also update the user header icon
        setTimeout(() => {
            const isDark = document.documentElement.classList.contains('dark');
            const icon = document.querySelector('.user-theme-icon');
            if(icon) {
                if(isDark) {
                    icon.classList.replace('fa-sun', 'fa-moon');
                } else {
                    icon.classList.replace('fa-moon', 'fa-sun');
                }
            }
        }, 50);
    },

    setupNavigation() {
        const navItems = document.querySelectorAll('.nav-item');
        const views = document.querySelectorAll('.view-section');

        navItems.forEach(item => {
            item.addEventListener('click', (e) => {
                e.preventDefault();
                const targetId = item.getAttribute('data-target');
                
                // Update active nav class
                navItems.forEach(nav => nav.classList.remove('active'));
                item.classList.add('active');

                // Update page title
                const titleText = item.textContent.trim();
                document.getElementById('page-title').textContent = titleText !== 'Dashboard' ? titleText : 'Monitoring Dashboard';

                // Switch view
                views.forEach(view => {
                    view.classList.remove('active');
                    if (view.id === targetId) {
                        view.classList.add('active');
                    }
                });
            });
        });
    },

    setupThemeToggle() {
        const btn = document.getElementById('theme-btn');
        const html = document.documentElement;
        const icon = btn.querySelector('i');
        const text = btn.querySelector('span');

        // Check local storage for theme preference
        const savedTheme = localStorage.getItem('shadowai-theme');
        if (savedTheme === 'light') {
            html.classList.remove('dark');
            icon.classList.replace('fa-moon', 'fa-sun');
            text.textContent = 'Light Mode';
        }

        btn.addEventListener('click', () => {
            if (html.classList.contains('dark')) {
                html.classList.remove('dark');
                localStorage.setItem('shadowai-theme', 'light');
                icon.classList.replace('fa-moon', 'fa-sun');
                text.textContent = 'Light Mode';
            } else {
                html.classList.add('dark');
                localStorage.setItem('shadowai-theme', 'dark');
                icon.classList.replace('fa-sun', 'fa-moon');
                text.textContent = 'Dark Mode';
            }
            // Update chart colors
            if (this.chartInstance) {
                this.updateChartTheme();
            }
        });
    },

    setupSearch() {
        const searchInput = document.getElementById('log-search');
        searchInput.addEventListener('input', (e) => {
            const term = e.target.value.toLowerCase();
            const rows = document.querySelectorAll('#logs-table-body tr');
            rows.forEach(row => {
                const text = row.textContent.toLowerCase();
                row.style.display = text.includes(term) ? '' : 'none';
            });
        });
    },

    async refreshData() {
        try {
            if (this.currentRole === 'admin') {
                await Promise.all([
                    this.fetchStats(),
                    this.fetchActivityLogs(),
                    this.fetchAlerts(),
                    this.fetchPolicies(),
                    this.fetchReports()
                ]);
            }
        } catch (error) {
            console.error('Error fetching data:', error);
        }
    },

    async fetchStats() {
        const res = await fetch(`${API_BASE}/stats`);
        const data = await res.json();
        
        // Update Stats Cards
        this.animateValue('stat-total-events', data.total_events);
        this.animateValue('stat-active-alerts', data.active_alerts);
        this.animateValue('stat-total-users', data.unique_users);

        // Update Chart
        this.renderRiskChart(data.risk_breakdown);
        
        // Populate Top Platforms
        const platformsList = document.getElementById('top-platforms-list');
        platformsList.innerHTML = data.top_platforms.map(p => `
            <div class="alert-item" style="border-left-color: var(--accent-blue)">
                <div class="alert-msg">${p.name}</div>
                <div class="alert-meta">${p.count} interaction(s)</div>
            </div>
        `).join('') || `<div class="empty-state">No data available yet.</div>`;
    },

    async fetchLogs() {
        const res = await fetch(`${API_BASE}/logs?limit=50`);
        const logs = await res.json();
        const tbody = document.getElementById('logs-table-body');
        
        tbody.innerHTML = logs.map(log => `
            <tr>
                <td>${new Date(log.timestamp).toLocaleString()}</td>
                <td><span class="highlight">${log.user_id}</span></td>
                <td><strong>${log.service_name}</strong></td>
                <td><span class="text-secondary" style="font-size: 0.75rem" title="${log.url}">${log.url.substring(0, 30)}${log.url.length > 30 ? '...' : ''}</span></td>
                <td>${this.formatBytes(log.data_transfer_size)}</td>
                <td><span class="risk-tag risk-${log.risk_level}">${log.risk_level}</span></td>
                <td><span class="action-${log.action_taken}">${log.action_taken}</span></td>
            </tr>
        `).join('') || `<tr><td colspan="7" class="empty-state">No logs found.</td></tr>`;
    },

    async fetchAlerts() {
        const res = await fetch(`${API_BASE}/alerts`);
        const alerts = await res.json();
        
        const activeAlertsCount = alerts.filter(a => !a.resolved).length;
        const badge = document.getElementById('alert-badge');
        badge.textContent = activeAlertsCount;
        badge.style.display = activeAlertsCount > 0 ? 'inline-block' : 'none';

        // Populate Table (All alerts)
        const tbody = document.getElementById('alerts-table-body');
        tbody.innerHTML = alerts.map(alert => `
            <tr>
                <td>${new Date(alert.timestamp).toLocaleString()}</td>
                <td><span class="risk-tag risk-${alert.severity}">${alert.severity}</span></td>
                <td>${alert.message}</td>
                <td>${alert.user_id || '-'}</td>
                <td>${alert.url || '-'}</td>
                <td><span class="status-${alert.resolved ? 'Resolved' : 'Unresolved'}">${alert.resolved ? 'Resolved' : 'Active'}</span></td>
            </tr>
        `).join('') || `<tr><td colspan="6" class="empty-state">No alerts found.</td></tr>`;

        // Populate Dashboard Recent Alerts (Only active & high severity ones as a preview)
        const recentList = document.getElementById('recent-alerts-list');
        const activeAlerts = alerts.filter(a => !a.resolved).slice(0, 5);
        recentList.innerHTML = activeAlerts.map(alert => `
            <div class="alert-item ${alert.severity}">
                <div class="alert-time">${new Date(alert.timestamp).toLocaleString()}</div>
                <div class="alert-msg">${alert.message}</div>
                <div class="alert-meta">${alert.user_id || 'Unknown User'} | ${alert.url ? new URL(alert.url).hostname : 'N/A'}</div>
            </div>
        `).join('') || `<div class="empty-state">No critical alerts found. Everything looks safe.</div>`;
    },

    async fetchPolicies() {
        const res = await fetch(`${API_BASE}/services`);
        const services = await res.json();
        
        const tbody = document.getElementById('policies-table-body');
        tbody.innerHTML = services.map(service => `
            <tr>
                <td><code>${service.domain}</code></td>
                <td><strong>${service.name}</strong></td>
                <td><span class="risk-tag risk-${service.baseline_risk}">${service.baseline_risk}</span></td>
                <td><span class="action-${service.action}">${service.action}</span></td>
                <td>
                    <select class="policy-select" id="policy-${service.domain}">
                        <option value="Allowed" ${service.action === 'Allowed' ? 'selected' : ''}>Allow</option>
                        <option value="Restricted" ${service.action === 'Restricted' ? 'selected' : ''}>Restrict</option>
                        <option value="Blocked" ${service.action === 'Blocked' ? 'selected' : ''}>Block</option>
                    </select>
                    <button class="glass-btn btn-sm" onclick="app.updatePolicy('${service.domain}')">Save</button>
                </td>
            </tr>
        `).join('') || `<tr><td colspan="5" class="empty-state">No AI services configured.</td></tr>`;
    },

    async updatePolicy(domain) {
        const selectElement = document.getElementById(`policy-${domain}`);
        const action = selectElement.value;
        const btn = selectElement.nextElementSibling;
        
        const originalText = btn.textContent;
        btn.textContent = 'Saving...';
        btn.disabled = true;

        try {
            const res = await fetch(`${API_BASE}/policies`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ domain, action })
            });
            
            if (res.ok) {
                // Flash success green on button temporarily
                btn.style.borderColor = 'var(--accent-green)';
                btn.style.color = 'var(--accent-green)';
                setTimeout(() => {
                    btn.style.borderColor = '';
                    btn.style.color = '';
                }, 1000);
                this.fetchPolicies(); // Refresh table view
            }
        } catch (error) {
            console.error('Error updating policy:', error);
            alert('Failed to update policy');
        } finally {
            btn.textContent = originalText;
            btn.disabled = false;
        }
    },

    async runSimulation(e) {
        e.preventDefault();
        
        const btn = document.getElementById('sim-submit-btn');
        const originalText = btn.innerHTML;
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Sending...';
        btn.disabled = true;

        const userId = document.getElementById('sim-user').value;
        const domain = document.getElementById('sim-domain').value;
        const userInput = document.getElementById('sim-input').value;

        // Construct mock telemetry payload
        const payload = {
            user_id: userId,
            url: `https://${domain}/chat/mock-session`,
            domain: domain,
            data_transfer_size: userInput.length,
            user_input: userInput,
            action_taken: "Allowed"
        };

        try {
            const res = await fetch(`${API_BASE}/telemetry`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const result = await res.json();

            const resultDiv = document.getElementById('sim-result');
            resultDiv.style.display = 'block';
            
            if (res.ok) {
                const colorClass = result.computed_risk === 'High' ? 'text-red-500' : 
                                  (result.computed_risk === 'Medium' ? 'text-orange-500' : 'text-green-500');
                                  
                resultDiv.innerHTML = `
                    <div style="padding: 16px; border-radius: 12px; background: rgba(var(--glass-bg), 0.8); border: 1px solid var(--accent-blue);">
                        <h4 style="margin-bottom: 8px;"><i class="fa-solid fa-circle-check" style="color: var(--accent-green)"></i> Telemetry Sent Successfully</h4>
                        <p style="font-size: 0.875rem;">The Risk Engine analyzed the prompt and classified it as: <strong style="color: var(--accent-${result.computed_risk.toLowerCase()});">${result.computed_risk} Risk</strong></p>
                        <p style="font-size: 0.875rem; margin-top: 4px;">Policy engine action: <strong>${result.policy_action}</strong></p>
                    </div>
                `;
                
                // Refresh dashboard data so the user can see the alert immediately
                await this.refreshData();
                
                // Clear input textarea
                document.getElementById('sim-input').value = "";
            } else {
                throw new Error("Failed to send telemetry");
            }
        } catch (error) {
            console.error('Simulation error:', error);
            alert('Simulation failed. Make sure the backend is running.');
        } finally {
            btn.innerHTML = originalText;
            btn.disabled = false;
        }
    },

    async runUserSimulation(e) {
        e.preventDefault();
        
        const btn = document.getElementById('user-sim-submit-btn');
        const originalText = btn.innerHTML;
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Analyzing...';
        btn.disabled = true;

        const userId = this.currentUser || "employee";
        const domain = document.getElementById('user-sim-domain').value;
        const userInput = document.getElementById('user-sim-input').value;

        const payload = {
            user_id: userId,
            url: `https://${domain}/chat/mock-session`,
            domain: domain,
            data_transfer_size: userInput.length,
            user_input: userInput,
            action_taken: "Allowed"
        };

        try {
            const res = await fetch(`${API_BASE}/telemetry`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const result = await res.json();

            const resultDiv = document.getElementById('user-sim-result');
            resultDiv.style.display = 'block';
            
            if (res.ok) {
                const colorClass = result.computed_risk === 'High' ? 'var(--accent-red)' : 
                                  (result.computed_risk === 'Medium' ? 'var(--accent-orange)' : 'var(--accent-green)');
                                  
                // If the prompt is High Risk, show a warning. Note: In a real system, we'd check if policy_action was blocked. 
                const isBlocked = result.policy_action === 'Blocked';
                
                resultDiv.innerHTML = `
                    <div style="padding: 16px; border-radius: 12px; background: rgba(var(--glass-bg), 0.8); border: 1px solid ${isBlocked ? 'var(--accent-red)' : colorClass};">
                        <h4 style="margin-bottom: 8px;">
                            ${isBlocked ? '<i class="fa-solid fa-ban" style="color: var(--accent-red)"></i> Interaction Blocked' : '<i class="fa-solid fa-circle-check" style="color: var(--accent-green)"></i> Interaction Allowed'}
                        </h4>
                        <p style="font-size: 0.875rem;">Risk Engine Classification: <strong style="color: ${colorClass};">${result.computed_risk} Risk</strong></p>
                        <p style="font-size: 0.75rem; margin-top: 8px; color: var(--text-secondary)">Your interaction has been logged securely with the admin team.</p>
                    </div>
                `;
                
                document.getElementById('user-sim-input').value = "";
            } else {
                throw new Error("Failed to send telemetry");
            }
        } catch (error) {
            console.error('Simulation error:', error);
            alert('Simulation failed. Make sure the backend is running.');
        } finally {
            btn.innerHTML = originalText;
            btn.disabled = false;
        }
    },
    
    async fetchUserPolicies() {
        try {
            const res = await fetch(`${API_BASE}/services`);
            const services = await res.json();
            
            const tbody = document.getElementById('user-policies-body');
            tbody.innerHTML = services.map(service => `
                <tr>
                    <td>
                        <div style="font-weight: 600;">${service.name}</div>
                        <div style="font-size: 0.75rem; color: var(--text-secondary)">${service.domain}</div>
                    </td>
                    <td><span class="action-${service.action}">${service.action}</span></td>
                </tr>
            `).join('') || `<tr><td colspan="2" class="empty-state">No policies published yet.</td></tr>`;
        } catch (error) {
            console.error("Failed to load policies", error);
        }
    },

    async fetchActivityLogs() {
        try {
            const res = await fetch(`${API_BASE}/logs`);
            const logs = await res.json();
            
            const tbody = document.getElementById('activity-logs-body');
            tbody.innerHTML = logs.map(log => `
                <tr>
                    <td>
                        <div style="font-weight: 600;">${log.user_id}</div>
                    </td>
                    <td>
                        <div style="font-weight: 500;">${log.service_name}</div>
                    </td>
                    <td>${new Date(log.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</td>
                    <td><span class="risk-badge risk-${log.risk_level.toLowerCase()}">${log.risk_level}</span></td>
                </tr>
            `).join('') || `<tr><td colspan="4" class="empty-state">No activity recorded yet</td></tr>`;
        } catch (error) {
            console.error("Failed to load policies", error);
        }
    },

    async fetchReports() {
        try {
            const res = await fetch(`${API_BASE}/reports/monthly`);
            const report = await res.json();
            
            const contentDiv = document.getElementById('report-content');
            
            let html = `
                <div style="margin-bottom: 24px;">
                    <h4 style="color: var(--text-secondary); margin-bottom: 8px;">AI Tool Usage Report</h4>
                    <p><strong>Total AI interactions:</strong> <span class="highlight">${report.total_interactions}</span></p>
                </div>
                <div style="margin-bottom: 24px; padding-left: 16px; border-left: 3px solid rgba(var(--glass-border), 0.5);">
            `;
            
            report.breakdown.forEach(item => {
                html += `<p>${item.platform}: <strong>${item.count}</strong></p>`;
            });
            
            html += `
                </div>
                <div style="margin-top: 32px; padding: 16px; border-radius: 8px; background: rgba(239, 68, 68, 0.1); border: 1px solid var(--accent-red);">
                    <p style="color: var(--accent-red);"><strong>High Risk Incidents:</strong> ${report.high_risk_incidents}</p>
                </div>
            `;
            
            contentDiv.innerHTML = html;
        } catch (error) {
            console.error("Failed to fetch reports", error);
            document.getElementById('report-content').innerHTML = `<div class="empty-state text-red-500">Failed to load report data.</div>`;
        }
    },

    async submitOrgSetup(e) {
        e.preventDefault();
        
        const btn = document.getElementById('setup-submit-btn');
        const originalText = btn.innerHTML;
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Deploying...';
        btn.disabled = true;

        const name = document.getElementById('setup-org-name').value;
        const industry = document.getElementById('setup-org-type').value;

        try {
            const res = await fetch(`${API_BASE}/setup`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, industry })
            });

            if (res.ok) {
                document.getElementById('setup-result').style.display = 'block';
                setTimeout(() => {
                    document.getElementById('setup-result').style.display = 'none';
                    document.getElementById('setup-form').reset();
                }, 5000);
            }
        } catch (error) {
            console.error('Setup failed:', error);
            alert('Setup failed to contact the backend.');
        } finally {
            btn.innerHTML = originalText;
            btn.disabled = false;
        }
    },

    // UI Helpers
    animateValue(id, targetValue) {
        const el = document.getElementById(id);
        const current = parseInt(el.textContent) || 0;
        if (current === targetValue) return;

        // Simple instantaneous update since intervals could be weird if fast updates
        el.textContent = targetValue;
    },

    formatBytes(bytes) {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    },

    renderRiskChart(data) {
        const ctx = document.getElementById('riskChart').getContext('2d');
        const isDark = document.documentElement.classList.contains('dark');
        const textColor = isDark ? '#f8fafc' : '#0f172a';

        const chartData = {
            labels: ['Low Risk', 'Medium Risk', 'High Risk'],
            datasets: [{
                data: [data['Low'] || 0, data['Medium'] || 0, data['High'] || 0],
                backgroundColor: [
                    '#10b981', // green
                    '#f97316', // orange
                    '#ef4444'  // red
                ],
                borderWidth: 0,
                hoverOffset: 4
            }]
        };

        const config = {
            type: 'doughnut',
            data: chartData,
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '70%',
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            color: textColor,
                            font: { family: 'Inter', size: 12 }
                        }
                    }
                }
            }
        };

        if (this.chartInstance) {
            this.chartInstance.data.datasets[0].data = chartData.datasets[0].data;
            this.chartInstance.update();
        } else {
            this.chartInstance = new Chart(ctx, config);
        }
    },

    updateChartTheme() {
        const isDark = document.documentElement.classList.contains('dark');
        const textColor = isDark ? '#f8fafc' : '#0f172a';
        if (this.chartInstance) {
            this.chartInstance.options.plugins.legend.labels.color = textColor;
            this.chartInstance.update();
        }
    }
};

document.addEventListener('DOMContentLoaded', () => {
    app.init();
});
