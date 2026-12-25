
// ==========================================
// PHYSICAL FILE TRACKER - SUPABASE VERSION
// ==========================================

let files = [];

// Format database timestamps
function dateTime(value) {
  if (!value) return "-";

  return new Date(value).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short"
  });
}

// Escape HTML
function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

// WhatsApp sharing
function openWhatsApp(phone, message) {
  const url =
    "https://wa.me/" + phone +
    "?text=" + encodeURIComponent(message);

  window.open(url, "_blank", "noopener,noreferrer");
}

// Navigation
function showPage(page) {
  document.querySelectorAll("#appShell .page").forEach(p => {
    p.classList.add("hidden");
  });

  document.getElementById(page).classList.remove("hidden");

  if (page === "dashboard" || page === "records") {
    loadApplications();
  }
}

// ==========================================
// LOAD APPLICATIONS FROM SUPABASE
// ==========================================

async function loadApplications() {
  const { data, error } = await supabaseClient
    .from("applications")
    .select(`
      *,
      staff (
        name,
        phone
      )
    `)
    .order("received_at", { ascending: false });

  if (error) {
    console.error("Loading error:", error.message);
    alert("Unable to load applications: " + error.message);
    return;
  }

  files = data || [];

  updateDashboard();
  renderRecords();
}

// ==========================================
// DASHBOARD
// ==========================================

function updateDashboard() {
  document.getElementById("total").textContent =
    files.length;

  document.getElementById("pending").textContent =
    files.filter(f => f.status === "Pending").length;

  document.getElementById("returned").textContent =
    files.filter(f => f.status === "Returned").length;

  document.getElementById("recent").innerHTML =
    files.slice(0, 5).map(f => `
      <div class="record">
        <b>${escapeHTML(f.application_ref)}</b>
        <p>${escapeHTML(f.staff?.name)}</p>
        <p>${escapeHTML(f.society_name)}</p>
        <span class="${f.status === "Pending" ? "pending" : "returned"}">
          ${escapeHTML(f.status)}
        </span>
      </div>
    `).join("") || "<p>No applications received yet.</p>";
}

// ==========================================
// RECEIVE NEW APPLICATION
// ==========================================

document.getElementById("fileForm").addEventListener(
  "submit",
  async function(e) {
    e.preventDefault();

    const submitButton = this.querySelector(
      'button[type="submit"]'
    );

    submitButton.disabled = true;
    submitButton.textContent = "Saving...";

    try {
      const staffName =
        document.getElementById("staff").value.trim();

      const phone =
        document.getElementById("phone").value.trim();

      const society =
        document.getElementById("society").value.trim();

      const type =
        document.getElementById("type").value.trim();

      const remarks =
        document.getElementById("remarks").value.trim();

      if (!/^\d{10,15}$/.test(phone)) {
        throw new Error(
          "Enter WhatsApp number with country code, digits only."
        );
      }

      // Find existing staff by phone
      let { data: staffMember, error: staffError } =
        await supabaseClient
          .from("staff")
          .select("id")
          .eq("phone", phone)
          .maybeSingle();

      if (staffError) throw staffError;

      // Create staff if not already registered
      if (!staffMember) {
        const { data: newStaff, error: insertError } =
          await supabaseClient
            .from("staff")
            .insert({
              name: staffName,
              phone: phone
            })
            .select("id")
            .single();

        if (insertError) throw insertError;

        staffMember = newStaff;
      }

      // Save application and movement history
      const { data: application, error } =
        await supabaseClient.rpc("receive_application", {
          p_staff_id: staffMember.id,
          p_society_name: society,
          p_application_type: type,
          p_remarks: remarks || null
        });

      if (error) throw error;

      // RPC returns the inserted application
      const savedFile = Array.isArray(application)
        ? application[0]
        : application;

      if (!savedFile) {
        throw new Error("Application was not returned by the database.");
      }

      const message =
`APPLICATION RECEIPT

Reference: ${savedFile.application_ref}
Staff: ${staffName}
Society: ${savedFile.society_name}
Application: ${savedFile.application_type}
Received: ${dateTime(savedFile.received_at)}

Status: RECEIVED

This is to acknowledge receipt of the physical application.`;

      this.reset();

      await loadApplications();

      function showPage(page) {
  document.querySelectorAll("#appShell .page").forEach(p => {
    p.classList.add("hidden");
  });

  document.getElementById(page).classList.remove("hidden");

  if (page === "dashboard" || page === "records") {
    loadApplications();
  }

  if (page === "staffManagement") {
    loadStaffList();
  }
}

      alert("Application saved successfully!");

      openWhatsApp(phone, message);

    } catch (error) {
      console.error(error);
      alert("Error: " + error.message);
    } finally {
      submitButton.disabled = false;
      submitButton.textContent = "Receive Application";
    }
  }
);

// ==========================================
// MARK APPLICATION AS RETURNED
// ==========================================

async function markReturned(id) {
  const file = files.find(f => f.id === id);

  if (!file || file.status !== "Pending") return;

  if (!confirm(
    "Confirm that this physical application has been returned?"
  )) return;

  try {
    const { data, error } = await supabaseClient.rpc(
      "return_application",
      {
        p_application_id: id
      }
    );

    if (error) throw error;

    const returnedFile = Array.isArray(data) ? data[0] : data;

    await loadApplications();

    const message =
`APPLICATION RETURN ACKNOWLEDGMENT

Reference: ${returnedFile.application_ref}
Staff: ${file.staff?.name}
Society: ${returnedFile.society_name}
Application: ${returnedFile.application_type}

Received: ${dateTime(returnedFile.received_at)}
Returned: ${dateTime(returnedFile.returned_at)}

Status: RETURNED

This is to acknowledge that the physical application has been returned.`;

    alert("Application marked as returned successfully!");

    openWhatsApp(file.staff.phone, message);

  } catch (error) {
    console.error(error);
    alert("Unable to return application: " + error.message);
  }
}

// ==========================================
// DISPLAY APPLICATION RECORDS
// ==========================================

function renderRecords() {
  const list = document.getElementById("recordList");

  if (!list) return;

  const search = (
    document.getElementById("search")?.value || ""
  ).toLowerCase();

  const filtered = files.filter(f => {
    const values = [
      f.application_ref,
      f.staff?.name,
      f.staff?.phone,
      f.society_name,
      f.application_type,
      f.status
    ];

    return values.some(value =>
      String(value || "").toLowerCase().includes(search)
    );
  });

  list.innerHTML = filtered.map(f => `
    <div class="record">

      <b>${escapeHTML(f.application_ref)}</b>

      <p>Staff: ${escapeHTML(f.staff?.name)}</p>

      <p>Phone: ${escapeHTML(f.staff?.phone)}</p>

      <p>Society: ${escapeHTML(f.society_name)}</p>

      <p>Application: ${escapeHTML(f.application_type)}</p>

      <p>Received: ${dateTime(f.received_at)}</p>

      ${f.returned_at
        ? `<p>Returned: ${dateTime(f.returned_at)}</p>`
        : ""}

      <p class="${f.status === "Pending" ? "pending" : "returned"}">
        ${escapeHTML(f.status)}
      </p>

      <div class="actions">

        ${f.status === "Pending" ? `
          <button class="return-btn"
            data-action="return"
            data-id="${f.id}">
            Mark Returned
          </button>
        ` : ""}

        <button class="whatsapp"
          data-action="share"
          data-id="${f.id}">
          WhatsApp
        </button>

      </div>

    </div>
  `).join("") || "<p>No applications found.</p>";
}

// ==========================================
// WHATSAPP RECEIPT / STATUS SHARING
// ==========================================

function shareReceipt(id) {
  const f = files.find(x => x.id === id);

  if (!f) return;

  const message =
`FILE TRACKING UPDATE

Reference: ${f.application_ref}
Staff: ${f.staff?.name}
Society: ${f.society_name}
Application: ${f.application_type}

Received: ${dateTime(f.received_at)}
Status: ${f.status}
${f.returned_at ? "Returned: " + dateTime(f.returned_at) : ""}`;

  openWhatsApp(f.staff.phone, message);
}

// Record action buttons
document.getElementById("recordList").addEventListener(
  "click",
  function(e) {
    const button = e.target.closest("button[data-action]");

    if (!button) return;

    const id = button.dataset.id;

    if (button.dataset.action === "return") {
      markReturned(id);
    }

    if (button.dataset.action === "share") {
      shareReceipt(id);
    }
  }
);
