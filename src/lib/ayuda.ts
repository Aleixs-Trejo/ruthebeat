export interface Tema {
  // Nombre de sus capturas en public/ayuda/.
  id: string;
  titulo: string;
  texto: string;
  // Lo que solo existe en pantallas anchas no tiene captura de teléfono.
  soloEscritorio?: boolean;
}

export interface Guia {
  titulo: string;
  temas: Tema[];
}

export const GUIAS = {
  teclado: {
    titulo: 'Cómo usar el Teclado',
    temas: [
      { id: 'teclado-teclas', titulo: 'Tocar', texto: 'Toca las teclas con el dedo o el ratón; en la computadora, también con las letras impresas en ellas. En el teléfono, girarlo muestra teclas más anchas.' },
      { id: 'teclado-mapa', titulo: 'Moverte por el piano', texto: 'La tira muestra qué parte de las 88 teclas estás viendo: arrástrala o usa las flechas (una nota o una octava). Con más y menos ves menos o más teclas.' },
      { id: 'teclado-instrumento', titulo: 'Cambiar de instrumento', texto: 'Elige piano, guitarra, cuerdas, bajo o un sintetizador. Los que usan grabaciones tardan un momento en cargar.' },
      { id: 'teclado-sustain', titulo: 'Sustain', texto: 'Deja las notas sonando al soltarlas. En la computadora, mantén la barra espaciadora.' },
      { id: 'teclado-midi', titulo: 'Conectar un teclado MIDI', texto: 'Conecta tu teclado por USB, pulsa este botón y acepta el permiso. Respeta la fuerza de tus dedos y el pedal. El botón no aparece si tu navegador no admite MIDI.' },
      { id: 'teclado-dobles', titulo: 'Dos teclados', texto: 'Muestra dos teclados a la vez, por ejemplo graves abajo y agudos arriba.', soloEscritorio: true },
      { id: 'teclado-efectos', titulo: 'Efectos', texto: 'Enciende cada efecto tocando su nombre y ajusta sus perillas. Mover una perilla también lo enciende, y la flecha circular lo restablece.' },
      { id: 'teclado-volumen', titulo: 'Volumen', texto: 'Arrastra la perilla hacia arriba o hacia abajo.' },
      { id: 'teclado-grabar', titulo: 'Grabar', texto: 'Pulsa el punto rojo, toca y vuelve a pulsarlo. Al terminar se abre la ventana para recortar y guardar.' },
      { id: 'teclado-guardar', titulo: 'Guardar una grabación', texto: 'Pon un nombre, recorta el inicio y el final y, en «Exportar», elige MP3 o WAV. Si cierras sin guardar, la toma se pierde.' },
      { id: 'teclado-pista', titulo: 'Tocar sobre una canción', texto: 'Con «Pista base» cargas un MP3, MP4 o WAV, eliges desde dónde suena y la repites. En «Ritmo» pones el BPM (a mano, marcándolo o detectándolo) y el metrónomo.' },
    ],
  },
  bateria: {
    titulo: 'Cómo usar la Batería',
    temas: [
      { id: 'bateria-piezas', titulo: 'Tocar', texto: 'Toca cada pieza con el dedo o el ratón, o con la tecla que lleva escrita. Puedes golpear varias a la vez.' },
      { id: 'bateria-pads', titulo: 'Batería o pads', texto: 'Este botón cambia entre el dibujo de la batería y una cuadrícula de botones grandes.' },
      { id: 'bateria-kit', titulo: 'Kits', texto: 'Ocho sonidos distintos: Rock, Pop, Rock 80s, Electrónico, Jazz, Lo-fi, Metal y Trap.' },
      { id: 'bateria-teclas', titulo: 'Configurar teclas', texto: 'Elige una pieza y presiona la tecla que quieres para ella. Se recuerda en este dispositivo.' },
      { id: 'bateria-comun', titulo: 'Grabar, efectos y volumen', texto: 'Funcionan igual que en el Teclado: el punto rojo graba, «Pista base» pone una canción detrás, y a la derecha están los efectos y el volumen.' },
    ],
  },
  estudio: {
    titulo: 'Cómo usar el Estudio',
    temas: [
      { id: 'estudio-crear', titulo: 'Crear un proyecto', texto: 'Un proyecto es una canción. Escribe su nombre y pulsa «Crear», o arma el proyecto de ejemplo para probar. Todo se guarda solo en este dispositivo.' },
      { id: 'estudio-respaldo', titulo: 'Abrir y respaldar', texto: '«Respaldar todo» descarga un archivo .ruthebeat con tus proyectos; «Abrir archivo» lo recupera, también en otro equipo. Hazlo seguido: si borras los datos del navegador, se pierden.' },
      { id: 'estudio-ritmo', titulo: 'Nombre, BPM, compás y swing', texto: 'El BPM es la velocidad de la canción. El compás vale para todo el proyecto y «Cambiar compases» lo cambia en un tramo. El swing atrasa los contratiempos de las pistas escritas.' },
      { id: 'estudio-nuevas', titulo: 'Agregar pistas', texto: '«Teclado» y «Batería» te llevan a tocar y grabar sobre la canción. «Micrófono» graba tu voz o un instrumento y «Archivo» importa audio.' },
      { id: 'estudio-escribir', titulo: 'Escribir pistas', texto: '«Escribir batería» y «Escribir teclado» abren una cuadrícula para poner las notas sin tocarlas en vivo.' },
      { id: 'estudio-reproducir', titulo: 'Escuchar la canción', texto: 'Reproduce todas las pistas juntas. Toca o arrastra sobre la onda para saltar a otro momento.' },
      { id: 'estudio-general', titulo: 'Volumen general y medidor', texto: 'Sube o baja toda la canción. Si las pistas juntas pasan del máximo, un limitador baja solo los picos.' },
      { id: 'estudio-deshacer', titulo: 'Deshacer', texto: 'Recupera una pista borrada o un ajuste (Ctrl+Z y Ctrl+Y). No cubre BPM, swing, compás ni las notas, que se deshacen dentro del editor.' },
      { id: 'estudio-pista', titulo: 'Nombre, silenciar, solo y borrar', texto: '«M» silencia la pista y «S» la deja sonando sola. En el teléfono, el resto de sus controles está en «Controles».' },
      { id: 'estudio-orden', titulo: 'Ordenar y duplicar', texto: 'Sube o baja la pista en la lista, o haz una copia.' },
      { id: 'estudio-mezcla', titulo: 'Volumen, paneo y entrada', texto: 'El paneo manda la pista a la izquierda o la derecha. «Entrada» la adelanta o atrasa en milisegundos, para cuadrarla con las demás.' },
      { id: 'estudio-automatizar', titulo: 'Automatizar', texto: 'Con BPM puesto, marca volumen y paneo en ciertos compases: entre un punto y otro cambian suavemente.' },
      { id: 'estudio-sonido', titulo: 'Instrumento, kit y notas', texto: 'Cambia con qué suena una pista de notas. «Ajustar» corrige al ritmo lo que grabaste y «Editar notas» abre el editor.' },
      { id: 'estudio-cancion', titulo: 'Vista Canción', texto: 'Muestra las pistas en el tiempo. Toca los números para moverte y toca una pista escrita para abrirla en ese compás.' },
      { id: 'estudio-seccion', titulo: 'Repetir y nombrar secciones', texto: 'Pulsa «Sección» y arrastra sobre los números: ese tramo suena en bucle. Puedes nombrarlo (Intro, Verso, Coro) y tocar el nombre para repetirlo.' },
      { id: 'estudio-exportar', titulo: 'Descargar la canción', texto: 'Con fundidos opcionales, descárgala en MP3 o WAV. «Pistas sueltas» da un WAV por pista, «MIDI» las notas para otro programa y «Proyecto» el archivo para seguir editando.' },
    ],
  },
  editor: {
    titulo: 'Cómo usar el editor',
    temas: [
      { id: 'editor-cuadricula', titulo: 'Poner y quitar notas', texto: 'Toca una casilla para poner o quitar una nota. En teclado, arrastra para alargarla. El clic derecho borra.' },
      { id: 'editor-escuchar', titulo: 'Escuchar y metrónomo', texto: 'Escucha la pista en bucle mientras editas (barra espaciadora). El metrónomo marca los tiempos.' },
      { id: 'editor-vista', titulo: 'Seguir la línea', texto: 'Elige si la cuadrícula avanza por saltos, sigue la línea sin parar o se queda donde tú la dejes. En el teléfono es un solo botón que va cambiando.' },
      { id: 'editor-regla', titulo: 'Mover la línea', texto: 'Toca o arrastra los números de arriba para elegir desde dónde se escucha.' },
      { id: 'editor-guardar', titulo: 'Guardar o cancelar', texto: 'Nada cambia en el proyecto hasta pulsar «Guardar». Si cierras la pestaña, al volver se recupera el borrador.' },
      { id: 'editor-deshacer', titulo: 'Deshacer y rehacer', texto: 'Con las flechas, o Ctrl+Z y Ctrl+Y.' },
      { id: 'editor-fuerza', titulo: 'Fuerza del golpe', texto: 'Suave, Normal o Acento (en batería también Fantasma). Vale para lo que pongas y para lo seleccionado.' },
      { id: 'editor-redoble', titulo: 'Flame y redoble', texto: 'En batería. «Flame» añade un golpe suave justo antes. «Redoble» hace rebotes: cerrado, medio o a medida.' },
      { id: 'editor-humanizar', titulo: 'Humanizar', texto: 'Varía apenas el tiempo y la fuerza para que suene menos mecánico.' },
      { id: 'editor-pedal', titulo: 'Pedal', texto: 'En teclado. Arrastra en la franja «Pedal» para marcar dónde está pisado y toca un tramo para quitarlo. El botón lo pisa o lo quita en toda la pista.' },
      { id: 'editor-octavas', titulo: 'Octavas', texto: 'En teclado, sube o baja de octava, o muestra dos a la vez.' },
      { id: 'editor-escalas', titulo: 'Escalas y acordes', texto: 'La escala apaga las notas que quedan fuera. El acorde pone varias notas de un toque.' },
      { id: 'editor-zoom', titulo: 'Acercar y alejar', texto: 'Cambia el tamaño de las casillas.' },
      { id: 'editor-seleccion', titulo: 'Seleccionar varias notas', texto: 'Pulsa «Seleccionar» (o Ctrl + arrastrar) y marca un recuadro: puedes copiar, cortar, pegar, duplicar, borrar, alargar o arrastrarlas.' },
      { id: 'editor-compases', titulo: 'Compases', texto: 'En la pestaña «Compases» eliges cuántos tiene la pista o agregas uno.' },
      { id: 'editor-patron', titulo: 'Patrones de batería', texto: 'Llena todos los compases con un ritmo de partida: Rock, Pop, Balada o 6/8.' },
      { id: 'editor-repetir', titulo: 'Repetir y limpiar', texto: '«Repetir» copia un tramo a continuación, las veces que quieras. «Limpiar» borra las notas de un tramo.' },
      { id: 'editor-tresillos', titulo: 'Tresillos y seisillos', texto: 'Elige cómo partir un tiempo y toca los números de arriba donde lo quieras. «Mover línea» vuelve a lo normal.' },
      { id: 'editor-sonido', titulo: 'Sonido de la pista', texto: 'En la pestaña «Sonido» eliges el instrumento o kit y los efectos de esta pista.' },
      { id: 'editor-atajos', titulo: 'Atajos de teclado', texto: 'La tecla ? muestra todos los atajos.', soloEscritorio: true },
    ],
  },
  practica: {
    titulo: 'Cómo practicar',
    temas: [
      { id: 'practica-abrir', titulo: 'Empezar', texto: 'En el Estudio, cada pista con notas tiene el botón «Practicar» (en el teléfono, dentro de «Controles»). Suenan las demás pistas y tú tocas esta.' },
      { id: 'practica-ajustes', titulo: 'Velocidad, tramo y repetición', texto: 'Baja la velocidad al 50 o 75 % sin cambiar el tono, elige del compás tal al cual y marca «Repetir el tramo» para insistir.' },
      { id: 'practica-jugar', titulo: 'Tocar las notas', texto: 'Pulsa el botón de cada carril (o su tecla) cuando la nota llegue a la línea.' },
      { id: 'practica-bombo', titulo: 'El bombo', texto: 'Es la barra que cruza toda la pista. Su botón es el ancho de abajo (barra espaciadora).' },
      { id: 'practica-marcador', titulo: 'Combo y puntos', texto: 'Cada 8 aciertos seguidos sube el multiplicador, hasta x4. Fallar o pulsar de más corta el combo.' },
      { id: 'practica-pausa', titulo: 'Pausa', texto: 'Con este botón o la tecla Esc. Al seguir hay una cuenta de 3; también puedes reiniciar.' },
      { id: 'practica-resultado', titulo: 'Resultado', texto: 'El porcentaje de acierto y los compases donde más fallaste. El récord cuenta solo la canción completa al 100 %.' },
    ],
  },
  afinador: {
    titulo: 'Cómo usar el Afinador',
    temas: [
      { id: 'afinador-microfono', titulo: 'Encender el micrófono', texto: 'Pulsa «Usar micrófono» y acepta el permiso. El sonido no se graba ni sale de tu dispositivo.' },
      { id: 'afinador-lectura', titulo: 'Leer la nota', texto: 'Toca una sola cuerda. La aguja a la izquierda indica que está grave y a la derecha, aguda; en verde está afinada.' },
    ],
  },
} satisfies Record<string, Guia>;

export type RutaAyuda = keyof typeof GUIAS;
