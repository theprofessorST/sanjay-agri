/* =========================================================
 * js_parts.js — ट्रैक्टर, धान मशीन, बेयरिंग व बेल्ट स्टॉक + पार्ट लाइफ व क्वालिटी ट्रैकिंग
 * ========================================================= */

var DEF_PARTS = [
  { id: "PT-1",  cat: "ट्रैक्टर",  name: "मोबिल ऑयल",        size: "15W40",            qty: 0, unit: "लीटर", minQty: 5, rate: 320, note: "इंजन ऑयल" },
  { id: "PT-2",  cat: "ट्रैक्टर",  name: "डीजल फ़िल्टर",       size: "प्राइमरी+सेकेंडरी", qty: 0, unit: "सेट",  minQty: 1, rate: 250, note: "" },
  { id: "PT-3",  cat: "ट्रैक्टर",  name: "एयर फ़िल्टर",        size: "इनर/आउटर",         qty: 0, unit: "पीस",  minQty: 1, rate: 450, note: "" },
  { id: "PT-4",  cat: "ट्रैक्टर",  name: "मोबिल फ़िल्टर",       size: "महिंद्रा",            qty: 0, unit: "पीस",  minQty: 1, rate: 180, note: "" },
  { id: "PT-5",  cat: "धान मशीन", name: "पॉलिशर रबर",        size: "स्टैंडर्ड",           qty: 0, unit: "पीस",  minQty: 2, rate: 150, note: "धान मशीन पॉलिशर" },
  { id: "PT-6",  cat: "धान मशीन", name: "रोला (रोलर)",       size: "हलर रोला",          qty: 0, unit: "पीस",  minQty: 1, rate: 550, note: "" },
  { id: "PT-7",  cat: "धान मशीन", name: "जाली / छलनी",       size: "नंबर 6/7",          qty: 0, unit: "पीस",  minQty: 2, rate: 120, note: "" },
  { id: "PT-8",  cat: "बेयरिंग",   name: "बेयरिंग (6205)",    size: "6205 ZZ",          qty: 0, unit: "पीस",  minQty: 2, rate: 160, note: "धान मशीन" },
  { id: "PT-9",  cat: "बेयरिंग",   name: "बेयरिंग (6206)",    size: "6206 / 6207",      qty: 0, unit: "पीस",  minQty: 2, rate: 220, note: "शॉफ़्ट / पुली" },
  { id: "PT-10", cat: "बेयरिंग",   name: "पिलो ब्लॉक बेयरिंग", size: "UCP 205 / 206",    qty: 0, unit: "पीस",  minQty: 1, rate: 380, note: "" },
  { id: "PT-11", cat: "बेल्ट",    name: "वी-बेल्ट (V-Belt)",   size: "B-52 / B-56",      qty: 0, unit: "पीस",  minQty: 2, rate: 220, note: "मेन ड्राइव बेल्ट" },
  { id: "PT-12", cat: "बेल्ट",    name: "वी-बेल्ट (लंबा)",    size: "B-68 / C-85",      qty: 0, unit: "पीस",  minQty: 2, rate: 280, note: "पॉलिशर / ब्लोअर" },
  { id: "PT-13", cat: "बेल्ट",    name: "फैन बेल्ट",         size: "ट्रैक्टर",            qty: 0, unit: "पीस",  minQty: 1, rate: 190, note: "" },
  { id: "PT-14", cat: "अन्य मशीन", name: "रोटावेटर ब्लेड",     size: "L-टाइप",           qty: 0, unit: "पीस",  minQty: 6, rate: 140, note: "" }
];

var edPartId = null;
var partAct = { id: null, type: "in" };

function ensurePartsData() {
  if (!Array.isArray(D.parts) || !D.parts.length) {
    D.parts = DEF_PARTS.map(function (p) { return Object.assign({}, p); });
  }
  if (!Array.isArray(D.partsHistory)) D.partsHistory = [];
}

function openPartsTab() {
  switchTab("expenses");
  setExpM("parts");
}

// --- पार्ट की लाइफ (दिन व कितने कुंतल चला) की गणना ---
function calcMillingQtlBetween(startISO, endISO, machine) {
  var q = 0;
  var trFilter = 0;
  if (String(machine || "").indexOf("T-1:") === 0 || String(machine || "").indexOf("धान मशीन 1") === 0) trFilter = 1;
  else if (String(machine || "").indexOf("T-2:") === 0 || String(machine || "").indexOf("धान मशीन 2") === 0) trFilter = 2;

  (D.transactions || []).forEach(function (t) {
    var d = recISO(t);
    if (d >= startISO && d <= endISO) {
      if (trFilter === 0 || (+t.tractorId || 1) === trFilter) {
        q += +t.quintal || 0;
      }
    }
  });
  return rnd(q);
}

function getPartPrevFitLife(partId, machine, currentISO) {
  var prev = (D.partsHistory || []).find(function (h) {
    return h.type === "use" && h.partId === partId && h.machine === machine;
  });
  if (!prev || !prev.dateISO) return null;
  var d1 = new Date(prev.dateISO + "T00:00:00");
  var d2 = new Date((currentISO || offISO(0)) + "T00:00:00");
  var days = Math.max(0, Math.round((d2 - d1) / 86400000));
  var qtl = calcMillingQtlBetween(prev.dateISO, currentISO || offISO(0), machine);
  return {
    prevDate: prev.dateDisplay || prev.dateISO,
    prevBrand: prev.brand || "",
    days: days,
    qtl: qtl
  };
}

function getLatestFitInfo(partId) {
  var last = (D.partsHistory || []).find(function (h) {
    return h.type === "use" && h.partId === partId;
  });
  if (!last || !last.dateISO) return null;
  var td = offISO(0);
  var d1 = new Date(last.dateISO + "T00:00:00");
  var d2 = new Date(td + "T00:00:00");
  var days = Math.max(0, Math.round((d2 - d1) / 86400000));
  var qtl = calcMillingQtlBetween(last.dateISO, td, last.machine);
  return {
    machine: last.machine,
    dateDisplay: last.dateDisplay || last.dateISO,
    brand: last.brand || "",
    days: days,
    qtl: qtl
  };
}

function ensurePartBrandField() {
  if ($("paBrandWrap")) return;
  var ntInp = $("paNt");
  if (!ntInp || !ntInp.parentNode) return;
  var wrap = document.createElement("div");
  wrap.id = "paBrandWrap";
  wrap.className = "fg";
  wrap.innerHTML =
    '<label class="lbl">🏷️ कंपनी / ब्रांड (क्वालिटी ट्रैकिंग के लिए)</label>' +
    '<input id="paBrand" class="inp" placeholder="उदा. SKF / NBC / Fenner / महिंद्रा / लोकल">';
  ntInp.parentNode.parentNode.insertBefore(wrap, ntInp.parentNode);

  var prevBox = document.createElement("div");
  prevBox.id = "paPrevLifeBox";
  prevBox.style.cssText = "display:none;background:#eff6ff;border:1px solid #93c5fd;border-radius:8px;padding:7px 9px;font-size:11px;color:#1e3a8a;margin-bottom:8px;line-height:1.45";
  ntInp.parentNode.parentNode.insertBefore(prevBox, wrap);
}

function updPaPrevLifeHint() {
  var box = $("paPrevLifeBox");
  if (!box) return;
  if (partAct.type !== "use") { box.style.display = "none"; return; }
  var mach = $("paMach") ? $("paMach").value : "";
  var iso = $("paDt") ? $("paDt").value : offISO(0);
  var life = getPartPrevFitLife(partAct.id, mach, iso);
  if (life) {
    box.innerHTML =
      "⏱️ <strong>पिछले पार्ट की लाइफ (" + mach + "):</strong><br>" +
      "लगा था: <strong>" + life.prevDate + "</strong>" + (life.prevBrand ? (" (" + life.prevBrand + ")") : "") +
      " ➔ चला: <strong style='color:#15803d'>" + life.days + " दिन</strong> | <strong style='color:#1d4ed8'>" + life.qtl + " Qtl कुटाई</strong>";
    box.style.display = "block";
  } else {
    box.style.display = "none";
  }
}

function savePart() {
  ensurePartsData();
  var cat = $("ptCat").value || "धान मशीन";
  var name = $("ptName").value.trim();
  var size = $("ptSize").value.trim();
  var qty = Math.max(0, +$("ptQty").value || 0);
  var unit = $("ptUnit").value || "पीस";
  var minQty = Math.max(0, +$("ptMin").value || 0);
  var rate = Math.max(0, +$("ptRate").value || 0);
  var note = $("ptNote").value.trim();

  if (!name) { alertBox("कृपया पार्ट का नाम लिखें।", "⚠️"); return; }

  if (edPartId) {
    var p = D.parts.find(function (x) { return x.id === edPartId; });
    if (p) {
      p.cat = cat; p.name = name; p.size = size; p.qty = rnd(qty);
      p.unit = unit; p.minQty = minQty; p.rate = rate; p.note = note;
    }
    cancelEditPart();
    toast("✅ पार्ट विवरण अपडेट हो गया!");
  } else {
    D.parts.unshift({
      id: "PT-" + Date.now(), cat: cat, name: name, size: size,
      qty: rnd(qty), unit: unit, minQty: minQty, rate: rate, note: note
    });
    cancelEditPart();
    toast("✅ नया पार्ट स्टॉक में जुड़ गया!");
  }

  saveLoc();
  renderParts();
  if (navigator.onLine) syncCloud(true);
}

function editPart(id) {
  ensurePartsData();
  var p = D.parts.find(function (x) { return x.id === id; }); if (!p) return;
  edPartId = id;
  $("ptEBan").style.display = "flex";
  $("ptFormTitle").innerText = "✏️ पार्ट एडिट करें";
  $("bSavePt").innerText = "💾 बदलाव सेव करें";
  $("ptCat").value = p.cat || "धान मशीन";
  $("ptName").value = p.name || "";
  $("ptSize").value = p.size || "";
  $("ptQty").value = p.qty || 0;
  $("ptUnit").value = p.unit || "पीस";
  $("ptMin").value = p.minQty || 0;
  $("ptRate").value = p.rate || 0;
  $("ptNote").value = p.note || "";
  $("ptFormBox").style.display = "block";
  $("ptFormBox").scrollIntoView({ behavior: "smooth", block: "center" });
}

function cancelEditPart() {
  edPartId = null;
  if ($("ptEBan")) $("ptEBan").style.display = "none";
  if ($("ptFormTitle")) $("ptFormTitle").innerText = "➕ नया पार्ट / बेयरिंग / बेल्ट जोड़ें";
  if ($("bSavePt")) $("bSavePt").innerText = "💾 पार्ट सुरक्षित करें";
  ["ptName", "ptSize", "ptQty", "ptMin", "ptRate", "ptNote"].forEach(function (k) {
    if ($(k)) $(k).value = "";
  });
}

function togglePartForm() {
  var bx = $("ptFormBox");
  if (!bx) return;
  if (bx.style.display === "none") {
    cancelEditPart();
    bx.style.display = "block";
  } else {
    bx.style.display = "none";
  }
}

function delPart(id) {
  ensurePartsData();
  var p = D.parts.find(function (x) { return x.id === id; }); if (!p) return;
  confirmBox('"' + p.name + (p.size ? " (" + p.size + ")" : "") + '" को लिस्ट से हटाएँ?', function () {
    D.parts = D.parts.filter(function (x) { return x.id !== id; });
    saveLoc(); renderParts();
    toast("🗑️ पार्ट हट गया");
    if (navigator.onLine) syncCloud(true);
  });
}

// --- खरीदें (+ स्टॉक) या मशीन में लगाएँ (- स्टॉक + पिछली लाइफ) ---
function openPartAct(id, type) {
  ensurePartsData();
  ensurePartBrandField();
  var p = D.parts.find(function (x) { return x.id === id; }); if (!p) return;
  partAct = { id: id, type: type };
  $("paDt").value = offISO(0);
  $("paQty").value = 1;
  $("paNt").value = "";
  if ($("paBrand")) $("paBrand").value = p.lastBrand || "";

  var s = D.settings;
  $("paMach").innerHTML =
    '<option value="T-1: ' + s.t1Model + '">🚜 T-1: ' + s.t1Model + '</option>' +
    '<option value="T-2: ' + s.t2Model + '">🚜 T-2: ' + s.t2Model + '</option>' +
    '<option value="धान मशीन 1">🌾 धान मशीन 1</option>' +
    '<option value="धान मशीन 2">🌾 धान मशीन 2</option>' +
    '<option value="रोटावेटर">🚜 रोटावेटर</option>' +
    '<option value="लेज़र लेवलर">📐 लेज़र लेवलर</option>' +
    '<option value="अन्य मशीन">⚙️ अन्य मशीन</option>';

  if (p.cat === "धान मशीन" || p.cat === "बेयरिंग" || p.cat === "बेल्ट") {
    $("paMach").value = "धान मशीन 1";
  }

  $("paMach").onchange = updPaPrevLifeHint;
  $("paDt").onchange = updPaPrevLifeHint;

  $("paSub").innerText = p.name + (p.size ? " [" + p.size + "]" : "") + " — मौजूदा स्टॉक: " + p.qty + " " + p.unit;

  if (type === "in") {
    $("paTtl").innerText = "🛒 नया पार्ट खरीदें (स्टॉक बढ़ाएँ)";
    $("paInWrap").style.display = "block";
    $("paUseWrap").style.display = "none";
    $("paAmt").value = p.rate > 0 ? p.rate : "";
    $("paPm").value = "नकद";
    $("paAddExp").checked = true;
    $("paBtn").style.background = "#16a34a";
    $("paBtn").innerText = "✓ स्टॉक में जोड़ें";
  } else {
    $("paTtl").innerText = "🔧 मशीन / ट्रैक्टर में लगाएँ";
    $("paInWrap").style.display = "none";
    $("paUseWrap").style.display = "block";
    $("paBtn").style.background = "#2563eb";
    $("paBtn").innerText = "✓ फिटिंग दर्ज करें";
  }
  updPaPrevLifeHint();
  show("partActModal");
}

function recalcPartActAmt() {
  if (partAct.type !== "in") return;
  var p = D.parts.find(function (x) { return x.id === partAct.id; });
  var q = +$("paQty").value || 0;
  if (p && p.rate > 0 && q > 0) $("paAmt").value = Math.round(q * p.rate);
}

function cfmPartAct() {
  ensurePartsData();
  var p = D.parts.find(function (x) { return x.id === partAct.id; }); if (!p) return;
  var iso = $("paDt").value || offISO(0), ds = dispISO(iso).s, ts = Date.now();
  var q = +$("paQty").value || 0;
  var nt = $("paNt").value.trim();
  var brand = $("paBrand") ? $("paBrand").value.trim() : "";

  if (q <= 0) { alertBox("कृपया सही मात्रा भरें।", "⚠️"); return; }
  if (brand) p.lastBrand = brand;

  if (partAct.type === "in") {
    var amt = Math.max(0, +$("paAmt").value || 0);
    var pm = $("paPm").value || "नकद";
    var addExp = $("paAddExp").checked;

    p.qty = rnd((+p.qty || 0) + q);
    if (amt > 0 && q > 0) p.rate = Math.round(amt / q);

    D.partsHistory.unshift({
      id: "PH-" + ts, dateISO: iso, dateDisplay: ds, timestamp: ts,
      type: "in", partId: p.id, partName: p.name, partSize: p.size || "", brand: brand,
      machine: "स्टॉक खरीद", qty: rnd(q), unit: p.unit, amt: amt, payMode: pm, note: nt
    });

    if (addExp && amt > 0) {
      D.expenses.unshift({
        id: "EXP-PT-" + ts, dateISO: iso, date: ds, timestamp: ts,
        tractorId: 0, tractorName: "पार्ट्स / मरम्मत", cat: "मरम्मत", payMode: pm,
        amt: amt, litre: 0,
        note: p.name + (p.size ? " (" + p.size + ")" : "") + (brand ? " [" + brand + "]" : "") + " × " + q + " " + p.unit + (nt ? " — " + nt : "")
      });
    }
    toast("✅ +" + q + " " + p.unit + " " + p.name + " स्टॉक में जुड़ा!");
  } else {
    var mach = $("paMach").value || "धान मशीन 1";
    var prevLife = getPartPrevFitLife(p.id, mach, iso);
    p.qty = rnd(Math.max(0, (+p.qty || 0) - q));

    D.partsHistory.unshift({
      id: "PH-" + ts, dateISO: iso, dateDisplay: ds, timestamp: ts,
      type: "use", partId: p.id, partName: p.name, partSize: p.size || "", brand: brand,
      machine: mach, qty: rnd(q), unit: p.unit, amt: rnd(q * (+p.rate || 0)), payMode: "स्टॉक", note: nt,
      prevLifeDays: prevLife ? prevLife.days : null,
      prevLifeQtl: prevLife ? prevLife.qtl : null,
      prevBrand: prevLife ? prevLife.prevBrand : ""
    });

    if (prevLife) {
      toast("🔧 फिटिंग सेव! पिछला " + p.name + " " + prevLife.days + " दिन (" + prevLife.qtl + " Qtl) चला");
    } else {
      toast("🔧 " + mach + " में " + p.name + " फिटिंग दर्ज!");
    }
  }

  saveLoc(); hide("partActModal"); renderParts(); refDash();
  if (navigator.onLine) syncCloud(true);
}

function delPartHist(id) {
  ensurePartsData();
  var idx = D.partsHistory.findIndex(function (x) { return x.id === id; });
  if (idx === -1) return;
  var h = D.partsHistory[idx];
  confirmBox('"' + h.partName + '" की यह एंट्री हटाएँ? (स्टॉक अपने आप वापस समायोजित हो जाएगा)', function () {
    var p = D.parts.find(function (x) { return x.id === h.partId; });
    if (p) {
      if (h.type === "in") p.qty = rnd(Math.max(0, (+p.qty || 0) - (+h.qty || 0)));
      else p.qty = rnd((+p.qty || 0) + (+h.qty || 0));
    }
    D.partsHistory.splice(idx, 1);
    saveLoc(); renderParts();
    toast("🗑️ इतिहास हट गया व स्टॉक अपडेट!");
    if (navigator.onLine) syncCloud(true);
  });
}

function renderParts() {
  ensurePartsData();
  var box = $("ptStockList");
  if (!box) return;

  var catF = $("ptFilCat") ? $("ptFilCat").value : "";
  var q = ($("ptSrch") ? $("ptSrch").value : "").trim().toLowerCase();

  var lowCnt = 0;
  D.parts.forEach(function (p) {
    if ((+p.minQty || 0) > 0 && (+p.qty || 0) <= (+p.minQty || 0)) lowCnt++;
  });
  if ($("ptLowBadge")) {
    $("ptLowBadge").innerText = lowCnt > 0 ? ("⚠️ " + lowCnt + " कम स्टॉक") : "✅ स्टॉक ठीक";
    $("ptLowBadge").style.background = lowCnt > 0 ? "#fee2e2" : "#dcfce7";
    $("ptLowBadge").style.color = lowCnt > 0 ? "#dc2626" : "#15803d";
  }

  var list = D.parts.filter(function (p) {
    if (catF && p.cat !== catF) return false;
    if (q && ((p.name + " " + (p.size || "") + " " + (p.cat || "") + " " + (p.note || "") + " " + (p.lastBrand || "")).toLowerCase().indexOf(q) === -1)) return false;
    return true;
  });

  box.innerHTML = !list.length
    ? '<div style="text-align:center;color:#94a3b8;font-size:12px;padding:12px">कोई पार्ट नहीं मिला</div>'
    : list.map(function (p) {
      var isLow = (+p.minQty || 0) > 0 && (+p.qty || 0) <= (+p.minQty || 0);
      var catBg = p.cat === "ट्रैक्टर" ? "#dbeafe;color:#1e40af"
        : (p.cat === "धान मशीन" ? "#dcfce7;color:#166534"
        : (p.cat === "बेयरिंग" ? "#f3e8ff;color:#6b21a8"
        : (p.cat === "बेल्ट" ? "#fef3c7;color:#92400e" : "#e2e8f0;color:#334155")));
      var fit = getLatestFitInfo(p.id);
      var fitLine = fit
        ? '<div style="font-size:10px;color:#0369a1;background:#f0f9ff;border:1px solid #bae6fd;border-radius:5px;padding:3px 6px;margin-top:4px;font-weight:700">' +
            '⏱️ चालू लाइफ (' + fit.machine + '): ' + fit.days + ' दिन • ' + fit.qtl + ' Qtl' +
            (fit.brand ? (' • 🏷️ ' + fit.brand) : '') +
          '</div>'
        : '';
      return '<div class="txi" style="flex-direction:column;align-items:stretch;gap:6px">' +
        '<div class="fl" style="align-items:flex-start">' +
          '<div style="min-width:0">' +
            '<strong style="font-size:13px">' + p.name + '</strong> ' +
            (p.size ? '<span style="font-size:10px;background:#f1f5f9;border:1px solid #cbd5e1;padding:1px 5px;border-radius:4px;font-weight:800">' + p.size + '</span>' : '') +
            '<div style="margin-top:3px;display:flex;gap:4px;flex-wrap:wrap">' +
              '<span style="font-size:9.5px;font-weight:800;padding:1px 5px;border-radius:4px;background:' + catBg + '">' + p.cat + '</span>' +
              (p.rate > 0 ? '<span style="font-size:10px;color:#475569;font-weight:700">₹' + p.rate + '/' + p.unit + '</span>' : '') +
              (p.note ? '<span style="font-size:10px;color:#64748b">• ' + p.note + '</span>' : '') +
            '</div>' + fitLine +
          '</div>' +
          '<div style="text-align:right;flex-shrink:0">' +
            '<div style="font-size:14.5px;font-weight:900;color:' + (isLow ? "#dc2626" : "#15803d") + '">' + p.qty + ' ' + p.unit + '</div>' +
            (isLow ? '<span style="font-size:9px;background:#fee2e2;color:#dc2626;padding:1px 4px;border-radius:4px;font-weight:800">कम स्टॉक!</span>' : '<span style="font-size:9px;color:#64748b">न्यूनतम: ' + (p.minQty || 0) + '</span>') +
          '</div>' +
        '</div>' +
        '<div class="fl">' +
          '<div style="display:flex;gap:5px">' +
            '<button type="button" class="bsm" style="background:#16a34a" onclick="openPartAct(\'' + p.id + '\',\'in\')">+ खरीदें</button>' +
            '<button type="button" class="bsm" style="background:#2563eb" onclick="openPartAct(\'' + p.id + '\',\'use\')">🔧 लगाएँ</button>' +
          '</div>' +
          '<div style="display:flex;gap:4px">' +
            '<button type="button" class="ib ie" onclick="editPart(\'' + p.id + '\')">✏️</button>' +
            '<button type="button" class="ib id" onclick="delPart(\'' + p.id + '\')">🗑️</button>' +
          '</div>' +
        '</div></div>';
    }).join("");

  if (expM === "parts" && $("eList")) {
    $("eList").innerHTML = !D.partsHistory.length
      ? '<div style="text-align:center;color:#94a3b8;font-size:12px;padding:10px">अभी कोई पार्ट खरीद या फिटिंग दर्ज नहीं है</div>'
      : D.partsHistory.slice(0, 35).map(function (h) {
        var isIn = h.type === "in";
        var lifeTag = (!isIn && h.prevLifeDays !== null && h.prevLifeDays !== undefined)
          ? '<br><span style="font-size:9.5px;color:#15803d;font-weight:800">⏱️ पिछला' + (h.prevBrand ? ' (' + h.prevBrand + ')' : '') + ' चला: ' + h.prevLifeDays + ' दिन | ' + (h.prevLifeQtl || 0) + ' Qtl</span>'
          : '';
        return '<div class="txi"><div><strong>' + (isIn ? "🛒 " : "🔧 ") + h.partName + (h.partSize ? " (" + h.partSize + ")" : "") + '</strong> ' +
          '<span style="font-size:9.5px;background:' + (isIn ? "#dcfce7;color:#166534" : "#dbeafe;color:#1e40af") + ';padding:1px 5px;border-radius:4px;font-weight:800">' + (isIn ? "खरीद" : h.machine) + '</span>' +
          (h.brand ? ' <span style="font-size:9.5px;background:#fef3c7;color:#92400e;padding:1px 4px;border-radius:4px;font-weight:800">🏷️ ' + h.brand + '</span>' : '') + '<br>' +
          '<span style="font-size:10px;color:#64748b">' + (h.dateDisplay || h.dateISO) + ' | ' + (isIn ? "+" : "-") + h.qty + ' ' + (h.unit || "पीस") +
          (h.amt > 0 ? " | ₹" + h.amt : "") + (h.note ? " | " + h.note : "") + '</span>' + lifeTag + '</div>' +
          '<button type="button" class="ib id" onclick="delPartHist(\'' + h.id + '\')">🗑️</button></div>';
      }).join("");
  }
}
