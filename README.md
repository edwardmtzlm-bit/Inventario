# Inventario Horacio Marchand

Sistema web de inventario para los libros y el merch (tazas y camisas) de Horacio Marchand.
Reemplaza el control manual en Excel por una aplicación que registra cada movimiento con
usuario y fecha, controla órdenes de salida con QR y firma digital, separa el inventario
enviado a Amazon y genera reportes por periodo.

**Versión:** 1.0.0

### Enlaces del proyecto

| Recurso | Enlace |
|---|---|
| Aplicación en línea | https://inventario-beryl.vercel.app |
| Video demostrativo | https://youtu.be/Pqq-UW9Hm-Y |
| Importador Java (estado del servicio) | https://inventario-importador.onrender.com/api/salud |
| Versión v1.0.0 con el JAR | https://github.com/edwardmtzlm-bit/Inventario/releases/tag/v1.0.0 |
| Integración continua (GitHub Actions) | https://github.com/edwardmtzlm-bit/Inventario/actions |
| Tablero Kanban (Zube) | https://zube.io/edwardmtzlm-bit/inventario-horacio-marchand/w/workspace-1/kanban |

## Tabla de contenidos

- [Resumen ejecutivo](#resumen-ejecutivo)
  - [Problema identificado](#problema-identificado)
  - [Solución](#solución)
  - [Arquitectura](#arquitectura)
- [Requerimientos](#requerimientos)
- [Instalación](#instalación)
  - [Ambiente de desarrollo](#ambiente-de-desarrollo)
  - [Ejecutar pruebas manualmente](#ejecutar-pruebas-manualmente)
  - [Implementación en producción](#implementación-en-producción)
- [Configuración](#configuración)
- [Uso](#uso)
  - [Manual de usuario final](docs/manual-usuario.md)
  - [Manual de administrador](docs/manual-administrador.md)
- [Contribución](CONTRIBUTING.md)
- [Roadmap](#roadmap)
- [Origen del proyecto](#origen-del-proyecto)

## Resumen ejecutivo

### Problema identificado

El inventario de libros y merch se llevaba en un archivo de Excel actualizado a mano por el
área creativa. Si alguien olvidaba registrar una entrada, una salida o un envío, nadie lo
notaba hasta que las existencias físicas no coincidían. En el mismo archivo se mezclaban el
producto enviado a Amazon y el vendido al público, sin un historial confiable de quién movió
qué y cuándo.

### Solución

Una aplicación web instalable en el celular (PWA) que:

- Registra entradas, salidas y devoluciones con usuario y fecha (bitácora).
- Crea órdenes de salida (recoger, envío, venta directa y regalo) con código QR y firma digital de quien recibe.
- Controla el inventario enviado a Amazon y la materia prima (camisas por talla y color).
- Alerta cuando un producto baja de su stock mínimo y genera reportes por periodo.
- Importa el Excel anterior con su historial completo mediante un servicio en Java, validando cada fila y sin duplicar movimientos.

### Arquitectura

![Arquitectura](docs/arquitectura.png)

| Componente | Tecnología | Función |
|---|---|---|
| Aplicación web (PWA) | React 19, TypeScript, Vite — Vercel | Interfaz para celular y computadora |
| Importador de Excel | Java 17, Spring Boot 3, Apache POI — Render (Docker) | Servicio REST que valida e importa el archivo `.xlsx` |
| Base de datos y autenticación | Supabase (PostgreSQL + Auth) | Productos, órdenes, bitácora, materia prima y usuarios |
| Integración continua | GitHub Actions | Ejecuta las pruebas JUnit en cada push y pull request |
| Administración del proyecto | Zube | Tablero sincronizado con los issues |

## Requerimientos

**Servidores y servicios**

| Componente | Requerimiento |
|---|---|
| Servidor web | Vercel (o cualquier hosting de archivos estáticos) |
| Servidor de aplicación | Render u otro servidor con Docker o Java 17 |
| Base de datos | PostgreSQL 15+ (Supabase) |
| Autenticación | Supabase Auth (correo y contraseña) |

**Para desarrollo**

| Herramienta | Versión |
|---|---|
| Node.js | 20 o superior |
| npm | 10 o superior |
| Java (JDK) | 17 |
| Maven | 3.9 o superior |
| Git | 2.x |

**Paquetes principales**

- Aplicación: `react`, `react-router-dom`, `@supabase/supabase-js`, `vite`, `vite-plugin-pwa`.
- Importador: `spring-boot-starter-web`, `spring-boot-starter-jdbc`, `poi-ooxml` (Apache POI 5.3), `postgresql`, `junit` 4.13.

## Instalación

### Ambiente de desarrollo

```bash
git clone https://github.com/edwardmtzlm-bit/Inventario.git
cd Inventario

# Aplicación web
npm install
cp .env.example .env.local   # llena los valores (ver Configuración)
npm run dev                  # http://localhost:5173

# Importador Java (en otra terminal)
cd importador
export SUPABASE_DB_URL="jdbc:postgresql://<host>:5432/postgres?sslmode=require"
export SUPABASE_DB_USER="postgres.<ref>"
export SUPABASE_DB_PASSWORD="<contraseña>"
export IMPORTADOR_API_KEY="<llave-larga>"
export ORIGENES_PERMITIDOS="http://localhost:5173"
mvn spring-boot:run          # http://localhost:8080/api/salud
```

Antes del primer uso del importador, ejecuta una vez en Supabase (SQL Editor) el script
[`importador/sql/001_importacion_excel.sql`](importador/sql/001_importacion_excel.sql).

### Ejecutar pruebas manualmente

```bash
cd importador
mvn test
```

Resultado esperado: `Tests run: 14, Failures: 0, Errors: 0`. Las mismas pruebas se ejecutan
automáticamente en GitHub Actions en cada push y pull request
([ver ejecuciones](../../actions)).

Prueba manual del servicio en ejecución:

```bash
curl http://localhost:8080/api/salud
curl -H "X-Api-Key: <llave>" -F "archivo=@inventario.xlsx" \
     http://localhost:8080/api/importacion/vista-previa
```

### Implementación en producción

**Aplicación web (Vercel)**
1. Importa el repositorio en Vercel (framework: Vite).
2. Agrega las variables de entorno de `.env.example` en *Settings → Environment Variables*.
3. Cada push a `main` publica una nueva versión.

**Importador (Render)**
1. *New → Web Service*, conecta el repositorio.
2. *Root Directory:* `importador` · *Runtime:* Docker.
3. Variables de entorno: `SUPABASE_DB_URL`, `SUPABASE_DB_USER`, `SUPABASE_DB_PASSWORD`, `IMPORTADOR_API_KEY`, `ORIGENES_PERMITIDOS`.
4. Verifica `https://inventario-importador.onrender.com/api/salud` → `{"estado":"ok"}`.

**Ejecución local con el JAR**
Descarga `importador-x.y.z.jar` desde [Releases](../../releases) y ejecútalo con las mismas variables de entorno:

```bash
java -jar importador-1.0.0.jar
```

## Configuración

**Aplicación web — `.env.local` (ver [.env.example](.env.example))**

| Variable | Descripción |
|---|---|
| `VITE_SUPABASE_URL` | URL del proyecto de Supabase |
| `VITE_SUPABASE_ANON_KEY` | Llave pública (anon) de Supabase |
| `VITE_DELETE_PASSWORD` | Contraseña para confirmar el borrado de órdenes |
| `VITE_IMPORTER_URL` | URL pública del importador en Render |
| `VITE_IMPORTER_API_KEY` | Llave de acceso al importador |

**Importador — variables de entorno** (leídas en `importador/src/main/resources/application.properties`)

| Variable | Descripción |
|---|---|
| `SUPABASE_DB_URL` | Cadena JDBC de PostgreSQL. En Render usa el *Session pooler* de Supabase (IPv4). |
| `SUPABASE_DB_USER` / `SUPABASE_DB_PASSWORD` | Credenciales de la base de datos |
| `IMPORTADOR_API_KEY` | Llave que debe enviar la aplicación en el encabezado `X-Api-Key` |
| `ORIGENES_PERMITIDOS` | Dominios autorizados (CORS), separados por coma |
| `PORT` | Puerto HTTP (Render lo asigna) |

**Base de datos**
- Script de migración: `importador/sql/001_importacion_excel.sql` (columnas `source` e `import_hash`, SKU único y stock no negativo).
- Usuarios: se crean en Supabase → *Authentication → Users → Add user*.

Ningún valor sensible se guarda en el repositorio.

## Uso

- **[Manual de usuario final](docs/manual-usuario.md):** registrar entradas y salidas, crear órdenes, entregar con QR y firma, Amazon y reportes.
- **[Manual de administrador](docs/manual-administrador.md):** usuarios, importación del Excel, variables de entorno, despliegue y respaldos.

## Contribución

Consulta la [guía de contribución](CONTRIBUTING.md): clonar, crear una rama, abrir el pull request y esperar el merge.

## Roadmap

Requerimientos planeados para versiones futuras (ver issues con etiqueta [`fuera de alcance v1`](../../issues?q=label%3A%22fuera+de+alcance+v1%22) y milestone RC):

| Versión | Requerimiento |
|---|---|
| 1.1 | **Roles** de administrador y operador (RF-02) |
| 1.1 | **Row Level Security** en todas las tablas (RF-03) |
| 1.1 | Cierre de sesión automático por inactividad (RF-05) |
| 1.1 | Validar la sesión de Supabase en el importador en lugar de la llave fija |
| 1.2 | Integración con **Shopify**: webhook de pedido pagado que descuenta stock (RF-29 a RF-31) |
| 1.2 | Medición automática de indicadores antes/después (RF-22) |
| 2.0 | Integración con Amazon Seller Central para sincronizar ventas |

## Origen del proyecto

El proyecto partió de una app base generada con Google AI Studio (commit inicial, 9 de enero
de 2026), que ya incluía inventario, órdenes con QR, firma digital, bitácora y conexión con
Supabase. A partir de ahí se desarrollaron: módulo de Amazon, bundles, devoluciones y fecha de
transacción, materia prima con alertas, reportes por periodo, borrado protegido de órdenes,
imágenes de producto, PWA, inicio de sesión con Supabase Auth y el importador de Excel en Java.

Proyecto integrador del Taller de productividad basada en herramientas tecnológicas,
Universidad Tecmilenio (2026).
