# Manual de administrador

Guía para quien administra usuarios, importa datos y mantiene el sistema.

## 1. Usuarios

Los usuarios se administran en Supabase Auth.

- **Crear:** Supabase → *Authentication → Users → Add user → Create new user*. Captura correo y contraseña y marca *Auto Confirm User*.
- **Restablecer contraseña:** en la lista de usuarios, menú ⋯ → *Send password recovery* o edita el usuario.
- **Dar de baja:** menú ⋯ → *Delete user*.

En la versión 1.0 todos los usuarios tienen los mismos permisos; los roles llegan en la versión 1.1 (ver [Roadmap](../README.md#roadmap)).

## 2. Importar el inventario desde Excel

### Formato del archivo

El archivo `.xlsx` puede tener una o dos hojas. El importador reconoce las columnas aunque
tengan nombres distintos (mayúsculas, acentos o sinónimos).

**Hoja de productos** (obligatorias: SKU o producto, y existencia)

| Columna | Nombres aceptados |
|---|---|
| SKU | SKU, Código, Clave |
| Producto | Producto, Nombre, Descripción, Artículo |
| Existencia | Existencia, Stock, Inventario, Disponible |
| Categoría | Categoría, Línea |
| Precio | Precio, Precio venta, Costo |
| Stock mínimo | Stock mínimo, Mínimo |
| Stock Amazon | Stock Amazon, Amazon, En Amazon |

**Hoja de movimientos** (obligatorias: fecha, tipo, cantidad y SKU o producto)

| Columna | Nombres aceptados |
|---|---|
| Fecha | Fecha, Día — formatos 19/02/2026, 2026-02-19 o fecha de Excel |
| Tipo | Tipo, Movimiento, Concepto — *Entrada, Salida, Venta, Regalo, Envío Amazon, Venta Amazon…* |
| Cantidad | Cantidad, Piezas, Unidades |
| Responsable | Responsable, Usuario, Encargado (opcional) |

### Pasos

1. En la app, toca el ícono de Excel (arriba a la derecha) → **Importar Excel**.
2. Selecciona el archivo y toca **Revisar archivo (vista previa)**. No se guarda nada todavía.
3. Revisa el resumen: productos nuevos, actualizados, movimientos nuevos, ya importados y filas con error.
4. Corrige en el Excel las filas con error si lo necesitas y vuelve a revisar.
5. Toca **Importar** y confirma.

Notas:
- Los productos se identifican por SKU: si ya existe se actualiza, si no se crea.
- Importar el mismo archivo dos veces **no duplica** el historial.
- La primera petición puede tardar hasta un minuto si el servidor estaba inactivo.
- Conserva el Excel original como respaldo hasta confirmar que las existencias coinciden con el conteo físico.

## 3. Variables de entorno

| Dónde | Variables |
|---|---|
| Vercel (aplicación) | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_DELETE_PASSWORD`, `VITE_IMPORTER_URL`, `VITE_IMPORTER_API_KEY` |
| Render (importador) | `SUPABASE_DB_URL`, `SUPABASE_DB_USER`, `SUPABASE_DB_PASSWORD`, `IMPORTADOR_API_KEY`, `ORIGENES_PERMITIDOS` |

Si cambias la llave del importador, actualízala en **ambos** lugares (`VITE_IMPORTER_API_KEY` = `IMPORTADOR_API_KEY`) y vuelve a desplegar la aplicación en Vercel.

## 4. Despliegue

- **Aplicación:** cada merge a `main` se publica automáticamente en Vercel.
- **Importador:** Render reconstruye el contenedor en cada push a `main`. Estado: `https://inventario-importador.onrender.com/api/salud`.
- **Versiones:** al crear una etiqueta `vX.Y.Z`, GitHub Actions ejecuta las pruebas y publica el JAR en [Releases](../../../releases).

## 5. Respaldos

- Supabase → *Database → Backups* (en el plan gratuito, exporta manualmente).
- Exportación rápida: *Table Editor* → tabla → *Export to CSV* (`products`, `logs`, `orders`, `raw_materials`).

## 6. Solución de problemas

| Síntoma | Causa probable | Solución |
|---|---|---|
| "Falta configurar VITE_IMPORTER_URL…" | Variables no configuradas en Vercel | Agrégalas y vuelve a desplegar |
| "No autorizado" al importar | Llave distinta en Vercel y Render | Iguala `VITE_IMPORTER_API_KEY` e `IMPORTADOR_API_KEY` |
| Error de CORS en el navegador | Dominio no permitido | Agrega el dominio de Vercel a `ORIGENES_PERMITIDOS` |
| El importador no conecta a la base | Conexión directa IPv6 | Usa la cadena del *Session pooler* de Supabase |
| "SKU repetido" en la vista previa | Dos filas con el mismo SKU | Corrige el Excel |
