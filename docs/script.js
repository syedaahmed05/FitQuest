const fallbackStorage = {};

// Read one saved value from the browser.
function readSavedData(key, defaultValue) {
  let savedValue;

  try {
    savedValue = localStorage.getItem(key);
  } catch (error) {
    savedValue = fallbackStorage[key];
  }

  if (!savedValue) {
    return defaultValue;
  }

  try {
    return JSON.parse(savedValue);
  } catch (error) {
    return defaultValue;
  }
}

// Save one value in the browser.
function saveData(key, value) {
  const textValue = JSON.stringify(value);

  try {
    localStorage.setItem(key, textValue);
  } catch (error) {
    fallbackStorage[key] = textValue;
  }
}

// Show a short message at the bottom of the screen.
function showMessage(message) {
  const toast = document.querySelector("[data-toast]");

  if (!toast) {
    return;
  }

  toast.textContent = message;
  toast.classList.add("visible");

  window.clearTimeout(showMessage.timer);
  showMessage.timer = window.setTimeout(function () {
    toast.classList.remove("visible");
  }, 2800);
}

// Open and close the small-screen navigation menu.
const menuButton = document.querySelector("[data-menu-button]");
const siteNav = document.querySelector("#site-nav");

if (menuButton && siteNav) {
  menuButton.addEventListener("click", function () {
    const menuIsOpen = siteNav.classList.toggle("open");
    menuButton.setAttribute("aria-expanded", menuIsOpen);
    menuButton.querySelector(".sr-only").textContent = menuIsOpen
      ? "Close navigation"
      : "Open navigation";
  });
}

const sharedProfileInvite = new URLSearchParams(window.location.search).get("shared");
const sharedInviteNotice = document.querySelector("#shared-invite-notice");

if (sharedProfileInvite && sharedInviteNotice) {
  sharedInviteNotice.hidden = false;
}

// Sign-in and sign-up forms continue to an invited profile in the demo flow.
document.querySelectorAll(".demo-form").forEach(function (form) {
  form.addEventListener("submit", function (event) {
    event.preventDefault();
    if (sharedProfileInvite && form.hasAttribute("data-shared-auth")) {
      window.location.href = "profile.html?shared=" + encodeURIComponent(sharedProfileInvite);
      return;
    }
    showMessage("This is a demo. Your information was not sent or saved.");
    form.reset();
  });
});

// Show a demo message for buttons like "Forgot password?"
document.querySelectorAll("[data-toast-message]").forEach(function (button) {
  button.addEventListener("click", function () {
    showMessage(button.dataset.toastMessage);
  });
});

// Switch between the sign-in and create-account examples.
const authTabs = document.querySelectorAll("[data-auth-tab]");

authTabs.forEach(function (tab) {
  tab.addEventListener("click", function () {
    const selectedTab = tab.dataset.authTab;

    authTabs.forEach(function (otherTab) {
      const isSelected = otherTab === tab;
      otherTab.classList.toggle("active", isSelected);
      otherTab.setAttribute("aria-selected", isSelected);
    });

    document.querySelectorAll("[data-auth-panel]").forEach(function (panel) {
      panel.hidden = panel.dataset.authPanel !== selectedTab;
    });
  });
});

// Search the sample student list.
const friendSearch = document.querySelector("#friend-search");

if (friendSearch) {
  friendSearch.addEventListener("input", function () {
    const searchText = friendSearch.value.toLowerCase().trim();
    const people = document.querySelectorAll(".person-card");
    let matchingPeople = 0;

    people.forEach(function (person) {
      const nameMatches = person.textContent.toLowerCase().includes(searchText);
      person.hidden = !nameMatches;

      if (nameMatches) {
        matchingPeople += 1;
      }
    });

    document.querySelector("#no-people").hidden = matchingPeople > 0;
  });
}

// Connect or disconnect from one of the sample students.
const connectionButtons = document.querySelectorAll(".follow-button");

connectionButtons.forEach(function (button) {
  const personId = button.dataset.personId;
  const savedConnections = readSavedData("fitquest-connections", []);
  const isConnected = savedConnections.includes(personId);

  button.textContent = isConnected ? "✓ Connected" : "＋ Connect";
  button.classList.toggle("is-connected", isConnected);

  button.addEventListener("click", function () {
    const currentConnections = readSavedData("fitquest-connections", []);
    let updatedConnections;

    if (currentConnections.includes(personId)) {
      updatedConnections = currentConnections.filter(function (id) {
        return id !== personId;
      });
      showMessage("Connection removed from this browser.");
    } else {
      updatedConnections = currentConnections.concat(personId);
      showMessage("Connection saved in this browser.");
    }

    saveData("fitquest-connections", updatedConnections);

    const isNowConnected = updatedConnections.includes(personId);
    button.textContent = isNowConnected ? "✓ Connected" : "＋ Connect";
    button.classList.toggle("is-connected", isNowConnected);
  });
});

// Return a date as YYYY-MM-DD using the visitor's local time.
function getDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return year + "-" + month + "-" + day;
}

// ---------- Connection to the FitQuest backend ----------

// Send a request to the backend. Always returns { ok, status, data }.
// status 0 means the server could not be reached.
async function api(path, options) {
  const settings = Object.assign({ credentials: "same-origin", headers: {} }, options);

  if (settings.body !== undefined) {
    settings.headers["Content-Type"] = "application/json";
    settings.body = JSON.stringify(settings.body);
  }

  try {
    const response = await fetch(path, settings);
    let data = null;

    try {
      data = await response.json();
    } catch (error) {
      data = null;
    }

    return { ok: response.ok, status: response.status, data: data };
  } catch (error) {
    return { ok: false, status: 0, data: null };
  }
}

let currentUser = null;

// Turn a failed request into a message for the toast.
function describeError(result, fallback) {
  if (result.status === 0) {
    return "Can't reach the server. Is it running?";
  }
  return (result.data && result.data.error) || fallback;
}

// Ask the backend who is logged in (the browser sends the login cookie by itself).
async function loadCurrentUser() {
  const result = await api("/api/me");
  currentUser = result.ok ? result.data : null;
  return currentUser;
}

// The leaderboard page highlights "you" using the saved name, so keep it in sync.
function rememberUserForPages(user) {
  if (user) {
    const savedUser = readSavedData("fitquest-user", {});
    saveData("fitquest-user", Object.assign({}, savedUser, {
      name: user.display_name || user.username
    }));
    return;
  }

  try {
    localStorage.removeItem("fitquest-user");
  } catch (error) {
    delete fallbackStorage["fitquest-user"];
  }
}

// Change "Sign in" to "Sign out" when someone is logged in.
function updateNavigation() {
  const link = document.querySelector(".nav-signin");

  if (!link || !currentUser) {
    return;
  }

  link.textContent = "Sign out";
  link.addEventListener("click", async function (event) {
    event.preventDefault();
    await api("/api/auth/logout", { method: "POST" });
    rememberUserForPages(null);
    window.location.href = "account.html";
  });
}

// Sign-in and create-account forms on account.html.
function setupAuthForms() {
  const loginForm = document.querySelector("#login-form");
  const signupForm = document.querySelector("#signup-form");

  if (!loginForm || !signupForm) {
    return;
  }

  function finishLogin(user) {
    rememberUserForPages(user);
    window.location.href = sharedProfileInvite
      ? "profile.html?shared=" + encodeURIComponent(sharedProfileInvite)
      : "index.html";
  }

  loginForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    const button = loginForm.querySelector("button[type='submit']");
    button.disabled = true;

    const result = await api("/api/auth/login", {
      method: "POST",
      body: {
        email: document.querySelector("#login-email").value,
        password: document.querySelector("#login-password").value
      }
    });

    button.disabled = false;

    if (result.ok) {
      finishLogin(result.data);
    } else {
      showMessage(describeError(result, "Could not sign in."));
    }
  });

  signupForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    const button = signupForm.querySelector("button[type='submit']");
    button.disabled = true;

    const result = await api("/api/auth/signup", {
      method: "POST",
      body: {
        display_name: document.querySelector("#signup-name").value,
        username: document.querySelector("#signup-username").value,
        email: document.querySelector("#signup-email").value,
        password: document.querySelector("#signup-password").value
      }
    });

    button.disabled = false;

    if (result.ok) {
      finishLogin(result.data);
    } else {
      showMessage(describeError(result, "Could not create your account."));
    }
  });
}

// ---------- Dashboard on the home page ----------

// What the dashboard shows when nobody is logged in.
function emptyDashboard() {
  const daily = [];

  for (let daysAgo = 6; daysAgo >= 0; daysAgo -= 1) {
    const date = new Date();
    date.setDate(date.getDate() - daysAgo);
    daily.push({ day: getDateKey(date), minutes: 0, workouts: 0 });
  }

  return { streak: 0, week: { workouts: 0, minutes: 0 }, daily: daily, recent: [] };
}

// Fill in the stats, the seven-day chart, and the recent workout list.
function drawDashboard(data) {
  const chart = document.querySelector("#week-chart");

  if (!chart) {
    return;
  }

  document.querySelector("#workout-count").textContent = data.week.workouts;
  document.querySelector("#weekly-minutes").textContent = data.week.minutes;
  document.querySelector("#streak-count").textContent = data.streak;

  let largestDay = 1;
  data.daily.forEach(function (entry) {
    if (entry.minutes > largestDay) {
      largestDay = entry.minutes;
    }
  });

  chart.textContent = "";

  data.daily.forEach(function (entry) {
    const parts = entry.day.split("-");
    const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    const day = document.createElement("div");
    const amount = document.createElement("span");
    const barTrack = document.createElement("div");
    const bar = document.createElement("span");
    const label = document.createElement("span");

    day.className = "chart-day";
    amount.className = "chart-minutes";
    amount.textContent = entry.minutes + " min";

    barTrack.className = "bar-track";
    bar.className = "bar";
    bar.style.height = entry.minutes === 0
      ? "4px"
      : Math.max(10, (entry.minutes / largestDay) * 100) + "%";
    barTrack.appendChild(bar);

    label.textContent = date.toLocaleDateString(undefined, { weekday: "short" });
    day.setAttribute("aria-label", label.textContent + ": " + entry.minutes + " minutes");
    day.appendChild(amount);
    day.appendChild(barTrack);
    day.appendChild(label);
    chart.appendChild(day);
  });

  const activityList = document.querySelector("#activity-list");
  const emptyMessage = document.querySelector("#empty-workouts");
  const recentWorkouts = data.recent.slice(0, 5);

  activityList.textContent = "";
  emptyMessage.hidden = recentWorkouts.length > 0;

  recentWorkouts.forEach(function (workout) {
    const item = document.createElement("div");
    const activityName = document.createElement("span");
    const activityTime = document.createElement("small");

    item.className = "activity-item";
    activityName.textContent = workout.type;
    activityTime.textContent = workout.duration_min + " minutes";
    item.appendChild(activityName);
    item.appendChild(activityTime);
    activityList.appendChild(item);
  });
}

// Load the logged-in user's workouts from the backend and show them.
async function loadDashboard() {
  if (!document.querySelector("#week-chart")) {
    return;
  }

  const note = document.querySelector(".local-note");
  const emptyMessage = document.querySelector("#empty-workouts");

  if (!currentUser) {
    drawDashboard(emptyDashboard());
    emptyMessage.textContent = "Sign in to see your workouts.";
    if (note) {
      note.textContent = "Sign in to save your workouts.";
    }
    return;
  }

  emptyMessage.textContent = "Your workouts will appear here after you add one.";
  if (note) {
    note.textContent = "Your workouts are saved to your account.";
  }

  const timeZone = encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone);
  const result = await api("/api/workouts?tz=" + timeZone);

  if (!result.ok) {
    drawDashboard(emptyDashboard());
    showMessage(describeError(result, "Could not load your workouts."));
    return;
  }

  drawDashboard(result.data);
}

// ---------- Start-up ----------

const userReady = loadCurrentUser();

// Save the workout entered on the home page.
const workoutForm = document.querySelector("#workout-form");

if (workoutForm) {
  workoutForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    await userReady;

    if (!currentUser) {
      showMessage("Sign in to log a workout.");
      window.setTimeout(function () {
        window.location.href = "account.html";
      }, 1200);
      return;
    }

    const button = workoutForm.querySelector("button[type='submit']");
    button.disabled = true;

    const result = await api("/api/workouts", {
      method: "POST",
      body: {
        type: document.querySelector("#workout-type").value,
        duration_min: Number(document.querySelector("#workout-amount").value)
      }
    });

    button.disabled = false;

    if (!result.ok) {
      showMessage(describeError(result, "Could not save that workout."));
      return;
    }

    workoutForm.reset();
    showMessage("Workout saved. Nice work!");
    loadDashboard();
  });
}

setupAuthForms();

userReady.then(function () {
  if (currentUser) {
    rememberUserForPages(currentUser);
  }
  updateNavigation();
  loadDashboard();
});