# Florecer

*Crecer a mi ritmo.* Seguimiento personal y semanal del bienestar: hábitos físicos,
bienestar mental, foco de la semana y logros. Constancia, no perfección.

HTML, CSS y JS sin dependencias ni build (módulos ES). Sin backend ni cuentas: los datos
viven en IndexedDB del propio dispositivo. Lo personal (fases, áreas, tratamientos) no está
en el código: se escribe en la app.

## Probar en local

```bash
python3 -m http.server 5191   # http://localhost:5191
```

- `?demo` enseña datos de ejemplo sin tocar los tuyos.
- `?hoy=2027-01-27` hace como si fuera ese día.

## Publicar

GitHub Pages sirve la rama `main` tal cual. Si cambias ficheros, sube `CACHE` en `sw.js`
(y añade los ficheros nuevos a su lista) para que el iPhone coja la versión nueva.

## Instalar en el iPhone

Safari → compartir → **Añadir a pantalla de inicio**. Instalada, iOS no borra sus datos por no usarla.
