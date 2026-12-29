import * as Tone from 'tone';
import { interpretarTecla, OCTAVA_INICIAL, OCTAVA_MAX, OCTAVA_MIN } from '../lib/teclado';

const synth = new Tone.PolySynth(Tone.Synth).toDestination();
const salida = document.querySelector<HTMLOutputElement>('#octava')!;
const bajar = document.querySelector<HTMLButtonElement>('#bajar')!;
const subir = document.querySelector<HTMLButtonElement>('#subir')!;
let octava = OCTAVA_INICIAL;

const cambiarOctava = (nueva: number) => {
  octava = Math.min(OCTAVA_MAX, Math.max(OCTAVA_MIN, nueva));
  salida.value = String(octava);
  bajar.disabled = octava === OCTAVA_MIN;
  subir.disabled = octava === OCTAVA_MAX;
};

const tocar = async (nota: string) => {
  // El navegador mantiene el audio suspendido hasta un gesto del usuario.
  await Tone.start();
  synth.triggerAttackRelease(`${nota}${octava}`, '8n');
};

bajar.addEventListener('click', () => cambiarOctava(octava - 1));
subir.addEventListener('click', () => cambiarOctava(octava + 1));

document.querySelectorAll<HTMLButtonElement>('[data-nota]').forEach(boton =>
  boton.addEventListener('click', () => tocar(boton.dataset.nota!)),
);

window.addEventListener('keydown', e => {
  // Sin esto, mantener una tecla agota las voces y Ctrl+F sonaría como nota.
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  const accion = interpretarTecla(e.key);
  if (!accion) return;
  if ('octava' in accion) cambiarOctava(accion.octava);
  else tocar(accion.nota);
});
