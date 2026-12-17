# Plan DEP en iPhone

## 1. Antes de publicar o instalar

1. En el **Safari y la URL donde hoy aparecen tus registros**, abre **Respaldo local → Exportar JSON**. Guarda el archivo en **Archivos → En mi iPhone** o en otra ubicación bajo tu control. Si Safari abre una vista del JSON, usa su hoja Compartir para guardarlo en Archivos.
2. Abre el archivo desde Archivos. Comprueba que contiene registros y conserva una segunda copia. Anota el total de kilómetros, un ejercicio con sus pesos y series y una rutina personalizada que puedas cotejar después. Puedes probar la restauración en un perfil de prueba vacío sin tocar la sesión que ya usas.
3. Guarda también el código anterior del repositorio. Si todavía no puedes comprobar tu respaldo JSON o la versión anterior, detén la publicación y recupera esas copias primero.

**Safari y el icono de inicio pueden tener almacenamientos separados.** La app instalada puede empezar vacía aunque Safari conserve el historial. Haz el traspaso por JSON y verifica el resultado antes de dar de baja la ubicación anterior. [Aislamiento de datos en WebKit](https://webkit.org/tracking-prevention/#home-screen-web-application-domain-exempt-from-itp)

## 2. Publicar los archivos

1. Extrae `plan-dep-pwa.zip` en una carpeta nueva. Abre `publicar` y publica sus seis archivos al mismo nivel en la ubicación donde está el `index.html` servido por GitHub Pages. Deben quedar juntos `index.html`, `manifest.json`, `service-worker.js`, `apple-touch-icon.png`, `icon-192.png` e `icon-512.png`.
2. Sube ese conjunto en **un solo commit**. Conserva la rama, la carpeta de publicación y la URL HTTPS actual. La carpeta local `mantenimiento`, las guías, el Excel y los respaldos personales quedan fuera del sitio.
3. Cuando termine el despliegue, abre la URL en Safari con Internet. Debe aparecer **Lista para usarse sin conexión** al final de la app. Puedes verificar el icono abriendo `apple-touch-icon.png` directamente junto a `index.html`. Si faltan archivos, espera a que termine el despliegue y vuelve a abrir con Internet. [Configuración de GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## 3. Instalar y comprobar en el iPhone

1. En Safari, abre **Compartir → Agregar a pantalla de inicio**. Si aparece **Abrir como app web**, actívalo. Pulsa **Agregar**. Si la opción no aparece en el menú, búscala en **Editar acciones**. [Guía de Apple para instalar una app web](https://support.apple.com/es-mx/guide/iphone/iphea86e5236/ios)
2. Abre **Plan DEP** desde el icono con Internet la primera vez. Espera que la copia offline se confirme también dentro de la app instalada.
3. Si la app instalada está vacía, abre **Respaldo local → Importar JSON**, selecciona tu copia y compara los recuentos y las fechas en **Vista previa del respaldo**. Pulsa **Restaurar respaldo** para aplicar los cambios. Si ya ves registros y detectas diferencias, conserva un respaldo de cada ubicación y detén el reemplazo hasta decidir cuál historial debe quedar activo.
4. Comprueba el total, el ejercicio y la rutina que anotaste. Luego activa **modo avión**, comprueba que **Wi‑Fi esté apagado** y vuelve a abrir desde el icono. Consulta calendario, gimnasio e historial. Para probar guardado sin tocar tu historial real, usa un perfil de prueba o un registro claramente identificado que puedas borrar.
5. Guarda lo que estés editando y cierra la app. Vuelve a abrirla en modo avión. Para validar la persistencia tras reiniciar, reinicia el iPhone y repite la apertura antes de habilitar Wi‑Fi.
6. Cuando confirmes el historial, usa de forma habitual la app instalada o Safari. Si registras en ambos contenedores, los dos historiales pueden divergir.

## 4. Respaldar, recuperar y actualizar

- **Respaldar.** Exporta de la copia que usas realmente. La fecha de la última exportación indica cuándo se inició la descarga. Comprueba el archivo en Archivos. El JSON contiene datos personales en texto legible. Guárdalo fuera del repositorio y evita compartirlo por canales públicos.
- **Recuperar.** Abre la ubicación de destino, exporta primero si ya tiene registros, importa el respaldo elegido y coteja los totales y varias series. Si reemplazaste un historial a propósito, la copia anterior queda disponible en **Respaldo local** si había datos y había espacio para preservarlos. Si el historial actual no puede leerse, **Descargar datos sin procesar** permite conservar el original para su revisión.
- **Almacenamiento en riesgo.** Si iOS elimina el contenedor, se borra la app o cambias de dispositivo, la recuperación depende del archivo que guardaste fuera de Safari. Si no aparecen tus registros, revisa antes la URL habitual y la otra copia en Safari o en pantalla de inicio. [Política de almacenamiento de WebKit](https://webkit.org/blog/14403/updates-to-storage-policy/)
- **Actualizar la app.** Cuando aparezca **Actualización lista**, cierra todas las ventanas de esa copia de Plan DEP y ábrela de nuevo. La app recupera el último borrador en esa misma instalación. Guarda los borradores como registros definitivos antes de exportar para traspasarlos a otro dispositivo.
- **Reparar la apertura offline.** Si faltan archivos en la copia local, conecta el iPhone a Internet y pulsa **Comprobar copia offline**. Plan DEP descargará solo los archivos faltantes que correspondan a su versión. Si el despliegue sigue incompleto, la versión activa permanece disponible cuando su copia esté íntegra.

## 5. Dejar privado el repositorio de GitHub

**Realiza este paso únicamente después de probar la app instalada en modo avión y verificar los respaldos del código y de los registros.** La visibilidad del repositorio controla quién puede ver su código en GitHub. El acceso al sitio de GitHub Pages se administra por separado. En GitHub Free personal, convertir el repositorio en privado puede despublicar Pages automáticamente. Algunos planes permiten publicar desde un repositorio privado y mantener un sitio visible públicamente. El acceso privado de Pages es una capacidad de organizaciones elegibles de GitHub Enterprise Cloud. [Visibilidad del repositorio](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility) · [Visibilidad del sitio de Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/changing-the-visibility-of-your-github-pages-site)

1. Verifica qué permite el plan de tu cuenta y qué pasaría con la URL. Si debe seguir funcionando y tu plan despublicaría Pages, conserva por ahora la configuración actual. Si quieres restringir el acceso al sitio, prepara primero un alojamiento HTTPS con control de acceso, prueba la instalación allí y restaura en esa URL desde una copia del JSON antes de retirar la anterior.
2. Haz una copia del repositorio con historial. Un ejemplo para ejecutar en una carpeta de respaldos es:

   ```text
   git clone --mirror https://github.com/TU-USUARIO/TU-REPO.git Plan-DEP-respaldo.git
   git -C Plan-DEP-respaldo.git bundle create ../Plan-DEP.bundle --all
   git -C Plan-DEP-respaldo.git bundle verify ../Plan-DEP.bundle
   ```

   Verifica también que puedes recuperar el código desde el bundle en otra carpeta. Los respaldos JSON de Safari se guardan aparte. [Copias de repositorios en GitHub](https://docs.github.com/en/repositories/creating-and-managing-repositories/duplicating-a-repository)
3. Cuando el acceso y los respaldos estén comprobados, abre **GitHub → repositorio → Settings → General → Danger Zone → Change repository visibility → Make private**. Revisa lo que GitHub informa sobre Pages y confirma el repositorio correcto. Si tu dominio cambia, mantén disponible la app anterior hasta verificar nuevamente la apertura y el historial en el iPhone.
4. Comprueba por separado el repositorio y el sitio desde una sesión sin iniciar. Los forks y copias que se hicieron cuando era público pueden seguir visibles. [Consecuencias del cambio de visibilidad](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility)

La instalación en pantalla de inicio no vuelve privado el código servido públicamente. El código de Plan DEP no envía tus entrenamientos a GitHub ni a otros servicios. La app guarda el historial en el dispositivo, y cualquier persona con acceso a tu dispositivo o a tu respaldo JSON podría leerlo.
