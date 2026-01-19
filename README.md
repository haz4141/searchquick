# SearchQuick ⚡

<p align="center">
  <img src="assets/screenshot.png" alt="SearchQuick Screenshot" width="800">
</p>

**Ultra-fast file search utility for Windows** - Find any file on your computer in milliseconds, not seconds!

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)
[![Platform](https://img.shields.io/badge/Platform-Windows-0078d7.svg)](https://www.microsoft.com/windows)
[![Electron](https://img.shields.io/badge/Electron-28.0.0-47848F.svg)](https://www.electronjs.org/)

## 🚀 Features

- **Lightning Fast Search** - Index millions of files and search instantly
- **Real-time Results** - See results as you type with zero delay
- **Smart Filtering** - Filter by file type, extension, size, and more
- **Modern Dark UI** - Beautiful, premium interface with smooth animations
- **Keyboard Navigation** - Full keyboard support for power users
- **Drive Selection** - Choose which drives to index
- **Portable** - No installation required (portable version available)
- **Low Resource Usage** - Efficient memory and CPU usage

## 📸 Screenshots

### Main Interface
- Clean, modern dark theme
- Instant search with highlighted matches
- File type icons and metadata display

### Features Highlighted
- Multi-drive indexing
- Real-time progress tracking
- Context menu for quick actions

## 🔧 Installation

### Option 1: Download Pre-built Executable
1. Go to [Releases](https://github.com/haztechdigital/searchquick/releases)
2. Download `SearchQuick-Setup-1.0.0.exe`
3. Run the installer
4. Launch SearchQuick from Start Menu or Desktop

### Option 2: Build from Source
```bash
# Clone the repository
git clone https://github.com/haztechdigital/searchquick.git
cd searchquick

# Install dependencies
npm install

# Run in development mode
npm start

# Build for Windows
npm run build:win
```

## 🎯 How to Use

1. **Select Drives** - Choose which drives you want to index from the sidebar
2. **Start Indexing** - Click "Start Indexing" to scan your files
3. **Search** - Type in the search box to find files instantly
4. **Open Files** - Double-click to open, right-click for more options

### Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl + F` | Focus search box |
| `↑ / ↓` | Navigate results |
| `Enter` | Open selected file |
| `Escape` | Clear search |

## 🛠️ System Requirements

- **OS**: Windows 10/11 (64-bit)
- **RAM**: 4GB minimum (8GB recommended for large indexes)
- **Storage**: 100MB for installation

## 📁 Project Structure

```
SearchQuick/
├── main.js           # Electron main process
├── index.html        # Main UI
├── styles.css        # Styling
├── renderer.js       # Frontend logic
├── package.json      # Project configuration
├── assets/           # Icons and images
└── dist/             # Built executables
```

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🏢 About

**SearchQuick** is developed and maintained by **HazTech Digital**.

---

<p align="center">
  <strong>Developed with ⚡ by HazTech Digital © 2026</strong>
</p>
