# AllTrip

An all-in-one travel planner (CPSC 349), built with plain HTML, CSS and JavaScript.

- **Home**: plan trips (name, dates, destinations)
- **Schedule**: a day-by-day plan and timeline for each trip
- **Explore**: local attractions
- **Expenses**: expense lists and totals for each trip

The "Current Trip" bar at the top of Schedule, Explore and Expenses is shared: the trip you pick on one tab stays picked on the others.

Trips, with their schedules and expenses, are saved in **`trips.json`** in this folder by the local server (`server.js`). The file is part of the repo, so everyone who pulls the repo gets the same trips (see [Share trips with the team](#share-trips-with-the-team)).

---

## Run the website on your computer

### What you need

- [Node.js](https://nodejs.org) (the LTS version). To check that it's installed, open a terminal and run `node -v`. It should print a version number like `v20.11.0`.

### 1. Open a terminal in the project folder

The project folder is the one that contains `package.json` and `server.js`. In VS Code, use **Terminal → New Terminal**, then move into it:

```powershell
cd path\to\Alltrip
```

The prompt should end in `\Alltrip>`. If it doesn't, you're in the wrong folder and the next step will fail with `Could not read package.json`.

### 2. Turn the local server on

```powershell
npm.cmd start
```

You should see:

```
Server running at http://localhost:3000
```

> **Why `npm.cmd` and not `npm`?** On Windows, PowerShell may block `npm` with *"running scripts is disabled on this system"*. `npm.cmd` is the same npm and isn't blocked. `node server.js` also works and does the same thing.
> On Mac or Linux, plain `npm start` is fine.

### 3. Open the website

Go to **http://localhost:3000** in your browser.

Keep the terminal open while you use the site. Every trip, activity and expense you add is saved into `trips.json` right away.

### Testing changes with Live Server

While you're editing the code, use VS Code's **Live Server** to see each change as soon as you save. Keep the local server running at the same time, because it's still the one that loads and saves the trips.

1. Start the local server (`npm.cmd start`, step 2) and leave it running.
2. In VS Code, right-click `pages/index.html` and choose **Open with Live Server**. It opens at `http://127.0.0.1:5500/pages/index.html`.
3. Edit and save any HTML, CSS or JS file, and the page reloads by itself. Trips you add are saved into the same `trips.json`.

| | Live Server (`:5500`) | Local server (`:3000`) |
|---|---|---|
| Use it for | Testing changes while you code | Showing the finished site |
| Reloads when you save a file | Yes | No (press F5) |
| Needs `npm.cmd start` running | Yes, for the trips | Yes |

- **Red bar on the Live Server page?** The local server isn't running. Start it with `npm.cmd start` and reload.
- **Changed `server.js` itself?** Live Server can't restart it. Stop the local server (Ctrl + C) and run `npm.cmd start` again.

### 4. Turn the server off

Click in the terminal and press **Ctrl + C**.

### If it doesn't start

- **`Could not read package.json`**: you're in the wrong folder. `cd` into the folder that has `package.json` (see step 1).
- **`running scripts is disabled on this system`**: use `npm.cmd start` instead of `npm start`.
- **`EADDRINUSE: address already in use :::3000`**: the server is already running somewhere, usually in another terminal tab, and only one program can use port 3000 at a time. Either use the one that's running (just open http://localhost:3000), or find that terminal and press **Ctrl + C**. If you can't find it, this shows which program is using the port:

  ```powershell
  Get-NetTCPConnection -LocalPort 3000 -State Listen | Select-Object OwningProcess
  ```

  Close that program in Task Manager (it shows as **Node.js JavaScript Runtime**), then run `npm.cmd start` again.

### Open it on another device on the same Wi-Fi

While the server is running, run `ipconfig` and find your **IPv4 Address** (e.g. `192.168.1.25`). Then open `http://192.168.1.25:3000` on the phone or other laptop. It uses the same `trips.json`, so both devices see the same trips. Windows Firewall may ask you to allow Node.js. School and public Wi-Fi often block this.

---

## Share trips with the team

`trips.json` is saved on whichever computer runs the server. To get your trips onto your teammates' computers, share the file through git like any other file.

**After adding or changing trips**, commit and push `trips.json`:

```powershell
git add trips.json
```

```powershell
git commit -m "Update trips"
```

```powershell
git push
```

**To get everyone else's trips**, stop the server (Ctrl + C), pull, then start it again:

```powershell
git pull
```

```powershell
npm.cmd start
```

> **Pull before you add trips, and push soon after.** If two people change `trips.json` at the same time without pulling, git can't tell which trips to keep and reports a *merge conflict* in `trips.json`. Fix it by keeping both people's trips in the file, making sure it's still valid JSON (a list inside `[ ]`, with commas between trips), then committing.

---

## Project files

| File | What it does |
|---|---|
| `pages/` | The four pages: `index.html` (Home), `schedule.html`, `explore.html`, `expenses.html` |
| `script.js` | All the JavaScript, shared by every page. `loadTrips()` and `saveTrips()` talk to the server |
| `styles.css` | All the styles |
| `server.js` | The local server: sends the pages, and reads/saves `trips.json` at `/api/trips` |
| `trips.json` | All saved trips, with their schedules and expenses (commit it to share) |
| `package.json` | Tells `npm start` to run `node server.js` |
| `.gitignore` | Keeps the temporary `trips.json.tmp` (made while saving) and personal VS Code settings out of git |
