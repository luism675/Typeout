export type DifficultyLevel = 'EASY' | 'MEDIUM' | 'HARD';
export type SupportedLanguage = 'ES' | 'EN';

interface WordDictionary {
  EASY: string[];
  MEDIUM: string[];
  HARD: string[];
}

export const DICTIONARY: Record<SupportedLanguage, WordDictionary> = {
  // Written without accents or Ñ, so every word can be typed on any keyboard
  ES: {
    // Short, everyday words with little finger travel
    EASY: [
      'casa', 'sala', 'facha', 'banana', 'gala', 'fada', 'masa', 'falda', 'salsa', 'balsa', 'hada', 'lama',
      'mapa', 'bala', 'soga', 'lazo', 'bota', 'capa', 'rifle', 'silla', 'potro', 'yegua', 'mula', 'vaca',
      'toro', 'lobo', 'coyote', 'cabra', 'oveja', 'gallo', 'dado', 'carta', 'naipe', 'ficha', 'oro', 'plata',
      'cobre', 'plomo', 'pala', 'pico', 'mina', 'roca', 'arena', 'polvo', 'sol', 'luna', 'calor', 'fuego',
      'humo', 'agua', 'pozo', 'rancho', 'granja', 'corral', 'cerca', 'poste', 'valla', 'carro', 'rueda',
      'tren', 'riel', 'vapor', 'faja', 'hebilla', 'chaleco', 'camisa', 'gorra', 'manta', 'vela', 'farol',
      'cama', 'mesa', 'barra', 'vaso', 'jarra', 'ron', 'whisky', 'cerveza', 'pan', 'queso', 'carne', 'sopa',
      'maiz', 'trigo', 'cactus', 'buitre', 'halcon', 'cuervo', 'rata', 'llano', 'loma', 'cerro', 'valle',
      'rio', 'paso', 'ruta', 'norte', 'sur', 'este', 'oeste', 'alba', 'tarde', 'noche', 'duelo', 'tiro',
      'mano', 'ojo', 'cara', 'barba', 'dedo', 'pulso', 'ley', 'juez', 'cura', 'banda', 'jefe', 'pago',
      'deuda', 'robo', 'fuga', 'celda', 'llave', 'reja', 'caja', 'sello', 'diario', 'piano', 'baile',
      'canto', 'risa', 'grito', 'miedo', 'calma', 'furia', 'honor', 'gloria',
    ],
    // Multi-row transitions, standard typing flow
    MEDIUM: [
      'camino', 'faciles', 'pistola', 'forajido', 'desierto', 'cantina', 'caballo', 'viento', 'frontera',
      'peligro', 'general', 'revolver', 'cartucho', 'sombrero', 'vaquero', 'pistolero', 'bandido',
      'bandolero', 'alguacil', 'comisario', 'recompensa', 'fugitivo', 'cuatrero', 'jinete', 'montura',
      'espuelas', 'herradura', 'herrero', 'establo', 'carreta', 'diligencia', 'pasajero', 'telegrafo',
      'estacion', 'locomotora', 'vagones', 'ferrocarril', 'minero', 'pepita', 'dinamita', 'tesoro',
      'barranco', 'quebrada', 'pradera', 'sendero', 'horizonte', 'atardecer', 'amanecer', 'tormenta',
      'polvareda', 'remolino', 'espejismo', 'serpiente', 'cascabel', 'escorpion', 'lagarto', 'coyotes',
      'bisonte', 'manada', 'ganado', 'ranchero', 'granjero', 'cosecha', 'molino', 'campanario', 'iglesia',
      'cementerio', 'sepulturero', 'prision', 'carcelero', 'calabozo', 'sentencia', 'testigo', 'abogado',
      'banquero', 'tendero', 'barbero', 'hotelero', 'tabernero', 'pianista', 'bailarina', 'apostador',
      'tramposo', 'baraja', 'escalera', 'apuesta', 'moneda', 'billete', 'saqueo', 'asalto', 'emboscada',
      'persecucion', 'rastreador', 'explorador', 'colono', 'pionero', 'caravana', 'campamento', 'hoguera',
      'cantimplora', 'provisiones', 'cuchillo', 'escopeta', 'gatillo', 'martillo', 'cilindro', 'disparo',
      'punteria', 'reflejos', 'silencio', 'venganza', 'justicia', 'destino', 'leyenda', 'valiente',
      'cobarde', 'solitario', 'rebelde', 'traidor', 'enemigo', 'aliado', 'palabra', 'promesa', 'cicatriz',
      'chaqueta', 'cinturon', 'cartuchera', 'linterna',
    ],
    // High finger-travel, pentavocalic (all vowels) & peripheral consonants
    HARD: [
      'murcielago', 'secuoya', 'eucalipto', 'orquidea', 'parapente', 'bifurcacion', 'yuxtaposicion',
      'jerarquico', 'desoxirribo', 'ferroviario', 'contrabando', 'contrabandista', 'ajusticiado',
      'desenfundar', 'desenfundado', 'atrincherado', 'desafiante', 'deshidratado', 'crepuscular',
      'polvoriento', 'despiadado', 'implacable', 'escurridizo', 'encrucijada', 'desfiladero', 'acantilado',
      'resquebrajar', 'relampago', 'sobreviviente', 'superviviente', 'aventurero', 'buscavidas',
      'cazarrecompensas', 'embaucador', 'falsificador', 'estraperlo', 'hojalatero', 'talabartero',
      'guarnicionero', 'desenterrar', 'excavaciones', 'yacimiento', 'quilates', 'arqueologia',
      'jurisdiccion', 'juzgado', 'extraditar', 'exhausto', 'exquisito', 'extraviado', 'explosivo',
      'expedicion', 'hexagonal', 'oxidado', 'boxeador', 'brujula', 'zigzaguear', 'zarzaparrilla',
      'quijotesco', 'kilometraje', 'whiskeria', 'cuchichear', 'chisporroteo', 'chirriante', 'churrasquero',
      'ahuyentar', 'ahorcamiento', 'desembocadura', 'republicano', 'equivocado', 'aguacero', 'comunicado',
      'educacion', 'abuelito', 'reumatismo', 'peliagudo', 'auxiliador', 'hipotecado', 'buganvilla',
      'huracanado', 'deslumbrante', 'desvencijado', 'destartalado', 'murmuraciones', 'inquebrantable',
      'imperturbable', 'vertiginoso', 'fulminante', 'estruendoso', 'escalofriante',
    ],
  },
  EN: {
    // Short words, home row first
    EASY: [
      'salad', 'flash', 'fall', 'glad', 'half', 'dash', 'alfalfa', 'flask', 'galah', 'slag', 'halls', 'ash',
      'gas', 'lad', 'jag', 'hall', 'shall', 'ask', 'flag', 'slash', 'glass', 'gala', 'saga', 'dusk', 'desk',
      'lake', 'jail', 'deal', 'lead', 'sled', 'hide', 'seal', 'sand', 'dust', 'rock', 'hill', 'mesa',
      'creek', 'well', 'mine', 'gold', 'cash', 'coin', 'card', 'dice', 'deck', 'bet', 'ace', 'king', 'jack',
      'hat', 'boot', 'belt', 'vest', 'coat', 'spur', 'rope', 'lasso', 'horse', 'mule', 'colt', 'mare',
      'bull', 'cow', 'calf', 'herd', 'goat', 'hawk', 'crow', 'wolf', 'snake', 'ranch', 'farm', 'barn',
      'fence', 'gate', 'post', 'rail', 'train', 'cart', 'wheel', 'road', 'trail', 'pass', 'camp', 'fire',
      'smoke', 'lamp', 'bell', 'town', 'bank', 'store', 'hotel', 'sign', 'door', 'bar', 'beer', 'rye', 'rum',
      'bread', 'beans', 'beef', 'corn', 'stew', 'sun', 'moon', 'star', 'dawn', 'noon', 'night', 'heat',
      'wind', 'rain', 'law', 'judge', 'jury', 'cell', 'key', 'lock', 'gun', 'shot', 'draw', 'aim', 'duel',
      'fast', 'quick', 'hand', 'eye', 'face', 'scar', 'gang', 'boss', 'thief', 'debt', 'deed', 'luck',
      'fate', 'fear', 'rage', 'calm', 'pride', 'glory',
    ],
    // Common western terms, cross-row movements
    MEDIUM: [
      'danger', 'desert', 'saddle', 'bullet', 'sheriff', 'trigger', 'barrel', 'shadow', 'canyon', 'outlaw',
      'cowboy', 'bandit', 'bounty', 'wanted', 'ransom', 'pistol', 'revolver', 'holster', 'rifle', 'shotgun',
      'hammer', 'cylinder', 'cartridge', 'gunslinger', 'deputy', 'marshal', 'ranger', 'tracker', 'drifter',
      'stranger', 'settler', 'pioneer', 'prospector', 'miner', 'nugget', 'dynamite', 'pickaxe', 'tunnel',
      'treasure', 'stallion', 'mustang', 'bronco', 'stirrup', 'bridle', 'harness', 'blacksmith', 'horseshoe',
      'stable', 'wagon', 'stagecoach', 'caravan', 'railroad', 'station', 'engine', 'telegraph', 'whistle',
      'steamer', 'saloon', 'whiskey', 'bartender', 'gambler', 'poker', 'dealer', 'bluff', 'wager', 'piano',
      'dancer', 'parlor', 'undertaker', 'preacher', 'church', 'steeple', 'coffin', 'graveyard', 'gallows',
      'prison', 'jailbreak', 'warrant', 'verdict', 'lawyer', 'witness', 'justice', 'rancher', 'cattle',
      'longhorn', 'buffalo', 'stampede', 'lariat', 'branding', 'prairie', 'plateau', 'gulch', 'ravine',
      'valley', 'sunset', 'sunrise', 'horizon', 'thunder', 'lightning', 'drought', 'mirage', 'scorpion',
      'rattler', 'coyote', 'vulture', 'cactus', 'sagebrush', 'campfire', 'canteen', 'lantern', 'blanket',
      'bandana', 'leather', 'poncho', 'spurs', 'ambush', 'robbery', 'holdup', 'getaway', 'pursuit',
      'showdown', 'revenge', 'honor', 'legend', 'fearless', 'rugged', 'silence', 'stamina', 'courage',
      'frontier', 'territory', 'homestead', 'windmill',
    ],
    // Complex hand alternation, low-frequency keys (Q, Z, X, J, K)
    HARD: [
      'quickdraw', 'jeopardize', 'blacksmith', 'tumbleweed', 'gravedigger', 'crossroads', 'backbreaker',
      'apocalypse', 'sharpshooter', 'desperado', 'buckskin', 'jackrabbit', 'rattlesnake', 'sarsaparilla',
      'whippoorwill', 'mockingbird', 'quicksand', 'quarrelsome', 'quicksilver', 'quartzite', 'unquenchable',
      'conquistador', 'expedition', 'explosive', 'extradition', 'exhausted', 'hexagonal', 'executioner',
      'examination', 'exquisite', 'vexatious', 'jurisdiction', 'injustice', 'hijacker', 'jubilant',
      'juxtapose', 'adjudicate', 'kerosene', 'knucklebone', 'kinfolk', 'skullduggery', 'bushwhacker',
      'horsewhip', 'buckwheat', 'buckboard', 'bookkeeper', 'blockade', 'zigzagging', 'blizzard', 'grizzled',
      'gunpowder', 'ammunition', 'marksmanship', 'counterfeit', 'moonshiner', 'racketeer', 'blackmailer',
      'embezzled', 'swashbuckling', 'hornswoggle', 'bamboozled', 'cattlemen', 'locomotive',
      'transcontinental', 'telegrapher', 'undertaking', 'wilderness', 'treacherous', 'thunderstorm',
      'thoroughbred', 'veterinarian', 'vigilante', 'vengeance', 'vulnerable', 'widowmaker', 'woodpecker',
      'wrangler', 'unforgiving', 'unflinching', 'unyielding', 'catastrophe', 'cantankerous', 'hullabaloo',
      'hydrophobia', 'rhythmically',
    ],
  },
};

/** Optional pack, mixed in when the player turns it on. No digits or symbols, so it types like the rest. */
const PROGRAMMING: Record<SupportedLanguage, WordDictionary> = {
  ES: {
    EASY: [
      'poo', 'sudo', 'clean', 'deploy', 'docker', 'git', 'commit', 'push', 'pull', 'merge', 'bash', 'linux',
      'nodo', 'clase', 'objeto', 'metodo', 'bucle', 'array', 'pila', 'cola', 'grafo', 'arbol', 'hash', 'cache',
      'bug', 'debug', 'log', 'test', 'build', 'token', 'json', 'html', 'css', 'react', 'redis', 'rust', 'java',
      'python', 'codigo', 'datos', 'tabla', 'query', 'rama', 'hilo', 'puerto', 'root', 'shell', 'vim', 'nube',
      'solid', 'regex', 'fork', 'null', 'byte',
    ],
    MEDIUM: [
      'variable', 'funcion', 'constante', 'booleano', 'servidor', 'cliente', 'backend', 'frontend',
      'framework', 'libreria', 'interfaz', 'herencia', 'abstracto', 'recursion', 'algoritmo', 'compilar',
      'depurar', 'refactor', 'pipeline', 'contenedor', 'kubernetes', 'terminal', 'consola', 'variables',
      'endpoint', 'middleware', 'postgres', 'mongodb', 'typescript', 'javascript', 'promesas', 'callback',
      'closure', 'iterador', 'puntero', 'parametro', 'argumento', 'excepcion', 'paquete', 'modulo',
      'monolito', 'sistema', 'binario', 'firewall', 'rollback', 'webhook', 'localhost', 'produccion',
    ],
    HARD: [
      'polimorfismo', 'encapsulamiento', 'abstraccion', 'microservicios', 'arquitectura', 'concurrencia',
      'asincronico', 'sincronizacion', 'serializacion', 'autenticacion', 'autorizacion', 'encriptacion',
      'virtualizacion', 'orquestacion', 'escalabilidad', 'mantenibilidad', 'refactorizacion', 'inmutabilidad',
      'idempotente', 'normalizacion', 'transaccional', 'desestructuracion', 'inyeccion', 'dependencias',
      'compilador', 'interprete', 'desbordamiento', 'segmentacion', 'criptografia', 'infraestructura',
      'observabilidad', 'retrocompatible', 'parametrizacion', 'metaprogramacion', 'multiplataforma',
      'balanceador', 'balanceo', 'despliegue', 'repositorio', 'versionamiento',
    ],
  },
  EN: {
    EASY: [
      'oop', 'sudo', 'clean', 'deploy', 'docker', 'git', 'commit', 'push', 'pull', 'merge', 'bash', 'linux',
      'node', 'class', 'object', 'method', 'loop', 'array', 'stack', 'queue', 'graph', 'tree', 'hash', 'cache',
      'bug', 'debug', 'log', 'test', 'build', 'token', 'json', 'html', 'css', 'react', 'redis', 'rust', 'java',
      'python', 'code', 'data', 'table', 'query', 'branch', 'thread', 'port', 'root', 'shell', 'vim', 'cloud',
      'solid', 'regex', 'fork', 'null', 'byte',
    ],
    MEDIUM: [
      'variable', 'function', 'constant', 'boolean', 'server', 'client', 'backend', 'frontend', 'framework',
      'library', 'interface', 'inherit', 'abstract', 'recursion', 'algorithm', 'compile', 'debugger',
      'refactor', 'pipeline', 'container', 'kubernetes', 'terminal', 'console', 'endpoint', 'middleware',
      'postgres', 'mongodb', 'typescript', 'javascript', 'promises', 'callback', 'closure', 'iterator',
      'pointer', 'parameter', 'argument', 'exception', 'package', 'module', 'monolith', 'overflow', 'binary',
      'firewall', 'rollback', 'webhook', 'localhost', 'production', 'database',
    ],
    HARD: [
      'polymorphism', 'encapsulation', 'abstraction', 'microservices', 'architecture', 'concurrency',
      'asynchronous', 'synchronization', 'serialization', 'authentication', 'authorization', 'encryption',
      'virtualization', 'orchestration', 'scalability', 'maintainability', 'refactoring', 'immutability',
      'idempotent', 'normalization', 'transactional', 'destructuring', 'dependencies', 'injection',
      'compiler', 'interpreter', 'stackoverflow', 'segmentation', 'cryptography', 'infrastructure',
      'observability', 'backwards', 'parameterized', 'metaprogramming', 'multithreading', 'loadbalancer',
      'deployment', 'repository', 'versioning', 'quicksort',
    ],
  },
};

/** The last words dealt, kept out of the draw so a match doesn't repeat itself. */
const recentWords: string[] = [];
const RECENT_LIMIT = 30;

export function getRandomWord(
  difficulty: DifficultyLevel,
  language: SupportedLanguage = 'ES',
  programming = false
): string {
  // a coin toss rather than one merged bank, or the bigger western one would drown the pack
  const source = programming && Math.random() < 0.5 ? PROGRAMMING : DICTIONARY;
  const bank = source[language][difficulty].filter((word) => !recentWords.includes(word));
  const word = bank[Math.floor(Math.random() * bank.length)];
  recentWords.push(word);
  if (recentWords.length > RECENT_LIMIT) recentWords.shift();
  return word.toUpperCase();
}

export function getDifficultyForRound(round: number): DifficultyLevel {
  if (round <= 2) return 'EASY';
  if (round <= 4) return 'MEDIUM';
  return 'HARD';
}

export function getWordForRound(round: number, language: SupportedLanguage = 'ES', programming = false): string {
  const difficulty = getDifficultyForRound(round);
  return getRandomWord(difficulty, language, programming);
}
