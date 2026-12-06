# 🌍 3D-earth

An interactive web-based 3D Earth visualization project maintained by [OrbitVector](https://github.com/OrbitVector).

![License](https://img.shields.io/badge/license-MIT-blue.svg)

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
