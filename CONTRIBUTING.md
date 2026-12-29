# Contributing to HAQQ AI

Arabic dialect examples, Hebrew phrasing, accessibility checks and clearer handling of ambiguous complaints are welcome.

1. Reproduce the problem with a short, invented example. Do not submit actual complaints, account numbers, contact details, screenshots of personal records or vault files.
2. Add a regression test under `tests/`. Explain the expected category or why the app should ask for clarification. Check the corresponding behavior in the other language.
3. Run `npm test` and `npm run benchmark`. For interface changes, also run the browser suite described in the README.
4. Describe the change and any missed cases in your pull request. Keep the audit set separate from training. Include the training recipe and new scores when changing the weights.

Keep the application usable offline. Avoid third-party scripts, telemetry and remote inference. For a sensitive security issue, use a private reporting channel if available and avoid posting personal data or exploit details publicly.
