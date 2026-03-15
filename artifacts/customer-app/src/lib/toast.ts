let toastTimeout: ReturnType<typeof setTimeout> | null = null;

export function showToast(message: string) {
  const existing = document.getElementById("app-toast");
  if (existing) existing.remove();
  if (toastTimeout) clearTimeout(toastTimeout);

  const el = document.createElement("div");
  el.id = "app-toast";
  el.textContent = message;
  Object.assign(el.style, {
    position: "fixed",
    bottom: "100px",
    left: "50%",
    transform: "translateX(-50%)",
    background: "rgba(0,0,0,0.8)",
    color: "white",
    padding: "10px 20px",
    borderRadius: "8px",
    fontSize: "13px",
    fontWeight: "500",
    zIndex: "9999",
    transition: "opacity 0.3s",
    opacity: "1",
    pointerEvents: "none",
    whiteSpace: "nowrap",
  });
  document.body.appendChild(el);

  toastTimeout = setTimeout(() => {
    el.style.opacity = "0";
    setTimeout(() => el.remove(), 300);
  }, 2000);
}
