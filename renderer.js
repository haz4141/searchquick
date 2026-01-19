/**
 * SearchQuick - Renderer Process
 * Ultra Fast File Search Utility
 * Developed by HazTech Digital © 2026
 */

const { ipcRenderer, clipboard, shell } = require('electron');

// DOM Elements
const elements = {
    // Window Controls
    minimizeBtn: document.getElementById('minimize-btn'),
    maximizeBtn: document.getElementById('maximize-btn'),
    closeBtn: document.getElementById('close-btn'),

    // Drive Management
    drivesList: document.getElementById('drives-list'),
    refreshDrives: document.getElementById('refresh-drives'),
    indexBtn: document.getElementById('index-btn'),

    // Index Status
    indexStatus: document.getElementById('index-status'),
    stopIndexBtn: document.getElementById('stop-index-btn'),
    progressFill: document.querySelector('.progress-fill'),
    statusDetail: document.querySelector('.status-detail'),
    totalFiles: document.getElementById('total-files'),

    // Search
    searchInput: document.getElementById('search-input'),
    filterType: document.getElementById('filter-type'),
    filterExtension: document.getElementById('filter-extension'),
    clearFilters: document.getElementById('clear-filters'),

    // Results
    resultsCount: document.getElementById('results-count'),
    welcomeScreen: document.getElementById('welcome-screen'),
    resultsContainer: document.getElementById('results-container'),
    resultsList: document.getElementById('results-list'),
    noResults: document.getElementById('no-results'),

    // View Toggle
    viewList: document.getElementById('view-list'),
    viewGrid: document.getElementById('view-grid'),

    // Context Menu
    contextMenu: document.getElementById('context-menu')
};

// State
let selectedDrives = [];
let currentResults = [];
let selectedResultIndex = -1;
let selectedResultPath = null;
let isGridView = false;
let searchTimeout = null;
let fileCount = 0;

// Initialize
document.addEventListener('DOMContentLoaded', init);

async function init() {
    setupWindowControls();
    setupEventListeners();
    await loadDrives();
    updateStats();

    // Focus search input
    elements.searchInput.focus();
}

// Window Controls
function setupWindowControls() {
    elements.minimizeBtn.addEventListener('click', () => {
        ipcRenderer.send('minimize-window');
    });

    elements.maximizeBtn.addEventListener('click', () => {
        ipcRenderer.send('maximize-window');
    });

    elements.closeBtn.addEventListener('click', () => {
        ipcRenderer.send('close-window');
    });
}

// Event Listeners
function setupEventListeners() {
    // Refresh drives
    elements.refreshDrives.addEventListener('click', loadDrives);

    // Index button
    elements.indexBtn.addEventListener('click', startIndexing);

    // Stop indexing
    elements.stopIndexBtn.addEventListener('click', stopIndexing);

    // Search input
    elements.searchInput.addEventListener('input', debounceSearch);

    // Filters
    elements.filterType.addEventListener('change', performSearch);
    elements.filterExtension.addEventListener('change', performSearch);
    elements.clearFilters.addEventListener('click', clearFilters);

    // View toggle
    elements.viewList.addEventListener('click', () => setView('list'));
    elements.viewGrid.addEventListener('click', () => setView('grid'));

    // Keyboard shortcuts
    document.addEventListener('keydown', handleKeyboard);

    // Context menu
    document.addEventListener('click', hideContextMenu);
    document.querySelectorAll('.context-item').forEach(item => {
        item.addEventListener('click', handleContextAction);
    });

    // IPC Events
    ipcRenderer.on('indexing-started', onIndexingStarted);
    ipcRenderer.on('indexing-progress', (event, progress) => onIndexingProgress(progress));
    ipcRenderer.on('indexing-complete', (event, data) => onIndexingComplete(data));
    ipcRenderer.on('indexing-error', (event, error) => onIndexingError(error));
}

// Load Drives
async function loadDrives() {
    elements.drivesList.innerHTML = '<div class="loading"><div class="loading-spinner"></div></div>';

    try {
        const drives = await ipcRenderer.invoke('get-drives');
        renderDrives(drives);
    } catch (error) {
        console.error('Failed to load drives:', error);
        elements.drivesList.innerHTML = '<p style="color: var(--text-muted); padding: 16px; text-align: center;">Failed to load drives</p>';
    }
}

function renderDrives(drives) {
    elements.drivesList.innerHTML = '';

    drives.forEach(drive => {
        const usedPercent = drive.totalSize > 0
            ? Math.round(((drive.totalSize - drive.freeSpace) / drive.totalSize) * 100)
            : 0;

        const freeGB = formatSize(drive.freeSpace);
        const totalGB = formatSize(drive.totalSize);

        const driveEl = document.createElement('div');
        driveEl.className = 'drive-item';
        driveEl.dataset.path = drive.path;

        driveEl.innerHTML = `
      <div class="drive-checkbox">
        <input type="checkbox" id="drive-${drive.letter}" value="${drive.path}">
      </div>
      <div class="drive-icon">
        <i class="fas fa-hdd"></i>
      </div>
      <div class="drive-info">
        <div class="drive-name">
          Local Disk
          <span class="drive-letter">${drive.letter}:</span>
        </div>
        <div class="drive-space">${freeGB} free of ${totalGB}</div>
        <div class="drive-progress">
          <div class="drive-progress-fill" style="width: ${usedPercent}%"></div>
        </div>
      </div>
    `;

        // Click to toggle selection
        driveEl.addEventListener('click', (e) => {
            if (e.target.type !== 'checkbox') {
                const checkbox = driveEl.querySelector('input');
                checkbox.checked = !checkbox.checked;
                checkbox.dispatchEvent(new Event('change'));
            }
        });

        // Checkbox change
        const checkbox = driveEl.querySelector('input');
        checkbox.addEventListener('change', () => {
            if (checkbox.checked) {
                driveEl.classList.add('selected');
                if (!selectedDrives.includes(drive.path)) {
                    selectedDrives.push(drive.path);
                }
            } else {
                driveEl.classList.remove('selected');
                selectedDrives = selectedDrives.filter(d => d !== drive.path);
            }
            updateIndexButton();
        });

        elements.drivesList.appendChild(driveEl);
    });
}

function updateIndexButton() {
    if (selectedDrives.length === 0) {
        elements.indexBtn.innerHTML = '<i class="fas fa-database"></i><span>Select Drives</span>';
        elements.indexBtn.disabled = true;
    } else {
        elements.indexBtn.innerHTML = `<i class="fas fa-database"></i><span>Index ${selectedDrives.length} Drive${selectedDrives.length > 1 ? 's' : ''}</span>`;
        elements.indexBtn.disabled = false;
    }
}

// Indexing
async function startIndexing() {
    if (selectedDrives.length === 0) {
        return;
    }

    elements.indexBtn.disabled = true;
    elements.indexBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i><span>Starting...</span>';

    try {
        await ipcRenderer.invoke('start-indexing', selectedDrives);
    } catch (error) {
        console.error('Indexing failed:', error);
        onIndexingError(error.message);
    }
}

function stopIndexing() {
    ipcRenderer.send('stop-indexing');
    elements.indexStatus.classList.add('hidden');
    elements.indexBtn.disabled = false;
    updateIndexButton();
}

function onIndexingStarted() {
    elements.indexStatus.classList.remove('hidden');
    elements.indexBtn.disabled = true;
    elements.indexBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i><span>Indexing...</span>';
}

function onIndexingProgress(progress) {
    const percent = Math.min(100, (progress.current / 100000) * 100); // Estimate
    elements.progressFill.style.width = `${percent}%`;
    elements.statusDetail.textContent = truncatePath(progress.currentPath, 40);
    elements.totalFiles.textContent = formatNumber(progress.current);
}

function onIndexingComplete(data) {
    fileCount = data.totalFiles;
    elements.indexStatus.classList.add('hidden');
    elements.indexBtn.disabled = false;
    elements.indexBtn.innerHTML = '<i class="fas fa-check"></i><span>Indexing Complete!</span>';
    elements.totalFiles.textContent = formatNumber(data.totalFiles);

    setTimeout(() => {
        updateIndexButton();
    }, 2000);

    // Show ready message
    elements.resultsCount.innerHTML = `<strong>${formatNumber(data.totalFiles)}</strong> files indexed. Start typing to search!`;

    // Focus search input
    elements.searchInput.focus();
}

function onIndexingError(error) {
    elements.indexStatus.classList.add('hidden');
    elements.indexBtn.disabled = false;
    elements.indexBtn.innerHTML = '<i class="fas fa-exclamation-triangle"></i><span>Error</span>';
    console.error('Indexing error:', error);

    setTimeout(() => {
        updateIndexButton();
    }, 2000);
}

// Search
function debounceSearch() {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(performSearch, 100);
}

async function performSearch() {
    const query = elements.searchInput.value.trim();

    if (query.length === 0) {
        showWelcomeScreen();
        elements.resultsCount.innerHTML = fileCount > 0
            ? `<strong>${formatNumber(fileCount)}</strong> files indexed. Start typing to search!`
            : 'Ready to search';
        return;
    }

    const filters = {
        type: elements.filterType.value !== 'all' ? elements.filterType.value : null,
        extension: elements.filterExtension.value !== 'all' ? elements.filterExtension.value : null
    };

    try {
        const startTime = performance.now();
        const results = await ipcRenderer.invoke('search-files', query, filters);
        const endTime = performance.now();
        const searchTime = Math.round(endTime - startTime);

        currentResults = results;

        if (results.length === 0) {
            showNoResults();
            elements.resultsCount.innerHTML = `No results for "<strong>${escapeHtml(query)}</strong>"`;
        } else {
            renderResults(results, query);
            elements.resultsCount.innerHTML = `<strong>${formatNumber(results.length)}</strong> results in ${searchTime}ms`;
        }
    } catch (error) {
        console.error('Search failed:', error);
    }
}

function renderResults(results, query) {
    hideWelcomeScreen();
    elements.noResults.classList.add('hidden');
    elements.resultsContainer.classList.remove('hidden');

    elements.resultsList.innerHTML = '';

    results.forEach((result, index) => {
        const resultEl = document.createElement('div');
        resultEl.className = 'result-item';
        resultEl.dataset.path = result.path;
        resultEl.dataset.index = index;

        const iconClass = result.isDirectory ? 'folder' : result.extension;
        const icon = getFileIcon(result);
        const highlightedName = highlightMatch(result.name, query);

        resultEl.innerHTML = `
      <div class="result-icon ${iconClass}">
        <i class="${icon}"></i>
      </div>
      <div class="result-info">
        <div class="result-name">${highlightedName}</div>
        <div class="result-path">${escapeHtml(result.path)}</div>
      </div>
      <div class="result-meta">
        <span class="result-size">${result.isDirectory ? '--' : formatSize(result.size)}</span>
        <span class="result-date">${formatDate(result.modified)}</span>
      </div>
    `;

        // Click to select
        resultEl.addEventListener('click', () => selectResult(index));

        // Double click to open
        resultEl.addEventListener('dblclick', () => openFile(result.path));

        // Right click for context menu
        resultEl.addEventListener('contextmenu', (e) => showContextMenu(e, result.path));

        elements.resultsList.appendChild(resultEl);
    });
}

function selectResult(index) {
    // Remove previous selection
    document.querySelectorAll('.result-item.selected').forEach(el => {
        el.classList.remove('selected');
    });

    // Select new
    const resultEl = document.querySelector(`.result-item[data-index="${index}"]`);
    if (resultEl) {
        resultEl.classList.add('selected');
        selectedResultIndex = index;
        selectedResultPath = resultEl.dataset.path;
    }
}

function getFileIcon(file) {
    if (file.isDirectory) return 'fas fa-folder';

    const ext = file.extension.toLowerCase();
    const icons = {
        pdf: 'fas fa-file-pdf',
        doc: 'fas fa-file-word',
        docx: 'fas fa-file-word',
        xls: 'fas fa-file-excel',
        xlsx: 'fas fa-file-excel',
        ppt: 'fas fa-file-powerpoint',
        pptx: 'fas fa-file-powerpoint',
        txt: 'fas fa-file-alt',
        jpg: 'fas fa-file-image',
        jpeg: 'fas fa-file-image',
        png: 'fas fa-file-image',
        gif: 'fas fa-file-image',
        mp3: 'fas fa-file-audio',
        wav: 'fas fa-file-audio',
        mp4: 'fas fa-file-video',
        avi: 'fas fa-file-video',
        mkv: 'fas fa-file-video',
        zip: 'fas fa-file-archive',
        rar: 'fas fa-file-archive',
        '7z': 'fas fa-file-archive',
        exe: 'fas fa-window-maximize',
        js: 'fab fa-js',
        ts: 'fab fa-js',
        html: 'fab fa-html5',
        css: 'fab fa-css3-alt',
        py: 'fab fa-python',
        java: 'fab fa-java',
        json: 'fas fa-file-code',
        xml: 'fas fa-file-code'
    };

    return icons[ext] || 'fas fa-file';
}

function highlightMatch(text, query) {
    if (!query) return escapeHtml(text);

    const escapedText = escapeHtml(text);
    const terms = query.toLowerCase().split(' ').filter(t => t.length > 0);

    let result = escapedText;
    terms.forEach(term => {
        const regex = new RegExp(`(${escapeRegex(term)})`, 'gi');
        result = result.replace(regex, '<span class="highlight">$1</span>');
    });

    return result;
}

// View Toggle
function setView(view) {
    isGridView = view === 'grid';

    elements.viewList.classList.toggle('active', !isGridView);
    elements.viewGrid.classList.toggle('active', isGridView);
    elements.resultsList.classList.toggle('grid-view', isGridView);
}

// Filters
function clearFilters() {
    elements.filterType.value = 'all';
    elements.filterExtension.value = 'all';
    performSearch();
}

// Context Menu
function showContextMenu(e, filePath) {
    e.preventDefault();
    selectedResultPath = filePath;

    elements.contextMenu.classList.remove('hidden');
    elements.contextMenu.style.left = `${e.clientX}px`;
    elements.contextMenu.style.top = `${e.clientY}px`;

    // Adjust if menu goes off screen
    const rect = elements.contextMenu.getBoundingClientRect();
    if (rect.right > window.innerWidth) {
        elements.contextMenu.style.left = `${e.clientX - rect.width}px`;
    }
    if (rect.bottom > window.innerHeight) {
        elements.contextMenu.style.top = `${e.clientY - rect.height}px`;
    }
}

function hideContextMenu() {
    elements.contextMenu.classList.add('hidden');
}

function handleContextAction(e) {
    const action = e.currentTarget.dataset.action;

    switch (action) {
        case 'open':
            openFile(selectedResultPath);
            break;
        case 'location':
            openFileLocation(selectedResultPath);
            break;
        case 'copy-path':
            copyToClipboard(selectedResultPath);
            break;
        case 'copy-name':
            const name = selectedResultPath.split('\\').pop();
            copyToClipboard(name);
            break;
    }

    hideContextMenu();
}

function openFile(filePath) {
    ipcRenderer.send('open-file', filePath);
}

function openFileLocation(filePath) {
    ipcRenderer.send('open-file-location', filePath);
}

function copyToClipboard(text) {
    clipboard.writeText(text);
}

// Keyboard Navigation
function handleKeyboard(e) {
    // Ctrl+F to focus search
    if (e.ctrlKey && e.key === 'f') {
        e.preventDefault();
        elements.searchInput.focus();
        elements.searchInput.select();
    }

    // Escape to clear search
    if (e.key === 'Escape') {
        if (document.activeElement === elements.searchInput) {
            elements.searchInput.value = '';
            performSearch();
        }
        hideContextMenu();
    }

    // Arrow keys for navigation
    if (currentResults.length > 0) {
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            const newIndex = Math.min(selectedResultIndex + 1, currentResults.length - 1);
            selectResult(newIndex);
            scrollToResult(newIndex);
        }

        if (e.key === 'ArrowUp') {
            e.preventDefault();
            const newIndex = Math.max(selectedResultIndex - 1, 0);
            selectResult(newIndex);
            scrollToResult(newIndex);
        }

        // Enter to open
        if (e.key === 'Enter' && selectedResultPath) {
            openFile(selectedResultPath);
        }
    }
}

function scrollToResult(index) {
    const resultEl = document.querySelector(`.result-item[data-index="${index}"]`);
    if (resultEl) {
        resultEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
}

// UI Helpers
function showWelcomeScreen() {
    elements.welcomeScreen.classList.remove('hidden');
    elements.resultsContainer.classList.add('hidden');
    elements.noResults.classList.add('hidden');
}

function hideWelcomeScreen() {
    elements.welcomeScreen.classList.add('hidden');
}

function showNoResults() {
    elements.welcomeScreen.classList.add('hidden');
    elements.resultsContainer.classList.add('hidden');
    elements.noResults.classList.remove('hidden');
}

async function updateStats() {
    try {
        const status = await ipcRenderer.invoke('get-index-status');
        fileCount = status.fileCount;
        elements.totalFiles.textContent = formatNumber(status.fileCount);
    } catch (error) {
        console.error('Failed to get stats:', error);
    }
}

// Utility Functions
function formatSize(bytes) {
    if (!bytes || bytes === 0) return '0 B';

    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    const size = (bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1);

    return `${size} ${units[i]}`;
}

function formatDate(date) {
    if (!date) return '';

    const d = new Date(date);
    const now = new Date();
    const diff = now - d;

    // Today
    if (d.toDateString() === now.toDateString()) {
        return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }

    // Yesterday
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    if (d.toDateString() === yesterday.toDateString()) {
        return 'Yesterday';
    }

    // This year
    if (d.getFullYear() === now.getFullYear()) {
        return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
    }

    // Other years
    return d.toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' });
}

function formatNumber(num) {
    return num.toLocaleString();
}

function truncatePath(path, maxLength) {
    if (!path || path.length <= maxLength) return path;
    return '...' + path.slice(-maxLength);
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function escapeRegex(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

console.log('SearchQuick initialized - Developed by HazTech Digital © 2026');
