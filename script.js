/* ======== AllTrip - script.js (shared by all pages) ======== */


/* ======== HOME PAGE ======== */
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

    let trips = loadTrips();
    let editingId = null;          // id of the trip being edited, or null when adding
    showTrips();


    /* ---- Destinations list ---- */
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

    destinationList.addEventListener("click", function (event) {
        const removeBtn = event.target.closest(".removeDestBtn");
        if (removeBtn) {
            removeBtn.closest(".destinationItem").remove();
        }
    });

    function getDestinations() {
        const names = destinationList.querySelectorAll(".destinationName");
        return Array.from(names).map(function (span) {
            return span.textContent;
        });
    }


    /* ---- Drag to reorder ---- */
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


    /* ---- Saving trips (localStorage) ---- */
    function loadTrips() {
        try {
            const saved = localStorage.getItem("alltripTrips");
            return saved ? JSON.parse(saved) : [];
        } catch (error) {
            return [];
        }
    }

    function saveTrips() {
        try {
            localStorage.setItem("alltripTrips", JSON.stringify(trips));
        } catch (error) {
            console.log("Couldn't save trips:", error);
        }
    }


    /* ---- Dates ---- */
    // "2026-12-20" -> Date in local time (avoids a time-zone day shift)
    function toDate(text) {
        const parts = text.split("-");
        return new Date(parts[0], parts[1] - 1, parts[2]);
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


    /* ---- My Trips sidebar ---- */
    function createTripTab(trip) {
        const tab = document.createElement("div");
        tab.className = "tripTab";
        tab.dataset.id = trip.id;
        if (trip.id === editingId) tab.classList.add("editing");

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

    tripTabs.addEventListener("click", function (event) {
        const editBtn = event.target.closest(".renameBtn");
        if (editBtn) {
            const id = Number(editBtn.closest(".tripTab").dataset.id);
            startEditing(id);
        }
    });


    /* ---- Add / edit / delete a trip ---- */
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

        saveTrips();
        resetForm();
    });

    cancelEditBtn.addEventListener("click", resetForm);

    deleteTripBtn.addEventListener("click", function () {
        const trip = trips.find(function (t) { return t.id === editingId; });
        if (!trip) return;
        if (!confirm('Delete "' + trip.name + '"? This can\'t be undone.')) return;

        trips = trips.filter(function (t) { return t.id !== editingId; });
        saveTrips();
        resetForm();
    });

    startDateInput.addEventListener("change", function () { endDateInput.setCustomValidity(""); });
    endDateInput.addEventListener("change", function () { endDateInput.setCustomValidity(""); });
}


/* ======== EXPENSES PAGE ======== */
const expenseForm = document.getElementById("expenseForm");

if (expenseForm) {
    expenseForm.addEventListener("submit", function (event) {
        event.preventDefault();
        // TODO: create the expense list on the page
    });
}
