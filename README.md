# Mantenimiento de Plan DEP

Ejecuta los comandos desde la carpeta del proyecto que contiene `hyrox-app` y el Excel maestro. Los seis archivos que se publican están al mismo nivel: `index.html`, `manifest.json`, `service-worker.js`, `apple-touch-icon.png`, `icon-192.png` e `icon-512.png`. El ZIP los reúne bajo `publicar/`.

## Calendario

Con Python y openpyxl instalados, compara el calendario incorporado con el Excel:

```powershell
python mantenimiento-plan-dep/actualizar_calendario.py
```

Para incorporar una actualización del Excel, agrega `--actualizar`. El script verifica las fechas, metas y rutinas antes de actualizar el bloque de calendario en el HTML. Las opciones `--excel` y `--html` permiten indicar otros archivos.

## Sellar una publicación

Después de editar el HTML, los iconos, el manifest o la lógica del worker, ejecuta:

```powershell
node mantenimiento-plan-dep/sellar-pwa.cjs
```

El script vuelve a calcular los hashes de la política de contenido y el inventario del Service Worker. Publica los archivos resultantes en un solo commit. Si extrajiste el ZIP, usa `node mantenimiento/sellar-pwa.cjs publicar` desde la raíz del paquete.

## Pruebas

Con Node.js y Playwright disponibles, ejecuta:

```powershell
node mantenimiento-plan-dep/pruebas.cjs
node mantenimiento-plan-dep/pruebas-pwa.cjs
```

Los scripts usan Chrome en Windows. Si Chrome o Playwright están en otra ruta, configura `DEP_CHROME` o `DEP_PLAYWRIGHT`. La prueba PWA usa un servidor HTTP local, un perfil temporal, un despliegue incompleto simulado y desconexión del navegador. La prueba general usa una URL simulada. Ambas escriben solo datos de ejemplo. El archivo `pwa-original/index.html` es la copia anterior conservada para reversión del código.
