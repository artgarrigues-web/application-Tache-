/* Tests de la remise en forme de la dictée vocale (lib/dictee.ts). Lancer : npm test */

import { test } from "node:test";
import assert from "node:assert/strict";
import { normaliserDictee } from "../lib/dictee.ts";
import { analyserSaisie } from "../lib/saisie-rapide.ts";

const mercredi = new Date(2026, 10, 25); // mercredi 25 novembre 2026
const n = normaliserDictee;
// La chaîne complète : ce que la dictée rend → ce que l'app comprend.
const compris = (dit: string) => {
  const a = analyserSaisie(n(dit), mercredi);
  return { titre: a.titre, date: a.date, heure: a.heure, duree: a.dureeMinutes };
};

test("heure de la journée après « à », « vers », « de »", () => {
  assert.equal(n("réviser maths demain à 14 heures"), "réviser maths demain à 14h");
  assert.equal(n("dentiste vers 9 h 30"), "dentiste vers 9h30");
  assert.equal(n("cours de 14 heures à 16 heures"), "cours de 14h à 16h");
  assert.equal(n("appel à 2 heures"), "appel à 2h");
});

test("demie, quart, moins le quart, midi", () => {
  assert.equal(n("rdv à 9 heures et demie"), "rdv à 9h30");
  assert.equal(n("rdv à 10 heures et quart"), "rdv à 10h15");
  assert.equal(n("rdv à 11 heures moins le quart"), "rdv à 10h45");
  assert.equal(n("déjeuner avec Paul à midi"), "déjeuner avec Paul à 12h");
});

test("heure en toutes lettres", () => {
  assert.equal(n("sport à huit heures"), "sport à 8h");
  assert.equal(n("sport à dix-sept heures trente"), "sport à 17h30");
  assert.equal(n("bus à 8 heures quarante-cinq"), "bus à 8h45");
});

test("sans préposition : ≥ 7 = heure, < 7 = durée", () => {
  assert.equal(n("réunion demain 14 heures"), "réunion demain 14h");
  assert.equal(n("sport 2 heures"), "sport 2 heures");
  assert.equal(n("lire pendant 1 heure"), "lire pendant 1 heure");
  assert.equal(n("projet pendant 8 heures"), "projet pendant 8 heures");
});

test("heure suivie d'une durée", () => {
  assert.equal(n("réunion à 14 heures 1 heure"), "réunion à 14h 1 heure");
});

test("point final retiré, espaces nettoyés", () => {
  assert.equal(n("  Acheter du pain.  "), "Acheter du pain");
});

test("chaîne complète dictée → tâche", () => {
  assert.deepEqual(compris("réviser maths demain à 14 heures pendant 1 heure"),
    { titre: "réviser maths", date: "2026-11-26", heure: "14:00", duree: 60 });
  assert.deepEqual(compris("Cours de 14 heures à 16 heures 30 vendredi"),
    { titre: "Cours", date: "2026-11-27", heure: "14:00", duree: 150 });
  assert.deepEqual(compris("Appeler le médecin demain à 9 h 30."),
    { titre: "Appeler le médecin", date: "2026-11-26", heure: "09:30", duree: null });
  assert.deepEqual(compris("sport 45 minutes ce soir"),
    { titre: "sport", date: "2026-11-25", heure: "", duree: 45 });
});
