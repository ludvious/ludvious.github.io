---
title: High Throughput Computing with HTCondor
description: ""
publishDate: 14 Dec 2021
tags: ["cluster", "throughput"]
---


## What is a High Throughput Cluster?
High throughput cluster is a type of cluster that aim to perform hard computational tasks and in the same time get "high productivity". The cluster is formed by set of nodes able to distributing themself the workjobs automatically; this allow to execute computing applications that required high CPU stess.

## HTCondor for Throughput Computing
For this implementation of a simple high throughput cluster, i choose to use HTCondor. HTCondor is open-source software framework developed by the University of Wisconsin-Madison for coarse-grained distributed parallelization of computationally intensive tasks. Usually is used for manage workloads on dedicated cluster computers or to farm out work to idle desktop computers. It can runs on Linux, Unix, FreeBSD, Mac OS or Windows operating systems.

## Configuration to Build
The cluster to be built will be formed by:
- 2 nodes (raccomended 3 nodes)
- HTCondor software for management and monitoring jobs
- HTCondor policy jobs for the execution of applications

## Initial Configuration
For simulate the cluster, i used VirtualBox enviroment for run the VM. Each VM rappresent a single node where jobs will be esecuted.

My configuration is composed by 3 virtual machines Ubuntu Server:

- Machine 1 (Node 1 - Master)
- Machine 2 (Node 2 - Slave)
- Machine 3 (Node 3 - Slave)

Each VMs configuration is:
- ISO: Ubuntu Server (LTS)
- Disk: 10GB
- Memory: 2 GB
- CPU : 1 Core
- Network type: Bridge

The "Master" node will have the responsability of managing the job taks in all "Slave" node. The slave nodes will run the jobs in accordance with the policy jobs.

## Setup of Machine
At the first launch of each machine, we need to setup the initial configurations like username, password, server name and networks settings.
Once re-started the machines we can take this commands:
```
sudo apt update
sudo apt upgrade
sudo apt install net-tools
sudo apt install iptables
sudo apt install nano
sudo apt install vim
```
For to keep the connection with each machine, we need to configure the static IP and disable the DHCP: to do this, in Ubuntu Server, we have to make sure that the Cloud config are disabled. Check the cloud init file in `"/etc/cloud/cloud.cfg.d/subiquity-disable-cloudinit-networking.cfg` is:

```"network: {config: disabled}"```.

If the network config is "enable", delete this and write disabled.
If the file doesn't exit, create it ad put inside the configuration.

Next, it's possible to setup the static IP for all machine; modifiy the file in "/etc/netplan/00-installer-config.yaml" with:

```yaml title="00-installer-config.yaml"
# This is the network config written by 'subiquity'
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
Configuration is equal for all machines except for the IP address; setup it different in all machines. My configuration have 3 machines with IP:
- Machine 1 : 192.168.1.90 (Master)
- Machine 2 : 192.168.1.91 (SlaveOne)
- Machine 3 : 192.168.1.150 (SlaveTwo)

Assign also the machines names in the file "/etc/hosts":
```
192.168.1.90 master master.condor
192.168.1.91 slaveone slaveone.condor
192.168.1.150 slavetwo slavetwo.condor
```
For avoid possible errors or warnings comunication, disable the firewall:
```
sudo ufw status verbose
sudo ufw disable
```

## Install Condor
Condor is the unique software to be installed in each machine:
```
sudo apt install htcondor
```
Choose the custom configuration installation for not istall the basic configution by default offered by Condor.

## Configuration of Nodes
For setup the custom configuration for each node, we need to modify the configuration file locate in `"/etc/condor/config.d/"`. Given i perform the custom installation, in this path there is no file, so we have to create it:
```
sudo nano /etc/condor/config.d/00personal_condor.confing
```
Essentially, we will have 2 particular configuration: one for the master, two for the slaves.
For the Master we need to set different "Deamon" compared to the Slave node. In the Master we have the deamon "SCHEDD" and "NEGOTATIOR" (ables to managing ad matchmaking jobs). In the Slave we have "STARTD" (able to start a job).
With Condor it possible to write very different setup for any type of cluster we want to deploy. Follow the official documentation of HTCondor is good start to do https://htcondor.readthedocs.io/en/latest/admin-manual/index.html.

So the my Condor configuration is:
- For Master Node:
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
The node Master will work as Central Manager and as Submit for Condor. The "MASTER" Deamon is always declered for all type of node because is responsible of other starting deamons.

Into the configuration file of slave nodes, it's necessary to write a Policy Jobs:
- For Slave Node 1:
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
- For Slave Node 2:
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
The policy implemented ensure that the executation of job (or more jobs) end when Condor detect keyboard activity or when CPU is stressed beyond the 60%. Also, the policy must ensure that the executation of jobs occurs only in the machines in IDLE status and jobs are stopped and resumed automatically.

## Startup HTCondor
```
sudo systemctl enable condor.service
sudo systemctl start condor.service
```

## Example Job
For testing the configuration, we can use a simple script program and observe the status of the nodes.
I used a simple program in C from an official documentation of HTCondor: the file c do a simple moltiplication after a sleep time.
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
For run it in the system, we need to write and submit a file to Condor Master.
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
The output will be... :

```bash
Submitting job(s).
1 job(s) submitted to cluster 4.
```
If all work, the Master will be able to assign and execute the job to any Slave node. You can check it with the follow command:
```
condor_status
```
## Testing you Condor Cluster
You now can play with your custom configuration and see what's happening when Condor assign Jobs and when we, for example, interrupt a job following the policy we implemented. Also you can use the "stress ng" package for up the CPU stress and observe when Jobs stops automatically.