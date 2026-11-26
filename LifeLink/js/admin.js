document.addEventListener("DOMContentLoaded", () => {
    const user = getCurrentUser();
    if (!user || user.role !== "admin") return;

    document.getElementById("scheduleForm").addEventListener("submit", addSchedule);
    document.getElementById("scheduleRows").addEventListener("click", handleScheduleRemoval);
    document.getElementById("adminAppointmentRows").addEventListener("click", handleAppointmentReview);
    renderAdminDashboard();
});

function renderAdminDashboard() {
    const schedules = getSchedules();
    const appointments = getAppointments();

    document.getElementById("scheduleCount").textContent = schedules.length;
    document.getElementById("pendingCount").textContent = appointments.filter((item) => item.status === "Pending").length;
    document.getElementById("totalAppointments").textContent = appointments.length;

    renderAdminSchedules(schedules);
    renderAdminAppointments(appointments);
}

function addSchedule(event) {
    event.preventDefault();

    const date = document.getElementById("scheduleDate").value;
    const time = document.getElementById("scheduleTime").value;
    const location = document.getElementById("scheduleLocation").value.trim();
    const capacity = Number(document.getElementById("scheduleCapacity").value);

    if (date < new Date().toISOString().slice(0, 10) || capacity < 1) {
        showToast("Choose a valid future date and slot count.");
        return;
    }

    const schedules = getSchedules();
    schedules.push({ id: createId(), date, time, location, capacity });
    saveData(STORAGE_KEYS.schedules, schedules);

    event.target.reset();
    document.getElementById("scheduleCapacity").value = 10;
    showToast("New schedule added.");
    renderAdminDashboard();
}

function renderAdminSchedules(schedules) {
    const rows = document.getElementById("scheduleRows");

    if (!schedules.length) {
        rows.innerHTML = '<tr><td colspan="5" class="empty-cell">No schedules have been created.</td></tr>';
        return;
    }

    rows.innerHTML = schedules.map((schedule) => {
        const booked = getAppointments().filter((item) => item.scheduleId === schedule.id && item.status !== "Cancelled").length;
        return `
            <tr>
                <td>${formatAdminDate(schedule.date)}</td>
                <td>${escapeAdminHTML(schedule.time)}</td>
                <td>${escapeAdminHTML(schedule.location)}</td>
                <td>${booked} / ${schedule.capacity}</td>
                <td><button class="small-button danger" data-remove-schedule="${schedule.id}">Remove</button></td>
            </tr>
        `;
    }).join("");
}

function renderAdminAppointments(appointments) {
    const rows = document.getElementById("adminAppointmentRows");

    if (!appointments.length) {
        rows.innerHTML = '<tr><td colspan="5" class="empty-cell">No appointment requests yet.</td></tr>';
        return;
    }

    rows.innerHTML = appointments.map((appointment) => {
        const schedule = getSchedules().find((item) => item.id === appointment.scheduleId);
        return `
            <tr>
                <td>${escapeAdminHTML(appointment.donorName)}</td>
                <td>${schedule ? `${formatAdminDate(schedule.date)} · ${escapeAdminHTML(schedule.time)}` : "Schedule removed"}</td>
                <td>${schedule ? escapeAdminHTML(schedule.location) : "—"}</td>
                <td><span class="status status-${appointment.status.toLowerCase()}">${appointment.status}</span></td>
                <td>${appointment.status === "Pending" ? `<button class="small-button success" data-review="Approved" data-id="${appointment.id}">Approve</button> <button class="small-button danger" data-review="Rejected" data-id="${appointment.id}">Reject</button>` : "Reviewed"}</td>
            </tr>
        `;
    }).join("");
}

function handleAppointmentReview(event) {
    const button = event.target.closest("[data-review]");
    if (!button) return;

    const appointments = getAppointments();
    const appointment = appointments.find((item) => item.id === button.dataset.id);
    if (!appointment) return;

    appointment.status = button.dataset.review;
    saveData(STORAGE_KEYS.appointments, appointments);
    showToast(`Appointment ${appointment.status.toLowerCase()}.`);
    renderAdminDashboard();
}

function handleScheduleRemoval(event) {
    const button = event.target.closest("[data-remove-schedule]");
    if (!button) return;

    const scheduleId = button.dataset.removeSchedule;
    const hasBookings = getAppointments().some((item) => item.scheduleId === scheduleId && item.status !== "Cancelled");

    if (hasBookings) {
        showToast("This schedule has active bookings and cannot be removed.");
        return;
    }

    saveData(STORAGE_KEYS.schedules, getSchedules().filter((item) => item.id !== scheduleId));
    showToast("Schedule removed.");
    renderAdminDashboard();
}

function formatAdminDate(value) {
    return new Date(`${value}T00:00:00`).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

function escapeAdminHTML(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
    })[character]);
}
