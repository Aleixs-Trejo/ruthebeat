// Un mensaje de un teclado MIDI: tecla pulsada, soltada o el pedal (controlador 64).
export const leerMensaje = (datos: ArrayLike<number>) => {
  const [estado = 0, a = 0, b = 0] = Array.from(datos);
  const tipo = estado & 0xf0;
  // Muchos teclados sueltan mandando un ataque de fuerza cero.
  if (tipo === 0x90 && b > 0) return { tipo: 'pulsar' as const, midi: a, fuerza: Math.max(0.2, b / 100) };
  if (tipo === 0x80 || tipo === 0x90) return { tipo: 'levantar' as const, midi: a };
  if (tipo === 0xb0 && a === 64) return { tipo: 'pedal' as const, pisado: b >= 64 };
  return null;
};
