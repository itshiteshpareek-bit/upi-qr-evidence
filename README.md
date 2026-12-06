# UPI QR Evidence

A small browser tool for reading standard UPI payment QR details and collecting transaction evidence in a text report. The app keeps screenshots and report inputs in memory and makes no outbound data requests.

## Run locally

From this folder, run `python3 -m http.server 8000`, then open http://localhost:8000. Try the fictional example first.

Screenshot scanning uses the browser's BarcodeDetector API, which is unavailable in some browsers. You can paste decoded UPI payment text in any modern browser. The parser supports `upi://pay` payloads. Provider-specific QR formats, payment links and other QR contents may be unsupported.

## Report contents

The report distinguishes QR fields (including the unverified payee label and any requested amount) from transaction details you enter. It does not verify payment, identify anyone or find their location. Retain the original QR screenshot and transaction receipt separately. Share real evidence privately. Use fictional data in public demos and issues.
