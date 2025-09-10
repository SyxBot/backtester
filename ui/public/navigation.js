// Navigation functionality for tabs
function showTab(tabName) {
    // Hide all tab contents
    document.querySelectorAll('.tab-content').forEach(content => {
        content.style.display = 'none';
    });
    
    // Remove active class from all tab buttons
    document.querySelectorAll('.tab-button').forEach(button => {
        button.classList.remove('active');
    });
    
    // Show selected tab content
    const tabContent = document.getElementById(tabName + '-tab');
    if (tabContent) {
        tabContent.style.display = 'block';
    }
    
    // Add active class to clicked button
    event.target.classList.add('active');
    
    // Load Strategy Builder if needed
    if (tabName === 'strategy' && !window.strategyBuilderLoaded) {
        loadStrategyBuilder();
    }
}

function loadStrategyBuilder() {
    const strategyTab = document.getElementById('strategy-tab');
    if (strategyTab) {
        // Load Strategy Builder content
        fetch('../strategy.html')
            .then(response => response.text())
            .then(html => {
                // Extract body content from strategy.html
                const parser = new DOMParser();
                const doc = parser.parseFromString(html, 'text/html');
                const bodyContent = doc.body.innerHTML;
                strategyTab.innerHTML = bodyContent;
                
                // Load strategy scripts
                return Promise.all([
                    loadScript('../api.js'),
                    loadScript('../strategy.js'),
                    loadCSS('../styles.css')
                ]);
            })
            .then(() => {
                window.strategyBuilderLoaded = true;
                console.log('Strategy Builder loaded successfully');
            })
            .catch(error => {
                strategyTab.innerHTML = '<div style="padding: 20px; color: red;">Error loading Strategy Builder: ' + error.message + '</div>';
            });
    }
}

function loadScript(src) {
    return new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = src;
        script.onload = resolve;
        script.onerror = reject;
        document.head.appendChild(script);
    });
}

function loadCSS(href) {
    return new Promise((resolve, reject) => {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = href;
        link.onload = resolve;
        link.onerror = reject;
        document.head.appendChild(link);
    });
}