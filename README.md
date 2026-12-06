# 🌍 3D-earth

An interactive web-based 3D Earth visualization project maintained by [OrbitVector](https://github.com/OrbitVector).

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6.svg)
![Vite](https://img.shields.io/badge/Vite-Build-646CFF.svg)

## ✨ Key Features

- **3D Globe Rendering**: High-resolution Earth textures, realistic lighting effects, and smooth zoom/rotation controls.
- **Geospatial Visualization**: Dynamically load and render spatial data, trajectories, or markers across the 3D globe.
- **Full-Stack Architecture**: Frontend powered by Vite and TypeScript, paired with a dedicated backend API (`server/`) and database migrations (`migrations/`).
- **One-Click Deployment**: Pre-configured with `vercel.json` and `startup.sh` for rapid local startup and cloud deployment.

## 📂 Project Structure

```text
3D-earth/
├── src/            # Frontend source code and 3D rendering logic
├── server/         # Backend services and API endpoints
├── public/         # Static assets (textures, 3D models, icons, etc.)
├── migrations/     # Database schema migration scripts
├── scripts/        # Automation, build, and data processing scripts
├── screenshots/    # Project preview screenshots
├── artifacts/      # Build artifacts and related assets
├── startup.sh      # Quick-start shell script
├── vite.config.ts  # Vite build configuration
└── vercel.json     # Vercel deployment configuration

# 🚀 Getting Started

## Prerequisites

  Node.js >= 18.x
  npm (or your preferred package manager)

## Installation

git clone [https://github.com/OrbitVector/3D-earth.git](https://github.com/OrbitVector/3D-earth.git)
cd 3D-earth
npm install
