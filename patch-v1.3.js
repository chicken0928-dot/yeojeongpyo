"use strict";

/* TripDay v1.3 — trip deletion, stable title toggle and centered camera icon. */
let pendingTripDeleteIdV13 = null;
let pendingTripDeleteTimerV13 = null;

function installCameraIconV13(){
  const button=document.querySelector(".camera");if(!button)return;
  button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 7.5h3l1.4-2h6.2l1.4 2h3A1.5 1.5 0 0 1 21 9v8.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5V9a1.5 1.5 0 0 1 1.5-1.5Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="13" r="3.3" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>';
}

const renderHeaderV12 = renderHeader;
renderHeader = function(){
  renderHeaderV12();const name=document.getElementById("tripSwitchName");if(name)name.title=trip.title||"여행";
};

function blankTripV13(){
  const today=dateKey(new Date());
  return normalizeTrip({id:makeId("trip-"),title:"새 여행",start:today,end:today,note:"",cities:[],headerPhoto:null,transports:[],items:[]});
}

function deleteTripRecordV13(id){
  const target=store.trips.find(item=>item.id===id);if(!target)return;
  (target.items||[]).forEach(item=>{if(window.TripDayNative)TripDayNative.cancelAlarm(item.id)});
  const wasActive=store.activeId===id;store.trips=store.trips.filter(item=>item.id!==id);
  if(!store.trips.length)store.trips.push(blankTripV13());
  if(wasActive||!store.trips.some(item=>item.id===store.activeId))store.activeId=store.trips[0].id;
  selectTrip(store.activeId,true);activeDay=days[0].key;pendingTripDeleteIdV13=null;clearTimeout(pendingTripDeleteTimerV13);save();renderAll();
  if(currentSheet==="tripListSheet")openTripList();else closeSheet();toast("여행을 삭제했어요");
}

function requestTripDeleteV13(id,button){
  if(pendingTripDeleteIdV13!==id){
    pendingTripDeleteIdV13=id;if(button){button.textContent="확인";button.classList.add("armed")}
    toast("한 번 더 누르면 여행이 삭제돼요");clearTimeout(pendingTripDeleteTimerV13);
    pendingTripDeleteTimerV13=setTimeout(()=>{
      pendingTripDeleteIdV13=null;if(button){button.textContent="삭제";button.classList.remove("armed")}
    },3000);return;
  }
  deleteTripRecordV13(id);
}

openTripList = function(){
  const box=document.getElementById("tripList");
  box.innerHTML=store.trips.map(item=>{
    const itemDays=buildDays(item);
    return `<div class="trip-row${item.id===trip.id?" active":""}" data-trip="${escapeHtml(item.id)}"><button type="button" class="trip-row-main"><b>${escapeHtml(item.title)}</b><small>${itemDays[0].month}/${itemDays[0].date} – ${itemDays[itemDays.length-1].month}/${itemDays[itemDays.length-1].date} · ${item.items.length}개 일정</small></button><button type="button" class="trip-edit" aria-label="여행 편집">✏️</button><button type="button" class="trip-delete" aria-label="여행 삭제">삭제</button></div>`;
  }).join("");
  box.querySelectorAll(".trip-row").forEach(row=>{
    row.querySelector(".trip-row-main").onclick=()=>switchTrip(row.dataset.trip);
    row.querySelector(".trip-edit").onclick=()=>openTripEditorFromList(row.dataset.trip);
    row.querySelector(".trip-delete").onclick=event=>{event.stopPropagation();requestTripDeleteV13(row.dataset.trip,event.currentTarget)};
  });
  showSheet("tripListSheet");
};

const openTripEditorV12 = openTripEditor;
openTripEditor = function(id){
  pendingTripDeleteIdV13=null;const result=openTripEditorV12(id);const button=document.getElementById("deleteTripButton");
  if(button){button.style.display=id?"block":"none";button.textContent="삭제";button.classList.remove("armed")}
  return result;
};

deleteTrip = function(){
  if(!editingTripId)return;requestTripDeleteV13(editingTripId,document.getElementById("deleteTripButton"));
};

installCameraIconV13();renderHeader();
