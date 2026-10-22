# Rouletteboxd 🎬

> A quiet, playful companion for your Letterboxd watchlist. You've logged the films — now it's time to watch one.

Rouletteboxd is a lightweight, single-file web application that helps you break decision paralysis and pick what to watch from your Letterboxd account.

---

## ✨ Features

- **🎰 Leave it to chance**: Spin through your personal watchlist in a retro film-strip reel with realistic physics and land on a pick without overthinking.
- **🎯 Find something for you**: Intelligent taste profiling powered by your Letterboxd ratings, rewatches, and watch recency. Matches by genre, director, and cast with MMR-style diversity re-ranking so you don't get the same mood repeated.
- **🌙 Match your mood**: 3 quick interactive prompts (energy level slider, vibe, runtime cap) tuned to your personal taste profile to suggest exactly what fits your night.
- **💡 Physical Pull-Cord Theme Toggle**: Interactive draggable pull-cord with spring physics and pendulum motion to switch between light paper mode and Letterboxd's signature dark theme.
- **⚡ Instant Poster Caching**: Built-in TMDB artwork and metadata integration with client-side localStorage caching for fast loading.
- **🔒 100% Client-Side & Private**: Runs completely in your browser. No user accounts, database, or backend server required. Your Letterboxd export files never leave your computer.

---

## 🚀 Getting Started

### Online
Drop your Letterboxd export (.zip or unzipped CSV files) directly into the dropzone to start exploring!

### Local Development
Clone the repository and open `index.html` in any web browser:
```bash
git clone https://github.com/Sumwan243/Rouletteboxd.git
cd Rouletteboxd
# Open index.html in your browser
```

---

## 📄 How It Works

1. Export your Letterboxd data from [letterboxd.com/settings/data/](https://letterboxd.com/settings/data/).
2. Drag and drop the `.zip` file into Rouletteboxd (or drop `watchlist.csv`, `ratings.csv`, `diary.csv`, `watched.csv`).
3. Spin the reel, generate custom matches, or dial in your mood!

---

## 🛠️ Built With

- Pure HTML5, CSS3, & Vanilla JavaScript (Zero build tools or dependencies)
- [JSZip](https://stuk.github.io/jszip/) for client-side Letterboxd zip extraction
- [The Movie Database (TMDB) API](https://www.themoviedb.org/) for posters, cast, crew, and recommendations
- Letterboxd direct linking

## How to use

I made it more convenient by deploying it below

https://rouletteboxd.ethiodeploy.com/
