---
title: "High Throughput Computing con HTCondor"
description: "Realizzare un piccolo cluster HTCondor con VirtualBox e Ubuntu Server, dalla configurazione dei nodi alle politiche di scheduling."
publishDate: "2021-12-14"
tags: ["cluster", "throughput"]
---

## Cos'è un High Throughput Cluster?
Un high throughput cluster è un tipo di cluster che mira a eseguire compiti computazionali pesanti ottenendo allo stesso tempo "alta produttività". Il cluster è formato da un insieme di nodi in grado di distribuire automaticamente i workload tra loro; questo consente di eseguire applicazioni di calcolo che richiedono un elevato stress della CPU.

## HTCondor per il Throughput Computing
Per questa implementazione di un semplice high throughput cluster, ho scelto di usare HTCondor. HTCondor è un framework software open-source sviluppato dall'Università del Wisconsin-Madison per la parallelizzazione distribuita a granularità grossolana di task ad alta intensità di calcolo. Di solito viene usato per gestire workload su computer cluster dedicati o per distribuire il lavoro a computer desktop inattivi. Può essere eseguito su Linux, Unix, FreeBSD, Mac OS o Windows.

## Configurazione da Realizzare
Il cluster da costruire sarà formato da:
- 2 nodi (consigliati 3 nodi)
- Software HTCondor per la gestione e il monitoraggio dei job
- Politiche job di HTCondor per l'esecuzione delle applicazioni

## Configurazione Iniziale
Per simulare il cluster, ho usato un ambiente VirtualBox per eseguire le VM. Ogni VM rappresenta un singolo nodo su cui verranno eseguiti i job.

La mia configurazione è composta da 3 macchine virtuali con Ubuntu Server:

- Macchina 1 (Nodo 1 - Master)
- Macchina 2 (Nodo 2 - Slave)
- Macchina 3 (Nodo 3 - Slave)

La configurazione di ogni VM è:
- ISO: Ubuntu Server (LTS)
- Disco: 10GB
- Memoria: 2 GB
- CPU: 1 Core
- Tipo di rete: Bridge

Il nodo "Master" avrà la responsabilità di gestire i task dei job su tutti i nodi "Slave". I nodi slave eseguiranno i job in accordo con la politica dei job.

## Configurazione della Macchina
Al primo avvio di ogni macchina, dobbiamo impostare la configurazione iniziale come nome utente, password, nome del server e impostazioni di rete.
Dopo aver riavviato le macchine, possiamo eseguire questi comandi:
```
sudo apt update
sudo apt upgrade
sudo apt install net-tools
sudo apt install iptables
sudo apt install nano
sudo apt install vim
```
Per mantenere la connessione con ogni macchina, dobbiamo configurare un IP statico e disabilitare il DHCP: per farlo, su Ubuntu Server, dobbiamo assicurarci che la cloud config sia disabilitata. Verificare che il file cloud-init in `/etc/cloud/cloud.cfg.d/subiquity-disable-cloudinit-networking.cfg` sia:

```network: {config: disabled}```

Se la configurazione di rete è "enabled", eliminare questa e scrivere disabled.
Se il file non esiste, crearne uno e inserire la configurazione all'interno.

Successivamente, è possibile impostare l'IP statico per tutte le macchine; modificare il file in "/etc/netplan/00-installer-config.yaml" con:

```yaml title="00-installer-config.yaml"
# Questa è la configurazione di rete scritta da 'subiquity'
network:
   ethernets:
      enp0s3:
        dhcp4: no
        addresses:
          - 192.168.1.90/24
        gateways: 192.168.1.1
        nameservers:
         addresses: [8.8.8.8, 1.1.1.1]
   version: 2
```
La configurazione è uguale per tutte le macchine tranne che per l'indirizzo IP; impostarlo in modo diverso su ciascuna macchina. La mia configurazione prevede 3 macchine con IP:
- Macchina 1: 192.168.1.90 (Master)
- Macchina 2: 192.168.1.91 (SlaveOne)
- Macchina 3: 192.168.1.150 (SlaveTwo)

Assegnare anche i nomi delle macchine nel file "/etc/hosts":
```
192.168.1.90 master master.condor
192.168.1.91 slaveone slaveone.condor
192.168.1.150 slavetwo slavetwo.condor
```
Per evitare possibili errori o avvisi di comunicazione, disabilitare il firewall:
```
sudo ufw status verbose
sudo ufw disable
```

## Installare Condor
Condor è l'unico software da installare su ogni macchina:
```
sudo apt install htcondor
```
Scegliere l'installazione con configurazione personalizzata per non installare la configurazione di base offerta da Condor per impostazione predefinita.

## Configurazione dei Nodi
Per impostare la configurazione personalizzata di ciascun nodo, dobbiamo modificare il file di configurazione che si trova in "/etc/condor/config.d/". Poiché ho eseguito l'installazione personalizzata, in questo percorso non c'è alcun file, quindi dobbiamo crearlo:
```
sudo nano /etc/condor/config.d/00personal_condor.confing
```
In sostanza, avremo 2 configurazioni particolari: una per il master, due per gli slave.
Per il Master dobbiamo impostare "Daemon" diversi rispetto al nodo Slave. Sul Master abbiamo i daemon "SCHEDD" e "NEGOTIATOR" (in grado di gestire e fare matchmaking dei job). Sullo Slave abbiamo "STARTD" (in grado di avviare un job).
Con Condor è possibile scrivere configurazioni molto diverse per qualsiasi tipo di cluster vogliamo distribuire. Seguire la documentazione ufficiale di HTCondor è un buon punto di partenza: https://htcondor.readthedocs.io/en/latest/admin-manual/index.html.

Quindi la mia configurazione di Condor è:
- Per il Nodo Master:
```
CONDOR_HOST = nodo1

COLLECTOR_NAME = $(FULL_HOSTNAME)

NETWORK_INTERFACE = 192.168.1.90

HOSTALLOW_WRITE = *.condor

DAEMON_LIST = COLLECTOR, MASTER, NEGOTIATOR, SCHEDD

START = TRUE

SUSPEND = FALSE

CONTINUE = TRUE

PREEMPT = FALSE

KILL = FALSE
```
Il nodo Master funzionerà come Central Manager e come Submit per Condor. Il daemon "MASTER" è sempre dichiarato per tutti i tipi di nodo perché è responsabile dell'avvio degli altri daemon.

Nei file di configurazione dei nodi slave è necessario scrivere una politica dei job:
- Per il Nodo Slave 1:
```
CONDOR_HOST = master

COLLECTOR_NAME = $(FULL_HOSTNAME)

NETWORK_INTERFACE = 192.168.1.91

HOSTALLOW_WRITE = *.condor

DAEMON_LIST = MASTER, STARTD

#Policy
MINUTE = 60
StateTimer = (time() - EnteredCurrentState)
ActiviyTimer = (time() - EnteredCurrentActivity)
ActivationTimer = (time() - JobStart)

KeyboardBusy = KeyboardIdle < 30
HighLoad = 0.6

NonCondorLoadAvg = (LoadAvg - CondorLoadAvg)
BackgroundLoad = 0.3
CPUIdle = $(NonCondorLoadAvg) <= $(BackgroundLoad)
CPUBusy = $(NonCondorLoadAvg) >= $(KeyboardBusy)
MachineBusy = ($(CPUBusy) || $(KeyboardBusy))

WANT_SUSPEND = TRUE
WANT_VACATE = TRUE
START = $(CPUIdle)
SUSPEND = $(MachineBusy)
CONTINUE = ($(CPUIdle) && ($(ActivityTimer) > $(MINUTE)))
PREEMPT = ((Activity == "Suspended") && $(ActivityTimer) > 2 * $(MINUTE))
KILL = $(ActivityTimer) > 4 * $(MINUTE)
```
- Per il Nodo Slave 2:
```
CONDOR_HOST = master

COLLECTOR_NAME = $(FULL_HOSTNAME)

NETWORK_INTERFACE = 192.168.1.150

HOSTALLOW_WRITE = *.condor

DAEMON_LIST = MASTER, STARTD

#Policy
MINUTE = 60
StateTimer = (time() - EnteredCurrentState)
ActiviyTimer = (time() - EnteredCurrentActivity)
ActivationTimer = (time() - JobStart)

KeyboardBusy = KeyboardIdle < 30
HighLoad = 0.6

NonCondorLoadAvg = (LoadAvg - CondorLoadAvg)
BackgroundLoad = 0.3
CPUIdle = $(NonCondorLoadAvg) <= $(BackgroundLoad)
CPUBusy = $(NonCondorLoadAvg) >= $(KeyboardBusy)
MachineBusy = ($(CPUBusy) || $(KeyboardBusy))

WANT_SUSPEND = TRUE
WANT_VACATE = TRUE
START = $(CPUIdle)
SUSPEND = $(MachineBusy)
CONTINUE = ($(CPUIdle) && ($(ActivityTimer) > $(MINUTE)))
PREEMPT = ((Activity == "Suspended") && $(ActivityTimer) > 2 * $(MINUTE))
KILL = $(ActivityTimer) > 4 * $(MINUTE)
```
La politica implementata garantisce che l'esecuzione di un job (o di più job) termini quando Condor rileva attività da tastiera o quando la CPU è stressata oltre il 60%. La politica deve inoltre garantire che i job vengano eseguiti solo su macchine in stato IDLE e che i job vengano arrestati e ripresi automaticamente.

## Avvio di HTCondor
```
sudo systemctl enable condor.service
sudo systemctl start condor.service
```

## Job di Esempio
Per testare la configurazione, possiamo usare un semplice programma script e osservare lo stato dei nodi.
Ho usato un semplice programma in C dalla documentazione ufficiale di HTCondor: il file C esegue una semplice moltiplicazione dopo un tempo di attesa.
```c
#include <stdioh>
main(int argc, char **argv)
{
  int sleeptime;
  int input;
  int failure;
  if(argc != 3) {
    printf("Usage: simple <sleeptime> <integer>\n");
  failure = 1;
  } else {
    sleeptime = atoi(argv[1]);
    input = atoi(argv[2]);
    printf("Thinking really hardf for %d second ...\n", sleeptime); sleep(sleeptime);
    printf("We calculated:%d\n", input * 2); failure = 0;
  }
  return failure;
}
```
Per eseguirlo sul sistema, dobbiamo scrivere e sottomettere un file al Master di Condor.
```
Universe = vanilla
Executable = job
Arguments = 90 10
Log = job.log
Output = job.$(Process).out
Error = job.%(Process).error
Queue
```
```
condor_submit submit
```
L'output sarà...:

```bash
Submitting job(s).
1 job(s) submitted to cluster 4.
```
Se tutto funziona, il Master sarà in grado di assegnare ed eseguire il job su qualsiasi nodo Slave. Puoi verificarlo con il seguente comando:
```
condor_status
```
## Testare il tuo Cluster Condor
Ora puoi giocare con la tua configurazione personalizzata e vedere cosa succede quando Condor assegna i job e quando, per esempio, interrompiamo un job in base alla politica che abbiamo implementato. Puoi anche usare il pacchetto "stress ng" per aumentare lo stress della CPU e osservare quando i job si fermano automaticamente.
