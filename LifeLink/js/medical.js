document.addEventListener("DOMContentLoaded", () => {
    const user = getCurrentUser();
    if (!user || user.role !== "medical") return;

    document.getElementById("medicalRows").addEventListener("click", handleMedicalAction);
    renderMedicalDashboard();
});

function renderMedicalDashboard() {
    const appointments = getAppointments().filter((item) => item.status === "Approved" || item.status === "Completed");
    document.getElementById("approvedCount").textContent = appointments.filter((item) => item.status === "Approved").length;
    document.getElementById("checkedInCount").textContent = appointments.filter((item) => item.checkedIn).length;
    document.getElementById("completedCount").textContent = appointments.filter((item) => item.status === "Completed").length;

    const rows = document.getElementById("medicalRows");
    if (!appointments.length) {
        rows.innerHTML = '<tr><td colspan="6" class="empty-cell">There are no approved appointments to show.</td></tr>';
        return;
    }

    rows.innerHTML = appointments.map((appointment) => {
        const schedule = getSchedules().find((item) => item.id === appointment.scheduleId);
        const appointmentInfo = schedule ? `${formatMedicalDate(schedule.date)} · ${escapeMedicalHTML(schedule.time)}` : "Schedule removed";
        const location = schedule ? escapeMedicalHTML(schedule.location) : "—";
        return `
            <tr>
                <td>${escapeMedicalHTML(appointment.donorName)}</td>
                <td>${appointmentInfo}</td>
                <td>${location}</td>
                <td><span class="status status-${appointment.status.toLowerCase()}">${appointment.status}${appointment.checkedIn ? " · Checked in" : ""}</span></td>
                <td>${appointment.outcome ? escapeMedicalHTML(appointment.outcome) : "Not recorded"}</td>
                <td>
                    ${!appointment.checkedIn && appointment.status !== "Completed" ? `<button class="small-button success" data-checkin="${appointment.id}">Check in</button>` : ""}
                    ${appointment.checkedIn && appointment.status !== "Completed" ? `<button class="small-button" data-outcome="Donated" data-id="${appointment.id}">Donated</button> <button class="small-button danger" data-outcome="Not donated" data-id="${appointment.id}">Not donated</button>` : ""}
                    ${appointment.status === "Completed" ? "Recorded" : ""}
                </td>
            </tr>
        `;
    }).join("");
}

function handleMedicalAction(event) {
    const checkInButton = event.target.closest("[data-checkin]");
    const outcomeButton = event.target.closest("[data-outcome]");
    const appointments = getAppointments();

    if (checkInButton) {
        const appointment = appointments.find((item) => item.id === checkInButton.dataset.checkin);
        if (appointment) appointment.checkedIn = true;
        saveData(STORAGE_KEYS.appointments, appointments);
        showToast("Donor checked in.");
        renderMedicalDashboard();
        return;
    }

    if (outcomeButton) {
        const appointment = appointments.find((item) => item.id === outcomeButton.dataset.id);
        if (!appointment) return;

        appointment.outcome = outcomeButton.dataset.outcome;
        appointment.status = "Completed";
        saveData(STORAGE_KEYS.appointments, appointments);
        showToast("Donation outcome saved.");
        renderMedicalDashboard();
    }
}

function formatMedicalDate(value) {
    return new Date(`${value}T00:00:00`).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

function escapeMedicalHTML(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
    })[character]);
}
