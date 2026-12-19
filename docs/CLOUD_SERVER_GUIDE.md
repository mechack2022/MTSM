# Understanding our cloud server (Oracle Cloud Free Tier)

A plain-language guide to every setting we chose when creating the MTSMS server, and why.
Read it whenever a cloud word is unclear.

> **Kept out of this file on purpose:** the server's IP address, account names and keys.
> This repository is public. Find the IP in the Oracle console: **Compute → Instances →
> mtsms-server → Networking**.

---

## 1. The big picture

A service like Render runs your app for you, but there Keycloak (the login system) would need
a paid plan. Instead we rented a **whole computer in Oracle's data centre**, for free, and we
run everything on it ourselves.

Every setting we went through answers one of three questions:

1. **What is the computer?** Instance, image, shape, storage.
2. **How does it reach the internet?** Network, subnet, IP address, gateway, route table.
3. **Who is allowed in?** SSH key, security rules.

```
   Internet (parents, staff, you)
            │
     [Internet gateway]        ← the front door of your network
            │
     [Route table]             ← "traffic for the internet goes through the front door"
            │
     [Security rules]          ← the guard: only ports 22, 80, 443 get in
            │
  ┌─ Virtual cloud network (VCN) ─────────────────────────┐
  │  └─ Public subnet 10.0.0.0/24                         │
  │       └─ VNIC (network card), private IP 10.0.0.x     │
  │            ↕ public IP (the server's internet address)│
  │       └─ mtsms-server (Ubuntu, 4 CPU, 24 GB)          │
  │            └─ Docker: frontend, backend, Keycloak,    │
  │               Postgres, file storage, Caddy (HTTPS)   │
  └───────────────────────────────────────────────────────┘
```

---

## 2. The computer itself

| Setting | What it is | Why we chose it |
|---|---|---|
| **Instance** | One computer (a "virtual machine") in Oracle's data centre | It runs the whole app, all day |
| **Image: Ubuntu 24.04** | The operating system, like Windows or macOS on a PC | It's free and very common, Docker runs well on it, and most guides use it |
| **Shape: VM.Standard.A1.Flex** (Ampere ARM, 4 CPU, 24 GB) | How powerful the computer is | It's the largest size Oracle gives free forever. Keycloak, Java and Postgres together need several GB; the other free size (AMD micro) has only 1 GB. |
| **Storage (boot volume)** | The computer's hard drive | The default size holds the system, Docker images, the database and uploads, and it's within the free limit |
| **Security step (shielded instance)** | Extra protection against tampering at startup | Not needed for us, so we left it off |

---

## 3. Connecting to the internet

The everyday comparison: the network is a private **estate**, the subnet is a **street** in it,
and the server is a **house** on that street.

| Setting | Everyday comparison | Why |
|---|---|---|
| **Virtual cloud network (VCN)** | Your own private estate inside Oracle's data centre | Every server must live in a network; it keeps your machines separate from other customers' |
| **Subnet (public), `10.0.0.0/24`** | A street in the estate | A **public** street is one that's allowed to have a gate to the outside world. `10.0.0.0/24` is the range of house numbers on that street (10.0.0.0 to 10.0.0.255). |
| **VNIC** | The server's network card | It plugs the server into the street. That's why IP addresses are set on the VNIC, not on the server itself. |
| **Private IP `10.0.0.x`** | The house number inside the estate | Only works inside Oracle's network. Addresses starting with `10.`, `172.16`–`172.31` or `192.168.` are always private. |
| **Public IP** | The address the outside world uses | How browsers and your Mac reach the server. **Ephemeral** means it stays as long as the server exists, and changes only if you delete the server or remove the IP and add it again. A **Reserved** IP never changes. |
| **Internet gateway** (the "Connect" button) | The estate's main gate to the public road | Without it, even a public IP leads nowhere. Creating the network from the instance page skipped it, which is why Oracle offered "Connect public subnet to internet". |
| **Route table** | A signpost: "to leave the estate, use the main gate" | Without it, replies from the server never find the way out |

**Why the public IP was empty at first:** while creating the server, the network didn't exist
yet, so Oracle couldn't attach a public address. We added one afterwards on the VNIC page
(**IP administration → ⋮ → Edit → Ephemeral public IP**).

---

## 4. Who is allowed in

### SSH key pair
Logging in to the server has **no password**. Instead there are two files:

| File | Comparison | Where it lives |
|---|---|---|
| **Private key** (`~/.ssh/oracle_mtsms`) | The house key | On your Mac only. Never share or upload it. |
| **Public key** (`~/.ssh/oracle_mtsms.pub`) | The lock | Given to Oracle, which put it on the server |

Only a computer holding the private key can log in. That's much safer than a password, which
can be guessed. **Losing the private key** means losing access, so back it up somewhere safe
(not in Git or any shared folder).

To log in from the Mac terminal:
```
ssh -i ~/.ssh/oracle_mtsms ubuntu@<server IP>
```
(`ubuntu` is the user Oracle creates on Ubuntu servers.)

### Ports and security rules
A **port** is like a numbered door on the server. Each kind of traffic uses its own door:

| Port | Used for | Open? |
|---|---|---|
| **22** | SSH: managing the server | Yes (Oracle opens it by default) |
| **80** | HTTP: plain web | Yes, so visitors are redirected to HTTPS |
| **443** | HTTPS: secure web, the padlock | Yes, this is how everyone uses the app |
| everything else (database 5432, Keycloak 8080, …) | Internal services | **No.** They are only reachable inside the server, never from the internet. |

**Security list** and **network security group (NSG)** are Oracle's two ways of writing
these door rules ("the guard at the gate"). Either one works.

**Ubuntu's own firewall:** Oracle's Ubuntu servers also have a firewall *inside* the server
(`iptables`). A port must be allowed in **both** Oracle's rules and the server's firewall.

---

## 5. What runs on the server, and why

| Piece | Why |
|---|---|
| **Docker** | The app already runs as Docker containers on the Mac. Docker lets the same containers run identically on the server. |
| **Caddy** | A web server in front of everything. It gets a free HTTPS certificate (Let's Encrypt) automatically and sends each request to the right service. |
| **A free name: `<ip-with-dashes>.sslip.io`** | HTTPS certificates need a name, not a bare IP. sslip.io turns an IP into a name for free (e.g. `1-2-3-4.sslip.io` → `1.2.3.4`). No domain purchase needed. |
| **One web address for everything** | `/` is the website, `/api` the backend, `/auth` Keycloak. Simpler setup, and no cross-site (CORS) problems. |
| **Postgres** | The database, reachable only inside the server |
| **SeaweedFS** | File storage for photos and documents, reachable only inside the server |
| **GitHub Actions deploy** | When work is merged into `main` and the checks pass, GitHub logs in to the server over SSH and updates the app, so it redeploys automatically |

---

## 6. Oracle Free Tier rules to remember

- **Only use "Always Free" resources.** The signup came with 30 days of trial credit; anything
  outside the free limits stops when it runs out.
- **Idle servers can be reclaimed.** Oracle may take back a free server that's barely used for
  7 days. If that happens, upgrading the account to **Pay As You Go** stops it. Always Free
  resources stay free, but set a **budget alert at $1** in case something billable is created.
- **One home region,** chosen at signup. It can't be changed on the free plan.
- **"Out of capacity"** when creating a free ARM server is common. Try again later or in another
  availability domain.

---

## 7. Glossary

| Word | Meaning |
|---|---|
| **Cloud** | Renting computers in someone else's data centre instead of owning them |
| **Instance / VM** | One rented computer |
| **OCPU** | Oracle's unit of CPU (processing power) |
| **Region** | The city where the data centre is, e.g. Johannesburg, London |
| **Availability domain** | One building (data centre) within a region |
| **Compartment** | A folder in your Oracle account that groups resources |
| **Tenancy** | Your whole Oracle account |
| **CIDR** (`10.0.0.0/24`) | A short way of writing a range of IP addresses; `/24` means 256 addresses |
| **Ingress / egress** | Traffic coming in / going out |
| **`0.0.0.0/0`** | "Anyone on the internet" |
| **Ephemeral / reserved IP** | Kept while the server exists / kept forever, even across servers |
| **SSH** | Secure Shell: how you log in to and control a server remotely |
| **Docker / container** | A packaged app with everything it needs, which runs the same everywhere |
| **Reverse proxy** | A server (here Caddy) that receives every request and forwards it to the right app |
| **TLS / HTTPS certificate** | What gives the browser padlock and encrypts traffic |
