// content.js
chrome.storage.local.get("aiDomains", ({ aiDomains }) => {
    if (!aiDomains) return;
    
    const currentDomain = window.location.hostname;
    const isAiSite = aiDomains.find(domain => currentDomain.includes(domain));
    
    if (isAiSite) {
        console.log("Shadow-AI Monitor active on", currentDomain);
        
        let sessionDataSize = 0;
        
        // Monitor paste events (high risk of data exfiltration)
        document.addEventListener('paste', (e) => {
            const pastedText = (e.clipboardData || window.clipboardData).getData('text');
            if (pastedText) {
                sessionDataSize += pastedText.length;
                let risk = "Medium";
                if (pastedText.length > 500) risk = "High"; // large text paste
                
                chrome.runtime.sendMessage({
                    type: "TELEMETRY",
                    url: window.location.href,
                    domain: isAiSite,
                    size: pastedText.length,
                    risk: risk,
                    action: "Allowed"
                });
            }
        });
        
        // Monitor long typing (medium risk)
        let typingBuffer = 0;
        document.addEventListener('keyup', (e) => {
            if (e.key.length === 1) typingBuffer++;
            if (typingBuffer > 200) {
                chrome.runtime.sendMessage({
                    type: "TELEMETRY",
                    url: window.location.href,
                    domain: isAiSite,
                    size: typingBuffer,
                    risk: "Medium",
                    action: "Allowed"
                });
                typingBuffer = 0; // reset
            }
        });
    }
});
