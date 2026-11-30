/* ======== AllTrip - script.js (shared by all pages) ======== */


/* ======== SHARED HELPERS (used by more than one page) ======== */

// All trips live in localStorage under "alltripTrips" as a JSON text list.
// Each trip: { id, name, startDate, endDate, destinations: [...],
//              schedule: { "2027-03-28": [ {id, time, name, place}, ... ] } }
function loadTrips() {
    try {
        const saved = localStorage.getItem("alltripTrips");
        return saved ? JSON.parse(saved) : [];
    } catch (error) {
        return [];
    }
}

function saveTrips(trips) {
    try {
        localStorage.setItem("alltripTrips", JSON.stringify(trips));
    } catch (error) {
        console.log("Couldn't save trips:", error);
    }
}

// Which trip the Schedule page shows (the "active trip")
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

        saveTrips(trips);
        resetForm();
    });

    cancelEditBtn.addEventListener("click", resetForm);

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
const tripChoices = document.getElementById("tripChoices");

if (tripChoices) {
    const noTripsSchedule = document.getElementById("noTripsSchedule");
    const scheduleArea    = document.getElementById("scheduleArea");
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

    let trips = loadTrips();
    let currentTrip = null;    // the trip being planned
    let currentDay = null;     // selected day, e.g. "2027-03-28"

    showTripChoices();

    // pick the saved active trip, or the first trip if there isn't one
    const savedTrip = trips.find(function (t) { return t.id === getActiveTripId(); });
    if (savedTrip) {
        selectTrip(savedTrip.id);
    } else if (trips.length > 0) {
        selectTrip(trips[0].id);
    }


    /* ---- 1. Choose a trip ---- */
    function showTripChoices() {
        tripChoices.innerHTML = "";
        noTripsSchedule.hidden = trips.length > 0;

        for (const trip of trips) {
            const choice = document.createElement("button");
            choice.type = "button";
            choice.className = "tripChoice";
            choice.dataset.id = trip.id;
            if (currentTrip && trip.id === currentTrip.id) choice.classList.add("selected");

            const name = document.createElement("strong");
            name.textContent = trip.name;

            const dates = document.createElement("span");
            dates.className = "smallText";
            dates.textContent = formatDateRange(trip.startDate, trip.endDate);

            choice.append(name, dates);
            tripChoices.appendChild(choice);
        }
    }

    tripChoices.addEventListener("click", function (event) {
        const choice = event.target.closest(".tripChoice");
        if (choice) selectTrip(Number(choice.dataset.id));
    });

    function selectTrip(id) {
        currentTrip = trips.find(function (t) { return t.id === id; });
        if (!currentTrip) return;
        if (!currentTrip.schedule) currentTrip.schedule = {};   // older trips have no schedule yet

        setActiveTripId(id);
        currentDay = currentTrip.startDate;

        scheduleArea.hidden = false;
        timelineTitle.textContent = currentTrip.name + " Timeline";
        timelineInfo.textContent = formatDateRange(currentTrip.startDate, currentTrip.endDate) +
                                   "  ·  " + currentTrip.destinations.join(" → ");
        showTripChoices();
        showTimeline();
        showDayPlan();
    }


    /* ---- 2. Horizontal timeline: one card per day ---- */
    // every date from start to end, e.g. ["2027-03-28", "2027-03-29", ...]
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

    function getActivities(day) {
        const list = currentTrip.schedule[day] || [];
        // sort by time, "08:00" before "14:30"
        return list.slice().sort(function (a, b) { return a.time.localeCompare(b.time); });
    }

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

    // click a day card -> show that day's plan
    timelineCont.addEventListener("click", function (event) {
        const card = event.target.closest(".dayCards");
        if (!card) return;
        currentDay = card.dataset.day;
        showTimeline();
        showDayPlan();
    });


    /* ---- 3. Vertical plan for the selected day ---- */
    // "14:30" -> "2:30 PM"
    function formatTime(time) {
        const parts = time.split(":");
        let hour = Number(parts[0]);
        const ampm = hour >= 12 ? "PM" : "AM";
        hour = hour % 12;
        if (hour === 0) hour = 12;
        return hour + ":" + parts[1] + " " + ampm;
    }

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

    // add an activity to the selected day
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

    // delete an activity (one listener for every ✕ button)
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


/* ======== EXPENSES PAGE ======== */

function createExpenseList() {
    const input1 = document.getElementById("expenseDestination");
    const input2 = document.getElementById("expenseBudget");
    const input3 = document.getElementById("listName");
    const destination = input1.value;
    const budget = input2.value;
    const name = input3.value;

    if (!destination.trim() || !budget.trim() || !name.trim()) {
        alert("One or more fields are blank.");
        return;
    }

    const container = document.getElementById("expenseListCardCont");
    const list = document.createElement("div");

    list.innerHTML = `
    <div class="expenseCard">
        <div class="expenseHeader">
            <h4 class="listName"></h4>
            <span class="listBudget"></span>
        </div>
        <p class="listDestination"></p>

        <div class="addExpense">
            <input class="expenseTitleInput" type="text" placeholder="expense title...">
            $<input class="expenseAmountInput" type="number" placeholder="enter amount...">
            <button type="button" class="addExpenseBtn">Add</button>
        </div>

        <ul class="expenseItems"></ul>

        <p class="totalCont">Total: $<span class="totalValue">0.00</span></p>
    </div>
    `;

    list.querySelector(".listName").textContent = name;
    list.querySelector(".listBudget").textContent = "Budget: $" + budget;
    list.querySelector(".listDestination").textContent = destination;
    
    container.appendChild(list);

    let total = 0;
    const addBtn = list.querySelector(".addExpenseBtn");

    addBtn.addEventListener("click", () => {
        const titleInput = list.querySelector(".expenseTitleInput");
        const amountInput = list.querySelector(".expenseAmountInput");

        const title = titleInput.value.trim();
        const amount = Number(amountInput.value);

        if (!title || !(amount > 0)) {
            alert("Title must not be empty or amount needs to be positive.");
            return;
        }

        if (Number(budget) < 0) {
            alert("Budget can't be negative.");
            return;
        }

        const li = document.createElement("li");
        li.textContent = `${title} - $${amount.toFixed(2)}`;
        list.querySelector(".expenseItems").appendChild(li);

        total += amount;
        list.querySelector(".totalValue").textContent = total.toFixed(2);

        // clears inputs
        titleInput.value = "";
        amountInput.value = "";

    });

    input1.value = ""; // clears all inputs
    input2.value = "";
    input3.value = "";
}

const expenseForm = document.getElementById("expenseForm");
if (expenseForm) {
    expenseForm.addEventListener("submit", (event) => {
        event.preventDefault();
        createExpenseList();
    });
}
