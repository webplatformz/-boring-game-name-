import type { Language } from '../i18n'

export interface UpdateItem {
  id: string
  date: string
  title: string
  body: string
}

interface UpdatesCopy {
  eyebrow: string
  title: string
  intro: string
  items: readonly UpdateItem[]
}

const STORAGE_KEY = 'bundeshaus-updates-read-v1'

const content: Record<Language, UpdatesCopy> = {
  en: {
    eyebrow: 'WHAT’S NEW',
    title: 'Updates',
    intro: 'Short notes about new features, improvements, and other news from Bundeshaus Pack.',
    items: [
      {
        id: '2026-09-09-vote-videos',
        date: '2026-09-09',
        title: 'Two vote explainer videos on Home',
        body: 'Official Federal Council videos for the 27 September 2026 votes — the Neutrality Initiative and the Food Sovereignty Initiative — are now on Home. Watch each one in full to earn 5 packs, once per video.',
      },
      {
        id: '2026-09-09-google-link',
        date: '2026-09-09',
        title: 'Link a Google account',
        body: 'Tap the cloud icon on Home to link a Google account and carry your packs, collection, and progress to any other browser or device. Linking only confirms it’s you — your name and photo are never stored.',
      },
      {
        id: '2026-09-09-account-save',
        date: '2026-09-09',
        title: 'Progress now saves to your account',
        body: 'Packs, your collection, achievements, and Debate results are now stored on your account instead of just this browser, created automatically the moment you arrive—no sign-in required.',
      },
      {
        id: '2026-08-29-campaign-mode',
        date: '2026-08-29',
        title: 'Campaign mode arrives',
        body: 'Take one card from a Common opponent all the way to Mythic. Bank your growing pack reward after a win or keep going—but one loss forfeits it. However the campaign ends, the card is exhausted until the next day.',
      },
      {
        id: '2026-08-28-updates',
        date: '2026-08-28',
        title: 'A home for project news',
        body: 'This updates page is now live. The yellow dot in the footer will let you know whenever another note has been posted.',
      },
    ],
  },
  de: {
    eyebrow: 'WAS IST NEU?',
    title: 'Neuigkeiten',
    intro: 'Kurze Meldungen zu neuen Funktionen, Verbesserungen und weiteren Neuigkeiten rund um Bundeshaus Pack.',
    items: [
      {
        id: '2026-09-09-vote-videos',
        date: '2026-09-09',
        title: 'Zwei Erklärvideos zu den Abstimmungen auf der Startseite',
        body: 'Offizielle Videos des Bundesrates zu den Abstimmungen vom 27. September 2026 – Neutralitätsinitiative und Ernährungsinitiative – sind jetzt auf der Startseite. Schau jedes Video vollständig an und erhalte pro Video 5 Packs.',
      },
      {
        id: '2026-09-09-google-link',
        date: '2026-09-09',
        title: 'Google-Konto verknüpfen',
        body: 'Tippe auf das Cloud-Symbol auf der Startseite, um ein Google-Konto zu verknüpfen und deine Packs, Sammlung und Fortschritte auf einen anderen Browser oder ein anderes Gerät zu übertragen. Die Verknüpfung bestätigt nur, dass du es bist – dein Name und Foto werden nicht gespeichert.',
      },
      {
        id: '2026-09-09-account-save',
        date: '2026-09-09',
        title: 'Dein Fortschritt wird jetzt im Konto gespeichert',
        body: 'Packs, deine Sammlung, Erfolge und Debattenergebnisse werden jetzt in deinem Konto gespeichert statt nur in diesem Browser – es wird automatisch und ohne Anmeldung erstellt, sobald du die App öffnest.',
      },
      {
        id: '2026-08-29-campaign-mode',
        date: '2026-08-29',
        title: 'Der Kampagnenmodus ist da',
        body: 'Führe eine Karte von einem gewöhnlichen Gegner bis zu Mythisch. Sichere nach einem Sieg deine wachsende Pack-Belohnung oder mache weiter – aber eine Niederlage kostet alles. Unabhängig vom Ausgang ist die Karte danach bis zum nächsten Tag erschöpft.',
      },
      {
        id: '2026-08-28-updates',
        date: '2026-08-28',
        title: 'Ein Ort für Projektneuigkeiten',
        body: 'Diese Neuigkeiten-Seite ist jetzt online. Der gelbe Punkt im Footer zeigt dir künftig, wenn eine weitere Meldung veröffentlicht wurde.',
      },
    ],
  },
  fr: {
    eyebrow: 'NOUVEAUTÉS',
    title: 'Actualités',
    intro: 'De brèves nouvelles sur les fonctionnalités, les améliorations et les autres actualités de Bundeshaus Pack.',
    items: [
      {
        id: '2026-09-09-vote-videos',
        date: '2026-09-09',
        title: 'Deux vidéos explicatives sur les votations sur l’accueil',
        body: 'Les vidéos officielles du Conseil fédéral pour les votations du 27 septembre 2026 — l’initiative sur la neutralité et l’initiative pour la souveraineté alimentaire — sont maintenant sur l’accueil. Regarde chaque vidéo en entier pour gagner 5 packs, une fois par vidéo.',
      },
      {
        id: '2026-09-09-google-link',
        date: '2026-09-09',
        title: 'Lier un compte Google',
        body: 'Touche l’icône nuage sur l’accueil pour lier un compte Google et transférer tes packs, ta collection et ta progression vers un autre navigateur ou appareil. La liaison confirme seulement ton identité — ton nom et ta photo ne sont jamais enregistrés.',
      },
      {
        id: '2026-09-09-account-save',
        date: '2026-09-09',
        title: 'Ta progression est désormais liée à ton compte',
        body: 'Packs, collection, succès et résultats de Débat sont désormais enregistrés dans ton compte plutôt que dans ce seul navigateur – il est créé automatiquement dès ton arrivée, sans connexion requise.',
      },
      {
        id: '2026-08-29-campaign-mode',
        date: '2026-08-29',
        title: 'Le mode Campagne est arrivé',
        body: 'Mène une carte d’un adversaire commun jusqu’au niveau mythique. Encaisse une récompense croissante après une victoire ou continue, mais une défaite fait tout perdre. Quelle que soit l’issue, la carte est ensuite épuisée jusqu’au lendemain.',
      },
      {
        id: '2026-08-28-updates',
        date: '2026-08-28',
        title: 'Un espace pour les actualités du projet',
        body: 'Cette page d’actualités est maintenant disponible. Le point jaune dans le pied de page t’indiquera lorsqu’une nouvelle note aura été publiée.',
      },
    ],
  },
  it: {
    eyebrow: 'NOVITÀ',
    title: 'Aggiornamenti',
    intro: 'Brevi notizie su nuove funzionalità, miglioramenti e altre novità di Bundeshaus Pack.',
    items: [
      {
        id: '2026-09-09-vote-videos',
        date: '2026-09-09',
        title: 'Due video esplicativi sulle votazioni nella Home',
        body: 'I video ufficiali del Consiglio federale per le votazioni del 27 settembre 2026 — l’iniziativa sulla neutralità e l’iniziativa per la sicurezza alimentare — sono ora nella Home. Guarda ogni video per intero per ottenere 5 pack, una volta per video.',
      },
      {
        id: '2026-09-09-google-link',
        date: '2026-09-09',
        title: 'Collega un account Google',
        body: 'Tocca l’icona della nuvola nella Home per collegare un account Google e portare i tuoi pack, la collezione e i progressi su un altro browser o dispositivo. Il collegamento conferma solo che sei tu — il tuo nome e la tua foto non vengono mai salvati.',
      },
      {
        id: '2026-09-09-account-save',
        date: '2026-09-09',
        title: 'I tuoi progressi sono ora salvati nel tuo account',
        body: 'Pack, collezione, obiettivi e risultati dei Dibattiti sono ora salvati nel tuo account invece che solo in questo browser: viene creato automaticamente non appena arrivi, senza bisogno di accesso.',
      },
      {
        id: '2026-08-29-campaign-mode',
        date: '2026-08-29',
        title: 'Arriva la modalità Campagna',
        body: 'Porta una carta da un avversario comune fino al livello mitico. Incassa la ricompensa crescente dopo una vittoria o continua, ma una sconfitta fa perdere tutto. Qualunque sia l’esito, la carta resta poi esaurita fino al giorno successivo.',
      },
      {
        id: '2026-08-28-updates',
        date: '2026-08-28',
        title: 'Uno spazio per le novità del progetto',
        body: 'Questa pagina degli aggiornamenti è ora disponibile. Il punto giallo nel piè di pagina ti segnalerà quando verrà pubblicata un’altra nota.',
      },
    ],
  },
  rm: {
    eyebrow: 'TGE DATTI DA NOV?',
    title: 'Novitads',
    intro: 'Curtas infurmaziuns davart novas funcziuns, meglieraziuns ed autras novitads da Bundeshaus Pack.',
    items: [
      {
        id: '2026-09-09-vote-videos',
        date: '2026-09-09',
        title: 'Dus videos explicativs davart las votaziuns sin la Home',
        body: 'Ils videos uffizials dal Cussegl federal per las votaziuns dals 27 da settember 2026 – l’iniziativa da neutralitad e l’iniziativa per la segirezza da victualias – èn ussa sin la Home. Guarda mintga video cumplettamain per survegnir 5 packs, ina giada per video.',
      },
      {
        id: '2026-09-09-google-link',
        date: '2026-09-09',
        title: 'Colliar in account Google',
        body: 'Tutga sin l’icona da nivel sin la Home per colliar in account Google e transferir tes packs, tia collecziun e tes progress en in auter browser u apparat. La colliaziun conferma mo tia identitad – tes num e tia foto na vegnan mai memorisads.',
      },
      {
        id: '2026-09-09-account-save',
        date: '2026-09-09',
        title: 'Tia collecziun vegn ussa memorisada en in account',
        body: 'Pack, collecziun, success e resultats da Debatta vegnan ussa memorisads en tes account empè che mo en quest browser – el vegn creà automaticamain uschespert che ti arrivas, senza annunzia.',
      },
      {
        id: '2026-08-29-campaign-mode',
        date: '2026-08-29',
        title: 'Il modus da campagna è qua',
        body: 'Maina ina carta d’in adversari cumin fin al nivel mitic. Segirescha la recompensa creschenta suenter ina victoria u cuntinuescha, ma ina terrada fa perder tut. Independentamain da la fin è la carta silsuenter exausta fin l’auter di.',
      },
      {
        id: '2026-08-28-updates',
        date: '2026-08-28',
        title: 'In lieu per novitads dal project',
        body: 'Questa pagina da novitads è ussa online. Il punct mellen en il pe da pagina ta mussa en l’avegnir, cura ch’ina nova infurmaziun è vegnida publitgada.',
      },
    ],
  },
}

export const LATEST_UPDATE_ID = content.en.items[0].id

export function updatesContent(language: Language): UpdatesCopy {
  return content[language]
}

export function hasUnreadUpdates(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== LATEST_UPDATE_ID
  } catch {
    return true
  }
}

export function markUpdatesRead(): void {
  try {
    localStorage.setItem(STORAGE_KEY, LATEST_UPDATE_ID)
  } catch {
    /* Keep the indicator when storage is unavailable. */
  }
}
