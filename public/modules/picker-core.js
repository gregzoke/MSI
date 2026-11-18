export function normalizeBaseId(raw) {
  return String(raw || "").trim();
}

export function getPickerParams() {
  const p = new URLSearchParams(location.search);

  return {
    category: (p.get("category") || "private").trim().toLowerCase(),
    type: (p.get("type") || "wedding").trim().toLowerCase(),
    group: (p.get("group") || "mis").trim().toLowerCase(),
    mode: (p.get("mode") || (p.get("group") === "usr" ? "user" : "msi")).trim().toLowerCase(),
    section: (p.get("section") || p.get("type") || "wedding").trim(),
    target: (p.get("target") || "").trim(),
  };
}

export function buildReturnUrl({ section, tid, mode }) {
  const back = new URL("/people.html", location.origin);
  back.searchParams.set("section", section);
  back.searchParams.set("ts", "1");
  back.searchParams.set("tid", tid);
  back.searchParams.set("mode", mode);
  return back.toString();
}