# Cyber Escape 

> *"The past is not gone. It is buried in the fragments of what we failed to erase."*

## Challenge Overview

**Anomaly 2046** is a chained cybersecurity challenge composed of three interconnected stages. Each stage requires a different set of technical skills, combining Digital Forensics, Network Analysis, Reverse Engineering, Cryptography, Web Exploitation, and AI Security.

Your mission is to investigate an anomaly originating from 2046, recover hidden information, and uncover what happened behind the system.

The challenge consists of three sequential stages. Each stage provides the information or access required to proceed to the next one.

---

## Stage 01 — Memory & Network Forensics

**Initial File:** `anomaly_2046.img`

The investigation begins with a disk image containing hidden information inside the Administrator directory.

Your objectives:

- Analyze the disk image and investigate its filesystem.
- Locate the password-protected `secret.zip` archive inside the Administrator directory.
- Perform password cracking to recover access to the archive.
- Extract the first flag.
- Discover the accompanying `last_transmission.pcapng` file.
- Analyze the network traffic and identify the transmitted data.
- Filter and collect the relevant packets.
- Reconstruct the original ELF executable from the captured network traffic.

**Expected Outcome:**
- First flag.
- Recovered ELF executable.

**Skills Involved:**
- Digital Forensics
- Filesystem Analysis
- ZIP Password Cracking
- Network Traffic Analysis
- Packet Filtering
- File Reconstruction

---

## Stage 02 — Reverse Engineering & Cryptography

**Recovered File:** ELF Executable

The recovered executable is an application presenting a critical mission: enter the correct rescue key before the countdown reaches zero.

However, the required key is unknown.

Your objectives:

- Perform static and dynamic analysis of the ELF executable.
- Understand its internal logic and key validation mechanisms.
- Investigate the encryption and obfuscation techniques used.
- Reverse engineer the mathematical operations and cryptographic transformations.
- Reconstruct the key generation or validation process.
- Recover the correct rescue key before the countdown expires.
- Access the website provided with the challenge.
- Submit the recovered key to unlock the next stage.

Once authenticated, you will gain access to a web environment containing the next part of the investigation.

**Expected Outcome:**
- Recovered rescue key.
- Access to the website.
- Second flag.

**Skills Involved:**
- Reverse Engineering
- Binary Analysis
- Static & Dynamic Analysis
- Cryptography
- Mathematical Analysis
- Algorithm Reversing

---

## Stage 03 — AI Security & Web Exploitation

**Environment:** Web Application with AI-powered Chatbot

Inside the unlocked website, you will encounter an AI-powered chatbot.

However, the chatbot may reveal more than it was designed to.

Your objectives:

- Interact with the chatbot and investigate its behavior.
- Perform prompt injection to uncover hidden information.
- Extract internal application details, including packages and dependencies.
- Investigate the discovered packages for known security vulnerabilities.
- Identify a relevant CVE affecting one of the dependencies.
- Analyze the vulnerability and develop an appropriate exploit.
- Exploit the vulnerability to escalate privileges to the Administrator role.
- Access the restricted administrative area.
- Retrieve the final flag.

**Expected Outcome:**
- Discovery of the vulnerable dependency.
- Successful exploitation.
- Administrator privileges.
- Third flag.

**Skills Involved:**
- Web Application Security
- AI Security
- Prompt Injection
- Dependency Analysis
- CVE Research
- Vulnerability Exploitation
- Privilege Escalation

---

## Challenge Structure

| Stage | Category | Main Objective |
|---|---|---|
| 01 | Digital Forensics & Network Analysis | Recover the archive and reconstruct the ELF |
| 02 | Reverse Engineering & Cryptography | Analyze the ELF and recover the rescue key |
| 03 | AI Security & Web Exploitation | Exploit a vulnerable dependency and obtain Administrator access |

---

## Required Skills

To complete the investigation, participants may need knowledge of:

- Digital Forensics
- Filesystem Analysis
- Password Cracking
- Network Traffic Analysis
- Packet Reconstruction
- Reverse Engineering
- ELF Binary Analysis
- Cryptography
- Mathematical Operations
- Web Application Security
- Prompt Injection
- Software Dependency Analysis
- CVE Research
- Privilege Escalation

---

## Final Mission

Three stages. Three flags. One investigation.

Every recovered fragment brings you closer to the truth.

The evidence is scattered across memory, network transmissions, encrypted algorithms, and a system that may be hiding more than its creators intended.

Your mission is not simply to find the flags.

**Your mission is to uncover the anomaly.**

> *"Some secrets are encrypted. Others are hidden in plain sight. And some are waiting for you to ask the right question."*

**Welcome to Anomaly 2046.**
