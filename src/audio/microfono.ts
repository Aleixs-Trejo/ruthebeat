// Sin los filtros de llamadas, que deforman la voz cantada y los instrumentos.
export const pedirMicrofono = () =>
  navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });

// Resuelve cuando ya está grabando. cerrar devuelve lo grabado y apaga el micrófono.
export const grabarMicrofono = async () => {
  const flujo = await pedirMicrofono();
  const apagar = () => flujo.getTracks().forEach(pista => pista.stop());
  try {
    const grabadora = new MediaRecorder(flujo);
    const partes: Blob[] = [];
    grabadora.ondataavailable = e => partes.push(e.data);
    await new Promise<void>((listo, fallo) => {
      grabadora.onstart = () => listo();
      grabadora.onerror = () => fallo(new Error('No se pudo grabar.'));
      grabadora.start();
    });
    return {
      cerrar: () =>
        new Promise<Blob>(listo => {
          const terminar = () => {
            apagar();
            listo(new Blob(partes, { type: grabadora.mimeType }));
          };
          if (grabadora.state === 'inactive') return terminar();
          grabadora.onstop = terminar;
          grabadora.stop();
        }),
    };
  } catch (e) {
    apagar();
    throw e;
  }
};
