const preference = "budget-panda.preferred-workspace";
export function rememberWorkspace(choice) {
  try { localStorage.setItem(preference, choice); } catch { /* The URL keeps the current choice. */ }
}
export function workspaceChoice(query, callback, readPreference = () => localStorage.getItem(preference)) {
  if (callback || query.has("area") || query.has("setup") || query.has("code")) return "online";
  const choice = query.get("workspace");
  if (choice === "device" || choice === "choose") return choice;
  if (choice || query.has("view")) return "online";
  try {
    const saved = readPreference();
    if (saved === "device" || saved === "online") return saved;
  } catch { /* Show both choices when preferences are blocked. */ }
  return "choose";
}
