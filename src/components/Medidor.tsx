// Qué tan fuerte suena la mezcla en este punto.
export const Medidor = ({ buffer, segundos }: { buffer: AudioBuffer; segundos: number }) => {
  const desde = Math.floor(segundos * buffer.sampleRate);
  let pico = 0;
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    for (const muestra of buffer.getChannelData(c).subarray(desde, desde + 2048)) pico = Math.max(pico, Math.abs(muestra));
  }
  return <meter aria-label="Nivel" class="h-3 w-full" min={0} max={1} low={0.7} high={0.95} optimum={0.3} value={pico} />;
};
