global.window = {};
require(process.env.MODEL_FILE || "../router-weights.js");
require(process.env.ROUTER_FILE || "../classifier.js");
const rows = require(process.argv[2] === "audit" ? "../model/audit.json" : "../model/challenge.json");
let correct = 0,
  total = 0,
  abstain = 0;
for (const [s, examples] of Object.entries(rows)) {
  let count = 0;
  for (const text of examples) {
    const r = window.HAQQClassify(text).sector || "unknown";
    total++;
    if (r === s) {
      count++;
      correct++;
    } else {
      if (r === "unknown") abstain++;
      if (process.env.VERBOSE) console.log(s, r, text);
    }
  }
  console.log(s, count, examples.length);
}
console.log({ correct, total, abstain });
