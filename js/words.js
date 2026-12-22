// Listening test. Each group has words that differ in one sound, the kind that
// echo hides. audio/words-xx.wav holds one sentence per word, SLOT seconds each,
// in the order of "targets": the first two words of every group.
export const SLOT = 2.5;
export const WORDS = {
  es: [["pato", "gato", "dato", "rato"], ["masa", "casa", "tasa", "pasa"], ["peso", "beso", "queso", "hueso"],
    ["boca", "roca", "foca", "toca"], ["mano", "sano", "vano", "cano"], ["mesa", "pesa", "besa", "presa"],
    ["copa", "ropa", "sopa", "tropa"], ["cuna", "luna", "duna", "tuna"]],
  en: [["cat", "bat", "hat", "rat"], ["pin", "bin", "fin", "tin"], ["seat", "beat", "heat", "meat"],
    ["cold", "gold", "fold", "hold"], ["bed", "red", "head", "led"], ["pay", "day", "say", "way"],
    ["ten", "pen", "hen", "men"], ["ship", "chip", "lip", "tip"]],
};
export const targets = (lang) => WORDS[lang].flatMap((g) => [g[0], g[1]]);
