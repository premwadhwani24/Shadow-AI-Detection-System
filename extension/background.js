// background.js
const API_BASE = "http://localhost:8000";

async function syncServices() {
    try {
        const response = await fetch(`${API_BASE}/api/services`);
        const services = await response.json();
        const aiDomains = services.map(s => s.domain);
        await chrome.storage.local.set({ aiDomains, services });
        
        // Update block rules
        const blockedDomains = services.filter(s => s.action === 'Blocked').map(s => s.domain);
        updateBlockRules(blockedDomains);
    } catch (e) {
        console.error("Failed to sync services", e);
    }
}

function updateBlockRules(blockedDomains) {
    const rules = blockedDomains.map((domain, index) => {
        return {
            id: index + 1,
            priority: 1,
            action: { type: "block" },
            condition: {
                urlFilter: "||" + domain,
                resourceTypes: ["main_frame"]
            }
        };
    });

    chrome.declarativeNetRequest.getDynamicRules(existingRules => {
        const existingIds = existingRules.map(rule => rule.id);
        chrome.declarativeNetRequest.updateDynamicRules({
            removeRuleIds: existingIds,
            addRules: rules
        });
    });
}

chrome.runtime.onInstalled.addListener(() => {
    syncServices();
    chrome.alarms.create("syncSync", { periodInMinutes: 1 });
});

chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === "syncSync") syncServices();
});

chrome.webNavigation.onCompleted.addListener(async (details) => {
    if (details.frameId === 0) {
        const url = new URL(details.url);
        const { services } = await chrome.storage.local.get("services");
        if (services) {
            const service = services.find(s => url.hostname.includes(s.domain));
            if (service) {
                // Log visit
                sendTelemetry(url.href, service.domain, 0, service.baseline_risk, "Allowed");
            }
        }
    }
}, { url: [{ schemes: ['http', 'https'] }] });

async function sendTelemetry(url, domain, dataSize, riskLevel, action) {
    // In a real env, user_id would come from identity API
    const payload = {
        user_id: "user_123",
        url: url,
        domain: domain,
        data_transfer_size: dataSize,
        risk_level: riskLevel,
        action_taken: action
    };
    try {
        await fetch(`${API_BASE}/api/telemetry`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });
    } catch (e) {
        console.error("Telemetry failed", e);
    }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === "TELEMETRY") {
        sendTelemetry(message.url, message.domain, message.size, message.risk, message.action);
    }
});
