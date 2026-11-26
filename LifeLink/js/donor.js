document.addEventListener("DOMContentLoaded", () => {
    const user = getCurrentUser();
    if (!user || user.role !== "donor") return;

    document.getElementById("welcomeName").textContent = user.fullName;
    document.getElementById("donorName").textContent = user.fullName;
    renderDonorDashboard();

    document.getElementById("scheduleList").addEventListener("click", handleScheduleBooking);
    document.getElementById("appointmentRows").addEventListener("click", handleAppointmentAction);
});

function renderDonorDashboard() {
    const user = getCurrentUser();
    const schedules = getSchedules();
    const appointments = getAppointments().filter((item) => item.donorId === user.id);

    document.getElementById("availableCount").textContent = schedules.length;
    document.getElementById("appointmentCount").textContent = appointments.length;
    document.getElementById("approvedCount").textContent = appointments.filter((item) => item.status === "Approved").length;

    renderSchedules(schedules);
    renderDonorAppointments(appointments);
}

function renderSchedules(schedules) {
    const container = document.getElementById("scheduleList");

    if (!schedules.length) {
        container.innerHTML = '<p class="empty-state">There are no schedules available right now.</p>';
        return;
    }

    container.innerHTML = schedules.map((schedule) => {
        const booked = getAppointments().filter((item) => item.scheduleId === schedule.id && item.status !== "Cancelled").length;
        const remaining = Math.max(0, schedule.capacity - booked);
        return `
            <article class="schedule-card">
                <span class="schedule-tag">${remaining} slot(s) left</span>
                <h3>${formatDate(schedule.date)}</h3>
                <p>${escapeHTML(schedule.time)} · ${escapeHTML(schedule.location)}</p>
                <button class="button primary" data-book="${schedule.id}" ${remaining === 0 ? "disabled" : ""}>${remaining === 0 ? "Fully Booked" : "Book Appointment"}</button>
            </article>
        `;
    }).join("");
}

function renderDonorAppointments(appointments) {
    const rows = document.getElementById("appointmentRows");

    if (!appointments.length) {
        rows.innerHTML = '<tr><td colspan="5" class="empty-cell">You have no appointments yet.</td></tr>';
        return;
    }

    rows.innerHTML = appointments.map((appointment) => {
        const schedule = getSchedules().find((item) => item.id === appointment.scheduleId);
        return `
            <tr>
                <td>${schedule ? formatDate(schedule.date) : "Schedule removed"}</td>
                <td>${schedule ? escapeHTML(schedule.time) : "—"}</td>
                <td>${schedule ? escapeHTML(schedule.location) : "—"}</td>
                <td><span class="status status-${appointment.status.toLowerCase()}">${appointment.status}</span></td>
                <td>${appointment.status === "Pending" || appointment.status === "Approved" ? `<button class="small-button danger" data-cancel="${appointment.id}">Cancel</button>` : "—"}</td>
            </tr>
        `;
    }).join("");
}

function handleScheduleBooking(event) {
    const button = event.target.closest("[data-book]");
    if (!button) return;

    const scheduleId = button.dataset.book;
    const schedule = getSchedules().find((item) => item.id === scheduleId);
    const appointments = getAppointments();
    const bookedCount = appointments.filter((item) => item.scheduleId === scheduleId && item.status !== "Cancelled").length;

    if (!schedule || bookedCount >= schedule.capacity) {
        showToast("Sorry, this schedule is full.");
        renderDonorDashboard();
        return;
    }

    const user = getCurrentUser();
    const alreadyBooked = appointments.some((item) => item.scheduleId === scheduleId && item.donorId === user.id && item.status !== "Cancelled");
    if (alreadyBooked) {
        showToast("You already have a booking for this schedule.");
        return;
    }

    appointments.push({
        id: createId(),
        donorId: user.id,
        donorName: user.fullName,
        scheduleId,
        status: "Pending",
        checkedIn: false,
        outcome: ""
    });

    saveData(STORAGE_KEYS.appointments, appointments);
    showToast("Appointment request submitted.");
    renderDonorDashboard();
}

function handleAppointmentAction(event) {
    const button = event.target.closest("[data-cancel]");
    if (!button) return;

    const appointments = getAppointments();
    const appointment = appointments.find((item) => item.id === button.dataset.cancel);
    if (!appointment) return;

    appointment.status = "Cancelled";
    saveData(STORAGE_KEYS.appointments, appointments);
    showToast("Appointment cancelled.");
    renderDonorDashboard();
}

function formatDate(dateValue) {
    return new Date(`${dateValue}T00:00:00`).toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric"
    });
}

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
    })[character]);
}
