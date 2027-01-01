---
title: "Costruire un semplice cluster ad alta disponibilità"
description: "Guida passo passo alla realizzazione di un cluster ad alta disponibilità a due nodi con Pacemaker, Corosync e DRBD su Fedora Server."
publishDate: "2021-12-10"
tags: ["cluster", "availability"]
---

## Cos'è un cluster ad alta disponibilità?
Un cluster ad alta disponibilità è una raccolta di nodi interconnessi tra loro, in grado di distribuire autonomamente il carico di lavoro e di garantire la fornitura dei servizi se uno o più nodi vanno offline.
La resistenza ai guasti deve essere garantita dalla presenza di più nodi con lo stesso contenuto informativo, ad esempio la cartella pubblica dei contenuti web (di solito in /var/www/html), in modo che possano subentrare nella distribuzione dei contenuti HTML non appena un nodo "attivo" presenta un problema di connessione.

## Quando è utile questo sistema?

Il sistema è utile in diverse situazioni possibili; alcuni casi sono la tolleranza ai guasti, la ridondanza delle apparecchiature, i blackout che colpiscono alcuni nodi del cluster e i carichi di lavoro eccessivi per una singola macchina.

## Strumenti e software
Per realizzare il cluster abbiamo bisogno di strumenti e software importanti. Il nostro cluster funzionerà in un ambiente Unix-like.

LinuxHA ci fornisce gli strumenti e il software per la soluzione:
- Pacemaker, che funge da Cluster Resource Manager
- Corosync, che funge da Cluster Engine
- DRBD, per creare e replicare le risorse su tutti i nodi

## Configurazione delle macchine

L'implementazione del cluster è "semplificata" e verrà realizzata con VirtualBox. Il cluster è formato da due nodi con la stessa configurazione:

- Immagine disco: Fedora Server
- Memoria: 20 GB
- Memoria condivisa: 1 GB
- RAM: 2 GB
- Core: 1
- Rete: tipo Bridge

Per creare due nodi identici, usare il comando "Clone" di VirtualBox.

Avviando le macchine per la prima volta, si procede con l'installazione di Fedora Server. Nel menu di installazione è importante impostare il disco di destinazione per il sistema operativo. Sempre nel menu di installazione, l'impostazione dell'utente è disabilitata: procedere quindi alla configurazione dell'utente root. Successivamente, ancora tramite il menu, è possibile creare altri utenti: questo passaggio è stato fatto in seguito, al secondo avvio, tramite il comando. Una volta impostato l'utente root, continuare con l'installazione (può richiedere un po' di tempo). Alla fine del processo, Fedora è finalmente installato sulle macchine: riavviare e si è pronti a lavorare con le due macchine.

Una volta riavviata la macchina, accedere come utente root; ora creare un nuovo utente su entrambe le macchine con i seguenti comandi:

Per la Macchina 1:
```
useradd nodo1
passwd nodo1
usermod −aG wheel nodo1
```
Per la Macchina 2:
```
useradd nodo2
passwd nodo2
usermod −aG wheel nodo2
```

Prima di procedere con l'installazione dei pacchetti, è importante aggiornare le macchine:
```
sudo dnf upgrade
```
Possiamo installare alcuni pacchetti fondamentali:
```
sudo dnf install net-tools
sudo dnf install nano
sudo dnf install vim
```

## Installazione degli strumenti
Ora le macchine sono pronte per l'installazione del software del cluster:
```
sudo dnf −y install pacemaker corosync pcs
sudo dnf −y install drbd−pacemaker drbd−udev
sudo dnf −y install httpd
sudo dnf −y install iptables −services
```
Per evitare eventuali errori di rete tra i nodi, è consigliato impostare un IP statico. Inoltre aggiungere il nome host al file situato in /etc/hosts: questo è il file che viene controllato per primo quando avviene una richiesta DNS.
Quindi per il nodo 1:
```
sudo nmcli connection modify enp0s3 IPv4.address 192.168.1.6/24
sudo nmcli connection modify enp0s3 IPv4.gateway 192.168.1.
sudo nmcli connection modify enp0s3 IPv4.dns 8.8.8.8
sudo systemctl disable firewalld
```
Per il nodo 2:
```
sudo nmcli connection modify enp0s3 IPv4.address 192.168.1.7/24
sudo nmcli connection modify enp0s3 IPv4.gateway 192.168.1.
sudo nmcli connection modify enp0s3 IPv4.dns 8.8.8.8
sudo systemctl disable firewalld
```
Su ogni macchina aggiungere a /etc/hosts:
```
192.168.1.6 node1
192.168.1.7 node2
```
## Configurazione di Pacemaker e Corosync
Per node1 e node2, ora è possibile configurare il cluster e avviare Pacemaker:
```
sudo systemctl enable pcsd
sudo systemctl start pcsd
```
Corosync consente di gestire la comunicazione tra i nodi, garantendo una copia delle informazioni all'interno del cluster.
La configurazione avviene nel file specifico corosync.conf (su tutte le macchine):

```conf title="corosync.conf"
totem {
    version: 2
    cluster_name: testCluster
    transport: knet
}

nodelist {
    node {
        ring0_addr: node1
        name: node1
        nodeid: 1
    }
    node {
        ring0_addr: node2
        name: node2
        nodeid: 2
    }
}

quorum {
    provider: corosync_votequorum
    two_node: 1
}

logging {
    to_logfile: yes
    logfile: /var/log/cluster/corosync.log
    to_syslog: yes
    timestamp: on
}
```

## Configurazione del cluster
La configurazione di Pacemaker e Corosync è fatta, quindi ora è possibile avviare il cluster.
Prima di questo, è necessario accedere a ciascun nodo: per impostazione predefinita, il nome utente è hacluster.
```
sudo passwd hacluster
sudo pcs client local -auth -u hacluster
sudo pcs local -auth -u hacluster
```
Una volta autenticati su tutte le macchine, è fondamentale scegliere il "Master Node". In questo esempio scelgo la macchina 1 (node1) e avvio il cluster con questo nodo:
```
sudo pcs cluster setup testCluster node1 node2 --force
```
L'output di questo comando è simile a questo:
```bash
Sending 'corosync.conf' to 'node1', 'node2'
node1: successful distribution of the file 'corosync.conf'
node2: successful distribution of the file 'corosync.conf'
Cluster has been successfully setup
```
Per questa implementazione, assicurarsi di disabilitare la funzionalità "stonith" perché non abbiamo incoerenze nei dati:
```
sudo pcs property set stonith-enabled = false
```
## Servizio web
Questa implementazione del cluster include un semplice servizio web per verificare la piena consistenza della vitalità del cluster. È necessario che la risorsa web sia disponibile e raggiungibile da ogni nodo; a questo punto consideriamo di configurare un IP virtuale (floating IP) raggiungibile per il cluster. Inoltre, in questo comando dobbiamo specificare il file di corosync, un intervallo di monitoraggio e un nome di gruppo di nodi. Infine aggiungere la risorsa web "httpd.conf" al cluster:
 ```
sudo pcs resource create floating_ip ocf:heartbeat:IPaddr2 ip=192.168.1.9 cidr_netmask=24 op monitor interval=30s --group groupNode
sudo pcs resource create webServer ocf:heartbeat:apache  configfile="/etc/httpd/conf/httpd.conf" op monitor timeout="15s" interval="30s" -group groupNode 
```
Con questa configurazione avremo un web server sempre attivo anche se disabilitiamo un nodo, ad esempio il Master Node.
## Configurazione di DRBD
DRBD può replicare la risorsa su tutti i nodi del cluster, come nella nostra implementazione della risorsa web. Serve spazio reale sulla macchina per salvare la risorsa, quindi useremo la partizione disco da 1 GB creata nelle fasi iniziali. Con DRBD, se abbiamo un "blackout" del Master Node, il nodo 2 può leggere la risorsa da DRBD e può continuare il lavoro per il cluster come nuovo Master Node.
Il comando seguente permette di configurare la partizione:
```
sudo fdisk /dev/sdb
```
Abbiamo anche i seguenti sottocomandi:
- p (per creare una partizione primaria)
- w (per confermare e scrivere)

Per impostare DRBD, popolare il file di risorsa:
```
sudo nano /etc/drbd.d/<filename>.res
```
```
resource wwwdata {
    protocol C;

    on node1 {
        device /dev/drbd0;
        disk /dev/sdb1;
        address 192.168.1.6:5555;
        meta-disk internal;
    }

    on node2 {
        device /dev/drbd0;
        disk /dev/sdb1;
        address 192.168.1.7:5555;
        meta-disk internal;
    }
}
```
- device /dev/drbd0 è il nome del dispositivo DRBD comune per i due nodi
- disk /dev/sdb01 specifica la partizione locale del nodo
- address:port specifica l'indirizzo IP e la porta
- meta-disk internal è usato per i meta-dati interni

Lo stesso file verrà creato sulla seconda macchina: possiamo crearlo e popolarlo, oppure copiarlo con il comando "scp":
```
scp /etc/drbd.d/<filename>.res node2:/etc/drbd.d/
```
Successivamente, su ogni macchina, inizializzare le risorse:
```
drbdadm create -md wwwdata
sudo modprobe drbd
drbdadm up wwwdata
drbdadm --overwrite-data-of-peer primary all
drbdadm primary --force wwwdata
```
Infine DRBD può essere avviato:
```
sudo systemctl enable drbd
sudo systemctl start drbd
```
## Configurazione delle risorse DRBD
A questo punto il cluster può già funzionare, ma per completare la configurazione dobbiamo formattare la partizione DRBD, montare il volume e scrivere la risorsa (ad esempio una semplice pagina HTML):
```
mkfs.xfs  /dev/drbd0
sudo mount /dev/drbd0 /mnt
echo "<h1> hello world <h1>" | sudo tee /mnt/index.html
sudo unmount /dev/drbd0
```
Poi aggiungere le risorse finali al cluster:
```
sudo pcs cluster cib drbd_cfg
sudo pcs -f drbd_cfg resource create WebData ocf:linbit:drbd drbd_resource=wwwdata op monitor interval=30s
sudo pcs -f drbd_cfg resource promotable WebData promote-max=1 promoted-node-max=1 clone-max=2 clone-node-max=2 notify=true
sudo pcs cluster cib-push  drbd-cfg --config
```
Per la replica su tutti i nodi:
```
sudo pcs cluster cib fs_cfg
sudo pcs -f fs_cfg resource create WebFS Filesystem device="/dev/drbd0" directory="/var/www/html" fstype="xfs"
sudo pcs −f fs_cfg constraint colocation add WebFS with WebData−clone INFINITY with−rsc−role=Master
sudo pcs -f fs_cfg constraint order promote WebData−clone then start WebFS
sudo pcs -f fs_cfg constraint colocation add WebServer with WebFS INFINITY
sudo pcs -f fs_cfg constraint order WebFS then WebServer
sudo pcs cluster cib−push fs_cfg −−config
```
## Test
Ora possiamo testare la funzionalità di disponibilità del cluster: se disconnettiamo il Nodo Master e il secondo nodo subentra nel web server, il cluster funziona correttamente.

```
#check the services stutus
sudo pcs status

#for stop and restart a node
sudo pcs node stanby <nodename>
sudo pcs node unstanby <nodename>
```
