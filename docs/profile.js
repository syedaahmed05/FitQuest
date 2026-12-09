//profile page: shows the logged in user's real profile and lets students edit it.
(function () {
  const sections = document.querySelectorAll("[data-profile-section]");
  const signInNotice = document.querySelector("#profile-signin-notice");
  const editButton = document.querySelector("#edit-profile-button");
  const dialog = document.querySelector("#profile-edit-dialog");
  const form = document.querySelector("#profile-edit-form");
  const errorText = document.querySelector("#profile-edit-error");
  const saveButton = document.querySelector("#save-profile-edit");
  const nameInput = document.querySelector("#profile-edit-name");
  const feetInput = document.querySelector("#profile-edit-feet");
  const inchesInput = document.querySelector("#profile-edit-inches");
  const weightInput = document.querySelector("#profile-edit-weight");
  const goalsInput = document.querySelector("#profile-edit-goals");

  let profile = null;

  function getInitials(name) {
    return (name || "?").split(/\s+/).filter(Boolean).slice(0, 2).map(function (part) {
      return part.charAt(0).toUpperCase();
    }).join("");
  }

  function formatHeight(totalInches) {
    if (!Number.isInteger(totalInches)) {
      return "Not set";
    }
    return Math.floor(totalInches / 12) + " ft " + (totalInches % 12) + " in";
  }

  function formatWeight(pounds) {
    return typeof pounds === "number" ? pounds + " lb" : "Not set";
  }

  //one goal per line. each line becomes a list item.
  function renderGoals(text) {
    const list = document.querySelector("#profile-goal-list");
    const emptyMessage = document.querySelector("#profile-no-goals");
    const goals = (text || "").split(/\r?\n/).map(function (line) {
      return line.trim();
    }).filter(Boolean);

    list.textContent = "";
    emptyMessage.hidden = goals.length > 0;

    goals.forEach(function (goal) {
      const item = document.createElement("li");
      const marker = document.createElement("span");
      const label = document.createElement("span");

      marker.className = "goal-status";
      marker.textContent = "•";
      label.textContent = goal;
      item.appendChild(marker);
      item.appendChild(label);
      list.appendChild(item);
    });
  }

  function renderActivity(workouts) {
    const list = document.querySelector("#profile-activity-list");
    const emptyMessage = document.querySelector("#profile-no-activity");

    list.textContent = "";
    emptyMessage.hidden = workouts.length > 0;

    workouts.slice(0, 5).forEach(function (workout) {
      const item = document.createElement("li");
      const label = document.createElement("span");
      const when = document.createElement("time");
      const distance = workout.distance_mi ? " · " + workout.distance_mi + " mi" : "";

      label.textContent = workout.type + " · " + workout.duration_min + " min" + distance;
      when.dateTime = workout.logged_at;
      when.textContent = new Date(workout.logged_at).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric"
      });
      item.appendChild(label);
      item.appendChild(when);
      list.appendChild(item);
    });
  }

  function renderStats(data) {
    document.querySelector("#profile-streak").textContent = data.streak;
    document.querySelector("#profile-workouts").textContent = data.week.workouts;
    document.querySelector("#profile-minutes").textContent = data.week.minutes;
  }

  function renderProfile() {
    const name = profile.display_name || profile.username;

    document.querySelector("#profile-name").textContent = name;
    document.querySelector("#profile-tagline").textContent = "@" + profile.username;
    document.querySelector("#profile-avatar").textContent = getInitials(name);
    document.querySelector("#profile-username").textContent = profile.username;
    document.querySelector("#profile-email").textContent = profile.email;
    document.querySelector("#profile-height").textContent = formatHeight(profile.height_in);
    document.querySelector("#profile-goal-weight").textContent = formatWeight(profile.goal_weight_lb);
    renderGoals(profile.fitness_goals);
    editButton.hidden = profile.role !== "student";
  }

  function openEditor() {
    const inches = profile.height_in;

    nameInput.value = profile.display_name || "";
    feetInput.value = Number.isInteger(inches) ? Math.floor(inches / 12) : "";
    inchesInput.value = Number.isInteger(inches) ? inches % 12 : "";
    weightInput.value = typeof profile.goal_weight_lb === "number" ? profile.goal_weight_lb : "";
    goalsInput.value = profile.fitness_goals || "";
    errorText.textContent = "";
    dialog.showModal();
  }

  editButton.addEventListener("click", openEditor);

  document.querySelector("#cancel-profile-edit").addEventListener("click", function () {
    dialog.close();
  });

  form.addEventListener("submit", async function (event) {
    event.preventDefault();

    const feetText = feetInput.value.trim();
    const inchesText = inchesInput.value.trim();
    const weightText = weightInput.value.trim();
    let totalInches = null;

    if (feetText !== "" || inchesText !== "") {
      totalInches = (Number(feetText) || 0) * 12 + (Number(inchesText) || 0);
    }

    saveButton.disabled = true;
    errorText.textContent = "";

    const result = await api("/api/me", {
      method: "PUT",
      body: {
        display_name: nameInput.value,
        height_in: totalInches,
        goal_weight_lb: weightText === "" ? null : Number(weightText),
        fitness_goals: goalsInput.value
      }
    });

    saveButton.disabled = false;

    if (!result.ok) {
      errorText.textContent = describeError(result, "Could not save your profile.");
      return;
    }

    profile = result.data;
    renderProfile();

    //keep the leaderboard's "you" highlight in step with the new name.
    if (typeof rememberUserForPages === "function") {
      rememberUserForPages(profile);
    }

    dialog.close();
    showMessage("Profile saved.");
  });

  async function loadProfilePage() {
    await userReady;

    if (!currentUser) {
      signInNotice.hidden = false;
      return;
    }

    profile = currentUser;
    sections.forEach(function (section) {
      section.hidden = false;
    });
    renderProfile();

    const noActivity = { streak: 0, week: { workouts: 0, minutes: 0 }, recent: [] };

    if (profile.role !== "student") {
      renderStats(noActivity);
      renderActivity([]);
      return;
    }

    const timeZone = encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone);
    const result = await api("/api/workouts?tz=" + timeZone);

    if (result.ok) {
      renderStats(result.data);
      renderActivity(result.data.recent);
    } else {
      renderStats(noActivity);
      renderActivity([]);
      showMessage(describeError(result, "Could not load your activity."));
    }
  }

  loadProfilePage();
}());