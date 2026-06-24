/* -------------------------------------------------------------
 * AURA Dashboard - Core Application Engine
 * Tab navigation, dynamic charts, date filters, stats,
 * custom card toggles, and LocalStorage persistence.
 * ------------------------------------------------------------- */

// Global Application State
let state = {
  batches: [],
  trainees: [],
  attendance: {} // Format: { "YYYY-MM-DD": { "trainee-id": "present"|"absent", ... }, ... }
};

// Chart.js global instance
let trendChartInstance = null;

// Initialize Application
document.addEventListener("DOMContentLoaded", () => {
  initTheme();
  loadData();
  setupEventListeners();
  setDefaultDates();
  
  // Render default view (Dashboard)
  renderAll();
});

/* =============================================================
   THEME MANAGER
   ============================================================= */
function initTheme() {
  const themeCheckbox = document.getElementById("theme-checkbox");
  const savedTheme = localStorage.getItem("aura_theme") || "dark";
  
  if (savedTheme === "light") {
    document.body.classList.remove("dark-theme");
    document.body.classList.add("light-theme");
    themeCheckbox.checked = false;
  } else {
    document.body.classList.add("dark-theme");
    document.body.classList.remove("light-theme");
    themeCheckbox.checked = true;
  }

  themeCheckbox.addEventListener("change", () => {
    if (themeCheckbox.checked) {
      document.body.classList.add("dark-theme");
      document.body.classList.remove("light-theme");
      localStorage.setItem("aura_theme", "dark");
    } else {
      document.body.classList.remove("dark-theme");
      document.body.classList.add("light-theme");
      localStorage.setItem("aura_theme", "light");
    }
    showToast("Theme updated successfully", "info");
    // Redraw chart to update gridline/label colors
    renderTrendChart();
  });
}

/* =============================================================
   DATA ENGINE & PREPOPULATION
   ============================================================= */
function loadData() {
  const storedBatches = localStorage.getItem("aura_batches");
  const storedTrainees = localStorage.getItem("aura_trainees");
  const storedAttendance = localStorage.getItem("aura_attendance");

  if (storedBatches && storedTrainees && storedAttendance) {
    state.batches = JSON.parse(storedBatches);
    state.trainees = JSON.parse(storedTrainees);
    state.attendance = JSON.parse(storedAttendance);
  } else {
    // Generate fresh, comprehensive mock database
    prepopulateMockData();
  }
}

function saveState() {
  localStorage.setItem("aura_batches", JSON.stringify(state.batches));
  localStorage.setItem("aura_trainees", JSON.stringify(state.trainees));
  localStorage.setItem("aura_attendance", JSON.stringify(state.attendance));
}

// Generate past YYYY-MM-DD date strings
function getPastDates(daysCount) {
  const dates = [];
  for (let i = daysCount; i > 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    dates.push(d.toISOString().split('T')[0]);
  }
  return dates;
}

function prepopulateMockData() {
  // 1. Setup default Batches
  state.batches = [
    { id: "batch-1", name: "Batch Alpha - Web Development", trainer: "Jane Doe", schedule: "Mon, Wed, Fri - 09:00 AM" },
    { id: "batch-2", name: "Batch Beta - Data Science", trainer: "Dr. Alex Smith", schedule: "Tue, Thu, Sat - 11:30 AM" },
    { id: "batch-3", name: "Batch Gamma - UI/UX Design", trainer: "Sarah Jenkins", schedule: "Mon, Wed, Fri - 02:00 PM" }
  ];

  // 2. Setup default Trainees (5 per batch)
  state.trainees = [
    // Web Dev Trainees
    { id: "t-1", name: "Arthur Dent", email: "arthur@hitchhiker.gal", batchId: "batch-1", presentProbability: 0.85 },
    { id: "t-2", name: "Ford Prefect", email: "ford@hitchhiker.gal", batchId: "batch-1", presentProbability: 0.90 },
    { id: "t-3", name: "Trillian Astra", email: "trillian@hitchhiker.gal", batchId: "batch-1", presentProbability: 0.95 },
    { id: "t-4", name: "Tricia McMillan", email: "tricia@hitchhiker.gal", batchId: "batch-1", presentProbability: 0.80 },
    { id: "t-5", name: "Zaphod Beeblebrox", email: "zaphod@president.gal", batchId: "batch-1", presentProbability: 0.60 },

    // Data Science Trainees
    { id: "t-6", name: "Luke Skywalker", email: "luke@tatooine.force", batchId: "batch-2", presentProbability: 0.95 },
    { id: "t-7", name: "Leia Organa", email: "leia@alderaan.gov", batchId: "batch-2", presentProbability: 0.98 },
    { id: "t-8", name: "Han Solo", email: "han@millennium.falcon", batchId: "batch-2", presentProbability: 0.75 },
    { id: "t-9", name: "Chewbacca", email: "chewy@kashyyyk.wook", batchId: "batch-2", presentProbability: 0.92 },
    { id: "t-10", name: "Obi-Wan Kenobi", email: "ben@desert.dune", batchId: "batch-2", presentProbability: 0.97 },

    // UI/UX Trainees
    { id: "t-11", name: "Frodo Baggins", email: "frodo@shire.bagend", batchId: "batch-3", presentProbability: 0.90 },
    { id: "t-12", name: "Samwise Gamgee", email: "sam@shire.garden", batchId: "batch-3", presentProbability: 0.99 },
    { id: "t-13", name: "Merry Brandybuck", email: "merry@shire.buck", batchId: "batch-3", presentProbability: 0.85 },
    { id: "t-14", name: "Pippin Took", email: "pippin@shire.took", batchId: "batch-3", presentProbability: 0.70 },
    { id: "t-15", name: "Gandalf Grey", email: "gandalf@istari.staff", batchId: "batch-3", presentProbability: 0.95 }
  ];

  // 3. Prepopulate past 7 days of attendance
  const pastDates = getPastDates(7);
  state.attendance = {};

  pastDates.forEach(dateStr => {
    state.attendance[dateStr] = {};
    
    // Each batch runs on specific days of the week, but for clean dashboard statistics, 
    // we'll log logs for running batches:
    // Batch 1 runs MWF, Batch 2 runs TTS, Batch 3 runs MWF.
    const dateObj = new Date(dateStr + "T00:00:00");
    const dayOfWeek = dateObj.getDay(); // 0 = Sunday, 1 = Monday, etc.

    state.trainees.forEach(t => {
      let shouldLog = false;
      if (t.batchId === "batch-1" && [1, 3, 5].includes(dayOfWeek)) shouldLog = true;
      else if (t.batchId === "batch-2" && [2, 4, 6].includes(dayOfWeek)) shouldLog = true;
      else if (t.batchId === "batch-3" && [1, 3, 5].includes(dayOfWeek)) shouldLog = true;

      // Ensure Sunday has no logs, and log at least some records for active days
      if (shouldLog) {
        const rand = Math.random();
        state.attendance[dateStr][t.id] = rand <= t.presentProbability ? "present" : "absent";
      }
    });
  });

  saveState();
}

/* =============================================================
   DOM EVENTS & INTERFACE CONTROL
   ============================================================= */
function setupEventListeners() {
  // Tab Switch logic
  const navItems = document.querySelectorAll(".nav-item");
  const tabPanels = document.querySelectorAll(".tab-panel");
  const headerTitle = document.getElementById("header-title");

  navItems.forEach(item => {
    item.addEventListener("click", () => {
      // Deactivate current active tab
      navItems.forEach(nav => nav.classList.remove("active"));
      tabPanels.forEach(panel => panel.classList.remove("active"));

      // Set new active tab
      item.classList.add("active");
      const targetTab = item.getAttribute("data-tab");
      document.getElementById(`tab-${targetTab}`).classList.add("active");

      // Update Top Header Title
      const tabNames = {
        "dashboard": "Dashboard Overview",
        "mark-attendance": "Mark Session Attendance",
        "batch-logs": "Attendance Analysis Logs",
        "admin": "System Administration"
      };
      headerTitle.textContent = tabNames[targetTab] || "Overview";

      // Tab specific re-renders
      if (targetTab === "dashboard") {
        renderDashboard();
      } else if (targetTab === "mark-attendance") {
        renderMarkAttendance();
      } else if (targetTab === "batch-logs") {
        renderBatchLogs();
      } else if (targetTab === "admin") {
        renderAdminPanel();
      }
    });
  });

  // Mark Attendance view listeners
  document.getElementById("mark-batch-select").addEventListener("change", renderMarkAttendanceRoster);
  document.getElementById("mark-date-input").addEventListener("change", renderMarkAttendanceRoster);
  
  document.getElementById("btn-mark-all-present").addEventListener("click", () => bulkMarkRoster("present"));
  document.getElementById("btn-mark-all-absent").addEventListener("click", () => bulkMarkRoster("absent"));
  document.getElementById("btn-save-attendance").addEventListener("click", saveDailyAttendance);

  // Filters View Listeners
  document.getElementById("filter-batch-select").addEventListener("change", renderBatchLogs);
  document.getElementById("filter-start-date").addEventListener("change", renderBatchLogs);
  document.getElementById("filter-end-date").addEventListener("change", renderBatchLogs);
  document.getElementById("search-student-input").addEventListener("input", renderBatchLogs);
  document.getElementById("btn-clear-filters").addEventListener("click", clearFilters);

  // Admin Forms
  document.getElementById("form-create-batch").addEventListener("submit", handleCreateBatchSubmit);
  document.getElementById("form-add-trainee").addEventListener("submit", handleAddTraineeSubmit);
}

function setDefaultDates() {
  const todayStr = new Date().toISOString().split('T')[0];
  
  // Set date picker defaults
  document.getElementById("mark-date-input").value = todayStr;
  document.getElementById("mark-date-input").max = todayStr; // Can't mark future attendance
  
  // For logs filter, start date = 14 days ago, end date = today
  const startD = new Date();
  startD.setDate(startD.getDate() - 14);
  document.getElementById("filter-start-date").value = startD.toISOString().split('T')[0];
  document.getElementById("filter-end-date").value = todayStr;
  
  // Update UI clock representation
  const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
  document.getElementById("header-date").textContent = new Date().toLocaleDateString('en-US', options);
}

function clearFilters() {
  setDefaultDates();
  document.getElementById("filter-batch-select").value = "all";
  document.getElementById("search-student-input").value = "";
  renderBatchLogs();
  showToast("Filters reset successfully", "info");
}

/* =============================================================
   RENDERING ROUTINES
   ============================================================= */
function renderAll() {
  // Populates dropdown elements across different panels
  populateBatchDropdowns();
  
  // Renders the current tab
  const activeTab = document.querySelector(".nav-item.active").getAttribute("data-tab");
  if (activeTab === "dashboard") renderDashboard();
  else if (activeTab === "mark-attendance") renderMarkAttendance();
  else if (activeTab === "batch-logs") renderBatchLogs();
  else if (activeTab === "admin") renderAdminPanel();
}

function populateBatchDropdowns() {
  const markSelect = document.getElementById("mark-batch-select");
  const filterSelect = document.getElementById("filter-batch-select");
  const adminSelect = document.getElementById("new-trainee-batch");

  // Keep 'All' in the logs filter select
  const currentFilterVal = filterSelect.value;
  filterSelect.innerHTML = '<option value="all">All Batches</option>';
  
  markSelect.innerHTML = '';
  adminSelect.innerHTML = '';

  state.batches.forEach(b => {
    // Add to Mark dropdown
    const optMark = document.createElement("option");
    optMark.value = b.id;
    optMark.textContent = b.name;
    markSelect.appendChild(optMark);

    // Add to Filter dropdown
    const optFilter = document.createElement("option");
    optFilter.value = b.id;
    optFilter.textContent = b.name;
    filterSelect.appendChild(optFilter);

    // Add to Admin Add Student dropdown
    const optAdmin = document.createElement("option");
    optAdmin.value = b.id;
    optAdmin.textContent = b.name;
    adminSelect.appendChild(optAdmin);
  });

  // Restore filter selection if it existed, otherwise default to all
  if (currentFilterVal) {
    filterSelect.value = currentFilterVal;
  }
}

/* =============================================================
   TAB: DASHBOARD
   ============================================================= */
function renderDashboard() {
  // 1. Calculate General Statistics
  const totalBatches = state.batches.length;
  const totalTrainees = state.trainees.length;
  
  let totalPresentCount = 0;
  let totalLogsCount = 0;
  const loggedDates = Object.keys(state.attendance);
  const totalSessions = loggedDates.length;

  loggedDates.forEach(date => {
    const dailyRecords = state.attendance[date];
    Object.keys(dailyRecords).forEach(tId => {
      // Check if student exists in current data
      if (state.trainees.some(t => t.id === tId)) {
        totalLogsCount++;
        if (dailyRecords[tId] === "present") {
          totalPresentCount++;
        }
      }
    });
  });

  const avgAttendance = totalLogsCount > 0 ? Math.round((totalPresentCount / totalLogsCount) * 100) : 0;

  // 2. Update Counter UI elements
  document.getElementById("stat-total-batches").textContent = totalBatches;
  document.getElementById("stat-total-trainees").textContent = totalTrainees;
  document.getElementById("stat-avg-attendance").textContent = `${avgAttendance}%`;
  document.getElementById("stat-sessions-logged").textContent = totalSessions;

  // Style rate status card based on percentage performance
  const rateTrend = document.getElementById("stat-rate-trend");
  const rateIcon = document.getElementById("stat-rate-icon");
  if (avgAttendance >= 75) {
    rateTrend.innerHTML = '<i class="fa-solid fa-arrow-trend-up"></i> Healthy Rate';
    rateTrend.className = "meta-trend text-success";
    rateIcon.className = "stat-icon icon-emerald";
  } else if (avgAttendance >= 50) {
    rateTrend.innerHTML = '<i class="fa-solid fa-circle-exclamation"></i> Moderate Rate';
    rateTrend.className = "meta-trend text-neutral";
    rateIcon.className = "stat-icon icon-orange";
  } else {
    rateTrend.innerHTML = '<i class="fa-solid fa-arrow-trend-down"></i> Needs Review';
    rateTrend.className = "meta-trend text-danger";
    rateIcon.className = "stat-icon icon-rose";
  }

  // 3. Render Trend Chart & Leaderboard
  renderTrendChart();
  renderLeaderboard();
}

function renderTrendChart() {
  const ctx = document.getElementById('attendanceTrendChart').getContext('2d');
  
  // Destroy old instance if it exists to avoid rendering bugs on tab swap
  if (trendChartInstance) {
    trendChartInstance.destroy();
  }

  // Retrieve past 7 active calendar dates sorted chronologically
  const activeDates = Object.keys(state.attendance)
    .sort((a, b) => new Date(a) - new Date(b))
    .slice(-7); // take last 7

  if (activeDates.length === 0) {
    // Render empty status placeholder if no logs
    return;
  }

  const chartLabels = activeDates.map(dateStr => {
    // Format YYYY-MM-DD to "Jun 24"
    const date = new Date(dateStr + "T00:00:00");
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  });

  const chartData = activeDates.map(dateStr => {
    const dailyRecords = state.attendance[dateStr];
    let total = 0;
    let present = 0;
    
    Object.keys(dailyRecords).forEach(tId => {
      if (state.trainees.some(t => t.id === tId)) {
        total++;
        if (dailyRecords[tId] === "present") present++;
      }
    });

    return total > 0 ? Math.round((present / total) * 100) : 0;
  });

  // Check current theme colors for Chart configuration styling
  const isDark = document.body.classList.contains("dark-theme");
  const gridColor = isDark ? "rgba(255, 255, 255, 0.06)" : "rgba(0, 0, 0, 0.06)";
  const labelColor = isDark ? "#9ca3af" : "#4b5563";

  // Create neon gradient glow
  const gradient = ctx.createLinearGradient(0, 0, 0, 300);
  gradient.addColorStop(0, 'rgba(99, 102, 241, 0.4)');
  gradient.addColorStop(1, 'rgba(99, 102, 241, 0.0)');

  trendChartInstance = new Chart(ctx, {
    type: 'line',
    data: {
      labels: chartLabels,
      datasets: [{
        label: 'Attendance Rate',
        data: chartData,
        borderColor: '#6366f1',
        borderWidth: 3,
        pointBackgroundColor: '#06b6d4',
        pointBorderColor: '#fff',
        pointBorderWidth: 2,
        pointRadius: 5,
        pointHoverRadius: 7,
        backgroundColor: gradient,
        fill: true,
        tension: 0.4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: isDark ? '#0f172a' : '#ffffff',
          titleColor: isDark ? '#f8fafc' : '#0f172a',
          bodyColor: isDark ? '#94a3b8' : '#334155',
          borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)',
          borderWidth: 1,
          padding: 12,
          displayColors: false,
          callbacks: {
            label: function(context) {
              return ` Attendance: ${context.parsed.y}%`;
            }
          }
        }
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { color: labelColor, font: { family: 'Outfit', size: 12 } }
        },
        y: {
          min: 0,
          max: 100,
          grid: { color: gridColor },
          ticks: {
            color: labelColor,
            font: { family: 'Outfit', size: 12 },
            callback: value => `${value}%`
          }
        }
      }
    }
  });
}

function renderLeaderboard() {
  const container = document.getElementById("batch-leaderboard");
  container.innerHTML = "";

  // 1. Calculate attendance percentage per batch
  const batchPerformance = state.batches.map(batch => {
    let presentCount = 0;
    let totalCount = 0;
    
    // Find all trainees belonging to this batch
    const batchTraineeIds = state.trainees
      .filter(t => t.batchId === batch.id)
      .map(t => t.id);

    Object.keys(state.attendance).forEach(date => {
      const dailyRecords = state.attendance[date];
      batchTraineeIds.forEach(tId => {
        if (dailyRecords[tId]) {
          totalCount++;
          if (dailyRecords[tId] === "present") presentCount++;
        }
      });
    });

    const percentage = totalCount > 0 ? Math.round((presentCount / totalCount) * 100) : 0;
    return {
      ...batch,
      percentage: percentage,
      totalSessionsLog: totalCount / (batchTraineeIds.length || 1)
    };
  });

  // Sort batches by attendance rate descending
  batchPerformance.sort((a, b) => b.percentage - a.percentage);

  // 2. Render to leaderboard list
  batchPerformance.forEach((batch, index) => {
    const rank = index + 1;
    const item = document.createElement("div");
    item.className = "leaderboard-item";
    
    let colorClass = "text-success";
    let fillStyle = "background: var(--color-success-gradient)";
    
    if (batch.percentage < 50) {
      colorClass = "text-danger";
      fillStyle = "background: var(--color-danger-gradient)";
    } else if (batch.percentage < 75) {
      colorClass = "text-warning";
      fillStyle = "background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%)";
    }

    item.innerHTML = `
      <div class="leaderboard-rank rank-${rank}">${rank}</div>
      <div class="leaderboard-info">
        <span class="leaderboard-name">${batch.name}</span>
        <span class="leaderboard-trainer"><i class="fa-solid fa-chalkboard-user"></i> ${batch.trainer}</span>
      </div>
      <div class="leaderboard-score">
        <span class="score-pct ${colorClass}">${batch.percentage}%</span>
        <div class="score-meter">
          <div class="score-fill" style="width: ${batch.percentage}%; ${fillStyle}"></div>
        </div>
      </div>
    `;
    container.appendChild(item);
  });
}

/* =============================================================
   TAB: MARK ATTENDANCE
   ============================================================= */
function renderMarkAttendance() {
  // If there are batches, select the first one by default if not set
  const markSelect = document.getElementById("mark-batch-select");
  if (state.batches.length > 0 && !markSelect.value) {
    markSelect.value = state.batches[0].id;
  }
  
  renderMarkAttendanceRoster();
}

function renderMarkAttendanceRoster() {
  const batchId = document.getElementById("mark-batch-select").value;
  const dateStr = document.getElementById("mark-date-input").value;
  const gridContainer = document.getElementById("attendance-roster-grid");
  const rosterCount = document.getElementById("mark-roster-count");
  const saveStatusMsg = document.getElementById("save-status-msg");
  
  gridContainer.innerHTML = "";
  saveStatusMsg.textContent = "";

  if (!batchId) {
    gridContainer.innerHTML = '<p class="status-text-muted">No batch selected. Go to System Management tab to create one.</p>';
    rosterCount.textContent = "0 Trainees";
    return;
  }

  // Filter students in current batch
  const batchTrainees = state.trainees.filter(t => t.batchId === batchId);
  rosterCount.textContent = `${batchTrainees.length} Trainees Registered`;

  if (batchTrainees.length === 0) {
    gridContainer.innerHTML = `
      <div class="no-records-wrapper text-center">
        <i class="fa-solid fa-users-slash text-muted" style="font-size: 32px;"></i>
        <p class="status-text-muted" style="margin-top: 10px;">This batch currently has no trainees. Enroll students in the System Management tab.</p>
      </div>`;
    return;
  }

  // Check if attendance record already exists for this date and batch
  const dateRecords = state.attendance[dateStr] || {};
  let isEditMode = false;
  
  batchTrainees.forEach(t => {
    if (dateRecords[t.id]) {
      isEditMode = true;
    }
  });

  if (isEditMode) {
    saveStatusMsg.innerHTML = '<i class="fa-solid fa-pen-to-square"></i> Editing previously saved log';
    saveStatusMsg.className = "save-status-msg text-warning";
  } else {
    saveStatusMsg.innerHTML = '<i class="fa-solid fa-plus-circle"></i> Creating fresh daily log';
    saveStatusMsg.className = "save-status-msg text-neutral";
  }

  // 2. Render cards
  batchTrainees.forEach(t => {
    // Current status choice: default to present if no history exists for this date
    const currentStatus = dateRecords[t.id] || "present";
    
    // Trainee card container
    const card = document.createElement("div");
    card.className = `roster-card ${currentStatus}-selected`;
    card.id = `card-${t.id}`;
    card.setAttribute("data-trainee-id", t.id);
    card.setAttribute("data-status", currentStatus);

    // Initial avatar letters
    const initials = t.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();

    card.innerHTML = `
      <div class="roster-card-main">
        <div class="card-avatar">${initials}</div>
        <div class="card-details">
          <span class="card-name">${t.name}</span>
          <span class="card-email">${t.email}</span>
        </div>
      </div>
      <div class="attendance-toggle-split">
        <div class="toggle-option present-btn" onclick="setCardStatus('${t.id}', 'present')">
          <i class="fa-solid fa-check"></i> Present
        </div>
        <div class="toggle-option absent-btn" onclick="setCardStatus('${t.id}', 'absent')">
          <i class="fa-solid fa-xmark"></i> Absent
        </div>
      </div>
    `;

    gridContainer.appendChild(card);
  });
}

// Global click dispatcher for dynamic trainee cards
window.setCardStatus = function(traineeId, status) {
  const card = document.getElementById(`card-${traineeId}`);
  if (!card) return;

  // Toggle active class and dataset value
  card.className = `roster-card ${status}-selected`;
  card.setAttribute("data-status", status);
};

function bulkMarkRoster(status) {
  const cards = document.querySelectorAll(".roster-card");
  if (cards.length === 0) return;

  cards.forEach(card => {
    const tId = card.getAttribute("data-trainee-id");
    window.setCardStatus(tId, status);
  });
  
  showToast(`All trainees set to ${status.toUpperCase()}`, "info");
}

function saveDailyAttendance() {
  const batchId = document.getElementById("mark-batch-select").value;
  const dateStr = document.getElementById("mark-date-input").value;
  const cards = document.querySelectorAll(".roster-card");

  if (!batchId || !dateStr) {
    showToast("Invalid batch or date selected", "error");
    return;
  }

  if (cards.length === 0) {
    showToast("No trainee records to save", "error");
    return;
  }

  // Initialize date object in state if not existing
  if (!state.attendance[dateStr]) {
    state.attendance[dateStr] = {};
  }

  // Iterate card statuses and write to state
  cards.forEach(card => {
    const tId = card.getAttribute("data-trainee-id");
    const status = card.getAttribute("data-status");
    state.attendance[dateStr][tId] = status;
  });

  saveState();
  showToast(`Attendance logs saved successfully for ${dateStr}`, "success");
  
  // Re-run status update
  renderMarkAttendanceRoster();
}

/* =============================================================
   TAB: ATTENDANCE LOGS & HISTORICAL SPARK RATINGS
   ============================================================= */
function renderBatchLogs() {
  const filterBatchId = document.getElementById("filter-batch-select").value;
  const startDateStr = document.getElementById("filter-start-date").value;
  const endDateStr = document.getElementById("filter-end-date").value;
  const searchTerm = document.getElementById("search-student-input").value.toLowerCase();
  
  const tableBody = document.getElementById("logs-table-body");
  tableBody.innerHTML = "";

  // 1. Gather all calendar days in range which have recorded logs
  const allLoggedDatesInRange = Object.keys(state.attendance)
    .filter(date => {
      const inStart = !startDateStr || date >= startDateStr;
      const inEnd = !endDateStr || date <= endDateStr;
      return inStart && inEnd;
    })
    .sort((a, b) => new Date(b) - new Date(a)); // sorted newest first

  // 2. Filter students matching batch selector and search input
  const filteredTrainees = state.trainees.filter(t => {
    const matchesBatch = filterBatchId === "all" || t.batchId === filterBatchId;
    const matchesSearch = t.name.toLowerCase().includes(searchTerm) || t.email.toLowerCase().includes(searchTerm);
    return matchesBatch && matchesSearch;
  });

  if (filteredTrainees.length === 0) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="5" class="text-center text-muted" style="padding: 30px;">
          <i class="fa-solid fa-magnifying-glass-minus" style="font-size: 24px; margin-bottom: 8px; display: block;"></i>
          No trainee records match the selected filters.
        </td>
      </tr>`;
    return;
  }

  // 3. Render student row performance values
  filteredTrainees.forEach(t => {
    // Find the student's batch details
    const traineeBatch = state.batches.find(b => b.id === t.batchId);
    const batchName = traineeBatch ? traineeBatch.name.split(' - ')[0] : 'Unknown';

    // Calculate metrics for this specific trainee in the selected dates range
    let sessionsCount = 0;
    let presentCount = 0;
    
    // Build history tracking for the last 7 sessions that were log-tracked for this student
    const historyDots = [];
    
    // Search active dates in descending chronological order
    allLoggedDatesInRange.forEach(dateStr => {
      const dailyRecords = state.attendance[dateStr];
      
      // If we recorded logs for this student on this day
      if (dailyRecords && dailyRecords[t.id]) {
        sessionsCount++;
        const status = dailyRecords[t.id];
        
        if (status === "present") presentCount++;

        // Add to history dots list (limit display to the last 7 records)
        if (historyDots.length < 7) {
          const dateObj = new Date(dateStr + "T00:00:00");
          const dateFormatted = dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
          historyDots.push({
            status: status,
            tooltip: `${status.charAt(0).toUpperCase() + status.slice(1)}: ${dateFormatted}`
          });
        }
      }
    });

    const percentage = sessionsCount > 0 ? Math.round((presentCount / sessionsCount) * 100) : 0;
    
    // Choose status meter colors
    let pctColorClass = "text-success";
    let progressBg = "var(--color-success)";
    if (percentage < 50) {
      pctColorClass = "text-danger";
      progressBg = "var(--color-danger)";
    } else if (percentage < 75) {
      pctColorClass = "text-warning";
      progressBg = "#f59e0b";
    }

    // Avatar initials
    const initials = t.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();

    // Assemble spark dots HTML
    let sparkHtml = "";
    // If no sessions logged in range
    if (historyDots.length === 0) {
      sparkHtml = '<span class="status-text-muted">No sessions logged</span>';
    } else {
      historyDots.forEach(dot => {
        sparkHtml += `<span class="spark-dot ${dot.status}" data-tooltip="${dot.tooltip}"></span>`;
      });
      // Pad empty dots if less than 7 days, to maintain table alignments
      for (let i = historyDots.length; i < 7; i++) {
        sparkHtml += `<span class="spark-dot empty" data-tooltip="No session logged"></span>`;
      }
    }

    const row = document.createElement("tr");
    row.innerHTML = `
      <td>
        <div class="trainee-profile-cell">
          <div class="profile-avatar">${initials}</div>
          <div class="profile-text">
            <span class="profile-name-bold">${t.name}</span>
            <span class="profile-email-sub">${t.email}</span>
          </div>
        </div>
      </td>
      <td>
        <span class="badge badge-accent">${batchName}</span>
      </td>
      <td>
        <div class="table-progress-wrapper">
          <span class="table-pct-num ${pctColorClass}">${percentage}%</span>
          <div class="table-progress-bar">
            <div class="table-progress-fill" style="width: ${percentage}%; background-color: ${progressBg}"></div>
          </div>
        </div>
      </td>
      <td>
        <span class="logged-sessions-badge"><i class="fa-solid fa-chalkboard-user"></i> ${presentCount}/${sessionsCount} Sessions</span>
      </td>
      <td>
        <div class="spark-history">
          ${sparkHtml}
        </div>
      </td>
    `;
    tableBody.appendChild(row);
  });
}

/* =============================================================
   TAB: SYSTEM ADMINISTRATION
   ============================================================= */
function renderAdminPanel() {
  const container = document.getElementById("admin-batches-list");
  container.innerHTML = "";

  if (state.batches.length === 0) {
    container.innerHTML = '<p class="status-text-muted">No batches currently stored in active state memory.</p>';
    return;
  }

  state.batches.forEach(b => {
    const studentCount = state.trainees.filter(t => t.batchId === b.id).length;
    
    // Calculate sessions logged count for this batch
    let logsCount = 0;
    Object.keys(state.attendance).forEach(date => {
      const dailyRecords = state.attendance[date];
      // Check if any student in this batch was marked on this date
      const hasRecord = state.trainees
        .filter(t => t.batchId === b.id)
        .some(t => dailyRecords[t.id]);
      if (hasRecord) logsCount++;
    });

    const card = document.createElement("div");
    card.className = "admin-batch-card glass-panel";
    card.innerHTML = `
      <div class="admin-batch-header">
        <span class="admin-batch-title">${b.name}</span>
        <button class="btn btn-secondary btn-icon-only text-danger" onclick="deleteBatch('${b.id}')" title="Delete Batch">
          <i class="fa-solid fa-trash-can"></i>
        </button>
      </div>
      <div class="admin-batch-meta">
        <span><i class="fa-solid fa-chalkboard-user"></i> Trainer: ${b.trainer}</span>
        <span><i class="fa-solid fa-clock"></i> Schedule: ${b.schedule}</span>
      </div>
      <div class="admin-batch-stats">
        <span><i class="fa-solid fa-users"></i> ${studentCount} Trainees</span>
        <span><i class="fa-solid fa-calendar-check"></i> ${logsCount} Sessions Logged</span>
      </div>
    `;
    container.appendChild(card);
  });
}

function handleCreateBatchSubmit(e) {
  e.preventDefault();
  
  const nameInput = document.getElementById("new-batch-name");
  const trainerInput = document.getElementById("new-batch-trainer");
  const scheduleInput = document.getElementById("new-batch-schedule");

  const newId = `batch-${Date.now()}`;
  const newBatch = {
    id: newId,
    name: nameInput.value,
    trainer: trainerInput.value,
    schedule: scheduleInput.value
  };

  state.batches.push(newBatch);
  saveState();
  
  // Reset fields
  nameInput.value = "";
  trainerInput.value = "";
  scheduleInput.value = "";

  showToast("New Batch initialized successfully", "success");
  populateBatchDropdowns();
  renderAdminPanel();
}

function handleAddTraineeSubmit(e) {
  e.preventDefault();
  
  const nameInput = document.getElementById("new-trainee-name");
  const emailInput = document.getElementById("new-trainee-email");
  const batchSelect = document.getElementById("new-trainee-batch");

  const newId = `t-${Date.now()}`;
  const newTrainee = {
    id: newId,
    name: nameInput.value,
    email: emailInput.value,
    batchId: batchSelect.value,
    presentProbability: 0.85 // default attendance chance
  };

  state.trainees.push(newTrainee);
  saveState();

  // Reset fields
  nameInput.value = "";
  emailInput.value = "";
  
  showToast(`${newTrainee.name} enrolled in the system`, "success");
  renderAdminPanel();
}

window.deleteBatch = function(batchId) {
  const batch = state.batches.find(b => b.id === batchId);
  if (!batch) return;

  if (confirm(`Are you sure you want to delete "${batch.name}"? This will delete all enrolled trainees and their corresponding attendance logs.`)) {
    // 1. Remove Trainees
    const deletedTraineeIds = state.trainees
      .filter(t => t.batchId === batchId)
      .map(t => t.id);
    
    state.trainees = state.trainees.filter(t => t.batchId !== batchId);

    // 2. Remove logs associated with these trainees
    Object.keys(state.attendance).forEach(date => {
      deletedTraineeIds.forEach(tId => {
        if (state.attendance[date][tId]) {
          delete state.attendance[date][tId];
        }
      });
      // Cleanup dates with no records left
      if (Object.keys(state.attendance[date]).length === 0) {
        delete state.attendance[date];
      }
    });

    // 3. Remove Batch
    state.batches = state.batches.filter(b => b.id !== batchId);

    saveState();
    showToast(`Batch "${batch.name}" deleted`, "error");
    
    populateBatchDropdowns();
    renderAdminPanel();
  }
};

/* =============================================================
   FLOATING NOTIFICATIONS TOAST SYSTEM
   ============================================================= */
function showToast(message, type = "success") {
  const container = document.getElementById("toast-container");
  
  const toast = document.createElement("div");
  toast.className = `toast toast-${type}`;
  
  let iconHtml = '<i class="fa-solid fa-circle-check toast-icon"></i>';
  if (type === "error") {
    iconHtml = '<i class="fa-solid fa-circle-xmark toast-icon"></i>';
  } else if (type === "info") {
    iconHtml = '<i class="fa-solid fa-circle-info toast-icon"></i>';
  }

  toast.innerHTML = `
    ${iconHtml}
    <span class="toast-message">${message}</span>
  `;

  container.appendChild(toast);

  // Auto trigger animate removing after 3 seconds
  setTimeout(() => {
    toast.classList.add("removing");
    toast.addEventListener("animationend", () => {
      toast.remove();
    });
  }, 3000);
}
