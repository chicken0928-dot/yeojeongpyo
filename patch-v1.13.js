"use strict";

/* Yeojeongpyo v1.13 — ASCII-safe exports, explicit travel-expense totals,
   compact budget editor, map-link coordinates, and no traveler marker. */

function asciiDateStampV113(date) {
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;
}

exportBackup = function () {
  const filename = `yeojeongpyo-backup-${dateKey(new Date())}.json`;
  if (window.TripDayNative) {
    TripDayNative.exportJson(JSON.stringify(store, null, 2), filename);
  } else {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([JSON.stringify(store, null, 2)], { type: "application/json" }));
    link.download = filename;
    link.click();
  }
};

function itemBudgetTotalV113(item) {
  const entries = Array.isArray(item && item.budgets) ? item.budgets : [];
  if (entries.length) return entries.reduce((sum, entry) => sum + (Number(entry.amount) || 0), 0);
  return Number(item && item.budget) || 0;
}

function travelExpenseRowsV113() {
  const totals = new Map();
  const add = (label, rawAmount) => {
    const amount = Number(rawAmount) || 0;
    if (amount <= 0) return;
    const category = String(label || "기타경비").trim() || "기타경비";
    totals.set(category, (totals.get(category) || 0) + amount);
  };

  (trip.transports || []).forEach((transport) => add("교통비", transport.budget));
  (trip.items || []).forEach((item) => {
    const entries = Array.isArray(item.budgets) ? item.budgets : [];
    if (entries.length) {
      entries.forEach((entry) => add(entry.category || defaultBudgetCategoryV17(item.cat), entry.amount));
    } else {
      add(item.budgetCategory || defaultBudgetCategoryV17(item.cat), item.budget);
    }
  });
  return [...totals.entries()].map(([label, amount]) => ({ label, amount }));
}

totalScheduleBudgetV15 = function () {
  const scheduleTotal = (trip.items || []).reduce((sum, item) => sum + itemBudgetTotalV113(item), 0);
  const transportTotal = (trip.transports || []).reduce((sum, transport) => sum + (Number(transport.budget) || 0), 0);
  return scheduleTotal + transportTotal;
};

const businessTripPdfPayloadBeforeV113 = businessTripPdfPayloadV17;
businessTripPdfPayloadV17 = function (traveler, documentNumber, exportedAt) {
  const payload = businessTripPdfPayloadBeforeV113(traveler, documentNumber, exportedAt);
  const rows = travelExpenseRowsV113();
  payload.budgets = rows.map((row) => ({ label: row.label, amount: formatBudgetV15(row.amount) }));
  payload.totalBudget = formatBudgetV15(rows.reduce((sum, row) => sum + row.amount, 0));
  return payload;
};

openBusinessTripExport = function () {
  closeSheet();
  window.setTimeout(() => {
    const stored = savedTravelerV15();
    document.getElementById("businessTripSummary").innerHTML = `<strong>${escapeHtml(trip.title || "출장")}</strong>${escapeHtml(businessTripPeriodV15())}<br>일정 ${trip.items.length}개 · 교통편 ${(trip.transports || []).length}개 · 입력 여비 ${escapeHtml(formatBudgetV15(totalScheduleBudgetV15()))}`;
    document.getElementById("travelerName").value = stored.name || "";
    document.getElementById("travelerDepartment").value = stored.department || "";
    document.getElementById("travelerPosition").value = stored.position || "";
    document.getElementById("travelerContact").value = stored.contact || "";
    const savedTemplate = localStorage.getItem("tripday_business_template_v1");
    document.getElementById("businessTripTemplate").value = savedTemplate === "playful" || savedTemplate === "classic" ? "playful" : "formal";
    showSheet("businessTripSheet");
  }, 180);
};

createBusinessTripPdf = function () {
  const traveler = {
    name: value("travelerName"),
    department: value("travelerDepartment"),
    position: value("travelerPosition"),
    contact: value("travelerContact"),
  };
  if (!traveler.name) return toast("출장자 이름을 입력하세요");
  const template = value("businessTripTemplate") === "playful" ? "playful" : "formal";
  localStorage.setItem("tripday_business_traveler_v1", JSON.stringify(traveler));
  localStorage.setItem("tripday_business_template_v1", template);
  const now = new Date();
  const documentNumber = businessDocumentNumberV15(now);
  const payload = businessTripPdfPayloadV17(traveler, documentNumber, now);
  const fileName = `yeojeongpyo-business-trip-plan-${asciiDateStampV113(now)}-${template}.pdf`;
  closeSheet();
  if (window.TripDayPdf && typeof TripDayPdf.savePdf === "function") {
    TripDayPdf.savePdf(JSON.stringify(payload), fileName, template);
    toast("PDF를 다운로드/Yeojeongpyo 폴더에 저장하고 있어요");
  } else toast("PDF 직접 저장은 안드로이드 앱에서 사용할 수 있어요");
};

renderItemBudgetEntriesV18 = function () {
  const box = document.getElementById("itemBudgetList");
  if (!box) return;
  if (!itemBudgetEntriesV18.length) {
    box.innerHTML = '<div class="budget-items-empty">추가한 예산 항목이 없습니다.</div>';
  } else {
    box.innerHTML = itemBudgetEntriesV18.map((entry, index) => `<div class="budget-entry budget-entry-v113">
      <div class="budget-entry-head"><span>예산 항목 ${index + 1}</span><button class="budget-entry-remove" type="button" onclick="removeItemBudgetEntryV18(${index})" aria-label="예산 항목 삭제">×</button></div>
      <div class="budget-entry-preview-v113">
        <span id="budgetPreviewCategoryV113-${index}" class="budget-preview-category-v113">${escapeHtml(entry.category || "분류 선택")}</span>
        <strong id="budgetPreviewNameV113-${index}" class="budget-preview-name-v113">${escapeHtml(entry.name || "항목 이름")}</strong>
        <b id="budgetPreviewAmountV113-${index}" class="budget-preview-amount-v113">${escapeHtml(formatBudgetV15(entry.amount || 0))}</b>
      </div>
      <div class="budget-entry-fields-v113">
        <label class="field"><span>분류</span><select onchange="updateItemBudgetEntryV113(${index},'category',this.value)">${budgetCategoryOptionsV18(entry.category)}</select></label>
        <label class="field"><span>이름</span><input type="text" value="${escapeHtml(entry.name)}" placeholder="예: 아메리카노" oninput="updateItemBudgetEntryV113(${index},'name',this.value)"></label>
        <label class="field budget-amount-field-v113"><span>금액(원)</span><input type="number" inputmode="numeric" min="0" step="100" value="${entry.amount || ""}" placeholder="0" oninput="updateItemBudgetEntryV113(${index},'amount',this.value)"></label>
      </div>
    </div>`).join("");
  }
  updateBudgetTotalV113();
};

function updateBudgetTotalV113() {
  const total = itemBudgetEntriesV18.reduce((sum, entry) => sum + (Number(entry.amount) || 0), 0);
  const totalElement = document.getElementById("itemBudgetTotal");
  if (totalElement) totalElement.textContent = `현재 합계 ${formatBudgetV15(total)}`;
}

function updateItemBudgetEntryV113(index, key, rawValue) {
  const entry = itemBudgetEntriesV18[index];
  if (!entry) return;
  entry[key] = key === "amount" ? Math.max(0, Math.round(Number(rawValue) || 0)) : rawValue;
  const category = document.getElementById(`budgetPreviewCategoryV113-${index}`);
  const name = document.getElementById(`budgetPreviewNameV113-${index}`);
  const amount = document.getElementById(`budgetPreviewAmountV113-${index}`);
  if (category) category.textContent = entry.category || "분류 선택";
  if (name) name.textContent = entry.name || "항목 이름";
  if (amount) amount.textContent = formatBudgetV15(entry.amount || 0);
  updateBudgetTotalV113();
}

function decodedMapValueV113(value) {
  let result = String(value || "").replace(/\+/g, " ");
  for (let count = 0; count < 2; count++) {
    try { result = decodeURIComponent(result); } catch (error) { break; }
  }
  return result;
}

function validCoordinatesV113(lat, lng) {
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
}

function coordinatePairV113(value) {
  const match = decodedMapValueV113(value).match(/(-?\d{1,2}(?:\.\d+)?)[,\s]+(-?\d{1,3}(?:\.\d+)?)/);
  if (!match) return null;
  const lat = Number(match[1]), lng = Number(match[2]);
  return validCoordinatesV113(lat, lng) ? { lat, lng } : null;
}

function coordinatesFromMapUrlV113(rawUrl) {
  const value = decodedMapValueV113(rawUrl);
  if (!value) return null;
  let match = value.match(/@(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)(?:,|\/|$)/);
  if (match && validCoordinatesV113(Number(match[1]), Number(match[2]))) return { lat: Number(match[1]), lng: Number(match[2]) };
  match = value.match(/!3d(-?\d{1,2}(?:\.\d+)?).*?!4d(-?\d{1,3}(?:\.\d+)?)/);
  if (match && validCoordinatesV113(Number(match[1]), Number(match[2]))) return { lat: Number(match[1]), lng: Number(match[2]) };
  try {
    const url = new URL(String(rawUrl || ""));
    for (const key of ["query", "q", "destination", "daddr", "center"]) {
      const pair = coordinatePairV113(url.searchParams.get(key));
      if (pair) return pair;
    }
  } catch (error) {
  }
  return null;
}

function mapQueryFromUrlV113(rawUrl) {
  try {
    const url = new URL(String(rawUrl || ""));
    for (const key of ["query", "q", "destination", "daddr"]) {
      const candidate = decodedMapValueV113(url.searchParams.get(key)).trim();
      if (candidate && !coordinatePairV113(candidate)) return candidate;
    }
    const place = url.pathname.match(/\/place\/([^/]+)/i);
    if (place) return decodedMapValueV113(place[1]).trim();
  } catch (error) {
  }
  return "";
}

function isShortGoogleMapUrlV113(rawUrl) {
  try {
    const host = new URL(String(rawUrl || "")).hostname.toLowerCase();
    return host === "maps.app.goo.gl" || host === "goo.gl";
  } catch (error) {
    return false;
  }
}

async function geocodeQueryV113(item, query, rerender) {
  if (!query) return;
  item.geoTried = true;
  try {
    const response = await fetch("https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=ko&q=" + encodeURIComponent(query), { headers: { "Accept": "application/json" } });
    const result = await response.json();
    if (result && result[0]) {
      item.lat = Number(result[0].lat);
      item.lng = Number(result[0].lon);
      save();
      if (rerender && page === "overview") renderMap();
    }
  } catch (error) {
  }
}

const geocodeItemBeforeV113 = geocodeItem;
geocodeItem = async function (item, rerender = true) {
  const sourceUrl = item.resolvedMapUrl || item.mapUrl || "";
  const coordinates = coordinatesFromMapUrlV113(sourceUrl);
  if (coordinates) {
    item.lat = coordinates.lat;
    item.lng = coordinates.lng;
    item.geoTried = true;
    save();
    if (rerender && page === "overview") renderMap();
    return;
  }
  const query = mapQueryFromUrlV113(sourceUrl);
  if (query) return geocodeQueryV113(item, query, rerender);
  if (item.mapUrl && isShortGoogleMapUrlV113(item.mapUrl) && window.YeojeongpyoMapLink && !item.mapLinkResolvingV113) {
    item.mapLinkResolvingV113 = true;
    YeojeongpyoMapLink.resolve(item.id, item.mapUrl);
    return;
  }
  return geocodeItemBeforeV113(item, rerender);
};

window.applyResolvedMapUrlV113 = function (itemId, resolvedUrl) {
  let target = null;
  for (const candidateTrip of store.trips || []) {
    target = (candidateTrip.items || []).find((item) => item.id === itemId);
    if (target) break;
  }
  if (!target) return;
  delete target.mapLinkResolvingV113;
  if (resolvedUrl) target.resolvedMapUrl = resolvedUrl;
  target.geoTried = false;
  const coordinates = coordinatesFromMapUrlV113(resolvedUrl);
  if (coordinates) {
    target.lat = coordinates.lat;
    target.lng = coordinates.lng;
    target.geoTried = true;
    save();
    if (page === "overview") renderMap();
    return;
  }
  const query = mapQueryFromUrlV113(resolvedUrl);
  if (query) geocodeQueryV113(target, query, true);
  else {
    save();
    geocodeItemBeforeV113(target, true);
  }
};

const saveItemBeforeV113 = saveItem;
saveItem = function () {
  const old = editingItemId ? trip.items.find((item) => item.id === editingItemId) : null;
  const nextMapUrl = value("itemMapUrl");
  if (old && String(old.mapUrl || "") !== nextMapUrl) {
    delete old.lat;
    delete old.lng;
    delete old.geoTried;
    delete old.resolvedMapUrl;
    delete old.mapLinkResolvingV113;
  }
  return saveItemBeforeV113();
};

renderMap = async function renderMapV113() {
  const day = days.find((entry) => entry.key === activeDay) || days[0];
  const items = dayItems();
  document.getElementById("mapDayTitle").textContent = `${day.month}월 ${day.date}일${day.city ? " · " + day.city : ""}`;
  const mount = document.getElementById("routeMap");
  const status = document.getElementById("mapStatus");
  const summary = document.getElementById("routeSummary");
  if (leafletMap) { leafletMap.remove(); leafletMap = null; }
  travelerMarker = null;
  if (!items.length) {
    mount.innerHTML = '<div class="map-placeholder"><span>🧳</span><b>표시할 일정이 없어요</b><small>일정을 추가하면 동선이 나타나요</small></div>';
    status.textContent = "일정 없음"; summary.innerHTML = ""; return;
  }
  const missing = items.filter((item) => item.lat == null && !item.geoTried && (item.mapUrl || item.place || item.name));
  if (missing.length) {
    status.textContent = missing.some((item) => isShortGoogleMapUrlV113(item.mapUrl)) ? "지도 링크 확인 중" : "장소 검색 중";
    await Promise.all(missing.map((item) => geocodeItem(item, false)));
  }
  travelerStops = items.filter((item) => Number.isFinite(Number(item.lat)) && Number.isFinite(Number(item.lng)));
  if (typeof L === "undefined") {
    mount.innerHTML = '<div class="map-placeholder"><span>📡</span><b>지도를 불러오지 못했어요</b><small>인터넷 연결 후 다시 열어 주세요</small></div>';
    status.textContent = "오프라인"; summary.innerHTML = routeSummaryHtml(items); wireRouteSummary(summary); return;
  }
  if (!travelerStops.length) {
    mount.innerHTML = '<div class="map-placeholder"><span>📍</span><b>검색된 장소가 없어요</b><small>장소·주소 또는 Google 지도 공유 링크를 확인하세요</small></div>';
    status.textContent = missing.some((item) => item.mapLinkResolvingV113) ? "링크 확인 중" : "장소 없음";
    summary.innerHTML = routeSummaryHtml(items); wireRouteSummary(summary); return;
  }
  mount.innerHTML = "";
  leafletMap = L.map(mount, { zoomControl: true, scrollWheelZoom: false, attributionControl: true });
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" }).addTo(leafletMap);
  const points = travelerStops.map((item) => [Number(item.lat), Number(item.lng)]);
  travelerStops.forEach((item, index) => {
    const category = CATEGORIES[item.cat] || CATEGORIES.etc;
    const icon = L.divIcon({ className: "", iconSize: [38, 38], iconAnchor: [19, 38], html: `<div class="map-pin map-pin-numbered" style="--pin:${category.fg}"><span>${index + 1}</span></div>` });
    L.marker(points[index], { icon, title: `${index + 1}. ${item.name}` }).addTo(leafletMap).bindPopup(`<b>${escapeHtml(item.time || "")} ${escapeHtml(item.name)}</b><small>${escapeHtml(item.place || "")}</small>`);
  });
  const line = L.polyline(points, { color: "#28689a", weight: 5, opacity: .82, dashArray: "3 8", lineCap: "round" }).addTo(leafletMap);
  if (points.length === 1) leafletMap.setView(points[0], 15);
  else leafletMap.fitBounds(line.getBounds(), { padding: [35, 35] });
  setTimeout(() => leafletMap && leafletMap.invalidateSize(), 150);
  status.textContent = `${travelerStops.length}개 장소`;
  summary.innerHTML = routeSummaryHtml(travelerStops);
  wireRouteSummary(summary);
  fetchRoadRoute(points, line);
};

moveTraveler = function (index) {
  const item = travelerStops[index];
  if (!item || !leafletMap) return;
  leafletMap.panTo([Number(item.lat), Number(item.lng)], { animate: true, duration: .7 });
};

store.trips.forEach(normalizeTrip);
selectTrip(store.activeId, true);
save();
renderAll();
