/*
The advantage is important: this file knows nothing about Firebase, authentication or navigation. 
If something were wrong with the guide selector, it should not interfere with the SMD login process.
Remember to deploy after changes are applied.
*/

const SMD_GUIDIDE_URLS = {
  en: "https://docs.google.com/videos/d/1XMVTjcGBvYY2reSgvHJUgCEvsLbFMBk-UiGhnG6Ggxc/play?usp=sharing",
  it: "https://docs.google.com/videos/d/1qPKtWYUPvdkgisQ-zGo-R5DbK6w6Mw7AOTGny1eGcrc/play?usp=sharing",
  fr: "https://docs.google.com/videos/d/1x0AjDdrPzKpYt5srJzxs97ExM8VuJeuwuQ1W3fi3dEo/play?usp=sharing",
  es: "https://docs.google.com/videos/d/1eN5HfJVG1ioaj9OsNe5Az6iiLhbFvWOEtbxXrPbw0YI/play?usp=sharing",
  de: "https://docs.google.com/videos/d/1P3FxA0MKO4ktKkvgR7r_psdu6AX_YDd0ey-Z1hV4YSw/play?usp=sharing",
  ja: "https://docs.google.com/videos/d/10fvFyncFgIuSRqqqK44N5e7NiWKMnicb4iyaLmai72w/play?usp=sharing",
  ru: "https://docs.google.com/videos/d/14sooU_40JQCEW_MBJfapd_SMY-wLmELUIN4cUTqa6Ds/play?usp=sharing",
  sw: "https://docs.google.com/videos/d/1hv7IdYT0LhJTak_31KCvDekBy_eqteC574UedSk3ISE/play?usp=sharing",
  zh: "https://docs.google.com/videos/d/1H40_b5KSyxIzpPzwhHU5D4Dwst7aIe5l00qzqICPr7Q/play?usp=sharing",
  ar: "https://docs.google.com/videos/d/10yHaft3coDUu1y6PepQ2jrEecSNRKfe76jJUTKKrcPc/play?usp=sharing",
  he: "https://docs.google.com/videos/d/1TxT-JOjHfDoGeojpbOwaI6xfUwHOLjny-5uSQg3vt-o/play?usp=sharing"
};


/*:::::::::::::::::::::::::::::: I had to avoid firebase storage below, due to browser caching issues :::::::::::::::::::::::::::::::::::
/*
const SMD_GUIDIDE_URLS = {
  en: "https://www.myspecialinvitation.com/videos/assets/save-my-si-date/SaveMySiDate-en.mp4",
  it: "https://www.myspecialinvitation.com/videos/assets/save-my-si-date/SaveMySiDate-it.mp4",
  fr: "https://www.myspecialinvitation.com/videos/assets/save-my-si-date/SaveMySiDate-fr.mp4",
  es: "https://www.myspecialinvitation.com/videos/assets/save-my-si-date/SaveMySiDate-es.mp4",
  de: "https://www.myspecialinvitation.com/videos/assets/save-my-si-date/SaveMySiDate-de.mp4",
  ja: "https://www.myspecialinvitation.com/videos/assets/save-my-si-date/SaveMySiDate-ja.mp4",
  ru: "https://www.myspecialinvitation.com/videos/assets/save-my-si-date/SaveMySiDate-ru.mp4",
  sw: "https://www.myspecialinvitation.com/videos/assets/save-my-si-date/SaveMySiDate-sw.mp4",
  zh: "https://www.myspecialinvitation.com/videos/assets/save-my-si-date/SaveMySiDate-zh.mp4",
  ar: "https://www.myspecialinvitation.com/videos/assets/save-my-si-date/SaveMySiDate-ar.mp4",
  he: "https://www.myspecialinvitation.com/videos/assets/save-my-si-date/SaveMySiDate-he.mp4"
};

*/

/* ============================================================
   LOGIN PAGE USER GUIDE
   ============================================================ */

const loginGuideLanguage =
  document.getElementById("smdGuideLanguage");

const loginGuideButton =
  document.getElementById("smdOpenGuideBtn");

if (loginGuideLanguage && loginGuideButton) {

  loginGuideButton.addEventListener("click", () => {

    const language =
      loginGuideLanguage.value || "en";

    const guideUrl =
      SMD_GUIDIDE_URLS[language] ||
      SMD_GUIDIDE_URLS.en;

    window.open(
      guideUrl,
      "_blank",
      "noopener,noreferrer"
    );
  });

}


/* ============================================================
   INDEX PAGE USER GUIDE
   Uses the existing SMD page language selector
   ============================================================ */

const indexGuideButton =
  document.getElementById("smdIndexGuideBtn");

const indexLanguageSelect =
  document.getElementById("smdLangSelect");

if (indexGuideButton && indexLanguageSelect) {

  indexGuideButton.addEventListener("click", () => {

    const language =
      indexLanguageSelect.value || "en";

    const guideUrl =
      SMD_GUIDIDE_URLS[language] ||
      SMD_GUIDIDE_URLS.en;

    window.open(
      guideUrl,
      "_blank",
      "noopener,noreferrer"
    );

  });

}