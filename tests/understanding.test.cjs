const assert = require("node:assert/strict");
global.window = {};
for (const file of ["router-weights", "classifier", "case-facts"]) require("../" + file + ".js");
const { read, summary } = window.HAQQFacts;
const t =
  "اشتريت آيفون جديد من محل بـ ٤٢٠٠ شيكل. بعد يومين بطّل يشحن، ما وقع ولا تبلّل. معي فاتورة والمحل رفض يصلّحه. شو بقدر أعمل؟";
const { facts, defective, amount } = read(t);
assert.deepEqual(facts, { purchase: "store", invoice: "yes", fault: "natural" });
assert(defective);
assert.equal(amount, "4200 ₪");
const he = summary(t, "consumer", facts, "he");
assert.match(he, /האייפון הפסיק להיטען/);
assert.match(he, /4200 ₪/);
assert(!/[ء-ي]/.test(he));
assert.deepEqual(
  read("הבנק חייב אותי פעמיים בסכום של 350 ש״ח על אותה קנייה. פניתי בכתב ולא קיבלתי תשובה.").facts,
  { contact: "yes", reply: "no" },
);
for (const s of ["ما معي فاتورة", "ما عندي فاتورة", "אין לי חשבונית"])
  assert.equal(read(s).facts.invoice, "no");
for (const s of ["ما وقع", "سقط السعر", "ما تبلل", "لدي سؤال"]) assert(!read(s).facts.fault);
assert.equal(read("وقع مني التلفون").facts.fault, "damage");
assert.equal(read("ما راسلتهم").facts.contact, "no");
assert.equal(read("יש לי קבלה").facts.invoice, "yes");
assert.equal(read("اشتريت من محل عبر الإنترنت").facts.purchase, undefined);
assert.equal(read("دفعت ٢٠ شيكل و ٣٠ شيكل").amount, "");
assert.equal(read("طلبت من الموقع ولم يصل الطرد").defective, false);
assert.deepEqual(window.HAQQClassify("البنك خصم قسط التأمين مرتين").options, ["bank", "insurance"]);
assert.equal(window.HAQQClassify("بطّل يشحن").sector, "consumer");
assert.equal(window.HAQQClassify("בטיסה שלי").sector, "flight");
console.log("PASS bilingual fact extraction, negation, ambiguity and charging summary");
