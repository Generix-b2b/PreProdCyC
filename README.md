# Generix Spain · E-Invoicing · Developer Documentation

🌐 **Web:** [https://github.com/Generix-b2b/GenerixCyC](https://github.com/Generix-b2b/GenerixCyC)

[Español](#español) · [English](#english)

---

## Español

Documentación técnica oficial de Generix Spain para la **facturación electrónica B2B** según la Ley 18/2022 (Crea y Crece) y las especificaciones de la AEAT.

La forma más cómoda de consultarla es la **web**: estructura de cada mensaje, enumeraciones, ejemplos por casuística y validador de ficheros. Este repositorio contiene los mismos ficheros para que puedas descargarlos o integrarlos en tus procesos.

### Qué hay en cada carpeta

| Carpeta | Contenido |
|---|---|
| `E-invoicing/Standard/Invoice/` | Factura: schema, ejemplo y guía (`readme.es.md` / `readme.en.md`) en `Json/` y `Xml/` |
| `E-invoicing/Standard/Response/` | Respuesta que devuelve Generix tras cada envío |
| `E-invoicing/Standard/Status/` | Estados de la factura a lo largo de su ciclo de vida |
| `E-invoicing/Standard/Examples/` | Facturas de ejemplo por casuística (`Xml/`, `Json/`) y su índice `catalog.json` |
| `E-invoicing/Standard/Versions/` | Versiones anteriores de los schemas |
| `E-invoicing/AEAT-Documentation/` | Documentación oficial de la AEAT, organizada por ley |

Los formatos **UBL** se publicarán más adelante.

### Cómo empezar

1. Elige tu formato (JSON o XML) y el mensaje (Factura, Respuesta o Estados).
2. Descarga el **schema**: es la referencia oficial.
3. Parte de un **ejemplo** parecido a tu caso y adáptalo.
4. **Valida** tu fichero en la web antes de enviarlo.

### Versiones

Trabaja siempre con la versión vigente de cada schema. Las versiones anteriores están en `E-invoicing/Standard/Versions/`.

### Soporte

Para cualquier duda, contacta con tu interlocutor de Generix Spain indicando el número de factura y, si lo tienes, el mensaje de Respuesta recibido.

---

## English

Official Generix Spain technical documentation for **B2B electronic invoicing** under Law 18/2022 (Crea y Crece) and the AEAT specifications.

The easiest way to browse it is the **website**: message structure, enumerations, examples by scenario and a file validator. This repository contains the same files so you can download them or use them in your processes.

### What each folder contains

| Folder | Content |
|---|---|
| `E-invoicing/Standard/Invoice/` | Invoice: schema, example and guide (`readme.es.md` / `readme.en.md`) in `Json/` and `Xml/` |
| `E-invoicing/Standard/Response/` | Response returned by Generix after each submission |
| `E-invoicing/Standard/Status/` | Invoice statuses throughout its lifecycle |
| `E-invoicing/Standard/Examples/` | Sample invoices by scenario (`Xml/`, `Json/`) and their `catalog.json` index |
| `E-invoicing/Standard/Versions/` | Previous schema versions |
| `E-invoicing/AEAT-Documentation/` | Official AEAT documentation, organised by law |

**UBL** formats will be published later.

### Getting started

1. Choose your format (JSON or XML) and the message (Invoice, Response or Status).
2. Download the **schema**: it is the official reference.
3. Start from an **example** close to your scenario and adapt it.
4. **Validate** your file on the website before sending it.

### Versions

Always use the current version of each schema. Previous versions are in `E-invoicing/Standard/Versions/`.

### Support

For any question, contact your Generix Spain representative quoting the invoice number and, if available, the Response message received.

---

© Generix Group. All rights reserved. See [LICENSE](LICENSE).
