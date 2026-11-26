# RevOps Lead-Capture & CRM Sync Engine

A lightweight lead capture, data cleaning, lead scoring, and pipeline reporting prototype built with **HTML, CSS, JavaScript**, and **Python**.

## Key Features
- **Form Validation & Capture:** Validates required contact fields and company details on the frontend.
- **Data Normalization & Deduplication:** Cleans whitespace/casing, identifies work vs. free email domains, and skips duplicate emails.
- **Automated Lead Scoring & Routing:** Scores leads (`0–100`) based on company size and email domain, assigning tiers (`SQL - Fast Track`, `MQL - Sales Outreach`, or `Nurture Sequence`).
- **CRM Sync (Live or Simulated):** Syncs contacts to HubSpot when `HUBSPOT_ACCESS_TOKEN` is set, or runs in safe simulation mode when unset.
- **Live Pipeline Table & CSV Export:** Displays scored leads via `GET /api/leads` and exports them as CSV via `GET /api/leads.csv`.

## Run Locally
1. Start the Python server from the project root:
   ```bash
   python backend/server.py
