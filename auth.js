
async function checkAdmin() {
  const loginPage = document.getElementById("loginPage");
  const appShell = document.getElementById("appShell");

  loginPage.hidden = false;
  appShell.hidden = true;

if (typeof loadApplications === "function") {
  await loadApplications();
}

  const { data: sessionData, error: sessionError } =
    await supabaseClient.auth.getSession();

  if (sessionError) {
    document.getElementById("loginMessage").textContent =
      sessionError.message;
    return;
  }

  const session = sessionData.session;

  if (!session) return;

  const { data: admin, error } = await supabaseClient
    .from("admin_users")
    .select("id")
    .eq("id", session.user.id)
    .maybeSingle();

  if (error || !admin) {
    await supabaseClient.auth.signOut();
    document.getElementById("loginMessage").textContent =
      "Administrator access not authorized.";
    return;
  }

  loginPage.hidden = true;
  appShell.hidden = false;
}

document.addEventListener("DOMContentLoaded", async () => {
  const form = document.getElementById("loginForm");

  form.addEventListener("submit", async (e) => {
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

    if (!document.getElementById("appShell").hidden) {
      message.textContent = "";
    }
  });

  await checkAdmin();

  supabaseClient.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_OUT") {
      checkAdmin();
    }
  });
});

async function logoutAdmin() {
  const { error } = await supabaseClient.auth.signOut();

  if (error) {
    alert(error.message);
    return;
  }

  location.reload();
}
