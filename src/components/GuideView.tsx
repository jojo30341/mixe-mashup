export function GuideView() {
  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-6">
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="text-[24px] font-bold text-white tracking-tight">
            Guide du mixage harmonique &amp; moteur open source
          </h1>
          <p className="mt-1.5 text-[14px] text-[#A2ABB8] leading-relaxed">
            HarmoKey Studio réunit les algorithmes DSP open source d’analyse musicale directement dans votre navigateur, sans serveur externe ni transfert de vos fichiers audio.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="studio-panel-surface rounded-lg p-5 space-y-2">
            <h2 className="text-[15px] font-semibold text-white">Règles de la Roue Camelot</h2>
            <p className="text-[13px] text-[#B8C0CC] leading-relaxed">
              Chaque tonalité reçoit un code composé d’un chiffre (1 à 12) et d’une lettre (A = mineur, B = majeur). Pour une transition fluide sans dissonance :
            </p>
            <ul className="text-[12.5px] text-[#D0D6E0] space-y-1.5 pt-1">
              <li><strong className="text-white">Même code (=) :</strong> Harmonie parfaite (ex. 6A → 6A).</li>
              <li><strong className="text-white">±1 sur le chiffre :</strong> Transition douce et naturelle (ex. 6A → 5A ou 7A).</li>
              <li><strong className="text-white">Même chiffre A ↔ B :</strong> Passage relatif mineur/majeur (ex. 6A → 6B).</li>
              <li><strong className="text-white">+2 sur le chiffre :</strong> Boost d’énergie immédiat pour relancer la piste.</li>
            </ul>
          </div>

          <div className="studio-panel-surface rounded-lg p-5 space-y-2">
            <h2 className="text-[15px] font-semibold text-white">Algorithmes DSP embarqués</h2>
            <ul className="text-[12.5px] text-[#B8C0CC] space-y-2 leading-relaxed">
              <li>
                <strong className="text-white">Détection de tonalité (Krumhansl-Schmuckler) :</strong> FFT Radix-2 et chromagramme 12 demi-tons corrélé aux profils tonaux majeurs et mineurs (méthode KeyFinder).
              </li>
              <li>
                <strong className="text-white">Détection BPM (Autocorrélation) :</strong> Enveloppe RMS 100 Hz, flux d’attaques rectifié et autocorrélation pondérée entre 85 et 170 BPM.
              </li>
              <li>
                <strong className="text-white">Énergie &amp; Points Cue :</strong> Segmentation RMS par phrases pour calculer le niveau d’énergie (1 à 10) et placer les cues alignés sur les mesures.
              </li>
              <li>
                <strong className="text-white">Stems temps réel :</strong> Bus indépendants Voix, Mélodie, Basse, Batterie sur les pistes de démonstration et filtre 4 bandes Biquad sur vos fichiers importés.
              </li>
            </ul>
          </div>

          <div className="studio-panel-surface rounded-lg p-5 space-y-2">
            <h2 className="text-[15px] font-semibold text-white">Mode Mashup vs DJ Mix</h2>
            <p className="text-[13px] text-[#B8C0CC] leading-relaxed">
              En mode <strong className="text-white">Mashup</strong>, le bouton central synchronise les deux platines, conserve la rythmique (Basse + Batterie) de la Platine A et superpose la voix et la mélodie de la Platine B. En mode <strong className="text-white">DJ Mix</strong>, une transition automatique fait glisser le crossfader en douceur de A vers B.
            </p>
          </div>

          <div className="studio-panel-surface rounded-lg p-5 space-y-2">
            <h2 className="text-[15px] font-semibold text-white">Raccourcis clavier</h2>
            <div className="grid grid-cols-2 gap-y-2 gap-x-4 text-[12.5px] pt-1">
              <div className="flex items-center justify-between">
                <span className="text-[#AEB6C2]">Lire / Pause A</span>
                <kbd className="px-2 py-0.5 rounded bg-[#262B34] border border-[#38404E] font-mono text-[11px] text-white">A</kbd>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#AEB6C2]">Lire / Pause B</span>
                <kbd className="px-2 py-0.5 rounded bg-[#262B34] border border-[#38404E] font-mono text-[11px] text-white">B</kbd>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#AEB6C2]">Lecture globale</span>
                <kbd className="px-2 py-0.5 rounded bg-[#262B34] border border-[#38404E] font-mono text-[11px] text-white">Espace</kbd>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#AEB6C2]">Sauter aux Cues A</span>
                <kbd className="px-2 py-0.5 rounded bg-[#262B34] border border-[#38404E] font-mono text-[11px] text-white">1 – 8</kbd>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
