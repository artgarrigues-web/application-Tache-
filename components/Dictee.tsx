"use client";

/* Dictée vocale pour la saisie rapide : un bouton micro, on parle, la phrase apparaît
   dans le champ et les pastilles (date, heure, durée…) se mettent à jour pendant qu'on
   parle. RIEN n'est créé sans appuyer sur « Ajouter » : on garde la même étape de
   vérification que pour une phrase tapée.

   Technique : la reconnaissance vocale DU NAVIGATEUR (Web Speech API,
   SpeechRecognition / webkitSpeechRecognition). Gratuite, sans clé ni serveur à nous.
   - Chrome (ordinateur, Android) : l'audio est transcrit par les serveurs de Google
     → il faut Internet.
   - Safari (Mac, iPhone, iPad) : transcrit par Apple (dictée/Siri doivent être activés).
   - Firefox : pas de reconnaissance vocale → message qui propose le micro du clavier.
   Le texte reconnu passe par normaliserDictee() (lib/dictee.ts) : « à 14 heures »
   devient « à 14h », la forme que l'analyse de la saisie rapide comprend.          */

import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, Square } from "lucide-react";
import { normaliserDictee } from "@/lib/dictee";

/* Les types de la Web Speech API ne sont pas (tous) dans TypeScript : version minimale. */
interface ResultatsReco { length: number; [i: number]: { isFinal: boolean; 0: { transcript: string } } }
interface Reconnaissance {
  lang: string; interimResults: boolean; continuous: boolean; maxAlternatives: number;
  onresult: ((e: { results: ResultatsReco }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void; stop(): void; abort(): void;
}
type ConstructeurReco = new () => Reconnaissance;

function constructeur(): ConstructeurReco | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: ConstructeurReco; webkitSpeechRecognition?: ConstructeurReco };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/* Messages d'erreur du navigateur → phrase claire (codes de la spécification). */
function expliquer(code: string): string {
  switch (code) {
    case "not-allowed":
      return "Le micro est bloqué pour ce site. Autorise-le (icône à gauche de l'adresse, ou Réglages > Safari > Micro sur iPhone), puis réessaie.";
    case "service-not-allowed":
      return "La dictée n'est pas disponible ici. Sur iPhone : active Siri et la Dictée (Réglages), ou ouvre l'app dans Safari plutôt que depuis l'écran d'accueil.";
    case "audio-capture":
      return "Aucun micro trouvé sur cet appareil.";
    case "network":
      return "La dictée a besoin d'Internet (la voix est transcrite en ligne). Tape la tâche, ou réessaie une fois connecté.";
    case "no-speech":
      return "Je n'ai rien entendu. Appuie sur le micro et parle juste après.";
    case "language-not-supported":
      return "Le français n'est pas disponible pour la dictée sur ce navigateur.";
    default:
      return "La dictée s'est arrêtée. Réessaie, ou tape la tâche.";
  }
}

const NON_COMPATIBLE =
  "Ce navigateur ne propose pas la dictée (c'est le cas de Firefox). Utilise Chrome ou Safari, ou la touche micro du clavier de ton téléphone.";
const DUREE_MAX = 20_000; // sécurité : on coupe après 20 s (Safari ne s'arrête pas toujours seul)

/* texte : contenu actuel du champ (la dictée s'ajoute après) ; changer : met à jour le champ. */
export function useDictee(texte: string, changer: (t: string) => void) {
  const [ecoute, setEcoute] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [compatible, setCompatible] = useState<boolean | null>(null); // null = pas encore vérifié (rendu serveur)
  const reco = useRef<Reconnaissance | null>(null);
  const minuteur = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => { setCompatible(constructeur() !== null); }, []);
  useEffect(() => () => { reco.current?.abort(); if (minuteur.current) clearTimeout(minuteur.current); }, []);

  const arreter = useCallback(() => { reco.current?.stop(); }, []);

  const demarrer = useCallback(() => {
    const C = constructeur();
    if (!C) { setMessage(NON_COMPATIBLE); return; }
    const r = new C();
    r.lang = "fr-FR";
    r.interimResults = true; // le texte s'affiche PENDANT qu'on parle
    r.continuous = false;    // une phrase = une tâche : s'arrête au premier silence
    r.maxAlternatives = 1;
    const avant = texte.trim() ? `${texte.trim()} ` : ""; // on complète ce qui était déjà tapé
    let entendu = "", erreur = false;
    r.onresult = (e) => {
      entendu = "";
      for (let i = 0; i < e.results.length; i++) entendu += e.results[i][0].transcript;
      changer(avant + normaliserDictee(entendu));
    };
    r.onerror = (e) => {
      erreur = true;
      if (e.error !== "aborted") setMessage(expliquer(e.error));
    };
    r.onend = () => {
      if (minuteur.current) clearTimeout(minuteur.current);
      reco.current = null;
      setEcoute(false);
      if (!erreur && !entendu.trim()) setMessage(expliquer("no-speech"));
      else if (!erreur) setMessage(null);
    };
    try {
      r.start();
    } catch {
      setMessage(expliquer("")); return;
    }
    reco.current = r;
    setEcoute(true);
    setMessage(null);
    minuteur.current = setTimeout(() => r.stop(), DUREE_MAX);
  }, [texte, changer]);

  return { ecoute, message, compatible, basculer: ecoute ? arreter : demarrer, effacerMessage: () => setMessage(null) };
}
export type EtatDictee = ReturnType<typeof useDictee>;

/* Le bouton micro (rond, à côté du champ). */
export function BoutonMicro({ d }: { d: EtatDictee }) {
  if (d.compatible === null) return null;
  return (
    <button type="button" className={`btn btn-micro${d.ecoute ? " ecoute" : ""}${d.compatible ? "" : " indisponible"}`}
      onClick={d.basculer} aria-pressed={d.ecoute}
      aria-label={d.ecoute ? "Arrêter la dictée" : "Dicter la tâche au micro"}
      title={d.ecoute ? "Arrêter la dictée" : d.compatible ? "Dicter la tâche (micro)" : "Dictée non disponible sur ce navigateur"}>
      {d.ecoute ? <Square aria-hidden="true" /> : <Mic aria-hidden="true" />}
    </button>
  );
}

/* Ligne d'état : « Je t'écoute… » ou l'explication d'une erreur. */
export function EtatDicteeLigne({ d }: { d: EtatDictee }) {
  if (d.ecoute) {
    return (
      <p className="etat-dictee ecoute" role="status">
        <span className="onde" aria-hidden="true"><i /><i /><i /></span>
        Je t&apos;écoute… ex. <em>« Réviser maths demain à 14 heures pendant 1 heure »</em>
      </p>
    );
  }
  if (!d.message) return null;
  return (
    <p className="etat-dictee erreur" role="alert">
      {d.message}
      <button type="button" className="lien" onClick={d.effacerMessage}>OK</button>
    </p>
  );
}
