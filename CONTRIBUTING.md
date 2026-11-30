# Guía de contribución

Gracias por contribuir. El proyecto usa un flujo con dos ramas principales:

- `main`: versión en producción (se publica en Vercel).
- `develop`: integración del trabajo en desarrollo.

Todo cambio entra a `develop` por pull request, y `develop` pasa a `main` al liberar una versión.

## 1. Clonar el repositorio

```bash
git clone https://github.com/edwardmtzlm-bit/Inventario.git
cd Inventario
git checkout develop
```

Configura el ambiente siguiendo la sección [Instalación](README.md#instalación).

## 2. Tomar o crear un issue

1. Revisa los [issues](../../issues) o el tablero en Zube y elige uno, o crea uno nuevo con las secciones *Descripción*, *Análisis* y *Solución*.
2. Asígnatelo y muévelo a *In Progress*.

## 3. Crear una rama

Crea la rama a partir de `develop` con el prefijo según el tipo de cambio:

| Prefijo | Uso |
|---|---|
| `feature/` | Funcionalidad nueva |
| `fix/` | Corrección de un error |
| `docs/` | Documentación |

```bash
git checkout develop
git pull
git checkout -b feature/nombre-corto
```

## 4. Hacer cambios y commits

Usa mensajes claros con el formato `tipo(alcance): descripción` y referencia el issue:

```bash
git add .
git commit -m "feat(importador): validar columnas obligatorias" -m "Refs #12"
```

Antes de subir, ejecuta las pruebas:

```bash
cd importador && mvn test
```

## 5. Enviar el pull request

```bash
git push -u origin feature/nombre-corto
```

En GitHub abre un pull request **hacia `develop`** (no hacia `main`) e incluye:

- Qué cambia y por qué.
- `Closes #<número>` para cerrar el issue al hacer merge.
- Etiquetas y milestone correspondientes.

## 6. Revisión y merge

1. Espera a que **GitHub Actions** termine en verde (pruebas JUnit).
2. Atiende los comentarios de la revisión con nuevos commits en la misma rama.
3. Cuando esté aprobado y en verde, el responsable hace **Merge pull request**.
4. Borra la rama y actualiza tu copia local:

```bash
git checkout develop
git pull
git branch -d feature/nombre-corto
```

## Reglas

- No subas contraseñas, llaves ni archivos `.env.local`.
- No hagas push directo a `main` ni a `develop`.
- Si agregas lógica al importador, agrega su prueba JUnit.
