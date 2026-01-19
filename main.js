const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');

let mainWindow;
let fileIndex = [];
let isIndexing = false;
let indexingProgress = { current: 0, total: 0, currentPath: '' };

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    frame: false,
    transparent: false,
    backgroundColor: '#0a0a0f',
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      enableRemoteModule: true
    },
    icon: path.join(__dirname, 'assets', 'icon.ico')
  });

  mainWindow.loadFile('index.html');
  
  // Uncomment for debugging
  // mainWindow.webContents.openDevTools();
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

// Window controls
ipcMain.on('minimize-window', () => {
  mainWindow.minimize();
});

ipcMain.on('maximize-window', () => {
  if (mainWindow.isMaximized()) {
    mainWindow.unmaximize();
  } else {
    mainWindow.maximize();
  }
});

ipcMain.on('close-window', () => {
  mainWindow.close();
});

// Get available drives
ipcMain.handle('get-drives', async () => {
  const drives = [];
  
  // Windows drive letters
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  
  for (const letter of letters) {
    const drivePath = `${letter}:\\`;
    try {
      await fs.promises.access(drivePath, fs.constants.R_OK);
      const stats = await fs.promises.stat(drivePath);
      
      // Try to get drive info
      let driveInfo = { path: drivePath, letter: letter, label: `Local Disk (${letter}:)` };
      
      try {
        // Get free space using Node.js
        const { exec } = require('child_process');
        const spaceInfo = await new Promise((resolve) => {
          exec(`wmic logicaldisk where "DeviceID='${letter}:'" get Size,FreeSpace /format:csv`, (error, stdout) => {
            if (!error) {
              const lines = stdout.trim().split('\n');
              if (lines.length > 1) {
                const parts = lines[1].split(',');
                if (parts.length >= 3) {
                  resolve({
                    freeSpace: parseInt(parts[1]) || 0,
                    totalSize: parseInt(parts[2]) || 0
                  });
                  return;
                }
              }
            }
            resolve({ freeSpace: 0, totalSize: 0 });
          });
        });
        driveInfo.freeSpace = spaceInfo.freeSpace;
        driveInfo.totalSize = spaceInfo.totalSize;
      } catch (e) {
        driveInfo.freeSpace = 0;
        driveInfo.totalSize = 0;
      }
      
      drives.push(driveInfo);
    } catch (err) {
      // Drive doesn't exist or isn't accessible
    }
  }
  
  return drives;
});

// Fast file indexing
async function indexDirectory(dirPath, selectedDrives) {
  const results = [];
  
  async function walkDir(currentPath, depth = 0) {
    if (depth > 50) return; // Prevent too deep recursion
    
    try {
      const entries = await fs.promises.readdir(currentPath, { withFileTypes: true });
      
      for (const entry of entries) {
        if (isIndexing === false) return; // Stop if cancelled
        
        const fullPath = path.join(currentPath, entry.name);
        
        indexingProgress.current++;
        indexingProgress.currentPath = fullPath;
        
        // Send progress update every 500 files
        if (indexingProgress.current % 500 === 0) {
          mainWindow.webContents.send('indexing-progress', indexingProgress);
        }
        
        try {
          const stats = await fs.promises.stat(fullPath);
          
          results.push({
            name: entry.name,
            path: fullPath,
            isDirectory: entry.isDirectory(),
            size: stats.size,
            modified: stats.mtime,
            extension: entry.isDirectory() ? 'folder' : path.extname(entry.name).toLowerCase().slice(1) || 'file'
          });
          
          // Recursively index subdirectories
          if (entry.isDirectory()) {
            // Skip system folders for performance
            const skipFolders = ['$Recycle.Bin', 'System Volume Information', 'Windows', 'node_modules', '.git', 'AppData'];
            if (!skipFolders.includes(entry.name)) {
              await walkDir(fullPath, depth + 1);
            }
          }
        } catch (statErr) {
          // Skip files we can't stat
        }
      }
    } catch (err) {
      // Skip directories we can't read
    }
  }
  
  for (const drive of selectedDrives) {
    if (isIndexing) {
      await walkDir(drive);
    }
  }
  
  return results;
}

// Start indexing
ipcMain.handle('start-indexing', async (event, selectedDrives) => {
  if (isIndexing) return { success: false, message: 'Already indexing' };
  
  isIndexing = true;
  indexingProgress = { current: 0, total: 0, currentPath: '' };
  fileIndex = [];
  
  mainWindow.webContents.send('indexing-started');
  
  try {
    fileIndex = await indexDirectory(selectedDrives, selectedDrives);
    isIndexing = false;
    mainWindow.webContents.send('indexing-complete', { totalFiles: fileIndex.length });
    return { success: true, totalFiles: fileIndex.length };
  } catch (err) {
    isIndexing = false;
    mainWindow.webContents.send('indexing-error', err.message);
    return { success: false, message: err.message };
  }
});

// Stop indexing
ipcMain.on('stop-indexing', () => {
  isIndexing = false;
});

// Search files
ipcMain.handle('search-files', async (event, query, filters = {}) => {
  if (!query || query.length < 1) return [];
  
  const searchTerms = query.toLowerCase().split(' ').filter(t => t.length > 0);
  
  let results = fileIndex.filter(file => {
    const fileName = file.name.toLowerCase();
    const filePath = file.path.toLowerCase();
    
    // Check if all search terms match
    const matchesSearch = searchTerms.every(term => 
      fileName.includes(term) || filePath.includes(term)
    );
    
    if (!matchesSearch) return false;
    
    // Apply filters
    if (filters.type) {
      if (filters.type === 'folder' && !file.isDirectory) return false;
      if (filters.type === 'file' && file.isDirectory) return false;
    }
    
    if (filters.extension && filters.extension !== 'all') {
      if (file.extension !== filters.extension) return false;
    }
    
    if (filters.minSize && file.size < filters.minSize) return false;
    if (filters.maxSize && file.size > filters.maxSize) return false;
    
    return true;
  });
  
  // Sort by relevance (exact match first, then by name length)
  results.sort((a, b) => {
    const aExact = a.name.toLowerCase() === query.toLowerCase();
    const bExact = b.name.toLowerCase() === query.toLowerCase();
    if (aExact && !bExact) return -1;
    if (!aExact && bExact) return 1;
    
    const aStartsWith = a.name.toLowerCase().startsWith(query.toLowerCase());
    const bStartsWith = b.name.toLowerCase().startsWith(query.toLowerCase());
    if (aStartsWith && !bStartsWith) return -1;
    if (!aStartsWith && bStartsWith) return 1;
    
    return a.name.length - b.name.length;
  });
  
  // Limit results for performance
  return results.slice(0, 1000);
});

// Open file location
ipcMain.on('open-file-location', (event, filePath) => {
  const { shell } = require('electron');
  shell.showItemInFolder(filePath);
});

// Open file
ipcMain.on('open-file', (event, filePath) => {
  const { shell } = require('electron');
  shell.openPath(filePath);
});

// Get file count
ipcMain.handle('get-file-count', () => {
  return fileIndex.length;
});

// Get index status
ipcMain.handle('get-index-status', () => {
  return {
    isIndexing,
    fileCount: fileIndex.length,
    progress: indexingProgress
  };
});
