/**
 * What the posts without a picture say, in Spanish: game/content.ts, list by list. The same number of captions, templates and
 * words (and of {slots} in a template) as in English, so a seed gives the same feed in both languages. Every word in a list has the same gender.
 */
import type { TypeId } from '../../game/types';

export const TYPES_ES: Record<TypeId, { captions: string[]; templates: string[]; words: Record<string, string[]> }> = {
  pets: {
    captions: ['si cabe, se sienta', 'modo barra de pan activado', 'POV: le has dicho «no» a un gato', 'otra vez lo he pillado haciendo la declaración'],
    templates: ['mi {pet} {did} a las 3 a. m.', '{pet} contra {object}: asalto {n}', 'POV: tu {pet} oye {sound}', 'día {n}: mi {pet} {did}', 'puntúa {thing} de mi {pet} del 1 al 10'],
    words: {
      pet: ['gato', 'perro', 'hámster', 'conejo', 'loro', 'corgi', 'gatito'],
      did: ['tiró un vaso', 'me juzgó en silencio', 'aprendió a abrir la nevera', 'le gritó a la nada', 'robó un sándwich entero'],
      object: ['el pepino', 'la aspiradora', 'el espejo', 'la caja de cartón', 'el láser'],
      sound: ['la bolsa de chuches', 'el timbre', 'el abrelatas', 'la palabra «calle»'],
      thing: ['la mirada', 'las carreras', 'la postura al dormir', 'las almohadillas'],
    },
  },
  food: {
    captions: ['el queso fundido que no sabías que necesitabas', 'el ramen de medianoche sabe distinto'],
    templates: ['puntuando cada {dish} de la ciudad: n.º {n}', '{dish} de {n} capas porque sí', 'POV: {dish} de la abuela {place}', 'cómo cruje este {dish} 😮‍💨', 'he probado el {dish} viral para que tú no tengas que hacerlo'],
    words: {
      dish: ['cruasán', 'canelón', 'ramen', 'taco', 'pastel de queso', 'dumpling', 'bocata', 'arroz al horno'],
      place: ['a medianoche', 'en domingo', 'en la playa', 'en Navidad'],
    },
  },
  travel: {
    captions: ['dejé el trabajo para vivir en una furgo, preguntadme', 'maleta de 3 meses en una sola mochila'],
    templates: ['{spot} que nadie conoce ({n} M de visitas)', 'amanecer a {n}000 m: merece la pena', 'este {stay} tiene {feature}', '{n} días en {country} por menos de {n}00 €'],
    words: {
      spot: ['la playa', 'la cascada', 'la cafetería', 'la laguna', 'la azotea'],
      stay: ['hotel', 'bungaló', 'hostal', 'refugio'],
      feature: ['un tobogán a la piscina', 'el suelo de cristal', 'un gato de conserje', 'aguas termales'],
      country: ['Japón', 'Portugal', 'Islandia', 'México', 'Noruega', 'Italia'],
    },
  },
  ads: {
    captions: ['¡¡Aprende a programar en 7 días!!', '-90 % (acaba en 00:59)'],
    templates: ['Este {product} te va a arreglar la vida', 'No te vas a creer lo que hace este {product}'],
    words: { product: ['colchón', 'cacharro', 'sérum', 'filtro de luz azul', 'cojín inteligente', 'curso'] },
  },
  fitness: {
    captions: ['club de las 5 a. m. ¿cuál es tu excusa?', 'a por el récord: espera al final', '¿día de pierna? no me suena', 'día de descanso, pero con cardio'],
    templates: ['día {n} de {challenge} 💪', 'mi récord en {lift} ha subido {n} kg', 'POV: llevas saltándote {day} {n} semanas', '{n} minutos de {workout} que puedes hacer en la cama', 'un gymbro le pone a {thing} un {n}/10', 'mi crush del gym me vio {fail}'],
    words: {
      challenge: ['75 hard', 'correr cada mañana', 'cero azúcar', 'duchas frías', 'flexiones antes de dormir'],
      lift: ['peso muerto', 'sentadilla', 'banca', 'dominadas'],
      day: ['la pierna', 'el cardio', 'los estiramientos', 'el gym'],
      workout: ['abdominales', 'HIIT', 'yoga', 'movilidad'],
      thing: ['mi técnica', 'mi preentreno', 'mis tuppers', 'mi outfit'],
      fail: ['tirar la barra', 'caerme de la cinta', 'gruñir demasiado alto'],
    },
  },
};
