/* ======== AllTrip - script.js (shared by all pages) ======== */


/* ======== SHARED HELPERS (used by more than one page) ======== */

// FEATURE: Saving trips - every page reads/writes trips.json through server.js (/api/trips)
// All trips (with their schedules and expenses inside) are saved in trips.json,
// next to server.js. The browser can't touch files, so it asks server.js with fetch():
//   GET  /api/trips -> read trips.json      POST /api/trips -> save trips.json
// So "npm.cmd start" must be running, whichever way the page is opened:
//   - http://localhost:3000        -> server.js sends the page AND keeps the trips
//   - Live Server (localhost:5500) -> Live Server sends the page and reloads it when you edit,
//                                     server.js on port 3000 still keeps the trips
const SERVER_PORT = "3000";
const TRIPS_URL = location.port === SERVER_PORT
    ? "/api/trips"                                      // page came from server.js itself
    : "http://localhost:" + SERVER_PORT + "/api/trips"; // page came from Live Server

// FEATURE: Save error bar - red warning when the server can't be reached
// Shows a red bar at the top of the page when loading or saving fails,
// so a failed save is never silent.
function showSaveProblem() {
    if (document.getElementById("saveProblem")) return;     // only one bar
    const bar = document.createElement("p");
    bar.id = "saveProblem";
    bar.className = "saveProblem";
    bar.textContent = "Your trips can't be loaded or saved: the trip server isn't running. Run \"npm.cmd start\" " +
                      "in the Alltrip folder (keep it running, even when you use Live Server), then reload.";
    document.body.prepend(bar);
}

// FEATURE: Load trips - GET /api/trips, returns the list of trips
// Each trip: { id, name, startDate, endDate, destinations: [...],
//              schedule: { "2027-03-28": [ {id, time, name, place}, ... ] },
//              places:   [ {id, name, location, info, picture}, ... ],
//              expenses: [ {id, name, budget, items: [ {title, amount}, ... ]}, ... ] }
async function loadTrips() {
    try {
        const response = await fetch(TRIPS_URL);
        if (!response.ok) throw new Error("server answered " + response.status);
        return await response.json();
    } catch (error) {
        console.log("Couldn't load trips:", error);
        showSaveProblem();
        return [];
    }
}

// FEATURE: Save trips - POST the whole list to /api/trips, one save at a time
// Saves go out one at a time, in order, so an older save can never land after a newer one.
let saveQueue = Promise.resolve();

function saveTrips(trips) {
    const body = JSON.stringify(trips);          // snapshot the list right now
    saveQueue = saveQueue.then(async function () {
        try {
            const response = await fetch(TRIPS_URL, {
                method: "POST",
                // "text/plain" (the body is still JSON) keeps this a simple request, so a page
                // from Live Server can send it to port 3000 without an extra permission check
                headers: { "Content-Type": "text/plain" },
                body: body,
                // keepalive lets the save finish even if you click to another tab right away
                // (browsers only allow it for small saves, under about 64 KB)
                keepalive: body.length < 60000
            });
            if (!response.ok) throw new Error("server answered " + response.status);
            return true;
        } catch (error) {
            console.log("Couldn't save trips:", error);
            showSaveProblem();
            return false;
        }
    });
    return saveQueue;
}

// FEATURE: Remember the picked trip - stored in localStorage so every tab shows the same trip
// The "active trip": the one picked in the trip bar. It's remembered here so
// every tab (Home, Schedule, Explore, Expenses) shows the same trip.
function getActiveTripId() {
    try {
        return Number(localStorage.getItem("alltripActiveTrip"));
    } catch (error) {
        return 0;
    }
}

function setActiveTripId(id) {
    try {
        localStorage.setItem("alltripActiveTrip", String(id));
    } catch (error) {
        console.log("Couldn't save active trip:", error);
    }
}

// FEATURE: Shared trip bar - one button per trip; picking one redraws the page for that trip
// Shared trip bar at the top of Schedule, Explore and Expenses.
// It fills <div id="tripBar"></div> with one button per trip. Picking a trip saves
// it as the active trip, so the next tab you open shows the same trip.
// onPick(trip) runs whenever a trip is picked, so each page can draw that trip.
function setupTripBar(trips, onPick) {
    const bar = document.getElementById("tripBar");
    if (!bar) return;

    bar.innerHTML = `
        <p class="tripBarTitle">Current Trip</p>
        <div class="tripChoices"></div>
        <p class="emptyMsg" hidden>
            No trips yet. <a href="index.html">Plan a trip on the Home page</a> first.
        </p>
    `;
    const choices  = bar.querySelector(".tripChoices");
    const emptyMsg = bar.querySelector(".emptyMsg");
    let pickedId = null;

    function showChoices() {
        choices.innerHTML = "";
        emptyMsg.hidden = trips.length > 0;

        for (const trip of trips) {
            const choice = document.createElement("button");
            choice.type = "button";
            choice.className = "tripChoice";
            choice.dataset.id = trip.id;
            if (trip.id === pickedId) choice.classList.add("selected");

            const name = document.createElement("strong");
            name.textContent = trip.name;

            const dates = document.createElement("span");
            dates.className = "smallText";
            dates.textContent = formatDateRange(trip.startDate, trip.endDate);

            choice.append(name, dates);
            choices.appendChild(choice);
        }
    }

    function pick(id) {
        const trip = trips.find(function (t) { return t.id === id; });
        if (!trip) return;
        pickedId = id;
        setActiveTripId(id);
        showChoices();
        onPick(trip);
    }

    choices.addEventListener("click", function (event) {
        const choice = event.target.closest(".tripChoice");
        if (choice) pick(Number(choice.dataset.id));
    });

    showChoices();

    // start on the trip picked on another tab, or the first trip if there isn't one
    const active = trips.find(function (t) { return t.id === getActiveTripId(); }) || trips[0];
    if (active) pick(active.id);
}

// FEATURE: Date helpers - turn "2026-12-20" text into dates and nice ranges
// "2026-12-20" -> Date in local time (avoids a time-zone day shift)
function toDate(text) {
    const parts = text.split("-");
    return new Date(parts[0], parts[1] - 1, parts[2]);
}

// Date -> "2026-12-20" (the opposite of toDate)
function toDateText(date) {
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day   = String(date.getDate()).padStart(2, "0");
    return date.getFullYear() + "-" + month + "-" + day;
}

// "Oct 12 - 16, 2026" / "Oct 30 - Nov 2, 2026" / "Dec 28, 2026 - Jan 3, 2027"
function formatDateRange(startText, endText) {
    const start = toDate(startText);
    const end   = toDate(endText);
    const month = function (date) {
        return date.toLocaleString("en-US", { month: "short" });
    };

    if (start.getFullYear() !== end.getFullYear()) {
        return month(start) + " " + start.getDate() + ", " + start.getFullYear() +
               " - " + month(end) + " " + end.getDate() + ", " + end.getFullYear();
    }
    if (start.getMonth() !== end.getMonth()) {
        return month(start) + " " + start.getDate() + " - " +
               month(end) + " " + end.getDate() + ", " + end.getFullYear();
    }
    return month(start) + " " + start.getDate() + " - " + end.getDate() + ", " + end.getFullYear();
}


/* ======== HOME PAGE ======== */
// HOME PAGE: plan, edit and delete trips. Only runs on index.html (it has #destinationInput)
const destinationInput = document.getElementById("destinationInput");

if (destinationInput) {
    const addDestinationBtn = document.getElementById("addDestinationBtn");
    const destinationList   = document.getElementById("destinationList");
    const destinationHint   = document.getElementById("destinationHint");
    const planForm          = document.querySelector(".planBox");
    const planFormTitle     = document.getElementById("planFormTitle");
    const tripNameInput     = document.getElementById("tripName");
    const startDateInput    = document.getElementById("startDate");
    const endDateInput      = document.getElementById("endDate");
    const addTripBtn        = document.getElementById("addTripBtn");
    const cancelEditBtn     = document.getElementById("cancelEditBtn");
    const deleteTripBtn     = document.getElementById("deleteTripBtn");
    const tripTabs          = document.querySelector(".tripTabs");
    const noTripsMsg        = document.getElementById("noTripsMsg");
    const hintText          = destinationHint.textContent;

    let trips = await loadTrips();
    let editingId = null;          // id of the trip being edited, or null when adding
    showTrips();


    /* ---- Destinations list ---- */
    // FEATURE: Add a destination - makes a list item with a drag handle and a remove button
    function addDestination(name) {
        name = name.trim();
        if (name === "") return;

        const item = document.createElement("li");
        item.className = "destinationItem";
        item.draggable = true;

        const handle = document.createElement("span");
        handle.className = "dragHandle";
        handle.textContent = "⠿";

        const nameText = document.createElement("span");
        nameText.className = "destinationName";
        nameText.textContent = name;

        const removeBtn = document.createElement("button");
        removeBtn.type = "button";
        removeBtn.className = "removeDestBtn";
        removeBtn.textContent = "✕";
        removeBtn.title = "Remove " + name;

        item.append(handle, nameText, removeBtn);
        destinationList.appendChild(item);
        destinationHint.classList.remove("error");
    }

    function addTypedDestination() {
        addDestination(destinationInput.value);
        destinationInput.value = "";
        destinationInput.focus();
    }

    addDestinationBtn.addEventListener("click", addTypedDestination);

    destinationInput.addEventListener("keydown", function (event) {
        if (event.key === "Enter") {
            event.preventDefault();
            addTypedDestination();
        }
    });

    // FEATURE: Remove a destination - click its ✕
    destinationList.addEventListener("click", function (event) {
        const removeBtn = event.target.closest(".removeDestBtn");
        if (removeBtn) {
            removeBtn.closest(".destinationItem").remove();
        }
    });

    // Read the destination names, in the order shown
    function getDestinations() {
        const names = destinationList.querySelectorAll(".destinationName");
        return Array.from(names).map(function (span) {
            return span.textContent;
        });
    }


    /* ---- Drag to reorder ---- */
    // FEATURE: Reorder destinations - drag an item; it is moved above the item under the mouse
    let draggedItem = null;

    destinationList.addEventListener("dragstart", function (event) {
        draggedItem = event.target.closest(".destinationItem");
        draggedItem.classList.add("dragging");
    });

    destinationList.addEventListener("dragend", function () {
        if (draggedItem) draggedItem.classList.remove("dragging");
        draggedItem = null;
    });

    destinationList.addEventListener("dragover", function (event) {
        event.preventDefault();
        if (!draggedItem) return;

        const itemBelow = getItemBelowMouse(event.clientY);
        if (itemBelow === null) {
            destinationList.appendChild(draggedItem);
        } else {
            destinationList.insertBefore(draggedItem, itemBelow);
        }
    });

    function getItemBelowMouse(mouseY) {
        const items = destinationList.querySelectorAll(".destinationItem:not(.dragging)");
        for (const item of items) {
            const box = item.getBoundingClientRect();
            if (mouseY < box.top + box.height / 2) return item;
        }
        return null;
    }


    /* ---- My Trips sidebar ---- */
    // FEATURE: My Trips sidebar - one tab per saved trip (name, dates, places, edit button)
    function createTripTab(trip) {
        const tab = document.createElement("div");
        tab.className = "tripTab";
        tab.dataset.id = trip.id;
        if (trip.id === editingId) tab.classList.add("editing");
        if (trip.id === getActiveTripId()) tab.classList.add("active");    // the trip picked on the other tabs

        const icon = document.createElement("span");
        icon.className = "tripIcon";
        icon.textContent = "✈️";

        const text = document.createElement("span");
        text.className = "tripTabText";

        const name = document.createElement("strong");
        name.textContent = trip.name;

        const dates = document.createElement("span");
        dates.className = "smallText";
        dates.textContent = formatDateRange(trip.startDate, trip.endDate);

        const places = document.createElement("span");
        places.className = "smallText";
        places.textContent = trip.destinations.join(" → ");

        text.append(name, dates, places);

        const editBtn = document.createElement("button");
        editBtn.type = "button";
        editBtn.className = "renameBtn";
        editBtn.textContent = "✎";
        editBtn.title = "Edit or delete this trip";
        tab.title = "Open this trip's schedule";

        tab.append(icon, text, editBtn);
        return tab;
    }

    function showTrips() {
        tripTabs.innerHTML = "";
        for (const trip of trips) {
            tripTabs.appendChild(createTripTab(trip));
        }
        noTripsMsg.hidden = trips.length > 0;
    }

    // FEATURE: Click a trip tab - ✎ edits it, anywhere else opens its Schedule
    tripTabs.addEventListener("click", function (event) {
        const editBtn = event.target.closest(".renameBtn");
        if (editBtn) {
            const id = Number(editBtn.closest(".tripTab").dataset.id);
            startEditing(id);
            return;
        }

        // clicking anywhere else on a trip tab opens its timeline on the Schedule page
        const tab = event.target.closest(".tripTab");
        if (tab) {
            setActiveTripId(Number(tab.dataset.id));
            window.location.href = "schedule.html";
        }
    });


    /* ---- Add / edit / delete a trip ---- */
    // FEATURE: Edit a trip - fill the form with the trip and switch the buttons to Save/Cancel/Delete
    function startEditing(id) {
        const trip = trips.find(function (t) { return t.id === id; });
        if (!trip) return;

        editingId = id;
        tripNameInput.value  = trip.name;
        startDateInput.value = trip.startDate;
        endDateInput.value   = trip.endDate;
        destinationList.innerHTML = "";
        for (const place of trip.destinations) {
            addDestination(place);
        }

        planFormTitle.textContent = "Edit Trip";
        addTripBtn.textContent = "Save Changes";
        cancelEditBtn.hidden = false;
        deleteTripBtn.hidden = false;
        showTrips();
        tripNameInput.focus();
    }

    // Clear the form and go back to "Plan a Trip" mode
    function resetForm() {
        editingId = null;
        planForm.reset();
        endDateInput.setCustomValidity("");
        destinationList.innerHTML = "";
        destinationHint.textContent = hintText;
        destinationHint.classList.remove("error");

        planFormTitle.textContent = "Plan a Trip";
        addTripBtn.textContent = "Add Trip";
        cancelEditBtn.hidden = true;
        deleteTripBtn.hidden = true;
        showTrips();
    }

    // FEATURE: Add / save a trip - check destinations and dates, then add or update the trip and save
    planForm.addEventListener("submit", function (event) {
        event.preventDefault();

        const destinations = getDestinations();
        if (destinations.length === 0) {
            destinationHint.textContent = "Please add at least one destination.";
            destinationHint.classList.add("error");
            destinationInput.focus();
            return;
        }

        if (endDateInput.value < startDateInput.value) {
            endDateInput.setCustomValidity("End date can't be before the start date.");
            endDateInput.reportValidity();
            return;
        }

        const tripData = {
            name: tripNameInput.value.trim(),
            startDate: startDateInput.value,
            endDate: endDateInput.value,
            destinations: destinations
        };

        if (editingId === null) {
            tripData.id = Date.now();
            trips.push(tripData);
        } else {
            const trip = trips.find(function (t) { return t.id === editingId; });
            Object.assign(trip, tripData);
        }

        saveTrips(trips);
        resetForm();
    });

    cancelEditBtn.addEventListener("click", resetForm);

    // FEATURE: Delete a trip - ask first, then remove it and save
    deleteTripBtn.addEventListener("click", function () {
        const trip = trips.find(function (t) { return t.id === editingId; });
        if (!trip) return;
        if (!confirm('Delete "' + trip.name + '"? This can\'t be undone.')) return;

        trips = trips.filter(function (t) { return t.id !== editingId; });
        saveTrips(trips);
        resetForm();
    });

    startDateInput.addEventListener("change", function () { endDateInput.setCustomValidity(""); });
    endDateInput.addEventListener("change", function () { endDateInput.setCustomValidity(""); });
}


/* ======== SCHEDULE PAGE ======== */
// SCHEDULE PAGE: timeline + day plan. Only runs on schedule.html (it has #scheduleArea)
const scheduleArea = document.getElementById("scheduleArea");

if (scheduleArea) {
    const timelineTitle   = document.getElementById("timelineTitle");
    const timelineInfo    = document.getElementById("timelineInfo");
    const timelineCont    = document.getElementById("timelineCont");
    const dayPlanTitle    = document.getElementById("dayPlanTitle");
    const dayPlanCont     = document.getElementById("dayPlanCont");
    const noActivitiesMsg = document.getElementById("noActivitiesMsg");
    const activityForm    = document.getElementById("activityForm");
    const activityTime    = document.getElementById("activityTime");
    const activityName    = document.getElementById("activityName");
    const activityPlace   = document.getElementById("activityPlace");
    const explorePick     = document.getElementById("explorePick");

    let trips = await loadTrips();
    let currentTrip = null;    // the trip being planned
    let currentDay = null;     // selected day, e.g. "2027-03-28"

    // the shared trip bar at the top calls selectTrip() with whichever trip is picked
    setupTripBar(trips, selectTrip);


    /* ---- 1. Show the picked trip ---- */
    // FEATURE: Show the picked trip - title, dates, timeline, day plan and Explore dropdown
    function selectTrip(trip) {
        currentTrip = trip;
        if (!currentTrip.schedule) currentTrip.schedule = {};   // older trips have no schedule yet
        currentDay = currentTrip.startDate;

        scheduleArea.hidden = false;
        timelineTitle.textContent = currentTrip.name + " Timeline";
        timelineInfo.textContent = formatDateRange(currentTrip.startDate, currentTrip.endDate) +
                                   "  ·  " + currentTrip.destinations.join(" → ");
        showTimeline();
        showDayPlan();
        showExplorePlaces();
    }

    // Fill the "Pick a place from Explore" dropdown with this trip's Explore places.
    // No places yet -> hide the dropdown; typing your own activity always works.

    // FEATURE: Pick a place from Explore - fill the dropdown with this trip's Explore places
    function showExplorePlaces() {
        const places = currentTrip.places || [];
        explorePick.length = 1;                    // remove old options, keep the first "Pick a place..."
        for (const place of places) {
            const option = document.createElement("option");
            option.value = place.id;
            option.textContent = place.name + (place.location ? " (" + place.location + ")" : "");
            explorePick.appendChild(option);
        }
        explorePick.hidden = places.length === 0;
    }

    // Picking a place copies its name and location into the boxes. You can still edit them.
    // Copy the picked place into the activity boxes (still editable)
    explorePick.addEventListener("change", function () {
        const place = (currentTrip.places || []).find(function (p) {
            return p.id === Number(explorePick.value);
        });
        if (!place) return;                        // the first "Pick a place..." option was chosen
        activityName.value  = place.name;
        activityPlace.value = place.location || "";
        if (!activityTime.value) activityTime.focus();   // next thing to fill in is the time
    });


    /* ---- 2. Horizontal timeline: one card per day ---- */
    // every date from start to end, e.g. ["2027-03-28", "2027-03-29", ...]
    // List every date of the trip, start to end
    function getTripDays(trip) {
        const days = [];
        const date = toDate(trip.startDate);
        const end  = toDate(trip.endDate);
        while (date <= end) {
            days.push(toDateText(date));
            date.setDate(date.getDate() + 1);     // move to the next day
        }
        return days;
    }

    // A day's activities, sorted by time
    function getActivities(day) {
        const list = currentTrip.schedule[day] || [];
        // sort by time, "08:00" before "14:30"
        return list.slice().sort(function (a, b) { return a.time.localeCompare(b.time); });
    }

    // FEATURE: Timeline - one card per day with a bullet list of that day's activities
    function showTimeline() {
        timelineCont.innerHTML = "";
        const days = getTripDays(currentTrip);

        days.forEach(function (day, index) {
            const card = document.createElement("div");
            card.className = "dayCards";
            card.dataset.day = day;
            if (day === currentDay) card.classList.add("selected");

            const head = document.createElement("div");
            head.className = "dayHead";
            const headText = document.createElement("p");
            headText.textContent = "Day " + (index + 1);
            head.appendChild(headText);

            const contents = document.createElement("div");
            contents.className = "dayContents";

            const dateText = document.createElement("p");
            dateText.className = "smallText";
            dateText.textContent = toDate(day).toLocaleDateString("en-US",
                { weekday: "short", month: "short", day: "numeric" });

            const list = document.createElement("ul");
            const activities = getActivities(day);
            if (activities.length === 0) {
                const empty = document.createElement("li");
                empty.className = "smallText emptyDay";
                empty.textContent = "Nothing planned";
                list.appendChild(empty);
            }
            for (const activity of activities) {
                const li = document.createElement("li");
                li.textContent = activity.name;
                list.appendChild(li);
            }

            contents.append(dateText, list);
            card.append(head, contents);
            timelineCont.appendChild(card);
        });
    }

    // FEATURE: Pick a day - click a day card to see its plan
    timelineCont.addEventListener("click", function (event) {
        const card = event.target.closest(".dayCards");
        if (!card) return;
        currentDay = card.dataset.day;
        showTimeline();
        showDayPlan();
    });


    /* ---- 3. Vertical plan for the selected day ---- */
    // "14:30" -> "2:30 PM"
    // Show 24-hour time as AM/PM
    function formatTime(time) {
        const parts = time.split(":");
        let hour = Number(parts[0]);
        const ampm = hour >= 12 ? "PM" : "AM";
        hour = hour % 12;
        if (hour === 0) hour = 12;
        return hour + ":" + parts[1] + " " + ampm;
    }

    // FEATURE: Day plan - one row per activity (time, name, place, ✕)
    function showDayPlan() {
        const days = getTripDays(currentTrip);
        const dayNumber = days.indexOf(currentDay) + 1;
        dayPlanTitle.textContent = "Day " + dayNumber + " Plan · " +
            toDate(currentDay).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });

        dayPlanCont.innerHTML = "";
        const activities = getActivities(currentDay);
        noActivitiesMsg.hidden = activities.length > 0;

        for (const activity of activities) {
            const row = document.createElement("div");
            row.className = "planRow";

            const time = document.createElement("p");
            time.className = "planTime";
            time.textContent = formatTime(activity.time);

            const item = document.createElement("div");
            item.className = "planItem";

            const name = document.createElement("p");
            name.style.fontWeight = "bold";
            name.textContent = activity.name;
            item.appendChild(name);

            if (activity.place) {
                const place = document.createElement("p");
                place.className = "smallText";
                place.textContent = activity.place;
                item.appendChild(place);
            }

            const deleteBtn = document.createElement("button");
            deleteBtn.type = "button";
            deleteBtn.className = "removeDestBtn deleteActivityBtn";
            deleteBtn.textContent = "✕";
            deleteBtn.title = "Delete " + activity.name;
            deleteBtn.dataset.id = activity.id;

            row.append(time, item, deleteBtn);
            dayPlanCont.appendChild(row);
        }
    }

    // FEATURE: Add an activity - save it under the selected day, then redraw
    activityForm.addEventListener("submit", function (event) {
        event.preventDefault();

        const activity = {
            id: Date.now(),
            time: activityTime.value,
            name: activityName.value.trim(),
            place: activityPlace.value.trim()
        };
        if (activity.name === "") return;

        if (!currentTrip.schedule[currentDay]) currentTrip.schedule[currentDay] = [];
        currentTrip.schedule[currentDay].push(activity);
        saveTrips(trips);

        activityForm.reset();
        activityTime.focus();
        showTimeline();       // updates the bullet points on the day card
        showDayPlan();
    });

    // FEATURE: Delete an activity - click its ✕ (one listener handles every ✕)
    dayPlanCont.addEventListener("click", function (event) {
        const deleteBtn = event.target.closest(".deleteActivityBtn");
        if (!deleteBtn) return;

        const id = Number(deleteBtn.dataset.id);
        currentTrip.schedule[currentDay] = currentTrip.schedule[currentDay].filter(function (a) {
            return a.id !== id;
        });
        saveTrips(trips);
        showTimeline();
        showDayPlan();
    });
}


/* ======== EXPLORE PAGE ======== */
// EXPLORE PAGE: places to visit. Only runs on explore.html (it has #localCont)
if (document.getElementById("localCont")) {
    const cardCont    = document.getElementById("cardCont");
    const noPlacesMsg = document.getElementById("noPlacesMsg");

    let trips = await loadTrips();
    let currentTrip = null;    // the trip picked in the trip bar

    // FEATURE: Show the picked trip's places
    // Each trip keeps its places in a "places" list next to "schedule":
    //   places: [ { id, name, location, info, picture }, ... ]
    function selectTrip(trip) {
        currentTrip = trip;
        if (!currentTrip.places) currentTrip.places = [];   // older trips have no places yet
        showPlaces();
    }

    // FEATURE: Place cards - one card per place (name, ✕, picture, location, notes)
    // Build one card per place, in the same layout as the old placeholder cards:
    //   name on top  ->  picture  ->  location and info
    function showPlaces() {
        cardCont.innerHTML = "";                            // remove the old cards first
        noPlacesMsg.hidden = currentTrip.places.length > 0;

        for (const place of currentTrip.places) {
            const card = document.createElement("div");
            card.className = "cards";
            card.dataset.id = place.id;                     // remembers which place this card is

            const head = document.createElement("div");
            head.className = "cardHead";
            const name = document.createElement("p");
            name.textContent = place.name;                  // textContent: shown as plain text, never as HTML

            const deleteBtn = document.createElement("button");
            deleteBtn.type = "button";
            deleteBtn.className = "removeDestBtn deletePlaceBtn";   // round ✕ style from the Home page
            deleteBtn.textContent = "✕";
            deleteBtn.title = "Delete " + place.name;
            deleteBtn.dataset.id = place.id;                // which place to delete
            head.append(name, deleteBtn);

            const body = document.createElement("div");
            body.className = "imgAndContents";

            const imgCont = document.createElement("div");
            imgCont.className = "imgCont";
            if (place.picture) {
                const img = document.createElement("img");
                img.src = place.picture;
                img.alt = place.name;
                imgCont.appendChild(img);
            } else {
                imgCont.textContent = "No picture";
            }

            const contents = document.createElement("div");
            contents.className = "cardContents";
            const location = document.createElement("p");
            location.textContent = "📍 " + (place.location || "No location");
            const info = document.createElement("p");
            info.textContent = place.info || "No notes";
            contents.append(location, info);

            body.append(imgCont, contents);
            card.append(head, body);
            cardCont.appendChild(card);
        }
    }

    const pictureDrop     = document.getElementById("pictureDrop");
    const pictureDropText  = document.getElementById("pictureDropText");
    const picturePreview   = document.getElementById("picturePreview");
    const pictureInput     = document.getElementById("placePicture");
    const removePictureBtn = document.getElementById("removePictureBtn");

    // The picture for the place being added: "" (none), a shrunk picture as text
    // ("data:image/jpeg;base64,..."), or a web address ("https://...") if it came
    // from another website. The Add button will save this with the place.
    let chosenPicture = "";

    // FEATURE: Picture preview - show the chosen picture in the box
    function showPicture(picture) {
        chosenPicture = picture;
        picturePreview.src     = picture;
        picturePreview.hidden  = !picture;
        pictureDropText.hidden = !!picture;
        removePictureBtn.hidden = !picture;
    }

    // FEATURE: Shrink pictures - redraw on a canvas, 400px wide, saved as small JPEG text
    // Photos are often 3-5 MB, too big to keep in trips.json. Draw the picture on a
    // canvas at most 400px wide, then turn the canvas into a small JPEG (~30-50 KB).
    function shrinkPicture(file) {
        return new Promise(function (resolve, reject) {
            const url = URL.createObjectURL(file);   // a temporary address for the file
            const img = new Image();
            img.onload = function () {
                const scale  = Math.min(1, 400 / img.width);   // never make it bigger
                const canvas = document.createElement("canvas");
                canvas.width  = Math.round(img.width * scale);
                canvas.height = Math.round(img.height * scale);
                const pen = canvas.getContext("2d");
                pen.fillStyle = "white";                          // see-through parts become white
                pen.fillRect(0, 0, canvas.width, canvas.height);
                pen.drawImage(img, 0, 0, canvas.width, canvas.height);
                URL.revokeObjectURL(url);
                resolve(canvas.toDataURL("image/jpeg", 0.8));   // 0.8 = quality
            };
            img.onerror = function () {
                URL.revokeObjectURL(url);
                reject(new Error("That file isn't a picture"));
            };
            img.src = url;
        });
    }

    // Check the file is a picture, shrink it, show it
    async function useFile(file) {
        if (!file || !file.type.startsWith("image/")) {
            alert("Please use a picture file (jpg, png, ...).");
            return;
        }
        try {
            showPicture(await shrinkPicture(file));
        } catch (error) {
            alert(error.message);
        }
    }

    // Dragged or pasted from another website: sometimes there's no file, only the
    // picture's web address. Keep the address (if that website removes the picture
    // later, the card just shows no picture).
    // Use a picture's web address when there is no file
    function useWebAddress(text) {
        const address = (text || "").trim().split("\n")[0];
        if (address.startsWith("http://") || address.startsWith("https://")) {
            showPicture(address);
            return true;
        }
        return false;
    }

    // FEATURE: Choose a picture - click the box (or press Enter) to open the file picker
    pictureDrop.addEventListener("click", function () {
        pictureInput.click();
    });
    pictureDrop.addEventListener("keydown", function (event) {
        if (event.key === "Enter") {
            event.preventDefault();
            pictureInput.click();
        }
    });
    pictureInput.addEventListener("change", function () {
        useFile(pictureInput.files[0]);
        pictureInput.value = "";          // so picking the same file again still works
    });

    // FEATURE: Drag a picture in - drop it on the box
    // 2) drag and drop. "dragover" must be cancelled, or the browser won't allow a drop
    //    and would open the picture in the tab instead.
    pictureDrop.addEventListener("dragover", function (event) {
        event.preventDefault();
        pictureDrop.classList.add("dragOver");
    });
    pictureDrop.addEventListener("dragleave", function () {
        pictureDrop.classList.remove("dragOver");
    });
    pictureDrop.addEventListener("drop", function (event) {
        event.preventDefault();
        pictureDrop.classList.remove("dragOver");
        const data = event.dataTransfer;
        if (data.files.length > 0) {
            useFile(data.files[0]);                          // a file from your computer
            return;
        }
        // a picture from another web page: find its address
        const html  = data.getData("text/html");
        const match = html.match(/<img[^>]+src="([^"]+)"/);
        if (!useWebAddress(match ? match[1] : data.getData("text/uri-list"))) {
            alert("Couldn't read that picture. Try saving it, or right-click it and Copy image, then paste here.");
        }
    });

    // FEATURE: Paste a picture - Ctrl+V anywhere on the page
    // 3) paste (Ctrl+V) anywhere on the page. Only pictures are taken over:
    //    pasting text into the name/location/info boxes still works normally.
    document.addEventListener("paste", function (event) {
        const files = event.clipboardData.files;
        if (files.length > 0 && files[0].type.startsWith("image/")) {
            event.preventDefault();
            useFile(files[0]);
            return;
        }
        // a pasted web address counts only when the picture box is selected
        if (document.activeElement === pictureDrop) {
            useWebAddress(event.clipboardData.getData("text"));
        }
    });

    removePictureBtn.addEventListener("click", function () {
        showPicture("");
    });

    // + Add: put the new place in the current trip, save trips.json, redraw the cards
    const placeForm     = document.getElementById("placeForm");
    const placeName     = document.getElementById("placeName");
    const placeLocation = document.getElementById("placeLocation");
    const placeInfo     = document.getElementById("placeInfo");

    // FEATURE: Add a place - save name, location, notes and picture into the trip
    placeForm.addEventListener("submit", function (event) {
        event.preventDefault();               // stop the browser from reloading the page
        if (!currentTrip) {
            alert("Plan a trip on the Home page first.");
            return;
        }
        if (placeName.value.trim() === "") {     // "required" lets only-spaces through
            placeName.focus();
            return;
        }

        currentTrip.places.push({
            id: Date.now(),                   // a unique number, same idea as trip ids
            name: placeName.value.trim(),
            location: placeLocation.value.trim(),
            info: placeInfo.value.trim(),
            picture: chosenPicture
        });
        saveTrips(trips);                     // currentTrip is inside trips, so this saves it too
        showPlaces();

        placeForm.reset();                    // empty the text boxes
        showPicture("");                      // and the picture box
        placeName.focus();                    // ready to type the next place
    });

    // FEATURE: Delete a place - click ✕ on its card
    // ✕ on a card: one listener on the whole card area handles every card's button,
    // even cards drawn later (same idea as the ✕ buttons on the Schedule page)
    cardCont.addEventListener("click", function (event) {
        const deleteBtn = event.target.closest(".deletePlaceBtn");
        if (!deleteBtn) return;

        const id = Number(deleteBtn.dataset.id);
        const place = currentTrip.places.find(function (p) { return p.id === id; });
        if (!place || !confirm('Delete "' + place.name + '"?')) return;

        // keep every place except the one being deleted
        currentTrip.places = currentTrip.places.filter(function (p) {
            return p.id !== id;
        });
        saveTrips(trips);
        showPlaces();
    });

    // Last, so everything above exists: the trip bar picks a trip right away and
    // calls selectTrip(), which draws that trip's cards.
    setupTripBar(trips, selectTrip);
}


/* ======== EXPENSES PAGE ======== */
// EXPENSES PAGE: budgets and spending. Only runs on expenses.html (it has #expenseArea)
const expenseArea = document.getElementById("expenseArea");

if (expenseArea) {
    const expenseTripTitle = document.getElementById("expenseTripTitle");
    const container        = document.getElementById("expenseListCardCont");
    const expenseForm      = document.getElementById("expenseForm");

    // Expense lists are saved inside each trip in trips.json:
    // trip.expenses = [ { id, name, budget, items: [ {title, amount}, ... ] }, ... ]
    let trips = await loadTrips();
    let currentTrip = null;    // the trip whose expenses are shown

    // the shared trip bar at the top calls selectTrip() with whichever trip is picked
    setupTripBar(trips, selectTrip);

    // FEATURE: Show the picked trip's expense lists
    function selectTrip(trip) {
        currentTrip = trip;
        if (!currentTrip.expenses) currentTrip.expenses = [];   // older trips have no expenses yet

        expenseArea.hidden = false;
        expenseTripTitle.textContent = currentTrip.name + " Expenses";
        container.innerHTML = "";                               // clear the last trip's cards
        currentTrip.expenses.forEach(showExpenseList);
    }

    // FEATURE: Expense list card - name, budget, add-expense boxes, items and total
    function showExpenseList(listData) {
        const list = document.createElement("div");

        list.innerHTML = `
        <div class="expenseCard">
            <div class="expenseHeader">
                <h4 class="listName"></h4>
                <span class="listBudget"></span>
            </div>

            <div class="addExpense">
                <input class="expenseTitleInput" type="text" placeholder="Expense title...">
                <input class="expenseAmountInput" type="number" placeholder="$ Enter amount...">
                <button type="button" class="addExpenseBtn">Add</button>
            </div>

            <ul class="expenseItems"></ul>

            <p class="totalCont">Total: $<span class="totalValue">0.00</span></p>
            <p class="overBudget" hidden></p>
        </div>
        `;

        list.querySelector(".listName").textContent = listData.name;
        list.querySelector(".listBudget").textContent = "Budget: $" + listData.budget;

        container.appendChild(list);

        let total = 0;

        // FEATURE: Running total + over-budget warning - add each expense to the total; red text if over
        function showItem(item) {
            const li = document.createElement("li");
            li.textContent = `${item.title} - $${item.amount.toFixed(2)}`;
            list.querySelector(".expenseItems").appendChild(li);

            total += item.amount;
            list.querySelector(".totalValue").textContent = total.toFixed(2);

            // red warning when the total is more than the budget
            const overBudget = list.querySelector(".overBudget");
            const over = total - Number(listData.budget);
            overBudget.hidden = !(over > 0.001);      // tiny margin: money math can be off by 0.0000001
            overBudget.textContent = "Over budget by $" + over.toFixed(2);
        }

        listData.items.forEach(showItem);       // expenses saved earlier

        const addBtn = list.querySelector(".addExpenseBtn");

        // FEATURE: Add an expense - check title and amount, save, show it
        addBtn.addEventListener("click", () => {
            const titleInput = list.querySelector(".expenseTitleInput");
            const amountInput = list.querySelector(".expenseAmountInput");

            const title = titleInput.value.trim();
            const amount = Number(amountInput.value);

            if (!title || !(amount > 0)) {
                alert("Title must not be empty or amount needs to be positive.");
                return;
            }

            const item = { title: title, amount: amount };
            listData.items.push(item);
            saveTrips(trips);
            showItem(item);

            // clears inputs
            titleInput.value = "";
            amountInput.value = "";

        });
    }

    // FEATURE: Create an expense list - check name and budget, save, show the card
    function createExpenseList() {
        const input1 = document.getElementById("expenseBudget");
        const input2 = document.getElementById("listName");
        const budget = input1.value;
        const name = input2.value;

        if (!budget.trim() || !name.trim()) {
            alert("One or more fields are blank.");
            return;
        }

        if (Number(budget) < 0) {
            alert("Budget can't be negative.");
            return;
        }

        const listData = {
            id: Date.now(),
            name: name.trim(),
            budget: budget,
            items: []
        };
        currentTrip.expenses.push(listData);
        saveTrips(trips);
        showExpenseList(listData);

        input1.value = ""; // clears all inputs
        input2.value = "";
    }

    expenseForm.addEventListener("submit", (event) => {
        event.preventDefault();
        createExpenseList();
    });
}
