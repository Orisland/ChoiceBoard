import type { Dict } from "./index.js";

/** 德语界面文案。键和函数签名对齐 zh-CN 基准，由类型检查保证齐全。 */
export const de: Dict = {
  board: {
    eyebrow: "Auswahltafel",
    defaultTitle: "Die Auswahl dieser Runde",
    progress: (total, done) => `${done} von ${total} beantwortet`,
    cleared: "Geleert. Beginne wieder bei der ersten Frage.",
    replyHelp: "Text, der an das Gespräch gesendet wird",
  },
  answer: {
    ask: "Habe eine Frage",
    verify: "Muss geprüft werden",
    deferred: "Diese offen lassen",
    custom: "Nichts passt, selbst schreiben",
    customHead: "Nichts passt",
    customTail: ", selbst schreiben",
    confirmClear: "Leeren bestätigen",
    adoptRest: "Alle übrigen übernehmen",
    supplement: "Noch etwas für diese Runde",
    skip: "Nur die Notiz senden, diese Runde offen lassen",
    tags: "Schlagwörter",
    customTags: "Eigene Schlagwörter",
    autoAdopt: "Vorschläge automatisch übernehmen und senden",
  },
  card: {
    pickSingle: "Einfachauswahl",
    pickMultiple: "Mehrfachauswahl",
    need: "Diese Frage ist noch nicht vollständig beantwortet.",
    noteTitle: "Grund ergänzen",
    notePlaceholder: "Optional.",
    suggestLabel: "Vorschlag ",
    adoptNames: (numbers) => numbers.map((n) => `Option ${n}`).join(", "),
    adoptTitle: (names) => `Den Vorschlag auswählen: ${names}`,
    adoptAria: (names) => `Vorschlag übernehmen: ${names}`,
    askTitle: "Deine Frage",
    askPlaceholder: "Schreibe, was du zuerst klären möchtest.",
    verifyTitle: "Was zu prüfen ist",
    verifyPlaceholder: "Optional.",
    customTitle: "Deine Entscheidung",
    customPlaceholder: "Schreibe deine Entscheidung in eigenen Worten.",
  },
  deferRest: {
    label: (deferred) => `Die übrigen auf „${deferred}“ setzen`,
    thisQuestion: "diese Frage",
    hint: "Verwenden, wenn die Gesamtrichtung falsch ist: die späteren Fragen offen lassen und zur Überarbeitung zurückgeben. Bereits gegebene Antworten darauf werden geleert, daher eine zweite Bestätigung.",
    armStatus: (losing, seconds, confirmClear, rest) =>
      `${losing} hat bereits Antworten, die geleert werden. Klicke innerhalb von ${seconds} s erneut auf „${confirmClear}“, um ${rest} offen zu lassen.`,
    appliedStatus: (rest, questionId) =>
      `${rest} offen gelassen. Schreibe in ${questionId}, warum die Richtung falsch war, und sende dann.`,
  },
  footer: {
    submit: "Senden und fortfahren",
    revise: "Noch einmal ändern",
    copy: "Antwort kopieren",
  },
  extra: {
    supplementPlaceholder: "Etwas ohne Bezug zu einer einzelnen Frage, das aber diese Runde mitgehen soll.",
    supplementHelp: "Gründe stehen unter jeder Frage. Hier nur Notizen, die für die ganze Runde gelten.",
  },
  gap: {
    skip: (supplement) => `Um nur eine Notiz zu senden, schreibe zuerst etwas in „${supplement}“.`,
    custom: (questionId, custom) => `${questionId} hat „${custom}“ gewählt, aber noch keine Entscheidung geschrieben.`,
    ask: (questionId, ask) => `${questionId} hat „${ask}“ markiert, aber noch keine Frage geschrieben.`,
    answer: (questionId) => `Noch offen: ${questionId}. Wähle eine Option oder ändere die Antwortart.`,
  },
  restart: {
    label: "Neu beantworten",
    title: "Alle Antworten dieser Tafel leeren und zur ersten Frage zurückkehren",
  },
  jump: {
    topLabel: "Zurück nach oben, erste Frage",
    next: (after) => `Nächste Frage, noch ${after} danach`,
    navAria: "Springen",
  },
  settings: {
    panelLabel: "Einstellungen",
    keyNote: "Nach dem Auswählen einer Frage mit den Zifferntasten 1 bis 6 eine Option wählen.",
    languageLabel: "Oberflächensprache",
    followSystem: (name) => `System folgen (${name})`,
    autoScroll: "Nach einer Einfachauswahl zur nächsten Frage scrollen",
    enterAdvance: "Enter in einem Textfeld springt zum nächsten Feld",
    enterAdvanceHelp:
      "Enter im letzten Feld sendet; Strg+Enter fügt einen Zeilenumbruch ein. Ausgeschaltet fügt Enter wie gewohnt einen Zeilenumbruch ein.",
    mirrorRight: "Rechtsbündiger Modus",
    mirrorRightHelp:
      "Die Antwortart-Schaltflächen, die Schlagwortzeile und die unteren Schaltflächen richten sich rechts aus.",
    markLastTouch: "Die zuletzt gewählte oder bearbeitete Stelle markieren",
    markLastTouchHelp: "Die zuletzt berührte Schaltfläche, Option oder das Textfeld erhält einen hellblauen Rahmen.",
    writeRecords: "Antworten nach dem Senden ins Entscheidungsprotokoll schreiben",
    writeRecordsHelp:
      "Hängt die Fragen dieser Runde, deine Antworten und Gründe an docs/decisions im aktuellen Arbeitsbereich an; als „muss geprüft werden“ markierte Fragen kommen zusätzlich in eine separate Prüfliste. Ausgeschaltet wird nichts geschrieben, auch das Modell schreibt nichts nach.",
    autoAdoptHelp:
      "Gefährliche Option: Beim Öffnen der Tafel werden alle Vorschläge ausgewählt und ohne deine Durchsicht an das Modell gesendet. Nur bei sehr einfachen Aufgaben verwenden, oder wenn du nicht mehr antworten willst. Wirkt ab der nächsten Tafel, auch in späteren Runden, bis die unten angegebene Zahl aufeinanderfolgender automatischer Sendungen erreicht ist, dann schaltet sie sich selbst ab; haben manche Fragen keinen Vorschlag, werden nur die mit Vorschlag ausgewählt und der Rest wartet auf dich.",
  },
  tagEditor: {
    help: (tags, maxTags, maxLength) =>
      `Jede Frage erhält unter den Antwortschaltflächen eine zusätzliche „${tags}“-Zeile. Gewählte Schlagwörter kommen in die Antwort und das Entscheidungsprotokoll, z. B. #wichtig; das Modell nimmt sie als deine Haltung zur Frage, ändert aber deine Wahl nicht. Höchstens ${maxTags}, je höchstens ${maxLength} Zeichen, keine Leerzeichen oder #.`,
    addButton: "Hinzufügen",
    namePlaceholder: "Neues Schlagwort, z. B. wichtig",
    nameAria: "Neues Schlagwort",
    removeTag: (tag) => `Schlagwort „${tag}“ entfernen`,
    notices: {
      empty: "Schreibe zuerst einen Schlagwortnamen.",
      tooMany: (maxTags) => `Höchstens ${maxTags} Schlagwörter. Entferne erst eines, bevor du hinzufügst.`,
      tooLong: (maxLength) => `Ein Schlagwort hat höchstens ${maxLength} Zeichen.`,
      badChars: "Schlagwörter dürfen keine Leerzeichen oder # enthalten.",
      duplicate: (tag) => `„${tag}“ gibt es bereits.`,
    },
  },
  adoptLimit: {
    linePrefix: (autoAdopt) => `„${autoAdopt}“ höchstens `,
    lineSuffix: " Runden in Folge, danach Stopp und automatische Abschaltung",
    help: (min, max) =>
      `Bei dieser Zahl wählt die nächste Tafel die Vorschläge nur zur Durchsicht vor und schaltet den Schalter oben ab, den du zum erneuten Nutzen wieder einschaltest. Vor dieser Zahl setzt ein eigenes Senden auf der Tafel den Zähler zurück. ${min} bis ${max} möglich.`,
  },
  adoption: {
    prefilled: (autoAdopt) =>
      `Fragen mit Vorschlag gemäß „${autoAdopt}“ vorausgewählt. Nachdem du die ohne Vorschlag beantwortet hast, klicke auf „Senden und fortfahren“.`,
    paused: (autoAdopt) =>
      `Die eingestellte Zahl aufeinanderfolgender automatischer Sendungen ist erreicht, daher hat sich „${autoAdopt}“ abgeschaltet. Die Vorschläge hier sind alle ausgewählt; sieh sie durch und klicke auf „Senden und fortfahren“. Zum erneuten Nutzen in den Einstellungen wieder einschalten.`,
    submitted: (autoAdopt) =>
      `Alle Vorschläge gemäß „${autoAdopt}“ übernommen und an das Modell gesendet. Zum Ändern auf „Noch einmal ändern“ klicken und danach senden.`,
  },
  status: {
    submitting: "Wird gesendet…",
    sentReply: "An das Gespräch gesendet; es fährt mit dieser Antwort fort.",
    sentSupplement: "An das Gespräch gesendet; es fährt mit dieser Notiz fort.",
    copyOk: "Kopiert.",
    copyManual: "Kopieren hat nicht geklappt. Der Text ist markiert, drücke Strg+C.",
    reorganizeFail: "Die Antwort lässt sich nicht zusammenstellen.",
    unsentHost:
      "Konnte nicht an das Gespräch gesendet werden. Kopiere den Text unten und füge ihn ins Eingabefeld zurück.",
    unsentPreview: "Die Vorschau sendet nichts an das Gespräch. Unten steht der Text, der gesendet würde.",
    reviseHint: "Du kannst weiter ändern. Sende nach dem Fertigstellen erneut.",
    settingsUnsaved: "Einstellungen konnten nicht gespeichert werden; gilt nur für diese Tafel.",
    submitFailed: "Das Senden wurde nicht abgeschlossen.",
  },
  boot: {
    notConnected: "Die Auswahltafel konnte sich nicht mit dem Gespräch verbinden.",
    notOpened: "Die Auswahltafel ist nicht geöffnet.",
    boardUnavailable: "Die Fragen können nicht angezeigt werden.",
    staleServer: "Der Werkzeugdienst ist noch eine alte Version: führe in Cursor Developer: Reload Window aus.",
    previewBanner: "Dies ist eine lokale Vorschau. Beim Senden wird nur der Text angezeigt, der an das Gespräch ginge.",
  },
};
