# Aerial → 3D (GitHub Pages)

Statik HTML+JS layihəsi. `index.html` səhnəni açır, `app.js` isə 3D mesh-i yaradır.
Şəkil Base64 kimi `index.html` daxilində yerləşir (window.__AERIAL_DATA_URL__).

## Lokal test
Sadəcə `index.html` faylını bir http serverlə açın (məs. Python):
```bash
python -m http.server 8000
# sonra brauzerdə http://localhost:8000/aerial-3d-ghpages/
```

## GitHub Pages
1. GitHub-da boş bir repo yaradın, məsələn `aerial-3d`.
2. Bu qovluqdakı faylları repoya əlavə edin (index.html və app.js kökdə olsun).
3. Repo -> Settings -> Pages -> Source: **Deploy from a branch**, Branch: `main` (və ya `master`), Folder: `/ (root)`.
4. Yadda saxla. Səhifə linki belə olacaq: `https://USERNAME.github.io/REPO/`.
