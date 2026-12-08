/* =========================================================
 * js_kutai.js — धान कुटाई, ऑटो 1-बार दैनिक फिक्स हाजिरी, छूट व बिल
 * ========================================================= */

function selTr(i) {
  trId = i;
  $('trB1').className = i === 1 ? 'trbtn act' : 'trbtn';
  $('trB2').className = i === 2 ? 'trbtn act' : 'trbtn';
}

function setCMode(m) {
  cMode = m;
  $('bCMode1').className = m === 'select' ? 'tbtn act' : 'tbtn';
  $('bCMode2').className = m === 'new' ? 'tbtn act' : 'tbtn';
  $('bxCOld').style.display = m === 'select' ? 'block' : 'none';
  $('bxCNew').style.display = m === 'new' ? 'block' : 'none';
  if (m === 'new') {
    $('lOldDue').innerText = "₹0 (नया)";
    $('lCPaddy').style.display = 'none';
  } else {
    onCustChg();
  }
  recalc();
}

function getEffectiveOldDue(cust) {
  if (!cust) return 0;
  var bal = +cust.currentBalance || 0;
  if (edTxId) {
    var oldTx = D.transactions.find(function(x) { return x.id === edTxId; });
    if (oldTx && (oldTx.custId === cust.id || (!oldTx.custId && oldTx.custName === cust.name))) {
      bal = rnd(bal - ((+oldTx.charge || 0) - (+oldTx.paid || 0)));
    }
  }
  return bal;
}

function onCustChg() {
  if (cMode === 'new') return;
  var c = D.customers.find(function(x) { return x.id === $('sCust').value; });
  $('lOldDue').innerText = c ? "₹" + getEffectiveOldDue(c) : "₹0";
  var pt = c ? pTxt(c.paddyQty, c.paddyUnit) : "";
  $('lCPaddy').innerText = "🌾 " + pt;
  $('lCPaddy').style.display = pt ? 'inline-block' : 'none';
  recalc();
}

function fKg() {
  return role === 'staff' ? (+D.settings.teenaKg || 15) : (+$('iTnKg').value || +D.settings.teenaKg || 15);
}

function fRt() {
  return role === 'staff' ? (+D.settings.ratePerQuintal || 200) : ($('iRt').value === "" ? (+D.settings.ratePerQuintal || 200) : +$('iRt').value);
}

function onTnIn() {
  var v = $('iTn').value;
  $('iQt').value = v === "" ? "" : ((+v * fKg()) / 100).toFixed(2);
  recalc();
}

function onQtIn() {
  var v = $('iQt').value;
  $('iTn').value = v === "" ? "" : rnd((+v * 100) / fKg());
  recalc();
}

function onKgRt() {
  if (role === 'staff') {
    $('iTnKg').value = D.settings.teenaKg;
    $('iRt').value = D.settings.ratePerQuintal;
    return;
  }
  if ($('iTn').value !== "") {
    $('iQt').value = ((+$('iTn').value * fKg()) / 100).toFixed(2);
  }
  recalc();
}

function slotW(sl, qt) {
  var w = D.workers.find(function(x) { return x.id === $('sW' + sl).value; });
  if (!w) return { w: null, r: 0, c: 0, t: "" };
  if (w.payType === 'fixed') return { w: w, r: 0, c: 0, t: w.name.split(" ")[0] + ": फिक्स (₹" + (w.fixedRate || 0) + "/" + (w.fixedPeriod || "दिन") + ")" };
  var r = role === 'staff' ? (+w.rate || 0) : (+$('iWR' + sl).value || 0);
  var c = rnd(qt * r);
  return { w: w, r: r, c: c, t: w.name.split(" ")[0] + ": ₹" + c };
}

function recalc() {
  var tn = +$('iTn').value || 0, qt = +$('iQt').value || 0;
  var pc = +$('iCash').value || 0, pu = +$('iUpi').value || 0, pd = rnd(pc + pu);
  var kg = fKg(), rt = fRt();

  var gross = rnd(qt * rt);
  var disc = role === 'staff' ? 0 : Math.max(0, +$('iDisc').value || 0);
  if (disc > gross) disc = gross;
  var ch = rnd(gross - disc);
  calcChg = ch;

  var s1 = slotW(1, qt), s2 = slotW(2, qt), pts = [];
  if (s1.w) pts.push(s1.t);
  if (s2.w) pts.push(s2.t);
  var tl = rnd(s1.c + s2.c);

  $('lLabC').innerText = !pts.length ? "कोई नहीं" : pts.join(" | ") + (tl > 0 ? " (कुल ₹" + tl + ")" : "");
  $('lWt').innerText = tn + " टीना | " + qt.toFixed(2) + " कुंतल (" + rnd(qt * 100) + " Kg)";
  $('lRtTxt').innerText = "₹" + rt + "/कुंतल (₹" + rnd((rt * kg) / 100) + "/टीना @ " + kg + " Kg)";

  if (disc > 0) {
    $('rowDisc').style.display = 'flex';
    $('lDiscVal').innerText = "-₹" + disc + " (कुल बिल ₹" + gross + ")";
  } else {
    $('rowDisc').style.display = 'none';
  }

  $('lChg').innerText = "₹" + ch;
  $('lPaidSub').innerText = "आज जमा: ₹" + pd + ((pc > 0 || pu > 0) ? " (नकद ₹" + pc + " + UPI ₹" + pu + ")" : "");

  if (ch > 0) {
    $('bxQr').style.display = 'block';
    $('bAutoUpi').innerText = "✓ पूरा शुल्क (₹" + ch + ") UPI में भरें";
    var upiData = "upi://pay?pa=" + encodeURIComponent((D.settings.upiId || "").trim()) +
      "&pn=" + encodeURIComponent(D.settings.shopName || "") + "&am=" + ch + "&cu=INR";
    $('imgQr').src = (typeof makeQrUrl === 'function') ? makeQrUrl(upiData, 180) : ("https://quickchart.io/qr?size=180&text=" + encodeURIComponent(upiData));
  } else {
    $('bxQr').style.display = 'none';
  }

  var od = 0;
  if (cMode === 'select') {
    var c = D.customers.find(function(x) { return x.id === $('sCust').value; });
    if (c) od = getEffectiveOldDue(c);
  }
  var fb = rnd(od + ch - pd);
  $('lFinDue').innerText = "₹" + Math.abs(fb);
  $('lFinDue').style.color = fb >= 0 ? "#dc2626" : "#16a34a";
  $('lFinTag').innerText = fb >= 0 ? "बाकी" : "एडवांस";
}

function fillUpi() {
  if (calcChg <= 0) return;
  $('iCash').value = "";
  $('iUpi').value = calcChg;
  recalc();
}

function revTx(tx) {
  var c = D.customers.find(function(x) { return x.id === tx.custId || (!tx.custId && x.name === tx.custName); });
  if (c) {
    c.currentBalance = rnd((+c.currentBalance || 0) - ((+tx.charge || 0) - (+tx.paid || 0)));
  }
  D.workerLedger = D.workerLedger.filter(function(l) {
    return !(l.txId && l.txId === tx.id) && !(tx.timestamp && l.id.indexOf("-" + tx.timestamp) !== -1);
  });
  normW();
}

function startFreshMilling() {
  cancelEditTx();
  switchTab('newEntry');
}

function editTx(id) {
  if (role === 'staff') { alertBox("आप एडमिन नहीं हैं। पुरानी एंट्री एडिट नहीं कर सकते।", "🔒"); return; }
  var t = D.transactions.find(function(x) { return x.id === id; }); if (!t) return;

  edTxId = id;
  clearActBk();
  $('txEBan').style.display = 'flex';
  $('entTitle').innerText = '✏️ कुटाई एडिट करें';
  $('bSaveTx').innerText = '💾 बदलाव सेव करें';

  selTr(+t.tractorId || 1);
  $('sW1').value = t.workerId || "";
  $('sW2').value = t.workerId2 || "";
  onWChg(1); onWChg(2);
  if (t.workerRate1 > 0 && !$('iWR1').readOnly) $('iWR1').value = t.workerRate1;
  if (t.workerRate2 > 0 && !$('iWR2').readOnly) $('iWR2').value = t.workerRate2;

  setCMode('select');
  var c = D.customers.find(function(x) { return x.id === t.custId || x.name === t.custName; });
  if (c) $('sCust').value = c.id;
  onCustChg();

  $('iTnKg').value = t.teenaKg || D.settings.teenaKg;
  $('iRt').value = t.rate || D.settings.ratePerQuintal;
  $('iDisc').value = (+t.discount > 0) ? t.discount : "";
  $('iTn').value = t.teena;
  $('iQt').value = t.quintal;

  var pc = t.paidCash !== undefined ? +t.paidCash : (t.mode === "नकद" ? +t.paid : 0);
  var pu = t.paidUpi !== undefined ? +t.paidUpi : (t.mode === "UPI" ? +t.paid : 0);
  $('iCash').value = pc > 0 ? pc : "";
  $('iUpi').value = pu > 0 ? pu : "";
  $('iNt').value = t.note || "";

  recalc();
  switchTab('newEntry');
}

function cancelEditTx() {
  edTxId = null;
  $('txEBan').style.display = 'none';
  $('entTitle').innerText = '🌾 नई धान कुटाई';
  $('bSaveTx').innerText = '💾 हिसाब सुरक्षित करें';
  ['iTn', 'iQt', 'iDisc', 'iCash', 'iUpi', 'iNt'].forEach(function(k) { $(k).value = ""; });
  $('iTnKg').value = D.settings.teenaKg;
  $('iRt').value = D.settings.ratePerQuintal;
  onCustChg();
  recalc();
}

function delTx(id) {
  if (role === 'staff') { alertBox("आप एडमिन नहीं हैं।", "🔒"); return; }
  var idx = D.transactions.findIndex(function(x) { return x.id === id; }); if (idx === -1) return;
  confirmBox('"' + D.transactions[idx].custName + '" की ₹' + D.transactions[idx].charge + ' एंट्री डिलीट करें? (ग्राहक बकाया व टीम पासबुक अपने आप सही हो जाएगी)', function() {
    revTx(D.transactions[idx]);
    D.transactions.splice(idx, 1);
    saveLoc(); renderWList(); renderCusts(); refDash();
    toast("🗑️ एंट्री डिलीट व खाते अपडेट!");
    if (navigator.onLine) syncCloud(true);
  });
}

function saveEntry() {
  var tn = +$('iTn').value || 0, qt = +$('iQt').value || 0;
  if (tn <= 0 && qt <= 0) { alertBox("टीना या कुंतल दर्ज करें।", "⚠️"); return; }

  var kg = fKg(), rt = fRt();
  var gross = rnd(qt * rt);
  var disc = role === 'staff' ? 0 : Math.max(0, +$('iDisc').value || 0);
  if (disc > gross) disc = gross;
  var ch = rnd(gross - disc);

  var pc = +$('iCash').value || 0, pu = +$('iUpi').value || 0, pd = rnd(pc + pu);
  var nt = $('iNt').value.trim();
  var md = (pc > 0 && pu > 0) ? "नकद+UPI" : (pu > 0 ? "UPI" : (pc > 0 ? "नकद" : "उधार"));

  var iso = offISO(0), ds = dispISO(iso).s, ts = Date.now(), txId = "TX-" + ts;

  if (edTxId) {
    var oi = D.transactions.findIndex(function(x) { return x.id === edTxId; });
    if (oi !== -1) {
      var ot = D.transactions[oi];
      iso = recISO(ot); ds = ot.date || dispISO(iso).s; ts = ot.timestamp || ts; txId = ot.id;
      revTx(ot);
      D.transactions.splice(oi, 1);
    }
  }

  var c = null;
  if (cMode === 'new') {
    var nm = $('ncN').value.trim();
    if (!nm) { alertBox("नए ग्राहक का नाम लिखें।", "⚠️"); return; }
    c = {
      id: "CUST-" + Date.now(), name: nm, phone: $('ncP').value.trim() || "-",
      village: $('ncV').value.trim() || "-", paddyQty: $('ncQ').value.trim(),
      paddyUnit: $('ncU').value, currentBalance: 0, promiseDate: "", gps: "", dueSinceISO: ""
    };
    D.customers.push(c);
  } else {
    c = D.customers.find(function(x) { return x.id === $('sCust').value; }) || D.customers[0];
  }

  var s1 = slotW(1, qt), s2 = slotW(2, qt), wn = [], tlr = 0, tlc = 0;
  [s1, s2].forEach(function(s, i) {
    if (!s.w) return;
    // दैनिक फिक्स सदस्य की उस दिन की मजदूरी 1 ही बार जुड़ेगी (10 काम करने पर भी सिर्फ 1 बार)
    if (typeof ensureDailyFixedWageOnce === 'function') {
      ensureDailyFixedWageOnce(s.w, iso, ds);
    }
    var pn = (i === 0 && s2.w) ? " + " + s2.w.name : ((i === 1 && s1.w) ? " + " + s1.w.name : "");
    if (s.w.payType !== 'fixed') {
      wn.push(s.w.name + " (₹" + s.r + ")");
      tlr = rnd(tlr + s.r); tlc = rnd(tlc + s.c);
      D.workerLedger.push({
        id: "WL-" + (i + 1) + "-" + ts + "-" + i, txId: txId, dateISO: iso, dateDisplay: ds,
        workerId: s.w.id, workerName: s.w.name, type: "kutai", quintal: rnd(qt),
        rate: s.r, credit: s.c, debit: 0, note: "ग्राहक: " + c.name + (pn ? " (पेयर" + pn + ")" : "")
      });
    } else {
      wn.push(s.w.name + " (फिक्स)");
      D.workerLedger.push({
        id: "WL-" + (i + 1) + "-" + ts + "-" + i, txId: txId, dateISO: iso, dateDisplay: ds,
        workerId: s.w.id, workerName: s.w.name, type: "kutai", quintal: rnd(qt),
        rate: 0, credit: 0, debit: 0, note: "ग्राहक: " + c.name + " (फिक्स)"
      });
    }
  });
  if (s1.w || s2.w) normW();

  var od = +c.currentBalance || 0;
  var fb = rnd(od + ch - pd);
  c.currentBalance = fb;
  if (fb > 0 && !c.dueSinceISO) c.dueSinceISO = iso;
  if (fb <= 0) { c.promiseDate = ""; c.dueSinceISO = ""; }

  if (actBkId) {
    var bk = D.bookings.find(function(x) { return x.id === actBkId; });
    if (bk) bk.status = "DONE";
    clearActBk();
  }

  var tNm = trId === 1 ? (D.settings.t1Model + " (" + D.settings.t1Veh + ")") : (D.settings.t2Model + " (" + D.settings.t2Veh + ")");
  var tx = {
    id: txId, dateISO: iso, date: ds, timestamp: ts,
    tractorId: trId, tractorName: tNm,
    workerId: s1.w ? s1.w.id : "", workerId2: s2.w ? s2.w.id : "",
    workerRate1: s1.r, workerRate2: s2.r,
    workerName: wn.length ? wn.join(" + ") : "-",
    workerRate: tlr, laborCost: tlc,
    custId: c.id, custName: c.name, custPhone: c.phone,
    teena: rnd(tn), teenaKg: kg, weightKg: rnd(qt * 100), quintal: rnd(qt),
    rate: rt, grossCharge: gross, discount: disc, charge: ch,
    oldDue: od, paidCash: pc, paidUpi: pu, paid: pd, finalBal: fb, mode: md, note: nt
  };

  D.transactions.unshift(tx);
  D.transactions.sort(function(a, b) { return (b.timestamp || 0) - (a.timestamp || 0); });
  saveLoc();

  ['ncN', 'ncP', 'ncV', 'ncQ'].forEach(function(k) { $(k).value = ""; });
  $('bxQr').style.display = 'none';
  cancelEditTx(); setCMode('select'); updCustDD(); updVilFil(); renderBookings(); renderWList();
  if (typeof renderAttendance === 'function') renderAttendance();
  refDash();
  showBill(tx);

  if (navigator.onLine) syncCloud(true);
  else toast("💾 ऑफलाइन: डेटा फोन में सेव है");
}

function showBill(tx) {
  var pb = "₹" + tx.paid + ((tx.paidCash > 0 && tx.paidUpi > 0) ? " [नकद ₹" + tx.paidCash + " + UPI ₹" + tx.paidUpi + "]" : " (" + tx.mode + ")");
  var discHtml = (+tx.discount > 0) ? ("<br><strong>कुल बिल:</strong> ₹" + (tx.grossCharge || rnd(tx.charge + tx.discount)) + " | <strong>छूट:</strong> -₹" + tx.discount) : "";
  var discWa = (+tx.discount > 0) ? ("\nकुल बिल: ₹" + (tx.grossCharge || rnd(tx.charge + tx.discount)) + " | छूट: -₹" + tx.discount) : "";

  $('bmH').innerText = "हिसाब सुरक्षित हो गया!";
  $('bmS').innerText = D.settings.shopName;
  $('bmTxt').innerHTML =
    "<strong>🚜 ट्रैक्टर:</strong> " + tx.tractorName + "<br>" +
    (role === 'owner' && tx.workerName !== '-' ? "<strong>👷 पेयर:</strong> " + tx.workerName + "<br>" : "") +
    "<strong>ग्राहक:</strong> " + tx.custName + "<br>" +
    "<strong>माप:</strong> " + tx.teena + " टीना (" + tx.quintal.toFixed(2) + " Qtl)" +
    discHtml +
    "<br><strong>शुद्ध शुल्क:</strong> ₹" + tx.charge + " | <strong>जमा:</strong> " + pb + "<br>" +
    "<strong>अंतिम बाकी:</strong> <strong style='color:" + (tx.finalBal > 0 ? "#dc2626" : "#16a34a") + "'>₹" + tx.finalBal + "</strong>";

  var wm = "🌾 *" + D.settings.shopName + "* 🌾\nधान कुटाई बिल\n------------\n🚜 " + tx.tractorName +
    "\n👤 " + tx.custName + "\n📅 " + tx.date + "\n📦 " + tx.teena + " टीना (" + tx.quintal.toFixed(2) + " Qtl)" +
    discWa + "\n💰 शुद्ध शुल्क: ₹" + tx.charge + "\nपुराना बाकी: ₹" + tx.oldDue + "\nजमा: " + pb +
    "\n*अंतिम बाकी: ₹" + tx.finalBal + "*\nधन्यवाद! 🙏";

  var ph = (tx.custPhone || "").replace(/\D/g, "");
  $('bmWa').href = (ph.length >= 10 ? "https://api.whatsapp.com/send?phone=91" + ph + "&text=" : "https://api.whatsapp.com/send?text=") + encodeURIComponent(wm);
  if (ph.length >= 10) { $('bmCl').href = "tel:" + ph; $('bmCl').style.display = "flex"; } else $('bmCl').style.display = "none";
  show('billModal');
}

function closeBill() {
  hide('billModal');
  switchTab(role === 'staff' ? 'booking' : 'dashboard');
}
