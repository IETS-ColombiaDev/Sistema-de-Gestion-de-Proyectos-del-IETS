/**
 * Directorio de personal para la demostracion del seguimiento de equipos.
 *
 * PLANTA: nombres y cargos tomados, por ahora, del tracker institucional de
 * actividades (personal del instituto). Solo nombre y cargo: sin correos ni
 * dependencias, porque el proyecto no los necesita para asignar trabajo.
 *
 * CONTRATISTAS: personas FICTICIAS, inventadas para la demostracion. No
 * corresponden a nadie.
 */

export interface PersonaDemo {
  id: string
  nombre: string
  cargo: string
  vinculacion: 'Planta' | 'Contratista'
  color: string
}

const C = {
  dir: '#2563EB',
  rel: '#0891B2',
  cal: '#059669',
  com: '#EA580C',
  gen: '#7C3AED',
  tec: '#0D9488',
  doc: '#6366F1',
  tic: '#1D4ED8',
  fin: '#B45309',
  th: '#BE185D',
  jur: '#B91C1C',
}

const planta: [string, string, string][] = [
  ['Adriana Echeverria Corzo', 'Profesional de Apoyo Gestion Documental', C.doc],
  ['Adriana Ardila Sierra', 'Salubrista Sr', C.tec],
  ['Adriana Robayo Garcia', 'Directora Ejecutiva', C.dir],
  ['Ani Cortes Munoz', 'Epidemiologa', C.tec],
  ['Camila Agudelo Linares', 'Analista de Subdireccion General', C.gen],
  ['Carlos Ibanez Basto', 'Asistente de Servicios Generales', C.gen],
  ['Carlos Roncancio Guerrero', 'Coordinador de Gestion de TIC', C.tic],
  ['Cesar Huerfano Herrera', 'Epidemiologo y Metodologo', C.tec],
  ['David Pedraza Garcia', 'Ingeniero de Soporte', C.tic],
  ['Diana Oviedo Manrique', 'Profesional de Relacionamiento Estrategico', C.rel],
  ['Diana Segura Sandino', 'Experta en Tecnologia de Medicamentos', C.tec],
  ['Diana Rojas Hurtado', 'Contadora Junior', C.fin],
  ['Eliana Montes Barragan', 'Especialista en Gestion de Calidad y Proyectos', C.cal],
  ['Esterlina Cervantes Villa', 'Auxiliar Contable', C.fin],
  ['Fabian Arteaga Serrano', 'Abogado Junior', C.jur],
  ['Ferney Barboza Marimon', 'Desarrollador de Software', C.tic],
  ['Grey Ceballos Garcia', 'Economista de la Salud Sr', C.tec],
  ['Jeisson Parra Marino', 'Economista de la Salud Sr', C.tec],
  ['Johe Figueroa Arana', 'Profesional de Costos y Presupuestos', C.fin],
  ['Jose Millan Cano', 'Quimico Farmaceutico', C.tec],
  ['Julian Rodriguez Artunduaga', 'Profesional de Proyectos', C.cal],
  ['Kelly Martinez Duarte', 'Coordinadora Juridica', C.jur],
  ['Laura Herrera Fajardo', 'Epidemiologa', C.tec],
  ['Ledy Paez Granada', 'Coordinadora de Gestion Financiera', C.fin],
  ['Luis Fandino Rojas', 'Epidemiologo', C.tec],
  ['Luz Barragan Gonzalez', 'Subdirectora General y de Operaciones', C.gen],
  ['Nikhol Munoz Olarte', 'Coordinadora de Gestion del Talento Humano', C.th],
  ['Rosanna Camerano Ruiz', 'Epidemiologa', C.tec],
  ['Roselina Herrera Morales', 'Auxiliar Administrativo TH', C.th],
  ['Ruben Pena Chacon', 'Comunicador Social', C.com],
  ['Sandra Echeverry Coral', 'Epidemiologa', C.tec],
  ['Sonia Sanchez Mendivelso', 'Psicologa de Talento Humano', C.th],
  ['Yeison Vargas Torres', 'Desarrollador de Software', C.tic],
]

/** Ficticios. */
const contratistas: [string, string, string][] = [
  ['Valentina Rueda Ospina', 'Especialista en busqueda de informacion', '#0E7490'],
  ['Mateo Salcedo Rios', 'Analista junior de evidencia', '#4F46E5'],
  ['Natalia Cardenas Prieto', 'Correctora de estilo y editora', '#C2410C'],
  ['Santiago Bernal Acosta', 'Economista de la salud', '#A16207'],
  ['Camilo Restrepo Vega', 'Medico experto clinico', '#BE123C'],
  ['Lorena Pacheco Duran', 'Bioestadistica', '#7E22CE'],
  ['Felipe Arango Molina', 'Analista de datos', '#0369A1'],
  ['Juliana Tobon Mesa', 'Profesional de apoyo metodologico', '#15803D'],
]

export const PERSONAL_DEMO: PersonaDemo[] = [
  ...planta.map(([nombre, cargo, color], i) => ({
    id: `per-p${String(i + 1).padStart(2, '0')}`,
    nombre,
    cargo,
    vinculacion: 'Planta' as const,
    color,
  })),
  ...contratistas.map(([nombre, cargo, color], i) => ({
    id: `per-c${String(i + 1).padStart(2, '0')}`,
    nombre,
    cargo,
    vinculacion: 'Contratista' as const,
    color,
  })),
]

export function personaDemo(nombre: string): PersonaDemo {
  const p = PERSONAL_DEMO.find((x) => x.nombre === nombre)
  if (!p) throw new Error(`Persona demo no encontrada: ${nombre}`)
  return p
}
