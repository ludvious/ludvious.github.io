---
title: "Build a simple High Availability Cluster"
description: "A step-by-step guide to building a two-node high availability cluster with Pacemaker, Corosync and DRBD on Fedora Server."
publishDate: "2021-12-10"
tags: ["cluster", "availability"]
---

## What Is a High Availability Cluster?
A high-availability cluster is a collection of interconnected nodes capable of distributing the workload autonomously and guaranteeing the supply of services if one or more nodes go offline.
Resistance to faults must be guaranteed by the presence of several nodes with the same information content, for example the public folder of web content (usually in /var/www/html), so that they can take over the delivery of HTML content as soon as an "active" node experiences a connection problem.

## When Is This System Useful?

The system is useful in several possible situations; some cases are fault tolerance, equipment redundancy, blackouts affecting some nodes of the cluster, and excessive workloads for one machine.

## Tools and Software
To build the cluster we need some important tools and software. Our cluster will run in a Unix-like environment.

LinuxHA provides the tools and software for the solution:
- Pacemaker, acting as Cluster Resource Manager
- Corosync, acting as Cluster Engine
- DRBD, to create and replicate resources on all nodes

## Machine Configuration

The implementation of the cluster is "simplified" and will be done with VirtualBox. The cluster consists of two nodes with the same configuration:

- Disk image: Fedora Server
- Memory: 20 GB
- Shared Memory: 1 GB
- RAM: 2 GB
- Core: 1
- Network: Bridged type

To create two identical nodes, use the VirtualBox "Clone" command.

When starting the machines for the first time, proceed with the installation of Fedora Server. In the installation menu it is important to set the destination disk for the operating system. Still in the installation menu, user settings are disabled: therefore proceed to configure the root user. Subsequently, again through the menu, you can create other users: this step was done later at the second boot via the command. Once the root user is set up, continue with the installation (it may take a while). At the end of the process, Fedora is finally installed on the machines: reboot and you are ready to work with the two machines.

Once the machines have restarted, log in as the root user; now create a new user on both machines with the following commands:

For Machine 1:
```
useradd nodo1
passwd nodo1
usermod −aG wheel nodo1
```
For Machine 2:
```
useradd nodo2
passwd nodo2
usermod −aG wheel nodo2
```

Before proceeding with the package installation, it is important to update the machines:
```
sudo dnf upgrade
```
We can install some essential packages:
```
sudo dnf install net-tools
sudo dnf install nano
sudo dnf install vim
```

## Tools Installation
Now the machines are ready for the installation of the cluster software:
```
sudo dnf −y install pacemaker corosync pcs
sudo dnf −y install drbd−pacemaker drbd−udev
sudo dnf −y install httpd
sudo dnf −y install iptables −services
```
To avoid any network errors between the nodes, it is recommended to set a static IP. Also add the hostname to the file located in /etc/hosts: this is the file that is checked first when a DNS request occurs.
So for node 1:
```
sudo nmcli connection modify enp0s3 IPv4.address 192.168.1.6/24
sudo nmcli connection modify enp0s3 IPv4.gateway 192.168.1.
sudo nmcli connection modify enp0s3 IPv4.dns 8.8.8.8
sudo systemctl disable firewalld
```
For node 2:
```
sudo nmcli connection modify enp0s3 IPv4.address 192.168.1.7/24
sudo nmcli connection modify enp0s3 IPv4.gateway 192.168.1.
sudo nmcli connection modify enp0s3 IPv4.dns 8.8.8.8
sudo systemctl disable firewalld
```
In each machine add to /etc/hosts:
```
192.168.1.6 node1
192.168.1.7 node2
```
## Pacemaker & Corosync Configuration
For node1 and node2, it is now possible to set up the cluster and start Pacemaker:
```
sudo systemctl enable pcsd
sudo systemctl start pcsd
```
Corosync manages communication between nodes, ensuring a copy of the information inside the cluster.
Configuration is done in the specific corosync.conf file (on all machines):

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
The configuration of Pacemaker and Corosync is done, so now it is possible to start the cluster.
Before doing so, you need to log in to each node: by default, the username is hacluster.
```
sudo passwd hacluster
sudo pcs client local -auth -u hacluster
sudo pcs local -auth -u hacluster
```
Once authenticated on all machines, it is essential to pick the "Master Node". In this example, I choose machine 1 (node1) and start the cluster with this node:
```
sudo pcs cluster setup testCluster node1 node2 --force
```
The output of this command looks like this:
```bash
Sending 'corosync.conf' to 'node1', 'node2'
node1: successful distribution of the file 'corosync.conf'
node2: successful distribution of the file 'corosync.conf'
Cluster has been successfully setup
```
For this implementation, make sure to disable the "stonith" functionality because we don't have data inconsistency:
```
sudo pcs property set stonith-enabled = false
```
## Web service
This cluster implementation includes a simple web service to verify the full consistency of cluster vitality. The web resource must be available and reachable from each node; at this point, we consider configuring a reachable floating IP for the cluster. Also, in this command, we need to specify the corosync file, a monitoring interval and a group name of nodes. Lastly, add the web resource "httpd.conf" to the cluster:
 ```
sudo pcs resource create floating_ip ocf:heartbeat:IPaddr2 ip=192.168.1.9 cidr_netmask=24 op monitor interval=30s --group groupNode
sudo pcs resource create webServer ocf:heartbeat:apache  configfile="/etc/httpd/conf/httpd.conf" op monitor timeout="15s" interval="30s" -group groupNode 
```
With this setup we will have an always-active web server even if we disable a node, for example the Master Node.
## DRBD Configuration
DRBD can replicate the resource on all nodes of the cluster, as in our web resource implementation. It needs real space on the machine to save the resource, so we will use the 1 GB disk partition created in the initial phases. With DRBD, if we have a "blackout" of the Master Node, node 2 can read the resource from DRBD and can continue the work for the cluster as the new Master Node.
The following command allows us to set up the partition:
```
sudo fdisk /dev/sdb
```
Then we have the following sub-commands:
- p (to create a primary partition)
- w (to confirm and write)

To set up DRBD, populate the resource file:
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
- device /dev/drbd0 is the common DRBD device name for the two nodes
- disk /dev/sdb01 specifies the local partition of the node
- address:port specifies the IP address and port
- meta-disk internal is used for internal meta-data

The same file must be created on the second machine: we can create and populate it, or copy it with the "scp" command:
```
scp /etc/drbd.d/<filename>.res node2:/etc/drbd.d/
```
Next, on each machine, initialize the resources:
```
drbdadm create -md wwwdata
sudo modprobe drbd
drbdadm up wwwdata
drbdadm --overwrite-data-of-peer primary all
drbdadm primary --force wwwdata
```
Finally, DRBD can be started:
```
sudo systemctl enable drbd
sudo systemctl start drbd
```
## DRBD Resource Configuration
At this point the cluster can already work, but to complete the configuration we need to format the DRBD partition, mount the volume and write the resource (for example a simple HTML page):
```
mkfs.xfs  /dev/drbd0
sudo mount /dev/drbd0 /mnt
echo "<h1> hello world <h1>" | sudo tee /mnt/index.html
sudo unmount /dev/drbd0
```
Next, add the final resources to the cluster:
```
sudo pcs cluster cib drbd_cfg
sudo pcs -f drbd_cfg resource create WebData ocf:linbit:drbd drbd_resource=wwwdata op monitor interval=30s
sudo pcs -f drbd_cfg resource promotable WebData promote-max=1 promoted-node-max=1 clone-max=2 clone-node-max=2 notify=true
sudo pcs cluster cib-push  drbd-cfg --config
```
For replication on all nodes:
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
Now we can test the cluster's availability: if we disconnect the Master Node and the second node takes over the web server, the cluster works properly.

```
#check the services stutus
sudo pcs status

#for stop and restart a node
sudo pcs node stanby <nodename>
sudo pcs node unstanby <nodename>
```
