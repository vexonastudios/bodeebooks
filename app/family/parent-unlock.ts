// Only the authenticated server session carries approval. No PIN, grant or
// child identity is sent between documents or stored in browser storage.
export function askParent(): Promise<boolean> {
  return new Promise(resolve => {
    const request = new CustomEvent("bodee-parent-unlock", {cancelable:true, detail:resolve});
    if (window.dispatchEvent(request)) resolve(false);
  });
}
