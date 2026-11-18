/*
This homePage.js was restructured from the original to integrate smoothly 
with the modular i18n-init.js. Here's what was changed:
- Removed inline loading of i18next scripts.
- Called applyTranslations() directly from the imported i18n-init.js.
- Added event listeners for language switching and carousel slides.
- This makes your setup modular, reusable, and cleaner across multiple pages.

*/


  // ✅ Reapply translations on carousel slide
  const carousel = document.getElementById("carouselExampleInterval");
  if (carousel) {
    carousel.addEventListener("slid.bs.carousel", () => {
      console.log("🌀 Carousel changed, reapplying translations...");
      if (typeof applyTranslations === 'function') {
        applyTranslations();
      }
    });
  }

  // ✅ Optional: reapply on dropdown language switch
  const langSwitcher = document.getElementById("languageSwitcher");
  if (langSwitcher) {
    langSwitcher.addEventListener("change", (event) => {
      const selectedLang = event.target.value;
      i18next.changeLanguage(selectedLang, (err) => {
        if (err) {
          console.error("❌ Language switch failed:", err);
        } else if (typeof applyTranslations === 'function') {
          applyTranslations();
        }
      });
    });
  }

