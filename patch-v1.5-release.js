"use strict";

/* TripDay v1.5 — time ranges, schedule budgets, and business trip PDF export. */
const normalizeTripV14ForV15 = normalizeTrip;
normalizeTrip = function (target) {
  const normalized = normalizeTripV14ForV15(target);
  normalized.items = Array.isArray(normalized.items) ? normalized.items : [];
  normalized.items.forEach((item) => {
    item.endTime = typeof item.endTime === "string" ? item.endTime : "";
    const parsed = Number(String(item.budget ?? "").replace(/[^0-9.-]/g, ""));
    item.budget = Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : 0;
  });
  return normalized;
};

const convertLegacyItemV14ForV15 = convertLegacyItemV11;
convertLegacyItemV11 = function (raw) {
  const item = convertLegacyItemV14ForV15(raw);
  item.endTime = typeof raw?.endTime === "string" ? raw.endTime : "";
  const parsed = Number(String(raw?.budget ?? "").replace(/[^0-9.-]/g, ""));
  item.budget = Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : 0;
  return item;
};

function durationMinutesV15(startTime, endTime) {
  const pattern = /^(\d{1,2}):(\d{2})$/;
  const startMatch = String(startTime || "").match(pattern);
  const endMatch = String(endTime || "").match(pattern);
  if (!startMatch || !endMatch) return null;
  const start = Number(startMatch[1]) * 60 + Number(startMatch[2]);
  const end = Number(endMatch[1]) * 60 + Number(endMatch[2]);
  if (start > 1439 || end > 1439) return null;
  const difference = end - start;
  return difference < 0 ? difference + 1440 : difference;
}

function durationLabelV15(item) {
  if (!item || item.cat !== "move") return "";
  const minutes = durationMinutesV15(item.time, item.endTime);
  return minutes === null ? "" : ` (${minutes}분 소요)`;
}

function formatBudgetV15(amount) {
  const value = Math.max(0, Math.round(Number(amount) || 0));
  return `${value.toLocaleString("ko-KR")}원`;
}

itemCardHtml = function (it) {
  const category = CATEGORIES[it.cat] || CATEGORIES.etc;
  const attachments = Array.isArray(it.attachments) ? it.attachments : [];
  const moveBadge = it.move
    ? `<span class="badge">${escapeHtml(it.move)}${escapeHtml(durationLabelV15(it))}</span>`
    : "";
  const budgetBadge = Number(it.budget) > 0
    ? `<span class="badge budget-badge">💰 ${escapeHtml(formatBudgetV15(it.budget))}</span>`
    : "";
  const alarmBadge = it.alarm
    ? `<span class="badge alarm">🔔 ${escapeHtml(it.alarm)}</span>`
    : "";
  return `<article class="schedule-card" data-item="${escapeHtml(it.id)}">
    <div class="category-icon" style="background:${category.bg};color:${category.fg}">${category.emoji}</div>
    <div class="schedule-body">
      <div class="schedule-top"><span class="schedule-time">${escapeHtml(it.time || "시간 미정")}</span><span class="schedule-name">${escapeHtml(it.name)}</span></div>
      <div class="schedule-meta">${moveBadge}${budgetBadge}${alarmBadge}</div>
      ${it.memo ? `<div class="schedule-memo">${escapeHtml(it.memo)}</div>` : ""}
      <div class="card-actions">
        ${it.place || it.mapUrl ? '<button class="maps-action" type="button">🧭 길찾기</button>' : ""}
        <button class="calendar-action" type="button">📅 캘린더</button>
        ${attachments.length ? `<button class="file-action" type="button">📎 ${attachments.length}</button>` : ""}
        <button class="edit-action" type="button">편집</button>
        <button class="delete-action" type="button">삭제</button>
      </div>
    </div>
  </article>`;
};

const openItemEditorV14ForV15 = openItemEditor;
openItemEditor = function (itemId, day) {
  const result = openItemEditorV14ForV15(itemId, day);
  const item = itemId ? trip.items.find((entry) => entry.id === itemId) : null;
  document.getElementById("itemEndTime").value = item?.endTime || "";
  document.getElementById("itemBudget").value = Number(item?.budget) > 0 ? String(item.budget) : "";
  return result;
};

saveItem = function () {
  const name = value("itemName");
  if (!name) return toast("일정 이름을 입력해주세요");
  const old = editingItemId ? trip.items.find((entry) => entry.id === editingItemId) : null;
  const itemId = old ? old.id : makeId("item-");
  const startTime = value("itemTime");
  const endTime = value("itemEndTime");
  if (endTime && !startTime) return toast("종료 시간을 입력하려면 시작 시간을 먼저 입력해주세요");
  const parsedBudget = Number(String(value("itemBudget")).replace(/,/g, ""));
  const item = {
    id: itemId,
    day: value("itemDay"),
    time: startTime,
    endTime,
    name,
    cat: selectedCategory,
    place: value("itemPlace"),
    mapUrl: value("itemMapUrl"),
    move: value("itemMove"),
    budget: Number.isFinite(parsedBudget) && parsedBudget > 0 ? Math.round(parsedBudget) : 0,
    alarm: value("itemAlarm"),
    memo: value("itemMemo"),
    attachments: attachmentBuffer.map((attachment) => ({ ...attachment })),
  };
  const oldPlace = old ? (old.place || old.name) : "";
  if (old && oldPlace === (item.place || item.name) && old.lat != null) {
    item.lat = old.lat;
    item.lng = old.lng;
    item.geoTried = old.geoTried;
  }
  if (old) trip.items[trip.items.findIndex((entry) => entry.id === itemId)] = item;
  else trip.items.push(item);
  save();
  activeDay = item.day;
  if (window.TripDayNative) {
    TripDayNative.cancelAlarm(itemId);
    if (item.alarm) TripDayNative.scheduleAlarm(itemId, item.name, item.day, item.alarm, item.memo || "일정 시간이 되었어요");
  }
  closeSheet();
  renderAll();
  toast(old ? "일정을 수정했어요" : "일정을 추가했어요 ✓");
  if (item.lat == null && (item.place || item.name)) geocodeItem(item);
};

function totalScheduleBudgetV15() {
  return (trip.items || []).reduce((total, item) => total + (Number(item.budget) || 0), 0);
}

function savedTravelerV15() {
  try {
    const parsed = JSON.parse(localStorage.getItem("tripday_business_traveler_v1") || "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch (error) {
    return {};
  }
}

function businessTripPeriodV15() {
  const tripDays = buildDays(trip);
  if (!tripDays.length) return "";
  const start = parseDate(trip.start);
  const end = parseDate(trip.end);
  return `${businessDateV15(start)} ~ ${businessDateV15(end)} (${tripDays.length}일간)`;
}

function openBusinessTripExport() {
  closeSheet();
  window.setTimeout(() => {
    const stored = savedTravelerV15();
    document.getElementById("businessTripSummary").innerHTML = `<strong>${escapeHtml(trip.title || "여행")}</strong>${escapeHtml(businessTripPeriodV15())}<br>일정 ${trip.items.length}개 · 교통편 ${(trip.transports || []).length}개 · 입력 예산 ${escapeHtml(formatBudgetV15(totalScheduleBudgetV15()))}`;
    document.getElementById("travelerName").value = stored.name || "";
    document.getElementById("travelerDepartment").value = stored.department || "";
    document.getElementById("travelerPosition").value = stored.position || "";
    document.getElementById("travelerContact").value = stored.contact || "";
    showSheet("businessTripSheet");
  }, 180);
}

function businessDocumentNumberV15(now) {
  const part = (number, length = 2) => String(number).padStart(length, "0");
  const stamp = `${now.getFullYear()}${part(now.getMonth() + 1)}${part(now.getDate())}-${part(now.getHours())}${part(now.getMinutes())}${part(now.getSeconds())}`;
  return `TD-${stamp}-${String(Math.floor(Math.random() * 1000)).padStart(3, "0")}`;
}

function businessDateV15(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}. ${date.getMonth() + 1}. ${date.getDate()}.`;
}

function scheduleDateLabelV15(key) {
  const match = String(key || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return String(key || "");
  const date = parseDate(key);
  return `${Number(match[2])}. ${Number(match[3])}. (${DOW[date.getDay()]})`;
}

function businessTripLocationsV15() {
  const values = [];
  (trip.cities || []).forEach((city) => values.push(city));
  (trip.items || []).forEach((item) => { if (item.place) values.push(item.place); });
  return [...new Set(values.map((entry) => String(entry).trim()).filter(Boolean))].slice(0, 6).join(", ");
}

function businessTripModesV15() {
  const labels = { air: "항공", flight: "항공", train: "기차", ship: "선박" };
  const values = [];
  (trip.transports || []).forEach((transport) => values.push(labels[transport.mode] || transport.mode || "교통편"));
  (trip.items || []).filter((item) => item.cat === "move" && item.move).forEach((item) => values.push(item.move));
  return [...new Set(values.filter(Boolean))].join(", ") || "미정";
}

function budgetClassV15(item) {
  if (item.cat === "move" || item.cat === "flight") return "교통비";
  if (item.cat === "hotel") return "숙박비";
  if (item.cat === "food" || item.cat === "cafe") return "식비";
  return "기타경비";
}

function businessBudgetRowsV15() {
  const groups = { 교통비: [], 숙박비: [], 식비: [], 기타경비: [] };
  (trip.items || []).filter((item) => Number(item.budget) > 0).forEach((item) => groups[budgetClassV15(item)].push(item));
  return Object.keys(groups).map((label) => {
    const items = groups[label];
    return {
      label,
      amount: items.reduce((total, item) => total + Number(item.budget || 0), 0),
      basis: items.map((item) => `${item.name} ${formatBudgetV15(item.budget)}`).join(" / "),
    };
  });
}

function transportRowsV15() {
  const labels = { air: "항공", flight: "항공", train: "기차", ship: "선박" };
  return (trip.transports || []).map((transport) => ({
    date: "",
    time: [transport.departure, transport.arrival].filter(Boolean).join(" ~ "),
    place: [transport.fromCity || transport.fromCode, transport.toCity || transport.toCode].filter(Boolean).join(" → "),
    content: [labels[transport.mode] || "교통편", transport.number].filter(Boolean).join(" "),
    note: transport.memo || "",
  }));
}

function scheduleRowsV15() {
  const rows = (trip.items || []).slice().sort((a, b) => String(a.day || "").localeCompare(String(b.day || "")) || String(a.time || "").localeCompare(String(b.time || ""))).map((item) => ({
    date: scheduleDateLabelV15(item.day),
    time: item.endTime ? `${item.time || ""} ~ ${item.endTime}` : (item.time || ""),
    place: item.place || (item.cat === "move" ? item.move : ""),
    content: [item.name, item.memo].filter(Boolean).join(" — "),
    note: Number(item.budget) > 0 ? formatBudgetV15(item.budget) : "",
  }));
  return [...transportRowsV15(), ...rows];
}

function businessTripHtmlV15(traveler, documentNumber, exportedAt) {
  const h = escapeHtml;
  const rows = scheduleRowsV15();
  const fallbackRows = rows.length ? rows : [{ date: "", time: "", place: "", content: "", note: "" }];
  const scheduleHtml = fallbackRows.map((row) => `<tr><td>${h(row.date)}</td><td>${h(row.time)}</td><td>${h(row.place)}</td><td class="left">${h(row.content)}</td><td>${h(row.note)}</td></tr>`).join("");
  const budgetRows = businessBudgetRowsV15();
  const total = budgetRows.reduce((sum, row) => sum + row.amount, 0);
  const budgetHtml = budgetRows.map((row) => `<tr><th>${h(row.label)}</th><td class="left">${h(row.basis)}</td><td class="amount">${h(row.amount ? formatBudgetV15(row.amount) : "-")}</td></tr>`).join("");
  const attachmentNames = (trip.items || []).flatMap((item) => (item.attachments || []).map((file) => file.name));
  const purpose = String(trip.note || "").trim();
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>${h(trip.title || "출장 계획서")}</title><style>
    @font-face{font-family:HCRBatang;src:url('hcr-batang.ttf') format('truetype');font-weight:400}
    @page{size:A4;margin:11mm 13mm 12mm}*{box-sizing:border-box}html,body{margin:0;padding:0;color:#111;background:#fff;font-family:HCRBatang,'HCR Batang','Batang',serif;font-size:9.1pt;line-height:1.38;-webkit-print-color-adjust:exact}
    .page{position:relative;min-height:273mm;padding-bottom:12mm}.break{break-after:page;page-break-after:always}.form-no{font-size:8pt;color:#444}.top{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:4mm}.approval{width:74mm;margin-left:auto}.approval th,.approval td{height:9mm;padding:1mm;text-align:center}.approval th{width:10mm;background:#f3f3f3}.approval td{width:16mm}
    h1{margin:2mm 0 7mm;text-align:center;font-size:22pt;letter-spacing:7px;font-weight:600}h2{margin:5mm 0 2mm;font-size:12pt;border-left:3px solid #555;padding-left:3mm}p{margin:2mm 0}.lead{margin:5mm 1mm}.small{font-size:8pt;color:#444}.left{text-align:left!important}.amount{text-align:right!important;white-space:nowrap}
    table{width:100%;border-collapse:collapse;table-layout:fixed}th,td{border:.35mm solid #333;padding:2mm 2.2mm;vertical-align:middle;text-align:center;overflow-wrap:anywhere}th{background:#f2f2f2;font-weight:600}.doc-info{width:88mm;margin-left:auto;font-size:8pt}.doc-info th{width:26mm}.doc-info td{text-align:left}.overview th{width:24mm}.overview td{text-align:left}.purpose{min-height:25mm}.effects{height:20mm}.submit{text-align:right;margin-top:8mm;line-height:1.8}.sign-line{display:inline-block;min-width:42mm;border-bottom:.3mm solid #777;text-align:center;margin-left:3mm}.footer{position:absolute;left:0;right:0;bottom:2mm;border-top:.25mm solid #aaa;padding-top:2mm;text-align:center;font-size:7.5pt;color:#666}
    .schedule th:nth-child(1){width:20mm}.schedule th:nth-child(2){width:25mm}.schedule th:nth-child(3){width:37mm}.schedule th:nth-child(5){width:27mm}.schedule td{height:10mm}.budget th{width:25mm}.budget td:last-child{width:31mm}.prepare td{height:13mm}.box{display:inline-block;width:3.5mm;height:3.5mm;border:.3mm solid #333;margin-right:1.5mm;vertical-align:-.4mm}
  </style></head><body>
  <section class="page break">
    <div class="top"><div class="form-no">[서식 제1호]</div><table class="approval"><tr><th rowspan="2">결<br>재</th><th>담당</th><th>검토</th><th>부서장</th><th>기관장</th></tr><tr><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td></tr></table></div>
    <h1>출장 계획서</h1>
    <table class="doc-info"><tr><th>문서번호</th><td>${h(documentNumber)}</td></tr><tr><th>작성일자</th><td>${h(businessDateV15(exportedAt))}</td></tr><tr><th>공개구분</th><td>□ 공개　□ 부분공개　□ 비공개</td></tr></table>
    <p class="lead">다음과 같이 출장을 실시하고자 하오니 검토하여 주시기 바랍니다.</p>
    <h2>1. 출장 개요</h2>
    <table class="overview"><tr><th>출장명</th><td colspan="3">${h(trip.title || "")}</td></tr><tr><th>출장목적</th><td colspan="3" class="purpose">${h(purpose)}</td></tr><tr><th>출장자</th><td>${h(traveler.name)}</td><th>소속 / 직위</th><td>${h([traveler.department, traveler.position].filter(Boolean).join(" / "))}</td></tr><tr><th>출장기간</th><td colspan="3">${h(businessTripPeriodV15())}</td></tr><tr><th>출장지</th><td colspan="3">${h(businessTripLocationsV15())}</td></tr><tr><th>교통수단</th><td>${h(businessTripModesV15())}</td><th>연락처</th><td>${h(traveler.contact)}</td></tr></table>
    <h2>2. 주요 업무</h2><table><tr><th>구분</th><th>내용</th></tr><tr><td>출장 목적 및 수행 업무</td><td class="left purpose">${h(purpose)}</td></tr><tr><td>기대 효과</td><td class="left effects"></td></tr></table>
    <div class="submit"><strong>${h(businessDateV15(exportedAt))}</strong><br>신청인 <span class="sign-line">${h(traveler.name)}</span> (서명)</div>
    <div class="footer">TripDay에서 작성 · 문서번호 ${h(documentNumber)}</div>
  </section>
  <section class="page">
    <div class="form-no">[붙임] 세부 출장 일정 및 소요 예산</div><h2>1. 세부 일정</h2>
    <table class="schedule"><thead><tr><th>일자</th><th>시간</th><th>장소 / 이동</th><th>주요 내용</th><th>비고</th></tr></thead><tbody>${scheduleHtml}</tbody></table>
    <h2>2. 소요 예산</h2><table class="budget"><thead><tr><th>분류</th><th>산출 근거(일정 이름 및 예산)</th><th>금액</th></tr></thead><tbody>${budgetHtml}<tr><th>합계</th><td class="left">앱에 입력된 일정 예산 합계</td><td class="amount"><strong>${h(formatBudgetV15(total))}</strong></td></tr></tbody></table>
    <p class="small">※ 일비, 예산과목, 재원 및 세부 산출근거는 앱에 별도 입력되지 않아 포함되지 않았습니다.</p>
    <h2>3. 준비 및 확인 사항</h2><table class="prepare"><tr><th>사전 확인</th><td class="left"><span class="box"></span>일정 확인　 <span class="box"></span>교통편 확인　 <span class="box"></span>숙소 확인　 <span class="box"></span>안전·연락망 확인</td></tr><tr><th>첨부 자료</th><td class="left">${h(attachmentNames.join(", "))}</td></tr><tr><th>특이 사항</th><td class="left"></td></tr></table>
    <div class="footer">TripDay 출장 계획서 · ${h(trip.title || "")}</div>
  </section></body></html>`;
}

function createBusinessTripPdf() {
  const traveler = {
    name: value("travelerName"),
    department: value("travelerDepartment"),
    position: value("travelerPosition"),
    contact: value("travelerContact"),
  };
  if (!traveler.name) return toast("출장자 이름을 입력하세요");
  localStorage.setItem("tripday_business_traveler_v1", JSON.stringify(traveler));
  const now = new Date();
  const documentNumber = businessDocumentNumberV15(now);
  const html = businessTripHtmlV15(traveler, documentNumber, now);
  closeSheet();
  if (window.TripDayPrint && typeof TripDayPrint.printPdf === "function") {
    TripDayPrint.printPdf(html, `${trip.title || "출장"}_출장계획서`);
    toast("인쇄 화면에서 ‘PDF로 저장’을 선택하세요");
  } else {
    const preview = window.open("", "_blank");
    if (!preview) return toast("PDF 미리보기를 열 수 없습니다");
    preview.document.open();
    preview.document.write(html);
    preview.document.close();
    preview.focus();
    window.setTimeout(() => preview.print(), 400);
  }
}

store.trips.forEach(normalizeTrip);
selectTrip(store.activeId, true);
save();
renderAll();
