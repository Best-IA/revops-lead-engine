const form = document.getElementById("captureForm");
const statusBox = document.getElementById("statusBox");
const submitBtn = document.getElementById("submitBtn");
const leadsTableBody = document.getElementById("leadsTableBody");
const refreshBtn = document.getElementById("refreshBtn");

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function setError(input, message) {
  const small = input.parentElement.querySelector(".error-msg");
  small.textContent = message;
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

async function loadLeadsTable() {
  try {
    const res = await fetch("/api/leads");
    const data = await res.json();
    const leads = Array.isArray(data.leads) ? data.leads : [];

    if (leads.length === 0) {
      leadsTableBody.innerHTML = `<tr><td colspan="6" class="empty-row">No leads captured yet.</td></tr>`;
      return;
    }

    leadsTableBody.innerHTML = leads
      .slice()
      .reverse()
      .map(
        (lead) => `
          <tr>
            <td>${escapeHtml(lead.full_name)}</td>
            <td>${escapeHtml(lead.email)}</td>
            <td>${escapeHtml(lead.company)}</td>
            <td>${escapeHtml(lead.company_size)}</td>
            <td><strong>${escapeHtml(lead.lead_score)}</strong>/100</td>
            <td>${escapeHtml(lead.qualification_tier)}</td>
          </tr>
        `
      )
      .join("");
  } catch (err) {
    leadsTableBody.innerHTML = `<tr><td colspan="6" class="empty-row">Unable to load pipeline data.</td></tr>`;
  }
}

form.addEventListener("submit", async function (event) {
  event.preventDefault();

  const fullNameInput = document.getElementById("fullName");
  const emailInput = document.getElementById("workEmail");
  const companyInput = document.getElementById("companyName");
  const sizeInput = document.getElementById("companySize");
  const goalInput = document.getElementById("primaryGoal");

  let isValid = true;
  const fullName = fullNameInput.value.trim();
  const email = emailInput.value.trim();
  const company = companyInput.value.trim();

  if (fullName.length < 2) {
    setError(fullNameInput, "Please enter your full name.");
    isValid = false;
  } else {
    setError(fullNameInput, "");
  }

  if (!isValidEmail(email)) {
    setError(emailInput, "Please enter a valid email address.");
    isValid = false;
  } else {
    setError(emailInput, "");
  }

  if (company.length < 2) {
    setError(companyInput, "Please enter your company name.");
    isValid = false;
  } else {
    setError(companyInput, "");
  }

  if (!isValid) return;

  submitBtn.disabled = true;
  submitBtn.textContent = "Processing...";

  try {
    const response = await fetch("/api/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        full_name: fullName,
        email: email,
        company: company,
        company_size: sizeInput.value,
        primary_goal: goalInput.value,
      }),
    });

    const data = await response.json();
    statusBox.classList.remove("hidden");

    if (data.status === "created") {
      const lead = data.lead;
      statusBox.innerHTML = `
        <strong>Lead Synced &amp; Scored!</strong><br />
        Contact: ${escapeHtml(lead.full_name)} (${escapeHtml(lead.company)})<br />
        Score: <strong>${escapeHtml(lead.lead_score)}/100</strong> — <strong>${escapeHtml(lead.qualification_tier)}</strong><br />
        CRM Status: <code>${escapeHtml(lead.crm_sync_status)}</code>
      `;
      await loadLeadsTable();
    } else if (data.status === "duplicate_skipped") {
      statusBox.innerHTML = `
        <strong>Duplicate Prevented</strong><br />
        <code>${escapeHtml(data.email)}</code> is already recorded in your pipeline.
      `;
    } else {
      statusBox.innerHTML = `<strong>Notice:</strong> ${escapeHtml(data.message || "Unexpected response")}`;
    }
  } catch (err) {
    statusBox.classList.remove("hidden");
    statusBox.innerHTML = `
      <strong>Backend Not Running</strong><br />
      Start the Python server with <code>python backend/server.py</code> and open <code>http://127.0.0.1:8000/index.html</code>.
    `;
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Submit & Score Lead";
  }
});

refreshBtn.addEventListener("click", loadLeadsTable);
loadLeadsTable();