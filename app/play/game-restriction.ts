// The profile supplies a reason, but no timetable or next opening time.
export function gameRestriction(reason: string, parent = false) {
  switch (reason) {
    case "This activity is outside its allowed days or hours.":
    case "Outside family game hours":
    case "Outside your parent’s allowed school time.":
      return { title: "Outside game hours", detail: parent
        ? "Check the allowed days and times in BodeeGuard."
        : "All Family Games are locked right now. Ask a parent to check the allowed days and times." };
    case "Daily game time used":
      return { title: "No game time left", detail: "Today’s game time is used up. The daily limit resets at midnight." };
    default:
      return { title: "Games are locked", detail: reason || "Check the game settings with a parent." };
  }
}
