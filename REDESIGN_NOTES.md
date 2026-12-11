# Proposta per il sito personale

La correzione della media UniPi a **29.41/30** è già su `main`.
Questo branch contiene una proposta del nuovo sito, con la veduta di Roma,
il CV allegato dall'autore e dodici news da selezionare insieme.

## Impostazione

- Nome e titoli in Times New Roman; testo in Arial. Nessun font da scaricare.
- Nome, affiliazione, contatti e CV subito visibili.
- Bio e background brevi, seguiti da News, Publications, Selected code e Outside research.
- Cinque notizie visibili; altre sette in un archivio espandibile, senza riquadro con scorrimento interno.
- Pubblicazioni con immagini esistenti, autori e link; abstract espandibili.
- Intro a schermo intero rimossa.
- CV PDF fornito dall'autore, collegato direttamente dalla home.
- Veduta puntinista di Santa Maria Ausiliatrice con un'animazione di 1,5 secondi, avviata una volta quando l'immagine entra nella parte visibile della pagina, e pulsante per ripeterla.
- Alternativa statica senza JavaScript e con la preferenza di movimento ridotto.
- Outside research aggiornato con jogging e ciclismo, oltre a politica e rappresentanza.
- Collaborazione con Northeastern descritta al passato, in accordo con il CV aggiornato (conclusa a giugno 2026).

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

Rivedere con l'autore la selezione delle dodici news e aggiungere eventuali
mesi più precisi per le voci che riportano solo l'anno.

Lingua inglese, combinazione Times New Roman / Arial, Santa Maria Ausiliatrice,
jogging e bicicletta sono stati confermati dall'autore.

## Illustrazione

`assets/santa-maria-ausiliatrice.png` è un adattamento puntinista creato con AI
da una fotografia di Livioandronico2013:
https://commons.wikimedia.org/wiki/File:Santa_maria_ausiliatrice.jpg

Distribuito con attribuzione sotto CC BY-SA 3.0:
https://creativecommons.org/licenses/by-sa/3.0/

La foto è stata reinterpretata come ritratto architettonico puntinista; sfondo,
semaforo e cancellata sono stati rimossi. L'attribuzione e la licenza sono
accessibili anche sotto l'illustrazione nella home.

## Verifiche

- Asset e collegamenti interni presenti; ancore risolte e ID univoci.
- Dodici news, media corretta in home e CV, intro rimossa.
- Sintassi JavaScript dell'animazione verificata con `node --check`.
- `git diff --check` superato.
- Anteprima visiva non verificata: il servizio di anteprima dell'ambiente
  non è disponibile (`preview relay unavailable`).
