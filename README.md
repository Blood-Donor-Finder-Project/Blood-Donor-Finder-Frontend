# BloodLink: Blood Donor Finder (Frontend)

BloodLink is a web app that helps people who need blood find donors in Cambodia. This repository contains the frontend only.

> **Status:** in development. Several features use demo data stored in the browser, and pages that call `/api/*` need a backend that is not part of this repository.

## Features

- Public home page
- Login and registration for donors and requesters
- Donor dashboard
- Requester pages: dashboard, blood requests, donor search, hospitals, messages, notifications, profile and account settings
- Admin dashboard
- Hospital map using Leaflet and OpenStreetMap
- Chat in demo mode

## Tech stack

- HTML and vanilla JavaScript
- Tailwind CSS v4
- Vite 7
- Lucide icons
- Leaflet, Nominatim and the Overpass API for maps
- GitHub Actions and GitHub Pages for deployment

## Getting started

### Requirements

- Node.js 20.19+ or 22.12+
- npm

### Installation

```bash
git clone https://github.com/Blood-Donor-Finder-Project/Blood-Donor-Finder-Frontend.git
cd Blood-Donor-Finder-Frontend
git checkout devolopment
npm install
npm run dev
```

Open the URL shown in the terminal (usually http://localhost:5173).

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Build into `dist/` |
| `npm run preview` | Preview the built files |

## Project structure

```
.
├── .github/workflows/deploy.yml   # GitHub Pages deployment
├── public/                        # Vite root
│   ├── index.html                 # Home page
│   ├── pages/                     # Login and register
│   ├── donor/                     # Donor dashboard
│   ├── requester/                 # Requester pages
│   ├── admin/                     # Admin dashboard
│   ├── assets/css/
│   ├── assets/js/
│   └── images/
├── package.json
└── vite.config.js
```

## Backend API

The frontend expects these endpoints:

- `/api/register`
- `/api/login`
- `/api/logout`
- `/api/session`
- `/api/profile`
- `/api/requests`

## Chat configuration

Chat runs in demo mode by default. The setting is in `public/assets/js/config.js`:

```js
window.BLOODLINK_CHAT_CONFIG = Object.freeze({ DEMO_MODE: true, DEMO_REPLY_DELAY_MS: 1400 });
```

To connect a real backend, provide `window.BLOODLINK_CHAT_BACKEND` and set `DEMO_MODE` to `false`.

## Deployment

A push to `main` or `devolopment` runs the GitHub Actions workflow, which builds the project and publishes `dist/` to GitHub Pages.

## Known issues

- `store.js` and `locations.js` are imported by requester pages but exist only on the `Feature/Dashboard-requester` branch.
- The build includes only the home, donor and admin pages. Login, register and requester pages are missing from `dist/`.
- Scripts without `type="module"` are not copied into `dist/`, so parts of the built site will not work.

## Contributing

1. Create a branch from `devolopment`: `git checkout -b feature/your-feature`
2. Commit your changes.
3. Push the branch and open a pull request into `devolopment`.
