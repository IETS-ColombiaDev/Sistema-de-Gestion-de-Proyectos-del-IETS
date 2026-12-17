# Manual de uso

## Rutina semanal

Equivalente al procedimiento de actualización del instructivo, ya sin manipulación de fórmulas.
El paso de anotar los cambios en una hoja de registro **desaparece**: la trazabilidad es automática.

1. **Ingresar** con la cuenta institucional y seleccionar el proyecto.
2. **Actualizar la fecha de corte** en la Ficha. Es lo primero, porque gobierna todo lo demás. El
   sistema pide justificación y recalcula el proyecto completo.
3. **Registrar el avance** de las actividades activas en el Cronograma. Se puede editar varias
   celdas y guardar todo en una sola operación: los estados se recalculan solos.
4. **Revisar los hitos**: actualizar fechas reales y estados cuando corresponda.
5. **Actualizar los riesgos** con información nueva: probabilidad, impacto y estado. La severidad y
   el nivel se calculan.
6. **Actualizar la disponibilidad de recursos.**
7. **Consultar el Tablero de seguimiento** y su centro de alertas. Cada alerta trae su regla de
   origen y un enlace directo al módulo donde se resuelve.
8. **Consultar el Dashboard ejecutivo y los Indicadores.**
9. **Documentar las decisiones** en las observaciones de las entidades afectadas.

---

## Lo que el sistema no permite, y por qué

| No permite | Motivo |
|---|---|
| Editar un campo calculado | Se corrige el dato fuente, no el resultado. Un tablero nunca se corrige directamente. |
| Escribir un resultado de indicador | Misma razón. No existe ruta, ni en la interfaz ni en la base de datos. |
| Borrar un registro definitivamente | La baja es lógica: preserva la trazabilidad y es reversible. |
| Editar o borrar la auditoría | El registro es append-only para todos los roles, administrador incluido. |
| Cambiar fechas o conformidad sin justificar | Son cambios sensibles: la justificación queda en la auditoría. |
| Declarar un producto conforme sin evaluación | La conformidad sin evaluación no significa nada. |
| Editar un proyecto cerrado | Queda en consulta. Solo el administrador puede reabrirlo. |
| Guardar una actividad con fin anterior al inicio | Validación bloqueante. |
| Un valor fuera de la lista controlada | Las listas gobiernan lo que se admite. |

---

## Los roles

| Rol | Qué puede hacer |
|---|---|
| **Administrador del sistema** | Todo, en todos los proyectos. Administra catálogos, parámetros, usuarios y roles. |
| **Líder de proyecto** | Crea y edita todo el contenido de sus proyectos, incluido el presupuesto, y puede cerrarlos. |
| **Gestor de proyecto** | Registra avance, hitos, riesgos, recursos, productos y satisfacción. No edita la ficha, el presupuesto ni cierra el proyecto. |
| **Miembro del equipo** | Actualiza el avance de las actividades donde es responsable y adjunta evidencias. |
| **Directivo / consulta** | Lectura del portafolio y de los tableros. Sin edición. |
| **Auditor** | Lectura total, incluida la auditoría. Sin edición. |

El rol asignado **dentro de un proyecto** prevalece sobre el rol global para ese proyecto. Los
accesos por proyecto se conceden en **Usuarios y roles → Accesos**.

El administrador puede usar **Ver la aplicación como** (menú de usuario) para verificar la
experiencia de otro rol sin cambiar de cuenta. Mientras la suplantación está activa, un banner
ámbar lo indica.

---

## Cómo leer las cifras del tablero

**Avance ponderado** — Avance físico real, donde cada actividad pesa según su duración. Es la cifra
que se reporta.

**Avance esperado** — Lo que la programación preveía a la fecha de corte. Las actividades vencidas
cuentan completas; las que están en curso, la fracción transcurrida.

**Desviación** — La resta de las dos anteriores, en puntos porcentuales. Negativa significa retraso.
Los umbrales de precaución y atención se administran en el catálogo de parámetros.

**Avance simple** — Promedio sin ponderar. Solo de referencia: no debe usarse para reportar.

Cada métrica tiene un icono de ayuda que explica su cálculo. Los gráficos ofrecen **Ver tabla**: los
mismos datos en forma tabular, para lectores de pantalla, para impresión y para quien prefiera las
cifras exactas.

---

## Cómo leer el bloque de valor ganado

Arriba del Dashboard ejecutivo hay un bloque con un título, una frase y una decisión. No es un
resumen decorativo: es la lectura conjunta de cronograma y costo, y dice qué está sobre la mesa.

**Índice de cronograma** — Del trabajo que debería estar hecho, cuánto está hecho. Por debajo de
0,95 el proyecto va atrasado.

**Índice de costo** — Por cada peso gastado, cuánto trabajo se obtuvo. Por debajo de 0,95 el trabajo
está saliendo más caro de lo previsto.

**Proyección al cierre** — Con qué cifra se cierra si el desempeño observado continúa. La
**variación al cierre** es la diferencia contra el presupuesto: negativa significa que se cierra por
encima.

**Eficiencia requerida** — Qué desempeño habría que sostener en lo que falta para cerrar dentro del
presupuesto. Por encima de 1,10 el tablero lo declara no alcanzable, y entonces la conversación deja
de ser sobre esfuerzo y pasa a ser sobre alcance o presupuesto adicional.

Dos advertencias de lectura:

- **Un índice puede decir "sin datos".** Sin presupuesto en la Ficha no hay valor ganado, y sin
  control presupuestal registrado no hay índice de costo. El sistema nunca muestra cero en su lugar.
- **La trayectoria de la curva S viene de las instantáneas guardadas.** Si no se han guardado cortes
  anteriores, la curva muestra un punto y lo dice. Guardar una instantánea en cada corte es lo que
  construye el histórico; nadie puede reconstruirlo después.

El tablero enumera sus propias **salvedades** —presupuesto ausente, presupuesto agotado, falta de
instantáneas, compromisos no disponibles en el libro— antes de que alguien decida sobre esas cifras.

---

## Entregar y evaluar un entregable

**Si usted entrega:** en *Entregas y calidad* pulse **Registrar entrega**, ponga
el título, elija el tipo —el tipo decide con qué lista se le va a evaluar— y
pegue el enlace que le da el botón *Compartir* de OneDrive. Verifique que quien
va a revisarlo tenga permiso de lectura: el sistema guarda el enlace, no una
copia del archivo. La nota para quien evalúa es opcional y sirve para decir qué
mirar primero o qué quedó fuera de alcance.

**Si usted evalúa:** abra la entrega, ábrala en OneDrive y marque cada ítem como
*Cumple* o *No cumple*. Tenga en cuenta tres cosas:

- Dejar un ítem en blanco **no** es lo mismo que darlo por incumplido. Mientras
  quede alguno sin revisar no se puede guardar.
- El puntaje se calcula solo; no se escribe. Sale de los ítems que usted marcó.
- El veredicto también se deriva: un ítem **obligatorio** incumplido devuelve la
  entrega aunque el puntaje sea alto. Su criterio va en el comentario.

Una entrega devuelta no se corrige encima: el autor registra una **versión
nueva** y la anterior queda en el historial, que es lo que permite ver si el
entregable mejoró.

---

## Ver quién está en qué

En el **Dashboard ejecutivo → Equipo** hay dos lecturas distintas y complementarias:

*Quiénes conforman el equipo* es la nómina: cada persona con su perfil, su vinculación, su dedicación
y **la actividad en la que está ahora**, con la fase y el estado de esa actividad. Los perfiles sin
designar aparecen en la lista marcados como tales.

*Dónde está el equipo* pone a las personas contra las fases. Sirve para una pregunta que la lista no
responde: si el equipo está amontonado en una fase y ausente de la siguiente. El punto rojo en una
casilla indica que ahí hay trabajo retrasado.

En el **Portafolio → Personas** se ve lo que ninguna ficha de proyecto muestra: quién participa en
varios proyectos a la vez y cuánta dedicación suma entre todos. Si alguien pasa de una jornada al
sumar sus frentes, la cifra se resalta. La dedicación es la **declarada** en cada ficha, no horas
trabajadas: el sistema no registra tiempo ejecutado.

---

## Líder, cargos y seguimiento del equipo

**Asignar personas y cargos.** En *Grupo desarrollador* cada integrante se toma del **directorio de
personal** (planta o contratista) y recibe un **cargo en el proyecto**: líder, coordinador técnico,
gestor, metodólogo, analista, apoyo técnico o administrativo, asesor externo. Un proyecto tiene **un
solo líder**: al nombrar a otro, quien lo era pasa a coordinador técnico y la ficha se actualiza.

**Seguimiento en vivo.** Muestra al líder, en qué actividad está cada persona, su último reporte y sus
cifras (completas, retrasadas, aplazadas, reformuladas). El muro de la derecha recibe cada reporte en
cuanto se registra, también desde otra pestaña u otro usuario. Un reporte **alimenta la actividad**:

| Reporte | Efecto en la actividad | Cuenta en el desempeño como |
|---|---|---|
| Iniciada / Avance | Actualiza el avance | Actividad reportada |
| Completada | Avance al 100 % | Completada (a tiempo o tarde) |
| Aplazada | Mueve la fecha fin (exige nueva fecha y motivo) | Aplazamiento y días aplazados |
| Reformulada | Cambia el alcance o la fecha (exige motivo) | Reformulación |
| Bloqueada | Marca la actividad detenida | Bloqueo |

La puntualidad se mide contra la fecha **comprometida antes del primer aplazamiento**: aplazar no
convierte un retraso en entrega a tiempo.

**Calificación del líder.** El líder califica a cada integrante, por actividad o por periodo, en cinco
dimensiones con los pesos del instrumento institucional: cumplimiento 25, calidad 25, puntualidad 20,
colaboración 15, iniciativa 15. *Proponer desde los datos* sugiere valores a partir del cronograma y
del seguimiento; el líder los ajusta. Nadie se califica a sí mismo.

**Desempeño y ranking.** El puntaje de cada persona es **60 % ejecución + 40 % calificación del
líder** (sin calificación, cuenta solo la ejecución). La ejecución combina avance frente a lo esperado
(50 %), puntualidad (30 %) y calidad (20 %). La página muestra podio, ranking, desempeño por
actividad, cuatro Pareto (aplazamientos por persona, retrasos por responsable, incidencias por fase,
días aplazados por actividad) y el historial de calificaciones. El *Dashboard ejecutivo → Desempeño y
Pareto* y el *Tablero general → Desempeño, ranking y Pareto* (para toda la cartera o un proyecto)
reúnen las mismas lecturas.

**Demo.** En el entorno local, *Proyectos → Cargar demo de equipos* reemplaza los datos locales por el
directorio de personal y dos proyectos demo con líder, cargos, reportes y calificaciones.

---

## El tablero general

*Tablero general* reúne toda la cartera en una sola lectura. Responde la
pregunta previa al desempeño: **qué hay, de quién es y en qué estado está**.
Cinco secciones: el resumen con un proyecto por fila, la cartera **por líder**,
todos los **productos**, todas las **actividades** y todas las **personas**.

El Portafolio, en cambio, responde cómo va el desempeño con valor ganado. Son
lecturas complementarias, no dos versiones de lo mismo.

---

## Sugerencias de IA

En *Matriz de riesgos*, *Hitos* y *Portafolio* hay un panel con borde punteado y
la etiqueta **sugerencia**. Ese borde distingue a propósito lo que propone un
modelo de lenguaje de lo que calcula el motor del sistema.

**Nada se guarda solo.** Usted revisa cada propuesta y decide cuáles entran; lo
que acepta llega al formulario, donde usted lo completa y lo guarda a su nombre.
Son puntos de partida para su criterio, no conclusiones.

Si el panel dice que el asistente no está configurado, el sistema funciona
igual: es una función opcional.

---

## Cambiar de proyecto

El selector está arriba en la barra lateral, con el código del proyecto actual.
Al cambiar se conserva la sección en la que está: si estaba viendo el cronograma
de un proyecto, entra al cronograma del otro. Tiene buscador para carteras
grandes.

---

## Filtros

Cada tablero tiene **una sola fila de filtros** arriba, y acota todo lo que hay debajo: si se filtra
por una fase, todas las tarjetas y todos los gráficos muestran esa fase. No hay filtros por tarjeta,
justamente para que dos gráficos contiguos nunca puedan mostrar cortes distintos de los datos.

Los filtros quedan **en la dirección web**. Eso significa que una vista filtrada se puede copiar y
enviar: quien la abra ve exactamente el mismo tablero, sin instrucciones. El botón *Limpiar* vuelve
a la vista completa.

En el **Tablero de seguimiento** el filtro acota las actividades, el avance por fase, los retrasos y
los vencimientos. Las cuatro cifras de la cabecera —avance ponderado, esperado, desviación y avance
simple— son del proyecto completo y no cambian con el filtro; cuando hay uno activo, el tablero lo
dice sobre la fila.

En **Indicadores**, el filtro de *cumplimiento* deja a la vista solo los que no alcanzan su meta.
Cada indicador se muestra en su propia barra, con su meta marcada: no se comparan entre sí en una
escala común, porque unos se miden en porcentaje y otros en número, y en unos conviene el valor alto
y en otros el bajo.

En el Portafolio, el filtro de **desempeño** usa los cuadrantes del valor ganado. Las alertas del
tipo *"3 proyectos proyectan cerrar por encima de su presupuesto"* traen un botón que aplica ese
filtro y deja el tablero mostrando únicamente esos proyectos.

---

## Importar desde el libro Excel

**Importar y exportar → Importar.** El importador reconoce hojas cuyo nombre contenga *Cronograma*,
*Hitos* o *Riesgos*, y tolera varias formas de escribir lo mismo: fechas como `dd/mm/aaaa`, ISO o
número de serie de Excel; avances como `0,45`, `45` o `45%`.

Valida **antes** de escribir y muestra un informe con dos niveles:

- **Error** — bloquea la importación. Se corrige en el archivo de origen.
- **Advertencia** — la importación puede continuar. El registro entra con lo que se pudo
  interpretar y queda señalado.

Nada se escribe hasta que se confirma.

---

## Exportar

| Qué | Dónde | Resultado |
|---|---|---|
| Proyecto completo | Importar y exportar → Exportar | Excel de once hojas, con los campos calculados a la fecha de corte |
| Reporte ejecutivo | Dashboard ejecutivo → Reporte ejecutivo | Documento imprimible o PDF, con la marca de la fecha de corte |
| Cualquier listado | Botón *Exportar* del módulo | Excel del contenido y los filtros vigentes |
| Auditoría | Auditoría → Exportar | Excel para control interno |
| Paridad de cálculos | Importar y exportar → Paridad | Excel de la comparación entre modos |

En el reporte ejecutivo, la navegación y los controles no se imprimen: la hoja de estilos de
impresión los oculta.

---

## Accesibilidad

- Toda la aplicación se opera con teclado. `Tab` recorre los controles y el foco es siempre visible.
- El primer `Tab` de cada página ofrece **Ir al contenido principal**.
- Los modales atrapan el foco mientras están abiertos y cierran con `Escape`.
- Las alertas críticas se anuncian a los lectores de pantalla.
- La identidad en los gráficos nunca depende solo del color: hay leyenda, etiquetas directas,
  trama diagonal en el estado "Retrasada" y vista de tabla equivalente.
- La paleta de datos está verificada para daltonismo (deuteranopia, protanopia y tritanopia) en
  todos los pares de series, no solo en los adyacentes.
