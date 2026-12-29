# HAQQ AI · حقّك · הזכויות שלך

Turn a consumer problem into an editable Arabic or Hebrew complaint draft, directly in your browser.

**العربية** — اشرح المشكلة بكلماتك، صحّح التفاصيل، وراجع مسودة الشكوى قبل إرسالها بنفسك.

**עברית** — תארו את הבעיה במילים שלכם, תקנו את הפרטים ובדקו את טיוטת הפנייה לפני שתשלחו אותה בעצמכם.

## Try it locally

From the project directory, start a static server with Python 3.

```sh
python -m http.server 8872 --bind 127.0.0.1
```

Open [127.0.0.1:8872](http://127.0.0.1:8872). No build, API key or model download is required.
Try either example. Both should suggest the banking category.

> البنك خصم المبلغ مرتين

> הבנק חייב אותי פעמיים

The app asks clarifying questions, lets you correct detected details and prepares a draft.
It covers shopping and product faults, banking, public transport, telecoms, insurance and flights.
It can ask you to choose a category when the evidence is unclear.

## How it works

- [classifier.js](classifier.js) combines keyword rules with a small linear classifier. It maps the product fault label to shopping and can abstain.
- [case-facts.js](case-facts.js) extracts details such as an amount, receipt and prior contact. Bilingual summaries use templates. Review them carefully, especially negations, currencies and mixed-language input.
- [app.js](app.js) manages follow-up questions, draft editing, export and optional password-protected storage in IndexedDB.
- [service-worker.js](service-worker.js) caches an explicit list of app files for offline reuse after the first successful load on localhost or HTTPS.

### Privacy and scope

The app processes complaint text on the device. It has no submission endpoint, analytics or feedback collection. The web host can see requests for static assets. Opening a reference link visits a third-party site. Language and consent settings persist locally. Saved cases use a password-protected local vault. Downloaded letters are plain text.

This is an independent drafting aid for users in Israel. It does not submit complaints, establish legal rights or replace professional advice. Check every detail and the current official guidance before sending anything.

## Evaluate

With Node.js 22+ and npm, run the following from the project root. The first two scripts need no installed dependencies.

```sh
npm test
npm run benchmark
```

| Synthetic evaluation set | Correct route or expected abstention | Share |
| --- | ---: | ---: |
| [Development](model/challenge.json) | 65 / 70 | 92.9% |
| [Audit](model/audit.json) | 37 / 42 | 88.1% |

These small, hand-written sets measure the combined router, including rules. They do not establish real-world performance, legal correctness or draft quality. Set `VERBOSE=1` to list errors.

For end-to-end tests, keep the local server running and use a second terminal.

```sh
npm install
npx playwright install chromium
npm run test:browser
```

The browser suite checks Arabic and Hebrew flows, corrections, offline reload, export, local vault access and layout at multiple viewport widths. Set `CHROMIUM_PATH` to use an existing Chromium executable.

## Rebuild the model

The included v0.3 weights use 21,749 normalized synthetic examples. [Templates](model/corpus.py) and [seed examples](model/train-data.json) generate the training corpus. A linear SVM selects 4,500 character features, then refits and exports quantized weights for JavaScript inference. The model classifies short text. It does not generate legal advice.

Use Python 3.12 in a virtual environment. Training overwrites `router-weights.js`. Keep a copy if comparing versions.

```sh
python -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
python model/fit.py
npm test
npm run benchmark
```

On Windows PowerShell, activate with `.venv\\Scripts\\Activate.ps1`. When deploying changed assets, bump the cache version in the service worker. Use a dedicated origin and serve only the app assets listed in the worker plus the worker itself.

## Contribute

See [CONTRIBUTING.md](CONTRIBUTING.md) for test cases and review guidance. The code, model weights and synthetic data are released under the [MIT License](LICENSE).
