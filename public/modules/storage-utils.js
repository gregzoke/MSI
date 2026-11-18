console.log("✅ storage-utils.js successfully loaded.");

import { getStorage, ref, getDownloadURL } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-storage.js";
import { storage } from "./firebase-init.js";

//::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
//////::::::::::::::::::::::::::: No App Check image handler :::::::::::::::::::::::::::::::::::::
// ✅ Static map of image element IDs to full Firebase download URLs with token

const publicImageURLs = {
  //:::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
  //:::::::::::::::::::::::::::::::::::::::::::::wedtplmis:::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
  //:::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
  wedtpltmsit1: "https://firebasestorage.googleapis.com/v0/b/myspecialinvitation-1c8dd.firebasestorage.app/o/public%2FTpltImages%2Fwith-pics%2Fwedtplt-1.png?alt=media&token=73ea65bc-43e0-4e15-819a-235f639630d0",
  wedtplmsit2: "https://firebasestorage.googleapis.com/v0/b/myspecialinvitation-1c8dd.firebasestorage.app/o/public%2FTpltImages%2Fwith-nopic%2Fnp-wedtplt-2.png?alt=media&token=6d42b678-c228-46d8-b0f5-499fdcd27174",
  wedtplmsit3: "https://firebasestorage.googleapis.com/v0/b/myspecialinvitation-1c8dd.firebasestorage.app/o/public%2FTpltImages%2Fwith-nopic%2Fnp-wedtplt-3.png?alt=media&token=77b27d03-ff54-45ac-a7b5-87397ff7be5e",
  wedtplmsit4: "https://firebasestorage.googleapis.com/v0/b/myspecialinvitation-1c8dd.firebasestorage.app/o/public%2FTpltImages%2Fwith-pics%2Fwedtplt-4.png?alt=media&token=5a7fd426-e4e5-4504-9392-72f95c3bb899",
  wedtplmsit5: "https://firebasestorage.googleapis.com/v0/b/myspecialinvitation-1c8dd.firebasestorage.app/o/public%2FHmPgLinkImgs%2FPrvtCorrected%2Fwhites-and-blacks-Wedding-1.jpg?alt=media&token=224ccd11-4ded-4dc2-a692-98421cdab891",
  wedtplmsit6: "https://firebasestorage.googleapis.com/v0/b/myspecialinvitation-1c8dd.firebasestorage.app/o/public%2FHmPgLinkImgs%2FPrvtCorrected%2Fwhites-and-blacks-Wedding-1.jpg?alt=media&token=224ccd11-4ded-4dc2-a692-98421cdab891",
  wedtplmsit7: "https://firebasestorage.googleapis.com/v0/b/myspecialinvitation-1c8dd.firebasestorage.app/o/public%2FHmPgLinkImgs%2FPrvtCorrected%2Fwhites-and-blacks-Wedding-1.jpg?alt=media&token=224ccd11-4ded-4dc2-a692-98421cdab891",
  wedtplmsit8: "https://firebasestorage.googleapis.com/v0/b/myspecialinvitation-1c8dd.firebasestorage.app/o/public%2FHmPgLinkImgs%2FPrvtCorrected%2Fwhites-and-blacks-Wedding-1.jpg?alt=media&token=224ccd11-4ded-4dc2-a692-98421cdab891",
  wedtplmsit9: "https://firebasestorage.googleapis.com/v0/b/myspecialinvitation-1c8dd.firebasestorage.app/o/public%2FHmPgLinkImgs%2FPrvtCorrected%2Fwhites-and-blacks-Wedding-1.jpg?alt=media&token=224ccd11-4ded-4dc2-a692-98421cdab891",
  wedtplmsit10: "https://firebasestorage.googleapis.com/v0/b/myspecialinvitation-1c8dd.firebasestorage.app/o/public%2FHmPgLinkImgs%2FPrvtCorrected%2Fwhites-and-blacks-Wedding-1.jpg?alt=media&token=224ccd11-4ded-4dc2-a692-98421cdab891",
  wedtplmsit11: "https://firebasestorage.googleapis.com/v0/b/myspecialinvitation-1c8dd.firebasestorage.app/o/public%2FHmPgLinkImgs%2FPrvtCorrected%2Fwhites-and-blacks-Wedding-1.jpg?alt=media&token=224ccd11-4ded-4dc2-a692-98421cdab891",
  wedtplmsit12: "https://firebasestorage.googleapis.com/v0/b/myspecialinvitation-1c8dd.firebasestorage.app/o/public%2FHmPgLinkImgs%2FCprtCorrected%2Fcorporate-events-invitations.jpg?alt=media&token=3687a4af-5627-49b6-a880-b0c0af1c5ed6",
  wedtplmsit13: "https://firebasestorage.googleapis.com/v0/b/myspecialinvitation-1c8dd.firebasestorage.app/o/public%2FHmPgLinkImgs%2FCprtCorrected%2Fcorporate-events-invitations.jpg?alt=media&token=3687a4af-5627-49b6-a880-b0c0af1c5ed6",
  wedtplmsit14: "https://firebasestorage.googleapis.com/v0/b/myspecialinvitation-1c8dd.firebasestorage.app/o/public%2FHmPgLinkImgs%2FCprtCorrected%2Fcorporate-events-invitations.jpg?alt=media&token=3687a4af-5627-49b6-a880-b0c0af1c5ed6",
  wedtplmsit15: "https://firebasestorage.googleapis.com/v0/b/myspecialinvitation-1c8dd.firebasestorage.app/o/public%2FHmPgLinkImgs%2FCprtCorrected%2Fcorporate-events-invitations.jpg?alt=media&token=3687a4af-5627-49b6-a880-b0c0af1c5ed6",
  wedtplmsit16: "https://firebasestorage.googleapis.com/v0/b/myspecialinvitation-1c8dd.firebasestorage.app/o/public%2FHmPgLinkImgs%2FCprtCorrected%2Fcorporate-events-invitations.jpg?alt=media&token=3687a4af-5627-49b6-a880-b0c0af1c5ed6",
  wedtplmsit17: "https://firebasestorage.googleapis.com/v0/b/myspecialinvitation-1c8dd.firebasestorage.app/o/public%2FHmPgLinkImgs%2FCprtCorrected%2Fcorporate-events-invitations.jpg?alt=media&token=3687a4af-5627-49b6-a880-b0c0af1c5ed6",
  wedtplmsit18: "https://firebasestorage.googleapis.com/v0/b/myspecialinvitation-1c8dd.firebasestorage.app/o/public%2FHmPgLinkImgs%2FCprtCorrected%2Fcorporate-events-invitations.jpg?alt=media&token=3687a4af-5627-49b6-a880-b0c0af1c5ed6",
  wedtplmsit19: "https://firebasestorage.googleapis.com/v0/b/myspecialinvitation-1c8dd.firebasestorage.app/o/public%2FHmPgLinkImgs%2FCprtCorrected%2Fcorporate-events-invitations.jpg?alt=media&token=3687a4af-5627-49b6-a880-b0c0af1c5ed6",
  wedtplmsit20: "https://firebasestorage.googleapis.com/v0/b/myspecialinvitation-1c8dd.firebasestorage.app/o/public%2FHmPgLinkImgs%2FCprtCorrected%2Fcorporate-events-invitations.jpg?alt=media&token=3687a4af-5627-49b6-a880-b0c0af1c5ed6",
  //:::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
  //:::::::::::::::::::::::::::::::::::::::::::::wedtplusr:::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
  //:::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
  wedtplusrt1: "https://firebasestorage.googleapis.com/v0/b/myspecialinvitation-1c8dd.firebasestorage.app/o/public%2FTpltImages%2Fwith-pics%2Fwedtplt-1.png?alt=media&token=73ea65bc-43e0-4e15-819a-235f639630d0",
  wedtplusrt2: "https://firebasestorage.googleapis.com/v0/b/myspecialinvitation-1c8dd.firebasestorage.app/o/public%2FTpltImages%2Fwith-nopic%2Fnp-wedtplt-2.png?alt=media&token=6d42b678-c228-46d8-b0f5-499fdcd27174",
  wedtplusrt3: "https://firebasestorage.googleapis.com/v0/b/myspecialinvitation-1c8dd.firebasestorage.app/o/public%2FTpltImages%2Fwith-nopic%2Fnp-wedtplt-3.png?alt=media&token=77b27d03-ff54-45ac-a7b5-87397ff7be5e",
  wedtplusrt4: "https://firebasestorage.googleapis.com/v0/b/myspecialinvitation-1c8dd.firebasestorage.app/o/public%2FTpltImages%2Fwith-pics%2Fwedtplt-4.png?alt=media&token=5a7fd426-e4e5-4504-9392-72f95c3bb899",
  wedtplusrt5: "https://firebasestorage.googleapis.com/v0/b/myspecialinvitation-1c8dd.firebasestorage.app/o/public%2FHmPgLinkImgs%2FPrvtCorrected%2Fwhites-and-blacks-Wedding-1.jpg?alt=media&token=224ccd11-4ded-4dc2-a692-98421cdab891",
  wedtplusrt6: "https://firebasestorage.googleapis.com/v0/b/myspecialinvitation-1c8dd.firebasestorage.app/o/public%2FHmPgLinkImgs%2FPrvtCorrected%2Fwhites-and-blacks-Wedding-1.jpg?alt=media&token=224ccd11-4ded-4dc2-a692-98421cdab891",
  wedtplusrt7: "https://firebasestorage.googleapis.com/v0/b/myspecialinvitation-1c8dd.firebasestorage.app/o/public%2FHmPgLinkImgs%2FPrvtCorrected%2Fwhites-and-blacks-Wedding-1.jpg?alt=media&token=224ccd11-4ded-4dc2-a692-98421cdab891",
  wedtplusrt8: "https://firebasestorage.googleapis.com/v0/b/myspecialinvitation-1c8dd.firebasestorage.app/o/public%2FHmPgLinkImgs%2FPrvtCorrected%2Fwhites-and-blacks-Wedding-1.jpg?alt=media&token=224ccd11-4ded-4dc2-a692-98421cdab891",
  wedtplusrt9: "https://firebasestorage.googleapis.com/v0/b/myspecialinvitation-1c8dd.firebasestorage.app/o/public%2FHmPgLinkImgs%2FPrvtCorrected%2Fwhites-and-blacks-Wedding-1.jpg?alt=media&token=224ccd11-4ded-4dc2-a692-98421cdab891",
  wedtplusrt10: "https://firebasestorage.googleapis.com/v0/b/myspecialinvitation-1c8dd.firebasestorage.app/o/public%2FHmPgLinkImgs%2FPrvtCorrected%2Fwhites-and-blacks-Wedding-1.jpg?alt=media&token=224ccd11-4ded-4dc2-a692-98421cdab891",
  wedtplusrt11: "https://firebasestorage.googleapis.com/v0/b/myspecialinvitation-1c8dd.firebasestorage.app/o/public%2FHmPgLinkImgs%2FPrvtCorrected%2Fwhites-and-blacks-Wedding-1.jpg?alt=media&token=224ccd11-4ded-4dc2-a692-98421cdab891",
  wedtplusrt12: "https://firebasestorage.googleapis.com/v0/b/myspecialinvitation-1c8dd.firebasestorage.app/o/public%2FHmPgLinkImgs%2FCprtCorrected%2Fcorporate-events-invitations.jpg?alt=media&token=3687a4af-5627-49b6-a880-b0c0af1c5ed6",
  wedtplusrt13: "https://firebasestorage.googleapis.com/v0/b/myspecialinvitation-1c8dd.firebasestorage.app/o/public%2FHmPgLinkImgs%2FCprtCorrected%2Fcorporate-events-invitations.jpg?alt=media&token=3687a4af-5627-49b6-a880-b0c0af1c5ed6",
  wedtplusrt14: "https://firebasestorage.googleapis.com/v0/b/myspecialinvitation-1c8dd.firebasestorage.app/o/public%2FHmPgLinkImgs%2FCprtCorrected%2Fcorporate-events-invitations.jpg?alt=media&token=3687a4af-5627-49b6-a880-b0c0af1c5ed6",
  wedtplusrt15: "https://firebasestorage.googleapis.com/v0/b/myspecialinvitation-1c8dd.firebasestorage.app/o/public%2FHmPgLinkImgs%2FCprtCorrected%2Fcorporate-events-invitations.jpg?alt=media&token=3687a4af-5627-49b6-a880-b0c0af1c5ed6",
  wedtplusrt16: "https://firebasestorage.googleapis.com/v0/b/myspecialinvitation-1c8dd.firebasestorage.app/o/public%2FHmPgLinkImgs%2FCprtCorrected%2Fcorporate-events-invitations.jpg?alt=media&token=3687a4af-5627-49b6-a880-b0c0af1c5ed6",
  wedtplusrt17: "https://firebasestorage.googleapis.com/v0/b/myspecialinvitation-1c8dd.firebasestorage.app/o/public%2FHmPgLinkImgs%2FCprtCorrected%2Fcorporate-events-invitations.jpg?alt=media&token=3687a4af-5627-49b6-a880-b0c0af1c5ed6",
  wedtplusrt18: "https://firebasestorage.googleapis.com/v0/b/myspecialinvitation-1c8dd.firebasestorage.app/o/public%2FHmPgLinkImgs%2FCprtCorrected%2Fcorporate-events-invitations.jpg?alt=media&token=3687a4af-5627-49b6-a880-b0c0af1c5ed6",
  wedtplusrt19: "https://firebasestorage.googleapis.com/v0/b/myspecialinvitation-1c8dd.firebasestorage.app/o/public%2FHmPgLinkImgs%2FCprtCorrected%2Fcorporate-events-invitations.jpg?alt=media&token=3687a4af-5627-49b6-a880-b0c0af1c5ed6",
  wedtplusrt20: "https://firebasestorage.googleapis.com/v0/b/myspecialinvitation-1c8dd.firebasestorage.app/o/public%2FHmPgLinkImgs%2FCprtCorrected%2Fcorporate-events-invitations.jpg?alt=media&token=3687a4af-5627-49b6-a880-b0c0af1c5ed6",
// bultpnts: "https://firebasestorage.googleapis.com/v0/b/myspecialinvitation-1c8dd.firebasestorage.app/o/public%2FOthers%2FbulletNew2.png?alt=media&token=968f9524-b6bd-4cbc-8e39-698953d589b0"
  // Add more entries here as needed
};


// 🔄 Load image from static map (no App Check, works on iOS)
export function setImageFromMap(elementId, imageMap) {
  const img = document.getElementById(elementId);
  const url = imageMap[elementId];

  // ✅ Set default preview
  const firstImg = document.getElementById("whtblkwed1Img10");
if (firstImg && firstImg.src) {
  document.getElementById("previewImg").src = firstImg.src;
}

  if (!img || !url) {
    console.warn(`⚠️ No image URL mapped for #${elementId}`);
    return;
  }

  img.src = url;
  console.log(`🖼️ Set image for #${elementId}:`, url);
}

//::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
//////::::::::::::::::::::::::::: End No App Check image handler ::::::::::::::::::::::::::::::::::

// 🔄 Load a single image with fallback and Safari fixes (used when App Check is active)
export async function loadImage(storagePath, imgElement, fallbackPath = "../favicon.png") {
  try {
    const fileRef = ref(storage, storagePath);
    const resolvedUrl = await getDownloadURL(fileRef);

    console.log(`✅ Setting image src for #${imgElement.id}: ${resolvedUrl}`);

    imgElement.loading = "eager";
    imgElement.style.display = "block";
    imgElement.style.visibility = "visible";
    imgElement.style.opacity = "1";
    imgElement.src = resolvedUrl;

    if ("decode" in imgElement) {
      await imgElement.decode();
    }

    imgElement.style.display = "none";
    void imgElement.offsetHeight;
    imgElement.style.display = "block";

    // Force full Safari repaint on iOS
    if (/iP(hone|ad|od)/.test(navigator.userAgent)) {
      const clone = imgElement.cloneNode(true);
      imgElement.replaceWith(clone);
    }

    console.log(`[${imgElement.id}] → Image src set to: ${resolvedUrl}`);
    imgElement.onload = () => console.log(`[${imgElement.id}] → Image loaded`);
    imgElement.onerror = () => console.error(`[${imgElement.id}] → Image failed to load`);

  } catch (error) {
    console.error(`Error loading image "${storagePath}":`, error);
    if (fallbackPath) {
      imgElement.src = fallbackPath;
      imgElement.alt = "Fallback image used";
    } else {
      imgElement.alt = "Image failed to load";
    }
  }
}



/*
✅ If an element isn’t found:
→ console.warn(...) logs it but continues with the rest.

✅ If a Firebase image fails to load:
→ You still get a clean console.error(...), without crashing.
*/
//import { getStorage, ref, getDownloadURL } from "firebase/storage";
//const storage = getStorage();

export async function loadAssetsBatch(assets) {
    for (const asset of assets) {
        const { path, elementId } = asset;
        const el = document.getElementById(elementId);

        if (!el) {
            console.warn(`⚠️ Element with ID "${elementId}" not found in DOM. Skipping asset: ${path}`);
            continue;
        }

        try {
            const url = await getDownloadURL(ref(storage, path));
            el.src = url;
        } catch (err) {
            console.error(`❌ Failed to load asset "${path}" for element "${elementId}":`, err);
        }
    }
}


//  load templates images from json 
let imageMapFromJson = null;

export async function loadPublicImageMap() {
  if (!imageMapFromJson) {
    const res = await fetch("/modules/public-image-map.json");
    if (!res.ok) throw new Error("❌ Failed to load public-image-map.json");
    imageMapFromJson = await res.json();
  }
  return imageMapFromJson;
}


export async function loadImageMap() {
  try {
    const response = await fetch("/databases/tmplts-core-img-link.json");
    const map = await response.json();
    console.log("✅ JSON map loaded:", map);
    return map;
  } catch (err) {
    console.error("❌ Failed to load image map JSON:", err);
    return {};
  }
}