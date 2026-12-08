import type { Dict } from "./index.js";

/** 法语界面文案。键和函数签名对齐 zh-CN 基准，由类型检查保证齐全。 */
export const fr: Dict = {
  board: {
    eyebrow: "Tableau de choix",
    defaultTitle: "Les choix de ce tour",
    progress: (total, done) => `${done} sur ${total} répondu(s)`,
    cleared: "Effacé. Recommencez à la première question.",
    replyHelp: "Texte envoyé à la conversation",
  },
  answer: {
    ask: "J'ai une question",
    verify: "À vérifier",
    deferred: "Laisser en suspens",
    custom: "Rien ne convient, j'écris la mienne",
    customHead: "Rien ne convient",
    customTail: ", j'écris la mienne",
    confirmClear: "Confirmer l'effacement",
    adoptRest: "Adopter tout le reste",
    supplement: "À ajouter pour ce tour",
    skip: "N'envoyer que la note, laisser ce tour sans réponse",
    tags: "Étiquettes",
    customTags: "Étiquettes personnalisées",
    autoAdopt: "Adopter les suggestions et envoyer automatiquement",
  },
  card: {
    pickSingle: "Choix unique",
    pickMultiple: "Choix multiple",
    need: "Cette question n'est pas entièrement répondue.",
    noteTitle: "Ajouter une raison",
    notePlaceholder: "Facultatif.",
    suggestLabel: "Suggéré ",
    adoptNames: (numbers) => numbers.map((n) => `option ${n}`).join(", "),
    adoptTitle: (names) => `Sélectionner la suggestion : ${names}`,
    adoptAria: (names) => `Adopter la suggestion : ${names}`,
    askTitle: "Votre question",
    askPlaceholder: "Écrivez ce que vous voulez d'abord éclaircir.",
    verifyTitle: "Quoi vérifier",
    verifyPlaceholder: "Facultatif.",
    customTitle: "Votre décision",
    customPlaceholder: "Écrivez votre décision avec vos propres mots.",
  },
  deferRest: {
    label: (deferred) => `Mettre le reste sur « ${deferred} »`,
    thisQuestion: "cette question",
    hint: "À utiliser quand l'orientation générale est mauvaise : laissez les questions suivantes sans réponse et renvoyez-les pour refonte. Les réponses déjà données y seront effacées, d'où une deuxième confirmation.",
    armStatus: (losing, seconds, confirmClear, rest) =>
      `${losing} a déjà des réponses qui seront effacées. Cliquez à nouveau sur « ${confirmClear} » dans les ${seconds} s pour mettre ${rest} en suspens.`,
    appliedStatus: (rest, questionId) =>
      `${rest} mis en suspens. Expliquez dans ${questionId} pourquoi l'orientation était mauvaise, puis envoyez.`,
  },
  footer: {
    submit: "Envoyer et continuer",
    revise: "Modifier encore",
    copy: "Copier la réponse",
  },
  extra: {
    supplementPlaceholder: "Quelque chose sans lien avec une question précise mais à joindre ce tour.",
    supplementHelp: "Les raisons vont sous chaque question. Ici, seulement les notes qui valent pour tout le tour.",
  },
  gap: {
    skip: (supplement) => `Pour n'envoyer qu'une note, écrivez d'abord quelque chose dans « ${supplement} ».`,
    custom: (questionId, custom) => `${questionId} a choisi « ${custom} » mais aucune décision n'est encore écrite.`,
    ask: (questionId, ask) => `${questionId} a coché « ${ask} » mais aucune question n'est encore écrite.`,
    answer: (questionId) => `Encore sans réponse : ${questionId}. Choisissez une option, ou changez de mode de réponse.`,
  },
  restart: {
    label: "Recommencer",
    title: "Effacer toutes les réponses de ce tableau et revenir à la première question",
  },
  jump: {
    topLabel: "Retour en haut, première question",
    next: (after) => `Question suivante, ${after} après`,
    navAria: "Aller à",
  },
  settings: {
    panelLabel: "Paramètres",
    keyNote: "Après avoir sélectionné une question, appuyez sur les touches 1 à 6 pour choisir une option.",
    languageLabel: "Langue de l'interface",
    followSystem: (name) => `Suivre le système (${name})`,
    autoScroll: "Défiler vers la question suivante après un choix unique",
    enterAdvance: "Appuyer sur Entrée dans un champ passe au champ suivant",
    enterAdvanceHelp:
      "Entrée dans le dernier champ envoie ; Ctrl+Entrée insère un saut de ligne. Désactivé, Entrée insère un saut de ligne comme d'habitude.",
    mirrorRight: "Mode aligné à droite",
    mirrorRightHelp: "Les boutons de mode de réponse, la ligne d'étiquettes et les boutons du bas s'alignent à droite.",
    markLastTouch: "Marquer le dernier endroit choisi ou modifié",
    markLastTouchHelp: "Le dernier bouton, option ou champ touché reçoit un contour bleu clair.",
    writeRecords: "Écrire les réponses dans le journal de décisions après l'envoi",
    writeRecordsHelp:
      "Ajoute les questions de ce tour, vos réponses et vos raisons à docs/decisions dans l'espace de travail actuel ; les questions marquées « à vérifier » vont aussi dans une liste de vérification séparée. Désactivé, rien n'est écrit et le modèle n'écrit rien non plus.",
    autoAdoptHelp:
      "Option dangereuse : à l'ouverture du tableau, sélectionne toutes les suggestions et les envoie au modèle sans votre relecture. À n'utiliser que pour des tâches très simples, ou quand vous ne voulez plus répondre. Prend effet dès le tableau suivant, et aux tours suivants aussi, jusqu'à atteindre le nombre d'envois automatiques consécutifs ci-dessous, où elle se désactive ; si certaines questions n'ont pas de suggestion, seules celles qui en ont sont sélectionnées et le reste vous attend.",
  },
  tagEditor: {
    help: (tags, maxTags, maxLength) =>
      `Chaque question reçoit une ligne « ${tags} » supplémentaire sous les boutons de réponse. Les étiquettes choisies vont dans la réponse et le journal de décisions, p. ex. #important ; le modèle les prend comme votre position sur la question, sans changer votre choix. Jusqu'à ${maxTags}, chacune de ${maxLength} caractères au plus, sans espace ni #.`,
    addButton: "Ajouter",
    namePlaceholder: "Nouvelle étiquette, p. ex. important",
    nameAria: "Nouvelle étiquette",
    removeTag: (tag) => `Supprimer l'étiquette « ${tag} »`,
    notices: {
      empty: "Écrivez d'abord un nom d'étiquette.",
      tooMany: (maxTags) => `${maxTags} étiquettes au maximum. Supprimez-en une avant d'en ajouter.`,
      tooLong: (maxLength) => `Une étiquette fait au plus ${maxLength} caractères.`,
      badChars: "Les étiquettes ne peuvent pas contenir d'espace ni de #.",
      duplicate: (tag) => `« ${tag} » existe déjà.`,
    },
  },
  adoptLimit: {
    linePrefix: (autoAdopt) => `« ${autoAdopt} » au plus `,
    lineSuffix: " tours d'affilée, puis arrêt et désactivation automatique",
    help: (min, max) =>
      `À ce nombre, le tableau suivant ne fait que présélectionner les suggestions pour votre relecture et désactive l'interrupteur ci-dessus, à réactiver pour réutiliser. Avant ce nombre, un envoi manuel de votre part sur le tableau remet le compteur à zéro. De ${min} à ${max}.`,
  },
  adoption: {
    prefilled: (autoAdopt) =>
      `Questions avec suggestion présélectionnées selon « ${autoAdopt} ». Après avoir répondu à celles sans suggestion, cliquez sur « Envoyer et continuer ».`,
    paused: (autoAdopt) =>
      `Le nombre d'envois automatiques consécutifs défini est atteint, donc « ${autoAdopt} » s'est désactivé. Les suggestions ici sont toutes sélectionnées ; relisez-les et cliquez sur « Envoyer et continuer ». Pour réutiliser, réactivez-le dans les paramètres.`,
    submitted: (autoAdopt) =>
      `Toutes les suggestions adoptées et envoyées au modèle selon « ${autoAdopt} ». Pour changer, cliquez sur « Modifier encore », puis envoyez.`,
  },
  status: {
    submitting: "Envoi…",
    sentReply: "Envoyé à la conversation ; elle continuera à partir de cette réponse.",
    sentSupplement: "Envoyé à la conversation ; elle continuera à partir de cette note.",
    copyOk: "Copié.",
    copyManual: "La copie a échoué. Le texte est sélectionné, appuyez sur Ctrl+C.",
    reorganizeFail: "Impossible d'assembler la réponse.",
    unsentHost:
      "Impossible d'envoyer à la conversation. Copiez le texte ci-dessous et collez-le dans le champ de saisie.",
    unsentPreview: "L'aperçu n'envoie rien à la conversation. Voici le texte qui serait envoyé.",
    reviseHint: "Vous pouvez continuer à modifier. Renvoyez une fois terminé.",
    settingsUnsaved: "Les paramètres n'ont pas pu être enregistrés ; valable seulement pour ce tableau.",
    submitFailed: "L'envoi ne s'est pas terminé.",
  },
  boot: {
    notConnected: "Le tableau de choix n'a pas pu se connecter à la conversation.",
    notOpened: "Le tableau de choix n'est pas ouvert.",
    boardUnavailable: "Les questions ne peuvent pas être affichées.",
    staleServer:
      "Le service d'outil est encore dans une ancienne version : exécutez Developer: Reload Window dans Cursor.",
    previewBanner: "Ceci est un aperçu local. L'envoi ne fait qu'afficher le texte qui irait à la conversation.",
  },
};
