---
title: Build a simple High Availability Cluster
description: ""
publishDate: "10 Dec 2021"
categories: computing systems
tags: ["cluster", "availability"]
---

## What is an High Avaibility Cluster?
A high-avaibility cluster is a collection of nodes interconnected with each other and capable of being distributed the workload autonomously and capable of guarantee the supply services in case one or more nodes go offline.
The resistance to faults must be guaranteed by presence of several nodes with the same content information, for example the public folder of web content (usually in / var / www / html), in able to take over in the delivery of html content as soon as a node "active" present a connection problem.

## When this system is useful?

The system is ufesuful for different possible situation, some cases are fault tolerance, redundancy of the equipment, blackout affecting some nodes of the cluster, excessive workloads for one machine.

## Tools and Software
For the realization of the cluster we need some important tools and software. Our cluster will work for Unix-like enviroment.

LinuxHA provide us tools and software for the solution:
- Pacemark , work as Cluster Resource Manager
- Corosync , work as Cluster Engine
- DRBD , for create and replicate resource on all node

## Machine's Configuration 

The implementation of the cluster is "semplified" and it will be implemented with VirtualBox. The cluster is formed by two node with the same configuration:

- Image disk: Fedora Server
- Memory: 20 GB
- Shared Memory: 1 GB
- RAM: 2 GB
- Core: 1
- Network: type Bridge

For create two identical node, use the VirtualBox command "Clone".

Starting the machines for the first time, you proceed with the installation of Fedora Server. In the installation menu it is important to set the destination disk for the system operating. Still in the installation menu, the user setting is disabled: therefore proceed to configure the root user. Subsequently, again through the menu, you can create other users: this step was done later in the second boot via the command. Once the root user is set, continue with the installation (it may require a bit of time). At the end of the process, Fedora is finally installed on the machines: so reboot and you are ready to work with the two machines.

Once the machine has restarted, log in with the root user; now create a new user in both machines via the following commands:

For the Machine 1:
```
useradd nodo1
passwd nodo1
usermod −aG wheel nodo1
```
For the Machine 2:
```
useradd nodo2
passwd nodo2
usermod −aG wheel nodo2
```

Before to procede the packages installation, it's important to update the machines:
```
sudo dnf upgrade
```
We can install some fondamentals packages:
```
sudo dnf install net-tools
sudo dnf install nano
sudo dnf install vim
```

## Tools Installation
Now the machines are ready for the installation of cluster software:
```
sudo dnf −y install pacemaker corosync pcs
sudo dnf −y install drbd−pacemaker drbd−udev
sudo dnf −y install httpd
sudo dnf −y install iptables −services
```
To avoid any networks error between the nodes, is raccomended to set static IP. Also add the host name into the file locate in /etc/hosts: this is the file who is checked first when the DNS request occurs.
So for the node 1:
```
sudo nmcli connection modify enp0s3 IPv4.address 192.168.1.6/24
sudo nmcli connection modify enp0s3 IPv4.gateway 192.168.1.
sudo nmcli connection modify enp0s3 IPv4.dns 8.8.8.8
sudo systemctl disable firewalld
```
For the node 2:
```
sudo nmcli connection modify enp0s3 IPv4.address 192.168.1.7/24
sudo nmcli connection modify enp0s3 IPv4.gateway 192.168.1.
sudo nmcli connection modify enp0s3 IPv4.dns 8.8.8.8
sudo systemctl disable firewalld
```
In each machine add in /etc/hosts:
```
192.168.1.6 node1
192.168.1.7 node2
```
## Pacemaker & Corosync Configuration
For the node1 and node2, now it's possibile to set up the cluster and start the Pacemaker:
```
sudo systemctl enable pcsd
sudo systemctl start pcsd
```
Corosync allows to manage the comunication between nodes esuring a copy of the information inside the cluster.
Configuration is done inside the specific file corosync.conf (for all machine):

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

## Cluster Configuration
The configuration of Pacemaker and Corosync is done, now is possibile to start the cluster.
Before this, is need to login to each node of machine: by default settings, the username is hacluster.
```
sudo passwd hacluster
sudo pcs client local -auth -u hacluster
sudo pcs local -auth -u hacluster
```
Once authenticated in all machine, it's fondamental pick the "Master Node". In this example, i choose the machine 1 (the node1) and start the cluster with this node:
```
sudo pcs cluster setup testCluster node1 node2 --force
```
The output of this command seems like this:
```bash
Sending 'corosync.conf' to 'node1', 'node2'
node1: successful distribution of the file 'corosync.conf'
node2: successful distribution of the file 'corosync.conf'
Cluster has been successfully setup
```
For this implementation, make sure to disable the "stonith" functionality because we don't have data incosistendy:
```
sudo pcs property set stonith-enabled = false
```
## Web service
The implementation of this cluster include a simple web service for verification the full consistency of cluster vitaliy. It's needed that the web resource is avaible and reachable from each nodes; at this point, we cosidering to configure a reachable floating ip for the cluster. Also, in this command, we need to specify the corosync file, a monitoring interval and a group name of nodes. Lastly add the web resource "httpd.conf" to cluster:
 ```
sudo pcs resource create floating_ip ocf:heartbeat:IPaddr2 ip=192.168.1.9 cidr_netmask=24 op monitor interval=30s --group groupNode
sudo pcs resource create webServer ocf:heartbeat:apache  configfile="/etc/httpd/conf/httpd.conf" op monitor timeout="15s" interval="30s" -group groupNode 
```
With this setup will have an always active web server altough we disable a node, for example the Master Node.
## DRBD Configuration
DRBD can replicate the resource in all nodes of the cluster, as in our implementation the web resource. It's needed a real space in the machine for saving the resource, so we will use the 1 GB partition of disk spaces create in the itial phases. With the DRBD, if we have a "blackout" of the Master Node, the node 2 can read the resource from DRBD and can continue the work for the cluster as new Master Node.
The follow command allow to setup the partition:
```
sudo fdisk /dev/sdb
```
Also we have a sub-command to follow:
- p (for create aprimary partition)
- w (for confirm and write)

For setting DRBD, popolate the resource file:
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
- device /dev/drbd0 is the name of common DRBD for the two nodes
- disk /dev/sdb01 specific the local partion of the node
- address:port specific IP address and port
- meta-disk internat used for internal meta-data

The same file will be create in the second machine: we can create the file and popolate it, otherwhise do a copy with de "scp" command:
```
scp /etc/drbd.d/<filename>.res node2:/etc/drbd.d/
```
Next, for each machine, initialize the resources:
```
drbdadm create -md wwwdata
sudo modprobe drbd
drbdadm up wwwdata
drbdadm --overwrite-data-of-peer primary all
drbdadm primary --force wwwdata
```
Finally the DRBD can start:
```
sudo systemctl enable drbd
sudo systemctl start drbd
```
## DRBD Resource Configuration
At this moment, the cluster can already work, but for complete the configuration,  we need to format the partition of DRDB, do the mount of the volume and write the resource (for example a simple html page):
```
mkfs.xfs  /dev/drbd0
sudo mount /dev/drbd0 /mnt
echo "<h1> hello world <h1>" | sudo tee /mnt/index.html
sudo unmount /dev/drbd0
```
Next, add the final resource to the cluster:
```
sudo pcs cluster cib drbd_cfg
sudo pcs -f drbd_cfg resource create WebData ocf:linbit:drbd drbd_resource=wwwdata op monitor interval=30s
sudo pcs -f drbd_cfg resource promotable WebData promote-max=1 promoted-node-max=1 clone-max=2 clone-node-max=2 notify=true
sudo pcs cluster cib-push  drbd-cfg --config
```
For the replication in all node:
```
sudo pcs cluster cib fs_cfg
sudo pcs -f fs_cfg resource create WebFS Filesystem device="/dev/drbd0" directory="/var/www/html" fstype="xfs"
sudo pcs −f fs_cfg constraint colocation add WebFS with WebData−clone INFINITY with−rsc−role=Master
sudo pcs -f fs_cfg constraint order promote WebData−clone then start WebFS
sudo pcs -f fs_cfg constraint colocation add WebServer with WebFS INFINITY
sudo pcs -f fs_cfg constraint order WebFS then WebServer
sudo pcs cluster cib−push fs_cfg −−config
```
## Testing
Now the we can testing the cluster avaibility functionality: if disconnect the Node Master, and the second node hold on the webserver, the cluster works properly.

```
#check the services stutus
sudo pcs status

#for stop and restart a node
sudo pcs node stanby <nodename>
sudo pcs node unstanby <nodename>
```
