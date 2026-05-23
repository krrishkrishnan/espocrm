# Guide Engine Embed (EspoCRM)

This branch (`ge-espocrm`) adds a first-pass Guide Engine embed for EspoCRM.

## What was added

- Floating launcher button (`Guide Engine`) in the main app shell.
- In-app **Steps** panel that can:
  - load workflows via `GET /api/customer-config/{apiKey}`;
  - list workflows;
  - show step instructions;
  - highlight target elements;
  - click target elements.

This is an initial integration to start workflow testing quickly.

## Files added/changed

- `client/src/guide-engine/steps-widget.js`
- `client/src/views/site/master.js`

## How to use

1. Start Guide Engine backend (`http://localhost:8000`).
2. Open EspoCRM.
3. Click **Guide Engine** (bottom-right).
4. Enter:
   - Backend URL (default: `http://localhost:8000`)
   - API key (from Guide Engine dashboard customer)
5. Click **Load Guides**.
6. Pick a workflow and use `Highlight` / `Click` / `Next`.

## Notes

- This integration currently focuses on **Steps mode** to get EspoCRM embedded quickly.
- Voice mode is not included in this first pass (it requires a generic cross-app audio/screenshot client).
- Better results come when the target UI has stable selectors or `data-guide` attributes.
