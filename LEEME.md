# RAV VBS 2027 · Firmas en pantalla y panel privado

El formulario conserva el nombre escrito del firmante y agrega una firma dibujada en cada una de sus tres secciones de firma. Funciona con puntero, mouse, trackpad, toque o lápiz en navegadores compatibles con Pointer Events. El PDF en blanco para llenar a mano sigue disponible.

## Instalar

1. En Supabase **RAV-VBS → Authentication → Users**, agrega el correo `riosdeaguavivaks@gmail.com` con una contraseña elegida por el responsable. Marca la confirmación del correo si creas la cuenta directamente en el panel y controlas esa dirección. Si la cuenta ya existe y tiene el correo confirmado, úsala. La contraseña se administra en Supabase.
2. En **SQL Editor**, ejecuta el contenido de `admin.sql`. La última consulta debe devolver al menos un administrador activo. El permiso de lectura se limita al usuario autorizado explícitamente en la tabla privada.
3. Sube los tres archivos `admin.html`, `admin.css` y `admin.js` a la raíz de tu repositorio. Abre `admin.html` desde tu copia local, junto al `config.js` ya configurado, e inicia sesión. Busca un registro ficticio y comprueba la opción **Imprimir o guardar como PDF**.
4. En la carpeta local, prepara el reemplazo de `index.html` y `app.js` y agrega `firmas.js` y `firmas.css`. Conserva tus otros archivos, incluido `config.js`, `qr.js`, `style.css` y la carpeta `assets` con el logo de RAV.
5. Ejecuta `actualizar-firmas.sql` en Supabase y usa de inmediato el formulario actualizado. Desde ese momento, la base exige las tres firmas manuscritas para registros nuevos; las copias locales con el formulario anterior deben actualizarse antes de recibir inscripciones. El SQL no modifica registros anteriores.
6. Prueba con datos ficticios en los dispositivos que usarán en VBS. Completa las tres firmas, guarda, confirma el gafete y verifica las imágenes de firma en `admin.html`. Una cuenta que no está autorizada debe quedar fuera del panel.

## Datos y acceso

El panel consulta los registros completos solo después de que Supabase verifica la sesión y el permiso del usuario. La versión del texto de aceptación anterior se presenta junto al nombre firmado que consta en el registro. Las imágenes de firma solo existen para registros nuevos hechos con este formulario.

La actualización de Google Sheets sigue leyendo únicamente su lista de campos. Las imágenes de firmas y el deslinde se consultan desde el panel privado. Mantén la hoja con acceso restringido. En un equipo compartido, cierra sesión al terminar.

Puedes guardar todos estos cambios en el repositorio privado y mantener GitHub Pages desactivado. Para abrir el panel desde otros dispositivos antes de publicar, usa una copia local servida por HTTPS en un entorno privado o prueba en la computadora en la que tienes el proyecto. Cuando publiques, la ruta del panel será `admin.html` en el sitio de VBS.
