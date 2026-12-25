
// ==========================================
// STAFF MANAGEMENT
// ==========================================

let currentGeneratedLink = "";
let currentStaffPhone = "";

// Generate a secure random permanent token
function generateStaffToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));

  return Array.from(bytes)
    .map(b => b.toString(16).padStart(2, "0"))
    .join("");
}

// Convert token into SHA-256 hash
async function hashStaffToken(token) {
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(token)
  );

  return Array.from(new Uint8Array(hash))
    .map(b => b.toString(16).padStart(2, "0"))
    .join("");
}

// Generate tracking URL
function createTrackingURL(token) {
  return location.origin +
    location.pathname +
    "#staff=" + token;
}

// Add staff and generate link
document.getElementById("staffForm").addEventListener(
  "submit",
  async function(e) {
    e.preventDefault();

    const button = this.querySelector("button[type=submit]");
    button.disabled = true;

    try {
      const name = document
        .getElementById("newStaffName").value.trim();

      const phone = document
        .getElementById("newStaffPhone").value.trim();

      if (!/^\d{10,15}$/.test(phone)) {
        throw new Error("Enter WhatsApp number with country code.");
      }

      const token = generateStaffToken();
      const tokenHash = await hashStaffToken(token);

      // Check whether staff already exists
      const { data: existing, error: lookupError } =
        await supabaseClient
          .from("staff")
          .select("id")
          .eq("phone", phone)
          .maybeSingle();

      if (lookupError) throw lookupError;

      let error;

      if (existing) {
        // Regenerate link for existing staff
        ({ error } = await supabaseClient
          .from("staff")
          .update({
            name,
            tracking_token_hash: tokenHash,
            is_active: true
          })
          .eq("id", existing.id));
      } else {
        // Create new staff
        ({ error } = await supabaseClient
          .from("staff")
          .insert({
            name,
            phone,
            tracking_token_hash: tokenHash,
            is_active: true
          }));
      }

      if (error) throw error;

      currentGeneratedLink = createTrackingURL(token);
      currentStaffPhone = phone;

      document.getElementById("generatedStaffLink").value =
        currentGeneratedLink;

      document.getElementById("staffLinkResult").hidden = false;

      this.reset();

      await loadStaffList();

      alert("Staff tracking link generated successfully.");

    } catch (err) {
      console.error(err);
      alert("Error: " + err.message);
    } finally {
      button.disabled = false;
    }
  }
);

// Load staff list
async function loadStaffList() {
  const list = document.getElementById("staffList");

  const { data, error } = await supabaseClient
    .from("staff")
    .select("id, name, phone, is_active")
    .order("name");

  if (error) {
    list.textContent = "Unable to load staff: " + error.message;
    return;
  }

  list.innerHTML = (data || []).map(s => `
    <div class="record">
      <b>${escapeHTML(s.name)}</b>
      <p>${escapeHTML(s.phone)}</p>
      <p class="${s.is_active ? "returned" : "pending"}">
        ${s.is_active ? "Active" : "Deactivated"}
      </p>

      <div class="actions">
        ${s.is_active ? `
          <button data-staff-action="regenerate"
            data-id="${s.id}">
            Generate New Link
          </button>

          <button data-staff-action="revoke"
            data-id="${s.id}">
            Deactivate Link
          </button>
        ` : `
          <button data-staff-action="regenerate"
            data-id="${s.id}">
            Activate & Generate Link
          </button>
        `}
      </div>
    </div>
  `).join("") || "<p>No staff registered.</p>";
}

// Regenerate or revoke link
document.getElementById("staffList").addEventListener(
  "click",
  async function(e) {
    const button = e.target.closest("button[data-staff-action]");
    if (!button) return;

    const id = button.dataset.id;
    const action = button.dataset.staffAction;

    try {
      if (action === "revoke") {
        if (!confirm("Deactivate this staff tracking link?")) return;

        const { error } = await supabaseClient
          .from("staff")
          .update({
            is_active: false,
            tracking_token_hash: null
          })
          .eq("id", id);

        if (error) throw error;

        await loadStaffList();
        alert("Tracking link deactivated.");

      } else if (action === "regenerate") {
        if (!confirm("Generate a new tracking link? The old link will stop working.")) return;

        const { data: staff, error: lookupError } =
          await supabaseClient
            .from("staff")
            .select("id, phone")
            .eq("id", id)
            .single();

        if (lookupError) throw lookupError;

        const token = generateStaffToken();
        const tokenHash = await hashStaffToken(token);

        const { error } = await supabaseClient
          .from("staff")
          .update({
            tracking_token_hash: tokenHash,
            is_active: true
          })
          .eq("id", id);

        if (error) throw error;

        currentGeneratedLink = createTrackingURL(token);
        currentStaffPhone = staff.phone;

        document.getElementById("generatedStaffLink").value =
          currentGeneratedLink;

        document.getElementById("staffLinkResult").hidden = false;

        await loadStaffList();

        alert("New tracking link generated. Share the new link with the staff member.");
      }
    } catch (err) {
      console.error(err);
      alert(err.message);
    }
  }
);

// Copy tracking link
async function copyStaffLink() {
  if (!currentGeneratedLink) return;

  try {
    await navigator.clipboard.writeText(currentGeneratedLink);
    alert("Tracking link copied.");
  } catch {
    const input = document.getElementById("generatedStaffLink");
    input.select();
    alert("Please copy the selected link.");
  }
}

// Share tracking link through WhatsApp
function shareStaffLink() {
  if (!currentGeneratedLink || !currentStaffPhone) return;

  const message =
`Dear Staff,

You can track the physical applications received and returned through the following private link:

${currentGeneratedLink}

Please keep this link private.

Physical File Tracking System`;

  openWhatsApp(currentStaffPhone, message);
}
