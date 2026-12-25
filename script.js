
let files = JSON.parse(
  localStorage.getItem("physicalFiles") || "[]"
);

function save() {
  localStorage.setItem(
    "physicalFiles",
    JSON.stringify(files)
  );
}

function showPage(page) {
  document.querySelectorAll(".page").forEach(p => {
    p.classList.add("hidden");
  });

  document.getElementById(page).classList.remove("hidden");

  updateDashboard();
  renderRecords();
}

function dateTime(value) {
  return new Date(value).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short"
  });
}

document.getElementById("fileForm")
.addEventListener("submit", function(e) {
  e.preventDefault();

  const now = new Date();

  const file = {
    id: "APP-" + Date.now(),
    staff: document.getElementById("staff").value.trim(),
    phone: document.getElementById("phone").value.trim(),
    society: document.getElementById("society").value.trim(),
    type: document.getElementById("type").value.trim(),
    remarks: document.getElementById("remarks").value.trim(),
    received: now.toISOString(),
    returned: null,
    status: "Pending"
  };

  if (!/^\d{10,15}$/.test(file.phone)) {
    alert("Enter WhatsApp number with country code.");
    return;
  }

  files.unshift(file);
  save();

  const message =
`APPLICATION RECEIPT

Reference: ${file.id}
Staff: ${file.staff}
Society: ${file.society}
Application: ${file.type}
Received: ${dateTime(file.received)}

Status: RECEIVED

This is to acknowledge receipt of the physical application.`;

  alert("Application received successfully!");

  openWhatsApp(file.phone, message);

  this.reset();
  showPage("dashboard");
});

function openWhatsApp(phone, message) {
  const url =
    "https://wa.me/" + phone +
    "?text=" + encodeURIComponent(message);

  window.open(url, "_blank");
}

function markReturned(id) {
  const file = files.find(f => f.id === id);

  if (!file || file.status === "Returned") return;

  if (!confirm("Confirm that this physical application has been returned?")) {
    return;
  }

  file.returned = new Date().toISOString();
  file.status = "Returned";

  save();

  const message =
`APPLICATION RETURN ACKNOWLEDGMENT

Reference: ${file.id}
Staff: ${file.staff}
Society: ${file.society}
Application: ${file.type}

Received: ${dateTime(file.received)}
Returned: ${dateTime(file.returned)}

Status: RETURNED

This is to acknowledge that the physical application has been returned.`;

  openWhatsApp(file.phone, message);

  updateDashboard();
  renderRecords();
}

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
        <b>${escapeHTML(f.id)}</b>
        <p>${escapeHTML(f.staff)} - ${escapeHTML(f.society)}</p>
        <span class="${f.status === "Pending" ? "pending" : "returned"}">
          ${f.status}
        </span>
      </div>
    `).join("");
}

function renderRecords() {
  const list = document.getElementById("recordList");
  if (!list) return;

  const search = (
    document.getElementById("search")?.value || ""
  ).toLowerCase();

  const filtered = files.filter(f =>
    [f.id, f.staff, f.society, f.type]
      .some(v => v.toLowerCase().includes(search))
  );

  list.innerHTML = filtered.map(f => `
    <div class="record">
      <b>${escapeHTML(f.id)}</b>
      <p>Staff: ${escapeHTML(f.staff)}</p>
      <p>Society: ${escapeHTML(f.society)}</p>
      <p>Application: ${escapeHTML(f.type)}</p>
      <p>Received: ${dateTime(f.received)}</p>
      ${f.returned
        ? `<p>Returned: ${dateTime(f.returned)}</p>`
        : ""}
      <p class="${f.status === "Pending" ? "pending" : "returned"}">
        ${f.status}
      </p>
      <div class="actions">
        ${f.status === "Pending" ? `
          <button class="return-btn"
            onclick="markReturned('${f.id}')">
            Mark Returned
          </button>
        ` : ""}
        <button class="whatsapp"
          onclick="shareReceipt('${f.id}')">
          WhatsApp
        </button>
      </div>
    </div>
  `).join("") || "<p>No applications found.</p>";
}

function shareReceipt(id) {
  const f = files.find(x => x.id === id);
  if (!f) return;

  const message =
`FILE TRACKING UPDATE

Reference: ${f.id}
Staff: ${f.staff}
Society: ${f.society}
Application: ${f.type}
Received: ${dateTime(f.received)}
Status: ${f.status}
${f.returned ? "Returned: " + dateTime(f.returned) : ""}`;

  openWhatsApp(f.phone, message);
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

updateDashboard();
