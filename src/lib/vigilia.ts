interface Bloqueo {
  released: boolean;
  release: () => Promise<void>;
}

// Un solo bloqueo de pantalla mientras algo lo retenga.
export const crearVigilia = (pedir: () => Promise<Bloqueo>) => {
  let usos = 0;
  let bloqueo: Bloqueo | undefined;
  let pidiendo = false;

  const soltar = () => {
    void bloqueo?.release();
    bloqueo = undefined;
  };

  // El navegador lo suelta al ocultar la pestaña: hay que pedirlo otra vez.
  const renovar = async () => {
    if (!usos || pidiendo || (bloqueo && !bloqueo.released)) return;
    pidiendo = true;
    try {
      bloqueo = await pedir();
    } catch {
      // Sin soporte, sin batería o sin permiso: la pantalla sigue como siempre.
    }
    pidiendo = false;
    if (!usos) soltar();
  };

  const retener = () => {
    usos++;
    void renovar();
    let retenido = true;
    return () => {
      if (!retenido) return;
      retenido = false;
      if (!--usos) soltar();
    };
  };

  return { retener, renovar };
};
