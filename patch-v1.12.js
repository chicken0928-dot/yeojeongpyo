"use strict";

/* 여정표 v1.12 — visible brand and backup filename. */
exportBackup = function () {
  const filename = `여정표-backup-${dateKey(new Date())}.json`;
  const json = JSON.stringify(store, null, 2);
  if (window.TripDayNative) TripDayNative.exportJson(json, filename);
  else {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([json], { type: "application/json" }));
    link.download = filename;
    link.click();
  }
};
