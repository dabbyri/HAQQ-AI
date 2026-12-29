const assert = require("node:assert/strict");
global.window = {};
require("../router-weights.js");
require("../classifier.js");
const cases = require("../model/train-data.json").tests;
const extra = [
  ["كنت أنتظر الباص", "transport"],
  ["بنت", null],
  ["انقطع النت", "telecom"],
  ["اشتريت من الانترنت حذاء ولم يصل", "consumer"],
  ["קניתי מוצר באינטרנט והמשלוח לא הגיע", "consumer"],
  ["חברת האינטרנט לא מספקת את השירות", "telecom"],
  ["اشتريت باقة انترنت ومش شغالة", "telecom"],
  ["رفضت شركة التأمين دفع تكاليف الرحلة", "insurance"],
  ["بطاقة ائتمان بالبنك", "bank"],
  ["הזמנתי כרטיסים לטיסה שבוטלה", "flight"],
  ["הבנק וחברת הביטוח לא עונים", null],
  ["عندي مشكلة", null],
  ["سائق الباص تجاهل المحطة", "transport"],
  ["البنك خصم قسط التأمين مرتين", null],
  ["", null],
];
for (const { text, sector } of cases) assert.equal(window.HAQQClassify(text).sector, sector, text);
for (const [text, sector] of extra) assert.equal(window.HAQQClassify(text).sector, sector, text);
console.log("PASS: " + cases.length + " synthetic routing examples + " + extra.length + " regression cases");
