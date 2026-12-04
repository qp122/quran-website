
const API = "https://api.alquran.cloud/v1";
const EDITION = "quran-uthmani";

let page = 1;
let selectedAyah = null;
let surahs = [];

const mushaf = document.getElementById("mushaf");
const loading = document.getElementById("loading");
const suggestions = document.getElementById("suggestions");
const toolbar = document.getElementById("selectionToolbar");

async function getData(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error("Network error");

    const result = await response.json();
    if (result.code !== 200) throw new Error("API error");

    return result.data;
}

// تحميل صفحة المصحف
async function showPage(number) {
    if (number < 1 || number > 604) return;

    page = number;
    mushaf.innerHTML = "";
    loading.hidden = false;
    toolbar.hidden = true;

    try {
        const data = await getData(
            `${API}/page/${page}/${EDITION}`
        );

        let previousSurah = null;

        data.ayahs.forEach(ayah => {
            if (previousSurah !== ayah.surah.number) {
                if (ayah.numberInSurah === 1) {
                    const heading = document.createElement("div");
                    heading.className = "surah-heading";
                    heading.textContent = ayah.surah.name;
                    mushaf.appendChild(heading);
                }

                previousSurah = ayah.surah.number;
            }

            const span = document.createElement("span");
            span.className = "ayah";
            span.textContent = ayah.text + " ";

            span.dataset.number = ayah.number;
            span.dataset.surah = ayah.surah.number;
            span.dataset.verse = ayah.numberInSurah;

            const numberSpan = document.createElement("span");
            numberSpan.className = "ayah-number";
            numberSpan.textContent = `۞ ${ayah.numberInSurah} `;

            mushaf.appendChild(span);
            mushaf.appendChild(numberSpan);
        });

        document.getElementById("pageNumber").textContent =
            `صفحة ${page} من 604`;

        loading.hidden = true;

        window.scrollTo(0, 0);

    } catch {
        loading.hidden = false;
        loading.textContent = "تعذر تحميل الصفحة. حاول مجدداً.";
    }
}

// قائمة السور
async function loadSurahs() {
    try {
        surahs = await getData(`${API}/surah`);

        const list = document.getElementById("surahList");
        list.innerHTML = "";

        surahs.forEach(surah => {
            const button = document.createElement("button");
            button.textContent = surah.name;

            button.onclick = async () => {
                const data = await getData(
                    `${API}/surah/${surah.number}/${EDITION}`
                );

                document.getElementById("surahPanel").hidden = true;
                showPage(data.ayahs[0].page);
            };

            list.appendChild(button);
        });
    } catch {
        document.getElementById("surahList").textContent =
            "تعذر تحميل السور.";
    }
}

document.getElementById("surahsBtn").onclick = () => {
    const panel = document.getElementById("surahPanel");
    panel.hidden = !panel.hidden;
};

// البحث والاقتراحات
const searchInput = document.getElementById("searchInput");

searchInput.addEventListener("input", () => {
    const query = searchInput.value.trim();

    suggestions.innerHTML = "";
    suggestions.hidden = true;

    if (!query) return;

    const matches = surahs.filter(s =>
        s.name.includes(query) ||
        s.englishName.toLowerCase().includes(query.toLowerCase())
    ).slice(0, 6);

    matches.forEach(surah => {
        const item = document.createElement("div");
        item.className = "suggestion";
        item.textContent = `📖 ${surah.name}`;

        item.onclick = async () => {
            const data = await getData(
                `${API}/surah/${surah.number}/${EDITION}`
            );

            suggestions.hidden = true;
            searchInput.value = surah.name;
            showPage(data.ayahs[0].page);
        };

        suggestions.appendChild(item);
    });

    if (query.length >= 2) {
        suggestions.hidden = false;
        searchAyahs(query);
    } else {
        suggestions.hidden = matches.length === 0;
    }
});

async function searchAyahs(query) {
    try {
        const data = await getData(
            `${API}/search/${encodeURIComponent(query)}/all/${EDITION}`
        );

        data.matches.slice(0, 5).forEach(ayah => {
            const item = document.createElement("div");
            item.className = "suggestion";

            item.textContent =
                `${ayah.surah.name} - آية ${ayah.numberInSurah}: ${ayah.text}`;

            item.onclick = () => {
                suggestions.hidden = true;
                searchInput.value = ayah.text;
                showPage(ayah.page);
            };

            suggestions.appendChild(item);
        });
    } catch {
        // لا توجد نتائج مطابقة
    }
}

// إعدادات المظهر
const settings = document.getElementById("settingsPanel");

document.getElementById("settingsBtn").onclick = () => {
    settings.hidden = !settings.hidden;
};

document.getElementById("closeSettings").onclick = () => {
    settings.hidden = true;
};

function applySettings() {
    const theme = document.getElementById("themeSelect").value;
    const size = document.getElementById("fontSize").value;
    const font = document.getElementById("fontSelect").value;

    document.body.classList.remove("dark", "light", "paper");
    document.body.classList.add(theme);

    mushaf.style.fontSize = size + "px";
    mushaf.style.fontFamily = font === "serif"
        ? '"Traditional Arabic", "Amiri", serif'
        : "Arial, sans-serif";

    localStorage.setItem("mushafSettings",
        JSON.stringify({theme, size, font}));
}

try {
    const saved = JSON.parse(
        localStorage.getItem("mushafSettings") || "null"
    );

    if (saved) {
        document.getElementById("themeSelect").value = saved.theme;
        document.getElementById("fontSize").value = saved.size;
        document.getElementById("fontSelect").value = saved.font;
    }
} catch {}

["themeSelect", "fontSize", "fontSelect"].forEach(id => {
    document.getElementById(id).addEventListener(
        "input", applySettings
    );
    document.getElementById(id).addEventListener(
        "change", applySettings
    );
});

// تحديد الآية وإظهار شريط الأدوات
document.addEventListener("selectionchange", () => {
    const selection = window.getSelection();

    if (!selection || selection.isCollapsed) {
        toolbar.hidden = true;
        return;
    }

    const node = selection.anchorNode;
    if (!node || !mushaf.contains(node)) {
        toolbar.hidden = true;
        return;
    }

    const ayahElement = node.parentElement.closest(".ayah");
    if (!ayahElement) return;

    selectedAyah = {
        number: ayahElement.dataset.number,
        surah: ayahElement.dataset.surah,
        verse: ayahElement.dataset.verse,
        text: selection.toString()
    };

    const rect = selection.getRangeAt(0).getBoundingClientRect();

    toolbar.style.top = Math.max(10, rect.top - 65) + "px";
    toolbar.style.left = Math.max(5, rect.left) + "px";
    toolbar.hidden = false;
});

// نسخ
document.getElementById("copyBtn").onclick = async () => {
    if (!selectedAyah) return;

    await navigator.clipboard.writeText(selectedAyah.text);
    toolbar.hidden = true;
};

// الاستماع
document.getElementById("listenBtn").onclick = async () => {
    if (!selectedAyah) return;

    try {
        const data = await getData(
            `${API}/ayah/${selectedAyah.number}/ar.alafasy`
        );

        const audio = document.getElementById("audioPlayer");
        audio.src = data.audio;
        audio.hidden = false;
        await audio.play();
    } catch {
        alert("تعذر تشغيل التلاوة.");
    }
};

// العلامة المرجعية
document.getElementById("bookmarkBtn").onclick = () => {
    if (!selectedAyah) return;

    localStorage.setItem("lastBookmark",
        JSON.stringify(selectedAyah));

    alert("تم حفظ العلامة المرجعية.");
};

// مشاركة
document.getElementById("shareBtn").onclick = async () => {
    if (!selectedAyah) return;

    const text = selectedAyah.text;

    if (navigator.share) {
        await navigator.share({text});
    } else {
        await navigator.clipboard.writeText(text);
        alert("تم نسخ الآية للمشاركة.");
    }
};

// التفسير
document.getElementById("tafsirBtn").onclick = () => {
    alert("ميزة التفسير بنضيفها بعد اختيار مصدر تفسير موثوق.");
};

// أزرار الصفحات
document.getElementById("prevPage").onclick = () =>
    showPage(page - 1);

document.getElementById("nextPage").onclick = () =>
    showPage(page + 1);

// تشغيل الموقع على صفحة الفاتحة
applySettings();

loadSurahs().then(() => showPage(1));
