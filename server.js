import http from "node:http";
import fs from "node:fs";

// FEATURE: Pages - which file to send for each address
const routes = {
    "/":                { file: "pages/index.html",     type: "text/html"   },
    "/index.html":      { file: "pages/index.html",     type: "text/html"   },
    "/schedule.html":   { file: "pages/schedule.html",  type: "text/html"   },
    "/explore.html":    { file: "pages/explore.html",   type: "text/html"   },
    "/expenses.html":   { file: "pages/expenses.html",  type: "text/html"   },
    "/styles.css":      { file: "styles.css",           type: "text/css"    },
    "/script.js":       { file: "script.js",            type: "text/javascript"}
}

// Start with "npm.cmd start", then open http://localhost:3000

// All trips (with their schedules and expenses inside) are saved in this one file.
// Commit it to the repo so everyone who pulls the repo gets the same trips.
const TRIPS_FILE = "trips.json";

// FEATURE: Safety - only pages on this computer may read or change trips
// Which pages may use the trips: pages from this server itself, and pages from another
// server on this computer, like VS Code's Live Server (http://localhost:5500).
// Pages from any other website are refused, so they can't read or change trips.json.
function isAllowedPage(request) {
    const origin = request.headers.origin;
    if (!origin) return true;                                  // not sent by a web page
    try {
        const page = new URL(origin).hostname;
        const self = (request.headers.host || "").split(":")[0];
        return page === "localhost" || page === "127.0.0.1" || page === self;
    } catch (error) {
        return false;
    }
}

// FEATURE: Trips API - GET reads trips.json, POST saves it
// GET  /api/trips -> send the trips in trips.json to the browser
// POST /api/trips -> save the browser's trips into trips.json
function handleTrips(request, response) {
    response.setHeader("Content-Type", "application/json");

    if (!isAllowedPage(request)) {
        response.statusCode = 403;
        response.end('{"error": "Only pages on this computer can use the trips"}');
        return;
    }

    // lets a page from Live Server (a different port) read the answer
    if (request.headers.origin) {
        response.setHeader("Access-Control-Allow-Origin", request.headers.origin);
        response.setHeader("Access-Control-Allow-Methods", "GET, POST");
        response.setHeader("Access-Control-Allow-Headers", "Content-Type");
    }
    if (request.method === "OPTIONS") {                       // the browser asking "may I?"
        response.statusCode = 204;
        response.end();
        return;
    }

    if (request.method === "GET") {
        fs.readFile(TRIPS_FILE, "utf8", (error, data) => {
            response.end(error ? "[]" : data);     // no file yet -> no trips
        });
        return;
    }

    if (request.method === "POST") {
        let body = "";
        request.on("data", (chunk) => {
            body += chunk;
        });
        request.on("end", () => {
            let trips;
            try {
                trips = JSON.parse(body);
                if (!Array.isArray(trips)) throw new Error("not a list");
            } catch (error) {
                response.statusCode = 400;         // refuse broken data so trips.json never gets garbage
                response.end('{"error": "Expected a JSON list of trips"}');
                return;
            }
            // saved with line breaks and indents so it's easy to read, and so git shows
            // exactly which trip changed when someone commits it
            const text = JSON.stringify(trips, null, 2) + "\n";

            // write to a temporary file first, then swap it in, so trips.json is
            // never left half-written if the server stops in the middle of saving
            fs.writeFile(TRIPS_FILE + ".tmp", text, (error) => {
                if (error) {
                    response.statusCode = 500;
                    response.end('{"error": "Could not save"}');
                    return;
                }
                fs.rename(TRIPS_FILE + ".tmp", TRIPS_FILE, (error) => {
                    response.statusCode = error ? 500 : 200;
                    response.end(error ? '{"error": "Could not save"}' : '{"ok": true}');
                });
            });
        });
        return;
    }

    response.statusCode = 405;
    response.end('{"error": "Use GET or POST"}');
}

// FEATURE: Web server - /api/trips goes to handleTrips, everything else is a page file
const server = http.createServer((request, response) => {

    console.log(request.method, request.url);

    if (request.url === "/api/trips") {
        handleTrips(request, response);
        return;
    }

    const route = routes[request.url];

    if(!route) {
        response.statusCode = 404;
        response.setHeader("Content-Type", "text/plain");
        response.end("Not found!");
        return;
    }

    fs.readFile(route.file, (error, data) => {
        if (error) {
            response.statusCode = 500;
            response.end("Couldn't load...");
            return;
        }

        response.statusCode = 200;
        response.setHeader("Content-Type", route.type);
        response.end(data);
    });

});

// port 3000 unless another one is given, e.g. "$env:PORT=3001; npm.cmd start"
const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
    console.log("Server running at http://localhost:" + PORT);
});