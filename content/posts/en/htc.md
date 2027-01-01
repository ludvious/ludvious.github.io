---
title: "High Throughput Computing with HTCondor"
description: "Building a small HTCondor cluster with VirtualBox and Ubuntu Server, from node configuration to scheduling policies."
publishDate: "2021-12-14"
tags: ["cluster", "throughput"]
---

## What is a High Throughput Cluster?
A high throughput cluster is a type of cluster that aims to perform hard computational tasks while achieving "high productivity". The cluster is formed by a set of nodes able to distribute work jobs among themselves automatically; this allows executing computing applications that require high CPU stress.

## HTCondor for Throughput Computing
For this implementation of a simple high throughput cluster, I chose to use HTCondor. HTCondor is an open-source software framework developed by the University of Wisconsin-Madison for coarse-grained distributed parallelization of computationally intensive tasks. It is usually used to manage workloads on dedicated cluster computers or to farm out work to idle desktop computers. It can run on Linux, Unix, FreeBSD, Mac OS or Windows operating systems.

## Configuration to Build
The cluster to be built will be formed by:
- 2 nodes (3 nodes recommended)
- HTCondor software for managing and monitoring jobs
- HTCondor job policies for the execution of applications

## Initial Configuration
To simulate the cluster, I used a VirtualBox environment to run the VMs. Each VM represents a single node where jobs will be executed.

My configuration is composed of 3 virtual machines running Ubuntu Server:

- Machine 1 (Node 1 - Master)
- Machine 2 (Node 2 - Slave)
- Machine 3 (Node 3 - Slave)

Each VM's configuration is:
- ISO: Ubuntu Server (LTS)
- Disk: 10GB
- Memory: 2 GB
- CPU: 1 Core
- Network type: Bridge

The "Master" node will be responsible for managing the job tasks on all "Slave" nodes. The slave nodes will run the jobs in accordance with the job policy.

## Setup of the Machine
At the first launch of each machine, we need to set up the initial configuration such as username, password, server name and network settings.
Once the machines have been restarted, we can run these commands:
```
sudo apt update
sudo apt upgrade
sudo apt install net-tools
sudo apt install iptables
sudo apt install nano
sudo apt install vim
```
To keep the connection with each machine, we need to configure a static IP and disable DHCP: to do this, in Ubuntu Server, we have to make sure that the cloud config is disabled. Check that the cloud-init file in `/etc/cloud/cloud.cfg.d/subiquity-disable-cloudinit-networking.cfg` is:

```network: {config: disabled}```

If the network config is "enabled", delete this and write disabled.
If the file doesn't exist, create it and put the configuration inside.

Next, it's possible to set up the static IP for all machines; modify the file in "/etc/netplan/00-installer-config.yaml" with:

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
The configuration is the same for all machines except for the IP address; set it differently on each machine. My configuration has 3 machines with IPs:
- Machine 1: 192.168.1.90 (Master)
- Machine 2: 192.168.1.91 (SlaveOne)
- Machine 3: 192.168.1.150 (SlaveTwo)

Also assign the machine names in the file "/etc/hosts":
```
192.168.1.90 master master.condor
192.168.1.91 slaveone slaveone.condor
192.168.1.150 slavetwo slavetwo.condor
```
To avoid possible communication errors or warnings, disable the firewall:
```
sudo ufw status verbose
sudo ufw disable
```

## Install Condor
Condor is the only software to be installed on each machine:
```
sudo apt install htcondor
```
Choose the custom configuration installation so as not to install the basic configuration offered by Condor by default.

## Configuration of Nodes
To set up the custom configuration for each node, we need to modify the configuration file located in "/etc/condor/config.d/". Since I performed the custom installation, there is no file in this path, so we have to create it:
```
sudo nano /etc/condor/config.d/00personal_condor.confing
```
Essentially, we will have 2 particular configurations: one for the master, two for the slaves.
For the Master we need to set different "Daemons" compared to the Slave node. On the Master we have the daemons "SCHEDD" and "NEGOTIATOR" (able to manage and matchmake jobs). On the Slave we have "STARTD" (able to start a job).
With Condor it is possible to write very different setups for any type of cluster we want to deploy. Following the official HTCondor documentation is a good start: https://htcondor.readthedocs.io/en/latest/admin-manual/index.html.

So my Condor configuration is:
- For the Master Node:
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
The Master node will work as Central Manager and as Submit for Condor. The "MASTER" daemon is always declared for all types of node because it is responsible for starting the other daemons.

In the configuration files of the slave nodes, it is necessary to write a job policy:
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
The policy implemented ensures that the execution of a job (or more jobs) ends when Condor detects keyboard activity or when the CPU is stressed beyond 60%. The policy must also ensure that jobs are executed only on machines in IDLE status and that jobs are stopped and resumed automatically.

## Startup HTCondor
```
sudo systemctl enable condor.service
sudo systemctl start condor.service
```

## Example Job
To test the configuration, we can use a simple script program and observe the status of the nodes.
I used a simple C program from the official HTCondor documentation: the C file performs a simple multiplication after a sleep time.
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
To run it on the system, we need to write and submit a file to the Condor Master.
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
The output will be...:

```bash
Submitting job(s).
1 job(s) submitted to cluster 4.
```
If everything works, the Master will be able to assign and execute the job on any Slave node. You can check it with the following command:
```
condor_status
```
## Testing Your Condor Cluster
You can now play with your custom configuration and see what happens when Condor assigns jobs and when we, for example, interrupt a job according to the policy we implemented. You can also use the "stress ng" package to increase CPU stress and observe when jobs stop automatically.
