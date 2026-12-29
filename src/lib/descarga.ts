export const descargar = (archivo: Blob, nombre: string) => {
  const url = URL.createObjectURL(archivo);
  Object.assign(document.createElement('a'), { href: url, download: nombre }).click();
  // Algunos navegadores empiezan la descarga un momento después.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
};
