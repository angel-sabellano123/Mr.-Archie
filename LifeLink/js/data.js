// LifeLink demo data. This project uses localStorage instead of a real database.
const STORAGE_KEYS = {
    users: "lifelink_users",
    schedules: "lifelink_schedules",
    appointments: "lifelink_appointments",
    currentUser: "lifelink_current_user"
};

function readData(key, fallback = []) {
    try {
        const savedData = localStorage.getItem(key);
        return savedData ? JSON.parse(savedData) : fallback;
    } catch (error) {
        console.error("Unable to read saved LifeLink data:", error);
        return fallback;
    }
}

function saveData(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
}

function createId() {
    return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function initializeLifeLink() {
    const users = readData(STORAGE_KEYS.users, null);
    if (!users) {
        saveData(STORAGE_KEYS.users, [
            { id: createId(), fullName: "Demo Administrator", email: "admin@lifelink.demo", phone: "", password: "admin123", role: "admin" },
            { id: createId(), fullName: "Demo Medical Staff", email: "medical@lifelink.demo", phone: "", password: "medical123", role: "medical" }
        ]);
    }

    const schedules = readData(STORAGE_KEYS.schedules, null);
    if (!schedules) {
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        const nextWeek = new Date();
        nextWeek.setDate(nextWeek.getDate() + 7);

        saveData(STORAGE_KEYS.schedules, [
            { id: createId(), date: tomorrow.toISOString().slice(0, 10), time: "09:00", location: "LifeLink Community Blood Center", capacity: 10 },
            { id: createId(), date: nextWeek.toISOString().slice(0, 10), time: "13:00", location: "City Health Donation Unit", capacity: 15 }
        ]);
    }

    if (!localStorage.getItem(STORAGE_KEYS.appointments)) {
        saveData(STORAGE_KEYS.appointments, []);
    }
}

function getUsers() {
    return readData(STORAGE_KEYS.users, []);
}

function getSchedules() {
    return readData(STORAGE_KEYS.schedules, []);
}

function getAppointments() {
    return readData(STORAGE_KEYS.appointments, []);
}

function getCurrentUser() {
    return readData(STORAGE_KEYS.currentUser, null);
}

function setCurrentUser(user) {
    saveData(STORAGE_KEYS.currentUser, user);
}

function showToast(message) {
    const toast = document.getElementById("toast");
    if (!toast) return;

    toast.textContent = message;
    toast.classList.add("show");

    window.setTimeout(() => {
        toast.classList.remove("show");
    }, 2600);
}

document.addEventListener("DOMContentLoaded", initializeLifeLink);
