# RAV VBS 2027 · Kingdom of David

Formulario bilingüe, PDF para registro manual y gafete de dos caras. Sirve este directorio con un servidor local para probarlo. Por ejemplo, ejecuta `python -m http.server 8000` y abre `http://localhost:8000/`. En modo de prueba, el formulario genera un gafete de muestra y descarta los datos al cerrar o reiniciar la página. Usa datos ficticios.

## Publicación en RAV

1. Crea el repositorio independiente `rav-vbs-manager` en la organización GitHub de RAV. Sube el contenido de esta carpeta a la raíz de `main`, incluido `.nojekyll`.
2. En el proyecto Supabase dedicado `RAV-VBS`, ejecuta `supabase.sql` desde SQL Editor. La función pública acepta inscripciones. La tabla queda cerrada a visitantes y cuentas autenticadas de la aplicación. Los responsables con acceso al proyecto pueden revisar los registros desde Supabase.
3. Coloca la URL del proyecto Supabase y su clave pública en `config.js`. Usa una clave publishable o la clave anon. Conserva las claves secretas fuera del repositorio.
4. Confirma los rangos de edad y reemplaza los grupos provisionales en `config.js`. El formulario usa la edad escrita por el tutor.
5. Activa GitHub Pages desde `main`, carpeta raíz. Si el dominio de RAV está configurado en el sitio GitHub Pages de la organización, verifica la ruta `/rav-vbs-manager/` en ese dominio. Usa la URL que Pages reporte y agrega el enlace a la página principal de RAV. Para una ruta distinta, configura el redireccionamiento correspondiente en el sitio principal.
6. Antes de abrir el registro al público, envía una inscripción ficticia desde el dominio definitivo. Verifica la fila en Supabase, el PDF manual y la impresión a doble cara.

## Gafete e impresión

El gafete aparece al confirmar el registro. Imprime en papel Carta, a escala 100 %, doble cara por borde largo. Hay una cara centrada por página. Haz una prueba con tu impresora antes de cortar. El botón de versión imprimible abre el PDF de tres páginas para completar a mano.

El QR lleva el identificador completo de la inscripción. Las lecturas de entrada, salida y alertas para personal pueden usar ese identificador en un módulo administrativo autenticado. La versión actual genera el gafete y guarda el registro. La captura digital de firmas guarda el nombre escrito y la versión del texto.

El texto de ambas versiones conserva el deslinde del PowerPoint de 2026. El inglés incluye una excepción por negligencia grave y el español omite esa excepción. Confirma el texto bilingüe antes de abrir el formulario a las familias.
