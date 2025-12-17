# 🌋 SeismoScope - Real-time Earthquake Intelligence

A beautiful, real-time earthquake monitoring and risk analysis application that displays seismic activity across the Bay Area, California, and worldwide using live data from the USGS Earthquake API.

## ✨ Features

### 🗺️ Interactive Map
- Visualize earthquakes on a dark-themed map with color-coded magnitude markers
- **Click anywhere** to analyze seismic risk for that location
- Recent earthquakes highlighted with pulsing effect

### 🎯 Seismic Risk Analysis
- Risk Score (0-100) for any clicked location
- Shows nearby earthquakes within 100km radius
- Average and max magnitude analysis
- Risk levels: Low, Moderate, High, Extreme

### 📊 Comprehensive Statistics
- **Overview Tab**: Total earthquakes, max/avg magnitude, avg depth
- **Statistics Tab**: Magnitude distribution, depth distribution, daily trends
- **Activity Tab**: Scrollable list with "NEW" badges for recent events
- Time-based counts: Last hour, Today, This week, This month

### 🌍 10 Regions to Explore
- **Americas**: San Francisco Bay Area, California, Alaska, Chile
- **Asia-Pacific**: Japan, Indonesia, New Zealand, Pacific Ring of Fire
- **Other**: Mediterranean, Worldwide

### 🔄 Live Updates
- Auto-refreshes every 2 minutes
- Visual pulse animation on the logo
- Live indicator showing last update time

## 🚀 Getting Started

### Prerequisites
- Node.js 16+ installed
- npm or yarn

### Installation

```bash
cd earthquake-tracker
npm install
npm start
```

Open [http://localhost:3000](http://localhost:3000) in your browser

## 🚀 Deployment

### Option 1: Vercel (Recommended - Easiest)

1. **Install Vercel CLI:**
   ```bash
   npm install -g vercel
   ```

2. **Deploy:**
   ```bash
   cd earthquake-tracker
   vercel
   ```

3. Follow the prompts - your app will be live in ~1 minute!

**Or deploy via Vercel Dashboard:**
1. Go to [vercel.com](https://vercel.com) and sign up with GitHub
2. Click "New Project"
3. Import your repository
4. Vercel auto-detects React - just click Deploy!

### Option 2: Netlify

1. **Install Netlify CLI:**
   ```bash
   npm install -g netlify-cli
   ```

2. **Build and Deploy:**
   ```bash
   npm run build
   netlify deploy --prod --dir=build
   ```

**Or drag & drop:**
1. Go to [netlify.com](https://netlify.com)
2. Drag the `build` folder to the deploy area
3. Done!

### Option 3: GitHub Pages

1. **Install gh-pages:**
   ```bash
   npm install gh-pages --save-dev
   ```

2. **Add to package.json:**
   ```json
   {
     "homepage": "https://yourusername.github.io/earthquake-tracker",
     "scripts": {
       "predeploy": "npm run build",
       "deploy": "gh-pages -d build"
     }
   }
   ```

3. **Deploy:**
   ```bash
   npm run deploy
   ```

### Option 4: Cloudflare Pages

1. Go to [pages.cloudflare.com](https://pages.cloudflare.com)
2. Connect your GitHub repository
3. Set build command: `npm run build`
4. Set output directory: `build`
5. Deploy!

## 📊 Data Source

This app uses the **USGS Earthquake Hazards Program API** which provides:
- Real-time earthquake data updated every minute
- Magnitude, location, depth, and time information
- Global coverage with no API key required

API Documentation: https://earthquake.usgs.gov/earthquakes/feed/

## 🎨 UI Features

- **Dark volcanic theme** with orange/red accent colors
- **Smooth animations** using Framer Motion
- **Interactive charts** using Recharts
- **Leaflet maps** with custom dark styling
- **Glassmorphism effects** on panels
- **Custom fonts**: Outfit + JetBrains Mono

## 🔧 Tech Stack

- **React 18** - UI framework
- **Leaflet + React-Leaflet** - Interactive maps
- **Recharts** - Data visualization (Area, Bar, Line, Pie, RadialBar charts)
- **Framer Motion** - Animations
- **date-fns** - Date formatting and calculations

## 🌟 Magnitude Color Scale

| Color | Magnitude | Classification |
|-------|-----------|----------------|
| 🟢 Teal | < 2.5 | Minor (often not felt) |
| 🟡 Yellow | 2.5 - 4.5 | Light to Moderate |
| 🟠 Orange | 4.5 - 6.0 | Strong |
| 🔴 Red | 6.0 - 7.0 | Major |
| 🟤 Dark Red | 7.0+ | Great |

## 📁 Project Structure

```
earthquake-tracker/
├── public/
│   └── index.html
├── src/
│   ├── App.js          # Main application component
│   ├── index.js        # Entry point
│   └── index.css       # All styles
├── build/              # Production build (after npm run build)
├── package.json
└── README.md
```

## 🤝 Contributing

Feel free to open issues or submit pull requests!

---

## 👤 Author

**Subha Gopalakrishnan**

---

Built with 🌋 for earthquake awareness and safety

**Live Demo**: https://seismoscope.vercel.app
