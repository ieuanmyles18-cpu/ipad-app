# Composite Material Selector

A dark-themed web app for composite and mechanical engineers, made for the iPad (works on any browser).

- **Adhesives**: compare up to three structural adhesives (3M Scotch-Weld, Huntsman Araldite, Henkel Loctite) on a
  pentagon of lap shear, peel, elongation, cure speed and heat resistance (Tg); rank them by your own priorities.
- **Ply builder**: stack Toray and SHD prepreg plies at any angle; get cured thickness, areal mass, in-plane and
  flexural stiffness (classical lamination theory) and first-ply failure under your loads (Tsai-Wu or max stress).
- **Prepregs & resins**: ply material data plus SHD and Delta Preg resin-system catalogues.

Every value lives in `data/*.json` with its source document, revision and test conditions.
Supplier data is typical, not design allowables: confirm against current data sheets before design use.

## Use it on the iPad
1. On GitHub: Settings → Pages → Build and deployment → Source "Deploy from a branch", pick this branch and `/ (root)`.
2. Open the Pages URL in Safari, then Share → Add to Home Screen. It opens full screen and works offline.

No build step and no dependencies: `index.html`, `styles.css`, `app.js`, `sw.js` and the JSON data.
To try it locally: `python3 -m http.server` in this folder and open http://localhost:8000.
After changing files, bump `VERSION` in `sw.js` so installed copies refresh.
