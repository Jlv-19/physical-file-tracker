
// ==========================================
// AUTHENTICATION AND PAGE ROUTING
// ==========================================

async function checkAdmin() {
  const loginPage = document.getElementById("loginPage");
  const appShell = document.getElementById("appShell");
  const staffPage = document.getElementById("staffPage");

  // Staff tracking link uses a URL fragment
  const match = location.hash.match(/^#staff=([a-f0-9]{64})$/);

  if (match) {
    loginPage.hidden = true;
    appShell.hidden = true;
    staffPage.hidden = false;

    const token = match[1];

    // Remove token from visible address after capturing it
    history.replaceState(null, "", location.pathname + location.search);

    await loadStaffTracking(token);
    return;
  }

  // Ordinary administrator access
  staffPage.hidden = true;
  loginPage.hidden = false;
  appShell.hidden = true;

  const { data, error } =
    await supabaseClient.auth.getSession();

  if (error) {
    document.getElementById("loginMessage").textContent =
      error.message;
    return;
  }

  if (!data.session) return;

  const { data: admin, error: adminError } =
    await supabaseClient
      .from("admin_users")
      .select("id")
      .eq("id", data.session.user.id)
      .maybeSingle();

  if (adminError || !admin) {
    await supabaseClient.auth.signOut();

    document.getElementById("loginMessage").textContent =
      "Administrator access not authorized.";

    return;
  }

  loginPage.hidden = true;
  appShell.hidden = false;

  await loadApplications();
  await loadStaffList();
}

// Login form
document.getElementById("loginForm").addEventListener(
  "submit",
  async function(e) {
    e.preventDefault();

    const email =
      document.getElementById("loginEmail").value.trim();

    const password =
      document.getElementById("loginPassword").value;

    const message = document.getElementById("loginMessage");

    message.textContent = "Signing in...";

    const { error } =
      await supabaseClient.auth.signInWithPassword({
        email,
        password
      });

    if (error) {
      message.textContent = error.message;
      return;
    }

    await checkAdmin();
  }
);

// Logout
async function logoutAdmin() {
  const { error } = await supabaseClient.auth.signOut();

  if (error) {
    alert(error.message);
    return;
  }

  location.reload();
}

// Initialize
document.addEventListener("DOMContentLoaded", checkAdmin);

// Handle logout in other tabs or session changes
supabaseClient.auth.onAuthStateChange((event) => {
  if (event === "SIGNED_OUT") {
    location.reload();
  }
});
