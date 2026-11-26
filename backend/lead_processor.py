import json
import os
import re
from datetime import datetime, timezone
from pathlib import Path
from urllib import request, error

DATA_FILE = Path(__file__).parent / "processed_leads.json"

SIZE_POINTS = {
    "1-10": 10,
    "11-50": 25,
    "51-200": 40,
    "201+": 50,
}

FREE_EMAIL_DOMAINS = {"gmail.com", "yahoo.com", "hotmail.com", "outlook.com", "icloud.com"}


def clean_lead(raw_lead: dict) -> dict:
    full_name = re.sub(r"\s+", " ", raw_lead.get("full_name", "").strip()).title()
    email = raw_lead.get("email", "").strip().lower()
    company = re.sub(r"\s+", " ", raw_lead.get("company", "").strip())
    company_size = raw_lead.get("company_size", "1-10").strip()
    primary_goal = raw_lead.get("primary_goal", "crm_cleanup").strip()

    domain = email.split("@")[1] if "@" in email else ""
    is_work_email = bool(domain and domain not in FREE_EMAIL_DOMAINS)

    score = SIZE_POINTS.get(company_size, 10) + (20 if is_work_email else 0)
    score = min(score, 100)

    if score >= 60:
        tier = "SQL - Fast Track"
    elif score >= 35:
        tier = "MQL - Sales Outreach"
    else:
        tier = "Nurture Sequence"

    name_parts = full_name.split(" ", 1)
    first_name = name_parts[0] if name_parts else ""
    last_name = name_parts[1] if len(name_parts) > 1 else ""

    return {
        "first_name": first_name,
        "last_name": last_name,
        "full_name": full_name,
        "email": email,
        "company": company,
        "company_size": company_size,
        "primary_goal": primary_goal,
        "is_work_email": is_work_email,
        "lead_score": score,
        "qualification_tier": tier,
        "processed_at": datetime.now(timezone.utc).isoformat(),
    }


def load_existing_leads() -> list:
    if not DATA_FILE.exists():
        return []
    with open(DATA_FILE, "r", encoding="utf-8") as f:
        return json.load(f)


def save_leads(leads: list) -> None:
    with open(DATA_FILE, "w", encoding="utf-8") as f:
        json.dump(leads, f, indent=2)


def sync_to_crm(lead: dict) -> str:
    token = os.environ.get("HUBSPOT_ACCESS_TOKEN", "").strip()
    if not token:
        return "SIMULATED_CRM_SYNC (Set HUBSPOT_ACCESS_TOKEN for live HubSpot sync)"

    url = "https://api.hubapi.com/crm/v3/objects/contacts"
    payload = {
        "properties": {
            "email": lead["email"],
            "firstname": lead["first_name"],
            "lastname": lead["last_name"],
            "company": lead["company"],
        }
    }

    req = request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
        },
        method="POST",
    )

    try:
        with request.urlopen(req, timeout=10) as resp:
            return f"HUBSPOT_SYNCED (HTTP {resp.status})"
    except error.HTTPError as e:
        return f"HUBSPOT_ERROR (HTTP {e.code}: {e.read().decode('utf-8', errors='ignore')})"
    except Exception as e:
        return f"HUBSPOT_ERROR ({e})"


def process_incoming_lead(raw_lead: dict) -> dict:
    cleaned = clean_lead(raw_lead)
    existing = load_existing_leads()

    if any(item.get("email") == cleaned["email"] for item in existing):
        return {
            "status": "duplicate_skipped",
            "email": cleaned["email"],
            "message": "Lead already exists in processed store.",
        }

    sync_status = sync_to_crm(cleaned)
    cleaned["crm_sync_status"] = sync_status

    existing.append(cleaned)
    save_leads(existing)

    return {
        "status": "created",
        "lead": cleaned,
    }


if __name__ == "__main__":
    sample_leads = [
        {
            "full_name": "  adaeze   okafor ",
            "email": "ADA.OKAFOR@FINTECHGROWTH.IO",
            "company": "Fintech Growth Ltd",
            "company_size": "51-200",
            "primary_goal": "lead_routing",
        },
        {
            "full_name": "adaeze okafor",
            "email": "ada.okafor@fintechgrowth.io",
            "company": "Fintech Growth Ltd",
            "company_size": "51-200",
            "primary_goal": "lead_routing",
        },
    ]

    for sample in sample_leads:
        result = process_incoming_lead(sample)
        print(json.dumps(result, indent=2))