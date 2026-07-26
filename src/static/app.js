document.addEventListener("DOMContentLoaded", () => {
  const activitiesList = document.getElementById("activities-list");
  const activitySelect = document.getElementById("activity");
  const signupForm = document.getElementById("signup-form");
  const messageDiv = document.getElementById("message");
  const authToggle = document.getElementById("auth-toggle");
  const authModal = document.getElementById("auth-modal");
  const authForm = document.getElementById("auth-form");
  const authCancel = document.getElementById("auth-cancel");
  const teacherStatus = document.getElementById("teacher-status");
  const emailInput = document.getElementById("email");
  const activityInput = document.getElementById("activity");
  const passwordInput = document.getElementById("password");

  let isAuthenticated = false;

  function showMessage(text, type = "info") {
    messageDiv.textContent = text;
    messageDiv.className = type;
    messageDiv.classList.remove("hidden");
    window.clearTimeout(showMessage.timeoutId);
    showMessage.timeoutId = window.setTimeout(() => {
      messageDiv.classList.add("hidden");
    }, 5000);
  }

  async function refreshAuthStatus() {
    try {
      const response = await fetch("/auth/status");
      const result = await response.json();
      isAuthenticated = Boolean(result.authenticated);
      authToggle.textContent = isAuthenticated ? `👤 ${result.username || "Teacher"}` : "👤 Teacher";
      teacherStatus.textContent = isAuthenticated
        ? "Signed in as a teacher. You can register or remove students."
        : "Please sign in as a teacher to register or remove students.";
      signupForm.querySelectorAll("input, select, button[type='submit']").forEach((element) => {
        element.disabled = !isAuthenticated;
      });
      if (!isAuthenticated) {
        signupForm.querySelector("button[type='submit']").textContent = "Teacher Login Required";
      } else {
        signupForm.querySelector("button[type='submit']").textContent = "Register Student";
      }
    } catch (error) {
      console.error("Error checking auth status:", error);
    }
  }

  async function fetchActivities() {
    try {
      const response = await fetch("/activities");
      const activities = await response.json();

      activitiesList.innerHTML = "";
      activitySelect.innerHTML = '<option value="">-- Select an activity --</option>';

      Object.entries(activities).forEach(([name, details]) => {
        const activityCard = document.createElement("div");
        activityCard.className = "activity-card";

        const spotsLeft = details.max_participants - details.participants.length;
        const canManage = isAuthenticated;

        const participantsHTML =
          details.participants.length > 0
            ? `<div class="participants-section">
              <h5>Participants:</h5>
              <ul class="participants-list">
                ${details.participants
                  .map((email) => {
                    const removeButton = canManage
                      ? `<button class="delete-btn" data-activity="${name}" data-email="${email}">❌</button>`
                      : "";
                    return `<li><span class="participant-email">${email}</span>${removeButton}</li>`;
                  })
                  .join("")}
              </ul>
            </div>`
            : `<p><em>No participants yet</em></p>`;

        activityCard.innerHTML = `
          <h4>${name}</h4>
          <p>${details.description}</p>
          <p><strong>Schedule:</strong> ${details.schedule}</p>
          <p><strong>Availability:</strong> ${spotsLeft} spots left</p>
          <div class="participants-container">
            ${participantsHTML}
          </div>
        `;

        activitiesList.appendChild(activityCard);

        const option = document.createElement("option");
        option.value = name;
        option.textContent = name;
        activitySelect.appendChild(option);
      });

      document.querySelectorAll(".delete-btn").forEach((button) => {
        button.addEventListener("click", handleUnregister);
      });
    } catch (error) {
      activitiesList.innerHTML = "<p>Failed to load activities. Please try again later.</p>";
      console.error("Error fetching activities:", error);
    }
  }

  async function handleUnregister(event) {
    const button = event.target;
    const activity = button.getAttribute("data-activity");
    const email = button.getAttribute("data-email");

    try {
      const response = await fetch(
        `/activities/${encodeURIComponent(activity)}/unregister?email=${encodeURIComponent(email)}`,
        { method: "DELETE" }
      );

      const result = await response.json();

      if (response.ok) {
        showMessage(result.message, "success");
        fetchActivities();
      } else {
        showMessage(result.detail || "An error occurred", "error");
      }
    } catch (error) {
      showMessage("Failed to unregister. Please try again.", "error");
      console.error("Error unregistering:", error);
    }
  }

  signupForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!isAuthenticated) {
      showMessage("Please sign in as a teacher to register students.", "error");
      return;
    }

    const email = emailInput.value;
    const activity = activityInput.value;

    try {
      const response = await fetch(
        `/activities/${encodeURIComponent(activity)}/signup?email=${encodeURIComponent(email)}`,
        { method: "POST" }
      );

      const result = await response.json();

      if (response.ok) {
        showMessage(result.message, "success");
        signupForm.reset();
        fetchActivities();
      } else {
        showMessage(result.detail || "An error occurred", "error");
      }
    } catch (error) {
      showMessage("Failed to sign up. Please try again.", "error");
      console.error("Error signing up:", error);
    }
  });

  authToggle.addEventListener("click", () => {
    if (isAuthenticated) {
      fetch("/auth/logout", { method: "POST" }).then(() => {
        refreshAuthStatus();
        fetchActivities();
      });
    } else {
      authModal.classList.remove("hidden");
      passwordInput.focus();
    }
  });

  authCancel.addEventListener("click", () => {
    authModal.classList.add("hidden");
  });

  authModal.addEventListener("click", (event) => {
    if (event.target === authModal) {
      authModal.classList.add("hidden");
    }
  });

  authForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const formData = new FormData(authForm);
    const username = formData.get("username") || document.getElementById("username").value;
    const password = formData.get("password") || document.getElementById("password").value;

    try {
      const response = await fetch("/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      const result = await response.json();
      if (response.ok) {
        authModal.classList.add("hidden");
        authForm.reset();
        await refreshAuthStatus();
        fetchActivities();
        showMessage(`Signed in as ${result.username}.`, "success");
      } else {
        showMessage(result.detail || "Login failed", "error");
      }
    } catch (error) {
      showMessage("Login failed. Please try again.", "error");
      console.error("Error logging in:", error);
    }
  });

  refreshAuthStatus();
  fetchActivities();
});
