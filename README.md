# SteelConstruction-Calculator

Strommontazh's web calculator for prefabricated buildings. Use it to choose building dimensions and specifications, inspect the building in 3D, and get a preliminary estimate for fabrication and installation.

[Open the calculator](https://steel-config-cimypx.atomicrhubarb8.chatgpt.site/)

## How to use it

1. Enter the building's length, width, and wall height in metres.
2. Choose an uninsulated building clad in profiled steel sheeting or an insulated building clad in sandwich panels. For an insulated building, select the panel thickness.
3. Enter the number, width, and height of the windows and doors. The same dimensions apply to every opening of each type. The calculator warns you if the openings do not fit.
4. Select the installation region and click **«Рассчитать стоимость»** (Calculate cost).

Drag to rotate the model, use the mouse wheel or pinch to zoom, and switch between front and top views. The floor area, wall cladding area, roof area, and building volume appear below the model.

## What the estimate covers

The calculator shows the cost of fabrication and materials, installation, the total, and the price per square metre of floor area. Indicative fabrication and installation costs start at RUB 40,000 per square metre. The estimate covers the steel frame, wall cladding, roofing, selected windows and doors, and installation on a prepared foundation. Installation costs are adjusted for the selected region.

Design, foundations, flooring, delivery, and building services are priced separately. The final price and VAT treatment are confirmed in the commercial quote.

## Run locally

Open `index.html` in your browser. The project uses HTML, CSS, and JavaScript and runs without a build step or backend. To serve it over HTTP, run the following command from the repository root.

```bash
python3 -m http.server 8000
```

Then open [http://localhost:8000](http://localhost:8000).

## Project structure

- `index.html` contains the form, 3D viewer, and estimate display.
- `style.css` defines the styles and responsive layout.
- `app.js` handles calculations, placement of openings, and model rendering.
- `fonts/` contains the interface fonts.
