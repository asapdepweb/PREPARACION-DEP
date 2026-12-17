# Plan DEP — auditoría de seguridad y conservación de datos

## Revisión previa

La versión de partida es la 3 de la Biblioteca. El HTML original tiene SHA-256 `CD291BD58410AAB26A575D85DE476CDF9F0C83FF2946019B5113F27570D3BC0A`. La aplicación publicada se compone de `index.html`, con estilos, lógica, fotografía y plan integrados. Los archivos de mantenimiento sirven para verificar el calendario y ejecutar pruebas desde el equipo de desarrollo. El Excel es fuente de planificación y no forma parte del sitio.

El código permite consultar el calendario y las rutinas, registrar o editar actividades, comparar pesos y series, armar rutinas y exportar o importar JSON. Sus datos, formularios y conversiones funcionan sin peticiones externas una vez abierto el HTML. No se identificaron bibliotecas remotas, analítica, solicitudes de API, integración con cuentas ni sincronización. La reapertura offline carecía de una copia de los recursos administrada por la app.

### Inventario de datos y regla de conservación

| Ubicación | Contenido y tratamiento |
|---|---|
| `localStorage`, clave `mi-plan-hyrox-2027:v1:<ruta-normalizada>` | Historial de actividades, ejercicios, pesos en su unidad de captura, referencia del peso, series, repeticiones y rutinas personalizadas. El esquema vigente es 2 y el lector acepta respaldos 1 y 2. Se mantiene la clave y el esquema. |
| Clave anterior sin la barra final | Respaldo de lectura para instalaciones anteriores. Se conserva intacta. |
| Clave principal seguida de `:recovery` | Copia de los registros sustituidos durante una restauración manual. La instalación y la actualización de la PWA no acceden a esta clave. |
| IndexedDB `plan-dep-write-lock` | Exclusivamente un mecanismo para ordenar escrituras simultáneas cuando Web Locks no está disponible. El historial sigue en `localStorage`. |
| Borradores | En la versión inicial de la PWA permanecían en memoria. La actualización de la revisión final usa claves separadas de `localStorage` para recuperarlos al reabrir, sin incorporarlos a los registros confirmados ni al JSON. |
| HTML publicado | Calendario y rutinas programadas que venían incorporados en la versión anterior. Estos datos son parte del código distribuido. |

El procedimiento de instalación se separa del de transferencia de datos. WebKit documenta que los datos del sitio de una app de pantalla de inicio están aislados de Safari. Un icono nuevo puede abrir una sesión sin los registros de Safari. Cambiar el dominio, la ruta o el perfil también puede separar el historial de la copia nueva. Se detuvo cualquier cambio de alojamiento, instalación en el dispositivo o traspaso real. Primero se debe exportar y verificar el JSON en la ubicación original y conservar esa copia hasta comprobar el historial en la app instalada. El código se prueba exclusivamente con datos de ejemplo aislados. [Aislamiento de datos en WebKit](https://webkit.org/tracking-prevention/#home-screen-web-application-domain-exempt-from-itp)

### Hallazgos previos

| Área | Riesgo o límite |
|---|---|
| Reapertura sin red | El HTML carecía de manifest y de Service Worker. Una recarga dependía de la red o de la caché ordinaria de Safari. |
| Origen y ruta | La misma URL en Safari y en pantalla de inicio puede tener contenedores distintos. Una ruta publicada distinta también puede cambiar la clave. |
| Respaldo | El exportador reconstruía el JSON desde el modelo validado. Preservar el JSON original al transferirlo evita normalizar campos durante la instalación. La importación ya validaba tamaño, esquema, fechas, rangos y duplicados, y pedía confirmación. |
| HTML y JavaScript | Las vistas usan plantillas HTML. Los nombres y variantes que vienen de archivos se presentan escapados. Se revisaron las inserciones dinámicas, el lector de JSON y las operaciones del navegador. Faltaba una política CSP para restringir por defecto los recursos y las conexiones de la página. |
| Código visible | El código incluye fechas, metas y rutinas planificadas. Si se sirve en una URL pública, esos datos son visibles a quien descargue el sitio. Los registros del usuario quedan en el dispositivo, aunque el código y los datos locales comparten el aislamiento de seguridad que concede el navegador al origen. Otros sitios alojados bajo el mismo origen deben ser de confianza. |
| Persistencia | iOS puede desalojar almacenamiento bajo ciertas condiciones. El botón de exportación y la conservación de una copia externa al navegador son necesarios para recuperarse si se pierde el contenedor. [Política de almacenamiento de WebKit](https://webkit.org/blog/14403/updates-to-storage-policy/) |

## Revisión posterior

| Hallazgo | Corrección aplicada |
|---|---|
| Archivos sin versión y despliegues parciales | El Service Worker usa un inventario de cinco archivos y comprueba SHA-256 antes de almacenarlos. La versión nueva espera el cierre de las ventanas de la versión anterior. Si falta un archivo o los bytes no coinciden, falla la instalación nueva y continúa la anterior. Al activarse, retira exclusivamente cachés del mismo ámbito y prefijo. |
| Mezcla de archivos públicos con datos privados | El Service Worker solo guarda el HTML, el manifest y los iconos del mismo sitio. No tiene acceso al historial de `localStorage` y sus mensajes solo informan si el conjunto de archivos está disponible. No hay sincronización ni llamadas de analítica. |
| Escritura accidental durante el cambio de versión | La instalación, el arranque y la actualización solo leen los registros existentes. Se conservan tanto las claves como el lector de versiones 1 y 2. El Excel y la copia del HTML anterior permanecen intactos. |
| Normalización involuntaria del respaldo | La exportación de un historial válido usa el JSON tal cual está almacenado. La importación valida y muestra un recuento antes de guardar el archivo original. Si coincide con lo que ya existe, no escribe. Si sustituye registros por decisión del usuario, valida nuevamente, verifica que el origen no cambió durante la confirmación y preserva la copia anterior. Si hay un problema de lectura, distingue la copia anterior de los datos sin procesar. |
| Validación de entradas del usuario | Se mantienen el límite de 8 MiB, los tipos, rangos, fechas, claves de duplicados e índices de series. Campos adicionales existentes se conservan como JSON y no se insertan en la interfaz. Los nombres de ejercicios y variantes visibles se escapan antes de usarlos en plantillas HTML. |
| Carga no autorizada o ejecución de scripts inyectados | Se añadió CSP con denegación por defecto. Los scripts y estilos de la página se autorizan por hash. Se bloquean las conexiones iniciadas por el JavaScript de la página, los formularios externos, los objetos y las bases inyectadas. El worker puede descargar los recursos estáticos aprobados de su propio origen. |
| Confusión entre URL pública y datos del dispositivo | El paquete separa los archivos que se publican de los scripts de mantenimiento, el código anterior y las guías. No incluye el Excel ni un respaldo de entrenamientos. Instalar la PWA no agrega autenticación al sitio ni vuelve privado el calendario incorporado. |

El control por hash evita mezclar contenido durante un despliegue y restringe lo que la página puede ejecutar. No sustituye el control de acceso al repositorio ni protege frente a administradores comprometidos que puedan modificar al mismo tiempo el HTML, la política y el Service Worker. Conviene que el origen HTTPS quede bajo control del dueño del proyecto. El navegador y el sistema operativo también pueden borrar almacenamiento por sus propias políticas. Conserva copias fuera del almacenamiento web.

## Validación

| Verificación | Resultado |
|---|---|
| Manifest y recursos de instalación | Chromium no reportó errores de instalabilidad en un perfil normal. Se comprobó el modo `standalone`, el ámbito relativo, el inicio desde la carpeta publicada y las dimensiones PNG de 180, 192 y 512 px. |
| Modo sin conexión | Con la red del navegador desactivada, una navegación nueva recibió el HTML del Service Worker. Se consultó calendario e historial y se guardaron running, peso y repeticiones. |
| Persistencia de datos | Al instalar la primera PWA se conservaron byte por byte la clave principal, la clave alternativa y la copia de recuperación de prueba. Tras el cierre y reinicio de Chromium con el mismo perfil, la apertura offline conservó entrenamientos, series, rutina personalizada y metadatos adicionales. |
| Respaldo fuera de línea | Se descargó un JSON idéntico al almacenado. Un JSON inválido se rechazó sin escrituras. Una copia idéntica se aceptó sin tocar los datos. Se restauraron versiones anterior y vigente, y se comprobó la copia previa tras un reemplazo explícito. |
| Actualización incompleta y válida | Se simuló un icono faltante. La instalación fallida no reemplazó el código activo ni cambió las tres claves de almacenamiento. La versión completa esperó a que se cerrara la sesión anterior. En la reapertura offline se cargó la nueva versión sin cambios en los datos. |
| Regresión de funciones previas | Pasaron las pruebas de escrituras concurrentes, conflictos, borradores, fechas, metas y tipos de running, series por posición, rutinas, respaldos y límites de calendario. Se verificó que el plan mantiene 100 días, 15 metas semanales y 125 ejercicios. |

La prueba de pantalla de inicio en Safari, el cierre forzado y reinicio del iPhone físico, y el ensayo en la URL real de GitHub Pages requieren el dispositivo y la publicación del usuario. La guía describe cómo verificar estos puntos con un respaldo listo. No se cambió el repositorio, su visibilidad ni la configuración de GitHub Pages. No se abrió ni alteró el almacenamiento real de un usuario.

## Mejoras de la revisión final

- Los borradores de running, series y rutinas se guardan en claves separadas en el mismo dispositivo. La aplicación retoma automáticamente el más reciente que se pueda abrir. Se mantienen los controles de conflictos al confirmar un entrenamiento. Una alerta indica si el navegador no puede conservar los borradores.
- El respaldo muestra una comparación de actividades, registros de gimnasio, rutinas y fechas antes de escribir. Cancelar deja los datos intactos. La fecha de la última exportación refleja su solicitud y la descarga se comprueba en Archivos.
- Cada ejercicio permite consultar sus sesiones previas con el número de serie, repeticiones y peso. El historial conserva la referencia del peso y presenta libras a la izquierda y kilos a la derecha.
- El estado offline informa cuántos archivos faltan. La reparación solo obtiene los recursos estáticos ausentes que coincidan con la versión activa según SHA-256.

## Referencias técnicas

- [Instalar una app web en iPhone, Apple](https://support.apple.com/en-lamr/guide/iphone/iphea86e5236/ios)
- [Aislamiento de almacenamiento de apps instaladas, WebKit](https://webkit.org/tracking-prevention/#home-screen-web-application-domain-exempt-from-itp)
- [Ciclo de instalación, espera y activación del Service Worker, MDN](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers)
- [Visibilidad y publicación de Pages, GitHub](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
