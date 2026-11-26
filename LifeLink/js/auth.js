document.addEventListener("DOMContentLoaded", () => {
    const loginForm = document.getElementById("loginForm");
    const registerForm = document.getElementById("registerForm");

    if (loginForm) {
        loginForm.addEventListener("submit", handleLogin);
    }

    if (registerForm) {
        registerForm.addEventListener("submit", handleRegistration);
    }

    document.querySelectorAll("[data-logout]").forEach((button) => {
        button.addEventListener("click", logout);
    });

    protectDashboard();
});

function handleLogin(event) {
    event.preventDefault();

    const email = document.getElementById("email").value.trim().toLowerCase();
    const password = document.getElementById("password").value;
    const message = document.getElementById("formMessage");
    const user = getUsers().find((account) => account.email.toLowerCase() === email && account.password === password);

    if (!user) {
        message.textContent = "Incorrect email or password. Please try again.";
        return;
    }

    setCurrentUser({ id: user.id, fullName: user.fullName, email: user.email, role: user.role });
    redirectByRole(user.role);
}

function handleRegistration(event) {
    event.preventDefault();

    const fullName = document.getElementById("fullName").value.trim();
    const email = document.getElementById("email").value.trim().toLowerCase();
    const phone = document.getElementById("phone").value.trim();
    const password = document.getElementById("password").value;
    const confirmPassword = document.getElementById("confirmPassword").value;
    const message = document.getElementById("formMessage");

    if (password !== confirmPassword) {
        message.textContent = "The passwords do not match.";
        return;
    }

    const users = getUsers();
    if (users.some((user) => user.email.toLowerCase() === email)) {
        message.textContent = "An account with this email already exists.";
        return;
    }

    const newUser = {
        id: createId(),
        fullName,
        email,
        phone,
        password,
        role: "donor"
    };

    users.push(newUser);
    saveData(STORAGE_KEYS.users, users);
    setCurrentUser({ id: newUser.id, fullName: newUser.fullName, email: newUser.email, role: newUser.role });
    window.location.href = "donor-dashboard.html";
}

function redirectByRole(role) {
    const pages = {
        donor: "donor-dashboard.html",
        admin: "admin.html",
        medical: "medical.html"
    };

    window.location.href = pages[role] || "login.html";
}

function protectDashboard() {
    const page = window.location.pathname.split("/").pop();
    const requiredRoles = {
        "donor-dashboard.html": "donor",
        "admin.html": "admin",
        "medical.html": "medical"
    };

    const requiredRole = requiredRoles[page];
    if (!requiredRole) return;

    const currentUser = getCurrentUser();
    if (!currentUser || currentUser.role !== requiredRole) {
        window.location.href = "login.html";
    }
}

function logout() {
    localStorage.removeItem(STORAGE_KEYS.currentUser);
    window.location.href = "index.html";
}
