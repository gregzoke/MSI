document.addEventListener('DOMContentLoaded', function () {
  // Check global variables exist
  if (typeof i18next === 'undefined' || typeof i18nextHttpBackend === 'undefined' || typeof i18nextBrowserLanguageDetector === 'undefined') {
    console.error("❌ i18next or one of its plugins is not loaded correctly.");
    return;
  }

  // Initialize i18next with backend + language detection
  i18next
    .use(i18nextHttpBackend)
    .use(i18nextBrowserLanguageDetector)
    .init({
    //  lng: 'en',  //Removed this because it could override originally selected message.
      // lng: 'en',
      fallbackLng: 'en',
      load: 'languageOnly',
      supportedLngs: ['en', 'it', 'fr', 'es', 'de', 'ja', 'ru', 'sw', 'zh', 'ar', 'he'],
      nonExplicitSupportedLngs: true,
      debug: true,
      backend: {
        loadPath: '/locales/{{lng}}.json'
      },
      /*
      Had to switch language detection from: order: ['localStorage', 'querystring', 'cookie', 'navigator', 'htmlTag'],
                                         to:  order: ['querystring', 'localStorage', 'cookie', 'navigator', 'htmlTag'],   
      Because, if browser had already i18nextLng=en-US in localStorage, it wins before any other language ?lng=it.
      Then i18next tries to load /locales/en-US.json. You do not have that file, so it 404s.
      Then fallback English loads, so the page stays English.
      */
      detection: {
        order: ['querystring', 'localStorage', 'cookie', 'navigator', 'htmlTag'],
        caches: ['localStorage']
      }
    }, function (err, t) {
      if (err) {
        console.error("❌ i18next init error:", err);
      } else {
        console.log("✅ i18next initialized");
        applyTranslations();
      }
    });

  // Translation function
  /*
   When to use which attribute
   data-i18n → plain text
   data-i18n-html → rich text with <code>, <strong>, <h2>
   data-i18n-placeholder → input placeholder
   data-i18n-title → tooltip/title
   data-i18n-value → button/input value
  */
    function applyTranslations() {
      document.querySelectorAll("[data-i18n]").forEach(el => {
        const key = el.getAttribute("data-i18n");
        const translation = i18next.t(key);
        if (translation && translation !== key) {
          el.textContent = translation;
        }
      });

      document.querySelectorAll("[data-i18n-html]").forEach(el => {
        const key = el.getAttribute("data-i18n-html");
        const translation = i18next.t(key);
        if (translation && translation !== key) {
          el.innerHTML = translation;
        }
      });

      document.querySelectorAll("[data-i18n-placeholder]").forEach(el => {
        const key = el.getAttribute("data-i18n-placeholder");
        const translation = i18next.t(key);
        if (translation && translation !== key) {
          el.placeholder = translation;
        }
      });

      document.querySelectorAll("[data-i18n-title]").forEach(el => {
        const key = el.getAttribute("data-i18n-title");
        const translation = i18next.t(key);
        if (translation && translation !== key) {
          el.title = translation;
        }
      });

      document.querySelectorAll("[data-i18n-value]").forEach(el => {
        const key = el.getAttribute("data-i18n-value");
        const translation = i18next.t(key);
        if (translation && translation !== key) {
          el.value = translation;
        }
      });
    }

  // Optional: Re-apply after carousel slide change
  const carousel = document.getElementById('carouselExampleInterval');
  if (carousel) {
    carousel.addEventListener('slid.bs.carousel', () => {
      console.log("🌀 Reapplying translations after carousel slide");
      applyTranslations();
    });
  }

  // Optional: Language switcher dropdown
  const langSwitcher = document.getElementById('languageSwitcher');
  if (langSwitcher) {
    langSwitcher.addEventListener('change', function () {
      const selectedLang = this.value;
      i18next.changeLanguage(selectedLang, () => applyTranslations());
    });
  }
});
