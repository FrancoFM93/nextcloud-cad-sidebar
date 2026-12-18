# CAD Sidebar Preview para Nextcloud

[English](README.md) · [Licencia](LICENSE)

Una pestaña ligera de previsualización CAD de solo lectura dentro de Archivos de Nextcloud. Selecciona un archivo y visualízalo en el panel lateral sin descargarlo manualmente ni abrir un editor CAD completo. Desarrollado por [FrancoFM93](https://github.com/FrancoFM93).

## Formatos compatibles

| Formato | Método | Alcance |
| --- | --- | --- |
| DXF | Geometría ASCII de espacio modelo en Canvas | Líneas, círculos, arcos, polilíneas (incluidas curvaturas) y elipses; se informan las entidades no compatibles |
| DWG | PNG interno indexado o PNG en caché de Nextcloud | No interpreta todo el DWG; CAD Viewer es opcional y puede generar una vista al abrir el documento |
| LXDS | Miniatura EMF de Model2D en contenedor ZIP | Contornos compatibles en monocromo, incluidas curvas Bézier |
| IPT | PNG de las propiedades de Inventor en archivo compuesto | Imagen estática guardada, no un modelo 3D interactivo |

Sirve únicamente para **identificar piezas visualmente**. No edita archivos, mide dimensiones, interpreta instrucciones CNC ni valida geometrías de fabricación. Las miniaturas pueden estar desactualizadas o faltar. Verifica siempre el original en el programa CAD/CAM apropiado antes de fabricar o cortar.

## Compatibilidad

- Nextcloud **35** (piloto original validado en 35.0.3).
- Navegador moderno con Canvas, Blob URLs y DecompressionStream con `deflate-raw`.
- Node.js 24+ y npm para compilar; PHP y entorno estándar de Nextcloud para ejecutar.
- Permisos de lectura del archivo. El instalador Docker habilita inicialmente el complemento para un grupo administrador.
- CAD Viewer es **opcional** y no se incluye. La vista en caché depende de su versión, los permisos y una apertura previa del archivo.

La versión pública 0.2.0 usa el identificador `cad_sidebar_preview`, independiente del piloto original. Valídala con una cuenta de pruebas antes de habilitarla para todos. No es una aplicación oficial de Nextcloud ni de Autodesk.

## Compilación e instalación

Desde un entorno de desarrollo de confianza (Linux o WSL):

```bash
git clone https://github.com/FrancoFM93/nextcloud-cad-sidebar.git
cd nextcloud-cad-sidebar
npm ci
npm test
npm run package
```

El paquete `dist/cad_sidebar_preview.tar.gz` contiene el JavaScript compilado, código PHP, fuentes, lockfile y avisos de licencias. No requiere un motor CAD adicional ni una cuenta en la nube.

### Docker (imagen oficial de Nextcloud)

En el host Docker, reemplaza el nombre del contenedor por el tuyo:

```bash
bash scripts/install-docker.sh nextcloud-app admin
```

El instalador espera `/var/www/html/custom_apps` y el usuario `www-data`. No sobreescribe instalaciones existentes. Copia solo el complemento, valida los PHP y lo habilita para el grupo indicado. Ajusta las rutas y el usuario si tu imagen es distinta.

### Instalación manual

Extrae el paquete en una ruta configurada en `apps_paths`, asegúrate de que el usuario web pueda leerlo y, desde el directorio de Nextcloud, ejecuta:

```bash
sudo -u www-data php occ app:enable --groups=admin cad_sidebar_preview
```

Actualiza Archivos y selecciona un DXF, DWG, LXDS o IPT. Evita mantener activo otro piloto que registre las mismas acciones. Puedes indicar explícitamente otro grupo autorizado.

### Actualización y desactivación

Respalda la carpeta de la aplicación y los grupos habilitados. Desactiva mediante `occ app:disable cad_sidebar_preview`, sustituye exclusivamente el directorio de la aplicación por el nuevo paquete y habilita nuevamente los grupos originales. Prueba primero con copias. Para desactivar sin borrar archivos de usuarios:

```bash
sudo -u www-data php occ app:disable cad_sidebar_preview
```

En Docker adapta el comando con `docker exec -u www-data ...`.

## Arquitectura

```mermaid
flowchart LR
    A[Archivos de Nextcloud] --> B[Pestaña lateral]
    B --> C[GET WebDAV autenticado]
    C --> D[Analizador por formato]
    D --> E[Canvas o PNG integrado]
    D -->|DWG sin PNG| F[Vista en caché de Nextcloud]
    F --> E
```

- PHP registra el JavaScript; el navegador registra la acción de archivo y la pestaña.
- Procesamiento bajo demanda, solo del archivo seleccionado, hasta 25 MiB.
- Sin iframe, motor CAD WebAssembly, conversión en el servidor o subidas externas.
- GET autenticado del mismo origen, sujeto a permisos de Nextcloud; no hay solicitudes de escritura de archivos.
- Límites de descompresión, validación de estructuras, límites de imágenes y errores explícitos.
- Interfaz en inglés y español; detalles de errores de análisis en inglés.

## Desarrollo y pruebas

```bash
npm ci
npm test
npm run build
```

Las pruebas automáticas utilizan datos sintéticos de los cuatro formatos y casos inválidos. No se incluyen planos de clientes, configuración empresarial ni infraestructura privada. El piloto original fue probado con archivos reales; la versión pública debe validarse en tu propia instalación.

Consulta [SECURITY.md](SECURITY.md). Se agradecen contribuciones para ampliar formatos, accesibilidad y pruebas. Comparte únicamente muestras sintéticas o autorizadas para publicación.

## Licencia y agradecimientos

AGPL-3.0-or-later. Utiliza las bibliotecas JavaScript Files, Auth y Router de Nextcloud; el paquete generado incluye sus avisos de licencia. Referencias de formatos: Microsoft [MS-EMF](https://learn.microsoft.com/en-us/openspecs/windows_protocols/ms-emf/) y [MS-CFB](https://learn.microsoft.com/en-us/openspecs/windows_protocols/ms-cfb/), además de inspección independiente de muestras. Las marcas pertenecen a sus respectivos titulares.
