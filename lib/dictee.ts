/* Dictée vocale : remise en forme du texte reconnu AVANT l'analyse de la saisie rapide.

   La reconnaissance vocale du navigateur (Chrome, Safari…) rend une phrase écrite
   « comme on parle » : « réviser maths demain à 14 heures pendant 1 heure ». Or
   l'analyse de lib/saisie-rapide.ts lit « 14 heures » comme une DURÉE de 14 h (c'est
   la bonne lecture quand on TAPE « 2 heures »). On réécrit donc les heures de la
   journée dans la forme tapée habituelle (« 14h », « 9h30 ») ; tout le reste est
   laissé tel quel, et l'analyse habituelle s'en charge ensuite.

   Quand « N heures » est-il une HEURE de la journée (et pas une durée) ?
   - s'il est précédé de « à », « vers », « de », « dès », « jusqu'à »
     (« à 14 heures », « de 14 heures à 16 heures ») ;
   - ou si N vaut 7 à 23 sans « pendant / durant / pour / en » devant
     (« réunion demain 14 heures » : personne ne prévoit une tâche de 14 h).
   Sinon on n'y touche pas : « sport 2 heures » reste une durée de 2 h.

   Fonction PURE, sans import : testée par tests/dictee.test.ts (npm test).          */

const MOTS: Record<string, number> = {
  une: 1, un: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9,
  dix: 10, onze: 11, douze: 12, treize: 13, quatorze: 14, quinze: 15, seize: 16,
  "dix-sept": 17, "dix-huit": 18, "dix-neuf": 19, vingt: 20, "vingt et une": 21, "vingt-deux": 22, "vingt-trois": 23,
};
// Minutes dites en lettres (« 17 heures trente »).
const MINUTES: Record<string, number> = {
  cinq: 5, dix: 10, quinze: 15, vingt: 20, "vingt-cinq": 25, trente: 30, "trente-cinq": 35,
  quarante: 40, "quarante-cinq": 45, cinquante: 50, "cinquante-cinq": 55,
};
const MOTS_MINUTES = Object.keys(MINUTES).sort((a, b) => b.length - a.length).join("|");
const NOMBRE = `(\\d{1,2}|${Object.keys(MOTS).sort((a, b) => b.length - a.length).join("|")})`;
const valeur = (t: string) => MOTS[t.toLowerCase()] ?? Number(t);
const deux = (n: number) => String(n).padStart(2, "0");

export function normaliserDictee(brut: string): string {
  let t = ` ${brut.replace(/\s+/g, " ").trim()} `;

  // « à midi » → « à 12h » (« demain midi » est déjà compris comme une date).
  t = t.replace(/(\s(?:à|a|vers|dès|des|jusqu'à|jusqu’à)\s+)midi(?:\s+et\s+demi)?(?=[\s,.;!?])/gi,
    (m, avant: string) => `${avant}12h${/demi/i.test(m) ? "30" : ""}`);

  // « 14 heures 30 », « 14 h 30 », « 9 heures et demie », « 10 heures et quart »,
  // « 11 heures moins le quart », « 14 heures », « 14 h ».
  const motif = new RegExp(
    `(\\s(?:(à|a|vers|dès|des|de|jusqu'à|jusqu’à|pendant|durant|pour|en)\\s+)?)${NOMBRE}\\s*(?:heures?|h)` +
    `(?:\\s+(et\\s+demie?|et\\s+quart|moins\\s+le\\s+quart|moins\\s+(?:\\d{1,2})|${MOTS_MINUTES}|[0-5]?\\d(?!\\s*(?:h|heures?)(?=[\\s,.;!?])))(?:\\s*min(?:utes?)?)?)?(?=[\\s,.;!?])`,
    "gi");
  t = t.replace(motif, (m, avant: string, prep: string | undefined, n: string, suite: string | undefined) => {
    const h = valeur(n);
    const p = (prep ?? "").toLowerCase();
    if (!Number.isFinite(h) || h > 23) return m;
    const duree = ["pendant", "durant", "pour", "en"].includes(p);
    const heureDuJour = !duree && (p !== "" || (h >= 7 && h <= 23));
    if (!heureDuJour) return m; // une durée : l'analyse habituelle s'en charge
    let heure = h, minutes = 0;
    const s = (suite ?? "").toLowerCase().replace(/\s+/g, " ");
    if (/^et demie?$/.test(s)) minutes = 30;
    else if (s === "et quart") minutes = 15;
    else if (s === "moins le quart") { heure = h - 1; minutes = 45; }
    else if (s.startsWith("moins ")) { heure = h - 1; minutes = 60 - Number(s.slice(6)); }
    else if (s) minutes = MINUTES[s] ?? Number(s);
    if (heure < 0 || minutes < 0 || minutes > 59) return m;
    return `${avant}${heure}h${minutes ? deux(minutes) : ""}`;
  });

  // Ponctuation ajoutée par la dictée en fin de phrase (« Acheter du pain. »).
  t = t.trim().replace(/[.。]+$/, "").trim();
  return t;
}
