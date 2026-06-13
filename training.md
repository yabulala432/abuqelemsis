# Library System — Training Deck Notes for PPT

Purpose
- Provide trainers with a concise slide-by-slide guide and speaker notes to demonstrate the local network library system (API + UI).
- Suitable for non-technical staff and librarians who will use the system on a local network.

Audience
- Librarians, administrators, IT staff (local network), and training attendees.

Key constraints to emphasize (opening slide)
- The system is not globally deployed — devices must be on the same network as the server hosting the backend and database.
- The server runs the backend API and connects to a PostgreSQL database. The frontend (UI) runs in a browser and connects to the API.

Slide-by-slide outline (use one slide per bullet as needed)

1) Slide: Title & Goals
- Title: "Abuqelemsis Library System — Quick Training"
- Goals: Understand architecture, how to access the UI, typical user flows, and troubleshooting.

2) Slide: System Architecture (diagram)
- Visual: Server (API + DB) <--> Local Network <--> Client Browsers (UI)
- Bullet points: API on port 3000, UI (dev) on port 5173 (Vite), PostgreSQL on 5432.
- Speaker note: Explain network requirement — all clients must be able to reach the server IP.

3) Slide: Roles & Permissions
- Admin: create users, seed data, manage books and sections.
- Librarian: lending, returns, inventory counts, journals.
- Guest/Public: catalog search (read-only).

4) Slide: What to run for a live demo (overview)
- Start database (Postgres) on the server host.
- Start backend (API) on the server host.
- Start frontend (Vite) on the server host or run locally and point to API host.

5) Slide: Environment & configuration (practical)
- The API reads environment variables from a `.env` file in `api/` (or process env).
- Important variables: `PORT` (default 3000), `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_PORT`, `CORS_ORIGINS`.
- If the network requires CORS restrictions, set `CORS_ORIGINS` to include `http://<client-ip>:5173` or use `CORS_ALLOW_ALL=true` for demo environments.

6) Slide: Demo setup commands (copy to terminal)
- Backend (on server or dev machine):

  cd api
  pnpm install
  # create or verify .env; see sample below
  pnpm run dev

- Frontend (on server or dev machine):

  cd app
  pnpm install
  pnpm run dev

- Seeder examples (to create an admin):

  cd api
  pnpm run seed:admin

Speaker note: `pnpm` is used in this workspace; if not installed use `npm i -g pnpm` first.

7) Slide: Sample `.env` for demo (place in `api/.env`)
- DB_HOST=localhost
- DB_USER=postgres
- DB_PASSWORD=root
- DB_NAME=abuqelemsis
- DB_PORT=5432
- PORT=3000
- CORS_ALLOW_ALL=true

8) Slide: How to access the UI & API (URLs)
- UI (dev with Vite): `http://<server-ip>:5173` (replace `<server-ip>` with server host IP).
- API base: `http://<server-ip>:3000/api`
- Confirm both are reachable from participant machines (open browser + curl or browser devtools).

9) Slide: Demo script — step-by-step
- Step 1: Ensure Postgres is running and accessible.
- Step 2: Run `pnpm run dev` in `api/` to start backend.
- Step 3: Optionally run `pnpm run seed:admin` to ensure admin exists.
- Step 4: Run `pnpm run dev` in `app/` to start frontend.
- Step 5: Open `http://<server-ip>:5173` in a browser and log in as Admin.
- Step 6: Demonstrate: Search catalog, create a lending record, return, inventory count, and view librarian journal.

10) Slide: Common troubleshooting (quick checks)
- UI not loading: is Vite running? Check terminal for `Local: http://localhost:5173` and ensure port accessible.
- API unreachable: check backend logs; confirm `PORT` and firewall allow connections from local network.
- DB connection errors: verify `.env` credentials and that Postgres is listening on the host and port.
- CORS problems: set `CORS_ALLOW_ALL=true` temporarily for demos or add the frontend origin to `CORS_ORIGINS`.

11) Slide: Demo checklist for the trainer (one-line items to tick)
- Server machine up and reachable from Wi-Fi/LAN.
- Postgres running with correct DB and credentials.
- `api` running (dev or built start).
- `app` running (vite dev) or static build served.
- Admin user seeded and credentials available.

12) Slide: Security & Production notes (short)
- For production, do NOT use `CORS_ALLOW_ALL=true` and change default secrets.
- Use a process manager (PM2/systemd) and build the backend (`pnpm run build`) then `pnpm run start`.
- Serve the frontend from a proper web server or deploy to a static hosting service.

13) Slide: Frequently asked questions (FAQ)
- Q: Can I use the UI from outside the building? A: Only if the server is reachable from outside (VPN or public IP + firewall configured) — default is local network only.
- Q: How do I reset an admin password? A: Use the seeder or update DB directly; contact IT for production.

14) Slide: Next steps & training follow-up
- Hands-on exercise: participants try common tasks in pairs.
- Provide a short PDF with credentials, common commands, and contact info for IT.

Appendix: Useful commands summary
- Install pnpm (if needed): `npm i -g pnpm`
- Start backend (dev):

  cd api
  pnpm install
  pnpm run dev

- Start frontend (dev):

  cd app
  pnpm install
  pnpm run dev

- Seed admin: `cd api && pnpm run seed:admin`

Appendix: Quick verification tests (to run from any client)
- Check API reachable:

  curl http://<server-ip>:3000/api/health

- Check UI reachable: open `http://<server-ip>:5173` in a browser.

Notes for the presenter
- Replace placeholder `<server-ip>` with the actual server IP during the demo.
- Keep a copy of admin credentials ready (from seeder output or a secure note).
- Use simple real-world scenarios: check-out a book, return, search by subject.

Placeholder for screenshots
- Add screenshots exported from the UI for: login, catalog search, lending, inventory counts, and librarian journal.

Contact & support
- Add trainer/IT contact details and expected SLA for issues after the session.

----
End of training notes — convert each section into single PPT slides and add screenshots where noted.
