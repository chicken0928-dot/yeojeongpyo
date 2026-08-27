"use strict";

/* TripDay v1.7 — detailed schedule budgets, two PDF designs, direct PDF save. */
function defaultBudgetCategoryV17(scheduleCategory) {
  if (scheduleCategory === "move" || scheduleCategory === "flight") return "교통비";
  if (scheduleCategory === "hotel") return "숙박비";
  if (scheduleCategory === "food" || scheduleCategory === "cafe") return "식비";
  if (scheduleCategory === "sight") return "입장·관람비";
  if (scheduleCategory === "shop") return "쇼핑비";
  return "기타경비";
}

function normalizeItemBudgetV17(item) {
  const amount = Number(item.budget) || 0;
  item.budgetCategory = typeof item.budgetCategory === "string" ? item.budgetCategory : "";
  item.budgetName = typeof item.budgetName === "string" ? item.budgetName : "";
  if (amount > 0) {
    if (!item.budgetCategory) item.budgetCategory = defaultBudgetCategoryV17(item.cat);
    if (!item.budgetName) item.budgetName = item.name || "일정 예산";
  }
  return item;
}

const normalizeTripV16ForV17 = normalizeTrip;
normalizeTrip = function (target) {
  const normalized = normalizeTripV16ForV17(target);
  (normalized.items || []).forEach(normalizeItemBudgetV17);
  return normalized;
};

const convertLegacyItemV16ForV17 = convertLegacyItemV11;
convertLegacyItemV11 = function (raw) {
  const item = convertLegacyItemV16ForV17(raw);
  item.budgetCategory = typeof raw?.budgetCategory === "string" ? raw.budgetCategory : "";
  item.budgetName = typeof raw?.budgetName === "string" ? raw.budgetName : "";
  return normalizeItemBudgetV17(item);
};

function budgetDetailTextV17(item) {
  if (!(Number(item.budget) > 0)) return "";
  return [item.budgetCategory || defaultBudgetCategoryV17(item.cat), item.budgetName || item.name, formatBudgetV15(item.budget)]
    .filter(Boolean).join(" · ");
}

itemCardHtml = function (it) {
  const category = CATEGORIES[it.cat] || CATEGORIES.etc;
  const attachments = Array.isArray(it.attachments) ? it.attachments : [];
  const moveBadge = it.move
    ? `<span class="badge">${escapeHtml(it.move)}${escapeHtml(durationLabelV15(it))}</span>` : "";
  const budgetBadge = Number(it.budget) > 0
    ? `<span class="badge budget-badge">💰 ${escapeHtml(budgetDetailTextV17(it))}</span>` : "";
  const alarmBadge = it.alarm
    ? `<span class="badge alarm">🔔 ${escapeHtml(it.alarm)}</span>` : "";
  return `<article class="schedule-card" data-item="${escapeHtml(it.id)}">
    <div class="category-icon" style="background:${category.bg};color:${category.fg}">${category.emoji}</div>
    <div class="schedule-body">
      <div class="schedule-top"><span class="schedule-time">${escapeHtml(it.time || "시간 미정")}</span><span class="schedule-name">${escapeHtml(it.name)}</span></div>
      <div class="schedule-meta">${moveBadge}${budgetBadge}${alarmBadge}</div>
      ${it.memo ? `<div class="schedule-memo">${escapeHtml(it.memo)}</div>` : ""}
      <div class="card-actions">${it.place || it.mapUrl ? '<button class="maps-action" type="button">🧭 길찾기</button>' : ""}<button class="calendar-action" type="button">📅 캘린더</button>${attachments.length ? `<button class="file-action" type="button">📎 ${attachments.length}</button>` : ""}<button class="edit-action" type="button">편집</button><button class="delete-action" type="button">삭제</button></div>
    </div>
  </article>`;
};

const openItemEditorV16ForV17 = openItemEditor;
openItemEditor = function (itemId, day) {
  const result = openItemEditorV16ForV17(itemId, day);
  const item = itemId ? trip.items.find((entry) => entry.id === itemId) : null;
  document.getElementById("itemBudgetCategory").value = item?.budgetCategory || "";
  document.getElementById("itemBudgetName").value = item?.budgetName || "";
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
  const budgetCategory = value("itemBudgetCategory");
  const budgetName = value("itemBudgetName");
  const parsedBudget = Number(String(value("itemBudget")).replace(/,/g, ""));
  const budget = Number.isFinite(parsedBudget) && parsedBudget > 0 ? Math.round(parsedBudget) : 0;
  if ((budgetCategory || budgetName || budget) && (!budgetCategory || !budgetName || !budget)) {
    return toast("예산 분류, 이름, 금액을 모두 입력해주세요");
  }
  const item = {
    id: itemId, day: value("itemDay"), time: startTime, endTime, name,
    cat: selectedCategory, place: value("itemPlace"), mapUrl: value("itemMapUrl"),
    move: value("itemMove"), budgetCategory, budgetName, budget,
    alarm: value("itemAlarm"), memo: value("itemMemo"),
    attachments: attachmentBuffer.map((attachment) => ({ ...attachment })),
  };
  const oldPlace = old ? (old.place || old.name) : "";
  if (old && oldPlace === (item.place || item.name) && old.lat != null) {
    item.lat = old.lat; item.lng = old.lng; item.geoTried = old.geoTried;
  }
  if (old) trip.items[trip.items.findIndex((entry) => entry.id === itemId)] = item;
  else trip.items.push(item);
  save(); activeDay = item.day;
  if (window.TripDayNative) {
    TripDayNative.cancelAlarm(itemId);
    if (item.alarm) TripDayNative.scheduleAlarm(itemId, item.name, item.day, item.alarm, item.memo || "일정 시간이 되었어요");
  }
  closeSheet(); renderAll();
  toast(old ? "일정을 수정했어요" : "일정을 추가했어요 ✓");
  if (item.lat == null && (item.place || item.name)) geocodeItem(item);
};

businessBudgetRowsV15 = function () {
  const scheduleRows = (trip.items || []).filter((item) => Number(item.budget) > 0).map((item) => ({
    label: item.budgetCategory || defaultBudgetCategoryV17(item.cat),
    basis: item.budgetName || item.name || "일정 예산",
    amount: Number(item.budget),
  }));
  const transportRows = (trip.transports || []).filter((item) => Number(item.budget) > 0).map((item) => ({
    label: "교통비", basis: transportBudgetNameV16(item), amount: Number(item.budget),
  }));
  return [...transportRows, ...scheduleRows];
};

function businessTripClassicHtmlV17(formalHtml) {
  const classicStyle = `<style>
    @font-face{font-family:KBODia;src:url('kbo-dia-gothic-medium.ttf') format('truetype');font-weight:500}
    @font-face{font-family:KBODia;src:url('kbo-dia-gothic-bold.ttf') format('truetype');font-weight:800}
    html,body{color:#1b2835;font-family:KBODia,'Noto Sans KR',Arial,sans-serif}
    h1{color:#173f67;letter-spacing:2px;border-bottom:1.1mm solid #173f67;padding-bottom:3mm}
    h2{color:#173f67;border-left:5px solid #173f67;padding:1mm 0 1mm 3mm}
    th{color:#1b2835;background:#f1f4f7}
    th,td{border-color:#8fa0af}
    .approval th[rowspan]{color:#fff;background:#173f67}
    .approval th:not([rowspan]){background:#e9eff4}
    .doc-info th,.overview th{background:#eef3f7}
    .form-no{color:#173f67;font-weight:800}
    .footer{color:#667684;border-color:#b8c3cd}
    .sign-line{border-color:#667684}
  </style>`;
  return formalHtml.replace("</head>", `${classicStyle}</head>`);
}

openBusinessTripExport = function () {
  closeSheet();
  window.setTimeout(() => {
    const stored = savedTravelerV15();
    document.getElementById("businessTripSummary").innerHTML = `<strong>${escapeHtml(trip.title || "여행")}</strong>${escapeHtml(businessTripPeriodV15())}<br>일정 ${trip.items.length}개 · 교통편 ${(trip.transports || []).length}개 · 입력 예산 ${escapeHtml(formatBudgetV15(totalScheduleBudgetV15()))}`;
    document.getElementById("travelerName").value = stored.name || "";
    document.getElementById("travelerDepartment").value = stored.department || "";
    document.getElementById("travelerPosition").value = stored.position || "";
    document.getElementById("travelerContact").value = stored.contact || "";
    document.getElementById("businessTripTemplate").value = localStorage.getItem("tripday_business_template_v1") || "formal";
    showSheet("businessTripSheet");
  }, 180);
};

createBusinessTripPdf = function () {
  const traveler = {
    name: value("travelerName"), department: value("travelerDepartment"),
    position: value("travelerPosition"), contact: value("travelerContact"),
  };
  if (!traveler.name) return toast("출장자 이름을 입력하세요");
  const template = value("businessTripTemplate") || "formal";
  localStorage.setItem("tripday_business_traveler_v1", JSON.stringify(traveler));
  localStorage.setItem("tripday_business_template_v1", template);
  const now = new Date();
  const documentNumber = businessDocumentNumberV15(now);
  let html = businessTripHtmlV15(traveler, documentNumber, now);
  if (template === "classic") html = businessTripClassicHtmlV17(html);
  const styleName = template === "classic" ? "기본형" : "공문형";
  const fileName = `${trip.title || "출장"}_출장계획서_${styleName}.pdf`;
  closeSheet();
  if (window.TripDayPdf && typeof TripDayPdf.savePdf === "function") {
    TripDayPdf.savePdf(html, fileName);
    toast("PDF를 다운로드 폴더에 저장하고 있어요");
  } else {
    toast("PDF 직접 저장은 안드로이드 앱에서 사용할 수 있어요");
  }
};

store.trips.forEach(normalizeTrip);
selectTrip(store.activeId, true);
save();
renderAll();
