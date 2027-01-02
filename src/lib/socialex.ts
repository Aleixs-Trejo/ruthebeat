// Socialex confirma con la sesión del usuario antes de guardar nada.
const SOCIALEX = import.meta.env.PUBLIC_SOCIALEX_URL ?? 'https://next-socialex.vercel.app';

export const enlaceSocialex = (juego: string, puntaje: number, detalle: string) =>
  `${SOCIALEX}/socialex/games/publish?${new URLSearchParams({ game: juego, score: String(puntaje), detail: detalle })}`;
