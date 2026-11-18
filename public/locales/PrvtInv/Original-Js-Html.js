
</head>
<body>
<div> 
<div style="text-align:center">
  <h1 data-i18n="PrvtInv">PRIVATE INVITATIONS</h1>
  <p data-i18n="PrvtInvtClik">Click on your interest for more details:</p>
</div>
<h4 data-i18n="Weddng">WEDDING</h4>
<div class="row">
  <div class="column">
    <img src="https://drive.google.com/thumbnail?id=1SuDOrjy5emdXqqxbHDNl1I-3sE9I9M3s" alt="

<h4 data-i18n="Bday">BIRTHDAY</h4>

  </div>
  <div class="column">
    <img src="https://drive.google.com/thumbnail?id=1n-k1cs8gNwMegPm2ZE_EAyWBad3zlbnS" alt="

  
Private Party
    
  </div>
  <div class="column">
    <img src="https://drive.google.com/thumbnail?id=1Qx9UMsr8ZyRA3XlDcvcOWSEQ21xxZ4h9" alt="


Club Party


  <div class="column">
    <img src="https://drive.google.com/thumbnail?id=18uxTgIMblsUGkO0lbSVXgE44cXVDEY0S" alt="


Anniversary
    <img src="https://drive.google.com/thumbnail?id=1H1QF35RN11GPPirFzoDkHk-nhwG9h95C" alt="


Christian Ceremony
    <img src="https://drive.google.com/thumbnail?id=1GgI3XifFRVfoqTTyHHcuV7tVwob3AFx5" alt="


Muslim Ceremony

    <img src="https://drive.google.com/thumbnail?id=1TrWCfOF5nLR38hXOeTT1cLpD94YyTRxF" alt="


Judea Ceremony

    <img src="https://drive.google.com/thumbnail?id=1WIyY01DCFUtjW2vHTgcwCfbyg9N1SmNv" alt="

Buddhist Ceremony

    <img src="https://drive.google.com/thumbnail?id=1Lx6C6hARe5aVpNCotciy3bZF4sJYqbQJ" alt="

 
  Funeral

    <img src="https://drive.google.com/thumbnail?id=18qUMjopI2k5mj-ESR5ukHl2O1HlRGVb2" alt="

Other Invitations
    <img src="https://drive.google.com/thumbnail?id=1PMFQofbL34Iu-iGA-5iNFxtc3bkeAkIp" alt="



<a href="/login.html"
button class="button button2" target="_blank" data-i18n="LgIn">Login or SignUp to Start</a> 
</div>

</div>

<script>
/*
//////////////////////////////FUNCTIONS EXPLAINED///////////////////////////////////////////////////

1: Google Drive ID Extraction:
::::::::::::::::::::::::::::::::
- The match(/id=([^&]+)/)?.[1] extracts the id parameter from the Google Drive URL.
- This ID is used for mapping.

2: Fallback Handling:
::::::::::::::::::::::::::::::::
- If no mapping exists, the original ID or file name is reused.

3: Image Source Adjustment:
::::::::::::::::::::::::::::::::
- For Google Drive images, reconstruct the URL with the mapped id.

What to Check:
Ensure that the imageMappingA and imageMappingB include the correct Google Drive IDs or filenames.
Verify that your image URLs are consistent between the <img> elements and mappings.

//////////////////////////////////////////////////////////////////////////////////////////////////
*/

  function myFunctionB(imgs2) {
    // Correct mapping for images in the second section
    const imageMappingB = {
      "10_fsZIMNeGylCHYc0jZZtOUAIClm1jjH": "10_fsZIMNeGylCHYc0jZZtOUAIClm1jjH",
      "1n-k1cs8gNwMegPm2ZE_EAyWBad3zlbnS": "1n-k1cs8gNwMegPm2ZE_EAyWBad3zlbnS",
      "1Qx9UMsr8ZyRA3XlDcvcOWSEQ21xxZ4h9": "1Qx9UMsr8ZyRA3XlDcvcOWSEQ21xxZ4h9",
      "18uxTgIMblsUGkO0lbSVXgE44cXVDEY0S": "18uxTgIMblsUGkO0lbSVXgE44cXVDEY0S",
      "1H1QF35RN11GPPirFzoDkHk-nhwG9h95C": "1H1QF35RN11GPPirFzoDkHk-nhwG9h95C",
      "18qUMjopI2k5mj-ESR5ukHl2O1HlRGVb2": "18qUMjopI2k5mj-ESR5ukHl2O1HlRGVb2",
      "1GgI3XifFRVfoqTTyHHcuV7tVwob3AFx5": "1GgI3XifFRVfoqTTyHHcuV7tVwob3AFx5", 
      "1TrWCfOF5nLR38hXOeTT1cLpD94YyTRxF": "1TrWCfOF5nLR38hXOeTT1cLpD94YyTRxF",
      "1Lx6C6hARe5aVpNCotciy3bZF4sJYqbQJ": "1Lx6C6hARe5aVpNCotciy3bZF4sJYqbQJ",
      "1PMFQofbL34Iu-iGA-5iNFxtc3bkeAkIp": "1PMFQofbL34Iu-iGA-5iNFxtc3bkeAkIp"
      
    };
  
    var expandImg2 = document.getElementById("expandedImg2");
    var imgText2 = document.getElementById("imgtext2");
  
    // Extract Google Drive ID or filename
    const srcUrl2 = imgs2.src;
    const driveIdOrFilename = srcUrl2.match(/id=([^&]+)/)?.[1] || srcUrl2.split("/").pop();
  
    // Use the mapping to determine the new image
    const newImageIdOrFilename = imageMappingB[driveIdOrFilename] || driveIdOrFilename; // Fallback
    expandImg2.src = newImageIdOrFilename.startsWith("http") 
      ? newImageIdOrFilename 
      : `https://drive.google.com/thumbnail?id=${newImageIdOrFilename}`;
    imgText2.innerHTML = imgs2.alt;
    expandImg2.parentElement.style.display = "block";
  }
  

  <!-- Link to JavaScript -->
  
</script>

<script type="module" src="privateInvitation.js"></script>

</body>
</html>




<!-- JS 
:::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
-->




// Function to dynamically load scripts in order
function loadScript(url, callback) {
    const script = document.createElement("script");
    script.src = url;
    script.onload = callback;
    document.head.appendChild(script);
}

// Load i18next & plugins in sequence to avoid race conditions
loadScript("https://unpkg.com/i18next@21.6.16/dist/umd/i18next.min.js", function () {
    console.log("✅ i18next loaded!");

    loadScript("https://unpkg.com/i18next-http-backend@1.3.1/i18nextHttpBackend.min.js", function () {
        console.log("✅ i18next-http-backend loaded!");

        loadScript("https://unpkg.com/i18next-browser-languagedetector@6.1.3/i18nextBrowserLanguageDetector.min.js", function () {
            console.log("✅ i18next-browser-languagedetector loaded!");

            // Now initialize i18next
            initializeI18next();
        });
    });
});

// Function to initialize i18next
function initializeI18next() {
    if (typeof i18next === "undefined") {
        console.error("❌ i18next is still undefined. Initialization aborted.");
        return;
    }
    
/*
    i18next
        .use(i18nextHttpBackend)
        .use(i18nextBrowserLanguageDetector)
        .init({
            lng: 'en', // Default language
            debug: true,
            fallbackLng: ['en'], // Ensures it doesn't look for "dev.json"
            backend: {
                loadPath: '/locales/{{lng}}.json' // Ensure correct absolute path
            }
        }, function (err, t) {
            if (err) {
                console.error("❌ i18next initialization failed:", err);
                return;
            }
            console.log("✅ i18next initialized!");
            applyTranslations(); // Apply translations on load
        });


    // Language switch event
    document.getElementById("languageSwitcher").addEventListener("change", function (event) {
        i18next.changeLanguage(event.target.value, function (err, t) {
            if (err) {
                console.error("❌ Language switch failed:", err);
                return;
            }
            applyTranslations();
        });
    
    i18next.changeLanguage(event.target.value, function (err, t) {
    if (err) {
        console.error("❌ Language switch failed:", err);
        return;
    }
    console.log(`✅ Language switched to: ${event.target.value}`);
    applyTranslations();
});


    });
}

*/

/* ::::::::::::::::::::::::::::::::::::::::::: new version ::::::::::::::::::::::::::::::::::::::::::::*/

i18next
    .use(i18nextHttpBackend)
    .use(i18nextBrowserLanguageDetector)
    .init({
        lng: 'en', // Default language
        debug: true,
        fallbackLng: 'en',
        detection: {
            order: ['navigator', 'querystring', 'cookie', 'localStorage', 'htmlTag'],
            caches: ['cookie'], // Store selected language in cookies
        },
        backend: {
            loadPath: '/locales/{{lng}}.json',
        },
    }, function (err, t) {
        if (err) {
            console.error("❌ i18next initialization failed:", err);
            return;
        }
        console.log("✅ i18next initialized!");
        applyTranslations(); // Apply translations on load

        // Handle language change based on dropdown
        document.getElementById("languageSwitcher").addEventListener("change", function (event) {
            const selectedLang = event.target.value;
            i18next.changeLanguage(selectedLang, function (err, t) {
                if (err) {
                    console.error("❌ Language switch failed:", err);
                    return;
                }
                applyTranslations(); // Reapply translations after language change
            });
        });
    });

}





// Function to apply translations
function applyTranslations() {
    console.log("🔄 Applying translations...");

    // Translate standard text elements
    document.querySelectorAll("[data-i18n]").forEach(el => {
        let key = el.getAttribute("data-i18n");
        let translatedText = i18next.t(key);
        if (translatedText && translatedText !== key) {
            console.log(`🔄 Translating: "${key}" → "${translatedText}"`);
            el.innerText = translatedText;
        }
    });

    // **Translate SVG Text Elements**
    document.querySelectorAll("svg text[data-i18n]").forEach(el => {
        let key = el.getAttribute("data-i18n");
        let translatedText = i18next.t(key);
        if (translatedText && translatedText !== key) {
            console.log(`🔄 Translating SVG: "${key}" → "${translatedText}"`);
            el.textContent = translatedText; // SVG requires direct textContent update
        }
    });
}

// **Ensure translations update when the carousel slides**
document.getElementById('carouselExampleInterval').addEventListener('slid.bs.carousel', function () {
    console.log("🌀 Carousel changed, reapplying translations...");
    applyTranslations();
});


























