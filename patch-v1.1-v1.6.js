"use strict";

/* TripDay v1.1 compatibility and UI patch. Loaded after app.js. */
const TRANSPORT_MODES_V11 = {
  air:{emoji:"✈️",label:"항공"},
  train:{emoji:"🚆",label:"기차"},
  ship:{emoji:"⛴️",label:"선박"}
};
let selectedTransportModeV11 = "air";
let deletePendingItemIdV11 = null;
let deletePendingTimerV11 = null;

function inferTransportModeV11(raw){
  const text=[raw&&raw.mode,raw&&raw.number,raw&&raw.no,raw&&raw.fromCode,raw&&raw.toCode,raw&&raw.fromCity,raw&&raw.toCity,raw&&raw.memo,raw&&raw.note].join(" ").toLowerCase();
  if(/ktx|srt|itx|무궁화|새마을|열차|기차|철도|rail|train|\b역\b|역$/.test(text))return "train";
  if(/선박|선박편|페리|여객선|유람선|크루즈|ship|ferry|cruise|\b항\b|항$/.test(text))return "ship";
  return "air";
}

function normalizeTransportV11(raw){
  raw=raw||{};
  const mode=TRANSPORT_MODES_V11[raw.mode]?raw.mode:inferTransportModeV11(raw);
  const parsedBudget=Number(String(raw.budget==null?"":raw.budget).replace(/[^0-9.-]/g,""));
  return {
    id:raw.id||makeId("transport-"),mode,
    tag:raw.tag||"",number:raw.number||raw.no||"",
    fromCode:raw.fromCode||"",toCode:raw.toCode||"",
    fromCity:raw.fromCity||"",toCity:raw.toCity||"",
    departure:raw.departure||raw.dep||"",arrival:raw.arrival||raw.arr||"",
    memo:raw.memo||raw.note||"",budget:Number.isFinite(parsedBudget)&&parsedBudget>0?Math.round(parsedBudget):0
  };
}

function attachmentTypeV11(file){
  if(file&&file.type)return file.type;
  const data=String(file&&file.data||"");const match=data.match(/^data:([^;,]+)/);if(match)return match[1];
  const name=String(file&&file.name||"").toLowerCase();
  if(name.endsWith(".pdf"))return "application/pdf";
  if(name.match(/\.(png|jpg|jpeg|gif|webp)$/))return "image/"+(name.endsWith(".png")?"png":"jpeg");
  return "application/octet-stream";
}

function normalizeAttachmentV11(file){
  file=file||{};
  const originalName=String(file.originalName||file.name||"첨부 파일");
  return {id:file.id||makeId("file-"),name:originalName,originalName,displayName:String(file.displayName||file.title||""),type:attachmentTypeV11(file),data:file.data||""};
}

const normalizeTripV10 = normalizeTrip;
normalizeTrip = function(t){
  const rawTransports=Array.isArray(t&&t.transports)?t.transports.slice():(Array.isArray(t&&t.flights)?t.flights.slice():[]);
  const legacyDocs=new Map();
  (t&&Array.isArray(t.items)?t.items:[]).forEach(it=>{if(Array.isArray(it.userDocs)&&it.userDocs.length)legacyDocs.set(it.id,it.userDocs.slice())});
  normalizeTripV10(t);
  t.transports=rawTransports.map(normalizeTransportV11);
  delete t.flights;
  t.items.forEach(it=>{
    let files=Array.isArray(it.attachments)?it.attachments:[];
    if(!files.length&&legacyDocs.has(it.id))files=legacyDocs.get(it.id);
    it.attachments=files.filter(x=>x&&x.data).map(normalizeAttachmentV11);
    delete it.userDocs;delete it.docs;
  });
  return t;
};

function renderTransportModePickerV11(){
  const box=document.getElementById("transportModePicker");if(!box)return;
  box.querySelectorAll("button").forEach(button=>{
    button.classList.toggle("selected",button.dataset.mode===selectedTransportModeV11);
    button.onclick=()=>{selectedTransportModeV11=button.dataset.mode;renderTransportModePickerV11()};
  });
}

renderFlights = function(){
  const box=document.getElementById("flightList");const list=trip.transports||[];
  if(!list.length){box.innerHTML='<div class="empty-card"><span>🚉</span>등록한 교통편이 없어요<button type="button" onclick="newTransport()">교통편 추가</button></div>';return}
  box.innerHTML=list.map(item=>{
    const mode=TRANSPORT_MODES_V11[item.mode]||TRANSPORT_MODES_V11.air;
    return `<article class="flight-card" data-transport="${escapeHtml(item.id)}">
      <div class="flight-top"><span class="flight-number">${escapeHtml(item.number||mode.label+" 정보")}</span><span class="flight-tag">${mode.emoji} ${mode.label}${item.tag?" · "+escapeHtml(item.tag):""}</span></div>
      <div class="flight-route"><div><div class="airport-code">${escapeHtml(item.fromCode||"—")}</div><div class="airport-city">${escapeHtml(item.fromCity||"출발")}</div><div class="airport-time">${escapeHtml(item.departure||"—")}</div></div><div class="flight-path"><span class="transport-symbol">${mode.emoji}</span></div><div><div class="airport-code">${escapeHtml(item.toCode||"—")}</div><div class="airport-city">${escapeHtml(item.toCity||"도착")}</div><div class="airport-time">${escapeHtml(item.arrival||"—")}</div></div></div>
      ${item.memo?`<div class="flight-memo">${escapeHtml(item.memo)}</div>`:""}<button class="card-edit" type="button" aria-label="교통편 편집"></button></article>`;
  }).join("");
  box.querySelectorAll(".flight-card").forEach(card=>card.querySelector(".card-edit").onclick=()=>openTransportEditor(card.dataset.transport));
};

function newTransport(){openTransportEditor(null)}
function openTransportEditor(id){
  editingFlightId=id||null;const item=id?(trip.transports||[]).find(x=>x.id===id):null;
  selectedTransportModeV11=item?item.mode:"air";
  document.getElementById("flightSheetTitle").textContent=item?"교통편 편집":"교통편 추가";
  [["flightTag","tag"],["flightNumber","number"],["flightFromCode","fromCode"],["flightToCode","toCode"],["flightFromCity","fromCity"],["flightToCity","toCity"],["flightDeparture","departure"],["flightArrival","arrival"],["flightMemo","memo"]].forEach(([element,key])=>document.getElementById(element).value=item?item[key]||"":"");
  document.getElementById("deleteFlightButton").style.display=item?"block":"none";
  renderTransportModePickerV11();showSheet("flightSheet");
}
function saveTransport(){
  const old=editingFlightId?(trip.transports||[]).find(x=>x.id===editingFlightId):null;
  const item={id:old?old.id:makeId("transport-"),mode:selectedTransportModeV11,tag:value("flightTag"),number:value("flightNumber").toUpperCase(),fromCode:value("flightFromCode"),toCode:value("flightToCode"),fromCity:value("flightFromCity"),toCity:value("flightToCity"),departure:value("flightDeparture"),arrival:value("flightArrival"),memo:value("flightMemo")};
  if(old)trip.transports[trip.transports.findIndex(x=>x.id===old.id)]=item;else trip.transports.push(item);
  save();closeSheet();renderFlights();toast("교통편을 저장했어요")
}
function deleteTransport(){
  if(!editingFlightId)return;trip.transports=(trip.transports||[]).filter(x=>x.id!==editingFlightId);save();closeSheet();renderFlights();toast("교통편을 삭제했어요")
}

itemCardHtml = function(it){
  const category=CATEGORIES[it.cat]||CATEGORIES.etc,attachments=it.attachments||[];
  return `<article class="schedule-card" data-item="${escapeHtml(it.id)}"><div class="category-icon" style="background:${category.bg};color:${category.fg}">${category.emoji}</div><div class="schedule-body"><div class="schedule-top"><span class="schedule-time">${escapeHtml(it.time||"시간 미정")}</span><span class="schedule-name">${escapeHtml(it.name)}</span></div><div class="schedule-meta">${it.move?`<span class="badge">${escapeHtml(it.move)}</span>`:""}${it.alarm?`<span class="badge alarm">🔔 ${escapeHtml(it.alarm)}</span>`:""}</div>${it.memo?`<div class="schedule-memo">${escapeHtml(it.memo)}</div>`:""}<div class="card-actions">${it.place||it.mapUrl?'<button class="maps-action" type="button">🧭 길찾기</button>':""}<button class="calendar-action" type="button">📅 캘린더</button>${attachments.length?`<button class="file-action" type="button">📎 ${attachments.length}</button>`:""}<button class="edit-action" type="button">편집</button><button class="delete-action" type="button">삭제</button></div></div></article>`;
};

const renderDayV10 = renderDay;
renderDay = function(){
  renderDayV10();
  document.querySelectorAll(".schedule-card").forEach(card=>{
    const button=card.querySelector(".delete-action");
    if(button)button.onclick=()=>requestDeleteItemV11(card.dataset.item,button,false);
  });
};

function removeItemV11(id,closeEditor){
  trip.items=trip.items.filter(item=>item.id!==id);if(window.TripDayNative)TripDayNative.cancelAlarm(id);save();
  deletePendingItemIdV11=null;clearTimeout(deletePendingTimerV11);if(closeEditor)closeSheet();renderAll();toast("일정을 삭제했어요")
}
function requestDeleteItemV11(id,button,closeEditor){
  if(deletePendingItemIdV11!==id){
    deletePendingItemIdV11=id;if(button){button.textContent="한 번 더";button.classList.add("armed")}
    toast("한 번 더 누르면 일정이 삭제돼요");clearTimeout(deletePendingTimerV11);
    deletePendingTimerV11=setTimeout(()=>{deletePendingItemIdV11=null;if(button){button.textContent="삭제";button.classList.remove("armed")}},3000);return;
  }
  removeItemV11(id,closeEditor);
}

const openItemEditorV10 = openItemEditor;
openItemEditor = function(id,day){
  deletePendingItemIdV11=null;const result=openItemEditorV10(id,day);const button=document.getElementById("deleteItemButton");button.textContent="삭제";button.classList.remove("armed");return result;
};
deleteItem = function(){
  if(!editingItemId)return;requestDeleteItemV11(editingItemId,document.getElementById("deleteItemButton"),true);
};

function convertLegacyItemV11(raw){
  raw=raw||{};const files=(Array.isArray(raw.attachments)&&raw.attachments.length?raw.attachments:(Array.isArray(raw.userDocs)?raw.userDocs:[]));
  const item={id:raw.id||makeId("item-"),day:raw.day||"",time:raw.time||"",cat:CATEGORIES[raw.cat]?raw.cat:"etc",name:raw.name||"이름 없는 일정",place:raw.place||"",mapUrl:raw.mapUrl||"",move:raw.move||"",alarm:raw.alarm||"",memo:raw.memo||"",attachments:files.filter(x=>x&&x.data).map(normalizeAttachmentV11)};
  if(raw.lat!=null&&raw.lng!=null){item.lat=+raw.lat;item.lng=+raw.lng}return item;
}

function convertJPlannerTripV11(raw){
  const title=raw.title||"J플래너에서 가져온 여행";
  return normalizeTrip({id:makeId("imported-"),title,start:raw.start||dateKey(new Date()),end:raw.end||raw.start||dateKey(new Date()),note:raw.note||"",cities:Array.isArray(raw.cities)?raw.cities:[],headerPhoto:raw.headerPhoto||null,transports:(Array.isArray(raw.transports)?raw.transports:(Array.isArray(raw.flights)?raw.flights:[])).map(normalizeTransportV11),items:(Array.isArray(raw.items)?raw.items:[]).map(convertLegacyItemV11)});
}

applyImportedText = function(text){
  try{
    const incoming=JSON.parse(text);
    if(incoming&&Array.isArray(incoming.trips)&&incoming.trips.length){
      incoming.trips.forEach(normalizeTrip);store=incoming;selectTrip(store.activeId,true);activeDay=days[0].key;save();closeSheet();renderAll();rescheduleAlarms();toast("여정표 백업을 복원했어요 ✓");return;
    }
    if(incoming&&Array.isArray(incoming.items)&&incoming.start&&incoming.end){
      const imported=convertJPlannerTripV11(incoming);store.trips.push(imported);selectTrip(imported.id,true);activeDay=days[0].key;save();closeSheet();setPage("schedule");renderAll();rescheduleAlarms();toast("J플래너 여행을 불러왔어요 ✓");return;
    }
    throw new Error("unsupported");
  }catch(error){toast("지원하는 여행 백업 파일이 아니에요")}
};

clearCurrentTrip = function(){
  if(!clearArmed){clearArmed=true;toast("한 번 더 누르면 현재 여행을 비워요");setTimeout(()=>clearArmed=false,3000);return}
  clearArmed=false;trip.items.forEach(item=>{if(window.TripDayNative)TripDayNative.cancelAlarm(item.id)});trip.items=[];trip.transports=[];save();closeSheet();renderAll();toast("현재 여행을 비웠어요")
};

/* Migrate data already saved by v1.0, then redraw with the v1.1 components. */
store.trips.forEach(normalizeTrip);selectTrip(store.activeId,true);save();renderAll();
