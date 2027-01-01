import * as Tone from 'tone';
import { KITS, PIEZAS } from '../lib/bateria';
import { EFECTOS, efectosIniciales } from '../lib/efectos';
import { INSTRUMENTO_INICIAL } from '../lib/instrumentos';
import { ajustar, type Nota } from '../lib/notas';
import { nombreNota } from '../lib/piano';
import { PISTA_MAXIMA } from '../lib/pista';
import { normalizar, type Pista } from '../lib/proyecto';
import { cargarMuestras, crearBateria } from './bateria';
import { FABRICAS_EFECTOS } from './efectos';
import { crearInstrumento } from './instrumentos';

// Lo que sigue sonando tras la última nota: caída, eco y platillos.
const COLA = 4;

// Los efectos encendidos, en el mismo orden y con la misma suma que al tocar en vivo.
const cadena = async (pista: Pista) => {
  const estado = pista.efectos ?? efectosIniciales();
  const salida = new Tone.Gain().toDestination();
  const activos = EFECTOS.filter(({ id }) => estado[id].activo).map(({ id }) => {
    const efecto = FABRICAS_EFECTOS[id]();
    efecto.aplicar(estado[id].valores);
    return efecto;
  });
  // La reverb regenera su cola con retardo.
  if (activos.some(e => e.listo)) {
    await new Promise(listo => setTimeout(listo, 250));
    await Promise.all(activos.map(e => e.listo?.()));
  }
  let entrada: Tone.ToneAudioNode = salida;
  for (const efecto of [...activos].reverse()) {
    efecto.salida.connect(entrada);
    entrada = efecto.entrada;
  }
  return entrada;
};

// Vuelve a tocar las notas de la pista sin sonar en los parlantes.
const renderizar = async (pista: Pista, bpm: number | null, largo: number) => {
  const notas: Nota[] = ajustar(pista.notas!, bpm, pista.ajuste ?? 0);
  const fin = Math.max(0, ...notas.map(n => n.inicio + n.duracion));
  if (pista.origen === 'bateria') await cargarMuestras();
  // Si algo falla dentro, Tone.Offline deja puesto el contexto de generar.
  const original = Tone.getContext();
  let audio;
  try {
    audio = await Tone.Offline(
      async () => {
        const entrada = await cadena(pista);
        if (pista.origen === 'bateria') {
          const bateria = crearBateria(entrada);
          bateria.fijarKit(KITS.find(k => k.id === pista.kit) ?? KITS[0]!);
          // En orden, para que el hi-hat cerrado corte al abierto que ya sonaba.
          for (const n of [...notas].sort((a, b) => a.inicio - b.inicio)) {
            const pieza = PIEZAS.find(p => p.id === n.pieza);
            if (pieza) bateria.tocar(pieza, n.fuerza ?? 1, n.inicio);
          }
        } else {
          const instrumento = (await crearInstrumento(pista.instrumento ?? INSTRUMENTO_INICIAL)).connect(entrada);
          for (const n of notas) instrumento.triggerAttackRelease(nombreNota(n.midi!), Math.max(0.05, n.duracion), n.inicio, n.fuerza ?? 1);
        }
      },
      Math.min(PISTA_MAXIMA, Math.max(largo, fin + COLA)),
      2,
      Tone.getContext().sampleRate,
    );
  } finally {
    Tone.setContext(original);
  }
  const buffer = audio.get()!;
  // Con acentos puede pasar del tope; el WAV lo recortaría.
  return { canales: normalizar([buffer.getChannelData(0), buffer.getChannelData(1)]), frecuencia: buffer.sampleRate };
};

let cola: Promise<unknown> = Promise.resolve();

// Tone.Offline cambia el contexto global: lo que crea audio va de uno en uno.
export const enTurno = <T>(hacer: () => Promise<T>) => {
  const turno = cola.then(hacer, hacer);
  cola = turno.catch(() => {});
  return turno;
};

// largo: duración mínima, para que un patrón conserve sus silencios finales.
export const generar = (pista: Pista, bpm: number | null, largo = 0) => enTurno(() => renderizar(pista, bpm, largo));
