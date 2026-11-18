// modules/template-merger.js

/**
 * Merge the selected template with user data.
 * @param {string} templateId - e.g. "wedtpltmsit1"
 * @param {Object} formElements - object containing form references
 * @returns {Promise<string>} final merged HTML string
 */


/**
Function: mergeTemplateWithData(templateId, formElements)
Loads the correct HTML template
Reads HtmlObjsMapping.json
Applies conditional replacements (e.g. Guest List only if guest radio is Yes)
Returns the final HTML string with placeholders filled
*/

export async function mergeTemplateWithData(templateId, formElements) {
  const htmlFileName = templateId + ".html";
  const mappingUrl = "/databases/HtmlObjsMapping.json";
  const weddingMapUrl = "/databases/WeddingTemplateMap.json";

  // Load JSON as text to guard against stray tokens, then parse
  const [mappingText, mapText] = await Promise.all([
    fetch(mappingUrl).then(r => {
      if (!r.ok) throw new Error(`Failed to load HtmlObjsMapping (${r.status})`);
      return r.text();
    }),
    fetch(weddingMapUrl).then(r => {
      if (!r.ok) throw new Error(`Failed to load WeddingTemplateMap (${r.status})`);
      return r.text();
    })
  ]);

  const sanitize = t => t.replace(/:\s*NaN/gi, ": null");
  const htmlMapping = JSON.parse(sanitize(mappingText));
  const templateMap = JSON.parse(sanitize(mapText));

  const templateMeta = templateMap.find(t => t["Template-html"] === htmlFileName);
  if (!templateMeta) {
    throw new Error(`Template metadata not found for ${htmlFileName}`);
  }

  // Ensure path is correct (note: WeddingTemplateMap paths already include 'public/')
  const templatePath = `/${templateMeta["html-Local-Path"]}/${htmlFileName}`;
  const res = await fetch(templatePath);
  if (!res.ok) {
    throw new Error(`Template HTML not found: ${templatePath} (${res.status})`);
  }
  const rawHtml = await res.text();

  // … build replacements as before …
  const replacements = {};
  const guestListEnabled = document.getElementById("radioYesInvtWed")?.checked;
  const wantsUpload = formElements.radioYes?.checked;

  htmlMapping.forEach(row => {
    const placeholder = row["Required-Cells"];
    const fieldName = row["Html-Corrispondence"];
    const isUsed = row[htmlFileName] === "Yes";
    const condition = (row["Case"] || "").toLowerCase();

    if (!isUsed) return;
    if (condition.includes("guest") && !guestListEnabled) return;
    if (condition.includes("own image") && !wantsUpload) return;

    let value = "";
    switch (fieldName) {
      case "Bride and Bridegroom":
        value = `${formElements.BrideNm?.value || ""} & ${formElements.BridegrmNm?.value || ""}`;
        break;
      case "Short story":
        value = formElements.weddingStry?.value || "";
        break;
      case "Guest Names":
        value = Array.from(formElements.listContainerWed?.querySelectorAll(".listItem") || [])
          .map(el => el.value?.trim())
          .filter(Boolean)
          .join(", ");
        break;
      case "Custom image":
        // Use a URL (e.g., Firebase Storage URL) if available; file name is often insufficient in HTML
        value = formElements.fileInput?.files?.[0]?.name || "";
        break;
      case "Event1-details": value = document.getElementById("tpy1Evt")?.value || ""; break;
      case "Event1-Date":    value = document.getElementById("tpy1Dte")?.value || ""; break;
      case "Event1-Time":    value = document.getElementById("tpy1Tme")?.value || ""; break;
      case "Event1- Country":value = document.getElementById("tpy1Ctry")?.value || ""; break;
      case "Event1- City":   value = document.getElementById("tpy1Cty")?.value || ""; break;
      case "Event1- Address":value = document.getElementById("tpy1Adrs")?.value || ""; break;
      case "Event1- Comment":value = document.getElementById("tpy1Cmnt")?.value || ""; break;

      // TODO: add Event2 / Event3 if your template needs them
    }

    if (placeholder && value) {
      replacements[placeholder] = value;
    }
  });

  let filledHtml = rawHtml;
  Object.entries(replacements).forEach(([key, val]) => {
    // Replace all occurrences (escape key for regex safety if needed)
    filledHtml = filledHtml.split(key).join(val);
  });

  return filledHtml;
}


