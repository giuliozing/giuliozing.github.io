# Proposta per il sito personale

La correzione della media UniPi a **29.41/30** è già su `main`.
Questo branch contiene una prima proposta del nuovo sito, da completare con
la veduta di Roma e la scelta finale dei contenuti.

## Impostazione

- Nome e titoli in Times New Roman; testo in Arial. Nessun font da scaricare.
- Nome, affiliazione, contatti e CV subito visibili.
- Bio e background brevi, seguiti da News, Publications, Selected code e Outside research.
- Cinque notizie visibili; altre sette in un archivio espandibile, senza riquadro con scorrimento interno.
- Pubblicazioni con immagini esistenti, autori e link; abstract espandibili.
- Intro a schermo intero rimossa.
- CV HTML stampabile, ricavato dal precedente sito, per mantenere accessibile il percorso completo.

## Dodici news proposte

Sono ricavate dal sito precedente. La data di accettazione del workshop e i mesi
di pubblicazione/presentazione non erano specificati: per quelle voci viene
mostrato solo l'anno. Prima della versione finale vanno selezionate insieme
all'autore e aggiornate con eventuali date più precise.

| Data documentata | Proposta |
| --- | --- |
| 2026 | Accettazione del paper sulla sicurezza dei computer-use agents ad Agents in the Wild, NeurIPS 2026 |
| Settembre 2026 | Inizio della visita di ricerca al MIT |
| Settembre 2026 | Inizio come teaching assistant di Big Data a ETH |
| Agosto 2026 | Partecipazione alla CMMRS a Saarbrücken |
| Giugno 2026 | Inizio della visita di ricerca a Cambridge |
| 2026 | Pubblicazione del lavoro sulla rilevazione di attacchi DDoS avversari a EuCNC |
| Febbraio 2026 | Inizio della collaborazione con il Torr Vision Lab di Oxford |
| Dicembre 2025 | Inizio della collaborazione con il Mentis Group di Northeastern |
| Dicembre 2025 | Diploma della Scuola Superiore Sant’Anna con 100/100 e lode |
| Settembre 2025 | Inizio del master in Computer Science a ETH |
| Luglio 2025 | Laurea a Pisa con 110/110 e lode e Medaglia di Eccellenza |
| 2025 | Presentazione a OECC/PSC a Sapporo con borsa di studio |

## Da definire

1. Identificare la chiesa: il messaggio riportava “Santa Maria Rosellatrice”.
   Potrebbe trattarsi di Santa Maria Ausiliatrice oppure Santa Maria Consolatrice;
   non è stata scelta un'immagine in assenza di conferma.
2. Veduta in chiusura: proposta puntinista basata su una fotografia del luogo
   confermato, con breve animazione di composizione e alternativa statica per
   chi preferisce ridurre il movimento. Non implementata in questa bozza.
3. Confermare la lingua inglese e la combinazione Times New Roman / Arial.
4. Integrare il CV aggiornato, se disponibile, al posto della versione HTML
   ricavata dal sito esistente.
5. Completare Outside research con interessi indicati dall'autore.
   La bozza usa solo politica, rappresentanza e attività già presenti nel sito.

## Verifiche

- Asset e collegamenti interni presenti; ancore risolte e ID univoci.
- Dodici news, media corretta in home e CV, intro rimossa.
- Sintassi JavaScript del comando di stampa verificata con `node --check`.
- `git diff --check` superato.
- Anteprima visiva non verificata: il servizio di anteprima dell'ambiente
  non è disponibile (`preview relay unavailable`).
