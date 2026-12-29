export const VOLUMEN_INICIAL = 80;
export const CLAVE_VOLUMEN = 'ruthebeat:volumen';

export const limitarVolumen = (valor: number) => Math.min(100, Math.max(0, Math.round(valor)));

export const leerVolumen = (guardado: string | null) => {
  const valor = Number(guardado);
  const valido = !!guardado?.trim() && valor >= 0 && valor <= 100;
  return valido ? Math.round(valor) : VOLUMEN_INICIAL;
};
