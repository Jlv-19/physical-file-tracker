
// ==========================================
// PUBLIC STAFF TRACKING PAGE
// ==========================================

let staffApplications = [];
let activeStaffFilter = "All";

function staffDateTime(value) {
  if (!value) return "-";

  return new Date(value).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short"
  });
}

// Load staff data through secure Edge Function
async function loadStaffTracking(token) {
  const page = document.getElementById("staffPage");

  page.hidden = false;

  document.getElementById("staffError").textContent =
    "Loading your applications...";

  const { data, error } = await supabaseClient.functions.invoke(
    "staff-tracking",
    {
      body: { token }
    }
  );

  if (error || !data || data.error) {
    document.getElementById("staffError").textContent =
      data?.error || error?.message || "Unable to verify tracking link.";

    return;
  }

  staffApplications = data.applications || [];

  document.getElementById("staffWelcome").textContent =
    "Welcome, " + data.staff;

  document.getElementById("staffTotal").textContent =
    data.total;

  document.getElementById("staffPending").textContent =
    data.pending;

  document.getElementById("staffReturned").textContent =
    data.returned;

  document.getElementById("staffError").textContent = "";

  renderStaffApplications();
}

// Filter applications
function filterStaffFiles(filter) {
  activeStaffFilter = filter;
  renderStaffApplications();
}

// Display applications
function renderStaffApplications() {
  const list = document.getElementById("staffApplicationList");

  const filtered = staffApplications.filter(file =>
    activeStaffFilter === "All" ||
    file.status === activeStaffFilter
  );

  list.innerHTML = filtered.map(file => `
    <div class="record">

      <b>${escapeHTML(file.application_ref)}</b>

      <p>Society: ${escapeHTML(file.society_name)}</p>

      <p>Application: ${escapeHTML(file.application_type)}</p>

      <p>Received: ${staffDateTime(file.received_at)}</p>

      ${file.returned_at
        ? `<p>Returned: ${staffDateTime(file.returned_at)}</p>`
        : ""}

      <p class="${file.status === "Pending" ? "pending" : "returned"}">
        ${escapeHTML(file.status)}
      </p>

    </div>
  `).join("") || "<p>No applications in this category.</p>";
}
