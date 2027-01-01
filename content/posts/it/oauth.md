---
title: "Come funziona l'autorizzazione con OAuth"
description: "Una panoramica di OAuth 1.0 e OAuth 2.0: attori, flussi e perché OAuth è autorizzazione, non autenticazione."
publishDate: "2022-09-10"
tags: ["authentication", "authorization", "sso"]
---

## Cos'è il protocollo OAuth? Come funziona?

OAuth è un protocollo di rete per l'autorizzazione progettato per funzionare con HTTP. Consiste nel rilascio di un token di accesso da parte di un server autorizzativo a un client di terze parti, previa approvazione dell'utente proprietario della risorsa cui si intende accedere. Tutto ciò è essenziale per le app moderne che sono progettate attorno alle API. Le API forniscono accesso ai dati o ai servizi di un'applicazione o di un servizio.

In passato un utente doveva condividere le credenziali con l'applicazione per abilitare le chiamate API: ciò concedeva una quantità di accesso non necessaria e non salvaguardava la protezione dei dati di accesso.

Il protocollo fornisce oggigiorno una soluzione migliore per app e chiamate API. Infatti possiamo definirlo come un sistema di "accesso delegato". Comunemente utilizzato come modalità per consentire agli utenti su Internet di garantire ad applicazioni e siti web l'accesso alle proprie informazioni senza fornire loro alcuna password o credenziale.

## OAuth 1.0

OAuth 1.0 è stata la prima versione del protocollo, ideato per autorizzare terze parti a gestire documenti privati senza condivisione di password, garantendo così l'accesso delegato a un client specifico per determinate risorse e per un tempo limitato.

Il protocollo attualmente è stato "aggiornato" perché presentava falle di sicurezza a livello di confidenzialità: sebbene garantisse che il client non accedesse a informazioni indesiderate, non garantiva che l'uso delle risorse autorizzate rimanesse nell'ambito specifico. Infatti OAuth suggeriva al server di proteggersi con il protocollo TLS. Per l'integrità delle informazioni bisogna necessariamente utilizzare HTTPS, l'HTTP sicuro con crittografia asimmetrica che protegge da attacchi "Man in the Middle".

Un ulteriore problema fu quello legato al "phishing", dove si rischiava che l'utente potesse essere indirizzato a una pagina di accesso fake del server, richiedendo di conseguenza l'input delle credenziali.

## OAuth 2.0 (attuale)

Con l'aggiornamento a OAuth 2.0 si è aumentato il livello di affidabilità. Il principio di funzionamento è lo stesso, con gli stessi attori, ma presenta una chiara divisione dei ruoli, tra cui l'introduzione di un mediatore tra client e server.

Il mediatore ha il compito di gestire i token per l'autorizzazione al client; il server che funge da mediatore può essere lo stesso che ospita le risorse a cui accedere (ad esempio, autorizzazione tramite Google e richiesta delle API Google tipo Google Maps).

OAuth fornisce una soluzione di autorizzazione, non di autenticazione!

Consente quindi a un'applicazione di effettuare chiamate API per proprio conto o per conto di un utente, con la chiamata vincolata all'ambito di una richiesta autorizzata. Il passaggio di autenticazione in OAuth 2.0 convalida che l'utente sia autorizzato a prestare consenso per autorizzare una richiesta di accesso a una specifica risorsa. Il token di accesso è destinato esclusivamente all'accesso API e non a trasmettere informazioni sull'evento di autorizzazione. Il token, inoltre, ha una durata più lunga ed estendibile.

## Attori in OAuth

- **Utente** (Resource Owner): persona che può dare accesso a una porzione del proprio account. La persona può garantire l'accesso alle risorse protette nel "Resource Server"
- **Resource Server**: server utilizzato per accedere alle risorse protette (tramite servizio API)
- **Client**: è l'applicazione che cerca di ottenere l'accesso all'account dell'utente e che richiede il permesso dell'utente prima di poter accedere alle risorse protette
- **Authorization Server**: server ritenuto affidabile dal Resource Server che presenta l'interfaccia dove l'utente approva o nega la richiesta di accesso. Con OAuth 2.0 può corrispondere anche al Resource Server

## Token in OAuth

- **Authorization Code**: codice intermedio opaco, restituito a un'app e utilizzato per ottenere un access token e un facoltativo refresh token. Ogni codice di autorizzazione può essere usato una sola volta!
- **Access Token**: codice utilizzato dall'app per accedere all'API. Rappresenta l'autorizzazione dell'applicazione a chiamare l'API e ha una scadenza
- **Refresh Token**: codice opzionale che può essere utilizzato da un'applicazione per richiedere un nuovo token di accesso quando il precedente è scaduto

## Come vengono gestite le autorizzazioni?

Il protocollo OAuth definisce 4 metodi con cui le applicazioni ottengono le autorizzazioni a chiamare le API. Ogni metodo usa un diverso tipo di credenziali per rappresentare l'autorizzazione: questi tipi di autorizzazione sono chiamati "**Authorization Grant**".

Il tipo di concessione (grant) da utilizzare dipende dal caso d'uso dell'app.

### Tipi di Authorization Grant:
- Authorization code grant
- Implicit grant
- Resource owner password credential grant
- Client credential grant

## Authorization Code Grant

L'Authorization Code Grant usa due tipi di richieste dall'applicazione al server di autorizzazione per ottenere un access token. Questo meccanismo di autorizzazione utilizza anche una chiave di prova per lo scambio chiamata "**Key for Code Exchange (PKCE)**".

<a href="https://ibb.co/2g7T7Nt"><img src="https://i.ibb.co/m6C3C8q/authgrant.jpg" alt="authgrant" border="0"></a>

1. All'inizio l'utente accede all'applicazione
2. Qui avviene poi la prima richiesta: il browser dell'utente viene reindirizzato all'endpoint di autorizzazione presso l'Authorization Server con una richiesta per autorizzare una chiamata API per conto dell'utente.
3. Il reindirizzamento del browser abilita l'Authorization Server a interagire con l'utente per autenticarlo e ottenere il suo consenso per la richiesta di autorizzazione.
4. L'utente, autenticandosi, concede l'autorizzazione per la richiesta API al server
5. Dopo aver ottenuto l'autorizzazione, il server reindirizza il browser dell'utente all'applicazione insieme a un codice di autorizzazione (Authorization Code)
6. Da qui inizia una serie di importanti scambi di comunicazione nascosti all'utente, che avvengono tra applicazione e server. L'app utilizza il codice di autorizzazione per inviare la seconda richiesta chiamata "backchannel request" all'authorization server token endpoint per ottenere l'Access Token. In più l'app riceve un ulteriore token chiamato "Refresh Token". Questo token serve per poter richiedere una nuova chiamata API saltando i passaggi iniziali.
7. L'app, ottenendo l'Access Token, lo utilizza per richiedere l'accesso al Resource Server per l'utilizzo dell'API. Avviene infine la convalida del Resource Server insieme all'Authorization Server, che ritorna la risposta all'applicazione, che poi fornisce le informazioni sul display dell'utente

Nel diagramma viene mostrato l'uso della **chiave PKCE**. PKCE può essere usato come meccanismo di authorization e token request per garantire che l'applicazione che ha richiesto un authorization code sia la stessa applicazione che utilizza quel codice per richiedere l'access token. **In sostanza, con l'uso di questa chiave si verifica anche l'autenticità dell'applicazione che userà la richiesta API**.

### PKCE: come avviene questa verifica?

Durante la prima richiesta, l'authorization server si fa mandare dall'applicazione questo famoso codice "Code Challenge" (creato dall'app per identificarla ed è protetto a livello crittografico); questo codice viene verificato nella fase 6 durante la richiesta dell'Access Token (lo si vede anche nel diagramma, dove avviene la "code verification").

Questo passaggio è importante a livello di sicurezza, soprattutto con client pubblici e app mobile, dove si potrebbero verificare degli attacchi **MITM - Man In The Middle**. Gli attaccanti, qualora questo controllo fosse assente, possono intercettare l'authorization code. La protezione completa dall'attacco è garantita dalla presenza dell'authorization server che effettua i controlli che i codici di Authorization Code e Access Token siano corretti e che sia quella l'applicazione che li abbia richiesti.

## Gli altri tipi di autorizzazione

- **Implicit Grant**: sviluppato per essere usato per client pubblici come le applicazioni single page. L'uso di questo grant restituisce un token di accesso all'applicazione con una sola richiesta. Non supporta chiamate all'endpoint token di un authorization server; per compensare il problema, la concessione implicita fa sì che il server di autorizzazione risponda a un'autorizzazione ritornando i token all'app in un URL frammentato e hashato. Inoltre, restituendo il token in un URL, lo espone nel browser in modo pericoloso.
- **Resource Owner Password Credential Grant**: qui l'applicazione raccoglie direttamente le credenziali dell'utente invece di reindirizzare l'utente al server. L'app passa le credenziali raccolte all'authorization server per la convalida come parte della sua richiesta per ottenere l'access token. Questo metodo di grant è sconsigliato perché espone le credenziali dell'utente direttamente all'applicazione
- **Client Credential Grant**: è utilizzato quando un'app chiama una richiesta API per accedere alle risorse che l'applicazione possiede. L'applicazione utilizza il client credential grant e si autentica al server di autorizzazione con le proprie credenziali per ottenere l'access token. Viene utilizzato dai client per accedere alle risorse su se stessi anziché per accedere alle risorse di un utente
