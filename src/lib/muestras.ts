const mapa = (notas: string) => Object.fromEntries(notas.split(' ').map(nota => [nota, `${nota.replace('#', 's')}.mp3`]));

// El volumen (dB) iguala la sonoridad. Muestras CC BY 3.0; el crédito está en la portada y en public/muestras/CREDITOS.txt.
export const MUESTRAS = {
  piano: {
    carpeta: 'piano',
    volumen: 8,
    notas: mapa('A0 C1 D#1 F#1 A1 C2 D#2 F#2 A2 C3 D#3 F#3 A3 C4 D#4 F#4 A4 C5 D#5 F#5 A5 C6 D#6 F#6 A6 C7 D#7 F#7 A7 C8'),
  },
  guitarra: { carpeta: 'guitarra', volumen: 0, notas: mapa('D2 F2 A2 C3 D#3 F#3 A3 C4 D#4 F#4 A4 C5') },
  saxo: { carpeta: 'saxo', volumen: -9, notas: mapa('D3 G3 C4 F4 A#4 D#5 G#5') },
  cuerdas: { carpeta: 'chelo', volumen: -9, notas: mapa('C2 E2 G2 A2 C3 E3 G3 A3 C4 E4 G4') },
};
