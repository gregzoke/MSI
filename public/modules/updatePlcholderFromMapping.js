/**
 2) Mapping helper to build AND hide placeholders (full file)
*What it does
*Reads your HtmlObjsMapping.json.
*Determines which placeholders are used for the chosen template (Yes/No columns).
*Evaluates simple conditions (guest list toggle, “own image”).
*Returns:
*tokens: values to insert (including empty strings for placeholders that should be hidden),
*doNotEscape: placeholders that carry raw URLs (e.g., image src),
*usedKeys: the exact placeholder keys expected by this template (handy for debugging).
 */

// public/modules/updatePlcholderFromMapping.js
//
// Builds placeholders from HtmlObjsMapping.json for the selected template.
// - Hides (empties) placeholders that are not used by the template (marked "No")
// - Applies basic conditions (guest list, own-image)
// - Returns { tokens, doNotEscape, usedKeys }

// modules/updatePlcholderFromMapping.js
// Builds placeholders from HtmlObjsMapping.json for the selected template.
// Hides (skips) rows whose template column is "No".
// NEW: tolerant ID fallbacks for date/time/address/country + event type label mapping.
// /modules/updatePlcholderFromMapping.js
// Builds tokens from HtmlObjsMapping.json for a given templateId,
// and also auto-fills image placeholders {{cellimg01}}, {{cellimg02}}, ...
// using the user’s uploaded/default image choice.

export async function updatePlcholderFromMapping(templateId, formEls = {}) {

   // pick the first non-empty value among several element IDs
const pick = (...ids) =>
  ids.map(id => document.getElementById(id)?.value?.trim())
     .find(v => v) || "";




  // 🔒 Normalize once: accept either "wedtplmsit1" or "wedtplmsit1.html"
  const baseId = String(templateId).trim().replace(/\.html$/i, "");
  const columnName = `${baseId}.html`;

  // 1) Load the mapping JSON

  /*
  const res = await fetch("/databases/HtmlObjsMapping.json", { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to load HtmlObjsMapping.json");
  const rows = await res.json();
  if (!Array.isArray(rows) || !rows.length) throw new Error("Mapping JSON is empty");


  // 2) Verify the column exists
  const headerKeys = Object.keys(rows[0] || {});
  if (!headerKeys.includes(columnName)) {
    console.warn("[Mapper] available columns (first row):", headerKeys);
    throw new Error(`Mapping column not found for ${columnName}`);
  }
*/

    let rows = [];
    let hasTemplateColumn = false;
    let genericColumn = "";
    let hasGenericColumn = false;

    try {
      const res = await fetch("/databases/HtmlObjsMapping.json", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load HtmlObjsMapping.json");

      rows = await res.json();
      if (!Array.isArray(rows) || !rows.length) {
        console.warn("[Mapper] HtmlObjsMapping.json is empty; using permissive mode.");
        rows = [];
      } else {
        
       const headerKeys = Object.keys(rows[0] || {});
        hasTemplateColumn = headerKeys.includes(columnName);

        const typeKey = String(
          sessionStorage.getItem("selectedTypeKey") ||
          sessionStorage.getItem("selectedInvitationType") ||
          ""
        ).toLowerCase().trim();

        const genericColumnByType = {
          event: "Events",
          seminar: "Seminars",
          convention: "Conventions",
        };

        genericColumn = genericColumnByType[typeKey] || "";
        hasGenericColumn = !!genericColumn && headerKeys.includes(genericColumn);

        if (!hasTemplateColumn && !hasGenericColumn) {
          console.warn(`[Mapper] column not found for ${columnName}; using permissive mode.`);
          console.warn("[Mapper] available columns (first row):", headerKeys);
        }

      }
    } catch (err) {
      console.warn("[Mapper] HtmlObjsMapping unavailable; using permissive mode.", err);
      rows = [];
    }



  const tokens = {};
  const doNotEscape = [];
  const usedKeys = [];

  // ---- helpers -------------------------------------------------------------

  // Turn coded values like tpy1Rlgs / tpy2Rstur into nice labels
  const EVENT_LABELS = {
    RLGS: "Religious Event",
    RSTUR: "Restaurant Event",
    RFRM: "Refreshment Event",
    PRTY: "Private Party",
    OTHR: "Other Events",
    };
  const toFriendlyEventType = (raw) => {
    if (!raw) return "";
    // Accept tpy1Rlgs / tpy2Rstur / rlgs / RLGS etc.
    const upper = String(raw).toUpperCase();
    // strip common prefix like TPY1 / TPY2 / TPY3
    const cleaned = upper.replace(/^TPY\d+/, "");
    // map by common suffixes
    // allow both RLGS and RLG S or R L G S (defensive)
    const key =
      cleaned.includes("RLGS") ? "RLGS" :
      cleaned.includes("RSTUR") ? "RSTUR" :
      cleaned.includes("RFRM") ? "RFRM" :
      cleaned.includes("PRTY") ? "PRTY" :
      cleaned.includes("Others") ? "Others" :
      null;

    return key ? EVENT_LABELS[key] : raw; // fallback to raw if not recognized
  };


  // First non-empty from a list of element IDs
const valAny = (...ids) => {
  for (const id of ids) {
    const el = document.getElementById(id);
    if (!el) continue;
    const v = (el.value ?? "").trim();
    if (v) return v;
  }
  return "";
};

//Got it—the stray “.” is almost always because the template HTML 
//hard-codes the period next to the token (e.g., “… {{cell6g}}.”). 
//When the token is empty, the token vanishes but the trailing dot stays.

// Add a trailing period only when there is content.
const withTrailingDot = (s) => {
  const v = (s || "").trim();
  if (!v) return "";
  // If it already ends with ., !, ?, … don’t add another period
  return /[.!?…]$/.test(v) ? v : v + ".";
};

function setToken(tokens, usedKeys, key, value) {
  const v = (value ?? "").toString().trim();
  tokens[key] = v;           // always set (even empty) so templating finds it
  if (v) usedKeys.push(key); // only “used” when non-empty ⇒ wrappers can auto-hide
}


// Human label of a <select>, fallback to value
const selectText = (id) => {
  const el = document.getElementById(id);
  if (!el) return "";
  const opt = el.options?.[el.selectedIndex];
  const txt = (opt?.text ?? "").trim();
  return txt || (el.value ?? "").trim();
};

  const val = (id) => document.getElementById(id)?.value || "";

  // ---- main mapping loop ---------------------------------------------------
  for (const row of rows) {
    const tokenKey = (row["Required-Cells"] || "").trim(); // e.g. "{{cell2a}}"
    if (!tokenKey) continue;
  
    /*
    This (below) will make corporate Event use the Events column 
    instead of warning about missing eventpltmsit1.html.
    */

    const requiredFlag = hasTemplateColumn
    ? String(row[columnName] || "").trim().toLowerCase()
    : hasGenericColumn
    ? String(row[genericColumn] || "").trim().toLowerCase()
    : "yes";

    if (hasTemplateColumn && requiredFlag !== "yes") {
      // Only gate when a real template column exists
      tokens[tokenKey] = "";
      continue;
    }
//::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
    switch (tokenKey) {
      case "{{cell1a}}": { // Guest names (conditional)
        const guestsEnabled = document.getElementById("radioYesInvtWed")?.checked;
          const guestNames = guestsEnabled
            ? Array.from(document.querySelectorAll("#listContainerWed .listItem"))
                .map(i => i.value.trim()).filter(Boolean).join(", ")
            : "";
          setToken(tokens, usedKeys, tokenKey, guestNames);
          break;
        }

      case "{{cell2a}}": setToken(tokens, usedKeys, tokenKey, formEls.weddingStry?.value?.trim() || ""); break;

      case "{{cell3a}}": { // Couple names
         const bride = formEls.BrideNm?.value?.trim() || "";
        const groom = formEls.BridegrmNm?.value?.trim() || "";
        setToken(tokens, usedKeys, tokenKey, [bride, groom].filter(Boolean).join(" & "));
        break;
      }

      

      // ---------------- Event 1 ----------------
      case "{{cell5a}}": { // details / type (friendly)
        setToken(tokens, usedKeys, tokenKey, toFriendlyEventType(val("tpy1Evt")));
        break;
      }
      
      case "{{cell5b}}": setToken(tokens, usedKeys, tokenKey, pick("tpy1Dte","tpy1Dt")); break;
      case "{{cell5c}}": setToken(tokens, usedKeys, tokenKey, pick("tpy1Tm")); break;
      case "{{cell5d}}": setToken(tokens, usedKeys, tokenKey, pick("tpy1Ctry")); break;
      case "{{cell5e}}": setToken(tokens, usedKeys, tokenKey, pick("tpy1Cty")); break;
      case "{{cell5f}}": setToken(tokens, usedKeys, tokenKey, pick("tpy1Addr","tpy1Adrs")); break;
      case "{{cell5g}}": setToken(tokens, usedKeys, tokenKey, withTrailingDot(pick("tpy1Cmnt"))); break;
     

      // ---------------- Event 2 ----------------
      case "{{cell6a}}": setToken(tokens, usedKeys, tokenKey, selectText("tpy2Evt")); break;
      case "{{cell6b}}": setToken(tokens, usedKeys, tokenKey, valAny("tpy2Dt")); break;
      case "{{cell6c}}": setToken(tokens, usedKeys, tokenKey, valAny("tpy2Tm")); break;
      case "{{cell6d}}": setToken(tokens, usedKeys, tokenKey, valAny("tpy2Ctry")); break;
      case "{{cell6e}}": setToken(tokens, usedKeys, tokenKey, valAny("tpy2Cty")); break;
      case "{{cell6f}}": setToken(tokens, usedKeys, tokenKey, valAny("tpy2Addr","tpy2Adrs")); break;
      case "{{cell6g}}": setToken(tokens, usedKeys, tokenKey, withTrailingDot(valAny("tpy2Cmnt"))); break;

      // ---------------- Event 3 ----------------
      case "{{cell7a}}": setToken(tokens, usedKeys, tokenKey, selectText("tpy3Evt")); break;
      case "{{cell7b}}": setToken(tokens, usedKeys, tokenKey, valAny("tpy3Dt")); break;
      case "{{cell7c}}": setToken(tokens, usedKeys, tokenKey, valAny("tpy3Tm")); break;
      case "{{cell7d}}": setToken(tokens, usedKeys, tokenKey, valAny("tpy3Ctry")); break;
      case "{{cell7e}}": setToken(tokens, usedKeys, tokenKey, valAny("tpy3Cty")); break;
      case "{{cell7f}}": setToken(tokens, usedKeys, tokenKey, valAny("tpy3Addr","tpy3Adrs")); break;
      case "{{cell7g}}": setToken(tokens, usedKeys, tokenKey, withTrailingDot(valAny("tpy3Cmnt"))); break;
      
     
      default: {
        // Unknown token: default to empty (server cleaner removes any orphan shells)
        tokens[tokenKey] = tokens[tokenKey] ?? "";
        break;
      }
    }
  }

  // 4) Image placeholders: {{cellimg01}}, {{cellimg02}}, …
  // Decide which image URL to use (user vs MSI default)
  // --- image tokens (user vs MSI) ---
  const useOwn      = sessionStorage.getItem("msi_image_mode") === "user";
  const uploadedUrl = sessionStorage.getItem("uploadedImageUrl") || "";
  const defaultUrl  = sessionStorage.getItem("defaultMsiImageUrl") || "";
  const selectedImg = useOwn ? uploadedUrl : defaultUrl;

  // Fill commonly-used image tokens if present in this template column
  const imageKeys = ["{{cellimg01}}","{{cellimg02}}","{{cellimg03}}","{{cell4a}}"];
  for (const key of imageKeys) {
    if (tokens[key] == null) tokens[key] = selectedImg || "";
    if (!doNotEscape.includes(key)) doNotEscape.push(key); // prevent URL escaping
  }

  // If some legacy templates still use {{cell4a}} for the primary image, honor it too
  if (tokens["{{cell4a}}"] == null) {
    tokens["{{cell4a}}"] = selectedImg;
    doNotEscape.push("{{cell4a}}");
  }

console.log("[MAPPER] template column:", `${templateId}.html`);
console.log("[MAPPER] E1 raw values:", {
  tpy1Dte: val("tpy1Dte"),
  tpy1Tme: val("tpy1Tme"),
  tpy1Ctry: val("tpy1Ctry")
});
console.log("[MAPPER] tokens sample:", {
  "{{cell5b}}": tokens["{{cell5b}}"],
  "{{cell5c}}": tokens["{{cell5c}}"],
  "{{cell5d}}": tokens["{{cell5d}}"]
});

//:::::::::::: Lightweight debug that won’t break the module
  console.log("[MAPPER:Event1] values", {
  cell5a: tokens["{{cell5a}}"],
  cell5b: tokens["{{cell5b}}"],
  cell5c: tokens["{{cell5c}}"],
  cell5d: tokens["{{cell5d}}"],
  cell5e: tokens["{{cell5e}}"],
  cell5f: tokens["{{cell5f}}"],
  cell5g: tokens["{{cell5g}}"],
});
//::::::::::::::::::Debug end::::::::::::::::::::::::


  return { tokens, doNotEscape, usedKeys };
}