# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [3.3.1] - 2026-12-14

### Fixed
- **Magic Join Self-Loopback & KVM/Virtual Bridge Filtering (`web-dashboard/magic-join-manager.ts`, `web-dashboard/server.ts`)**:
  - Excluded virtual/local host bridge interfaces (`virbr*`, `vnet*`, `lxcbr*`, `lxdbr*`, `incusbr*`, `podman*`, `cni*`, `flannel*`, `kube-*`, `cali*`, `cilium*`, `vboxnet*`, `vmnet*`) from Leader Magic Join endpoint auto-detection (`detectLeaderEndpointsMeta`), preventing shared default bridge IPs such as libvirt's `192.168.122.1` from being advertised in join tokens.
  - Added peer-side filtering of local host interface IPs (`os.networkInterfaces()`) matching the node's own listening port before parallel Leader endpoint probing, preventing Standalone peers on KVM/libvirt hosts from probing and redeeming join tokens against themselves (`ERR_INVALID_SIGNATURE`).

## [3.3.0] - 2026-12-12

### Added
- **GCP Vertex AI (Gemini) Provider for Stigix AI Copilot & ChangeGuard AI (`web-dashboard/ai-copilot/`, `Settings.tsx`, `Copilot.tsx`)**:
  - Added **GCP Vertex AI** as a 3rd native AI provider alongside Anthropic (Claude) and DeepSeek (V3 / R1), with zero external npm dependencies (native Node.js `crypto` + `fetch`).
  - Added support for **Gemini 3.8 Flash** (`gemini-3.8-flash`), **Gemini 4 Neon** (`gemini-4-neon`), **Gemini 4 Argon** (`gemini-4-argon`), and **Gemini 3.1 Pro** (`gemini-3.1-pro-preview`) via Vertex AI's native `:streamGenerateContent?alt=sse` endpoint (`location: global` by default, or regional endpoints).
  - Implemented multi-mode GCP credential auto-detection in `ai-manager.ts`:
    - **`gcloud` ADC JSON (`authorized_user`)** from `gcloud auth application-default login` with automatic OAuth2 `refresh_token` renewal and `x-goog-user-project` billing/quota header.
    - **Direct Bearer Access Token (`ya29...`)** from `gcloud auth print-access-token` for zero-persistent-secret corporate workflows.
    - **Service Account JSON (`service_account`)** with native RS256 JWT signing.
  - Preserved `thoughtSignature` across multi-turn function calling loops (94 Stigix Copilot tools sanitized for Gemini JSON Schema) and added ChangeGuard AI diff analysis support for Vertex AI.
  - Added a **GCP Vertex AI (Gemini)** tab in **Settings → AI & Copilot** and in the in-app Copilot BYOK modal, including a one-click copyable Mac `gcloud` ADC command and live **Test Connection** validation.

## [3.2.33] - 2026-11-24

### Fixed & Aligned
- **Consistent SSL Decryption & Custom CA Trust Store Across All Go Engines (`engines/stigix-go/traffic.go`, `probe.go`)**:
  - Replaced `InsecureSkipVerify: true` in the Go SaaS Traffic Generator with strict TLS certificate validation backed by `getProbeRootCAs()` (system Root CAs + custom Enterprise / Prisma Access Forward Trust CAs configured in **Settings**, with automatic hot-reload).
  - Added optional `ignore_tls_errors` flag (default `false`) in `applications-config.json` and detailed error logging in `traffic.log` on request failures (e.g., `x509: certificate signed by unknown authority`).
  - Enabled `Proxy: http.ProxyFromEnvironment` in `stigix-go probe` (`probe.go`) so Connectivity/DEX, Cloud Targets, and Security Testing probes match `traffic.go` and `curl` when `HTTP_PROXY` / `HTTPS_PROXY` are set.

## [3.2.32] - 2026-11-23

### Enhanced & Fixed
- **Clean Fixed-Width SaaS Traffic Table & Compact Egress Tunnel Filter (`web-dashboard/src/Statistics.tsx`, `ConnectivityPerformance.tsx`, `Security.tsx`)**:
  - Removed inline per-interface error badges from the `ERRORS` table column and removed the separate `EGRESS INTERFACES / 5G TUNNELS` banner box so the SaaS Traffic table always preserves identical column widths and single-line row heights regardless of the number of active tunnels.
  - Added a compact **Egress Tunnel / Interface Filter Dropdown** directly inside the Search & Controls bar (visible only when multi-interface or `uesimtun*` / `tun*` tunnels are active), dynamically updating each application row's `Requests`, `Errors`, and `Success Rate` for the selected tunnel.
  - Ensured classic single-interface SD-WAN nodes (`eth0`, `enp1s0`, `enp2s0`) never display redundant interface badges or filters.

## [3.2.31] - 2026-11-19

### Fixed
- **IoT Catalog Fleet Generator & CSV Merge Config Loader (`web-dashboard/server.ts`)**:
  - Replaced undefined `loadIoTConfig()` calls with `getIoTConfig()` in `POST /api/iot/catalog/generate`, `POST /api/iot/import-prisma-csv` (merge mode), and `POST /api/iot/import-vuln-csv` (merge mode).

## [3.2.30] - 2026-11-19

### Added & Enhanced
- **5G Tunnel (`uesimtun*`) L3 IoT Emulation Mode (`engines/stigix-go/iot.go`, `iot_raw_linux.go`, `web-dashboard/iot-manager.ts`, `src/Iot.tsx`)**:
  - Added automatic L3 Tunnel Mode (`isIoTTunnelMode`) when `uesimtun*` or `tun*` interfaces are configured: skips L2 `AF_PACKET` / DHCP / ARP / LLDP, dynamically adopts the bound tunnel IPv4 (`10.45.0.x`), and routes all IoT protocol flows (`http`, `dns`, `cloud`, `mqtt`, `rtsp`, `ntp`) and Bad Behavior attack flows (`pan_test_domains`, `beacon`, `port_scan`, `data_exfil`, `dns_flood`, `random`) through real kernel TCP/UDP sockets bound via `SO_BINDTODEVICE`.
  - Added balanced & sticky 1-to-1 tunnel assignment (`assignTunnelForIoTDevice`) so each active IoT device stays pinned to its assigned 5G SIM (`uesimtun0..N`) across rotation cycles while that tunnel remains UP.
  - Added discreet `uesimtunX` egress badges next to each IoT device's IP address in both List View and Grid View (`src/Iot.tsx`), controlled by the existing `Show Egress Tunnel / Interface Telemetry Badges` toggle in Settings.

## [3.2.29] - 2026-11-19

### Added & Enhanced
- **Multi-Interface & 5G Tunnel (`uesimtun*`) TX/RX Round-Robin & Discreet Telemetry (`engines/stigix-go/traffic.go`, `voice.go`, `convergence.go`, `pcap_replay.go`, `probe.go`, `web-dashboard/server.ts`, `Statistics.tsx`, `Security.tsx`, `ConnectivityPerformance.tsx`, `Settings.tsx`)**:
  - Added dynamic wildcard interface resolution (`resolveTrafficInterfaces`, `pickNextInterface`) supporting `uesimtun*` / `tun*` with atomic Round-Robin load-balancing, real `SO_BINDTODEVICE` socket binding, bound tunnel DNS resolution (with automatic loopback `127.0.0.53` redirect to `8.8.8.8:53`), and anti-leak protection when 0 tunnels are UP.
  - Added per-interface telemetry (`requests_by_iface`, `errors_by_iface`, `by_iface`, `egressInterface`) across SaaS Traffic, Security Test Logs, and Connectivity Probes.
  - Added a discreet visibility toggle in **Settings → System → Interfaces & Egress** (`Show Egress Tunnel / Interface Telemetry Badges`), hidden by default on standard single-NIC SD-WAN deployments (`eth0` / `enp1s0`) and active on multi-tunnel 5G nodes.

## [3.2.28] - 2026-11-18

### Fixed & Enhanced
- **Combined CA Bundle (`System Root CAs + Prisma Access / Enterprise CAs`) Across All Runtimes (`web-dashboard/certificate-manager.ts`, `engines/stigix-go/probe.go`, `engines/sdwan_ion_cli.py`, `engines/getflow.py`)**:
  - Fixed an issue where setting `REQUESTS_CA_BUNDLE`, `SSL_CERT_FILE`, and `CURL_CA_BUNDLE` to `config/certs/ca-bundle.pem` (custom CAs only) replaced the system Root CA store and caused `SSLCertVerificationError: self-signed certificate in certificate chain` when connecting to non-decrypted public HTTPS endpoints (such as `auth.apps.paloaltonetworks.com` signed by GoDaddy Root CA G2).
  - Generates `config/certs/combined-ca-bundle.pem` merging `/etc/ssl/certs/ca-certificates.crt` (and `tls.rootCertificates`) with all custom Prisma Access / Enterprise CAs, and writes individual `/usr/local/share/ca-certificates/stigix-ca-<N>.crt` files before `update-ca-certificates` so OpenSSL creates hash symlinks for every certificate.
  - Configures `CURL_CA_BUNDLE`, `SSL_CERT_FILE`, and `REQUESTS_CA_BUNDLE` to use `combined-ca-bundle.pem` while keeping `NODE_EXTRA_CA_CERTS` on `ca-bundle.pem` and hooking `tls.createSecureContext` for Node.js `fetch` (`undici`).
  - Updates `stigix-go` (`getProbeRootCAs()`) and Python `prisma_sase` engines (`sdwan_ion_cli.py`, `getflow.py`, `prisma_custom_apps.py`, `sdwan_controller_views.py`) to additively load both system Root CAs and custom CA bundles, and redirects `prisma_sase` `login_secret()` stdout chatter to `stderr`.

## [3.2.27] - 2026-11-17

### Added & Enhanced
- **Prisma Access PoP & WAN Port Resolution in E2E Flow Trace (`engines/sdwan_ion_cli.py`, `web-dashboard/packet-capture-routes.ts`)**:
  - Automatically correlates vION dataplane `WANPATH-ID` on ServiceLink interfaces against Prisma SASE service endpoints and site WAN interfaces / physical ports.
  - Replaces raw interface identifiers (e.g. `1763151415484022445 → Standard VPN`) with exact circuit and PoP paths: `BR8-INET1 (Port 1) → Prisma France South (Primary)` vs `BR8-INET2 (Port 2) → Prisma Ireland (Backup)` or `ZScaler`.
  - Updates E2E Trace Hop 3 card Title and Subtitle dynamically during progress and final trace result.
  - Configures CA trust store auto-detection (`REQUESTS_CA_BUNDLE` and `sdk.ssl_verify(ca_bundle)`) for Prisma SASE REST and WebSocket CLI calls.
- **Dedicated Target Badge & Probe Destination Resolution in PCAP Table (`web-dashboard/src/PacketCapture.tsx`)**:
  - Added new `target` badge archetype styled in violet with `<Target size={10} />` for probed targets, DEM endpoints, and SaaS destinations.
  - Automatically resolves trace destination IPs (e.g. `3.5.204.149`, `52.95.156.49`) to the configured probe name (e.g. `AWS S3 Europe (Paris)`) or destination FQDN across both source and destination columns instead of generic orange `WAN`.

## [3.2.26] - 2026-11-17

### Fixed & Enhanced
- **Prisma Access SSL Forward Trust CA Auto-Registration in System Trust Store (`web-dashboard/certificate-manager.ts`)**:
  - Automatically installs the aggregated enterprise CA bundle (`ca-bundle.pem`) into `/usr/local/share/ca-certificates/stigix-ca.crt` upon synchronization with Prisma SASE / Strata Cloud Manager or manual upload.
  - Automatically triggers `update-ca-certificates` inside the container and gracefully reloads the Go engine (`supervisorctl restart stigix-go`) so all system tools (`curl`, OpenSSL, etc.) and native background daemons immediately trust Prisma Access SSL Forward Trust decryption without manual host intervention.
- **Native Root CA Pool & Dynamic Loading in Go Probe Engine (`engines/stigix-go/probe.go`)**:
  - Introduced `getProbeRootCAs()` in `stigix-go` to dynamically load and cache CA bundles from `/app/config/certs/ca-bundle.pem` (or local `config/certs/ca-bundle.pem`), `SSL_CERT_FILE`, and `CURL_CA_BUNDLE`, seamlessly merged with `x509.SystemCertPool()`.
  - Configured `crypto/tls.Config.RootCAs` in `singleHTTPAttempt` with this dynamic pool, preventing `x509: certificate signed by unknown authority` (curl exit 51/60) when synthetic HTTP/HTTPS probes traverse SSL decryption policies to cloud endpoints (AWS S3, Microsoft, Salesforce, Google).

## [3.2.25] - 2026-11-14

### Added & Enhanced
- **Persistent Auto-Learning IoT Catalog (`iot_catalog.json`), CSV Harvest Report & Vertical / Scenario Fleet Generator (`web-dashboard/iot-catalog.ts`, `web-dashboard/server.ts`, `web-dashboard/src/Iot.tsx`, `engines/stigix-go/iot.go`)**:
  - **Persistent & Auto-Learning IoT Catalog (`config/iot_catalog.json` + `iot/wireshark_manuf.txt`)**: Introduced `IoTCatalogManager` backed by a persistent JSON knowledge base (`config/iot_catalog.json`) and indexed against the 45,000+ IEEE OUI Wireshark database (`iot/wireshark_manuf.txt`). Pre-seeded with certified Palo Alto Device Security archetypes across 5 verticals (*Healthcare / IoMT*, *Manufacturing OT / ICS*, *Retail & POS Logistics*, *Smart Building & BMS*, and *Enterprise IT*) plus all archetypes harvested from `iot-devices-sample.json`.
  - **Automatic CSV/JSON Import Harvesting ("Catalog Harvest Report")**: Every import via `POST /api/iot/import-prisma-csv`, `POST /api/iot/import-vuln-csv`, or `POST /api/iot/config/import` automatically resolves `"Unknown"` vendors via IEEE OUI lookup, enriches `iot_catalog.json` with newly discovered vendors, `(vendor, type)` device profiles, OUIs, OS/Firmware strings, and CVEs, and displays a live **🎣 Catalog Harvest Report** (`+New Vendors`, `+New Profiles`, `+New CVEs`, `OUI Resolved`, and total catalog counts) in the import modal.
  - **Vertical & Natural-Language IoT Fleet Generator (`POST /api/iot/catalog/generate` + `✨ Fleet Generator` Modal)**: Supports 1-click vertical fleet generation (*🏥 Healthcare & IoMT*, *🏭 Manufacturing OT / ICS*, *🛒 Retail & POS Store*, *🏢 Smart Building & BMS*, *🌐 Enterprise IT*) as well as natural-language scenario prompts (e.g., *"Clinique médicale avec 10 pompes Baxter, 4 IRM Siemens, 8 moniteurs Philips, 5 GE Carescape et 8 caméras Axis"*), compiling 100% authentic IEEE OUIs, DHCP Option 55/60 fingerprints, OS/Firmware versions, and CVE metadata.
  - **25ms-Paced `DHCPRELEASE` Queue (`40 pps`) & Extended Medical/Retail/OT Personas (`engines/stigix-go/iot.go`)**: Bulk MAC rotations and fleet replacements now pace `DHCPRELEASE` frames at `25ms` intervals (`2.5s` for 100 devices) so the branch SD-WAN ION DHCP server is never burst-flooded, and `synthesizePersona` now includes dedicated profiles for `Baxter`, `Dräger`, `GE Healthcare`, `Philips IntelliVue`, `Ingenico`, `Verifone`, `Zebra`, `Moxa`, and `Johnson Controls`.

## [3.2.24] - 2026-11-14

### Added & Enhanced
- **4-Level Smart IoT Persona Synthesizer (`OS + Firmware + Model`) & Inbound Open-Port / Banner Responder (`engines/stigix-go/iot.go`, `engines/stigix-go/iot_raw_linux.go`, `engines/stigix-go/iot_packets.go`)**:
  - **Automatic 4-Level Persona Synthesis (`synthesizePersona`)**: Synthesizes authentic OS, Firmware version, Model, HTTP `User-Agent`, and `LLDP System Description` strings across 4 levels: (1) explicit `_vuln_meta.os` / `description`, (2) IEEE OUI & Vendor/Brand knowledge base (Siemens `SIMATIC S7-1500 FW V2.9.4`, Hikvision `DS-2CD2142FWD-I FW V5.5.82`, Axis `AXIS OS 9.80.3.1`, NetApp `Data ONTAP 9.12.1P2`, F5 `TMOS 16.1.3.4`, Palo Alto `PAN-OS 10.2.8-h3`, Cisco `IOS 15.2(4)EA9`, Rockwell `ControlLogix FW v33.011`, APC `AOS v6.9.6`, Xbox, Hue, HP/Sharp printers, etc.), (3) device type / OS family keywords (`Camera`, `PLC`, `Printer`, `Medical`, `Windows 7/8.1/10`), and (4) universal embedded Linux fallback. Works seamlessly whether devices come from a Vulnerability CSV export or are created manually without `_vuln_meta`.
  - **Inbound TCP `SYN` Open-Port & Service Banner Responder**: Virtual IoT device IPs now respond to inbound LAN port scans and active discovery probes in `iotRawEngine.readLoop` — replying `TCP SYN-ACK` + authentic application banners (`HTTP/1.1 200 OK` with `Server:` firmware header and JSON device telemetry on `:80`, `RTSP/1.0 200 OK` on `:554`, MQTT `CONNACK` on `:1883`, Siemens S7comm COTP on `:102`, Modbus TCP on `:502`, JetDirect PJL on `:9100`, EtherNet/IP on `:44818`) on open service ports, and `TCP RST|ACK` on closed ports for sub-second scan completion.

## [3.2.23] - 2026-11-14

### Added & Fixed
- **OUI-Preserving MAC Suffix Rotation & RFC 2131 `DHCPRELEASE` for Palo Alto Device Security (`web-dashboard/server.ts`, `web-dashboard/iot-manager.ts`, `web-dashboard/src/Iot.tsx`, `engines/stigix-go/iot.go`, `engines/stigix-go/iot_packets.go`, `iot/iot_emulator.py`)**:
  - **Renew MACs (Keep IEEE Vendor OUI)**: Added `POST /api/iot/devices/rotate-macs` and `Renew MACs` / `Renew MAC` controls in the IoT Emulation header and bulk selection bar. Rotates the last 3 octets (`NIC` suffix) of selected or all IoT devices while strictly preserving the first 3 octets (`OUI`, e.g., `00:a0:03` for Siemens, `00:a0:98` for NetApp, `00:1b:17` for Palo Alto Networks) and updating the DHCP Option 12 hostname suffix so Strata Cloud Manager (SCM) Device Security discovers them as brand-new assets (`First Seen = Today`).
  - **Clean `DHCPRELEASE` on MAC Rotation**: Before rotating a device's MAC address, the Go and Python IoT daemons transmit an RFC 2131 `DHCPRELEASE` (Option 53 = 7) packet for the previous lease and purge the old entry from `dhcp_leases.json`, preventing DHCP pool exhaustion on the branch SD-WAN ION router.
- **IoT Security Device & Vendor Filtering + Target Badges in Packet Capture (`web-dashboard/src/PacketCapture.tsx`)**:
  - **Pre-Capture Kernel BPF Presets (`🏷️ IoT Security — By Vendor / Family` & `🤖 IoT Security — Devices`)**: Added dynamic preset groups in the Packet Capture `BPF Preset` selector that generate `ether host <mac> or host <ip>` expressions for individual IoT devices or entire vendor families, capturing both L2 (`DHCP`, `ARP`, `LLDP`) and L3–L7 traffic.
  - **Live Display Filter & Table Target Resolution**: Packet Capture now resolves active and configured IoT device IPs and L2 MAC addresses into interactive `[🤖 Device Name]` emerald badges (`Src Target` / `Dst Target`) and supports real-time filtering in the `Display Filter` bar by device name, vendor, device type, MAC address, or the quick `🤖 iot` tag.
- **Fixed Sub-Millisecond `1000+ pps` Rate Spike on IoT Boot (`engines/stigix-go/iot.go`, `web-dashboard/iot-manager.ts`)**:
  - Eliminated the duplicate `emitStats()` call 1ms after DHCP lease acquisition in `iot.go` (`setIPAndGateway`) and enforced a minimum `1.0s` sampling window in `iot-manager.ts` (`handlePythonMessage`) so sub-second stat updates never divide by `0.001s` to produce artificial `1000 pps` spikes.

## [3.2.22] - 2026-11-14

### Added & Enhanced
- **IoT Dataplane Emulation Realism & Boot Sequencing (`engines/stigix-go/iot.go`, `engines/stigix-go/iot_raw_linux.go`, `engines/stigix-go/iot_packets.go`, `iot/iot_emulator.py`, `web-dashboard/iot-manager.ts`)**:
  - **Stateless TCP 3-Way Handshake & Authentic L7 Application Payloads**: Upgraded raw socket TCP flows (`http`, `cloud`, `mqtt`, `rtsp`, `bad_beacon`, `bad_pan_url`) from bare `SYN` packets to complete 3-way handshakes (`SYN` $\rightarrow$ `SYN-ACK` $\rightarrow$ `ACK` + `PSH|ACK` L7 payload + `FIN|ACK`), transmitting realistic HTTP `GET` headers with vendor `User-Agent`, valid TLS 1.2 `ClientHello` records with cleartext SNI, MQTT v3.1.1 `CONNECT` frames, and RTSP `OPTIONS` requests for Palo Alto App-ID, URL Filtering, and IoT Security fingerprinting.
  - **ICMP Echo Reply (Ping Responder) for Virtual IoT IPs**: `iotRawEngine.readLoop` now answers incoming IPv4 `ICMP Echo Request` packets targeting any active virtual IoT device IP with an immediate `ICMP Echo Reply`.
  - **Immediate DHCP IP Propagation & 5s Baseline Warm-Up**: Devices now emit updated `current_ip` stats immediately upon `dhcp_ack` (without waiting for the 5s stats ticker), reset stale `lastLog` entries when starting a new rotation cycle, and run 5 seconds of baseline protocol traffic before arming `Bad Behavior` workers.
  - **Randomized Ephemeral DNS Source Ports & Dynamic MQTT Broker Target**: Replaced fixed UDP source port `53000` on DNS queries with randomized ephemeral ports (`49152–65534`) so stateful firewalls track distinct DNS sessions, and dynamically target vendor cloud or local gateway IPs for MQTT traffic.
  - **Pre-Connection DNS Queries & Live IP Resolution for PAN URL Filtering & Cloud Traffic**: `badPANTestDomains` (`urlfiltering.paloaltonetworks.com`) and vendor `cloud` workers now emit a spoofed DNS `A` query from the virtual IoT device IP immediately before initiating TCP `:443` / `:80` connections and dynamically resolve the live destination IPv4 (replacing the stale `35.223.6.162` IP with live resolution / `34.111.236.155` fallback) so Palo Alto NGFW / Prisma Access URL Filtering block pages and SYN-ACK handshakes trigger reliably.

## [3.2.21] - 2026-11-14

### Added & Enhanced
- **IoT Live Pulse Banner, Multiplexed Fleet Stream & Active Card Telemetry (`web-dashboard/src/Iot.tsx`, `web-dashboard/iot-manager.ts`, `web-dashboard/server.ts`)**:
  - **Live Throughput & Activity Oscilloscope (Server-Persisted)**: Added a real-time 2s-resolution canvas area chart plotting network traffic (`pps`) alongside attack salvos (`threats/s` when `Attacks ON` is enabled) and next device rotation hints. The 36-point rolling history is maintained server-side in `iot-manager.ts` so page reloads or tab switches immediately render the full live curve without resetting to zero.
  - **Dynamic `⚡ Live Activity` Sorting Mode**: Added a default `⚡ Live Activity` sort mode (persisted in `localStorage`, with 1-click return to `#ID (Static)` for editing) that automatically surfaces `ACTIVE` devices ordered from most recently activated to oldest, followed by `QUEUED` (`#1, #2...`) and `IDLE` devices.
  - **Adaptive Protocol & Threat Equalizer**: Automatically switches between `Protocol & Threat Mix` (`DNS / HTTP`, `DHCP / ARP`, `💀 Port Scan`, `💀 C2 & PAN DNS`) in `Attacks ON` mode and `Clean Protocol Mix` (`DNS Queries`, `HTTP / App-ID`, `DHCP / ARP`, `NTP / Telemetry`) in `Clean` mode.
  - **Multiplexed Live Fleet Stream (`iot:fleet-stream`)**: Added a real-time WebSocket stream and `/api/iot/fleet-logs` endpoint multiplexing live logs across all active IoT devices with `All | 💀 Threats | 🌐 Net` filters and 1-click drill-down into any device console.
  - **Live Action Line on Active Device Cards**: Active IoT cards (in both Grid and List views) now display the latest real-time protocol or security action inline with a pulsing status indicator.

## [3.2.20] - 2026-11-13

### Changed
- **Neutralized Proprietary Acronym in E2E Flow & Path Trace (`web-dashboard/src/PacketCapture.tsx`, `web-dashboard/packet-capture-routes.ts`, `README.md`, `site/index.html`, `site/faq.html`)**:
  - Removed the third-party acronym from the Packet Capture mode switcher tab (`E2E Flow & Path Trace`), packet decoder tooltips, and public documentation.

## [3.2.19] - 2026-11-13

### Changed & Fixed
- **E2E Flow Trace Composer & History Improvements (`web-dashboard/src/PacketCapture.tsx`)**:
  - **DEM / Failover Probes as Primary Entry Point**: Removed the 5 hardcoded `Favorites` pills from the E2E Flow Trace bar, elevating the dynamic `DEM / Failover Probe` selector as the single source of truth alongside `Advanced options`.
  - **One-Click `↻ Re-run` & Flexible Multi-Keyword Search in `E2E Flow Trace History & Baselines`**: Added a live multi-token keyword search input (filtering across destination, probe label, source site, SD-WAN egress path, App-ID, protocol/port, and verdict status) and a `↻ Re-run` action button on every history item to immediately dispatch a fresh live E2E trace with the same parameters.
- **Network Path Trace (`TracerouteModal`) Bug Fixes & Silent Hop Grouping (`web-dashboard/server.ts`, `web-dashboard/src/components/TracerouteModal.tsx`)**:
  - **Fixed FQDN `Destination Reached` Detection**: Extracted the resolved target IP from `traceroute to <host> (<resolved_ip>)` (with DNS lookup fallback and terminal-hop detection when `traceroute` completes before `max_hops`) so domain targets such as `meet.google.com` (`142.251.153.5`) properly report `Destination Reached` instead of `Partial / Unreached`.
  - **Fixed Per-Hop `STATUS` Column**: Fixed the status mismatch where responding intermediate hops (`status: 'ok'`) were rendered as `TIMEOUT` in the UI; responding hops now display `OK` (`First Hop` on hop 1) and the final destination hop displays `Target Reached`.
  - **Collapsible Silent Transit Hops (`*`) & UDP High-Port Guidance**: Consecutive silent hops ($\ge 2$ hops where `ICMP Time Exceeded` is filtered in transit or encapsulated) are now automatically grouped into a single compact expandable row (`03–09 · 7 silent transit hops`), and unreached UDP traces provide one-click `Retry with TCP :443` / `Retry with ICMP` actions.

## [3.2.18] - 2026-11-13

### Changed & Fixed
- **E2E Flow & Path Trace UI Streamlining & Evidence Semantics (`web-dashboard/packet-capture-routes.ts`, `web-dashboard/src/PacketCapture.tsx`)**:
  - **Source Probe (`SOURCE_STIGIX`) 4-Card Single-Row Layout**: Consolidated the 8 source detail cards into 4 cards on a single desktop row (`Timing & Probe`, `TCP MSS` / `L3 Frame & DF`, `QoS / DSCP`, `Return & TCP Health` / `Return TTL`) with accessible contextual help (`?`) and an expandable `Socket & PCAP Info` disclosure drawer.
  - **Non-Speculative Forensics & Timing Accuracy**:
    - Distinguished kernel PCAP timestamp delta (`TCP connect (PCAP)`, `ICMP Echo (PCAP)`, `UDP reply (PCAP)`, `TLS (PCAP)`) from userspace `Socket connect` duration, eliminating duplicate/conflicting RTT labels.
    - Stopped fabricating `TTFB` for synthetic L4/TLS probes that intentionally send an incomplete HTTP header without `\r\n\r\n` to hold socket state during vION CLI inspection.
    - Replaced speculative `"CLAMPED"` / `"PRESERVED"` labels with `"Different advertised MSS"` (noting possible in-path clamping or remote endpoint MTU/MSS config) and `"TX/RX match"` / `"TX/RX differ"`, stated the initial TTL assumption on hop estimates (`"~3 hops, assuming initial TTL 64"`), and stopped displaying `0` for TCP counters when no TCP frames were captured.
    - Fixed UDP probe so timer expiration without an inbound datagram does not report `reachable = true`, and fixed ICMP probe to parse individual echo reply `time=X ms` rather than total `ping -c 2` process wall time.
  - **Explicit Flow Correlation Levels & Provenance Qualification**: Distinguished `Exact flow match`, `Associated flow` (same hosts, different port), and `No matching flow` in the compact top result header and on Hop 2 / Hop 3 ION cards (`ASSOCIATED FLOW` vs `EXACT FLOW MATCH`), added click/keyboard-accessible correlation criteria disclosure, and qualified SD-WAN metadata (`From associated flow:`) when matched on a different source port.
  - **Conditional Intermediate Banner & Streamlined Hub/Destination Details**: Removed the redundant 2-line intermediate summary in nominal runs (displaying a banner only for anomalies, uncertain correlation, or partial collection), replaced the Hop 3 Hub pedagogical paragraph with data-driven cards (`Observation: Overlay flow entry · Context: vpn_to_core` and `DC1-R1: 1 matched / 10 flow rows`), and streamlined Hop 4 Destination to display literal target IPs once alongside concise source-probe verification (`SYN-ACK observed at source · Destination capture unavailable`).

## [3.2.17] - 2026-11-13

### Added & Enhanced
- **E2E Flow & Path Trace Wave 1 Enrichments (`engines/pcap_capture_engine.py`, `web-dashboard/packet-capture-routes.ts`, `web-dashboard/src/PacketCapture.tsx`)**:
  - **Phase Timing Waterfall (+0 ms overhead)**: Extracts `DNS Resolution ms`, `TCP 3-Way Handshake RTT ms`, `TLS Handshake ms`, `App TTFB ms`, and `Wire RTT ms` directly from captured Hop 1 PCAP frame timestamps (`pkt.epoch`).
  - **L3/L4 PCAP Forensics at Hop 1 (`SOURCE_STIGIX`)**: Dissects TCP `MSS` (`Maximum Segment Size`) and `Window Scale` options on `SYN` / `SYN-ACK` frames to automatically detect **SD-WAN IPSec MSS Clamping** (`TX MSS → RX MSS` with clamped byte delta), `DF Bit / Max Frame Bytes`, **DSCP QoS Marking (`TX → RX`)** preservation vs remarking, **Return TTL & Estimated L3 Hops**, and **TCP Retransmissions / Zero Window** events.
  - **E2E Trace History, 7-Day Auto-Retention (`Pin 📌`, `Delete 🗑️`, `Purge 🧹`) & Before/After Comparison ($\Delta$)**: Persists every E2E trace run (`trace-history.json` + `trace-runs/<trace_id>.json`) with 7-day automatic expiry for unpinned runs, 1-click baseline pinning (`📌`), selective purge of unpinned runs (`Purge Unpinned`), and an interactive **Before / After Comparison Banner ($\Delta$)** comparing `E2E Verdict`, `SD-WAN Egress Path`, `Transport RTT`, and `MSS / DSCP / App-ID` between a baseline and the current trace.
  - **One-Click Probe-to-E2E Trace Redirection (`web-dashboard/src/ConnectivityPerformance.tsx`, `web-dashboard/src/Failover.tsx`, `web-dashboard/src/App.tsx`)**: Added a 1-click `Run E2E Flow & Path Trace` (`Sparkles`) action on DEM Connectivity probes and Failover targets, plus a compact `Probes ▾` selector inside the Packet Capture E2E Trace composer bar.

## [3.2.16] - 2026-11-13

### Changed & Enhanced
- **Zero-Vertical-Shift E2E Flow & Path Trace Timeline (`web-dashboard/src/PacketCapture.tsx`)**:
  - Anchored the 4-hop horizontal progression timeline (`1. SOURCE PROBE`, `2. INGRESS ION`, `3. TRANSIT HUB ION`, `4. DESTINATION`) immediately below the fixed-height `ANALYZED FLOW:` header row (`min-h-[38px]`) and moved the **Diagnostic Synthesis / Verdict** block (`REPLY RECEIVED — Reply received...`) directly below the 4 hop cards so completing a trace illuminates the 4 hops in-place without shifting the pipeline down by a single pixel.

## [3.2.15] - 2026-11-13

### Changed & Enhanced
- **Full-Width Voice Targets Table & Row-Click 5-Axis Pentagon Radar Modal (`web-dashboard/src/Voice.tsx`)**:
  - Restored full horizontal width to the **Stigix Voice Targets & QoS Telemetry** table so all columns (`SITE`, `ENDPOINT`, `CALLS`, `AVG MOS`, `LOSS`, `RTT / JITTER`, `QUALITY`) fit cleanly on a single line without clipping.
  - Separated target selection (clicking the checkbox toggles the target) from telemetry inspection (clicking anywhere else on a target row opens the **5-Axis Pentagon QoS Radar Modal** with quick target-switcher pills inside the modal).

## [3.2.14] - 2026-11-13

### Changed & Enhanced
- **VoIP Simulation UX Polish & 5-Axis Pentagon QoS Radar (`web-dashboard/src/Voice.tsx`)**:
  - Removed redundant `Egress Interface`, `Source Ports`, and `+ Custom Target` controls from the Voice UI (preserving automatic OS routing and deterministic `30000 + (CALL_ID % 10000)` source port correlation under the hood) so the Settings drawer is streamlined into 4 core fields (`Max Calls`, `Inter-Call (s)`, `RTP Codec`, `Call Duration (s)`).
  - Stabilized the primary `Start / Stop Voice Simulation` button width (`w-[254px] justify-center whitespace-nowrap shrink-0`) for zero layout shift when starting or stopping the voice engine.
  - Surfaced the deterministic RTP source port (`:30000+N → <target_ip>:6100`) directly on each active stream card in **Live Streams** without requiring hover tooltips.
  - Added a top-aligned (`self-start`) inline **5-Branch Pentagon QoS Radar** (`MOS`, `Delivery`, `Latency`, `Jitter`, `SLA` with radial outward label offset for zero overlap and real `MOS` badge) alongside the **Stigix Voice Targets & QoS Telemetry** table.

## [3.2.12] - 2026-11-12

### Changed & Enhanced
- **Zero-Popup, Zero-Layout-Shift Packet Capture Toolbar & Decoder Terminology (`web-dashboard/src/PacketCapture.tsx`, `.agent/skills/stigix-ux-standards/SKILL.md`)**:
  - Replaced nominal `react-hot-toast` popups across the Packet Capture lifecycle with a fixed-geometry (`w-[176px] h-9`) 5-phase primary capture button (`▶ Start Capture` $\rightarrow$ `⟳ Starting…` $\rightarrow$ `■ Stop 12s/30s` with inline progress bar $\rightarrow$ `⟳ Stopping…` $\rightarrow$ `⟳ Decoding…` $\rightarrow$ `✓ Ready (N)` $\rightarrow$ `▶ Start Capture`).
  - Kept `Captures`, `Download .pcap` (`w-[144px] h-9`), and `Send to Replay` (`w-[144px] h-9`) permanently mounted at fixed dimensions (`disabled` when no PCAP file is active) and moved the active capture file summary (`cap_... · 1.76s · 149.8 KB`) into the single-line filter bar (`h-11 flex-nowrap`) so the top header never wraps onto a second line or shifts the layout.
  - Replaced legacy Wireshark terminology (`Dissecting…`, `Protocol Dissection Tree`) with `Decoding…` and `Packet Decoder (Frame #N)`, and fixed `Duration` (`30s`) / `Packet Limit` (`2,000`) select trigger truncation.

## [3.2.11] - 2026-11-12

### Added
- **VyOS Live Inspector (Read-Only CLI, Routing/BGP, Conntrack/NAT, Netem Queue & Bounded Capture) (`vyos/vyos_cli_policy.py`, `vyos/vyos_inspector.py`, `vyos/traceroute_parse.py`, `vyos/vyos_sdwan_ctl.py`, `web-dashboard/vyos-manager.ts`, `web-dashboard/server.ts`, `web-dashboard/src/Vyos.tsx`)**:
  - Added a strict read-only command grammar (`vyos_cli_policy.py`) enforcing `READ-ONLY BY CONSTRUCTION` (blocking pipes, redirects, quotes, command separators, and state-changing verbs such as `set`, `delete`, `commit`, `clear`, `reboot`) across 4 inspection families:
    1. **Interfaces & Netem Queues**: `show interfaces`, `show interfaces ethernet <eth>`, `show interfaces ethernet <eth> queue` (real qdisc/netem & packet drop verification), `show interfaces statistics` (`/bin/ip -s link show`), `show arp`.
    2. **Routing & BGP**: `show ip route`, `show ip route <addr/prefix>`, `show ip bgp summary`, `show ip bgp <addr/prefix>`, `show ip bgp neighbors <ip> advertised-routes` / `received-routes`.
    3. **Conntrack, NAT & Firewall Counters**: `show conntrack table ipv4 [match <ip>]`, `show nat source translations [match <ip>]`, `show nat source rules`, `show firewall`, `show policy route`.
    4. **Active Probes & Bounded Text Capture**: `ping <ip> count <1-5> [source-address <ip>]`, `traceroute <ip> [source-address <ip>]` (with compact hop parsing via `traceroute_parse.py`), and `capture <ifname> count <1-50> <filter>` (`sudo timeout 10 tcpdump -nn -l -s 96 -c N -i IF <filter>`, excluding `eth0` and `lo`).
  - Added the **Live Inspector & CLI** tab in `web-dashboard/src/Vyos.tsx` with categorized **Quick Presets**, dynamic interface & target IP/prefix injection, structured telemetry cards (Traceroute Hops, Ping Summary, Netem Queue Qdiscs & Drops, Kernel Interface Counters), and raw output filtering.
  - Added optional **Auto-Expire TTL** (`ttl_minutes`, defaulting to infinite / `Never (Manual)`) when applying WAN Netem impairments (`set-qos`) with live countdown badges (`⏱ MM:SS`) on router cards and in the Live Inspector.
  - Exposed `run_vyos_cli_show` and `run_vyos_probe` across AI Copilot (`web-dashboard/ai-copilot/ai-tools.ts`), FastMCP (`mcp-server/src/server.py`, `mcp-server/src/lib/orchestrator.py`), and Stigix CLI (`Scripts/stigix-cli.py`).

### Changed & Enhanced
- **Single-Line vION Flow Records Table for 13-Inch Displays (`web-dashboard/src/PacketCapture.tsx`)**:
  - Optimized the vION Flow Records table layout in **E2E Flow & Path Trace** to fit on a single horizontal row on 13-inch screens without line wrapping, aligned with the `stigix-ux-standards` skill.

## [3.2.10] - 2026-11-11

### Changed & Enhanced
- **UX Polish Pass on Packet Capture → E2E Flow & Path Trace (`web-dashboard/src/PacketCapture.tsx`, `web-dashboard/packet-capture-routes.ts`)**:
  - Reorganized the top bar into a sober module header (`Packet Capture` + `Local PCAP | E2E Flow & Path Trace` + discrete `Captures` access) and a streamlined diagnostic composer (`From · Source Site` → `To · Destination` → `Test · Protocol / Port` → `Run trace`).
  - Added protocol-aware Port input handling: when `ICMP` is selected, displays `Not applicable` instead of `0` while preserving the previous TCP/UDP port in state when switching back to `TCP` or `UDP`.
  - Moved `Collection Mode` (`Probe + PCAP`, `Passive + PCAP`, `ION CLI only`) and `Source IP (Optional LAN Host)` into a collapsible **`Advanced options ▸`** drawer paired with a persistent summary pill (`Probe + PCAP · Source IP: Auto`).
  - Compacted **Favorites** (`DC1 App`, `OnPrem App`, `O365 via DC2`, `Microsoft 365`, `BR5 DIA`) with full details on hover (`title`) and active highlight state only while form inputs match that favorite.
  - Attached the PCAP context summary (`Capture · X packets · Y KB`) and contextual actions (`Captures`, `Download PCAP`, `Replay`) directly to the right side of the **Tabbed Evidence Workspace** bar in E2E Trace mode.
  - Made the horizontal progression timeline axis (`●──────────────●──────────────●──────────────●`) geometrically continuous across grid columns (`-mx-1.5`) and required both endpoints of any segment to be confirmed before rendering a solid emerald connector.
  - Replaced generic `OBSERVED` node badges with role-specific status labels (`CAPTURED`, `FLOW MATCHED`, `LOCAL BREAKOUT`, `TUNNEL UP`, `REPLY RECEIVED`, `NO MATCH`, `NO RESPONSE`) and made the correlation badge protocol-aware (`EXACT FLOW MATCH (5-TUPLE)` vs `EXACT FLOW MATCH (ICMP)` with detailed criteria tooltip).
  - Updated `NO_RESPONSE` / unidirectional flow synthesis to strictly separate observed facts (`Last confirmed flow observation: ... Failure location not determined`) from troubleshooting hypotheses (`Suggested checks: ...`), and conditioned known destination service labels (`DC1 Private App`, `OnPrem App 8085`, `Microsoft 365 (O365)`) on matching both IP/domain and protocol/port.

### Fixed & Hardened
- **Delegated Remote Stigix Probe + PCAP Synchronization & Hardware ION 1200-S Compatibility (`engines/stigix-go/pcap_capture.go`, `web-dashboard/packet-capture-routes.ts`, `engines/sdwan_ion_cli.py`)**:
  - Added `--immediate-mode` to `tcpdump` in `engines/stigix-go/pcap_capture.go` and routed `runEngine` in `web-dashboard/packet-capture-routes.ts` through `pcap_capture_engine.py` (`tcpdump --immediate-mode`), preventing Linux `TPACKET_V3` ring-buffer starvation on sub-second delegated probes (`0 packets captured / 14 packets received by filter`).
  - Added remote `.pcap` file download synchronization in `packet-capture-routes.ts` when delegating an E2E trace to a remote Stigix spoke (e.g., running a trace from `BR8` with `Source Site = BR1`), allowing full packet inspection, download, and replay directly from the delegating UI.
  - Added hardware model compatibility in `engines/sdwan_ion_cli.py` for physical `ION 1200-S` (`BR8`) vs virtual `ION 3102v` (`BR1`, `DC1`): handled `INVALID_PARAMETER_ERROR: Invalid Syntax` when filtering `inspect flow brief` by `srcv4`/`dstv4` inside VRF `Global` by falling back automatically to unfiltered `inspect flow brief` + local Python tuple matching, and decoupled Hub HA inspection from empty branch egress circuit strings via `hub_site_id` fallback.

## [3.2.9] - 2026-11-11

### Changed & Enhanced
- **Interactive Path Timeline, Real-Time Step Progression & Tabbed Evidence UX for E2E Flow & Path Trace (`web-dashboard/src/PacketCapture.tsx`, `web-dashboard/packet-capture-routes.ts`, `engines/sdwan_ion_cli.py`)**:
  - Replaced the 4 simultaneous large HOP cards with a compact, interactive **Horizontal Path Timeline** (`Stigix Source → Ingress ION → Transit Hub / Egress → Destination`) paired with a single expandable **Selected Point Detail Panel** that auto-selects the first anomalous hop (or Ingress ION when healthy).
  - Added real-time step-by-step diagnostic progression (`GET /api/capture/trace-flow/progress` + `STIGIX_TRACE_PROGRESS` milestones from `sdwan_ion_cli.py`), validating **Hop 1 (Local PCAP + Probe)** at ~`2.4s`, **Hop 2 (Ingress ION CLI)** at ~`9s`, and **Hop 3 / Hop 4 (Transit Hub ION & Destination)** upon completion without artificial timers.
  - Added explicit **Analyzed Flow 5-Tuple Identity** (`192.168.219.1:42288 → 192.168.212.100:8098 · TCP`) and 4-tier correlation ranking (`EXACT_PCAP_5TUPLE`, `SESSION_PROBE_FLOW`, `SAME_HOST_FLOW`, `ASSOCIATED_DST_FLOW`) to distinguish the exact probe flow captured in the PCAP from associated flows to the same destination.
  - Added a 3-part **Diagnostic Synthesis Banner** (Connectivity Result, SD-WAN Path Visibility, and Root-Cause / Methodological Scope) and explicit **Evidence Type** badges (`Local PCAP + Active Probe`, `vION Flow Table`, `vION Flow Table (HA)`, `Source Probe · No Remote Capture`) with solid vs dashed/broken path connectors.
  - Replaced the vertically stacked vION Flow and PCAP tables with a **Tabbed Evidence Workspace** (`Captured Packets` | `vION Flow Records` | `Collection & Limits`).

### Fixed & Hardened
- **Unidirectional Flow Detection (`TX > 0 / 0 RX`), Source Port Reuse & 1-Shot HA Hub Targeting (`engines/sdwan_ion_cli.py`, `web-dashboard/packet-capture-routes.ts`)**:
  - Added explicit `UNIDIRECTIONAL_NO_REPLY` verdict and `UNREACHABLE` Hop 4 diagnosis when forward packets (`SYN` / UDP / ICMP) leave the source probe and arrive at the Hub ION (`vpn_to_core`), but `0 RX` return packets come back due to a downstream firewall drop (e.g., `vyoslandc`) or missing return route.
  - Reused the initial probe source port on unanswered TCP/TLS `SYN` keepalive pulses (with automatic fallback on `EADDRINUSE`) and passed the PCAP-detected source IP (`--src-ip`) to `sdwan_ion_cli.py` when `Source IP` is left on `Auto`.
  - Added `_prime_ha_element_from_wanpath()` in `engines/sdwan_ion_cli.py` to resolve the exact Hub HA router (`DC1-R1` vs `DC1-R2`, `DC2-R1` vs `DC2-R2`) from the cached site topology `wanpath_id`, cutting HA hub trace latency in half.

## [3.2.8] - 2026-11-11

### Added
- **End-to-End SD-WAN Flow & Path Trace (Path & App-ID Insight) (`web-dashboard/src/PacketCapture.tsx`, `web-dashboard/packet-capture-routes.ts`, `engines/sdwan_ion_cli.py`, `engines/pcap_capture_engine.py`, `web-dashboard/src/components/common/StigixSelect.tsx`)**:
  - Added the **End-to-End Flow & Path Trace** tab inside **Packet Capture & Web Analyzer**, correlating local L2–L7 packet capture (`pcap_capture_engine.py`) and synthetic probe generation (TCP/TLS with SNI, RFC 1035 DNS A queries on UDP port 53, and ICMP Echo) with live Prisma SD-WAN WebSocket Device Toolkit CLI (`inspect flow brief` and `dump servicelink summary all`).
  - Automatically chains hop inspection across **Local Stigix Probe** $\rightarrow$ **Ingress Branch ION** (`App-ID`, `Network Policy`, `Priority/QoS Policy`, `Security Zone/Policy/Action`, `Egress WAN Path`) $\rightarrow$ **Transit / Backhaul Hub ION** (`DC1-R1`/`DC1-R2`, `DC2-R1`/`DC2-R2`) or **Remote Branch ION** (`BR5` Agentless ION-Only mode) or **ServiceLink SSE Tunnel** (`Prisma Access` / `Zscaler`) $\rightarrow$ **Destination**.
  - Added 1-click **Load into Live Capture & Analyzer** button to open the captured E2E trace `.pcap` directly in the 3-pane Wireshark packet analyzer with a pre-populated display filter.

### Fixed & Hardened
- **WebSocket Device Toolkit Session Hardening & Anti-Lockout (`engines/sdwan_ion_cli.py`, `web-dashboard/packet-capture-routes.ts`)**:
  - Replaced random toolkit user password rotation with a deterministic tenant-scoped HMAC-SHA256 password (`_deterministic_toolkit_password`) so all Stigix nodes in a fleet share the exact same `stigix-ai` password and never trigger PAM `faillock` account lockouts across nodes.
  - Raised `LOGIN_RX` prompt timeout to `6.0s` (preventing premature `\r` after the immediate `__CGNX_REMOTE_ACCESS_SESSION_ID__` banner), raised `POLICY_MAX_CHARS` to `512 KB`, and ensured clean pager/VTY termination (`"q"` on `--More--` early stop + `"exit\r"` with `200ms` drain before closing WebSocket).
  - Preserved hardware IP filter capabilities (`inspect flow brief srcv4=... dstv4=...`) across bare 3-token CLI calls and added automatic in-session bidirectional IP filter fallback (`srcv4=<dst> dstv4=<src>`) for Hub `vpn_to_core` flows.
  - Added continuous synthetic probe keepalive pulsing (`probeKeepaliveTimer` every `800–900ms`) during vION CLI inspection so short-lived DIA DNS (`8.8.8.8:53`, `1.1.1.1:53`), HTTPS, and ICMP flows stay active in the vION flow table.
  - Hardened BPF filter compilation (`port <N>` instead of invalid `tcp or udp port <N>` when protocol is `any`) in `packet-capture-routes.ts` and enforced explicit `-n -p` snapshot capture flags in `engines/pcap_capture_engine.py`.

## [3.2.7] - 2026-11-11

### Fixed
- **Instant Bottom-Positioning When Opening AI Copilot (`web-dashboard/src/Copilot.tsx`)**:
  - Fixed a race condition where `isInitialSessionLoadRef` was cleared on initial mount while `messages` was still empty (`[]`), causing the subsequent `/api/copilot/sessions/:id` response to trigger a smooth-scroll animation (`behavior: 'smooth'`) from the very top of the transcript all the way down.
  - Switched initial session positioning to `useLayoutEffect` (before browser paint) and kept `isInitialSessionLoadRef` active until `messages.length > 0`, so opening the Copilot drawer or switching sessions displays the bottom of the latest conversation immediately without any scrolling animation.

## [3.2.6] - 2026-11-11

### Changed
- **Simplified Voice SD-WAN Path UI (`web-dashboard/src/Voice.tsx`)**:
  - Removed the redundant `SD-WAN Path` column and duplicate `Inspect All Paths` button from the **Stigix Voice Targets & QoS Telemetry** table so site names (`DC1-Ubuntu`, `BR2-Ubuntu`, etc.) and the `QUALITY` header never wrap or truncate.
  - Removed the per-card `Inspect Path` / `Refresh Path` buttons inside **Live Streams**, keeping a single **`Inspect Paths` / `Refresh Paths`** button in the **Live Streams** header that resolves all active `:6100` voice streams in one vION CLI query and displays the full-width path badge beneath each active call card.

## [3.2.5] - 2026-11-11

### Added
- **Global & Persistent Per-Target SD-WAN Path Inspection in Voice (`web-dashboard/src/Voice.tsx`, `web-dashboard/server.ts`)**:
  - Added an **`Inspect All Paths`** button in the **Live Streams** and **Stigix Voice Targets & QoS Telemetry** headers that queries `inspect flow brief` once via vION WebSocket CLI (`dstPort=6100, protocol=17`) and resolves the active SD-WAN egress path for all active voice targets in a single call.
  - Added a persistent **`SD-WAN Path`** column (with individual `Inspect` / `Refresh` action) in the **Stigix Voice Targets & QoS Telemetry** table so the resolved path for each target (`DC1-Ubuntu`, `BR2-Ubuntu`, `DC2-Ubuntu`, `StigixCloud`) remains visible even as 30s `CALL-*` streams rotate.

### Fixed
- **Strict Port & Protocol Filtering in Live Flow Resolution (`engines/sdwan_ion_cli.py`, `web-dashboard/server.ts`)**:
  - Fixed `resolve_live_flow_cli` so that when `src_port` or `dst_port` is specified (e.g., Speedtest `:9000` or Voice `:6100`) and no active flow matches that port on the vION (such as after a Speedtest has completed), it returns `flows: []` instead of falling back to unrelated flows toward the same IP (e.g., background Custom App `STX_Onprem8085-131103` on port `8085`).
  - Updated the `runGetflow` Flow Browser API fallback in `POST /api/convergence/live-path` to pass `--tcp-dst-port` / `--udp-dst-port` and `--protocol` so completed Speedtest (`XFR-*`) flows on port `:9000` are accurately retrieved from the controller API.

## [3.2.4] - 2026-11-11

### Added
- **On-Demand Live SD-WAN Path Inspection for Voice (`CALL-*`) & Speedtest (`XFR-*`) (`web-dashboard/src/Voice.tsx`, `web-dashboard/src/Speedtest.tsx`, `web-dashboard/server.ts`, `engines/sdwan_ion_cli.py`)**:
  - Added an **on-demand** `Inspect Path` / `Refresh Path` button on each active call card in the Voice **Live Streams** panel (`CALL-*`, UDP `30000+N` $\rightarrow$ `:6100`), displaying the resolved SD-WAN egress path (`BR8-INET2 → DC2-INET`), `app_id` (`rtp-base`), and `path_type` (`VPN`) without any background polling.
  - Added an **on-demand** `Inspect Live Path` / `Refresh Path` button in the Speedtest **Live Performance / Test Completed** header (`XFR-*`, TCP `:9000` or UDP/QUIC `40000+N` $\rightarrow$ `:9000`).
  - Extended `POST /api/convergence/live-path`, `runLiveFlowCli`, and `resolve_live_flow_cli` early-stop pagination to support `CALL-*` and `XFR-*` flows with `dstPort` and `protocol` (`6` TCP / `17` UDP) filtering.

## [3.2.3] - 2026-11-11

### Added
- **Prisma SASE OAuth2 Session Cache for Sub-3s vION CLI Queries (`engines/sdwan_ion_cli.py`)**:
  - Cached authenticated `prisma_sase` SDK session headers (`controller`, `tenant_id`, `_websocket_headers`, `_session.headers`) in `/tmp/stigix_sase_sdk_session.json` (`0600`, TTL 10 minutes) with automatic refresh on token expiration or `connect_failed`, eliminating ~2.5s of OAuth2 handshake overhead per CLI invocation.
- **Structured vION WebSocket CLI Execution Logging & Audit Trail (`engines/sdwan_ion_cli.py`, `web-dashboard/server.ts`)**:
  - Added `[ION-CLI]` start/completion logs in `server.ts` showing the target element, detected `software_version`, exact executed CLI command, byte count, and execution `duration_ms` (visible in the Stigix Real-Time Log Inspector and container logs).
  - Added JSONL audit logging (`/var/log/sdwan-traffic-gen/ion-cli-audit.jsonl` with `/tmp/stigix_ion_cli_audit.jsonl` fallback) recording every vION CLI command executed via WebSocket.

## [3.2.2] - 2026-11-11

### Added
- **Real-Time On-Demand Failover Path Resolution via vION WebSocket CLI (`engines/sdwan_ion_cli.py`, `web-dashboard/server.ts`)**:
  - Added `--resolve-flow` (`resolve_live_flow_cli`, `parse_inspect_flow_brief`, `resolve_wanpath_id`) to query the vION dataplane flow table (`inspect flow brief`) over the Device Toolkit WebSocket in ~2 seconds and translate `WANPATH-ID` into human-readable egress paths (e.g. `BR8-INET1 → DC1-INET` / `BR8-INET2 → DC1-INET`).
  - Integrated on-demand live path lookup into `POST /api/convergence/live-path` with automatic fallback to `getflow.py` (`monitor_flows` API), accumulating observed path changes per `CONV-*` test (`activeConvergenceLivePaths`) and persisting the sequence immediately into `convergence-history.jsonl` when the test stops.
  - Added inter-process serialization (`fcntl.flock` on `/tmp/stigix_ion_cli.lock`), pager early-stop (`'q'`) as soon as the target `src_port` row is received, and 10-minute `/tmp` caching for element lookup, toolkit user verification, and site topology links.
- **Cross-Version vION CLI Resilience (`6.5`, `6.8`, `7.x`) (`engines/sdwan_ion_cli.py`, `mcp-server/tests/test_sdwan_phase3.py`)**:
  - Added `software_version` detection on target elements, intra-WebSocket command fallback ladders (`build_command_fallbacks`), and per-version capability caching (`/tmp/stigix_ion_capabilities.json`).
  - Replaced positional column slicing in `parse_inspect_flow_brief` with regex head/tail anchors (`_FLOW_HEAD_RX` and `_FLOW_TAIL_RX`) and continuation-line reassembly so 200-column wrapped multi-word policy names (`Allow Lan to Over\nlay`) and future ION OS column additions never break `WANPATH-ID` extraction.

## [3.2.1] - 2026-11-10

### Fixed
- **WebSocket vION CLI Handshake, Pager & Toolkit Username (`engines/sdwan_ion_cli.py`)**:
  - Shortened the auto-provisioned Device Toolkit username from `stigix-ai-toolkit` to `stigix-ai` (9 chars) to satisfy the Prisma SD-WAN controller `LOGIN_ID_CONSTRAINT_LENGTH` constraint.
  - Passed `user_agent_header` explicitly to `websockets.asyncio.client.connect` and removed duplicate `User-Agent` / `Authorization` headers so the SASE gateway accepts the WebSocket upgrade without `HTTP 401 DEF_401`.
  - Extended `MORE_RX` to match vION percentage pagers (`(14%)[Press space to continue, 'q' to quit.]`) in addition to `--More--`, and added `app` / numeric `protocol` normalization for `inspect network-policy lookup`.
- **Controller Views `events_query` Schema, L3 `lan_prefixes` & Policy Rule Name Lookup (`engines/sdwan_controller_views.py`)**:
  - Fixed `events_query` payload to pass top-level `severity: ["critical", "major", "minor"]` and `query.site` so `get_prisma_ops_view(view="events")` returns HTTP 200 instead of HTTP 400.
  - Included routed L3 LAN/Loopback interface prefixes with `scope: global` in `view_site_config` `lan_prefixes` (preventing false-positive empty `lan_prefixes` reports on ION 1200-S / vION branches).
  - Added policy rule name fallback in `view_object` so querying `networkpolicysets` by a rule name (e.g. `Hetzner via DC1`) returns the parent policy set and matched rule.
- **Executive Verdict & Concise Scorecard Formatting for SD-WAN Copilot Diagnostics (`web-dashboard/ai-copilot/ai-manager.ts`)**:
  - Added mandatory `🎯 Verdict Global` banner + 5-row scorecard and a 25–35 line conciseness rule for SD-WAN diagnostics in `buildSystemPrompt()`.

## [3.2.0] - 2026-11-10

### Added
- **Prisma SD-WAN Flow Decision Resolution (`engines/sdwan_flow_analysis.py`, `engines/getflow.py`, `mcp-server/src/lib/orchestrator.py`)**:
  - Added `FlowResolver` and `resolve_flow` to translate raw `monitor_flows` UUIDs into human-readable WAN circuits (`wan_interface`), overlay/direct paths (`chosen_path`, `allowed_paths`, `usable_paths`, `sla_filtered_paths`), and path policy rule names (`path_rule`) via `waninterfaces`, `topology(type="basenet")`, and `networkpolicyrules`.
- **Read-Only Prisma SD-WAN Controller Views (`engines/sdwan_controller_views.py`, `web-dashboard/server.ts`, `mcp-server/src/server.py`, `web-dashboard/ai-copilot/ai-tools.ts`)**:
  - Added `POST /api/prisma/controller-view` and three shared MCP & AI Copilot tools (`get_prisma_ops_view`, `get_prisma_site_config`, `get_prisma_object`) backed by a strict `ReadOnlySdk` guard, secret-key redaction, and canonical site-name matching (`BR1` <-> `Branch-01`).
  - Operational views: `site_status`, `tunnels` (sorted with down tunnels first), `interfaces` (with automatic `admin up, oper down` flagging), `bgp` (with optional prefix lists), `events`, and `metrics` (`lqm`, `bw`, `sys`).
  - Configuration & object views: site WAN circuits with `effective_probe_profile` and `probe_source`, declared `lan_prefixes` with `GLOBAL` vs. `LOCAL` scope, element `l3_forwarding` summary (`l3_lan_forwarding` & `l3_direct_private_wan_forwarding`), and UUID-resolved inspection of 22 tenant object types (`probeconfigs`, `probeprofiles`, `waninterfacelabels`, `networkpolicysets` with ordered rules, etc.).
- **Read-Only vION CLI via Controller Device Toolkit WebSocket (`engines/sdwan_ion_cli.py`, `web-dashboard/server.ts`, `mcp-server/src/server.py`, `web-dashboard/ai-copilot/ai-tools.ts`)**:
  - Added `POST /api/prisma/ion-cli` and the `run_prisma_ion_cli` tool for both MCP and internal AI Copilot to execute curated read-only `dump` and `inspect` commands on vION appliances over `wss://<controller>/sdwan/v2.0/api/elements/<id>/ws/toolkitsessions` without SSH.
  - Includes automatic tenant-level `elementusers` provisioning and rotation (`ensure_toolkit_user`), `--More--` auto-pagination, ANSI stripping, and strict read-only command validation.
- **Prisma SD-WAN & vION Diagnostic Playbook (`web-dashboard/ai-copilot/ai-manager.ts`, `mcp-server/src/server.py`)**:
  - Embedded the SD-WAN diagnostic decision tree (`l3_forwarding` branch checks, `GLOBAL` LAN prefix scope verification, Direct WAN L3 reachability probe triage, controller vs. VyOS BGP correlation, and vION CLI escalation protocol) into the AI Copilot system prompt and MCP tool documentation.

### Fixed
- **MCP Registry & Orchestrator Hardening (`mcp-server/src/lib/registry.py`, `mcp-server/src/lib/orchestrator.py`, `web-dashboard/server.ts`, `web-dashboard/registry-manager.ts`)**:
  - Guarded `RegistryClient.get_endpoint()` against empty strings or bare prefixes (`target-`, `reg-self-`, `reg-shared-`).
  - Added missing `await` calls on `self.registry.get_endpoint(agent_id)` in `generate_magic_join_token`, `list_magic_join_tokens`, `revoke_magic_join_token`, and `join_cluster_via_token`.
  - Added `GET /api/registry/onboard-command` and `GET /api/mesh/onboard-command` fallback handling, and preserved `.env` `STIGIX_REGISTRY_MODE` priority on fresh boot when `registry_mode_explicit` is not set in `system-settings.json`.

## [3.1.48] - 2026-11-09

### Fixed
- **SD-WAN Dataplane & Speedtest Multi-Row Layout & Label Bloat Elimination (`web-dashboard/src/components/navigation/HomeOverview.tsx`)**:
  - Re-balanced Card 3 ("SD-WAN Dataplane & WAN") into clean, dedicated dual-item rows (`justify-between`) with zero horizontal crowding:
    - **Header**: Title on the left, Gateway health status badge on the right.
    - **Row 1 (Underlay)**: Traffic Interface & IP on the left, SD-WAN Gateway IP on the right.
    - **Row 2 (WAN)**: Egress WAN Public IP on the left, Internet Speedtest action button on the right.
    - **Row 3 (Management & Access)**: Mgmt Interface & IP on the left, UI Access mode badge on the right.
  - Trimmed Cloudflare Tunnel badge text to `CF Tunnel` (preventing hostname bloat like `CF Tunnel (sdwanbr8.carenaje.fr)` from pushing the Speedtest button past the right card boundary), while retaining the full access hostname in the hover tooltip.

## [3.1.47] - 2026-11-09

### Added
- **Failover Test History Pinning & Retention Protection (`web-dashboard/server.ts`, `web-dashboard/src/Failover.tsx`)**:
  - Added a `pinned: boolean` attribute to failover test execution records with a new endpoint `POST /api/failover/history/:testId/pin` to toggle pinning.
  - Pinned failover test records are permanently immune from automated retention purging (`cleanupFailoverHistory`), which retains up to 50 unpinned runs and 30 days of data.
  - Added interactive pin toggle buttons on failover history cards and table rows, visual pinned status badges, and a "Pinned Only" filter toggle in the Failover UI.

### Fixed
- **Zero-Truncation Layout for Underlay Dataplane Traffic IP & PoC Group ID (`web-dashboard/src/components/navigation/HomeOverview.tsx`)**:
  - Re-architected Card 3 ("SD-WAN Dataplane & WAN") row structure: Row 1 now strictly hosts Traffic Interface & Local Dataplane IP and SD-WAN Gateway IP with `shrink-0` and zero truncation. Re-located the Speedtest trigger button to Row 2 alongside UI Access / Management info.
  - Set `PoC Group: #{poc_id}` in Card 1 ("Cloudflare Registry") to `shrink-0` to guarantee the tenant TSG ID is never truncated, applying graceful truncation to the Edge PoP city label if horizontal space is constrained.

## [3.1.46] - 2026-11-03

### Fixed
- **Zero-Layout-Shift Live LQM Telemetry Refresh in SD-WAN Overlay Tunnel Inspector (`web-dashboard/src/Topology.tsx`)**:
  - Locked the height and layout structure of the floating SD-WAN Overlay Tunnel Inspector modal so that the asynchronous LQM telemetry probe (`probeLiveTunnelLqm`) updates `RTT LATENCY`, `LOSS (IN / OUT)`, `JITTER (IN / OUT)`, and `LINK MOS (IN / OUT)` values in-place without resizing or shifting any modal fields.
  - Always render the 2-line diagnostic status banner, VEP endpoint rows, and 4-column LQM telemetry strip from the initial click (`...` placeholders while probing), and moved the shared-circuit `EST.` badge inline on the `RTT LATENCY` header cell.
  - Preserved already-populated tunnel metadata (`status_reason`, `status_reason_code`, `status_reason_detail`, `uptime_sec`, `flap_count`, `cipher`, `keepalive_interval_ms`, `anynet_type`, `local_vep_id`, `peer_vep_id`) during live LQM refreshes.

## [3.1.45] - 2026-11-03

### Fixed
- **SD-WAN Overlay Tunnel Live Inspection HA Cluster Standby vs. `PEERING_CORE_DOWN` False Positive (`web-dashboard/server.ts`, `engines/getflow.py`, `Scripts/getflow.py`)**:
  - Fixed a false-positive `PEERING_CORE_DOWN` (`Core Peering is down in DC`) overwrite in `GET /api/topology/vpn-link/:vpnId/inspect` when inspecting `INACTIVE` (`usable: false`) tunnels terminating on standby HA Datacenter routers (e.g. `DC1-R2`, `DC2-R2`). Previously, `server.ts` matched non-`Established` BGP peers across both endpoints without filtering for Hub/DC role, causing down spoke/branch BGP peers (e.g. `BR1`) to overwrite the standby status reason ~1 second after opening the modal.
  - Scoped Core BGP peer checks strictly to the Hub/DC ION element (`element_id`) terminating the tunnel and only trigger `PEERING_CORE_DOWN` when that Hub/DC element has at least one down Core BGP peer (`direction !== 'wan'`) **and** zero (`0`) `Established` Core BGP sessions.
  - Unified live tunnel inspection fallback reason strings and codes (`STANDBY_NOT_USABLE`, `STANDBY_USABLE`, `FORWARDING_ACTIVE`) in `server.ts` with `getflow.py` to prevent UI banner flickering on modal open.

### Added
- **Node Operating Modes & Data-Plane Architecture Documentation & Visual Decks (`docs/NODE_MODES_AND_CAPABILITIES.md`, `docs/stigix-modes-datasheet.html`, `docs/stigix-modes-slides.html`, `docs/stigix-architecture-blueprint.html`, `docs/images/stigix-node-modes-architecture.png`)**:
  - Added comprehensive reference documentation, interactive HTML datasheet, 4-slide presentation deck, and Cyber-Neon blueprint diagrams detailing Stigix Sender/Receiver data-plane capabilities across Standalone, Mesh Peer, and Mesh Leader modes.

## [3.1.44] - 2026-11-02

### Fixed
- **Clean-Slate VoIP Call Counter Reset on Instance Startup & Provisioning State Isolation (`engines/stigix-go/voice.go`, `web-dashboard/server.ts`, `web-dashboard/provisioning-manager.ts`)**:
  - Restored the startup clean-slate reset in the V3 Go voice engine (`runVoiceEngine`) and dashboard server startup (`VOICE-INIT`) so `state.counter = 0`, `state.total_calls = 0`, and `voice-stats.jsonl` are reset whenever a container instance starts, ensuring every session starts cleanly at `CALL-0001` and `Total Calls: 0`.
  - Excluded `state` from `sanitizeForProvisioning()` and preserved each Peer's local `state` (`counter`, `total_calls`) and local `control` runtime state during `voice-config` fleet bundle synchronization (`applyGlobalBundle`) and JSON config import (`POST /api/voice/config/import`).

## [3.1.43] - 2026-11-02

### Fixed
- **Cumulative VoIP Total Calls Counter vs. 100-Call QoS Sliding Window (`engines/stigix-go/voice.go`, `engines/voice_orchestrator.py`, `web-dashboard/server.ts`, `web-dashboard/src/Voice.tsx`)**:
  - Added a monotonic `state.total_calls` counter in `voice-config.json` (auto-initialized from existing `state.counter` for seamless continuity on running nodes and unaffected by the 10,000-call source-port cyclic wrap-around) while preserving the 100-call sliding window (`readVoiceStatsWindow(200)`) for real-time QoS averages (MOS, Loss, Latency, Jitter, RTT Min/Max).
  - Unified `/api/admin/system/dashboard-data` and `/api/admin/system/live-status` to use fast non-shell tail reads of the last 200 lines of `voice-stats.jsonl` and expose `totalCalls`, eliminating the 30-line truncation in Remote Peer View and displaying `• QoS Window: Last 100 calls` in the Voice telemetry table header.

## [3.1.42] - 2026-10-29

### Changed
- **100% WebSocket Control Plane Strict Mode & Out-of-Band Heartbeat Watchdog Auto-Heal (`web-dashboard/server.ts`, `web-dashboard/local-registry-server.ts`, `web-dashboard/registry-manager.ts`, `web-dashboard/fleet-tunnel.ts`, `web-dashboard/src/Fleet.tsx`)**:
  - **Out-of-Band Heartbeat Watchdog Auto-Heal**: When the Leader receives a `POST /api/registry/register` heartbeat from a Spoke that lacks an active WebSocket tunnel (`!fleetTunnelManager.hasTunnel(...)`), the Leader replies with `force_tunnel_reconnect: true`. Upon receiving this signal, the Spoke immediately recycles and redials its outbound WebSocket client (`fleetTunnelManager.forceReconnectSpokeTunnel()`) with a 15-second cooldown guard.
  - **Removed Legacy Direct HTTP Proxy Fallbacks**: Eliminated all unencrypted `http://<peer.ip_private>:8080` fallbacks in `/api/gateway/:peerId/*`, `POST /api/fleet/bulk-action`, and `tcpAppManager.multicastManager` (`nodeForwarder`). All Leader-to-Spoke and Spoke-to-Spoke control-plane operations now strictly require an active WebSocket tunnel (`↘️ INBOUND WS` or `↗️ OUTBOUND WS`) and fail fast (`503 Service Unavailable`) when disconnected.
  - **Transparent Control Plane Health in Fleet UI**: Replaced the misleading `🌐 Direct HTTP` badge and green dot when `peer.has_tunnel` is false with an amber pulsing indicator (`bg-amber-400 animate-pulse`) and `⚠️ TUNNEL DOWN` badge indicating that out-of-band heartbeats are active while the WebSocket tunnel auto-heals.

## [3.1.41] - 2026-10-29

### Fixed
- **Perpetual WebSocket Reverse Tunnel JWT Renewal & Socket.IO v4 Lockup Recovery (`web-dashboard/fleet-tunnel.ts`)**:
  - Replaced the static `auth: { token, ... }` handshake object in `connectSpokeOutbound()` and `dialOutboundPeer()` with a dynamic Socket.IO v4 `auth: (cb) => { ... }` callback that mints a freshly signed 24h JWT on every initial connection and future reconnection attempt, preventing 24-hour uptime tunnel expirations when Cloudflare or intermediate proxies recycle long-lived WebSockets.
  - Added self-healing recovery in `syncSpokeOutboundTunnel()`, `connect_error`, and `disconnect` handlers to detect and recycle inactive Socket.IO client instances (`socket.active === false` after server middleware rejection or `io server disconnect`) so outbound reverse tunnels never permanently stall.
- **Cluster Enrollment Heartbeat Resilience Override (`web-dashboard/registry-manager.ts`)**:
  - Added a self-healing guard in `RegistryManager.start()` that overrides a stale `"registry_mode": "standalone"` setting in `system-settings.json` to `"peer"` whenever the node has an active cluster enrollment (`cluster-enrollment.json`) or static controller (`static-leader.json`), ensuring fallback HTTP heartbeats remain active.

## [3.1.40] - 2026-10-28

### Improved
- **State-Aware Fleet Bulk Orchestration Bar & Live Voice/IoT Indicators (`web-dashboard/src/Fleet.tsx`, `web-dashboard/local-registry-server.ts`, `web-dashboard/server.ts`)**:
  - Added live engine state pills (`● ON` / `○ OFF` for single selection, `N/M ON` for multi-node selection) and state-aware button highlighting across **Traffic**, **Voice**, **IoT**, **Probes**, and **Force Sync** (`N behind`) in the Bulk Orchestration Bar.
  - Updated the **VOICE** column in the Fleet table to display `▶ <MOS>` / `▶ Active` when `voice_active` is true and `■ Stopped` (with last MOS in tooltip) when stopped.
  - Updated the **TRAFFIC / IoT** column to display `IoT <running>/<total>` when active and `IoT Off (<total>)` when configured devices are stopped.
  - Added immediate in-memory `patchInstanceSummary()` on the Leader after bulk action execution so engine states update instantaneously even on older Spokes.

## [3.1.39] - 2026-10-28

### Fixed
- **Fleet Bulk Actions Payload & Tunnel Gateway Token Injection (`web-dashboard/server.ts`, `web-dashboard/src/Fleet.tsx`)**:
  - Fixed a payload property mismatch (`peer_ids` vs `peers`) in `POST /api/fleet/bulk-action` that returned `no_peers_selected` when triggering bulk actions from the Fleet Orchestration Bar.
  - Added signed gateway bearer token headers (`Authorization: Bearer <token>`, `x-gateway-source: stigix-leader`) and multi-key tunnel resolution (`instance_id`, `site`, `ip_private`) when forwarding bulk actions over WebSocket reverse tunnels.

## [3.1.38] - 2026-10-28

### Added
- **Fleet Bulk Actions & Multi-Node Orchestration (`web-dashboard/src/Fleet.tsx`, `web-dashboard/server.ts`, `web-dashboard/fleet-tunnel.ts`)**:
  - Added multi-node selection checkboxes (`Select All`, per-row selection, and a 1-click **Select Spokes** filter button) to the Fleet Discovery & Status table.
  - Added a contextual **Bulk Orchestration Bar** directly above the peers table to execute parallel control-plane actions (`POST /api/fleet/bulk-action`) across selected nodes: **Traffic** (`Start` / `Stop`), **Voice** (`Start` / `Stop`), **IoT Emulation** (`Start All` / `Stop All`), **DEM Connectivity Probes** (`Resume` / `Standby`), and **Config Sync** (`Force Sync`).
  - Added `{ all: true }` support to `/api/iot/start-batch` and `/api/iot/stop-batch`, exposed `iot_active` / `iot_running_count` / `iot_total_count` in peer telemetry summaries, added an `IoT (running/total)` badge in the Fleet Traffic column, and wired `Behind (N)` config drift badges for 1-click per-node sync.
  - Added `refreshPeersTelemetry()` in `FleetTunnelManager` to immediately query `peer:query_status` over active WebSocket tunnels after bulk operations.
- **Centralized Fleet Live Timeline (`web-dashboard/local-registry-server.ts`, `web-dashboard/fleet-tunnel.ts`, `web-dashboard/server.ts`, `web-dashboard/src/Fleet.tsx`)**:
  - Added an edge-triggered in-memory event ring buffer (200 events max) in `LocalRegistryServer` tracking real-time transitions across 4 categories (`tunnel`, `config`, `sla`, `engine`) and 4 severities (`info`, `success`, `warning`, `critical`).
  - Added a 1-line **Live Feed** event ticker beneath the Fleet header and a right-side **Slide-Over Timeline Drawer** (`GET /api/fleet/events`, `DELETE /api/fleet/events`) with category and site filters, clear history action, and clickable site badges to open node detail modals.

## [3.1.37] - 2026-10-27

### Improved
- **IoT Sample Dataset 1-Click Direct Import & Download (`web-dashboard/src/Iot.tsx`, `web-dashboard/server.ts`, `iot/Sample/iot-devices-sample.json`, `sample config/iot-devices.json`)**:
  - Updated the bundled IoT sample configuration with the 100-device Palo Alto IoT & CVE vulnerability dataset (`iot-devices-2026-10-27.json`).
  - Added `GET /api/iot/config/sample` and `POST /api/iot/config/import-sample` backend endpoints so sample datasets work offline inside the container without relying on external raw GitHub URLs.
  - Enhanced the **Import** dropdown in **IoT Device Simulation** with a dedicated **Sample Dataset (100 Devices)** card offering both **Import Directly** (1-click load into Stigix) and **Download** (`iot-devices-sample.json`), and wired the footer **Sample JSON** button to download the file directly instead of opening raw text in a browser tab.

## [3.1.36] - 2026-10-27

### Fixed
- **Configuration & Data Export Filenames Across All Modules (`web-dashboard/server.ts`, `web-dashboard/src/utils/download.ts`, `Iot.tsx`, `Settings.tsx`, `Vyos.tsx`, `Voice.tsx`, `CustomApps.tsx`, `Security.tsx`, `Topology.tsx`, `ChangeGuard.tsx`, `LiveEvents.tsx`, `LogViewer.tsx`, `MulticastOverlayTab.tsx`)**:
  - Fixed a Chrome download issue where exporting JSON/CSV/TXT configurations (IoT devices, Traffic applications, Connectivity probes, Stigix targets, VyOS configs/sequences, Voice profiles, Custom TCP Apps, Security profiles/results, Engine state backups) over HTTP produced raw `blob:` UUID filenames without extension (e.g., `b57faa85-d9f7-4f8e-acb8-6acfb2`) due to synchronous `URL.revokeObjectURL()` / detached `<a>` elements and Chrome's `blob:` URL handling.
  - Added server-backed download staging endpoints (`POST /api/system/prepare-download` and `GET /api/system/download/:id/:filename`) and unified frontend `triggerFileDownload()` helper so exports always trigger native HTTP attachment downloads (`Content-Disposition: attachment; filename="..."`) with the exact `.json`/`.csv`/`.txt` filename in both local and Fleet Gateway remote views.

## [3.1.35] - 2026-10-27

### Fixed
- **Installer Port Detection & Internal Container Port Collision (`install.sh`, `web-dashboard/magic-join-manager.ts`)**:
  - Updated `find_free_port()` and `dump_process_on_port()` in `install.sh` to filter `lsof` strictly by listening TCP sockets (`lsof -nP -iTCP:$port -sTCP:LISTEN`) so outbound `CLOSE_WAIT` / `ESTABLISHED` connections to remote port `8080` (e.g. OrbStack on macOS) no longer trigger false-positive "Port 8080 is in use" warnings.
  - Excluded internal Stigix container ports `8081` (`stigix-go` SRT Light Responder) and `8082` (`stigix-go` EICAR HTTP Target) from Web Dashboard auto-port selection so `web-ui` never collides with `stigix-go` (`EADDRINUSE 0.0.0.0:8081`).
  - Updated post-install readiness probe in `install.sh` to check `http://localhost:$PORT/api/health` instead of `/` so the SRT Light Responder on `8081` cannot mask a Web UI startup failure.
  - Updated `detectLeaderEndpointsMeta()` in `magic-join-manager.ts` to use `process.env.PORT || '8080'` instead of hardcoded `:8080`.

## [3.1.34] - 2026-10-27

### Fixed
- **Light Mode Contrast in Upgrade Progress Modals & Magic Join Modal (`web-dashboard/src/Settings.tsx`, `web-dashboard/src/components/MagicJoinModal.tsx`)**:
  - Replaced hardcoded translucent black surfaces (`bg-black/60`, `bg-black/10`) in the Self-Upgrade and Remote Node Upgrade modals with theme-aware backgrounds (`bg-background dark:bg-black/60`, `bg-card-secondary/60 dark:bg-black/10`) and high-contrast text (`text-text-secondary`, `text-blue-700`, `text-emerald-700`) so the Console Event Log and progress stepper are crisp in Light Mode while remaining identical in Dark Mode.
  - Fixed Light Mode badge contrast in **Magic Join** (`Primary`, `enp34s0 ★`, `virbr*` / `tailscale0` interface badges, `stigix-cli join <token>` inline code pill, `Expires` timer, and `Multi-Use` security badge) while preserving Dark Mode styling.

## [3.1.33] - 2026-10-27

### Improved
- **Magic Join Endpoint Interface Badges, Quick Presets & Persistent Selection (`web-dashboard/magic-join-manager.ts`, `web-dashboard/server.ts`, `web-dashboard/src/components/MagicJoinModal.tsx`)**:
  - Enriched `detectLeaderEndpointsMeta()` and `GET /api/fleet/join-token` (`detected_endpoints_meta`) with the Linux interface name (`eth0`, `tailscale0`, `virbr0`, etc.) and default route indicator (`★`) without restricting private/LAN interfaces.
  - Added compact 1-click endpoint selection presets (`Primary Only`, `Primary + Default NIC`, `All`) and persisted the administrator's preferred endpoint selection in `localStorage` (`stigix_magic_join_endpoints`) across modal openings.
  - Updated the generated Magic Join `curl` one-liner from `/v2/install.sh` to `/main/install.sh`.

## [3.1.32] - 2026-10-27

### Improved
- **Consolidated Custom TCP Applications Management & Streamlined Settings (`web-dashboard/src/CustomApps.tsx`, `web-dashboard/src/Settings.tsx`, `web-dashboard/src/config/navigationConfig.ts`)**:
  - Added 1-click **Duplicate Application** (`Copy`) action directly inside the main **Custom Applications** toolbar (`POST /api/custom-tcp-apps/:id/duplicate`) next to `Edit` and `Delete`.
  - Removed the redundant `Settings -> Custom TCP Apps` sub-tab (`CustomTcpSettingsTab`) from `Settings` and `navigationConfig.ts`, consolidating all Custom TCP Application CRUD, Import/Export, Prisma SD-WAN sync, and runtime controls into the dedicated **Custom Applications** view.

## [3.1.31] - 2026-10-26

### Improved
- **Maintenance Semantic Version Resolution on `v3` Channel (`web-dashboard/server.ts`)**:
  - Updated `GET /api/admin/maintenance/version` to resolve the exact semantic build version (e.g. `3.1.31`) for nodes on the `v3` channel by matching the Docker Hub `:v3` image SHA256 digest against versioned Docker Hub tags (`3.x.y` / `v3.x.y`).
  - **Settings -> Maintenance & Updates** now displays the real version number (`3.1.31`) instead of `"v3"` in **Latest v3 Build**, on the **Update To 3.1.31** button, and in the **Fleet Nodes Maintenance** table while preserving the `TAG=v3` rolling channel subscription during container recreation.

## [3.1.30] - 2026-10-26

### Security
- **Magic Join & Fleet Tunnel Control-Plane Hardening (`web-dashboard/magic-join-manager.ts`, `web-dashboard/fleet-tunnel.ts`, `web-dashboard/server.ts`)**:
  - **Scoped Node Credentials Only**: Removed legacy `jwt_secret` exposure from `POST /api/fleet/join-redeem` responses so enrolling nodes receive only their scoped `STX-NODE` credential (`node_token`).
  - **Fail-Closed Inventory & Constant-Time HMAC**: Hardened `MagicJoinManager.verifyToken()` with `crypto.timingSafeEqual` signature verification, fail-closed rejection (`ERR_JOIN_NOT_FOUND`) when a token `jti` is missing from the Leader inventory, bounded `ttlSeconds`/`maxUses`, and `0600` file permissions on `magic-join-tokens.json`.
  - **Immediate Active Tunnel Revocation**: Revoking a Magic Join token via `DELETE /api/fleet/join-tokens/:jti` now immediately disconnects any active WebSocket reverse tunnels (`disconnectPeersByTokenJti`) in addition to blocking future reconnections.
  - **TOFU Peer Identity Anti-Spoofing**: Added handshake validation preventing a peer holding a scoped token for Site A from claiming the `instanceId` or `siteName` of an already-active peer on Site B holding a different token `jti`, while preserving `install.sh` and UI site renaming compatibility.

## [3.1.29] - 2026-10-26

### Security
- **Node.js 24 LTS & Brotli `CVE-2026-111497` Security Upgrade (`stigix-all-in-one/Dockerfile`, `web-dashboard/Dockerfile`)**:
  - Upgraded container build and runtime stages from EOL Node.js 20 (`node:20-slim` / `setup_20.x`) to active **Node.js 24 LTS** (`node:24-slim` / `setup_24.x`, `>= 24.22.1`) to remediate **CVE-2026-111497** (CVSS 4.0 **9.2 Critical** Out-of-Bounds Write in the bundled Google Brotli C decoder).
  - Added `apt-get upgrade -y` during container image builds so Debian system libraries (including `libbrotli1`) receive the latest upstream security patches.

### Improved
- **Failover `TEST HISTORY` First-Line Path Alignment (`web-dashboard/src/Failover.tsx`)**:
  - Moved the SD-WAN Egress Path / Multi-Path Summary badge onto the first line of each `TEST HISTORY` row right next to the target label (`[CONV-XXXX] Target › [⇄ Path]`) and enforced `whitespace-nowrap` across row metadata and `MAX BLACKOUT (Ns)` so multi-hop failover rows never wrap onto a 3rd line.

## [3.1.28] - 2026-10-26

### Improved
- **Multi-Path Failover Sequence Display & Compact PoC Layout (`web-dashboard/src/Failover.tsx`)**:
  - **Smart Summary Badge in `TEST HISTORY`**: Replaced arbitrary `260px` mid-path truncation on multi-hop failover paths (`path_history.length > 2`) with a single-line summary (`1st Path ➔ … (N paths) ➔ Final Active Path`) that preserves both the initial path and final active egress path without overflowing into adjacent columns or increasing row height (with full hop-by-hop sequence in the tooltip).
  - **Horizontal Full-Width `Failover Path Sequence` Bar in Expanded PoC Analysis**: When a test captures multiple SD-WAN paths (`path_history.length > 1`), the 4 KPI cards (`Uplink Loss`, `Downlink Loss`, `Avg Latency`, `Jitter (ms)`) remain in a compact 4-column row (`sm:grid-cols-4`) while `Failover Path Sequence (N)` renders underneath as a slim full-width horizontal strip (`1 ... ➔ 2 ... ➔ 3 ... ➔ 4 ... ACTIVE`), eliminating vertical card stretching.

## [3.1.27] - 2026-10-26

### Changed
- **Go Native Engine (`stigix-go`) Promoted to Default on All New Installs (`.env.example`, `install.sh`, `docker-compose*.yml`, `web-dashboard/server.ts`, `web-dashboard/iot-manager.ts`, `web-dashboard/src/Settings.tsx`)**:
  - Enabled `ENABLE_GO_ENGINE=true` by default across `.env.example`, `install.sh`, `docker-compose.yml`, `docker-compose.bridge.yml`, `docker-compose-latest-beta.yml`, and `docker-compose-latest-beta.bridge.yml` while preserving 1-click live hot-switching to the Legacy Python+Bash engine (`Settings -> System -> Engine Runtime`).
  - Updated `runRestart` in `web-dashboard/server.ts` so UI soft restarts only restart the active runtime (`stigix-go` vs `traffic-gen voice-gen voice-echo`) instead of `supervisorctl restart all`.
  - Updated `IoTManager` initial default to `'go'` when `/usr/local/bin/stigix-go` is present, and updated the `Settings -> System` Engine Runtime cards to present **⚡ Go Native Engine (`stigix-go`)** as `Default` and **🐍 Legacy Engine (Python + Bash)** as `Fallback`.
  - Updated `install.sh` default `REPO_URL` to `main` (`${STIGIX_BRANCH:-main}`) and synchronized `v3` into `main` for multi-arch (`AMD64` + `ARM64`) `:stable` / `:latest` releases.

## [3.1.26] - 2026-10-25

### Improved
- **Failover Lab UX & Telemetry Polish (`web-dashboard/src/Failover.tsx`, `web-dashboard/targets-manager.ts`)**:
  - **Automatic Self-Target Filtering**: Preserved `meta.self` when merging targets in `getMergedTargets()` and automatically filtered out the local/active node (`reg-self-*`, `detected_ip`, `activePeer`) from Failover Lab targets to prevent accidental loopback tests.
  - **Contextual Single `Play` / `Stop` Target Action**: Replaced dual side-by-side `Play` + `Stop` buttons on every target card with a single contextual action button (`▶` Play when idle $\rightarrow$ `■` red Stop when a test is running on that target).
  - **Compact Live Directional Drops (`↑tx ↓rx`)**: Added a compact inline `(↑tx ↓rx)` directional breakdown next to `Drops` in the Live Test header whenever drops occur and server echo telemetry (`server_received`) is available.
  - **SLA-Aware `MAX BLACKOUT` Coloring & Threshold Fix**: Fixed millisecond vs second threshold comparison on the live `MAX BLACKOUT` KPI and applied dynamic SLA coloring (`emerald` at `0ms` / `< good`, `amber` `< degraded`, `orange` `< critical`, `red` $\ge$ `critical`) across both the Live Test panel and `TEST HISTORY` table.
  - **Full-Color `TEST HISTORY`, Inline `Egress Path` & Quick Verdict Filters**: Removed `opacity-50 grayscale` dimming on `TEST HISTORY` during active tests, surfaced `egress_path` / `path_evolution` badges directly inside each history row, and added 1-click verdict filter pills (`All`, `Good / Perfect`, `Outages`).
- **Dedicated `Reachability Matrix` Navigation Item (`web-dashboard/src/config/navigationConfig.ts`, `web-dashboard/src/App.tsx`, `web-dashboard/src/ConnectivityPerformance.tsx`, `web-dashboard/src/components/navigation/KeyboardShortcutsModal.tsx`)**:
  - Promoted `Reachability Matrix` to a first-class entry under the `Validate` navigation rail (with `G then M` keyboard shortcut) while keeping the `Probes Catalog` / `Reachability Matrix` cross-switcher inside DEM (`ConnectivityPerformance`).

## [3.1.25] - 2026-10-25

### Improved
- **SD-WAN Bidirectional Reachability Matrix 2.0 — NOC Edition (`web-dashboard/server.ts`, `web-dashboard/src/components/ReachabilityMatrix.tsx`)**:
  - **Off-Net Cloud Anchor & RFC1918 NAT Intelligence (`StigixCloud`)**: Classified public IP nodes (`142.132.193.157`, `StigixCloud`) as `CLOUD` anchors instead of `HUB`s, prevented public Cloud nodes from generating futile auto-mesh ICMP probes toward private RFC1918 (`192.168.x.x`) peers, classified `Cloud -> On-Net (RFC1918)` cells as `POLICY_EXCLUDED` (`RFC1918 NAT / Off-Net Bypass`), and evaluated `On-Net -> Cloud` cells on their Egress (`Fwd`) SLA (`☁️ Egress OK` when reachable, `Egress DOWN` only when `Fwd` is genuinely unreachable such as `BR5 -> StigixCloud`), eliminating 12 false-positive `Return Blocked` / `Fwd Blocked` red alerts.
  - **On-Net (`6x6`) vs `+ Cloud` (`7x7`) Scope Toggle**: Added a 1-click `Scope` switcher (`🏢 On-Net` vs `☁️ + Cloud`) in the filter bar so operators can inspect either the pure private SD-WAN Fabric or include public Cloud egress anchors.
  - **Independent Per-Direction SLA Coloring & Proportional Asymmetry Micro-Bar**: Colored `Fwd` and `Rev` latencies independently according to each direction's own SLA health (`emerald` / `amber` / `red`) so asymmetric cells (e.g. `Fwd: 150ms` in red vs `Rev: 2ms` in emerald) immediately pinpoint which direction is degraded, added a 2-segment proportional RTT bar inside each cell, and displayed `SLA • Δ Xms` when an SLA breach is accompanied by high asymmetry.
  - **Symmetric Mirror Highlighting (`⇄ Mirror`), Interactive Diagonal & Node Focus**: Hovering any cell `(A, B)` highlights row `A`, column `B`, and outlines the symmetric mirror cell `(B, A)` across the diagonal with a cyan `⇄ Mirror` badge; diagonal `(Node, Node)` cells now summarize each site's average outbound latency and `SLA OK` peer ratio; clicking any site header, diagonal cell, or top KPI card focuses/filters the grid.
  - **Visual Bidirectional Path Diagram & Perspective Flip in Modal**: Added a visual `Source ⇄ Target` flow diagram and a 1-click `Flip to Target -> Source` button inside the pair inspection modal.

## [3.1.24] - 2026-10-25

### Improved
- **DEM Dashboard Polish Pack (`web-dashboard/src/ConnectivityPerformance.tsx`)**:
  - **Time-Bucketed `EndpointTypeGraph` Sparklines & Fixed `[0, 100]` Y-Axis**: Replaced raw last-50 alternating probe samples in `Performance Trends by Type` with time-bucketed averaging across probes of the same category (`HTTP/HTTPS`, `PING`, `DNS`, `UDP`, `STIGIX CLOUD`) and anchored the Y-axis to `[0, 100]`, eliminating artificial `100 -> 0 -> 100 -> 0` sawtooth oscillations when a category contains both UP and DOWN endpoints.
  - **`GlobalScoreTrendChart` Axis Fix & Dynamic Health Color Alignment**: Fixed left Y-axis tick clipping (`width={28}`, `margin.left=0`), synchronized the trend curve/gradient color with the `GlobalExperienceGauge` health severity (`emerald` $\ge 80$, `cyan` $\ge 65$, `amber` $\ge 50$, `red` $< 50$), suppressed redundant `Min`/`Max` reference lines when the score is flat, and colored the `Min` reference line by its actual severity.
  - **Compact Scrollable `Unstable & Down Probes` Column**: Capped the right-hand `Unstable & Down Probes` list height (`max-h-[215px]`) with compact cards so 5+ down endpoints scroll cleanly without stretching the top analytics row.
  - **Interactive Type Trend Cards & `TCP` Counter Badge**: Made all 5 `EndpointTypeGraph` cards clickable to toggle `Probes Catalog` filtering (`HTTP/HTTPS`, `PING`, `DNS`, `UDP`, `CLOUD`), and added a clickable `+N TCP probes` badge in the section header so total configured probe counts are 100% accounted for.

## [3.1.23] - 2026-10-25

### Fixed
- **Speedtest Chart, Tooltip, Axis & KPI Color Unification (`web-dashboard/src/Speedtest.tsx`)**:
  - **Preset Evolution & Baseline Comparison**: Added an inline legend (`Throughput (Mbps)` in violet, `RTT / Jitter (ms)` in cyan), colored left and right Y-axis ticks to match their respective curves, updated the `Baseline Avg` KPI pill to violet (`text-violet-400`), and aligned the hover tooltip so `Throughput` uses a violet indicator dot and text (`text-violet-400`) while `RTT / Jitter` uses cyan (`text-cyan-400`).
  - **Live Performance Chart**: Changed the `RTT` dashed curve from violet (`#8b5cf6`) to cyan (`#06b6d4`) so it matches the `Latency (RTT)` KPI card, History table, Preset Evolution chart, and Test Details modal, and styled `TCP Window` in indigo (`text-indigo-400`).
  - **Test Details Modal**: Harmonized `Sent (Mbps)` to emerald (`#10b981`) and `Received (Mbps)` to blue (`#3b82f6`) across the legend, area fills, and tooltip so they match the main `Live Performance` chart.

## [3.1.22] - 2026-10-25

### Improved
- **Speedtest Full-Width History Layout, Collapsible Advanced Options & Table Polish (`web-dashboard/src/Speedtest.tsx`)**:
  - **2-Column Aligned Top Row & Full-Width History Table**: Aligned the left `Bandwidth Test` configuration card and right `Live Performance` panel to equal height (`items-stretch` with dynamic `flex-1 min-h-[256px]` chart container), and moved the `Bandwidth Test History` card below to span 100% full width across the page, eliminating wasted space under the left sidebar.
  - **Collapsible Advanced Options Drawer in Custom Mode**: Grouped `DSCP / TOS`, `Src Flow Port`, `Congestion`, and `PSK` under a compact `Advanced Options` toggle (with active badges when custom values are configured) to keep `Custom` mode vertically compact.
  - **Removed Redundant UI Clutter & Single-Line Timestamps**: Removed the `Testing Note` info card under the configuration panel, removed the duplicate `ExternalLink` action button from History rows (since clicking any row opens `Test Details`), and enforced single-line formatting (`whitespace-nowrap`) for date and time stamps in the `Sequence Id` column.

## [3.1.21] - 2026-10-25

### Added
- **Speedtest Use-Case Presets, Fleet Synchronization & Baseline Trend Evolution (`web-dashboard/src/Speedtest.tsx`, `web-dashboard/server.ts`, `web-dashboard/provisioning-manager.ts`, `web-dashboard/src/Settings.tsx`)**:
  - **Built-in & Custom Use-Case Presets**: Added 5 built-in application & WAN benchmark reference profiles in Custom mode (`WAN Max Capacity`, `Transactional / ERP`, `Voice / Video (EF)`, `Cloud Backup / Bulk`, `Modern Web / QUIC`) plus inline creation, update, reset-to-baseline, and deletion of custom operator presets (`config/xfr-presets.json` via `GET/POST/DELETE /api/xfr/presets`).
  - **Leader-to-Fleet Global Provisioning (`xfr-presets`)**: Integrated custom Speedtest presets into the Mesh Global Provisioning engine (`provisioning-manager.ts` and `Settings.tsx`), automatically propagating saved or updated custom presets from the Leader to all connected Spokes with revision tracking and diff auditing.
  - **Preset Tagging & Baseline Trend Evolution**: Persisted `preset_id` and `preset_name` on every Speedtest job record (`xfr_jobs.jsonl`), displaying preset badges across the Live Performance banner, Bandwidth Test History table, and Test Details modal. Added a **Preset Filter Pill Bar**, target filter, and interactive **Preset Evolution & Baseline Comparison** chart (`Baseline Avg`, `Peak Run`, `Avg RTT/Jitter`, and `Latest vs Avg` delta %) to track preset performance over time.

## [3.1.2] - 2026-10-25

### Added
- **Idle Tab Wake-Up Resynchronization, Session Guard & Container Version Drift Auto-Reload (`web-dashboard/src/App.tsx`, `web-dashboard/src/PeerContext.tsx`, `web-dashboard/src/Speedtest.tsx`)**:
  - **Global Fetch Session & Auth Guard**: Added a global `window.fetch` wrapper that intercepts local `/api/*` responses to detect expired 24h Stigix JWT tokens (`401` or `text/plain` `403` from `authenticateToken`) across all views and Remote Peer contexts, returning cleanly to the Login screen instead of leaving stale UI state. Also detects upstream IdP / Cloudflare Access HTML login responses or redirects on core JSON endpoints and triggers an automatic page reload.
  - **Container Version Drift Detection**: Polls `/api/version` (`no-store`) every 60s and on tab wake-up, automatically reloading the browser tab (when no active test is running) if the underlying Stigix container was upgraded while the tab was open.
  - **Tab Wake-Up & Sleep Recovery (`stigix:wakeup`)**: Added `visibilitychange`, `focus`, `online`, and a 3s heartbeat time-jump detector (`elapsed > 20s` after laptop sleep or browser tab throttling) with a 5s debounce to immediately resynchronize dashboard state, peer lists, target reachability, and latest Speedtest history.

## [3.1.1] - 2026-10-24

### Improved
- **Quiet-Healthy Topbar & Dedicated Diagnostics Action (`web-dashboard/src/components/health/SystemHealthBadge.tsx`, `web-dashboard/src/components/navigation/HomeOverview.tsx`)**:
  - Implemented an **"Alert-Only" (Quiet-Healthy)** UX pattern for the topbar health indicator: the prominent green `100% HEALTH` badge is now hidden when overall system health is nominal (score ≥ 95% and status healthy), eliminating visual redundancy with the Home overview matrix and reclaiming ~130px in the top header.
  - The badge dynamically reveals itself with animated pulse and ping indicators only when an actual incident or degradation occurs (`WARNING` in amber or `CRITICAL` in rose), immediately alerting operators from any tab.
  - Added a dedicated "Diagnostics" button to the Home page header banner next to Search and Refresh, providing direct on-demand access to the full 360° System Health Matrix modal.

## [3.1.0] - 2026-10-24

### Changed
- **Stigix v3.1.0 Minor Milestone Release (`VERSION`, `web-dashboard/VERSION`, `engines/VERSION`, `web-dashboard/package.json`, `README.md`)**:
  - Consolidated the `3.0.x` evolution series (`3.0.0` through `3.0.100`) into the **`3.1.0`** minor release milestone.
  - Highlights of the `3.1.0` milestone include:
    - **Adaptive Mesh WebSocket Control Plane**: Auto-calibrated SLA thresholds across LAN, SD-WAN/IPsec overlays, WAN, and Cloud Relay (Cloudflare Tunnel), with smoothed EWMA RTT, Head-of-Line (HoL) spike dampening, RFC 3550 jitter, floor/peak RTT tracking, and full disconnect diagnostics.
    - **Zero-Touch Custom TCP Applications**: Authoritative fleet-wide client/server workload synchronization with local operator override preservation and race-free socket initialization.
    - **Real-Time Fleet Provisioning Push**: Instant WebSocket broadcast for Enterprise CA Certificates, Custom Applications, and global bundles across all connected Spokes.
    - **Hardened Fleet Security & Fast CI Pipeline**: Scoped node tokens, high-entropy cluster realm protection, and 3-minute AMD64 release tag builds decoupled from multi-arch stable promotion.

## [3.0.100] - 2026-10-24

### Improved
- **Fleet WebSocket Disconnect Reason Visibility (`web-dashboard/src/Fleet.tsx`)**:
  - Enhanced the "Session Stability" card in the Fleet node drawer to display the complete disconnect reason (e.g. `transport close`, `ping timeout`) without CSS text truncation (`truncate`).
  - Rendered disconnect details into a structured view with timestamp and a dedicated, selectable monospace badge (`Reason: <reason>`).
  - Added the exact disconnect reason to the table hover tooltip on the Fleet reconnects count badge.

## [3.0.99] - 2026-10-24

### Fixed
- **Custom TCP Zero-Touch Client Auto-Start & Manual Override Propagation (`web-dashboard/provisioning-manager.ts`, `web-dashboard/custom-tcp-apps/tcp-app-manager.ts`)**:
  - Fixed a bug in `provisioning-manager.ts` where global application bundles synced from the Leader discarded `gApp.startup` by prioritizing stale local configurations (`localApp.startup || gApp.startup`), preventing `startClientWorkload: true` (Auto-Start Traffic) from propagating to peer nodes across the mesh.
  - Implemented authoritative synchronization for `startup.startClientWorkload` and `startup.startListener` in `mergedApps` while respecting explicit local operator overrides (`manualOverride.clientStopped` and `manualOverride.listenerStopped`).
  - Added immediate client autostart invocation in `saveApplication` (`tcp-app-manager.ts`) when saving an application locally with `startClientWorkload: true` and active peers.
  - Tracked and persisted `manualOverride.clientStopped` when an operator explicitly clicks "Stop Client", preventing background global bundle syncs from restarting the client workload against the operator's intention until "Start Client" is clicked.

## [3.0.98] - 2026-10-24

### Fixed
- **Startup Race Condition & Port Conflict Resolution for Custom TCP Applications (`web-dashboard/custom-tcp-apps/tcp-app-manager.ts`, `web-dashboard/server.ts`)**:
  - Fixed a race condition where tunnel synchronization (`hotReload`) triggered before `tcpAppManager.init()` had completed, causing duplicate `TcpServerRuntime` instances to be registered while leaving orphaned listening sockets bound to ports (8083, 8085, 8096, etc.), leading to false `Port occupied on the host` errors on restart.
  - Added an early `isInitialized = true` assignment in both `init()` and `hotReload()` to prevent overlapping instantiation cycles.
  - In `init()`, existing application runtimes are now preserved and updated via `updateConfig(app)` instead of clobbering with new unstarted instances.
  - Added listener status pre-checks in `autoRestart` so `startListener()` is skipped if the app's TCP socket is already bound.
  - Added safe cleanup of previous `serverRuntime` and `clientRuntime` before re-registering an application in `registerAppInstance()`.
  - Sequenced `tcpAppManager.init()` before `registryManager.start()` in `server.ts` to ensure local sockets are bound before fleet tunnel connections and inbound provisioning bundles can race.

## [3.0.97] - 2026-10-24

### Added
- **Adaptive WebSocket Control Plane KPIs & Path Auto-Calibration (`web-dashboard/fleet-tunnel.ts`, `web-dashboard/local-registry-server.ts`, `web-dashboard/server.ts`, `web-dashboard/src/Fleet.tsx`)**:
  - Added per-peer overlay path auto-classification (`lan`, `wan`, `cloud_relay`) with automatic promotion from `lan` to `wan` when RFC1918 private IPs traverse an SD-WAN/IPsec overlay (`minRttMs > 25ms`).
  - Added smoothed EWMA RTT (`ewma_rtt_ms`) with single-sample TCP Head-of-Line (HoL) spike dampening, RFC 3550 smoothed jitter (`jitter_ms`), and session floor/peak latency (`min_rtt_ms` / `max_rtt_ms`).
  - Added an immediate initial RTT probe `500ms` after WebSocket handshake so tunnel latency KPIs populate immediately without waiting for the 15s heartbeat cycle.
  - Updated the `Fleet` table, hover tooltip, and `Mesh Tunnel Control Plane` drawer with self-calibrating SLA latency thresholds (`evaluateTunnelPathAndRtt`), path profile badges (`LAN` / `WAN` / `CLOUD RELAY`), jitter, min/max RTT, and last disconnect reason display.

## [3.0.96] - 2026-10-23

### Fixed
- **Real-Time Fleet Provisioning Push for Enterprise CA Certificates (`web-dashboard/server.ts`, `web-dashboard/provisioning-manager.ts`, `web-dashboard/src/Settings.tsx`)**:
  - Integrated `ca-certificates` into the Fleet Reverse Tunnel real-time push mechanism (`fleetTunnelManager.broadcastProvisioningUpdate('ca-certificates')`), ensuring CA certificates fetched from Prisma Access, uploaded, or deleted on the Leader are immediately pushed over WebSocket to all connected Spokes.
  - Added `ca-certificates` to valid provisioning types in `POST /api/provisioning/publish/:type`, `POST /api/provisioning/publish`, and pending detection in `GET /api/provisioning/pending`.
  - Fixed payload assembly for CA certificate bundles to include full PEM certificate data (`bundle_pem`), ensuring spokes persist valid certificates to disk.
  - Handled `ca-certificates` global bundle payload normalization in `provisioning-manager.ts` (`applyGlobalBundle`).
  - Added Enterprise CA Certificates status card, publish action, and pending badges to the Mesh Provisioning section in the Settings UI (`Settings.tsx`).

## [3.0.95] - 2026-10-23

### Changed
- **Fleet WebSocket Heartbeat Tuning & Reconnect Lifecycle Logging (`web-dashboard/server.ts`, `web-dashboard/fleet-tunnel.ts`)**:
  - Tuned Engine.IO heartbeat parameters on `server.ts` to `pingInterval: 10000` (10s) and `pingTimeout: 35000` (35s), eliminating false-positive disconnections caused by WAN jitter and traffic generator bandwidth saturation while keeping black-hole dead-node detection within ~40s.
  - Added explicit Socket.IO reconnection attempt and recovery log listeners in `fleet-tunnel.ts` (`reconnect_attempt` and `reconnect`), surfacing detailed retry ticks and successful recoveries in console logs.

## [3.0.94] - 2026-10-23

### Added
- **Tag Selection Option in `install.sh` (`install.sh`)**:
  - Added `--tag, --version <TAG>` CLI parameter (and support for `$TAG` env var) to `install.sh`. When provided, the installer automatically pins and uncomments `TAG=<tag>` in `.env` (defaulting to `# TAG=stable` if omitted).
  - Aligned `REPO_URL` in `install.sh` to branch `v3` instead of the legacy `v2`.

### Changed
- **Ultra-Fast AMD64 Tag Builds & Decoupled Multi-Arch Stable Promotion (`.github/workflows/build-stigix-allinone.yml`)**:
  - Optimized release tag builds (`v3.0.xx`) to target `linux/amd64` only, slashing workflow execution time from **~22 minutes down to ~3 minutes** by skipping slow QEMU ARM64 emulation during development cycles.
  - Multi-architecture builds (`linux/amd64,linux/arm64`) are now reserved for the explicit **`Promote Stigix to Stable`** workflow dispatch and direct pushes to `main`.

## [3.0.93] - 2026-10-23

### Fixed
- **Cross-Platform Interface & Default Route Pre-Initialization Hardening (`web-dashboard/server.ts`, `web-dashboard/registry-manager.ts`)**:
  - Eliminated the cold-boot initialization ordering race condition in `server.ts` where `new RegistryManager` was instantiated before `interfaces.txt` could be written by `initializeDefaultConfigs()`.
  - Added synchronous pre-initialization of `interfaces.txt` before `RegistryManager` instantiation, ensuring `RegistryManager.detectPrivateIp()` immediately reads the persisted or detected default route interface on the very first tick.
  - Added full cross-platform default route IP and interface detection across Linux, Windows, and macOS:
    - **Windows**: Added `route print 0.0.0.0` parsing in both `server.ts` and `RegistryManager.detectPrivateIp()` to extract the active interface and its default gateway IP without executing Unix-only commands; added `vethernet` filtering to avoid Hyper-V/WSL internal adapters.
    - **Linux**: Fast non-blocking `/proc/net/route` parsing with fallback to `ip route show default`.
    - **macOS**: `route get default` parsing with fallback to physical `en*` interface enumeration.
  - Consolidated `getInterface()` in `server.ts` into a single, cached, top-level definition to avoid redundant routing table evaluations.

## [3.0.92] - 2026-10-23

### Fixed
- **Multi-Homed Host Primary Route Detection & Dynamic Target IP Migration (`install.sh`, `web-dashboard/registry-manager.ts`, `web-dashboard/targets-manager.ts`, `web-dashboard/local-registry-server.ts`, `web-dashboard/server.ts`)**:
  - Fixed an IP selection issue on multi-homed Linux hosts during cold install (`install.sh`):
    - `install.sh` now detects the default gateway routing interface (`ip route show default` / `route -n`) and prioritizes its IP as the first candidate in `LOCAL_IPS` and default `CHOSEN_PRIMARY_IP`, preventing management interfaces without default routes (e.g. `enp1s0` / `192.168.123.101`) from preempting traffic interfaces (e.g. `enp2s0` / `192.168.217.5`).
    - Added guaranteed `interfaces.txt` and `STIGIX_PRIVATE_IP` persistence in `install.sh` regardless of interactive choice.
  - Enhanced `RegistryManager.detectPrivateIp()` to read `/proc/net/route` (default gateway `00000000`) and query `ip route show default` / `route get default` before falling back to heuristic interface iteration, and added comment filtering (`#`) when reading `interfaces.txt`.
  - Refreshed detected IP in `server.ts` both after `initializeDefaultConfigs()` and right before redeeming a Magic Join Token (`/api/fleet/join-cluster`), ensuring nodes advertise their correct traffic IP.
  - Implemented `TargetsManager.syncPeerInstance()` on the Leader to automatically detect and migrate target host IPs when an enrolled/auto-learned peer heartbeats or re-registers with an updated traffic IP, preventing stale management IPs from sticking in `targets.json`.

## [3.0.91] - 2026-10-23

### Added
- **Convergence-Style Target & IP Presentation in Bandwidth Test History (`web-dashboard/src/Speedtest.tsx`, `web-dashboard/server.ts`)**:
  - Aligned the destination display in `Bandwidth Test History` with the Convergence test history layout:
    - Top line: Prominently displays the resolved friendly target site name (e.g. `StigixCloud`, `DC1-Ubuntu`, `BR1-Ubuntu`) with a target icon and a `Target` badge.
    - Bottom line: Neatly groups the destination IP and port (`142.132.193.157:9000`) alongside the test technical parameters (`TCP • client to server • 200M • 10s • 4 streams • Port 30026`).
  - Added automatic backend target enrichment in `server.ts` (`/api/tests/xfr` and `/api/tests/xfr/:id`) using `TargetsManager.getMergedTargets()`, ensuring all past historical jobs dynamically display their friendly site name even if they were recorded before the site was named.
  - Enhanced search filtering so typing a target name (e.g. `DC1`, `StigixCloud`) in the history search bar instantly filters tests.
  - Upgraded the `Sequence Id` column to a blue mono badge with a calendar date icon, and enriched the Results Detail Modal header with the friendly target badge and IP.

## [3.0.90] - 2026-10-23

### Fixed
- **Synthesized Target Name Resolution Regression (`web-dashboard/targets-manager.ts`, `web-dashboard/src/Failover.tsx`)**:
  - Fixed a deduplication ordering bug in `TargetsManager.getMergedTargets()` where merging `t.meta` before evaluating `isExistingLiveRegistry` caused synthesized targets from `voice-config.json`, `convergence-config.json`, or `xfr-config.json` (which only store raw IP addresses as names) to be misclassified as authoritative live registry entries when merged with `synRegistry`, preventing their raw IP names (`192.168.203.100`, `192.168.207.10`) from being replaced by their friendly registry site names (`DC1-Ubuntu`, `BR1-Ubuntu`) across Bandwidth, Failover, VoIP, and Custom Apps.
  - Enhanced `Failover.tsx` target merging so any local convergence endpoint with a raw IP label is automatically enriched with its friendly site name from `/api/targets`.
- **Leader Provisioning Phantom Bundle Self-Healing & Immediate Sync Convergence (`web-dashboard/provisioning-manager.ts`, `web-dashboard/local-registry-server.ts`, `web-dashboard/fleet-tunnel.ts`)**:
  - Added automatic self-healing in `ProvisioningManager.ensureLeaderManifestSynced()` when `manifest.json` references a `rev-N.json` bundle file that is missing on disk on the Leader (such as `custom-tcp-apps` rev 4 after a node role transition), reconstructing `rev-N.json` and its SHA-256 checksum from the Leader's active configuration file (or pruning empty phantom entries) so peers no longer hit `404 bundle_not_found` or stay stuck in `• Behind (1)`.
  - Updated `FleetTunnelManager.syncProvisioningOverTunnel()` to immediately push updated peer telemetry to the Leader after applying bundles so Mesh Overview converges to `• Synced` without delay.

## [3.0.89] - 2026-10-23

### Changed
- **Zero-Scroll 13.3" Mesh Overview Table & Hover Tunnel Popover (`web-dashboard/src/Fleet.tsx`)**:
  - Streamlined the Mesh Overview table from 10 columns to 9 compact columns (`px-3.5 py-2.5`) to fit 13.3-inch screens without horizontal scrolling:
    - Integrated the Online/Offline indicator dot onto the site avatar badge and removed the standalone `Status` column.
    - Removed inline capability dots under the site name (`Site / Node` now shows `IP [Copy] · v3.0.89`).
    - Consolidated `Mesh Link` onto a single compact line (`↘️ INBOUND WS · 79ms · 🕒 26m · ↻ 2`) with a rich mouse-over popover displaying `SRC: <ip>:<port> ➔ DST: <host>:<port>`, session uptime, and reconnect count.
    - Removed the duplicate RTT badge and second line from `Last Seen` (exact timestamp available on hover) and removed the duplicate `Copy IP` button from `Actions`.
- **Collapsible Accordion Layout in Peer Detail Modal (`web-dashboard/src/Fleet.tsx`)**:
  - Replaced the verbose `Network & Management Addresses` section and 2-line tip with compact inline `IP` and `UI` pills in the modal header.
  - Kept the 4-column telemetry KPI strip (`Global Exp.`, `Traffic`, `Voice MOS`, `Node Uptime`) visible at the top and converted `Mesh Tunnel Control Plane`, `Connectivity Probes`, `Configuration Provisioning`, and `Enabled Capabilities` into collapsible accordion cards with live summary badges in their headers.

## [3.0.88] - 2026-10-23

### Added
- **Topology `WAN LINK DETAILS` Symmetrical 4-Row Layout & Prisma ION Port Extraction (`engines/getflow.py`, `Scripts/getflow.py`, `web-dashboard/underlay-topology-manager.ts`, `web-dashboard/src/Topology.tsx`)**:
  - Extracted the physical/virtual Prisma ION interface name (`port_name`, e.g., `port 3`) in `getflow.py` (`wan_interface_details`) and surfaced `portName`, `adminUp`, and `linkUp` on `PrismaWanEndpoint`.
  - Aligned the `Prisma ION` and `VyOS Router` cards in `WAN LINK DETAILS` onto 4 symmetrical face-to-face rows:
    1. `Circuit` (`BR1-INET`) ⟷ `Description` (VyOS interface description)
    2. `Port` (`port 3 · • UP`) ⟷ `Port` (`eth3 · • UP`)
    3. `WAN Label` (`OBS`, ISP WAN label) ⟷ `Role` (`WAN Gateway` / `LAN Gateway`)
    4. `ION IP` (`192.168.227.1/24` with CIDR prefix) ⟷ `Gateway IP` (`192.168.227.254`, removing redundant `Subnet` row).
- **`LEADER` Badge in `DISCOVERED & STATIC TARGETS` (`web-dashboard/targets-manager.ts`, `web-dashboard/local-registry-server.ts`, `web-dashboard/src/Settings.tsx`)**:
  - Preserved `type: 'leader'` and `meta.is_leader: true` on the Leader's self-registration entry in `local-registry-server.ts`, propagated `meta.is_leader` into synthesized targets, and rendered an amber `LEADER` badge (`<Shield /> Leader`) next to the cluster Leader in `Settings > Targets`.

### Fixed
- **Target Name Propagation (`Hetznerv2` / `HetznerCloud` ➔ `stigixcloud`) & Stale Learned Target Cleanup (`web-dashboard/local-registry-server.ts`, `web-dashboard/registry-manager.ts`, `web-dashboard/fleet-tunnel.ts`, `web-dashboard/targets-manager.ts`, `web-dashboard/server.ts`)**:
  - Fixed `synthesizeFromRegistry()` in `targets-manager.ts` so `sharedTgtDefs` (periodic `/api/registry/targets` cache) no longer overwrites live `peerTargets` names when both share the same IP, and automatically pruned stale auto-learned Rendezvous (`magic_join`) entries from `/app/config/targets.json` when a node is no longer Leader (e.g., `DC1`).
  - Updated `local-registry-server.ts` (`upsertInstance`), `registry-manager.ts` (`setSiteName`, `performHeartbeat`, `performDiscovery`, `updatePeersFromLeader`), and `fleet-tunnel.ts` (`notifySiteNameChanged`, `peer:telemetry`) to immediately evict renamed instances sharing the same `ip_private`, persist `STIGIX_SITE_NAME` to `.env`, and synchronize `targetsManager` host names across the fleet.
- **Config Sync Convergence After Spoke-to-Leader Promotion & Non-Wrapping Status Badges (`web-dashboard/provisioning-manager.ts`, `web-dashboard/fleet-tunnel.ts`, `web-dashboard/local-registry-server.ts`, `web-dashboard/src/Fleet.tsx`)**:
  - Added `ensureLeaderManifestSynced()` in `provisioning-manager.ts` to automatically seed missing bundle entries in `manifest.json` from `applied.json` when a former Spoke is promoted to Leader, and ensured `getPublishedBundle()` bumps revisions above any inherited `appliedRevisions`.
  - Ignored `pcap-profiles` in Config Sync drift calculations when `ENABLE_PCAP_REPLAY` is disabled on a peer, and added `whitespace-nowrap shrink-0` to the `Synced` / `Behind (x)` badges in `Fleet.tsx`.
- **Include Former Leader (`DC1`) in Fleet Nodes Maintenance (`web-dashboard/src/Settings.tsx`, `web-dashboard/src/Topology.tsx`, `web-dashboard/server.ts`)**:
  - Removed legacy hardcoded `includes('dc1')` exclusions so `DC1` appears in `Fleet Nodes Maintenance` and peer selectors like any other peer.

## [3.0.87] - 2026-10-23

### Fixed
- **Optional Target Name in Magic Join & Cloudflare Ingress Preservation (`web-dashboard/src/components/MagicJoinModal.tsx`, `web-dashboard/magic-join-manager.ts`, `web-dashboard/server.ts`, `web-dashboard/fleet-tunnel.ts`)**:
  - Removed the mandatory target name prompt when generating multi-use Magic Join tokens so each enrolling peer registers with its own local `STIGIX_SITE_NAME`.
  - Fixed Cloudflare `https://` endpoint selection and WebSocket tunnel handshakes when enrolling with a domain-only ingress URL.

## [3.0.86] - 2026-10-23

### Added
- **Multi-Use Magic Join Tokens (`web-dashboard/src/components/MagicJoinModal.tsx`)**:
  - Added a **Max Uses (Fleet Size)** selector (`1 Node (Single-Use)`, `10 Nodes (Multi-Use)`, `50 Nodes (Full Fleet)`, `Unlimited (Within TTL)`) defaulting to `10 Nodes` so administrators can onboard or migrate an entire fleet with a single `STX-...` token without regenerating between nodes.
- **Local vs. Remote Leader Distinction in Mesh Overview (`web-dashboard/local-registry-server.ts`, `web-dashboard/src/Fleet.tsx`)**:
  - Fixed `getFleetOverview()` so `is_leader` (`Leader (This Node)` / `👑 Local Leader`) is strictly assigned to the local node hosting the registry (`inst.instance_id === localLeaderId`).
  - Added `is_remote_leader` (`Remote Leader` badge) for peer nodes that are also configured as Leaders during a cluster migration, allowing them to display their real transport link and age out normally.

## [3.0.85] - 2026-10-23

### Added
- **1-Click Cluster Leader Migration (`web-dashboard/src/components/NodeRoleModal.tsx`, `web-dashboard/server.ts`)**:
  - Enrolled Peers and existing Leaders can paste a `STX-...` Magic Join token from a new Leader directly into `NodeRoleModal` to migrate in 1 click without manually disconnecting first.

## [3.0.84] - 2026-10-23

### Changed
- **Compact `WAN LINK DETAILS` Modal & Remote Peer Role Management (`web-dashboard/src/Topology.tsx`, `web-dashboard/src/components/NodeRoleModal.tsx`)**:
  - Streamlined the `Prisma ION` and `VyOS Router` cards in `WAN LINK DETAILS` onto 3 symmetrical single-line rows and enabled `NodeRoleModal` in Remote Peer View.

## [3.0.83] - 2026-10-23

### Fixed
- **Stable `NodeRoleModal` Layout & Multi-URL Candidate Management (`web-dashboard/server.ts`, `web-dashboard/src/components/NodeRoleModal.tsx`, `web-dashboard/src/Settings.tsx`)**:
  - Aligned the `registry` payload in `/api/admin/system/dashboard-data` with `/api/registry/status` (`active_leader_endpoint`, `candidate_endpoints`, `candidate_endpoint_metrics`) so periodic dashboard polling no longer overwrites candidate endpoint metrics or causes the modal height and active URL format to flicker.
  - Enhanced `POST /api/registry/static-leader` and `NodeRoleModal.tsx` to support entering multiple comma-separated Leader URLs, adding backup failover endpoints (`+ Add Backup`) without interrupting the active tunnel, and removing obsolete candidate URLs (`×`).
- **Fleet `GLOBAL EXP. SCORE` (`probes_global_health`) Reporting (`web-dashboard/connectivity-logger.ts`, `web-dashboard/server.ts`)**:
  - Included `totalChecks` in `connectivityLogger.getStats()` and updated `collectFleetTelemetrySummary()` to use `getFullEffectiveConnectivityProbes()` so the Fleet Overview table accurately displays each node's DEM Global Experience Score instead of `— N/A`.
- **Accurate Inbound WebSocket Tunnel Source IP (`web-dashboard/fleet-tunnel.ts`, `web-dashboard/server.ts`)**:
  - Fixed inbound tunnel `sourceIp` resolution to prioritize the actual TCP/HTTP transport source IP (`socketRemoteIp` / `X-Forwarded-For`, e.g., the peer's management interface IP) over `auth.ip` (which represents the node's primary SD-WAN dataplane IP).

## [3.0.82] - 2026-10-23

### Added
- **Zero-Touch HTTPS Ingress & Multi-Protocol Magic Join (`web-dashboard/magic-join-manager.ts`, `web-dashboard/server.ts`, `web-dashboard/fleet-tunnel.ts`)**:
  - Added `extractRequestIngress()` to inspect `X-Forwarded-Proto`, `CF-Visitor`, `X-Forwarded-Host`, and `X-Forwarded-Ssl` headers so Leaders accessed behind Cloudflare Tunnels or reverse proxies emit `https://leader.domain.com` (port 443 without `:8080`) alongside local `http://<ip>:8080` LAN/Management endpoints in the same `STX-...` join token.
  - Updated `normalizeControllerUrl()`, `syncSpokeOutboundTunnel()`, and `previewControllerUrl()` to preserve `https://` URLs without forcing port `8080`.
- **Zero-Config Persistent Cryptographic `JWT_SECRET` (`web-dashboard/magic-join-manager.ts`, `web-dashboard/server.ts`)**:
  - Added `resolveOrGenerateJwtSecret()` to automatically generate a 256-bit cryptographic secret (`crypto.randomBytes(32).toString('hex')`) and persist it to `/app/config/jwt-secret.key` (`0600`) whenever `JWT_SECRET` is unset or matches an insecure default placeholder.
- **In-Place Leader Endpoint Switch on Enrolled Peers (`web-dashboard/server.ts`, `web-dashboard/src/components/NodeRoleModal.tsx`, `web-dashboard/src/Settings.tsx`)**:
  - Updated `POST /api/registry/static-leader` to update `cluster-enrollment.json`, `controller-endpoints.json`, `.env` (`STIGIX_LEADER_URL`), and invoke `fleetTunnelManager.preferCandidateLeaderUrl()` so enrolled peers can switch or edit their Leader URL in-place without unenrolling or losing their `nodeToken`.
  - Added **Switch Endpoint** controls and interactive candidate endpoint pills (with live RTT and health scores) in `NodeRoleModal.tsx` and `Settings.tsx`.
- **Passive WebSocket Connection Scoring & Smart Failover (`web-dashboard/fleet-tunnel.ts`, `web-dashboard/src/components/MagicJoinModal.tsx`)**:
  - Embedded `lastRttMs` in the existing 15s `tunnel:rtt_ping` heartbeat (zero extra network packets) so Spoke nodes compute passive EWMA RTT and track disconnect flaps over a 15-minute decay window (`computeEndpointScore()`).
  - Automatic failover and flap steering now select the highest-scoring candidate endpoint with a 20-point hysteresis guard.
  - Added UX guidance in `MagicJoinModal.tsx` explaining why keeping all reachable interfaces selected enables multi-path WebSocket failover.

### Changed
- **CI/CD Versioned Tagging on `v3` (`build-stigix-allinone.yml`)**:
  - Updated `v3` branch builds to tag Docker images with both `:v3` and `:<VERSION>` / `:v<VERSION>` (never `:stable` or `:latest`) and automatically publish the corresponding `v<VERSION>` Git tag so any `v3.0.XX` build can later be promoted to `:stable` via `workflow_dispatch`.

## [3.0.81] - 2026-10-22

### Changed
- **Speedtest Unified Target Grid & Reachability Sorting (`web-dashboard/src/Speedtest.tsx`)**:
  - **Unified Target Selector Across Default & Custom Modes**: Consolidated target selection into a shared 2-column grid (`grid-cols-2`) of compact cards with quick-launch buttons (`▶`), live reachability indicators, and an `online/total` counter so switching between `Default` and `Custom` keeps the top target section visually identical.
  - **Automatic Online-First Sorting**: Sorted all Stigix targets so reachable (green) endpoints always appear first, followed by pending and unreachable (red) endpoints.
  - **Single-Line Default Profile Summary**: Refined the `Default` profile strip (`TCP Cubic • Upload • 200M • 10s • 4 streams`) to prevent wrapping onto a second line on 13-inch screens.

## [3.0.80] - 2026-10-22

### Changed
- **Speedtest Configuration Sidebar & Main Telemetry Ergonomics (`web-dashboard/src/Speedtest.tsx`)**:
  - **Default Mode Layout**: Placed `Target IP / FQDN` and `Port` side-by-side (`col-span-2` / `col-span-1`) and added a compact Default Profile summary strip (`TCP (Cubic) • Upload • 200M • 10s • 4 streams`) above the launch button.
  - **Custom Mode Above-the-Fold Grid**: Replaced the tall target card list in Custom mode with compact Quick Target Chips (with live reachability dots) and organized custom parameters into a compact multi-column grid (`Protocol` + `Direction`, `Bitrate` + `Duration` + `Streams`, `DSCP` + `Src Flow Port`, `Congestion` + `PSK`) so all fields and the Launch button fit on a 13" laptop screen without scrolling.
  - **Main View & History Table Telemetry**: Updated the live/completed Latency card to display `Jitter` for UDP tests, and refined the History table `Throughput` column to display RTT + retransmits for TCP tests (instead of a misleading red `0.0% Loss`) and color-coded loss for UDP tests.

## [3.0.79] - 2026-10-22

### Changed
- **Speedtest Test Details Modal Compact Wide Layout (`web-dashboard/src/Speedtest.tsx`)**:
  - **Wider & Lower-Profile Modal (`max-w-4xl`)**: Expanded modal width from `max-w-2xl` to `max-w-4xl` and reduced vertical padding so the entire modal fits comfortably on 13-inch laptop screens without scrolling.
  - **Streamlined 2-Row Summary**: Replaced the verbose 3-tier layout with 4 uncluttered KPI cards on a single horizontal row (Throughput, Latency/Jitter, Retransmits/Loss, Total Transferred) followed by a single-line technical parameter strip (Protocol & Congestion, TCP Window, Streams, Direction, DSCP, Src Port).

### Fixed
- **Speedtest Telemetry & Chart Display Fixes (`web-dashboard/src/Speedtest.tsx`, `web-dashboard/server.ts`)**:
  - **Modal X-Axis Formatting**: Fixed `<XAxis>` in the Test Details modal using `dataKey="time"` instead of raw ISO `timestamp` strings (`1s..10s` instead of `2026-10-22T...Zs`).
  - **Real Min/Max RTT Computation**: Computed `Min` and `Max` RTT directly from per-second `intervals` when `xfr` summary `rtt_ms_min` / `rtt_ms_max` fields are `0`.
  - **TCP Window (`cwnd`) Scaling**: Fixed double-multiplication (`c * 1448`) in `server.ts` when `xfr` already reports `cwnd` in bytes, and normalized legacy historical records in `formatCwnd()`.

## [3.0.78] - 2026-10-22

### Added
- **Global Menu Keyboard Shortcuts & Cheatsheet Modal (`web-dashboard/src/App.tsx`, `web-dashboard/src/components/navigation/KeyboardShortcutsModal.tsx`, `SidebarRail.tsx`, `SearchPaletteModal.tsx`)**:
  - **Go-To Sequence Navigation**: Implemented sequential navigation using `G` followed by a target key (`G+H` Home Overview, `G+T` Topology, `G+D` Digital Experience, `G+B` Bandwidth Speedtest, `G+S` Security, `G+V` VyOS Router, `G+F` Failover, `G+P` Packet Capture, `G+G` SaaS Generator, `G+C` ChangeGuard, `G+E` Live Events, `G+O` Voice, `G+I` IoT, `G+L` Fleet Mesh, `G+,` Settings).
  - **Sequence Feedback & Safety**: Added an animated floating indicator pill when `G` is pressed (with 1.5s timeout) displaying available hotkeys; automatically ignored when typing in text inputs, textareas, and select elements.
  - **Keyboard Cheatsheet Modal**: Dedicated reference modal triggered via `?` (or `Shift+/`) or from the user profile popover menu in the sidebar rail, listing both navigation sequences and global accelerators (`⌘K`, `⌘J`, `⇧H`, `Esc`).

### Changed
- **Speedtest Test Details Ergonomic & KPI Redesign (`web-dashboard/src/Speedtest.tsx`)**:
  - **3-Tier Structured Hierarchy**: Replaced the previous flat parameter list with an executive 3-tier hierarchy below the throughput graph.
  - **Tier 1 Hero Performance Cards**: 3 prominent cards highlighting Throughput/Speed (direction badge, burst peak), Latency/RTT (min/max spread, dynamic health pills), and Link Integrity/Retransmissions (`Clean` vs `Degraded` status).
  - **Tier 2 Transfer & Stack Breakdown**: Formatted data volume transferred (Download vs Upload) with a visual ratio bar, and network stack details with dynamic TCP window size formatting (`formatCwnd`, displaying MB/KB instead of raw bytes).
  - **Tier 3 Session Footer**: Consolidated session parameters (target, duration, source port, test ID) into a compact bottom metadata strip.
- **Digital Experience (DEM) Test Target & CLI Command Card Repositioning (`web-dashboard/src/ConnectivityPerformance.tsx`)**:
  - Moved the Effective Test Target & CLI Command card from the top of the test details modal to the bottom of the modal body following Probe Score and probe results.

## [3.0.77] - 2026-10-22

### Added
- **Fleet Mesh WebSocket Tunnel Uptime & Reconnect Telemetry (`web-dashboard/fleet-tunnel.ts`, `web-dashboard/server.ts`, `web-dashboard/src/Fleet.tsx`)**:
  - **Session Uptime & Reconnect Tracking**: Enhanced `FleetTunnelManager` (`getConnectedTunnels()`) and `/api/fleet/overview` to compute real-time WebSocket session uptime (`uptimeSeconds` / `connectedAt`) and track per-peer tunnel disconnect/reconnect counts (`reconnectCount`, `lastDisconnectedAt`, `lastDisconnectReason`) across both inbound (`INBOUND WS`) and Leader-dialed (`OUTBOUND WS`) tunnels.
  - **Mesh Overview Table (`MESH LINK` Column)**: Added a live WebSocket tunnel uptime badge (highlighted in amber when `< 5m` to spot recent reconnects immediately) and a reconnect counter badge (`↻ N`) with last-disconnect timestamp and reason tooltip alongside the tunnel direction and RTT badges.
  - **Peer Detail Modal (`Mesh Tunnel Control Plane`)**: Added dedicated **WS Session Uptime** (with connection timestamp) and **Session Stability** (`0 reconnects (Stable)` vs reconnect count and last drop timestamp/reason) cards, and clarified the node telemetry label as **Node Uptime**.

## [3.0.76] - 2026-10-21

### Changed
- **Failover / Convergence Active Test Widget Ergonomic Redesign (`web-dashboard/src/Failover.tsx`)**:
  - **Vertical KPI Stack & Wider Graph Area**: Stacked `Current Outage` (with live status badge), `Max Blackout` (with SLA threshold badge), and `QoE Score` (with visual progress bar) vertically in the left column, reducing the sidebar width from `256px` (`md:w-64`) to `176px` (`md:w-44`) and freeing `+80px` of horizontal width for the live charts and packet sequence bar.
  - **Unified Header & Structured Metadata Pills**: Replaced the raw metadata text line (and duplicate duration string) with structured technical pills (`Target IP`, `UDP Src Port`, `Rate pps`, `Started`), grouped `Sent / Received / Drops` counters in a compact pill, and moved the `STOP` button alongside `PoC Card` in the top action bar.
  - **Unified Control Strip & Aligned 3-Chart Grid**: Combined the Prisma SD-WAN Live Path Inspector and Timeline Window/Scrubber controls into a single responsive control bar, standardized all 3 live chart headers (`Live Latency (RTT)`, `Live Jitter`, `Live Loss`) to a 2-line metric layout for pixel-perfect vertical alignment, and moved the `Live Sequence Monitoring` header and `Received OK / Dropped` legend directly above the 100-packet sequence bar.

## [3.0.75] - 2026-10-21

### Added
- **SASE Security Posture & Policy Enforcement Validation in ChangeGuard (`web-dashboard/snapshot-manager.ts`, `web-dashboard/src/ChangeGuard.tsx`, `web-dashboard/ai-copilot/ai-manager.ts`, `web-dashboard/server.ts`)**:
  - **Snapshot Security Capture & Historical Backfill**: Extended `SnapshotManager` (`StigixSnapshotSecurity`) to capture and automatically backfill SASE Security Posture scores and per-category policy verdicts (`URL Filtering`, `DNS Security`, `Threat Prevention / EICAR`, `C2 Detection`, `AI Security`) from `score-history.jsonl` and `test-results.jsonl` around the snapshot timestamp.
  - **Automated Security Bypass & Regression Engine**: `computeDiff()` now compares SASE overall and pillar scores as well as individual test category enforcement verdicts, flagging policy bypasses (`blocked`/`sinkholed`/`enforced` → `allowed`/`bypass`) as `CRITICAL SECURITY BYPASS` regressions and adjusting the ChangeGuard GO/NO-GO confidence score accordingly.
  - **ChangeGuard UI & External LLM Integration**: Added a 5th Executive KPI Card (**Security Posture**), a dedicated **SASE Security Posture & Policy Enforcement** comparison section (5 pillar cards + category verdict diff table), a `Security` score badge in the **Snapshot Catalog**, and full Security Posture details in both the on-demand AI Root-Cause Analysis and external LLM Markdown/JSON exports.

## [3.0.74] - 2026-10-21

### Added
- **ChangeGuard Customer-Centric Validation, On-Demand AI Root-Cause Analysis & External LLM Export (`web-dashboard/snapshot-manager.ts`, `web-dashboard/src/ChangeGuard.tsx`, `web-dashboard/ai-copilot/ai-manager.ts`, `web-dashboard/server.ts`)**:
  - **Multi-Layer Snapshot Capture & Diff Engine**: Extended `SnapshotManager` (`schema_version: 2.0`) to capture and compare 5 full telemetry pillars: **Voice QoE / MOS** (active calls, RTP RTT, jitter, packet loss), **DEM App Probes** (side-by-side `Before → After (Δ)` latency, loss, score, and HTTP status for every probe, sorted with regressions first plus search/filter), **Prisma SD-WAN & SASE Overlay** (branch sites, ION WAN circuit states, SASE IPsec tunnels, Stigix Mesh), and **VyOS Underlay & Chaos Impairments** (router reachability, interfaces, active netem latency/loss/blackholes).
  - **Auto-Generated Default Snapshot Naming**: Opening the *Capture Snapshot* modal now pre-fills a structured default name (`YYYYMMDD-HHMM-<SITE>-<SEQ>`, e.g., `20261021-1830-BR2-01`) with one-click preset suffix pills (`-baseline`, `-pre-change`, `-post-change`, `-qos-test`, `-failover`).
  - **Optional On-Demand AI Root-Cause Analysis (`POST /api/snapshots/analyze-diff`)**: When an Anthropic or DeepSeek API key is configured in AI Settings, ChangeGuard displays a model selector (Claude Sonnet 4.5, Claude Haiku 4.5, DeepSeek V3 Chat, DeepSeek R1 Reasoner, etc.) and an **Analyze with AI** button that correlates underlay impairments, SD-WAN/SASE paths, DEM probes, and Voice MOS into an Executive Rollback Verdict directly inside the diff report.
  - **One-Click Prompt Copy & File Export for External LLMs (ChatGPT / Perplexity / Claude Web)**: Added **Copy Prompt (ChatGPT / Perplexity)** (with LAN HTTP clipboard fallback), **Export `.md`**, and **Export `.json`** on both the Diff comparison toolbar and individual Snapshots (Catalog & Inspect JSON modal).

## [3.0.73] - 2026-10-21

### Fixed
- **Cloudflare Rendezvous SSE Listener & Instant M6 Reverse-Dial on Zero-`.env` Leaders (`web-dashboard/fleet-tunnel.ts`, `web-dashboard/registry-manager.ts`, `web-dashboard/server.ts`)**:
  - **Restore SSE Listener Activation in Zero-`.env` Mode**: Fixed a regression introduced in `v3.0.63`/`v3.0.65` where `startCloudflareRendezvousListener()` required `process.env.STIGIX_REGISTRY_ENABLED === 'true'`, which was not populated when `registry_url` was loaded from `system-settings.json` on Leader startup. The Leader now automatically enables the SSE push listener whenever a valid Cloudflare Relay URL is configured in `system-settings.json` or `.env`.
  - **Instant Backoff Reset on `peer_registered` Event**: When a Cloud peer (e.g., `HetznerCloud`) re-enrolls with a new Magic Join token and emits a `peer_registered` event, `handleRendezvousEvent()` now immediately closes any disconnected/backoff socket in `outboundDialedSockets` and triggers `dialOutboundPeer()` right away instead of waiting 20–60 seconds for the Socket.IO backoff or stale-socket cleanup loop.
  - **Parallel Direct Leader Endpoint Probing**: `POST /api/registry/join-with-token` now probes all candidate Leader endpoints from the token concurrently (`Promise.any` with `1.8 s` timeout) instead of sequentially (`2.5 s × N`), cutting the pre-Rendezvous fallback delay to `< 2 s` with zero additional Cloudflare requests.

## [3.0.72] - 2026-10-21

### Fixed
- **Voice Call Receiver Go Engine Schema Parity & Site Resolution (`engines/stigix-go/echo.go`, `engines/stigix-go/voice.go`, `web-dashboard/server.ts`, `web-dashboard/src/Voice.tsx`)**:
  - **Inbound Session Schema Compatibility (`echo.go`)**: Updated `EchoSession` and `sessionWriterLoop` in `echo.go` to emit both UI/Python-compatible keys (`id`, `type`, `src_ip`, `src_site`, `src_port`, `dest_port`, `duration`) and Go-native keys (`call_id`, `source_ip`, `source_site`, `source_port`, `target_port`, `duration_s`) in `/tmp/ingress-voice-sessions.json`, resolving `#CALL-IN`, `Unknown` Source Site/IP, and missing `Src Port` on the Voice Receiver table.
  - **Tag Parsing & Convergence Keying (`echo.go`)**: Broadened `CID:` and `SITE:` regexes to accept any colon-delimited identifier, normalized `CALL-`/`CONV-` display prefixes with a `RAW-P<port>` fallback, and keyed convergence sessions by `CONV:<callID>` so WAN/NAT failovers preserve the `:S<count>` counter.
  - **Outbound Site Name Resolution (`voice.go`)**: Aligned `resolveSiteName` in `voice.go` with `voice_orchestrator.py` (`site-name.json`, `.env` files, `detected_site_name` in `site-detection.json`, `system-settings.json`, `identity.json`, and `SITE_NAME`/`TARGET_NAME` env vars).
  - **API & UI Normalization (`server.ts`, `Voice.tsx`)**: Added bidirectional field normalization in `GET /api/voice/ingress` and fallback property access in `Voice.tsx` so mixed Python/Go peers display seamlessly.
- **AI Copilot Centralized VyOS Underlay & Remote Peer Auth (`web-dashboard/ai-copilot/ai-tools.ts`, `web-dashboard/ai-copilot/ai-manager.ts`)**:
  - Added automatic VyOS controller node resolution (`resolveVyosNodeContext`), site-prefix interface auto-selection (e.g., `BR2-INET-226`) in `run_automated_failover_test`, and automatic remote peer JWT re-authentication on 401/403 responses.

## [3.0.71] - 2026-10-21

### Fixed & Performance
- **Peer Mesh Synchronization Log De-duplication & Leader Broadcast Throttling (`web-dashboard/registry-manager.ts`, `web-dashboard/fleet-tunnel.ts`, `web-dashboard/local-registry-server.ts`)**:
  - **Spoke Log De-duplication**: `updatePeersFromLeader()` now compares active peer mesh signatures (`instance_id:ip:site_name`) and only logs when the cluster topology actually changes (peers joining/leaving/renaming) or upon initial connection sync, completely suppressing high-frequency routine heartbeat spam on Spokes.
  - **Authoritative Pruning on Spoke**: When receiving the authoritative instance mesh from the Leader, Spoke `peerCache` immediately prunes stale entries that are no longer reported by the Leader.
  - **Leader Broadcast Throttling**: On the Leader, routine `peer:telemetry` heartbeats no longer trigger immediate full-cluster mesh broadcasts unless instance state or topology changed (`upsertInstance()` returns change flag). The existing 15-second RTT heartbeat loop continues to provide regular periodic reconciliation for all connected Spokes.
  - **Immediate Disconnect & Prune Broadcast**: Leader immediately triggers `broadcastPeerMesh()` when a peer reverse tunnel disconnects or when `cleanup()` prunes a stale instance.
  - **Custom App Server Log Quieting**: On Leader, `updateCustomAppServer()` only logs when an application status, IP, or port changes, eliminating repeated `[LOCAL-REGISTRY] Custom App Server running:...` log floods.

## [3.0.70] - 2026-10-21

### Fixed & Feature
- **Cluster Peer Mesh Sync over Fleet Reverse Tunnel (`web-dashboard/fleet-tunnel.ts`, `web-dashboard/registry-manager.ts`, `web-dashboard/server.ts`, `web-dashboard/src/PeerContext.tsx`)**:
  - **Reverse Tunnel Peer Mesh Broadcast (`fleet:peer_mesh` / `fleet:get_peers`)**: Broadcast active cluster peer instances from the Leader's in-memory registry to all connected Spokes over WebSocket reverse tunnels (both on connection, on telemetry ingestion, and in periodic RTT heartbeat loop), ensuring Spoke nodes dynamically learn mesh peers (BR8, DC2, DC7, etc.) without requiring external Cloudflare Worker polling.
  - **Spoke Registry Cache & Target Synthesis**: Added `updatePeersFromLeader()` in `RegistryManager` to cache cluster peers received from the Leader, allowing `TargetsManager.synthesizeFromRegistry()` to automatically display learned cluster targets with `meta.registry: true` on Spokes.
  - **Leader Self-Registration**: Ensured the Leader always registers its own local instance into `LocalRegistryServer` so all connected Spokes receive the Leader target in their mesh list.
  - **Cluster Peers Exposure on Spokes**: Updated `/api/registry/status` and `/api/mesh/status` on Spoke nodes to return `registryManager.getPeers()` under `local_instances`, and updated `PeerContext.tsx` so Spoke UI components and dropdowns display all cluster peers.

## [3.0.69] - 2026-10-21

### Fixed
- **Fleet Reverse Tunnel Auth Scope (`web-dashboard/fleet-tunnel.ts`)**:
  - Fixed `ReferenceError: clientIp is not defined` crash in reverse tunnel authentication middleware by declaring `clientIp` prior to candidate node token resolution.

## [3.0.68] - 2026-10-21

### Fixed & Resiliency
- **Fleet Tunnel Diagnostic Endpoint (`web-dashboard/server.ts`)**:
  - Fixed `ReferenceError: APP_VERSION is not defined` crash in `/api/system/tunnel-status` by defining `APP_VERSION` at startup from `PROJECT_ROOT/VERSION`.
- **Fleet Reverse Tunnel Peer Authentication Fallback (`web-dashboard/fleet-tunnel.ts`)**:
  - Added fallback lookup in `magicJoinManager.getNodeTokenForPeer` on the Leader when Spoke connects without explicitly attaching `auth.nodeToken` in the WebSocket handshake.
- **Magic Join Backward Compatibility (`web-dashboard/server.ts`)**:
  - Restored `jwt_secret: SECRET_KEY` in `POST /api/fleet/join-redeem` response alongside `node_token` to guarantee seamless compatibility with legacy Spokes.

## [3.0.67] - 2026-10-21

### Security & Fixed
- **Fleet Gateway, Loopback Trust & Magic Join Security Hardening (`web-dashboard/server.ts`, `web-dashboard/fleet-tunnel.ts`, `web-dashboard/magic-join-manager.ts`, `Scripts/stigix-cli.py`, `install.sh`)**:
  - **Per-Process Loopback Secret (`INTERNAL_LOOPBACK_SECRET`)**: Replaced plain `x-gateway-source` loopback header trust with a 256-bit per-process secret (`x-internal-tunnel-secret`) injected exclusively by `FleetTunnelManager` and persisted in `config/.cli-local-secret` (`0600`) for local CLI (`X-Stigix-Cli-Secret`), preventing authentication bypass behind local reverse proxies (Nginx/Caddy).
  - **Fleet Gateway Access Control (`/api/gateway/:peerId/*path`)**: Enforced administrator role verification, blocked loopback/self targets (`127.0.0.1`, `localhost`, `::1`, `0.0.0.0`, self-instance), and blocked remote proxying of sensitive cluster/auth mutation endpoints (`/api/registry/join-with-token`, `/api/registry/unenroll`, `/api/fleet/join-*`, `/api/auth/*`).
  - **Protected Enrollment (`POST /api/registry/join-with-token`)**: Removed unauthenticated loopback bypass, added `force: true` overwrite protection when a node is already enrolled or acting as Leader, and filtered loopback/link-local candidate endpoints.
  - **High-Entropy Cluster Realm & M6 Reverse-Dial Protection**: Eliminated guessable `PRISMA_SDWAN_TSGID` / `'default-stigix-realm'` realm derivation in favor of an auto-generated 256-bit persistent key (`config/cluster-realm.key`), and restricted M6 `isLeaderDial` adoption to non-Leader nodes explicitly awaiting a token realm without overwriting local `JWT_SECRET`.
  - **Scoped Node Credentials (`STIGIX_NODE_TOKEN`)**: Stopped returning the Leader's master `SECRET_KEY` in `POST /api/fleet/join-redeem`; issued per-node revocable `STX-NODE` tokens signed with a derived HMAC tunnel key (`deriveFleetTunnelKey`) while preserving 100% backward compatibility with shared-secret `.env` deployments.

## [3.0.66] - 2026-10-21

### Fixed
- **Magic Join Token Generation & Peer Token Redemption (`web-dashboard/server.ts`)**:
  - Fixed a `ReferenceError: systemSettings is not defined` runtime exception when invoking `GET /api/fleet/join-token` to generate a Magic Join onboarding token on the Leader.
  - Replaced undefined `systemSettings` references with `getSystemSettings()` and `saveSystemSettings()` in token generation and stateless Cloudflare rendezvous token redemption endpoints.

## [3.0.65] - 2026-10-21

### Fixed
- **Persistent Leader Mode & Zero-.env Configuration (`web-dashboard/registry-manager.ts`, `web-dashboard/server.ts`)**:
  - Fixed an issue where nodes promoted to `leader` via the Web UI reverted to `standalone` mode upon container restart or upgrade when Cloudflare registry was not configured in `.env`.
  - Mode determination (`system-settings.json`) is now evaluated before any optional Cloudflare bootstrap check, ensuring local Leader operation persists across all container upgrades.
  - Automatically initializes local registry server and heartbeat client for local LAN/mesh operations without external Cloudflare dependencies.
  - Synchronizes `STIGIX_REGISTRY_MODE` directly into `.env` if mounted/present when updated via the UI, while maintaining `config/system-settings.json` as the resilient primary source of truth.

## [3.0.64] - 2026-10-21

### Fixed
- **Unrestricted Stigix Cloud Synthetic Probes on Standalone Nodes (`web-dashboard/src/Settings.tsx`, `web-dashboard/server.ts`, `web-dashboard/target-manager.ts`)**:
  - Removed obsolete UI validations and warning banners requiring a `Master Key` or `TSG ID` to configure Stigix Cloud probes (`target.stigix.io`).
  - Standalone nodes without Prisma SD-WAN credentials or master keys can now freely create, edit, and run Cloud synthetic probes.
  - Added automatic fallback to `https://target.stigix.io` for cloud targets when `STIGIX_TARGET_BASE_URL` is unset or commented out.
  - Added dedicated full resolved URL & CLI command test actions (`Copy URL` / `Copy cURL`) in Connectivity Performance view for transparent testing and troubleshooting.

## [3.0.63] - 2026-10-21

### Removed
- **Cloudflare Target Master Key Deprecation (`stigix-cloudflare-target`, `web-dashboard`, Docker Compose & Installers)**:
  - Completely removed `STIGIX_TARGET_MASTER_KEY` / `MASTER_SIGNATURE_KEY` secret requirement and URL signature verification across the entire stack.
  - The Cloudflare Target Worker operates as an open stateless synthetic benchmark responder (latency, jitter, throughput, and EICAR antivirus probes) without requiring HMAC verification or secret key exchanges.
  - Removed master key configuration fields from Settings UI, eliminated key verification warnings from Security tests, and cleaned up Docker Compose templates and installation scripts (`install.sh`, `install-autodocker.sh`, `install-latest-beta.sh`).

### Added
- **Streamlined Peer Onboarding & Cloud Edge Documentation (`docs/DEPLOYMENT_SCENARIOS_AND_CLOUD_EDGE.md`)**:
  - Added comprehensive architectural guide covering Stigix operating modes (`standalone`, `leader`, `peer`), LAN direct peering, and optional BYOC Cloudflare Edge integration (WAN Relay & Target probes).

## [3.0.62] - 2026-10-21

### Added
- **ChangeGuard Multi-Domain Customer-Centric State Capture & Delta Comparison (`web-dashboard/snapshot-manager.ts`, `web-dashboard/server.ts`, `web-dashboard/src/ChangeGuard.tsx`, `web-dashboard/ai-copilot/ai-tools.ts`)**:
  - **Auto-Generated Default Snapshot Naming & Quick Suffix Pills**: Pre-populated the Snapshot Capture modal with a structured `YYYYMMDD-HHMM-<SITE>-<SEQ>-baseline` format and added 1-click suffix pills (`-baseline`, `-pre-change`, `-post-change`, `-qos-test`, `-failover`), plus automatic server-side fallback via `SnapshotManager.generateDefaultName()`.
  - **Voice & RTP Collaboration QoE Capture & Delta (`voice` / `voiceDelta`)**: Added historical and live capture of RTP Voice telemetry (`avgMos`, `minMos`, `avgRttMs`, `avgJitterMs`, `avgLossPct`, codec, and per-target Voice server stats) from `voice-stats.jsonl`, with automated MOS regression alerts ($\Delta \text{MOS} \le -0.15$ or post-change $\text{MOS} < 3.8$) and a dedicated per-target Voice QoE comparison table.
  - **VyOS Underlay & WAN QoS Impairment Tracking (`vyos` / `vyosDelta`)**: Captured VyOS router status, interface up/down states, active QoS latency (`ms`) and packet loss (`%`) rules, and BGP blackhole blocks, displaying before/after interface impairment deltas directly in ChangeGuard.
  - **Full SD-WAN & SASE Overlay Comparison (`sdwanTopology` / `sdwanDeltas`)**: Always included all Prisma SD-WAN sites and ION devices in snapshot comparisons (including `STABLE_ONLINE` sites) alongside per-device WAN circuit counts (`wanUpCount`/`wanTotalCount`) and Prisma Access SASE IPsec service link counts (`serviceLinksUpCount`/`serviceLinksTotalCount`).
  - **Executive KPI Summary Cards & Enriched DEM Matrix Filtering**: Added a 4-card executive KPI header (Voice QoE MOS, DEM App Latency, SD-WAN & SASE Overlay, Underlay & QoS Impairments) and enhanced the DEM Path Matrix with protocol badges, before/after scores (`0–100`), status filter pills (`All`, `Changed`, `Degraded`, `Improved`), search, and severity-first sorting.

### Fixed
- **ChangeGuard DEM Probe Metrics Extraction & Legacy Snapshot Backfill (`web-dashboard/snapshot-manager.ts`, `web-dashboard/server.ts`)**:
  - Fixed `SnapshotManager` to read `ConnectivityResult` nested metrics (`metrics.total_ms`, `metrics.jitter_ms`, `metrics.loss_pct`, `reachable`, `score`, `httpCode`) instead of `0.0 ms`, and added `enrichSnapshotIfNeeded()` so previously recorded snapshots on disk are automatically backfilled from `connectivityLogger` and `voice-stats.jsonl` around their capture timestamp.
  - Added `persist: false` when capturing temporary live states for `vs Current Live State` comparisons so transient comparisons no longer pollute the saved snapshot list on disk.

## [3.0.61] - 2026-10-21

### Fixed
- **Failover / Convergence Self-Healing Sequence Tracking, Jitter-Tolerant Blackout Detection & Historical Charts (`engines/stigix-go/convergence.go`, `engines/convergence_orchestrator.py`, `web-dashboard/server.ts`, `web-dashboard/src/Failover.tsx`)**:
  - **Self-Healing Sequence History & Blackout Calculation (`convergence.go`)**: Replaced the irreversible `250 ms` `accountedSeqs` timeout and `200 ms` silence-only blackout trigger in `stigix-go` with dynamic, self-healing sequence tracking (`sentTimes` + `receivedFlags`) and an adaptive jitter-tolerant in-flight grace window (`max(1.0s, avgRtt*4 + jitter*6)`). Delayed packets on WAN/lab links no longer cause false live packet drops or false `Max Blackout` spikes when 100% of packets arrive (`Sent == Echo == Received` $\rightarrow$ `0 ms` blackout and `100%` blue sequence bar).
  - **Python Fallback Alignment (`convergence_orchestrator.py`)**: Aligned the Python convergence engine's live in-flight grace window (`min 1.0 s`) and overdue sequence-gap threshold with the Go engine.
  - **Historical Telemetry Charts & Shutdown Race Protection (`convergence.go`, `server.ts`, `Failover.tsx`)**: Updated `ConvergenceSeriesPoint` in `stigix-go` to export the full Recharts schema (`time`, `timeLabel`, `elapsedLabel`, `elapsedSec`, `ts`, `rtt`, `jitter`, `loss`), added `pendingConvergenceSeriesMap` in `server.ts` so `POST /api/convergence/history/save-metrics` never loses client series data while the Go engine is in its post-stop grace period, and added backward-compatible normalization in `Failover.tsx` so previously saved Go history records render their `RTT LATENCY`, `JITTER`, and `PACKET LOSS SPIKE` curves and clean up false zero-loss blackout badges.

### Added
- **Native Go Multicast Studio Data-Plane (`engines/stigix-go/multicast.go`, `engines/stigix-go/main.go`, `web-dashboard/server.ts`)**:
  - Migrated Multicast Studio UDP sender (`mcast-send`) and receiver (`mcast-recv`) from Python processes to the native `stigix-go` engine with automatic Python fallback.
- **Prisma Access Remote Networks Public IP Exporter (`web-dashboard/remote-networks-manager.ts`, `web-dashboard/server.ts`, `web-dashboard/src/RemoteNetworksModal.tsx`)**:
  - Added on-demand Prisma Access Remote Networks IP discovery and cloud firewall whitelist export in the dashboard header.

## [3.0.60] - 2026-10-20

### Performance
- **Digital Experience, IoT & Peer Context Switch Acceleration (`web-dashboard/server.ts`, `web-dashboard/connectivity-logger.ts`, `web-dashboard/iot-manager.ts`)**:
  - **Instant `/api/connectivity/test` via `latestByEndpoint` Index**: Added an $O(1)$ `latestByEndpoint` map (`getLatestResult(idOrName)`) in `ConnectivityLogger` and updated `GET /api/connectivity/test` to return the latest background probe results immediately (`< 20 ms` instead of executing all 35+ probes sequentially for `104.9 s` and triggering `504 Gateway Timeout` on Peer context switches), while preserving on-demand live probing via `?live=true`.
  - **Zero-Disk-Read `ConnectivityLogger` Tail & Multi-Range Stats Cache**: Increased `MAX_IN_MEMORY` from `8,000` to `15,000` samples with a `memoryCoversFullTail` tracking flag so `getEffectiveResults()` serves `15m`/`1h` queries directly from RAM without re-reading and parsing the `4 MB` JSONL tail from disk on every poll (`1,050 ms` $\rightarrow$ `7.4 ms`), and converted `statsCache` into a per-range `Map` so `15m`, `1h`, and `24h` queries never evict each other.
  - **Lightweight `/api/iot/devices` Payload & `mtimeMs` Config Cache**: Updated `IoTManager.getDeviceStatus(id, includeLogs = false)` to omit the 50-entry per-device `logs` history array on list polling (still included when joining the live device log room or via `?includeLogs=true`) and cached `iot-devices.json` by `stat.mtimeMs`, shrinking the `/api/iot/devices` payload on 100-device nodes by `-90.7%` (`1.54 MB` $\rightarrow$ `143 KB`) and cutting response time from `891 ms` down to `17 ms`.
  - **Cached `/api/system/health-matrix`, `/api/system/gateway-ip` & `/api/connectivity/public-ip`**: Added a `3 s` response cache on `health-matrix` with `60 s` `df -k /` caching and tail-only reading (`readLastLinesSync`) of `voice_stats.jsonl` (`365 ms` $\rightarrow$ `6.8 ms`), a `15 s` OS route/ping probe cache on `gateway-ip`, and a `60 s` cache on `public-ip`.

### Fixed
- **AI Copilot & FastMCP Digital Experience Summary Accuracy (`web-dashboard/ai-copilot/ai-tools.ts`, `mcp-server/src/lib/orchestrator.py`)**:
  - Aligned `get_digital_experience_summary` with `ConnectivityLogger` schema (`endpointId`, `endpointName`, `httpCode`, `metrics.total_ms`, `score`, `reachable`) and newest-first sample ordering so active probes accurately report `samples_count`, `avg_rtt_ms`, `p95_rtt_ms`, and `avg_score`.

## [3.0.59] - 2026-10-20

### Changed
- **Resident Go Probe RPC Server & Zero-Blocking Event Loop Optimization (`engines/stigix-go/probe.go`, `engines/stigix-go/main.go`, `web-dashboard/server.ts`, `web-dashboard/target-manager.ts`, `stigix-all-in-one/supervisord.conf`)**:
  - **Resident Probe RPC Server (`127.0.0.1:19090/probe`)**: Embedded a local loopback HTTP RPC server inside `stigix-go daemon` so all connectivity, security (HTTP/DNS/Threat), and cloud probes execute as lightweight goroutines (`~4 KB` stack) reusing the resident TLS Root CA pool instead of spawning short-lived `/usr/local/bin/stigix-go probe` OS processes (`10.8 MB RSS`, `22–24% CPU`, and `<defunct>` zombies), with transparent CLI fallback.
  - **Zero-Blocking Node.js Event Loop for WebSocket Fleet Tunnels**: Replaced all synchronous `execSync` calls in `server.ts` background intervals and telemetry collectors (`tail -n 20/50`, `ip route`, `ps -eo stat,comm | grep`) with pure in-memory/filesystem readers (`readLastLinesSync`, `/proc/net/route` with 15s TTL cache, and `/proc` stat reader), reducing WebSocket tunnel Ping/Pong RTT on loaded nodes from `133–171 ms` down to `6–8 ms` (`-94%`).
  - **Direct Node Execution in `supervisord.conf`**: Replaced `npx tsx server.ts` with direct `/usr/bin/node` execution using `tsx` preflight/loader hooks, eliminating 3 idle wrapper processes (`npm exec`, `sh`, `node .bin/tsx`) and saving `~90–108 MB RSS` and `23–35 OS threads` per container.
  - **Go Engine Default & External MCP Server Toggle**: Enabled the native Go Engine (`stigix-go`) out-of-the-box by default with hot-swappable UI runtime switching (`System > Settings > Engine Runtime`), and disabled the external FastMCP server by default (`autostart=false`) with an on-demand UI toggle (`System > Settings > External MCP Server`).

## [3.0.58] - 2026-10-19

### Added
- **Prisma SD-WAN Orphan App Cleanup & Auto-Purge on Deletion (`custom-tcp-apps/api-routes.ts`, `custom-tcp-apps/prisma-sdwan-app-service.ts`, `PrismaAppSyncModal.tsx`)**:
  - Automatically purges the corresponding `stgx-` Custom App Definition on the Prisma SASE controller when a local Custom TCP Application is deleted.
  - Added orphan detection and one-click cleanup in the Prisma SD-WAN App Sync modal for `stgx-` application definitions on the controller that no longer match any local application.

### Fixed
- **AI Copilot Security Probe & Batch Category Resolution (`web-dashboard/server.ts`, `web-dashboard/ai-copilot/ai-tools.ts`, `mcp-server/src/lib/orchestrator.py`)**:
  - Fixed `/api/security/profile` so `url_categories` and `dns_categories` are populated on the `securityProfile` response object (preventing `run_security_url_batch` and `run_security_dns_batch` from failing with `"No URL/DNS categories found in security profile."`).
  - Added automatic category slug/name resolution in `run_security_probe` (e.g., passing `target: "adult"` resolves to `https://urlfiltering.paloaltonetworks.com/test-adult` instead of failing with `Could not resolve host: adult`).
- **AI Copilot Custom TCP Application Creation, Peer IP Resolution & Listener Idempotency (`tcp-app-manager.ts`, `tcp-server-runtime.ts`, `ai-tools.ts`, `orchestrator.py`)**:
  - Made `TcpAppManager.startListener` idempotent when the application's own listener is already bound and listening, eliminating false `Port <N> is occupied on the host` (`listenerState: "port_conflict"`) errors when `create_custom_tcp_app` starts an already auto-started listener.
  - Added `collectFabricEndpoints` and `matchFabricEndpoint` in `ai-tools.ts` to resolve peer names (`target_peers` in `create_custom_tcp_app` and `peer_name_or_host` in `add_tcp_app_peer`) against `registryManager` status/peers and `targetsManager` merged targets, ensuring peer overlay IPs (e.g., `192.168.219.1` instead of hostname `"BR8-Ubuntu"`) are attached automatically.
  - Exposed `fixed_delay_ms`, `random_delay_min_ms`, and `random_delay_max_ms` parameters in `create_custom_tcp_app` with realistic non-zero defaults (`500 ms` fixed delay, `100–1000 ms` random delay).

## [3.0.57] - 2026-10-19

### Fixed
- **IoT Emulator Daemon Orphaned Thread & Shutdown Fix (`iot/iot_emulator.py`, `web-dashboard/iot-manager.ts`)**:
  - Fixed a race condition in `iot_emulator.py` (`_staggered_start` and `_boot_sequence`) where stopping a device or calling `stop_all` during the initial stagger delay (`0–30s`) or DHCP handshake allowed the delayed startup thread to wake up afterward, set `self.running = True`, and spawn orphaned protocol/bad-behavior threads that could no longer be stopped.
  - Updated `IoTManager` (`stopAll` and `stopDevice`) to cleanly terminate the background `iot_emulator.py --daemon` process once `managedDevices.size === 0` and prevent automatic daemon restarts when no IoT devices are active.

## [3.0.56] - 2026-10-19

### Changed
- **Distinct Latency & Packet Loss QoS Badges in Topology (`Topology.tsx`)**:
  - Added separate single-line badges for injected **Latency** (`⏱️ +Xms` in amber) and **Packet Loss** (`📉 Y%` in orange) across WAN backbone port cards (`VyOSRouterNode`), LAN VyOS port cards (`VyOSLanRouterNode`), site LAN VyOS chips (`SiteNode`), and the interactive port control modal (`renderVyosControls`).
  - Wired live optimistic `getVyosInterfaceQos` and `getVyosInterfaceStatus` state directly into `VyOSRouterNode` interface resolution so QoS/shut updates reflect immediately on the canvas.

## [3.0.55] - 2026-10-19

### Changed
- **Simplified VyOS Port Control & Traffic Control Modals (`Topology.tsx`, `VyosTrafficControlModal.tsx`)**:
  - **Port-Focused VyOS Action Modal (`Topology.tsx`)**: Removed the redundant multi-interface selector pill bar inside the port modal and hid both the `Prisma ION` blue correlation widget and `DENY SITE` button whenever the clicked VyOS port is not directly connected to a Prisma ION interface (e.g., standalone `DCI / MPLS`, `APP SUBNET`, or `INTERNET EXIT` interfaces on DC LAN VyOS routers).
  - **Streamlined VyOS Traffic Control Modal (`VyosTrafficControlModal.tsx`)**: Removed the `Quick-Select Site / WAN Endpoint:` section, `Firewall Tag 999` header badge, and `Tag: 999 · Zero Interface Dependencies` footer text to reduce visual noise.

## [3.0.54] - 2026-10-19

### Changed
- **Automatic Fleet Sync for Convergence SLA, Voice Config, and Prisma SASE (`web-dashboard/server.ts`)**:
  - Wired `triggerAutoSyncFleetBundle` (2.5s debounce) on the Leader when saving or importing **Convergence SLA thresholds** (`convergence-sla`), **Voice / VoIP server & codec settings** (`voice-config`, while preserving each peer's local voice generator `enabled` state), and **Prisma SASE API credentials** (`prisma-sase`).
  - Kept **`iot-config`** strictly manual on publish to prevent accidental duplicate MAC address (`macvlan` / DHCP) emulation conflicts across branch sites.

## [3.0.53] - 2026-10-19

### Fixed
- **Live Session Reconciliation & Fleet Hot-Reload for Custom TCP Applications (`tcp-client-runtime.ts`, `tcp-app-manager.ts`, `provisioning-manager.ts`, `api-routes.ts`)**:
  - **Dynamic Runtime Session Reconciliation (`reconcileRunningSessions`)**: When a running Custom TCP Application's peer list or stream count is updated (locally or via Leader push), `TcpClientRuntime` now keeps existing sessions to unchanged peers open, immediately spawns new sessions for newly added/enabled peers (such as adding a new branch site), and cleanly closes obsolete sessions for removed/disabled peers—eliminating the need to manually Stop/Start the client on every peer in the fleet.
  - **Complete `hotReload()` Propagation**: `TcpAppManager.hotReload()` now forwards updated application configurations directly to both `serverRuntime.updateConfig(app)` and `clientRuntime.updateConfig(app)` on existing app instances.
  - **Authoritative Peer Topology Sync & Leader Auto-Sync**: `ProvisioningManager.applyGlobalBundle` now applies the Leader's `peers` topology authoritatively across peers, and Custom TCP App CRUD endpoints (`POST`, `PUT`, `DELETE`, `duplicate`, `import`, `peers`) now trigger the Leader's 2.5s fleet Auto-Sync automatically upon saving.
- **Static Session Filter Bar without Horizontal Layout Shift (`CustomApps.tsx`)**:
  - Made the `Issues` filter button always statically rendered with fixed-width `tabular-nums` counters so that transient `DELAYED` or `DEGRADED` session states never shift the `[ Outgoing | Split | Incoming ]` or `[ All | Up | Issues ]` controls horizontally.

## [3.0.52] - 2026-10-19

### Changed
- **Custom Applications Ergonomics & Visual Simplification (`CustomApps.tsx`)**:
  - **Streamlined Top Header**: Removed redundant marketing subtitle and badge; grouped the local node identity badge (`siteName`), `LIVE` indicator, and `Refresh` button beside the title while cleanly separating Global Fleet Controls (`Start All` / `Stop All`) and Catalog Actions (`Import | Export` + `+ New App`) on the right.
  - **Compact App Identity & Action Bar**: Consolidated protocol, port, traffic profile (`Client Mode -> Server Behavior`), health badge, and auto-start status onto a single scannable line; added a direct `Delete` action button alongside `Prisma SD-WAN` and `Edit`.
  - **Contextual Engine Controls in KPI Cards**: Moved `Start/Stop Listener` and `Start/Stop Client` interactive pill buttons directly into the `Incoming (Server)` and `Outgoing (Client)` KPI card headers; replaced hardcoded static labels in `Stability & Failover` with actual application `Streams/Peer` and `Timeout` settings.
  - **Adaptive Session View & Decluttered Tables**: Removed redundant table descriptions, shortened the search input placeholder, and added an adaptive layout (`Outgoing | Split | Incoming` switcher) that automatically expands active session tables to 100% width when only one direction is populated.
- **Extended Daily Log & PCAP Retention Policy (`web-dashboard/server.ts`)**:
  - Added `voice-stats.jsonl` to the daily 10 MB / 10,000-line pruning list alongside `convergence-history.jsonl` and `xfr-results.jsonl`.
  - Added automatic cleanup for ad-hoc packet captures in `config/captures/*.pcap` (14-day retention and 500 MB FIFO cap, preserving `config/pcap-uploads/`).

## [3.0.51] - 2026-10-19

### Added
- **Explicit "Today" Indicator & Compact Formatting in Security Posture Dashboard (`ScoreDashboard.tsx`)**:
  - Added a dedicated "TODAY" label above blocked and allowed counter badges to clearly signal that live counters reflect today's activity cycle.
  - Implemented compact number formatting (`formatCount`: `10.5k`, `1.2M`) with exact counts displayed in tooltips on hover, preventing UI overflow or layout shifts when test volumes scale up.

### Changed
- **Safe Daily Midnight Security Counter Cycle (`web-dashboard/server.ts`)**:
  - Restored automatic midnight reset specifically for daily counter gauges (`config.statistics`) to provide fresh daily efficacy metrics.
  - Guaranteed zero data loss: midnight resets strictly preserve persistent test execution histories (`test-results.jsonl`, `security-history.jsonl`), rolling backups, and sequential test counter IDs (`test-counter.json`). Historical test purges remain strictly manual via `DELETE /api/security/statistics`.

## [3.0.50] - 2026-10-19

### Fixed
- **Resilient JSONL Parsing for Historical Log Endpoints (`web-dashboard/server.ts`)**:
  - Guarded JSON parsing with per-line `try/catch` and `.filter(Boolean)` in `GET /api/convergence/history`, `getSecurityUIConfig()`, `GET /api/voice/stats`, and voice MOS calculation telemetry.
  - Skips any corrupt or incomplete lines cleanly without aborting with HTTP 500 error, guaranteeing that historical test records never disappear from the UI due to a single malformed write.
- **Removed Unintended Midnight Security Statistics Reset (`web-dashboard/server.ts`)**:
  - Completely removed the unprompted `scheduleMidnightReset()` routine that wiped security counters, erased historical logs via `testLogger.deleteAll()`, and restarted test IDs at 0 every midnight.
  - Cumulative security efficacy statistics, posture scores, and test counters now persist continuously over time as intended; resetting statistics is strictly reserved for explicit manual administrator action (`DELETE /api/security/statistics`).

## [3.0.49] - 2026-10-18

### Added
- **Mermaid Architecture Diagram Rendering in PDF Tooling (`Scripts/md2pdf.py`)**:
  - Automatically compiles Mermaid code blocks into high-resolution images via Kroki with local disk caching, embedding clear architectural diagrams directly into generated PDF documentation.

### Fixed
- **Packet Capture Stop & Dissection Notification Deduplication (`web-dashboard/src/PacketCapture.tsx`)**:
  - **Eliminated Race Condition on Manual Stop**: Stopping capture via `handleStopCapture` immediately clears capture state, activates an `isStoppingRef` flag, and cancels pending polling ticks, preventing the background poller from racing with a redundant "Packet capture completed" notification and duplicate dissection dispatch.
  - **Sequential Chained Polling**: Replaced unmanaged `setInterval` with recursive, cancellable `setTimeout` ensuring only one `/api/capture/status` request is ever in-flight at a time, eliminating duplicated completions when capture stops automatically (duration or packet limit reached).
  - **Toast Deduplication with Stable ID**: Bound `react-hot-toast` loading and completion toasts to a deterministic ID (`dissect-${displayName}`), preventing stacked duplicate "Dissecting..." toasts on screen.
  - **Concurrent Dissection Guard (`dissectingFileRef`)**: Added an in-memory guard ref that drops concurrent requests to dissect the same PCAP trace.

## [3.0.48] - 2026-10-18

### Changed & Simplified
- **Simplified SD-WAN Overlay Tunnel Inspector Widget (`web-dashboard/src/Topology.tsx`)**:
  - Removed internal CGNAT Shim IPs (`Shim: 100.64.x.x`) from both Source and Peer endpoint boxes in the overlay tunnel card, preserving focus on the physical WAN IP, site/device names, and VEP ID with 1-click `Copy ION CLI` (`dump vpn status VpnID=<vep_id>`).
  - Removed redundant `All Circuit Tunnels` button from the bottom of the card (circuits and their tunnel drawers remain directly accessible by clicking physical circuit badges on canvas).
  - Removed misleading `Trace Path` button from the overlay tunnel inspector card (host/container ICMP traceroutes do not represent SD-WAN underlay paths and no ION on-demand underlay traceroute API exists).

## [3.0.47] - 2026-10-18

### Fixed & Enhanced
- **Preserved Strict 3-State SD-WAN Tunnel Visualization (`web-dashboard/src/Topology.tsx`, `engines/getflow.py`, `Scripts/getflow.py`)**:
  - **3-State Canvas & Tooltip Standard**: Restored pure 3-state rendering across the map canvas edges, hover tooltips, filter pills, and side drawer:
    - **`ACTIVE`** (Emerald green `#10b981`): Forwarding data traffic.
    - **`INACTIVE`** (Blue `#3b82f6`): Operational Up tunnels in standby mode (passive cluster member or backup circuit) or not usable for transit.
    - **`DOWN`** (Rose red `#ef4444`): Physically down or unreachable peer tunnels.
  - **Diagnostic Reason in Inspector Widget**: The diagnostic `status_reason`, `status_reason_code`, and `status_reason_detail` are clearly surfaced inside the floating inspector widget card when clicking any tunnel (e.g. `Core Peering is down in DC` when a Hub BGP peer is down, or `Cluster / Standby Member Path`, or `Peer is unreachable`).
  - **Hub/Datacenter Scoped BGP Peer Filtering**: Scoped Core BGP peer checks exclusively to Hub/DC sites to eliminate false positives from spoke branch LAN BGP peers.
  - **1-Click ION CLI Copy**: Fixed clipboard copy handler argument ordering for `dump vpn status VpnID=<vep_id>` for local and peer ION endpoints.

## [3.0.46] - 2026-10-18

### Fixed
- **SD-WAN Topology Engine Missing `time` Import (`engines/getflow.py`, `Scripts/getflow.py`)**:
  - Added missing `import time` required by `get_bulk_topology` when computing `now_ms` for correlation events windowing and tunnel state uptime duration (`uptime_sec`).
  - Verified end-to-end live on `DC1` (`192.168.122.51`) across all 11 SD-WAN sites and confirmed exact root-cause output on `BR1` tunnels (`1772715388344016045`, `1747404411372004345`, `1747408660494004645`).

## [3.0.45] - 2026-10-18

### Added & Enhanced
- **SD-WAN Overlay Tunnel Live Root-Cause Diagnostics & 1-Click ION CLI VEP Inspector (`engines/getflow.py`, `Scripts/getflow.py`, `web-dashboard/server.ts`, `web-dashboard/src/Topology.tsx`)**:
  - **4-State Tunnel Classification**: Distinguished between **`ACTIVE`** (forwarding traffic), **`STANDBY`** (`status: up, usable: true, active: false`), **`UP · NOT USABLE`** (`status: up, usable: false` rendered with amber dashed line `#f59e0b`), and **`DOWN`** (`status: down`).
  - **3-Tier Root-Cause Fault Engine (`status_reason`, `status_reason_code`, `status_reason_detail`)**:
    - **Tier 1 (Prisma Correlation Events)**: Queries `POST /sdwan/v2.1/api/anynetlinks/correlationevents/query` to map official controller fault codes (`PEERING_CORE_DOWN` ➔ `Core Peering is down in DC`, `NETWORK_VPNPEER_UNREACHABLE` ➔ `Peer is unreachable`, `NETWORK_VPNBFD_DOWN` ➔ `BFD session is down`).
    - **Tier 2 (Real-Time Core BGP Peer Check)**: Queries `POST /sdwan/v2.0/api/bgppeers/status/query` across Hub/DC routers to detect down Core BGP peers (`scope: "core"`) causing `Not Usable` overlay states and surfaces the exact peer IP and down duration.
    - **Tier 3 (State Fallback)**: Gracefully falls back to `GET /sdwan/v2.0/api/vpnlinks/{id}/state` when `/status` returns `400 VPL_ACTION_INSUFFICIENT_VPE` on unreachable tunnels.
  - **VEP IDs, Tunnel Shim IPs & 1-Click ION CLI Copy (`dump vpn status VpnID=<vep_id>`)**:
    - Queries `POST /sdwan/v2.0/api/vpnlinks/query` to extract endpoint-specific `vep1_id`, `vep2_id`, `vep1_shim_ipv4`, and `vep2_shim_ipv4`.
    - Displays the exact local `VEP ID`, tunnel `Shim IP` (`100.64.x.x`), and a 1-click **`Copy ION CLI`** button on both the **SOURCE ENDPOINT** and **REMOTE ENDPOINT** cards (`dump vpn status VpnID=<vep_id>`).
  - **On-Demand Live Tunnel Inspection Endpoint (`GET /api/topology/vpn-link/:vpnId/inspect`)**:
    - Clicking any overlay tunnel on the topology canvas or in the Circuit Tunnels drawer triggers an instant (~150ms) live controller check to refresh operational status, uptime duration (`last_state_change`), flap count, cipher/BFD parameters, and fault reasons in real time.

## [3.0.44] - 2026-10-18

### Added & Enhanced
- **SD-WAN Overlay & VyOS Underlay Topology in ChangeGuard Snapshots (`snapshot-manager.ts`, `server.ts`, `ChangeGuard.tsx`)**:
  - **Prisma SD-WAN Topology Capture**: Integrated full SD-WAN topology capture into state snapshots (`POST /api/snapshots`), retrieving all 11 Prisma SD-WAN sites, ION devices, interfaces, and service link states via `prisma_sase` client cache.
  - **Comprehensive Multi-Layer Diff Engine**:
    - **Stigix Mesh (Peer Tunnels)**: Accurately computes tunnel availability and regressions across Stigix peer nodes.
    - **SD-WAN Overlay (IONs & Sites)**: Tracks disconnected ION devices (-30 score penalty, automatic `NO_GO` verdict).
    - **VyOS Underlay Routers**: Detects offline/unreachable underlay routers (-25 penalty per router, automatic `NO_GO` verdict).
    - **DEM Probes**: Latency and packet loss regression scoring.
  - **Diagnostic Error Handling & Resilience**:
    - Wrapped `POST /api/snapshots/diff` with complete try/catch handling and diagnostic details.
    - Fixed property mapping between `SnapshotDemDelta` and probe comparison objects.
    - Fixed VyOS underlay router diff comparison to match router IDs/names and online status rather than reference equality.
  - **Terminology Clarification**:
    - Clearly demarcated **Stigix Mesh** (inter-Stigix peer tunnels) from **SD-WAN Overlay** (inter-ION IPsec tunnels) and **VyOS Underlay**.
  - **Live Verification**: Validated live on SD-WAN lab node BR8 (`192.168.123.102`), achieving clean `GO` (100/100) snapshot comparisons.

## [3.0.43] - 2026-10-18

### Fixed
- **Navigation Feature Flag Propagation (`web-dashboard/src/App.tsx`)**:
  - Forwarded `snapshots_enabled: features.snapshots_enabled` to `SidebarRail` and `SearchPaletteModal`.
  - Fixes missing `ChangeGuard (Before/After)` menu entry under the `Validate` flyout menu when `ENABLE_CHANGE_SNAPSHOTS=true`.
  - Rebuilt and hot-deployed production assets to BR8.

## [3.0.42] - 2026-10-18

### Changed & Refined
- **ChangeGuard Alignment to SD-WAN IPsec Overlay Architecture (`ChangeGuard.tsx`, `ai-tools.ts`, `snapshot-manager.ts`, `navigationConfig.ts`, `PRD_CHANGE_GUARD_BEFORE_AFTER_DIFF.md`)**:
  - Replaced all legacy "WireGuard" terminology and assumptions with **SD-WAN IPsec Overlay Mesh Tunnels** across the UI dashboard, tables, navigation, and AI Copilot prompt descriptions.
  - Removed default WireGuard port fallback (`51820`) in `snapshot-manager.ts` in favor of dynamic SD-WAN peer port mapping.
  - Synchronized and validated live on SD-WAN lab node BR8.

## [3.0.41] - 2026-10-18

### Fixed & Enhanced
- **ChangeGuard API Harmonization & Web UI Integration (`server.ts`, `ChangeGuard.tsx`)**:
  - Enriched `GET /api/snapshots` to return normalized metadata fields (`tunnels_count`, `tunnels_up`, `dem_probes_count`, `dem_healthy_count`, `iso_time`, and full node identity) compatible with the Web Dashboard table and timeline.
  - Aligned `POST /api/snapshots/diff` to accept both `{ baseline_id, current_id }` and `{ baseline, target }`, and return structured `DiffReport` payloads with top-level `score`, `verdict`, formatted tunnel and DEM probe comparisons for real-time UI rendering.
  - Validated live on SD-WAN lab node BR8 (`192.168.123.102`): baseline snapshot capture, live state delta comparison, and `GO` verdict computation.

## [3.0.40] - 2026-10-18

### Added & Enhanced
- **Stigix ChangeGuard — Before / After State Snapshot & Delta Diff Engine (`snapshot-manager.ts`, `ChangeGuard.tsx`, `ai-tools.ts`, `server.ts`)**:
  - **Core Snapshot Engine & Retention**: Captures node identity, WireGuard overlay mesh tunnels (handshakes, endpoints, UP/DOWN status), and full Digital Experience Monitoring (DEM) probe matrices (average latency, jitter, loss %, health status). Automatically persists timestamped JSON snapshots to `./config/snapshots/` with rotation (capped at 50).
  - **Deterministic Delta Diffing & Verdict Scoring**: Implemented mathematical delta evaluation comparing baseline vs. target/live states with confidence scoring (0–100) and actionable operational verdicts (`GO`, `WARNING`, `NO_GO`). Flags critical regressions (tunnel down, packet loss increase, latency spikes) alongside improvements.
  - **REST API & Feature Flag Security**: Added authenticated endpoints (`GET/POST /api/snapshots`, `GET/DELETE /api/snapshots/:id`, `POST /api/snapshots/diff`) strictly guarded behind the `ENABLE_CHANGE_SNAPSHOTS` feature flag.
  - **AI Copilot Integration**: Added `take_snapshot`, `compare_snapshots`, and `list_snapshots` tools into `ai-tools.ts` for conversational natural language pre/post migration validation.
  - **Web Dashboard UI (`ChangeGuard.tsx`, `navigationConfig.ts`, `App.tsx`)**: Built a dedicated ChangeGuard view in the `Validate` navigation domain featuring interactive Baseline vs. Target comparison, real-time verdict banners, color-coded DEM & WireGuard delta tables, raw JSON inspection, and snapshot timeline management.
  - **Automated Test Suite & PRD**: Added 100% automated test coverage in `test-snapshot-engine.ts` and evolutionary 4-phase PRD in `docs/PRD_CHANGE_GUARD_BEFORE_AFTER_DIFF.md`.

## [3.0.39] - 2026-10-18

### Fixed & Enhanced
- **XFR Speedtest Direction-Aware Metrics & Throughput Doubling Fix (`server.ts`, `ai-tools.ts`, `orchestrator.py`, `test-copilot-suite.ts`)**:
  - Preserved raw `throughput_mbps` in `XfrJobManager.mapSummary()` (`server.ts`) instead of only duplicating it into both `sent_mbps` and `received_mbps`.
  - Removed the `received_mbps + sent_mbps` summation in `get_test_status` and `list_speedtest_history` (`ai-tools.ts`) that caused unidirectional XFR tests (e.g., `121.3 Mbps` upload) to be reported as `242.6 Mbps` bidirectional by the AI Copilot.
  - Added direction-aware normalization (`client-to-server` upload sets `download_mbps = 0`; `server-to-client` download sets `upload_mbps = 0`) and explicit `direction_label` across `ai-tools.ts` and `mcp-server/src/lib/orchestrator.py`.
  - Added automated regression Test 48 in `web-dashboard/tests/test-copilot-suite.ts` and a consolidated Quick-Reference Master Table of all 21 test prompts in `PRD/PRD_AI_COPILOT_RELIABILITY_AND_TEST_PLAN.md`.

## [3.0.38] - 2026-10-17

### Performance & Optimization
- **Fast URL Filtering & DNS Security Test Execution (`server.ts`, `test-logger.ts`, `scm_traffic_log_viewer.py`)**:
  - **Non-Blocking Background SLS Enrichment**: Decoupled `enrichWithSLS()` inside `addTestResult()` so SCM/SLS traffic log correlation runs asynchronously in the background after returning the HTTP test verdict to the UI, eliminating the 10–15s synchronous wait per single test click.
  - **Eliminated DNS Resolution Timeouts in SCM Rule Matcher (`scm_traffic_log_viewer.py`)**: Removed blocking `socket.gethostbyname()` calls in `match_ip_list()` and evaluated wildcard/EDL targets (`Worldwide Any IPv4`, `ADEM_Groups`, `panw-*-ip-list`) first so unresolvable or sinkholed DNS test domains never hang across security rules.
  - **In-Memory `TestLogger` Result Cache (`test-logger.ts`)**: Added an in-memory `cachedResults` array to `TestLogger` so `getLatestStatus()`, `getResults()`, `getLatestVerdicts()`, and `getStats()` serve from memory instead of re-reading and parsing `test-results*.jsonl` from disk on every test or UI poll.
  - **URL Test Acceleration & Parallel Batch Worker Pool (`server.ts`)**: Added a 60s hostname cache to `preDnsCheck()` with a 2s timeout, tightened `curl` timeouts (`--connect-timeout 3 --max-time 4`), and parallelized `/api/security/url-test-batch` with an 8-worker pool.
  - **DNS Test Acceleration & Parallel Batch Worker Pool (`server.ts`)**: Reduced `nslookup` timeout from `5s` to `2s`, skipped redundant retry sleeps (`500ms`/`1500ms`) when the initial query already returned an authoritative `NXDOMAIN`/`SERVFAIL`/sinkhole/NODATA response, and parallelized `/api/security/dns-test-batch` with an 8-worker pool.

## [3.0.37] - 2026-10-17

### Fixed & Enhanced
- **Security Dashboard — Responsive Grid, High-Contrast Category Titles & Selection Reliability (`Security.tsx`)**:
  - **Responsive Breakpoints for 13" MacBook Air vs. 27" Displays**: Adjusted grid breakpoints from `xl:grid-cols-4 2xl:grid-cols-5` to `lg:grid-cols-3 min-[1800px]:grid-cols-4 min-[2200px]:grid-cols-5` (URL Filtering) and `lg:grid-cols-3 min-[1800px]:grid-cols-4` (DNS Security, C2 Scenarios, AI Security) so 13" Retina screens display 3 spacious columns without truncating titles while 27" monitors retain 4–5 columns.
  - **High-Contrast Bright White Category Titles**: Removed `opacity-60` card attenuation and `text-text-muted` dimming on unselected items so all category, domain, and scenario names remain bright white (`text-text-primary dark:text-white`) regardless of selection state.
  - **Instant Optimistic Selection & Custom Checkboxes**: Replaced native `<input type="checkbox">` controls with custom `<Check />` badges and clickable card headers, added immediate optimistic React state updates in `saveConfig()`, and guarded 15s background polling (`fetchConfig()`) with `savingConfigCountRef` to prevent race conditions when toggling individual categories or *Select All*.
- **DEM / Connectivity Logger Cache Optimization (`connectivity-logger.ts`)**:
  - Preserved the 5-second TTL on `statsCache` in `ConnectivityLogger.getStats()` instead of invalidating it on every single background probe write, reducing synchronous JSONL disk parsing overhead during DEM page loads.

## [3.0.36] - 2026-10-17

### Added & Enhanced
- **Security Testing UI — Fresh vs. Historical Verdict Badges (`Security.tsx`)**:
  - Added visual state differentiation between historical test verdicts (`opacity-55` muted/outline badges on initial load or while re-testing) and freshly executed test verdicts (solid vivid badges: `bg-red-600 text-white` for `Blocked`, `bg-emerald-600 text-white` for `Allowed`, `bg-amber-400 text-slate-950` for `Sinkholed`) with a `zoom-in-95` entrance animation across URL Filtering, DNS Security, Threat Prevention (EICAR), C2 Attack Scenarios, and AI Security cards.
  - Automatically refreshes `fetchLatestVerdicts()` alongside `fetchResults()` immediately after single or batch test completion so card badges update in real time.
- **AI Copilot & FastMCP Composite SD-WAN / Security Tools (`ai-tools.ts`, `server.py`, `orchestrator.py`, `tools_manifest.yaml`)**:
  - Added `run_automated_failover_test`, `get_failover_convergence_report`, and `get_security_audit_summary` tools across both embedded AI Copilot and FastMCP server.
  - Enhanced `list_active_impairments` to inspect local VyOS instances when `vyos_targets` is empty, and added blocking `wait_seconds` support to `get_test_status`.

## [3.0.35] - 2026-10-17

### Added & Enhanced
- **Peripheral LAN VyOS Routers & Shared HA LAN Bus Architecture (`Topology.tsx`, `underlay-topology-manager.ts`, `getflow.py`)**:
  - **Shared HA LAN Bus & Chain (WAN Transport & SASE Views)**: Structured DC/Hub and Branch/Spoke LAN topology as a vertical chain (`ION Port 3` ➔ `Shared LAN Bus 192.168.X.0/24` ➔ `VyOS-LAN Router` ➔ `⚡ Stigix Node`), with detached crossbar labels for multi-ION clusters (`DC1-R1` / `DC1-R2`).
  - **Peripheral LAN VyOS Nodes (Underlay View)**: Added dedicated peripheral `VyOSLanRouterNode` cards positioned above Hub DCs and below Spoke Branches (`±470px` offset with zero overlap), separating **ION-Facing Shared LAN** ports from **Egress / Internet Exit / Transit / Local Subnets** (`INTERNET EXIT`, `⚡ STIGIX LAN`, `DCI / MPLS`, `APP SUBNET`) with 1-click Latency, Loss, Jitter, and Port Shut controls.
  - **Physical-Only Interface Filtering**: Filtered out SD-WAN loopback interfaces (`20.0.1.0/24`, `20.0.2.0/24`), `lo`/`dummy` interfaces, and `/32` host addresses across both topology builder (`getflow.py`) and React Flow nodes (`Topology.tsx`).
  - **High-Contrast Light Mode Palette**: Upgraded all emerald (LAN) and amber (VyOS / Stigix / QoS) badges, ports, and edge labels to deep high-contrast foreground tokens (`text-emerald-800`, `text-amber-900`) in Light Mode.
- **Full-Width Layout Harmonization & Multi-Column Responsive Grids (`CustomApps.tsx`, `Security.tsx`, `Settings.tsx`, `ApiPlayground.tsx`, `ApiLogInspector.tsx`)**:
  - Removed artificial `max-w-7xl` / `max-w-[1600px]` containers across Custom Applications, Security Engine, Settings, and API Studio so all modules fill ultra-wide screens consistently while preserving readable multi-column card and form grids (`xl:grid-cols-3`, `2xl:grid-cols-4`).
- **IoT Traffic Studio Ergonomic Overhaul & Pinned Sidebar Favorites (`App.tsx`, `SidebarRail.tsx`, `navigationConfig.ts`)**:
  - Redesigned the IoT Traffic Studio header and control bars with a high-density list view, column sorting, and risk-level filtering.
  - Added user-customizable pinned favorites directly on the collapsed/expanded `SidebarRail` and simplified the `Digital Experience` navigation label.
- **Automated Docker Image Tag Pruning & Fleet Resiliency (`server.ts`, `fleet-tunnel.ts`)**:
  - Added automatic cleanup of obsolete `jsuzanne/stigix` image tags after container upgrades, plus automatic cloud peer dialing, M6 JWT refresh, and Web UI Cloudflare Rendezvous fallback.

## [3.0.34] - 2026-10-16

### Added & Enhanced
- **Light Mode Packet Capture Dissection & Hex Stream Polish (`PacketCapture.tsx`)**:
  - Revamped protocol dissection tree, Wireshark-style expandable frame headers, and raw hex/ASCII payload viewers to use theme-adaptive background surfaces (`bg-card-secondary`, `bg-card`) and syntax highlights.
  - Resolved low-contrast and dark-bleed artifacts on light theme for packet badges, raw offsets, and byte streams.
- **Dual Uptime Indicator in Home Overview (`HomeOverview.tsx`)**:
  - Added dedicated Stigix container uptime alongside host VM / ION uptime in the Home overview metric row.
  - Distinguishes host operating system lifespan from container process uptime with dedicated iconography (`Server` vs `Cpu`/`Box`) and tooltips.
- **Host Disk Gauge & Storage Metrics in Health Diagnostics (`SystemHealthModal.tsx`)**:
  - Embedded real-time radial gauge and capacity badges for host disk utilization alongside memory and CPU meters.
- **VyOS Traffic Control & Bandwidth Shaping (`VyosTrafficControlModal.tsx`, `vyos-scheduler.ts`)**:
  - Added traffic shaping and bandwidth manipulation controls for SD-WAN underlay interfaces.
- **Enterprise Multicast SD-WAN Overlay Engine (`MulticastOverlayTab.tsx`, `multicast-manager.ts`, `multicast-runtime.ts`)**:
  - Integrated complete IGMPv3 / PIM-SM overlay validation, proactive synthetic multicast stream generators, and latency/jitter telemetry.

## [3.0.33] - 2026-10-16

### Added & Enhanced
- **Modern StigixSelect Dropdown Component & Full UI Harmonization (`StigixSelect.tsx`)**:
  - Created a unified, accessible, and lightweight dropdown component (`StigixSelect`) featuring fluid entry animations (`fade-in zoom-in-95`), zero layout shift, search/filter support, category badges, leading icons, and seamless dark/light theme integration.
  - Replaced outdated native `<select>` elements across all dashboard modules: Packet Capture, PCAP Replay, VyOS Sequences & Config, Bandwidth Test, Voice / VoIP, Connectivity Performance, Security Engine, Settings, and Custom App Wizards.
- **Smart Packet Capture Egress Detection & Interface Selection (`pcap_capture_engine.py`, `PacketCapture.tsx`)**:
  - Added kernel default route and `interfaces.txt` inspection (`_detect_primary_egress_interface`) to automatically identify and prioritize the primary SD-WAN traffic egress interface as the default capture target.
  - Categorized interfaces (physical, tunnel, loopback, virtual) with informative badges and high-contrast styling in both dark and light modes.
- **PCAP Replay Light Mode Styling & Palette Polish (`PcapReplay.tsx`, `PcapReplayModal.tsx`)**:
  - Replaced hardcoded dark background opacities (`bg-black/30`, `bg-black/40`, `bg-black/50`, `bg-black/60`) with theme-aware tokens (`bg-card-secondary`, `bg-card`) across control ribbons, step payload snippets, and Wireshark hex/ASCII payload inspectors.
  - Fixed low-contrast text colors (`text-amber-300`, `text-emerald-300`) to guarantee crisp legibility against light backgrounds.
  - Replaced inactive/unstyled `bg-primary text-black` tabs in the activity console with crisp `bg-indigo-600 text-white` active states.

## [3.0.32] - 2026-10-16

### Refactored & Fixed
- **Bandwidth Test Historical Time-Series Chart & Navigation Label (`Speedtest.tsx`, `server.ts`, `navigationConfig.ts`)**:
  - Renamed the sidebar navigation entry from `Bandwidth Test (XFR)` to **`Bandwidth Test`**.
  - Embedded the full interactive time-series `ComposedChart` (`Throughput` Sent/Received Mbps, `RTT` ms, `Retransmits` / `Loss %`, and `TCP Window (cwnd)` tooltip) inside the **`Test Details`** modal (`max-w-2xl`) by fetching second-by-second `intervals` from `GET /api/tests/xfr/:id`.
  - Auto-loaded the most recent historical run into the top main chart panel on initial page load (eliminating the empty `0 Mbps` state after browser refresh) and synchronized the top chart when clicking any historical run while idle.
- **Compact Inline VoIP Global KPI Strip (`Voice.tsx`)**:
  - Redesigned the 6 global VoIP KPI cards (`Avg MOS`, `Total Calls`, `Avg Loss`, `Avg Latency`, `Avg Jitter`, `RTT Variance`) into a single-line horizontal layout (`justify-between`, icon + label on the left, metric value + unit on the right) to reduce vertical footprint.
- **VoIP Simulation UX Simplification & Unified Target QoS Table (`Voice.tsx`) [3.0.31]**:
  - Replaced always-visible header configuration inputs (`Max Calls`, `Inter-Call`, `Egress Interface`, `Source Ports`, `Import/Export`) with compact clickable summary pills and a collapsible **`⚙️ Settings`** drawer inside the header.
  - Globalized `RTP Codec` and `Call Duration (s)` inside the `⚙️ Settings` drawer (with automatic equal round-robin weight distribution across enabled targets) and removed repetitive per-target input columns.
  - Merged `Per-Target QoS Statistics` directly into the **`Stigix Voice Targets & QoS Telemetry`** table (`Calls`, `Avg MOS`, `Loss`, `RTT / Jitter`, `Quality` with click-to-open QoS Radar modal) and replaced the permanent manual target form row with a compact `+ Custom Target` toggle bar.
  - Kept the 6 global QoS KPI cards (`Avg MOS`, `Total Calls`, `Avg Loss`, `Avg Latency`, `Avg Jitter`, `RTT Variance`) permanently visible with `—` fallback before the first call finishes to eliminate layout shift.
- **Zero-Flash Theme Reload / Anti-FOUC (`index.html`, `index.css`, `App.tsx`, `SidebarRail.tsx`)**:
  - Added synchronous `<head>` theme initialization (`html.dark` / `html.light` + inline background color) before first paint, disabled CSS transitions during initial load (`html.no-transitions *`), and replaced hardcoded dark classes on the root shell and `SidebarRail` with theme-aware CSS variables.
- **Copilot Floating Launcher & Header Shortcut Light Mode (`App.tsx`) [3.0.30]**:
  - Updated the bottom-right floating `Copilot ⌘J` button and top header `AI Copilot ⌘J` shortcut pill to adapt cleanly to Light Mode (`bg-white/95`, subtle border and shadow, light `⌘J` kbd badge) while preserving its dark glassmorphic style in Dark Mode.
- **VyOS Sequences Tactical Ghost Buttons (`Vyos.tsx`) [3.0.30]**:
  - Replaced flashy solid purple buttons on the VyOS Sequences toolbar (`+ New Sequence`), sequence edit modal (`+ Add action`, `Save sequence`), and table row execution triggers (`▶ Run`, `⚡ Batch`, `› Steps`) with cohesive Indigo primary actions (`bg-indigo-600`) and subtle "Tactical Ghost" outline pills at rest that illuminate on hover (Emerald for `Run`, Amber for `Batch`, Blue for `Steps`).
- **Digital Experience (`ConnectivityPerformance.tsx`) Standby / Paused Engine UX [3.0.29]**:
  - Auto-collapses the empty telemetry chart rows (*Global Experience / Score Trend* and *Performance Trends by Type*) when the local probe engine is on standby with no local execution data (`!isProbeEngineEnabled && results.length === 0`), bringing the **Probes Catalog** immediately above the fold with a `Show Telemetry Panels` toggle in the compact Standby banner.
  - Replaced the false-alarm `0/100 CRITICAL` gauge and contradictory `All monitored probes stable` indicator when paused with a clean `—` (`STANDBY`) gauge and `Local probe execution on standby` state.
  - Fixed catalog and filter tab counters (`ALL`, `HTTP`, `PING`, `PRISMA SDWAN`, `STIGIX`, etc.) so they aggregate across the full catalog (`allEvaluatedEndpoints + pendingProbes`) instead of dropping to `0` when the engine is paused or when a filter pill is active, and enabled type/search filtering + column sorting on standby probes.
  - Removed the redundant spinning `pending` badge from the probe title column, updated the `Status` column to show `STANDBY` when paused (and `SCHEDULED` when active), and converted the permanent scoring explanation banner into a collapsible `Scoring Formula` toggle.
- **Custom TCP Apps KPI Alignment (`CustomApps.tsx`) [3.0.28]**:
  - Unified vertical alignment (`min-h-[54px]`, `font-mono leading-none`) across the 4 KPI summary cards (*Configured Apps*, *Active Target Servers*, *Network Performance*, *Session Health*).
- **Leader IP Resolution & Peer Mesh Navigation (`HomeOverview.tsx`, `server.ts`, `Settings.tsx`) [3.0.27]**:
  - Prevented stale `static-leader.json` files from overriding a Leader node's own identity (`<local_ip> (Self)`) on the Home Overview widget, and updated the Peer node mesh widget to navigate directly to `Settings -> Stigix Targets` (`Learned Peers ›`) alongside a `Sync ›` shortcut.
- **SD-WAN Dataplane & Cloudflare Edge PoP Telemetry (`HomeOverview.tsx`, `server.ts`) [3.0.26]**:
  - Added live WAN gateway ICMP reachability and latency probes (`gw_reachable`, `gw_latency_ms`), explicit Mgmt/UI access mode detection (`Local / Direct`, `Reverse Proxy`, `Cloudflare`), and Cloudflare Anycast Edge PoP (`colo`) resolution via `/cdn-cgi/trace`.

## [3.0.25] - 2026-10-16

### Added & Enhanced
- **Security Global Provisioning & Local Engine Pause Mode (`server.ts`, `provisioning-manager.ts`, `Security.tsx`)**:
  - Added automatic fleet auto-sync (`triggerAutoSyncFleetBundle('security-config')`) when saving Security test selections or schedules on the Leader, and automatically hot-reloads schedulers (`startSchedulers()`) on peers when `security-config` bundles are applied.
  - Preserved peer-local `statistics` and `sls_config` while stripping `test_history` during `security-config` bundle synchronization so peer telemetry is never overwritten by the Leader.
  - Added a local node `security_engine_enabled` setting (`system-settings.json`, never synced to peers) with a header toggle (`Local Engine: Active / Paused`) and Standby notice banner in `Security.tsx`, allowing a Leader/controller node to push schedules to branches without executing automated tests locally.
- **Homepage Cockpit & System Health Modal Refinements (`HomeOverview.tsx`, `SystemHealthModal.tsx`, `server.ts`)**:
  - Added the **Security Validation** card in Column 2 (`2. Simulation Engines`) displaying active/paused engine status, configured test count across the 5 categories (`URL`, `DNS`, `Threat`, `C2`, `AI`), active cron schedules, and local block rate (`Blocked / Total`).
  - Enriched the **Prisma SD-WAN** card in Column 1 (`1. Connectivity & Peers`) with detected topology counts (`X DC · Y Branches (Z IONs)`) and a quick **`Map ›`** navigation shortcut to the Topology view.
  - Removed the redundant bottom **Mission Control Workloads** section on the Home Overview page and balanced the 3-column cockpit grid (`items-stretch` with flex-spaced cards).
- **DEM Probes & Multicast Profile Export (`Connectivity.tsx`, `multicast-manager.ts`, `server.ts`, `Multicast.tsx`)**:
  - Added explicit engine controls, accurate home status, and Prisma SD-WAN probe deduplication with formatted `Site · Router · Port/VLAN` visual hierarchy in DEM.
  - Fixed Express route shadowing on `/api/multicast/export` and added a direct active profile export button in `Multicast.tsx`.

## [3.0.24] - 2026-10-15

### Refactored & Simplified
- **Unified Node Role & Cluster Join UX (`NodeRoleModal.tsx`, `HomeOverview.tsx`, `Settings.tsx`, `App.tsx`)**:
  - Removed the legacy **`NODE ROLE` (`Auto-Detect | Leader | Peer`)** selector card and the duplicated **`Join Stigix Cluster` / `Cluster Enrolled`** card from `Settings -> Target Controller (Registry)`, consolidating all node role transitions (`Standalone` ↔ `Enrolled Peer` ↔ `Fleet Leader`) into `NodeRoleModal`.
  - Added a collapsible **`▸ Or configure manual Leader IP / URL`** fallback input inside `NodeRoleModal` (Standalone view) so manual Leader IP/URL configuration remains accessible without cluttering the primary `STX-...` join token workflow.
  - Made the Hero cluster status badge (`Fleet Leader Active` / `Mesh Peer Connected` / `Standalone Node`) on the Home Overview page clickable to open `NodeRoleModal` directly, and added a **`Manage Node Mode`** shortcut button in the `Settings -> Target Controller` Hero header.

## [3.0.23] - 2026-10-15

### Added & Enhanced
- **VyOS `One-Shot Batch` (`BATCH`) Execution Mode & Multi-Subnet Input (`Vyos.tsx`, `vyos-scheduler.ts`, `server.ts`)**:
  - Added a `BATCH` (*One-Shot Batch*) execution mode alongside `Timed Cycle` (`CYCLE`) and `Step-by-Step` (`STEP_BY_STEP`), allowing multiple VyOS actions (`Deny Traffic`, `Allow Traffic`, `Set QoS`, etc.) to execute sequentially in one shot without `T+min` delays.
  - Preserves atomic 1-session-per-command execution via `vyos_sdwan_ctl.py` and displays an inline per-action acknowledgment bar (`✓ OK` / `✗ FAILED`, execution duration in ms, and CLI equivalent) directly below the sequence row.
  - Added multi-subnet input splitting (space/comma-separated prefixes or FQDNs such as `20.190.0.0/16 40.126.32.0/24`) with an inline `Split ×N` button in the Sequence Builder modal, automatic expansion on save, and a 1-click action duplicate button.
- **Active `Deny Traffic` (Blackhole Static Routes) Visibility & Cleanup on Router Cards (`Vyos.tsx`, `vyos-manager.ts`, `vyos_sdwan_ctl.py`)**:
  - Updated `get_router_info` in `vyos_sdwan_ctl.py` to extract active blackhole static routes (`tag 999`) directly from the fetched VyOS configuration (`blackhole_blocks`) during router discovery and health checks.
  - Added an **Active Deny Routes (Blackhole tag 999)** section on each Router Card in `Vyos Control -> Routers` with 1-click per-subnet unblock (`×`) and `Clear All` buttons, and integrated blackhole cleanup into the global **Reset Lab** action.

## [3.0.22] - 2026-10-15

### Fixed & Enhanced
- **Unreachable Receiver Circuit-Breaker & Fast-Fail in Multicast Overlay (`multicast-manager.ts`, `server.ts`)**:
  - Added an automatic 12-second circuit-breaker (`unreachableNodes`) in `MulticastAppManager.dispatchToNode` so offline or unstable receiver VMs (e.g., `EHOSTUNREACH` / timeout on `BR1`) fail-fast in `0ms` during live UI telemetry polling instead of blocking cluster status calls.
  - Added pre-join reachability screening in `startClusterStream` before starting any receiver's `joinedMonoNs` timer so an unreachable receiver VM never delays `local-sender/start` or inflates the measured `Join Latency` of healthy receivers (`BR5`).
  - Reduced multicast `nodeForwarder` HTTP fallback timeout from `8000ms` to `2000ms` and eliminated redundant Spoke-to-Leader double-fallback timeouts.
- **Prisma SD-WAN v2.6 Custom App Push for Multicast UDP (`engines/prisma_custom_apps.py`)**:
  - Updated `udp_rules` payload generation to use the Prisma SD-WAN `v2.6` schema (`udp_port`, `udp_filters`, `dest_prefixes: null`) and automatically create/link a Global Prefix Filter (`STX_PF_<Group>`) for the `239.x.x.x/32` or `232.x.x.x/32` multicast group.

## [3.0.21] - 2026-10-14

### Fixed & Enhanced
- **Live Version & Fleet Update Check (`Settings.tsx`, `server.ts`)**:
  - Fixed `Check Fleet Updates` (`fetchPeerMaintStatus`) so it passes `?force=true` to remote fleet peers (bypassing the backend version cache) and simultaneously refreshes the local Leader node's version status.
  - Added a **`Check New Version`** button in the **System Maintenance** header and reduced the backend Docker Hub version cache TTL from 15 minutes to 60 seconds.

## [3.0.20] - 2026-10-14

### Fixed & Enhanced
- **Automatic Stigix Target & SD-WAN LAN Interface Discovery in Multicast Overlay (`MulticastOverlayTab.tsx`, `multicast-manager.ts`, `multicast-runtime.ts`, `server.ts`)**:
  - Automatic discovery of all registered Stigix Targets (`GET /api/targets` + fleet peers) and their SD-WAN LAN IP addresses (e.g., `DC1-Ubuntu`, `BR5 (192.168.217.5)`, `BR8`, `BR1`) directly in the Multicast Profile editor.
  - Added 1-click Stigix Target receiver pills and dropdown selectors showing each target's resolved LAN IP, automatically binding `IP_MULTICAST_IF` and `addMembership(group, interfaceIp)` to the target's SD-WAN LAN interface instead of KVM/OOB management NICs (`192.168.122.x` / `192.168.175.x`).
  - Fixed cluster-level multicast API calls in `MulticastOverlayTab.tsx` to always address the Leader orchestrator directly rather than being intercepted by the active peer gateway context.

## [3.0.19] - 2026-10-14

### Added
- **SD-WAN Overlay Multicast Validation Engine (`custom-tcp-apps/multicast-runtime.ts`, `multicast-manager.ts`, `MulticastOverlayTab.tsx`)**:
  - Added a 100% native TypeScript/Node.js (`dgram`) UDP/IGMPv2 & IGMPv3 multicast generator and receiver engine supporting **ASM (`239.0.0.0/8`)** and **SSM (`232.0.0.0/8` + `(S,G)` source filter)** with a 24-byte `STGX` binary header (`!IQQHH`).
  - Added distributed cluster orchestration (Leader-to-Peer fan-out via fleet tunnels and HTTP fallback) to coordinate `1 Sender -> N Receivers` across SD-WAN branches, including per-branch **IGMP Join / IGMP Leave** live controls for Late-Join (S4) and Prune (S8) testing.
  - Added a 4096-bit sliding sequence window initialized on `firstSeq` (zero phantom loss on Late-Join), RFC 3550 inter-arrival jitter, join latency (`T_first_packet - T_igmp_join`), and automated SD-WAN root-cause diagnostics (*TTL Decay*, *PIM Blackhole*, *Replication Asymmetry*).
  - Added a top-level **`[ TCP Applications ] | [ Multicast Overlay ]`** tab switcher in `CustomApps.tsx` with a live `1 -> N` replication tree matrix, sparklines, and multi-node Pre-Flight Check modal (`/proc/net/igmp`, `ip mroute`, and auto-detected LAN interface).
- **SASE Fabric & SD-WAN Overlay Topology Enhancements (`Topology.tsx`)**:
  - Renamed *SD-WAN Mesh* tab to **SD-WAN Overlay** and unified interactive site spotlight filtering across both views.
  - Added Ghost DC Context nodes and Hybrid Gateway (`BR-GW`) visualization in the SASE Fabric view.
- **Header Lifecycle & Adaptive Brand Logo (`App.tsx`, `index.css`)**:
  - Added a discreet 3-way node mode selector (`Leader`, `Peer`, `Standalone`) and lifecycle modal in the header, plus adaptive light/dark mode logo styling.

## [3.0.14] - 2026-10-14

### Added
- **DEM Local Engine Master Switch (`ConnectivityPerformance.tsx`, `server.ts`)**:
  - Added a master toggle button in the header and persistent setting (`auto_restart_probes`) to suspend or resume synthetic probes locally. Allows out-of-band/management leaders to propagate probes across the fleet without local execution overhead.
- **BYOC Cloudflare Worker Setup Wizard (`Settings.tsx`)**:
  - 1-click Bring-Your-Own-Cloud deployment wizard for custom Cloudflare autodiscovery registries with real-time daily quota gauge (100k requests/day free tier).
- **Multi-IP Leader Failover (`server.ts`, `fleet-tunnel.ts`)**:
  - Dynamic discovery and automated failover across multi-homed leader IP endpoints.

### Changed & Performance
- **DEM In-Memory Ring Buffer (`connectivity-logger.ts`)**:
  - Replaced synchronous disk file reading with a fixed-size in-memory ring buffer (up to 5,000 samples) and parallelized history queries, reducing DEM dashboard load times from ~1.5s to <200ms.
- **Failover Convergence Lab Latency (`Failover.tsx`, `server.ts`)**:
  - Adaptive polling: Maintains 500ms real-time metric updates during active tests, relaxing to 2.5s when idle.
  - Added 2.5s backend status caching when idle (bypassed instantly with 0ms latency when tests are running).
  - Eliminated React re-render cascades and stabilized UDP reachability checks (no badge flickering).
- **Settings Page Lazy Loading (`Settings.tsx`)**:
  - Lazy-loaded tab content, cached maintenance versions, and parallelized node reachability checks to deliver instant page navigation.

## [3.0.3] - 2026-10-12

### Fixed
- **DEM Probes Catalog ID Matching (`server.ts`)**:
  - Restored canonical probe identifier slug format `(p.name || p.id).toLowerCase().replace(/\s+/g, '-')` in both `/api/connectivity/active-probes` and `/api/connectivity/stats`.
  - Fixed regression where custom probes containing internal `id: "probe-xxx"` fields caused the web dashboard (`ConnectivityPerformance.tsx`) to filter out all non-Prisma probes due to ID mismatch between active probes and result logs.

## [3.0.2] - 2026-10-12

### Fixed
- **DEM Engine Fleet Probes Execution on Spoke Nodes (`server.ts`)**:
  - Unified `getFullEffectiveConnectivityProbes()` across background connectivity monitoring (`startConnectivityMonitor`), manual test triggers (`/api/connectivity/test`), active probe inventory (`/api/connectivity/active-probes`), and aggregated stats (`/api/connectivity/stats`).
  - Fixed an issue where spoke/peer nodes (e.g. BR1) were not executing fleet-provisioned probes (e.g. Aircall) due to querying local `connectivity-custom.json` instead of effective provisioning cache.
- **AI Copilot DEM Metrics & Details Enrichment (`ai-tools.ts`)**:
  - Enriched `get_probe_details` to cross-reference `/api/connectivity/results` and provide live `score`, `status`, `latency_ms`, `http_code`, `metrics`, and historical summary statistics (`samples`, `success_rate_pct`, `min/avg/max latency`).
  - Enriched `get_dem_summary` to include live `health_score` alongside probe lists.
- **AI Copilot Local Custom TCP Apps Handler (`ai-tools.ts`)**:
  - Fixed `TypeError: getApplications is not a function` when running `list_custom_tcp_apps` in local context by calling `getSanitizedConfig()` and mapping active listener statuses via `getAllAppsStatus()`.
- **VyOS Underlay Routes & Action Routing (`server.ts`, `ai-tools.ts`)**:
  - Aligned `vyos_execute_action` and `get_vyos_router_state` with canonical endpoints `/api/vyos/direct-action`, `/api/vyos/routers/:id/state`, and legacy aliases to eliminate 404 SPA fallback responses.

### Added
- **Automated Regression Suite Expansion (`tests/test-copilot-suite.ts`)**:
  - Added test cases 40, 41, 42, and 43 covering local TCP app sanitization, DEM health scores, probe metrics enrichment, and VyOS direct routes. All 47 suite tests verified passing.

## [3.0.0] - 2026-10-11 — Major Release: Modernized Navigation & Command Center

### Added
- **SCM-Inspired Vertical Icon Rail & Flyout Navigation (`NavigationRail.tsx`, `SidebarFlyout.tsx`, `App.tsx`)**:
  - Replaced legacy horizontal top navbar with a sleek, space-saving vertical icon rail inspired by Palo Alto Strata Cloud Manager (SCM).
  - Categorized functional domains: **Home**, **Generate** (SaaS Traffic, Voice VoIP, IoT Devices, Custom Apps, Failover Matrix), **Validate** (DEM, Security Evasion, API Studio), **Observe** (WAN Topology, Performance, Live Telemetry), and **Settings** (Fleet Nodes, VyOS Underlay, Speedtest, Users, System Diagnostics).
  - Hover flyout menus (`SidebarFlyout.tsx`) with 384px (`w-96`) width, rich 2-line descriptions, live running state indicators, and click-to-pin navigation drawer behavior.
  - Deep linking support with URL hash routing (`#home`, `#traffic`, `#topology`, `#settings:fleet`, etc.) preserving browser history and instant view navigation.
- **Home Command Center & Executive Overview (`HomeOverview.tsx`)**:
  - Centralized single-pane-of-glass dashboard displaying cluster state, health matrix, public IP geolocation, and active node roles.
  - Interactive **Simulation Engines** cards displaying live states and real-time metrics across all 5 workload engines:
    - **SaaS Traffic Generator**: Dynamic active application count (`stats.requests_by_app`) during warmup and live rate (`req/min`).
    - **Voice VoIP**: Active SIP/RTP sessions and duration.
    - **Custom Apps**: Total configured apps and active TCP streams.
    - **IoT Devices**: Provisioned devices and active simulation instances.
    - **Failover Convergence**: Active failover workflows and test status.
  - **Quick Actions & System Diagnostics**: Direct access to 1-click system diagnostics, network speedtest, and fleet maintenance.
- **Compact Single-Line Header & Telemetry Ribbon (`Header.tsx`)**:
  - Modernized header consolidating Stigix brand identity, cluster status badge (`LEADER` / `PEER` / `STANDALONE`), and real-time cluster telemetry in a compact 56px bar.
  - Live animated health indicator with 1-click modal access to cluster diagnostics.
  - Seamless Light / Dark theme toggle with persistent user preference storage.
- **Dynamic Fleet Peer Context Switching (`App.tsx`, `RemoteViewBanner.tsx`)**:
  - Dynamic switching between cluster nodes with contextual read-only indicator banner.
  - Instant cache invalidation and UI state synchronization when changing monitored peers.

### Changed
- **Topology Action Dock Polish (`Topology.tsx`)**:
  - Cleaned up the floating action dock: removed redundant empty traceroute quick action, eliminating visual duplicate route icons.
  - Contextual traceroute modals remain fully operational across inspected circuit links, interfaces, and VyOS next-hops.
  - Aligned action dock position with 360px split-pane inspection drawer to eliminate visual overlaps.
- **Terminology Refinement (`HomeOverview.tsx`, `SystemHealthModal.tsx`)**:
  - Replaced ambiguous `"Netem: Clean"` wording with clear `"VyOS Impairments: None"` and dynamic `"X Injected"` badges.
- **Navigation Domain Order**:
  - Placed DEM before Security in Validate; placed Custom Apps alongside IoT in Generate.

### Fixed
- **SaaS Active Apps Dynamic Sync (`App.tsx`, `HomeOverview.tsx`)**:
  - Fixed application count in Home overview to track actual active apps (`stats.requests_by_app`) during startup and show full 68-app catalog count when stopped.
- **Retina 4K Font Rendering & Sub-pixel Antialiasing (`index.css`)**:
  - Removed backdrop-blur artifacts on high-DPI displays for crisp typographic rendering.

## [2.2.12] - 2026-10-11

### Fixed
- **Dynamic Cluster Enrollment (`server.ts`)**: Fixed `TypeError: Assignment to constant variable.` when redeeming an onboarding join token via `POST /api/registry/join-with-token`. Replaced `const SECRET_KEY` with `let SECRET_KEY` so dynamic in-memory cluster credentials update cleanly without crashing.

### Added
- **1-Click Join Token & Leader URL Copying (`MagicJoinModal.tsx`)**:
  - Added dedicated **Copy Token** (`STX-...`) and **Copy Leader URL** buttons in the `+ Add Node` modal on the Leader, eliminating the need to copy the entire `curl` command and manually extract the token for existing nodes.
  - Added an **Option B: Existing Peer (Token / Dashboard Join)** card with an interactive, 1-click copyable token preview and usage guidance.
  - Added **Copy Token** buttons for active tokens directly inside the **Active Tokens & History** tab.

## [2.2.9] - 2026-10-10

### Added
- **Fleet Remote Upgrades & Leader Isolation (`Settings.tsx`)**:
  - Dynamically filtered the local Leader node from the remote Fleet Nodes Maintenance table, avoiding accidental restarts that could disrupt active WebSocket tunnels orchestrating other nodes.
  - Implemented concurrent remote upgrade orchestration with the new `⚡ Upgrade All Remote Nodes` header button.
  - Replaced misleading percentage progress bars with live 3-stage visual indicators: `1/3 Pulling...`, `2/3 Restarting...`, and `3/3 Reconnecting...`.
  - Added unified polling loop tracking per-spoke upgrade state (`fleetUpgradingPeers`) and individual 1-click access to remote console log streams.
- **Single Join Token Peer Enrollment & ReadOnly State (`Settings.tsx`, `server.ts`, `registry-manager.ts`, `stigix-cli.py`)**:
  - Direct token enrollment: Standalone peers can now pair with a cluster Leader simply by pasting the single `STX-...` token into `Settings > Target Controller` without manually entering the Leader IP/port.
  - Automatic Leader endpoint resolution: Token payload is decoded in real time to extract candidate Leader endpoints, negotiate credentials via `POST /api/registry/join-with-token`, synchronize `JWT_SECRET`, and mount the outbound WebSocket tunnel immediately without requiring a container restart.
  - ReadOnly locked display: Once enrolled, the Join Token field is locked into a read-only view (`🔒 Cluster Enrolled`) with active member badges and a dedicated Disconnect button.
  - CLI parity (`stigix-cli join <STX-TOKEN>`): Supports the identical zero-reboot flow from terminal/SSH, talking to the local running Stigix daemon.
- **Interactive Circuit Tunnel Inspection & Canvas Spotlighting (`Topology.tsx`)**:
  - Added 1-click circuit link inspection on the topology canvas with real-time tunnel endpoint, IPsec, and QoS telemetry details.
  - Implemented edge spotlighting and dimmed background effects to focus on selected circuits without layout displacement.

## [2.2.5] - 2026-10-10

### Added
- **Dynamic DHCP Runtime Lease Resolution & VyOS Underlay Mapping (`getflow.py`, `underlay-topology-manager.ts`, `Topology.tsx`)**:
  - Resolved runtime DHCP-assigned IPv4 addresses, CIDR network prefixes, and default gateways for branch and DC interfaces in real time via parallelized operational status queries (`sdk.get.interfaces_status`).
  - Overcame Prisma SD-WAN bulk `interfaces_status_query` API 200-item truncation with an ultra-fast (180ms) targeted multi-threaded fallback, ensuring recently created elements (such as BR8) resolve their DHCP lease accurately.
  - Enabled automated Underlay mapping between DHCP branch interfaces and VyOS routers (`underlay-topology-manager.ts`) by supplying real host IPs (`wan_ip_only`, `wan_ip_cidr`) to the subnet matcher.
  - Circuit badges and link inspectors now display the real leased IP address (e.g. `192.168.1.155/24`) and default gateway route instead of generic `DHCP (Lease Pending)` placeholders.
- **Topology UX & Navigation Overhaul (`Topology.tsx`)**:
  - Unified View Selector directly inside the top header ribbon: integrated all 4 view modes (`WAN Transport`, `SD-WAN Mesh`, `SASE Fabric`, `VyOS Ports`) with contextual filter pills in a single centered toolbar with zero visual overlap.
  - Floating Action Toolbar & Mini-Card Inspector: relocated action controls (Filter, Zoom, Fit) to the bottom-right corner and introduced a floating mini-card for inspected circuit links with zero canvas layout displacement.
  - Compact Split-Pane Drawer: tuned detail drawer to 360px fixed width with two-row structured tunnel cards, avoiding canvas obstruction and text truncation.
  - Adaptive Branch Gateway Flank Layout & Arched Bridge Mesh: placed Branch Gateways (e.g. BRGW7) on the left flank between Hubs and Spokes, and rendered Spoke-to-Spoke overlay tunnels with arched bridge curves.

### Fixed
- **Prisma SD-WAN API Studio Preset Bootstrap (`api-studio.ts`, `server.ts`)**:
  - Aligned Prisma SD-WAN preset versions and session bootstrap for seamless interactive API queries.

## [2.2.0] - 2026-10-10 — Major Production Release

### Added
- **Modernized 4-Mode Topology Experience (`Topology.tsx`)**:
  - Implemented 4 dedicated view modes: `WAN Transport (physical)` (default), `SD-WAN Mesh (overlay)`, `SASE Fabric`, and `VyOS Ports (underlay)`.
  - In `SD-WAN Mesh (overlay)` mode, central carrier nodes (`cloud:INTERNET`, `cloud:MPLS`) are cleanly omitted to prioritize uncluttered direct site-to-site overlay tunnels.
  - Interactive top transport filter ribbon (`All Tunnels / All Links`, `Internet`, `MPLS`, site-focused mesh) active across both Physical and Overlay views.
  - Interactive Carrier & Tunnel Drawers: Clicking Internet or MPLS opens the SD-WAN Transport Carrier telemetry drawer (KPIs, site search, tunnels table). Clicking an overlay edge opens the SD-WAN Overlay Tunnel Inspector.
  - Responsive Viewport Auto-Fit: Extended zoom bounds down to `minZoom = 0.12`, compacted vertical coordinate tiers to 1240px, auto-fit on window resize, and added a 1-click Auto-Fit toolbar button for seamless visibility on MacBook 13" and 27" screens.
  - Enforced strict English UI localization across all ribbons, toolbar actions, and drawers.
- **High-Precision Real-Time Failover Telemetry (`Failover.tsx`, `App.tsx`)**:
  - Activated 500ms (2x/sec) fast polling specifically for Failover Lab, querying the lightweight `/api/convergence/status` endpoint directly without shell process spawning.
  - Real-time in-place metric updates: live packet counts, instantaneous RTT, jitter, loss, and outage counters update smoothly without 3-4s lag.
  - Deduplicated time-series slots: rolling live metrics update the active 1-second slot in-place, keeping time windows (1m, 5m, 15m) perfectly calibrated while strictly capping chart memory to 3600 points (< 200 KB).
  - Aligned view state conditions (`view === 'failover' || view === 'convergence'`) across core dashboard and remote peer gateway loops.
- **Frictionless Local Container Self-Upgrade (`Settings.tsx`)**:
  - Removed native browser `confirm()` modal on 1-click local Docker upgrades, launching the progress modal (pulling, recreation, auto-prune, and reconnect radar) immediately upon click.

### Removed
- **Digital Experience (DEM) Automatic Probe Note (`ConnectivityPerformance.tsx`)**:
  - Suppressed redundant `Probes run automatically every 1 minute.` subtitle banner from the DEM score calculation description.

## [2.1.2] - 2026-10-09

### Added
- **Live Packet Capture & Web Analyzer (`PacketCapture.tsx`, `packet-capture-routes.ts`, `pcap_capture_engine.py`)**:
  - Live in-browser packet capture engine running kernel BPF filters via `tcpdump -U` across any host interface (`any`, `ens3`, `docker0`, etc.).
  - 1-Click BPF presets for Custom TCP Apps (`8083-8099`), Synthetic Probes, Voice RTP (`6100-6200`), Security EICAR (`8082`), DNS, and Speedtest.
  - Wireshark-grade 3-pane responsive layout: Virtual Packet Table (with protocol syntax coloring), Collapsible OSI Protocol Dissection Tree, and synchronized 16-byte Hex/ASCII dump viewer with instant copy.
  - Native display search and filter bar supporting protocol (`tcp`, `udp`, `icmp`, `dns`), port, IP, and TCP flag anomalies (`rst`, `syn`, `ack`).
  - 1-Click **« Send to PCAP Replay »** bridging live captures directly into the L7 PCAP Replay engine catalog without manual file manipulation.
- **Leader-Orchestrated 1-Click Remote Peer Upgrades (`Settings.tsx`, `server.ts`, `fleet-tunnel.ts`)**:
  - Leader node discovers remote peer engine versions across the entire cluster via Fleet Gateway (`/api/gateway/:peerId/api/admin/maintenance/version`).
  - Added 1-click upgrade button for remote peers in the Registered Targets table (`Target Controller`) and in the dedicated **Fleet Nodes Maintenance** section in **Maintenance & Updates**.
  - Interactive Remote Upgrade modal with 4-phase visual stepper (`1. Remote Pull`, `2. Recreate`, `3. Healthcheck`, `4. Ready`), live log terminal streaming from the remote node's ephemeral updater, and an automatic reconnect radar pinging `:8080` until the remote node passes internal healthchecks.
- **Resilient Ephemeral In-Place Container Upgrades & Auto-Prune (`server.ts`, `Settings.tsx`)**:
  - Detached ephemeral updater container (`docker run --rm -d --network host -v /var/run/docker.sock...`) safely recreates the Stigix stack out-of-process, preventing container self-termination mid-upgrade.
  - Safe Docker socket pre-flight check (`/var/run/docker.sock`) preventing broken upgrades if the socket is not mounted into the container.
  - Automatic post-upgrade Docker image pruning (`docker image prune -f`) to reclaim disk space, plus on-demand `POST /api/admin/maintenance/prune`.
  - Upgraded in-place modal with live 4-step progress stepper, real-time log output, reconnect radar with retry counter, and 3-second auto-reload countdown once the updated container is operational.
  - Disk-backed status synchronization (`.upgrade_status.json`, `stigix_updater.log`) allowing client fast-polling to survive container reboot seamlessly.
- **SASE Fabric Topology Overhaul (`Topology.tsx`, `server.ts`)**:
  - Integrated SASE Fabric into the main view switcher dock alongside Overlay and Underlay topologies.
  - Official brand logos for Palo Alto Prisma Access and Zscaler ServiceLinks.
  - Dynamic PoP matching with support for regional PoPs (France North, France Central, Europe West), PoP focus mode, and interactive tunnel drawer displaying latency, uptime, and SLA compliance.
  - Instant 0ms edge spotlighting on click and SASE path filter ribbon.
- **Dynamic Custom TCP Apps Auto-Mesh & Threat Correlation (`CustomApps.tsx`, `Security.tsx`, `tcp-client-runtime.ts`)**:
  - Client runtime subscribes in real-time to mesh state; when a remote server goes offline, active client sessions cleanly transition to `⏸️ PAUSED (Server Offline)` and instantly resume with zero latency upon server recovery.
  - Added ultra-compact global fleet telemetry ribbon in Custom Apps displaying consolidated fleet-wide TX/RX traffic metrics.
  - Integrated active Custom App listeners into the Security Threat test suite as verified EICAR responders with category filtering (All, Custom Apps, Fabric, Cloud).
  - Standard persistent TCP behavior: removed arbitrary 60s idle timeout and cleared connect timeouts upon socket establishment.
- **Automated Resource Housekeeping (`server.ts`)**:
  - Scheduled daily 2 AM cron and boot-time maintenance routines that automatically purge orphaned worker stats files and expired logs.

### Fixed
- **Upgrade Modal Auto-Dismiss (`Settings.tsx`, `server.ts`)**:
  - Synchronized `/api/admin/maintenance/status` with `.upgrade_status.json` and `stigix_updater.log` on disk, treating `restarting` as completed after boot, and ensuring the modal close button is always accessible.
- **Web-UI Build & Transpilation (`server.ts`)**:
  - Fixed unescaped literal newlines in `split('\n')` statements on lines 1207 and 12146, eliminating esbuild TransformErrors that crashed the web service.

## [2.1.1] - 2026-10-08

### Added
- **WebSocket Tunnel Directionality Badges (`Fleet.tsx`, `Settings.tsx`, `fleet-tunnel.ts`)**:
  - Added explicit `↘️ INBOUND WS` and `↗️ OUTBOUND WS` badges in Fleet Overview and Peer Detail modal on Leader, and `↗️ OUTBOUND WS SYNCED` / `↘️ INBOUND LEADER DIAL` in Target Controller header on Peers.
- **Dynamic Auto-Mesh Client Runtime & Smart Offline Pausing (`tcp-client-runtime.ts`, `fleet-tunnel.ts`, `CustomApps.tsx`)**:
  - Client runtime subscribes in real-time to `custom_app:mesh_update` announcements from the Leader.
  - When a remote server listener goes offline (e.g. `DC2-Ubuntu`), active client streams targeting that peer transition cleanly to `⏸️ PAUSED (Server Offline)` without spamming infinite TCP reconnect loops.
  - Automatically and instantly resumes connection sessions with zero latency when the remote server restarts.
- **Dynamic Custom TCP Apps EICAR Threat Correlation (`server.ts`, `Security.tsx`, `local-registry-server.ts`)**:
  - Integrated active Custom TCP/HTTP application listeners in EICAR responder mode into the Security Threat test suite.
  - SASE/Firewall testers can execute threat prevention tests against custom listener ports (`:8098`, `:8083`) with verified live active listeners (zero false positives).
- **WebSocket Control Plane RTT Heartbeat & Live Latency Monitoring (`fleet-tunnel.ts`, `local-registry-server.ts`, `Fleet.tsx`)**:
  - Continuous soft RTT heartbeat loop (`tunnel:rtt_ping` / `tunnel:rtt_pong` every 15 seconds) over active multiplexed WebSocket reverse tunnels.
  - Live RTT latency badges (`⚡ 12ms`, color-coded green `<50ms`, amber `<150ms`, red `>150ms`) in the Fleet Overview table and Peer Detail inspector modal.
  - Real-time `last_seen` timestamp updates and active tunnel health tracking without relying solely on passive HTTP polling.
- **Bidirectional Provisioning Acknowledgment (ACK) Loop (`fleet-tunnel.ts`, `local-registry-server.ts`)**:
  - Spoke nodes stream `provisioning:ack` confirmations back over the WebSocket tunnel upon applying bundle pushes (`probes`, `applications`, `custom_tcp`, `security`, `pcap_profiles`).
  - Tracks spoke revision state, module sync health, and human-readable `appliedAt` timestamps in the Leader's fleet registry.
- **Debounced Fleet Auto-Sync for Probes & Applications Catalogue (`server.ts`, `Settings.tsx`)**:
  - Automatically synchronizes synthetic probe configurations and custom application catalogues to all connected spoke nodes with a 2.5-second debounce timer upon any create, update, or delete action.
  - Added centralized `Auto-Sync: ON/OFF` toggle in the Target Controller header banner (`Settings.tsx`) backed by `auto_sync_probes_to_fleet` configuration.
- **Human-Readable Provisioning Sync Timestamps (`Settings.tsx`)**:
  - Displays localized absolute time (`HH:mm:ss`) alongside relative elapsed time (`Xm ago`) on all provisioning module cards (`updatedAt` on Leader, `appliedAt` on Spoke peers), eliminating guesswork about bundle synchronization status.
- **PCAP Replay Timing Engine Selector & Profiles Fleet Sync (`PcapReplayModal.tsx`, `fleet-tunnel.ts`)**:
  - Added Replay Timing Engine selector (`Fastest Execution / Zero Delay` vs `Original PCAP Delays`) in the Edit Profile modal.
  - Enabled automatic bundle push and pull for `.stx-replay` profiles across spoke nodes via `pcap-profiles` tunnel channel.
  - Added Section 9 to PCAP User Guide on Plaintext vs Encrypted captures & Zero Trust inspection validation.

### Fixed
- **DEM Score on Target Outage & Timeout (`server.ts`)**:
  - Fixed Digital Experience Monitoring (DEM) scoring engine to strictly return a score of `0` when a target is completely unreachable or times out, preventing misleading fallback scores of `50`.
- **Speedtest UI Sequence Label & Congestion Window Formatting (`Speedtest.tsx`)**:
  - Fixed `Analyzing sequence undefined` subtitle display in the Multi-Path Speedtest UI.
  - Added `formatCwnd()` helper to convert raw TCP congestion window bytes into human-readable `KB` / `MB` formatting.
- **PCAP Scraper & Replay Execution Stability (`pcap-routes.ts`, `pcap_replay_runtime.py`)**:
  - Resolved active replay jobs polling order and immediate job tracking upon launching client replays.
  - Enhanced application heuristics (`guess_app_id`) with L7 payload signatures and candidate flow prioritization.

## [2.1.0] - 2026-10-06 — Major Milestone Release

### Added
- **1-Click Token Onboarding & Magic Join (`fleet-tunnel.ts`, `server.ts`)**:
  - Secure token generation and 1-line `curl` onboarding command to join remote branch, DC, or cloud nodes to the central Stigix Controller in seconds.
  - Automatic node registration, target provisioning, and reverse tunnel pairing.
- **WebSocket Reverse Tunnel & NAT Traversal Engine (`fleet-tunnel.ts`)**:
  - Out-of-band management of remote nodes across complex enterprise topologies behind strict NAT, CGNAT, and firewalls without opening inbound ports or requiring public IPs.
- **Centralized Fleet Provisioning (`server.ts`, `targets-manager.ts`)**:
  - 1-click push of targets, security configs, custom applications, and test schedules from the Controller to all fleet nodes with zero-touch hot reload.
- **Underlay Topology Chaos & QoS Impairment Injection (`Topology.tsx`, `vyos-control.ts`)**:
  - Direct canvas controls on VyOS router nodes and links to inject latency, jitter, packet loss, bandwidth rate-limiting, and DSCP/QoS markings in real-time.
- **Stateful Custom TCP Applications Engine (`CustomApps.tsx`, `custom-apps-engine.ts`)**:
  - Multi-port TCP/UDP client-server workload generator with custom payloads, transaction loops, server chaos modes (delay, drop, jitter), and live RX/TX telemetry badges.
- **L7 Bidirectional PCAP Replay Engine (`PcapReplay.tsx`, `pcap_parser.py`)**:
  - Stateful flow reassembly from `.pcap`, `.pcapng`, and password-protected `.zip` archives with directional step-by-step playback, payload inspector, and zero disk pollution (`Memory Guard`).
- **Root CA Certificate Onboarding (`/ca.crt`, `server.ts`)**:
  - Direct download and automated 1-click trust scripts for Linux, macOS, and Windows to facilitate SSL/TLS Decryption (DPI) policy testing on SASE and Next-Gen Firewalls.
- **Interactive API Studio (`ApiStudio.tsx`, `server.ts`)**:
  - Built-in REST API explorer with instant `curl`, Python, and TypeScript code generation and Model Context Protocol (FastMCP) AI endpoints.

### Fixed
- **Target Port Architecture Isolation (Dashboard `:8080`, EICAR `:8082`, XFR Speedtest `:9000`)**:
  - Fixed target port collision where remote peers (e.g. BR8) had their EICAR security probes targeted against port `8080` (the management Web Dashboard) instead of port `8082` (the target HTTP daemon).
  - Fixed leader reverse dial and rendezvous push logic in `fleet-tunnel.ts` to strictly separate `ports.dashboard` (`8080`) from `ports.http` (`8082`).
  - Added auto-migration in `targets-manager.ts` and `server.ts` to seamlessly convert legacy `:8080` / `:80` on HTTP targets to `:8082` and persist fixes to `targets.json`.
  - Fixed XFR Bandwidth speedtest default port across `types/targets.ts`, `targets-manager.ts`, `Settings.tsx`, and `Speedtest.tsx` to `9000` (reserving `5201` strictly for iperf3).
- **PCAP Replay Navigation Visibility Guard**:
  - Hidden PCAP Replay menu from top navigation and routing when `ENABLE_PCAP_REPLAY=true` is not set in `.env`.
  - Removed duplicate PCAP Replay triggers from the Custom Applications view.

### Changed
- **Bidirectional Reachability Matrix Terminology**:
  - Replaced ambiguous `Optimal` with `SLA OK` / `SLA Compliant`.
  - Replaced `One-Way` with `Egress Only` / `Ingress Only` for NAT/firewall constrained external endpoints.
  - Granular failure indicators: `Unreachable`, `Return Blocked`, `Fwd Blocked`, and `SLA Breach`.
- **Custom Applications UI Overhaul**:
  - Reorganized catalog actions to top identity bar with responsive uniform app selection grid.

## [2.0.150] - 2026-10-04

### Changed
- **Renamed PCAP Replay "Turns" to "Steps" for Operational Clarity (`PcapReplay.tsx`, `PcapReplayModal.tsx`, `PCAP_REPLAY_USER_GUIDE.md`)**:
  - Replaced ambiguous network term "turns" / "Turns" with intuitive "steps" / "Steps" across all user-facing UI elements.
  - Updated badges (`L7 Steps`), headers (`DIRECTIONAL STEPS`), summary cards (`Client Sent: X steps`, `Server Sent: X steps`), sequence items (`Step #X`), payload inspector (`Step #X Payload Inspector`), and telemetry gauges (`Steps Progress`, `Avg ms/step`, `Replaying Steps`).
  - Underlying JSON contracts, parser outputs, and `.stx-replay` format definitions remain 100% backward-compatible.

## [2.0.149] - 2026-10-04

### Fixed
- **Critical Flow Selection & Profile Compilation Fix (`pcap_parser.py`)**:
  - Fixed indentation defect in `compile_stx_profile()` where selected flow IDs (`--flow-id`) caused `flows_to_include` to never append flows, resulting in `ValueError: No flows selected or available for replay profile` and code 1 exit during compile.
  - Verified across 33 real-world captures in `New samples` (including `145.pcap`, `taobao`, `GPWA`, `hao123`) with 100% compile success rate.
- **Upload Retention on Compilation Error (`pcap-routes.ts`)**:
  - Prevented premature deletion of temporary uploads when compilation returns an error, eliminating the misleading `"Temporary capture file expired or not found"` toast on retries.
  - Improved API error reporting to surface actual Python parser JSON error messages directly to the frontend.

### Added
- **Flexible Archive Password Support (`pcap_parser.py`, `pcap-routes.ts`, `PcapReplayModal.tsx`)**:
  - Added dedicated **Archive Password (Optional)** input field in the modal when `.zip` archives are uploaded.
  - Password parameter forwarded via `POST /api/pcap/inspect` and `POST /api/pcap/compile` to `--password`.
  - Added extended security research password dictionary (`infected666p`, `infected666`, `infected666c`, and dynamic date extraction `infected_YYYYMMDD` from filenames).

## [2.0.148] - 2026-10-04

### Added
- **Native ZIP Archive PCAP Import (`pcap_parser.py`, `PcapReplayModal.tsx`)**:
  - Direct drag-and-drop and file selection of `.zip` archives containing captures (including nested `.pcap.zip` malware archives).
  - Ephemeral extraction to a secure temporary buffer with automatic cleanup upon completion (`Memory Guard`).
  - Automatic trial of standard cybersecurity archive passwords (`infected`, `virus`, `malware`, `password`, `clean`).
  - Source archive traceability (`archive_source` badge) and automatic scenario name cleanup. 📦
- **Automated Batch PCAP Exploit & Malware Benchmark (`benchmark_pcap_zip.py`)**:
  - High-speed validation tool testing hundreds of exploit captures from zip archives without permanent disk writes.
  - Automatic heuristic detection of malicious payload signatures (PE/MZ binaries, shellcode sleds, exploit kit JS, HTTP droppers).
  - Validated with 100% success rate across 496 real-world exploit kit and malware captures. 🛡️
- **PCAP Flow Filter Bar & Protocol Badges (`PcapReplayModal.tsx`)**:
  - 1-Click bulk flow controls: `Select All`, `Deselect All`, `Unicast Only`, `+ TCP`, `- TCP`, `+ UDP`, `- UDP`.
  - Packet diagnostic counters for IPv4, IPv6, and ARP/Other.
- **Continuous Loop Replay for UDP & Cumulative Byte Telemetry (`pcap_replay_runtime.py`, `PcapReplay.tsx`)**:
  - Full loop and interval support in UDP client replay (`run_udp_client`).
  - Real-time accumulation and live display of cumulative transmitted/received bytes across loop iterations (`Loop #X`). 🔄
- **Active Scenario Awareness on Replay Controls (`PcapReplay.tsx`)**:
  - Dynamic button labels: `START/STOP SERVER: [Scenario]` and `LAUNCH/STOP CLIENT: [Scenario]`.
  - Real-time pulsating status badges in the catalogue and sticky alert banner when inspecting a scenario other than the actively running one.

### Fixed / Improved
- **Edit Replay Profile Save Button Visibility (`PcapReplay.tsx`)**:
  - Replaced invalid Tailwind CSS class with vivid indigo styling, restoring the ability to customize scenario names, ports, categories, and descriptions.
- **Background Noise Isolation (`pcap_parser.py`)**:
  - Automatic classification of network background noise (DHCPv6, LLMNR, mDNS, NetBIOS, subnet broadcasts), prioritizing clean L7 unicast flows first.

## [2.0.147] - 2026-10-04

### Fixed / Improved
- **PCAP Parser Regex Scrubbing (`pcap_parser.py`)**:
  - Fixed `IndexError: no such group` in `scan_and_scrub_payload` for email patterns.
  - Hardened packet ingestion loop against EOFError and malformed packets.
- **Large Flow UI Pagination (`PcapReplay.tsx`)**:
  - Added progressive loading and pagination for captures with thousands of turns, preventing browser freezing.

## [2.0.146] - 2026-10-04

### Added
- **Fleet-Wide PCAP Replay Profile Mesh Auto-Sync (`pcap-routes.ts`, `server.ts`)**:
  - Central Provisioning auto-sync for compiled `.stx-replay` profiles across all remote mesh nodes (DC1, BR1, BR2, BR5, BR8).
- **SASE Telemetry Hub & Wireshark-Style Hex Dump Inspector (`PcapReplay.tsx`)**:
  - Hero SASE Security Verdict Card (`Bypass / Allowed`, `TCP RST`, `Drop`), 4 real-time KPI tiles, and Hex Dump viewer with byte offsets.
- **Intelligent Remote Peer Target Auto-Discovery (`PeerContext.tsx`, `PcapReplay.tsx`)**:
  - Auto-selects remote Leader private IP (e.g. DC1) when entering Client mode, eliminating loopback `127.0.0.1` confusion.
- **Conflict-Free Port Remapping (`pcap_parser.py`)**:
  - Automatically remaps captured flows conflicting with Stigix web daemons (ports 80, 443, 8080..8090, 8443) to `10000 + port` (e.g. 18443).

## [2.0.145] - 2026-10-04

### Added
- **Stateful PCAP Replay Engine Milestone 1 (`engines/pcap_parser.py`, `pcap-routes.ts`, `PcapReplay.tsx`)**:
  - Streaming PCAP/PCAPNG packet parser with TCP segment reassembly, flow detection, directional turn compilation, and sensitive data scrubbing.
  - Dedicated top-level PCAP Replay dashboard in Stigix navigation bar.

## [2.0.144] - 2026-10-03

### Added
- **Stigix V2 Login Console Redesign (`Login.tsx`)**:
  - Replaced legacy v1.1.2 console with a modern Stigix V2 dark glassmorphism aesthetic (`backdrop-blur-2xl`, cyber mesh grid background, neon ambient glow).
  - Added official Stigix glowing Activity logo, `⚡ SECURE NODE CONSOLE` badge, and tagline `The Engine for SASE Validation`.
  - Added input icons (User/Lock), password show/hide eye toggle, dark autofill styling, and dynamic platform version retrieval. ✨
- **URL Filtering HTTP / HTTPS Protocol Switcher (`Security.tsx`, `server.ts`)**:
  - Added `[ 🌐 HTTP | 🔒 HTTPS ]` toggle to dynamically switch PAN-DB test URLs between HTTP (port 80) and HTTPS (port 443) for live SSL Decryption policy validation. 🔄

### Fixed / Improved
- **Installer Magic Join Token & Site Name Persistence (`install.sh`, `install-autodocker.sh`)**:
  - Added multi-tier decoding with POSIX grep/sed fallbacks for extracting `site_hint` and endpoints without external runtime dependencies.
  - Unconditionally initialized `config/site-name.json` with the selected site name hint so `Local Site Name` is instantly configured on the node without manual post-install typing. 🚀

## [2.0.143] - 2026-10-03

### Added
- **Prisma Access SSL Decryption & 1-Click CA Certificate Import (`certificate-manager.ts`, `server.ts`, `Settings.tsx`)**:
  - Native support for Palo Alto Prisma Access Forward Trust CA and custom Root CAs in `certificate-manager.ts`.
  - 1-Click auto-import from Prisma SASE API (`/sse/config/v1/certificates`), extracting Forward Trust CAs into `config/certs/ca-bundle.pem`.
  - Automatic injection into Node.js (`NODE_EXTRA_CA_CERTS`) and Python engines (`REQUESTS_CA_BUNDLE`, `SSL_CERT_FILE`) to validate decrypted HTTPS traffic without TLS handshake failures. 🛡️
  - Added `ca-certificates` bundle to Mesh Provisioning: importing the CA on the Leader automatically distributes it across all remote mesh spoke nodes (DC1, BR1, BR2, BR5, BR8). 🌐

## [2.0.142] - 2026-10-02

### Added
- **VyOS Topology Action Real-Time Progress Bar & Spinners (`Topology.tsx`)**:
  - Added execution spinners, progress bars, and operation states for interface shut/no-shut, latency/loss injection, and QoS clearing. 🚀

### Fixed / Improved
- **Security Dashboard Card Verdict Persistence (`Security.tsx`, `test-logger.ts`, `server.ts`)**:
  - Decoupled security category cards (URL Filtering, DNS Security, Threat/EICAR, C2, AI Security) from the paginated test log table by introducing `latestVerdicts` state.
  - Added `GET /api/security/results/latest-verdicts` and `TestLogger.getLatestVerdicts()` to retain the true latest verdict for each category.
  - Category cards now consistently display their latest test result badge (Allowed, Blocked, Sinkholed) regardless of log table searches or batch test volume. 🛡️
- **Deployment Guide (`docs/DEPLOYMENT_GUIDE.md`)**:
  - Streamlined guide to focus 100% on zero-touch 1-line curl onboarding without exposing unnecessary raw `docker-compose.yml` boilerplate. 📚

## [2.0.137] - 2026-10-01

### Fixed / Improved
- **Reverse Tunnel Internal Authentication (`server.ts`)**:
  - Added loopback authentication bypass for requests dispatched locally over `127.0.0.1` by `fleet-tunnel` (`x-gateway-source: reverse-tunnel`).
  - Resolves `403 Forbidden` errors during Remote View on dynamically enrolled spoke nodes that possess distinct `JWT_SECRET` keys from the Leader. ⚡
- **Remote View Network Status Synchronization (`App.tsx`)**:
  - Enhanced `PeerStatusSync` to dynamically sync Gateway IP, Public IP, Country flag, and Probe counts from the remote peer. 🚀
- **Quick Start Guide (`docs/QUICK_START.md`)**:
  - Restructured into modern 1-line copy-paste join and classic manual Docker Compose methods. 📚

## [2.0.136] - 2026-10-01

### Fixed / Improved
- **Remote View Gateway Resolution & WebSocket Precedence (`server.ts`, `fleet-tunnel.ts`)**:
  - Enhanced `/api/gateway/:peerId/*` proxy route on Leader with case-insensitive peer resolution across instance ID, site name, private IP, and public IP.
  - Added robust target fallback so peers with active WebSocket reverse tunnels (like HetznerCloud) forward instantly without requiring an immediate local registry roundtrip. ⚡
- **Remote View Network Status Synchronization (`App.tsx`)**:
  - Extended `PeerStatusSync` to dynamically synchronize Gateway IP, Public IP, Country flag, Site Info, and Connectivity test results from the active remote peer.
  - Automatically resets to local Leader network status upon exiting Remote View mode. 🚀

## [2.0.135] - 2026-10-01

### Fixed / Improved
- **Multi-Port Support & Outbound Redial Fix for Custom Ports (`fleet-tunnel.ts`, `targets-manager.ts`, `server.ts`)**:
  - Fixed an issue where nodes installed on alternative ports (e.g. `8081` due to host port `8080` collisions) were periodically redialed on `8080` by the Leader's periodic sync loop.
  - Normalized and strictly preserved `ports.http` across `TargetsManager.loadTargets()`, `createTarget()`, `updateTarget()`, and `synthesizeFromRegistry()`.
  - Updated `fleet-tunnel.ts` target auto-provisioning to persist custom ports directly and use them in outbound dial routines. ⚡
- **Dynamic Target Upsert & Learned Badge (`fleet-tunnel.ts`, `server.ts`, `Settings.tsx`)**:
  - Re-enrolled nodes automatically update existing targets in-place without producing duplicate stale entries.
  - Set `meta: { registry: true, magic_join: true, last_seen: ... }` on auto-provisioned targets so they carry the dynamic `🔵 LEARNED` badge.
- **Installer Clarifications (`install.sh`)**:
  - Extended verification timeout to 50s and refined post-install status messages to reassure users during background reverse tunnel negotiation. 🚀

## [2.0.134] - 2026-10-01

### Added / Improved
- **Active Targets by Default & Mesh Link Column in Fleet Overview (`Fleet.tsx`, `targets-manager.ts`, `fleet-tunnel.ts`)**:
  - Split the `Status` column in Mesh Overview into two dedicated columns: `Status` (Online/Offline) and `Mesh Link` (WS Tunnel / Direct HTTP / Local Leader).
  - Ensured auto-provisioned targets from Magic Join and reverse dial are enabled (`enabled: true`) by default so they are immediately available for test suites. 🚀

## [2.0.133] - 2026-10-01

### Improved
- **Crystal-Clear Onboarding Success Box & Extended Verification Window (`install.sh`, `install-autodocker.sh`)**:
  - Increased Leader reverse dial verification window to 20 attempts (40s) to reliably capture the Leader's 10-20s dial cycle before script termination.
  - Added a prominent, formatted success banner upon connection displaying live node status, Leader name, security realm sync, and active catalogues.
  - Formulated actionable troubleshooting instructions if the inbound firewall port is blocked. 🚀

## [2.0.132] - 2026-10-01

### Improved
- **Virtual Bridge Filtering & Smooth Rendezvous Progress UX (`install.sh`, `install-autodocker.sh`)**:
  - Automatically filtered out Docker (`docker0`, `br-*`), KVM/libvirt (`virbr0-6`), and virtual tap interfaces (`veth*`, `vnet*`) from network interface detection so multi-bridge / virtualization hosts (like Hetzner) cleanly present only real physical and Cloud IPs (e.g. `142.132.193.157`).
  - Increased tunnel verification timeout to 15 attempts (30s) and smoothed the progress bar messaging with explicit mention of the Leader's ~10s dial cycle, preventing premature panic during handshake. 🚀

## [2.0.131] - 2026-10-01

### Added / Improved
- **Public & Cloud IP Support for Magic Join and Rendezvous (`install.sh`, `install-autodocker.sh`, `docker-compose.yml`, `docker-compose.bridge.yml`)**:
  - Integrated external public IP probing (via `ipify`, `ifconfig.me`, `checkip.amazonaws.com`) into Magic Join candidate collection.
  - Automatically initializes primary IP for single-IP Cloud VPS hosts (e.g. Hetzner, AWS, GCP, Oracle Cloud).
  - Added interactive IP labels distinguishing `(Private LAN)` from `(Public / Cloud IP)` in the interface selection menu.
  - Added default route egress interface fallback in `interfaces.txt` when bound behind 1:1 NAT.
  - Exposed `- STIGIX_PUBLIC_URL=${STIGIX_PUBLIC_URL:-}` in `docker-compose.yml` and `docker-compose.bridge.yml`. 🚀

## [2.0.130] - 2026-10-01

### Fixed
- **Persistent Network Interface & Site Name Override in Magic Join (`install.sh`, `install-autodocker.sh`, `docker-compose.yml`, `docker-compose.bridge.yml`)**:
  - Saved chosen advertised IP (`CHOSEN_PRIMARY_IP`) directly to `.env` as `STIGIX_PRIVATE_IP` and mapped the corresponding physical interface into `config/interfaces.txt`.
  - Added `- STIGIX_PRIVATE_IP=${STIGIX_PRIVATE_IP:-}` to `docker-compose.yml` and `docker-compose.bridge.yml` so containers bind to the user's selected IP rather than arbitrary local bridge IPs (e.g. `br50`).
  - Saved custom Site Name (`SITE_NAME_OVERRIDE` from magic token `site_hint`) to both `config/site-name.json` and `.env` (`STIGIX_SITE_NAME`), preventing fallback to local hostnames. 🚀

## [2.0.129] - 2026-10-01

### Added / Improved
- **Real-Time Fleet Tunnel Verification in Install Scripts (`install.sh`, `install-autodocker.sh`, `server.ts`)**:
  - Added lightweight `/api/system/tunnel-status` endpoint for installer and diagnostic health checks.
  - Added live post-installation verification step in `install.sh` and `install-autodocker.sh` that actively waits for and confirms the WebSocket Fleet Tunnel with the Leader.
  - Displays instant progress feedback, Leader name, security realm sync status, and provisioning readiness right in the terminal upon installation. 🚀

## [2.0.128] - 2026-10-01

### Fixed
- **Cluster Realm Environment Forwarding & Zero-Touch Adoption Fix (`docker-compose.yml`, `docker-compose.bridge.yml`, `install.sh`, `install-autodocker.sh`, `fleet-tunnel.ts`)**:
  - Added `- STIGIX_CLUSTER_REALM=${STIGIX_CLUSTER_REALM:-}` to the `environment:` block of all `docker-compose` templates so Docker actually forwards the token realm to the runtime container.
  - Updated `install.sh` and `install-autodocker.sh` to download `docker-compose.yml` from the `v2` branch instead of `main`.
  - Added case-insensitive and fallback realm validation with verbose authentication logging in `fleet-tunnel` auth middleware.
  - Resolves `invalid_token` during Leader reverse dials (`M6`). 🚀

## [2.0.127] - 2026-10-01

### Fixed
- **Leader Reverse Dial Premature Disconnect Bug (`fleet-tunnel.ts`)**:
  - Fixed race condition where background target reconciliation loop closed active dial attempts to Rendezvous peers before the WebSocket handshake finished.
  - Added a 60s dial grace period (`rendezvousDialTimestamps`) to allow Leader reverse dials to complete smoothly without interruption.
  - Added descriptive `connect_error` logging for outbound dials to assist real-time debugging. 🚀

## [2.0.126] - 2026-10-01

### Added / Improved
- **Interactive Multi-Interface IP Selection & CLI Flag (`install.sh`, `install-autodocker.sh`)**:
  - Added interactive prompt with 15s countdown for hosts with multiple network interfaces (physical LANs, Tailscale, Docker bridges).
  - Allows selecting a specific IP, all IPs (recommended multi-homed mesh), or entering a custom IP/FQDN.
  - Added `--ip` / `-i <IP>` CLI argument to explicitly specify the advertised IP during scripted or unattended deployments. 🚀

### Fixed
- **Null Safety in Targets Merging (`targets-manager.ts`)**:
  - Fixed `TypeError: Cannot read properties of undefined (reading 'trim')` when reconciling targets with undefined/missing `name` properties.
  - Prevents `web-ui` process crashes during background tunnel reconciliation and DEM reachability checks. 🚀

## [2.0.125] - 2026-10-01

### Added / Fixed
- **Cryptographic Realm Handshake & Zero-Touch Cluster Secret Adoption (`fleet-tunnel.ts`, `install.sh`, `install-autodocker.sh`)**:
  - Saved `STIGIX_CLUSTER_REALM` automatically to Spoke `.env` from the decoded Magic Join Token during rendezvous installation.
  - Implemented automatic cryptographic cluster secret adoption during Leader reverse WebSocket dials: Spoke verifies Leader's realm against token realm and adopts cluster `JWT_SECRET` in memory.
  - Eliminates authentication failures when Spokes are installed in NAT/Rendezvous mode without direct access to the Leader's redemption endpoint. 🚀

## [2.0.124] - 2026-10-01

### Fixed
- **Multi-Candidate Dial Persistence & Socket Reconciliation (`fleet-tunnel.ts`)**:
  - Prioritized private local candidate IPs before public IP during multi-IP reverse dialing.
  - Automatically persisted the winning candidate host into `targetsManager` upon successful WebSocket handshake.
  - Prevented background reconciliation loop (`syncLeaderOutboundDials`) from prematurely closing active or pending rendezvous reverse dials on multi-homed spoke hosts. 🚀

## [2.0.123] - 2026-10-01

### Added / Fixed
- **Comprehensive Multi-Interface IP Discovery & Continuous Leader Rendezvous Polling (`install.sh`, `install-autodocker.sh`, `fleet-tunnel.ts`)**:
  - Upgraded installer IP candidate discovery to inspect all network interfaces (`hostname -I`, `ip -4 addr`, `ifconfig`) instead of relying solely on default gateway route.
  - Ensures multi-homed hosts (e.g. `nucvillers` with both `192.168.1.163` and `192.168.50.232`) announce all physical candidate subnets to Cloudflare Rendezvous.
  - Added continuous 10s background KV polling loop in Leader `FleetTunnelManager` for instant reverse dials regardless of Anycast edge routing. 🚀

## [2.0.122] - 2026-10-01

### Added / Improved
- **Automatic Ephemeral Peer KV Synchronization on Leader SSE Connect (`fleet-tunnel.ts`)**:
  - Automatically queries `GET /realms/:realmHash/peers` upon SSE push channel connection and reconnection to ingest any ephemeral rendezvous announcements stored in Cloudflare KV (180s TTL).
  - Eliminates potential anycast isolate routing race conditions when the joining node announces to an edge isolate distinct from the Leader's active SSE listener isolate. 🚀

## [2.0.121] - 2026-10-01

### Added / Improved
- **Multi-IP Candidate Probing & Free Port Detection in Cloudflare Rendezvous (`fleet-tunnel.ts`, `install.sh`, `install-autodocker.sh`, `stigix-registry/src/index.ts`)**:
  - `install.sh` and `install-autodocker.sh` automatically detect all local IPv4 interface candidates and dynamic free port allocation (`8080..8090`) before announcing to Cloudflare Rendezvous.
  - Cloudflare Worker and Leader `FleetTunnelManager` handle multi-IP candidate arrays, dialing across all candidate interfaces to establish reverse WebSocket tunnels (`⚡ WS TUNNEL`). 🚀

## [2.0.120] - 2026-10-01

### Added / Improved
- **Stateless Cloudflare SSE Rendezvous Relay (PRD Magic Join Milestones 2 & 4)**:
  - Completely refactored Cloudflare Worker (`stigix-registry/src/index.ts`) into a stateless rendezvous relay:
    - `GET /realms/:realmHash/stream`: Real-time Server-Sent Events (SSE) push channel for Private Leaders (0% CPU, 0 continuous polling, 0 recurring KV writes).
    - `POST /realms/:realmHash/register`: Single-shot instant announcement for joining Cloud VMs (broadcasts to Leader in <10ms).
    - Removed obsolete KV-polling endpoints (`/instances`, `/leader` lease election).
  - Integrated `startCloudflareRendezvousListener()` in `web-dashboard/fleet-tunnel.ts`: Private Leader automatically listens to realm push events and triggers instant outbound reverse dials to new Cloud VMs.
  - Updated client installers (`install.sh`, `install-autodocker.sh`) with automatic fallback announcement to Cloudflare Rendezvous Relay when LAN probes fail. 🚀

## [2.0.119] - 2026-10-01

### Added / Improved
- **Zero-Touch Cluster Security Realm Synchronization in Magic Join (`server.ts`, `install.sh`, `install-autodocker.sh`, `stigix-cli.py`, `orchestrator.py`)**:
  - Automatically securely returns and synchronizes cluster `JWT_SECRET` during Magic Join token redemption (`/api/fleet/join-redeem`).
  - Eliminates any manual `.env` editing: new nodes joining the fleet immediately share the cluster security realm.
  - Ensures persistent `⚡ WS TUNNEL` WebSocket reverse tunnels and remote gateway proxy queries (`/api/gateway/:peerId/*`) connect and authenticate seamlessly out-of-the-box. 🚀

## [2.0.112] - 2026-09-30

### Added / Improved
- **Real-Time SSE & Chunked Stream Forwarding over WebSocket Reverse Tunnels (`fleet-tunnel.ts`, `server.ts`)**:
  - Implemented bidirectional chunked stream pump (`gateway:stream:start`, `gateway:stream:headers`, `gateway:stream:chunk`, `gateway:stream:end`, `gateway:stream:abort`) over persistent WebSocket reverse tunnels (M5 & M6).
  - Enables real-time Server-Sent Events (SSE) streaming for Bandwidth Tests (`/api/tests/xfr/:id/stream`) and Live Logs over WebSocket reverse tunnels & Leader outbound dialed connections (e.g. Hetzner, AWS, Home LAN, NAT branch spokes).
  - Graph updates animate continuously second-by-second during active tests in Remote View instead of buffering until test completion.
  - Added clean client-disconnect abort propagation terminating background processes on remote peers when users cancel or navigate away. 🚀
- **Public Documentation & Stigix FAQ**:
  - Added dedicated **Deployment Topologies & Private Architectures** section in `site/faq.html` covering LAN/MPLS, NAT Spokes, Zero-Inbound Private Leader + Multi-Cloud, port direction matrices, and tunnel self-healing.

## [2.0.111] - 2026-09-30

### Added / Improved
- **Bidirectional Global Provisioning & Target Sync over Fleet WebSocket Tunnels (`fleet-tunnel.ts`, `server.ts`, `Settings.tsx`)**:
  - Implemented automated bidirectional configuration syncing over persistent WebSocket tunnels (M5 & M6): remote Cloud and NAT peers automatically pull published configuration bundles (`custom-tcp-apps`, `applications`, `connectivity-probes`, `convergence-sla`, `security-config`, `voice-config`, `iot-config`, `cloud-config`) directly through the existing tunnel without requiring inbound IP routing to the private Leader.
  - Added real-time bundle update broadcast (`peer:bundle_updated` push) triggering instant hot-reloading on connected peers when bundles are published or saved on the Leader.
  - Enhanced **Target Controller** UI in Settings:
    - Dedicated **`⚡ WS Tunnel Synced`** status badge with live link details and auto-managed indicator.
    - Added tunnel-aware connectivity test (`/api/registry/test-connectivity`) measuring round-trip WebSocket ping/pong latency (RTT in ms).
    - Enabled seamless manual pull sync via `SYNC NOW` over active WebSocket tunnels.
  - Fixed remote Cloud Peer capabilities indicator dots and `⚡ WS Tunnel` badge matching by resolving peer IP and remote instance IDs across tunnel session maps. 🚀
- **Documentation**:
  - Added [`docs/PRIVATE_DEPLOYMENT_TOPOLOGIES.md`](file:///Users/jsuzanne/Github/stigix/docs/PRIVATE_DEPLOYMENT_TOPOLOGIES.md) detailing all 4 deployment topologies (LAN/MPLS, NAT Spokes, Zero-Inbound Private Leader + Multi-Cloud Peers, and Public SaaS Leader).

## [2.0.110] - 2026-09-30

### Fixed
- **Leader Outbound Reverse Dialing Persistent Retention (`fleet-tunnel.ts`)**:
  - Fixed a race condition where dialed cloud peers (e.g. Hetzner) were mistakenly classified as candidates to close because `knownPeerKeys` was checking `localRegistryServer.getInstances()` instead of only inbound M5 spokes.
  - Ensures persistent, uninterrupted connection to external Cloud and Home LAN peers with continuous telemetry streaming. 🚀

## [2.0.109] - 2026-09-30

### Fixed / Improved
- **Fleet Gateway & Local Registry Peer Deduplication & Telemetry Keepalive (`fleet-tunnel.ts`, `local-registry-server.ts`, `server.ts`)**:
  - Fixed duplicate peer entries in Fleet Overview and target switcher by indexing `LocalRegistryServer` uniquely by `instance_id` and safely merging partial telemetry payloads.
  - Excluded known active spoke peers (already registered or connected inbound via M5) from Leader outbound reverse dialing candidates (M6) to prevent dual-tunnel redundant connections.
  - Implemented periodic 15s telemetry polling on Leader dialed outbound connections and continuous streaming on inbound leader dials to prevent remote Cloud Peers (e.g. Hetzner) from going stale/offline.
  - Wired full rich telemetry provider (`summary` with health scores, probes, rates, version) into WebSocket tunnel payloads for consistent remote view rendering. 🚀

## [2.0.108] - 2026-09-30

### Added
- **Fleet Gateway Leader Outbound Reverse Dialing for Manual/Cloud Peers (Milestone 6) (`fleet-tunnel.ts`, `server.ts`, `local-registry-server.ts`)**:
  - Implemented Leader-initiated outbound WebSocket reverse dialing to manual/cloud targets (e.g. Hetzner, AWS, Home LAN).
  - Eliminates the need to publish or expose the Leader on the public Internet: the private Leader initiates the outbound session to the Cloud Peer's `/fleet-tunnel` endpoint.
  - Automatic bidirectional synchronization: remote Cloud Peers push their live telemetry & heartbeats over the dialed tunnel, seamlessly registering into the Leader's in-memory local registry.
  - Operators on the Leader can switch context to any external Cloud Peer via the Fleet Gateway (`/api/gateway/:peerId/*`) through the persistent dialed tunnel. 🚀

## [2.0.107] - 2026-09-30

### Added
- **Fleet Gateway WebSocket Reverse Tunnel for NAT/CGNAT Traversal (Milestone 5) (`fleet-tunnel.ts`, `server.ts`, `PeerContext.tsx`)**:
  - Implemented bidirectional Socket.IO reverse tunnel namespace (`/fleet-tunnel`) allowing Spoke nodes behind NAT/CGNAT/firewalls to connect outbound to the Leader node.
  - Zero `.env` configuration required on Spokes: nodes automatically discover the Leader URL from the local Stigix Registry (`leader_info?.ip` / `static_leader_url`) and establish persistent reverse WebSocket connections.
  - Gateway reverse proxy (`/api/gateway/:peerId/*`) transparently routes API calls over active WebSocket tunnels with graceful fallback to direct HTTP on LAN.
  - Added `/api/fleet/tunnels` endpoint exposing connected reverse tunnel sessions in real time.
  - Added `⚡ WS TUNNEL` and `🌐 DIRECT HTTP` transport badges in the Gateway context switcher dropdown and navbar remote view chip. 🚀

## [2.0.106] - 2026-09-30

### Performance / Changed
- **Reachability Matrix Instant 0ms Render & Spoke Caching (`server.ts`, `ReachabilityMatrix.tsx`)**:
  - Implemented Stale-While-Revalidate in-memory cache for `/api/fleet/matrix` proxy on Spoke nodes to completely eliminate transient `1x1` grid collapses during leader polling or micro-latencies.
  - Added multi-node matrix guard in `ReachabilityMatrix.tsx` preventing single-node local fallback overwrite when multi-node telemetry is already present.
  - Optimized 10s auto-refresh polling into a silent background cycle, avoiding UI flickers and unnecessary loading states.
  - Added instant session storage hydration for immediate 0ms matrix display upon tab navigation. 🚀

## [2.0.105] - 2026-09-30

### Added
- **Failover Monitoring Target Auto-Focus (`Failover.tsx`)**:
  - Automatically filters and focuses on active target endpoints during a running failover test, collapsing unused targets to reduce visual noise during live testing.
  - Added an interactive focus banner with an on-demand **`Show all targets`** button to view all targets at any time.
  - Preserves full target list in non-testing mode and restores all endpoints automatically when tests conclude. 🚀

## [2.0.98] - 2026-09-29

### Added
- **On-Demand SD-WAN Flow Path & Circuit Attribution (`server.ts`, `ReachabilityMatrix.tsx`, `getflow.py`)**:
  - Integrated live Prisma SD-WAN flow table correlation (`POST /api/fleet/matrix/flow-trace`) inside the Reachability Matrix modal.
  - Operators can click **`Trace Live Flow Path`** on any matrix pair to instantly reveal active physical WAN circuits (MPLS vs Internet vs LTE), VPN tunnels, policy rules, and failover history.
  - Automated Root Cause Analysis (RCA) diagnostic engine detects circuit asymmetry (e.g. Forward on Internet Backup while Return is on MPLS Primary) and explains latency deltas in real-time. 🚀

## [2.0.97] - 2026-09-29

### Added
- **SD-WAN Topology Policy Support (`server.ts`, `ReachabilityMatrix.tsx`)**:
  - Added topology toggle (`Hub & Spoke` vs `Full-Mesh` vs `Manual`).
  - In **Hub & Spoke** mode (default for SD-WAN architecture), direct Spoke-to-Spoke pairs (e.g. `BR5 ⇄ BR8`, `BR1 ⇄ BR2`) are recognized as intentional SD-WAN routing bypasses and labeled as **`🏛️ Hub & Spoke (Bypassed)`** instead of false critical outages.
  - Added `/api/fleet/matrix/topology` endpoint to dynamically switch topology across the fleet with automatic Leader synchronization.

### Changed
- **AutoMesh Fleet Telemetry Engine (`server.ts`)**:
  - Automatically synthesizes active host-to-host ICMP reachability probes to all registered fleet peers in `startConnectivityMonitor()` and `GET /api/connectivity/test`.
  - Prioritizes direct peer instance ID and node host IP matching in `/api/fleet/matrix` aggregation.
- **Node Host vs SD-WAN Target Clarification (`ReachabilityMatrix.tsx`)**:
  - Matrix table headers and modal inspection cards clearly distinguish between the **Stigix Host Container** (`source_name` / `source_ip`) and the **SD-WAN Target** (`target_ip` / probed interface). 🚀

## [2.0.96] - 2026-09-29

### Fixed
- **Connectivity Probes Deletion & Mesh Loop (`server.ts`, `provisioning-manager.ts`)**:
  - Prevented Leader from resurrecting deleted probes from old global bundles.
  - Unified payload formatting across config and publish routes to resolve false pending checksum loops.
- **Prisma SD-WAN LAN Interface Discovery (`discovery-manager.ts`)**:
  - Prioritized physical Ethernet LAN gateway interfaces over loopback `/32` interfaces. 🚀


### Changed
- **DEM Reachability Matrix Polish (`ReachabilityMatrix.tsx`, `server.ts`)**:
  - Formatted all metrics (latency, jitter, deltas, scores) to at most 2 decimal digits for clean readability.
  - Removed redundant `Probe Type` filter strip since all inter-site SD-WAN probes are dedicated fabric reachability pings.
  - Streamlined action strip with live status indicator and `Asymmetric Only` toggle. 🚀

## [2.0.86] - 2026-09-29

### Added
- **Spoke-to-Leader Matrix Proxying (`server.ts`)**: Spoke instances (BR8, BR1, BR2, BR5) automatically proxy `GET /api/fleet/matrix` queries to the Leader (DC1). Operators viewing the matrix on any branch now see the full-mesh $N \times N$ reachability matrix with local node dynamic contextualization ("YOU"). 🚀

## [2.0.85] - 2026-09-29

### Changed
- **DEM Reachability Matrix Scope (`server.ts`)**: Strictly restricted the N×N reachability matrix to registered SD-WAN fleet instances (DC1, BR1, BR2, BR5, BR8, etc.) and inter-site SD-WAN probes. Removed automatic inclusion of general Internet/SaaS synthetic targets. 🚀

## [2.0.84] - 2026-09-29

### Fixed
- **DEM Reachability Matrix Authorization (`ReachabilityMatrix.tsx`)**: Passed `Authorization: Bearer <token>` in `gFetch` calls to prevent HTTP 401 Unauthorized errors when fetching `/api/fleet/matrix`. Fixed raw LaTeX header markup.
- **Custom TCP Apps FrameParser Listener Leak (`tcp-client-runtime.ts`)**: Cleared event listeners on `session.parser` prior to reconnecting, eliminating Node.js `MaxListenersExceededWarning` on `FrameParser`.

## [2.0.83] - 2026-09-29

### Added
- **Bidirectional SD-WAN Reachability Matrix (`DEM.tsx`, `server.ts`)**: Cross-instance N×N mesh matrix displaying bidirectional probe telemetry (latency, jitter, packet loss) and SLA statuses between all registered fleet nodes. 🚀

### Fixed
- **DEM Telemetry Catch Block (`server.ts`)**: Resolved indentation error on `catch` block in `peer_probes` telemetry block that caused tsx/esbuild parse errors.
- **AI Copilot Convergence Stop Tool (`ai-tools.ts`)**: Removed duplicate `headers` property in fetch call.

## [2.0.82] - 2026-09-28

### Changed
- **Bandwidth Test Target Cards (`Speedtest.tsx`)**: Removed redundant checkbox icons on target cards to eliminate multi-selection ambiguity and provide clean alignment with the reachability status dot.

## [2.0.81] - 2026-09-28

### Added
- **Fleet View Direct Context Switcher (`Fleet.tsx`)**: Replaced generic `Open UI` links in Mesh Overview table with interactive `[ ⚡ Connect ]` context switcher buttons that immediately transport the operator into the branch's Remote View via the Leader gateway. Added `[ ⚡ Connect via Remote View ]` in the Peer Detail modal.

## [2.0.80] - 2026-09-28

### Added
- **Remote Peer Name in Navigation Header (`App.tsx`)**: Top-left subtitle dynamically displays the remote peer site name in amber during Remote View mode.
- **Peer Switcher Dropdown (`PeerContext.tsx`)**: Removed redundant `ACTIVE` badge to eliminate visual clutter and avoid horizontal layout shifts.

## [2.0.74] - 2026-09-28

### Fixed
- **Custom TCP Apps — EICAR mode (HTTP path)**: `EICAR_TEST_STRING` constant was referenced but never defined, causing the HTTP response to send `"undefined\n"` as the body instead of the real EICAR string. Security inspection layers would therefore never detect it. Fixed by defining the constant at module level and removing the duplicate inline definition in the binary protocol path.

## [2.0.73] - 2026-09-28

### Changed
- **Remote-view indicator**: Replaced the old yellow banner (caused layout shift) with a subtle `position:fixed` amber inset border (2px, `rgba(251,191,36,0.40)`) drawn over the entire viewport. Uses `pointer-events:none` — zero layout impact, zero vertical/horizontal shift. Complements the existing amber chip in the navbar.

## [2.0.72] - 2026-09-28

### Fixed
- **Speedtest — remote-view mode (DC1→BR8)**: `runTest`, `purgeHistory`, and `deleteJob` used bare `fetch()` (direct to DC1) instead of `gFetch()` (gateway-routed). In remote-view, this launched tests on DC1 while `fetchHistory` read from BR8 via gateway — causing visible progress but no results in history. All Speedtest write operations now use `gFetch`.
- **Speedtest — SSE stream in remote-view**: `subscribeToStream` used a hardcoded `EventSource('/api/tests/xfr/${id}/stream')` URL pointing to DC1. In remote-view, the stream is now built dynamically with the gateway prefix (`/api/gateway/${activePeerId}/api/tests/xfr/${id}/stream?token=...`) so BR8 streams the events.
- **Gateway proxy — SSE buffering**: Added `X-Accel-Buffering: no` and `res.flushHeaders()` when the proxied response is `text/event-stream`, ensuring SSE events are forwarded in real-time through the gateway instead of being held in a buffer.

## [2.0.68] - 2026-09-28

### Fixed
- **Gateway Proxy — critical body-forwarding bug**: `express.json()` middleware (global, app-level) consumed the raw `IncomingMessage` stream before the `/api/gateway/:peerId/*` handler ran. As a result, `req.pipe(proxyReq)` forwarded an **empty body** to the peer. The peer's body-parser declared a non-zero `Content-Length` but received zero bytes, causing it to hang until DC1's gateway timeout fired (504). All write operations in remote-view mode (Voice start/stop, Traffic start/stop, IoT bad-behavior, Security batch tests, VyOS actions) were silently failing. Fix: re-serialize `req.body` (already parsed by middleware) and set the correct `Content-Length` before forwarding to the peer.
- **Gateway Proxy — timeout raised**: Bumped gateway proxy timeout from 5 s → 15 s to accommodate slower BR8 operations (batch security tests, voice simulation init, IoT batch).
- **Playwright test suite** (`remote-view-routing.spec.ts`): Added 9 new WRITE validation tests; fixed timing for Security scores (wait for score dashboard), Bandwidth (use `waitForResponse`), Traffic (90 s budget), IoT (use `#bad-behavior-toggle` ID).

## [2.0.67] - 2026-09-27

### Added
- **Gateway Proxy — Leader Remote View** 🌐:
  - Leader node can now browse any peer's dashboard data transparently via `/api/gateway/:peerId/*` without leaving the Leader UI.
  - `gFetch()` helper in `PeerContext.tsx` automatically rewrites all read API calls through the gateway when a remote peer is selected; local mode (`activePeerId = null`) is completely unaffected.
  - JWT auth injected server-side in `server.ts` so the Leader's token is forwarded to the target peer transparently.
  - All read-only modules migrated to `gFetch`: `Failover`, `Speedtest`, `Voice`, `SRTAnalytics`, `ConnectivityPerformance`, `IoT`, `Security`, `Topology`, `Statistics`, `LiveEvents`.
  - Write operations (POST/DELETE mutations) intentionally kept on direct `fetch` — only reads proxy through the gateway.

### Changed
- **RemoteViewBanner → RemoteViewChip** 🔧:
  - Replaced full-width amber banner (which caused vertical layout shift) with a compact inline pill in the navbar showing peer IP + ✕ exit button.
  - Zero additional vertical space; no content shift when switching remote peer.
  - Label "Remote View:" removed — peer IP alone is the relevant info at a glance.

## [2.0.66] - 2026-09-25

### Added / Improved
- **Custom TCP Applications Export & Import Lifecycle (`CustomApps.tsx`, `CustomAppImportModal.tsx`, `CustomTcpSettingsTab.tsx`)** 📦:
  - Added full bundle and single-profile JSON Export for Custom TCP Inter-Site Applications directly from the UI header and Settings.
  - Added dedicated `CustomAppImportModal` supporting drag & drop JSON upload or clipboard paste with live schema inspection, port collision detection, and preview.
  - Implemented dual import strategy: **Merge & Update (Recommended)** (preserves other configurations and updates matching apps) and **Replace All Existing** (clean overwrite).
  - Added backend REST endpoints `GET /api/custom-tcp-apps/export`, `GET /api/custom-tcp-apps/:id/export`, and `POST /api/custom-tcp-apps/import`.
  - Added FastMCP tools `export_custom_tcp_apps` and `import_custom_tcp_apps` for programmatic and AI Copilot automation.
  - Ensured 100% schema fidelity during import/export roundtrips (persisting `serverBehavior`, detailed `listener` security policies, and `clientDefaults`).
  - Added React `WizardErrorBoundary` and `CustomAppsErrorBoundary` with auto-healing `normalizeCustomTcpApp` for robust UI crash prevention.
- **FastMCP Server Stability & FrameParser Optimization (`server.py`, `frame-parser.ts`)** ⚡:
  - Fixed missing `Union` typing import in `server.py` and synchronized tools manifest.
  - Optimized `FrameParser` max listeners to eliminate Node.js EventEmitter memory leak warnings during high-concurrency custom TCP workloads.

---

## [2.0.65] - 2026-09-25

### Added / Changed
- **Digital Experience Monitoring & Score Gauge (`ConnectivityPerformance.tsx`)** 🌟:
  - Upgraded the Global Experience Score widget to a high-contrast glowing circular gauge (Donut Arc, 132px) with explicit status badge (`OPTIMAL`, `GOOD`, `DEGRADED`, `CRITICAL`) to eliminate character kerning ambiguity.
  - Stretched the Score Trend area chart to fill 100% of panel height with dynamic Y-axis ticks and smooth gradient fill.
  - Overhauled the Unstable & Down Probes widget with protocol chips (`[HTTP]`, `[DNS]`, `[PING]`), clear `DOWN (0%)` vs flaky status badges, and root-cause error diagnostics.
- **Bandwidth Speedtest Chart Glowing Area Gradients (`Speedtest.tsx`)** ⚡:
  - Added modern emerald green (`#10b981`) and electric blue (`#3b82f6`) neon gradient fills under the Sent and Received throughput curves with multi-layered depth.
- **Failover Monitoring Resilience & Atomic JSON State (`server.ts`, `convergence_orchestrator.py`)** 🛡️:
  - Implemented atomic POSIX JSON file writes (`_atomic_write_json` with `os.replace`) to eliminate transient UI card disappearance during heavy failover testing.
  - Added Node.js fallback caching in `server.ts` (`lastConvergenceStatsCache`).
- **Comprehensive SD-WAN Failure & MCP Reports (`docs/MCP Reports/`)** 📄:
  - Added full executive white paper and PDF reports analyzing Prisma SD-WAN Application Unreachability Detection during DC internet breakout failures.

---

## [2.0.64] - 2026-09-24

### Fixed / Improved
- **FastMCP Server Tools Parity & Speedtest Telemetry (`mcp-server/`)** 🚀:
  - Unified convergence metrics and test status in `get_test_status`, `list_speedtest_history`, and `run_test`.
  - Added full 64-bit Prisma ID support, single-packet probe filtering in timeline, dynamic `path_history_complete` computation, and dual-mode site/IP name resolution.
  - Added `get_convergence_report` tool generating visual SVG timeline charts.
- **In-App AI Copilot Enhancements (`web-dashboard/ai-copilot/`)** 🤖:
  - Corrected XFR test duration parsing, throughput metrics extraction, and VyOS execution safety.

---

## [2.0.63] - 2026-09-24

### Fixed
- **Registry Peer Sync — Static Leader Recovery (`registry-manager.ts`)** 🔧:
  - Fixed a critical bug where a transient startup failure (e.g., leader not yet ready) caused `resetToRemote()` to be called, permanently locking the peer node in Cloudflare fallback mode.
  - Previously, `performHeartbeat()` and `performDiscovery()` would skip reconnecting to the configured `staticLeaderUrl` after a reset, causing nodes like BR8 to remain `NOT CONNECTED` indefinitely until a manual toggle.
  - Both recovery paths now detect a configured `staticLeaderUrl` and reconnect directly to it on every cycle, bypassing Cloudflare `findLeader()`. This ensures the node self-heals automatically within the next discovery interval (max 2 min) without any manual intervention.

---

## [2.0.62] - 2026-09-23

### Added / Changed
- **DEM Scoring Engine & Expected Status Codes (`calculateDEMScore`)** 🎯:
  - Fixed scoring engine bug where HTTP responses $\ge 400$ were hard-clamped to a score of 20 regardless of probe configuration.
  - Probes with explicitly configured `expectedStatusCodes` (e.g. `[403]` for Azure Portal / Entra ID or auth-gated endpoints) now correctly evaluate as successful and compute full latency-based scores (> 20).
  - **⚠️ Score Impact Notice**: Added standard HTTP redirect and cache status codes (`301`, `302`, `304`, `307`, `308`) to default success status codes across the fabric. Probes returning valid redirects are now scored as successful based on latency rather than failing, which may positively adjust historical health scores.
- **DEM Probe Matching & Statistical Aggregation (`get_dem_probe_stats`)** 📊:
  - Telemetry samples are now grouped strictly by `endpointName`, name slug, or exact probe `id` — **never** by `url` or `target`. This prevents telemetry contamination between distinct probes sharing a common destination URL (e.g., "Microsoft 365 Login" vs "MS - Entra ID").
  - `success_rate_pct` returns `None` (null) when sample count is 0 instead of defaulting to 0%.
  - `expected_status_codes` field is omitted from non-HTTP/HTTPS probes (DNS, ICMP, TCP).
  - Aligned `global_stats` query directly with `get_dem_summary` (`/api/connectivity/stats?range=1h`) to ensure consistent global health reporting.
- **Leader Provisioning & Local Overrides (`buildConnectivityProbesPayload`)** ⚙️:
  - Fixed probe customization loss when publishing from Leader: `buildConnectivityProbesPayload` bundles enriched effective probe configurations including local overrides into the global distribution bundle.
  - `update_dem_probe` tool accurately reports the active storage layer written (`"local_override"` vs `"global"`).
  - Enhanced provisioning `computeDiff` to detect changes across `expectedStatusCodes`, `content_match`, `interval`, `timeout`, and probe types.
- **FastMCP Robustness & Diagnostics** 🛡️:
  - Guaranteed bounded 10-second timeout on MCP connection bridge (`bridge.py`) with clean stack teardown to prevent Claude Desktop hangs.
  - Error returns across orchestrator tools now guarantee informative non-empty messages.
  - Added synthesized `version` and `build` metadata to targets and controller status peers.
  - Fixed `purgeStaleLeaderState` applied revision parsing to correctly classify active leader bundles into `kept_applied`.

---

## [2.0.61] - 2026-09-22

### Fixed
- **Core Stability** 🛡️:
  - Improved `purgeStaleLeaderState` safety with dry-run and backup mechanisms.
  - Hardened bridge reconnect logic for more resilient MCP connections.
  - Enhanced traceroute protocol support and output parsing for both `traceroute` and `tracepath` (Linux).
  - Improved fabric rollout visibility in provisioning status reporting.

---

## [2.0.60] - 2026-09-22

### Added / Fixed
- **MCP Server Hardening** 🛡️:
  - Hardened output schemas across all tool responses for strict type conformance.
  - Added traceroute support inside Docker container with `execFile` security enforcement.
  - Normalized flow history counters; added stale leader purge utility.
  - Added per-tool bridge timeouts to prevent indefinite hangs on slow nodes.
  - Added `path_trace`, active impairments audit, DEM probe update, and aggregated statistics tools.
  - Fixed `stdio` stdout hijack in FastMCP server; added provisioning API routes.

---

## [2.0.59] - 2026-09-20

### Added
- **In-App AI Copilot** 🤖:
  - New dedicated AI Copilot tab with BYOK (Bring Your Own Key) Claude integration and dual-mode architecture (in-app + MCP).
  - Full 1:1 tool parity with Python FastMCP server (speedtest, convergence, voice, mesh, security probes, DEM management, TCP apps).
  - Rich Markdown table renderer with zebra striping and list badges.
  - Global slide-over drawer, floating quick-action button, and Cmd+J keyboard shortcut.
  - Copilot and Anthropic key UI gated behind `ENABLE_AI_COPILOT` environment variable.
  - Phase 2 automated test harness (79/81 nominal tests passing).

---

## [2.0.58] - 2026-09-19

### Added / Changed
- **Documentation & Architecture Standards** 📖:
  - Added dedicated Digital Experience (DEM) & Synthetic Monitoring Probes section to `README.md`.
  - Refined Underlay Topology terminology to accurately reflect virtual VyOS router topology and port-level wiring.
  - Published comprehensive Architecture & Protocol PRD for On-Demand Path MTU Discovery and WAN Diagnostics (`docs/PRD_PATH_MTU_AND_WAN_DIAGNOSTICS.md`).
- **Voice Echo Ingress Session Export Fix (`engines/echo_server.py`)** 🛡️:
  - Eliminated duplicate maintenance background thread colliding with periodic file rotation.
  - Switched temporary export file to PID-unique path (`/tmp/ingress-voice-sessions.json.<pid>.tmp`) to prevent race conditions during high-concurrency bursts.

---

## [2.0.57] - 2026-09-15

### Added / Changed
- **API Studio Tab in Settings** 🎛️:
  - Relocated API Studio directly into the Settings view tabs with a dedicated `NEW` badge for improved UX and seamless NOC navigation.
  - Comprehensive user guide for NOC engineers added in `docs/API_STUDIO_GUIDE.md`.
- **Telemetry & Docker Fixes** 🛠️:
  - Fixed `prisma_sase.API.rest_call` argument handling in telemetry scripts.
  - Bundled API Logger and Studio routes inside `stigix-all-in-one` Dockerfile for multi-arch builds.
  - Added Video Streaming simulation specifications and telemetry proxy PRD.

---

## [2.0.56] - 2026-09-13

### Fixed
- **Rollback API Studio to stable v2.0.53 baseline**: Restored stable release state on `main` while API Studio feature undergoes testing and fixes on `v2` branch. 🛡️

---

## [2.0.55] - 2026-09-13

### Added / Changed
- **Live API Log Inspector & Interactive API Studio** 🚀:
  - **Real-Time API Observability**: Implemented in-memory ring buffer (500 events) and Server-Sent Events (`GET /api/logs/stream`) to capture and stream all API calls across Node.js backend, Python SDK engines (`getflow.py`, `prisma_custom_apps.py`), and VyOS controllers.
  - **Interactive API Playground**: Built a visual request composer with preset catalog for Palo Alto Prisma SD-WAN (Sites, Elements, AppDefs, Flowmetrics), Strata Logging Service (SLS/SCM), VyOS Router REST API, and Stigix platform endpoints.
  - **Auto-Authentication & Proxy Execution**: Added `POST /api/playground/execute` with automatic SASE OAuth token resolution, VyOS API key injection, and Stigix JWT support.
  - **1-Click Replay & Code Generator**: Enabled 1-click cloning of captured historical logs into the Playground editor, and instant code generation in **cURL**, **Python (`prisma_sase`)**, **Python (`requests`)**, and **Node.js (`fetch`)**.
  - **Secret Sanitization**: Automated redaction of sensitive credentials (`Authorization: Bearer`, `client_secret`, `token`, `password`) in logs conforming to security guidelines.

---

## [2.0.9] - 2026-09-09

### Added / Changed
- **Real-Time Application Telemetry & RUM** ⚡:
  - **Native curl Timing Extraction**: Captured client timing metrics on every live background request (`time_namelookup`, `time_connect`, `time_appconnect`, `time_starttransfer`, and `time_total`) with zero network overhead and zero remote server impact.
  - **Rolling EMA Telemetry**: Computed Exponential Moving Average (EMA) in `traffic-generator.sh` per application: `rtt_ms`, `ttfb_ms`, `dns_ms`, `tcp_ms`, and `tls_ms` persisted in `stats-${CLIENTID}.json`.
  - **Enriched Applications Table**: Added **Avg Latency (RTT)** with status pills (🟢 `<50ms`, 🟡 `<150ms`, 🔴 `≥150ms`) and **TTFB (Server Time)** columns.
  - **Interactive Hover Breakdown**: Glassmorphism tooltip breaking down `DNS`, `TCP`, `TLS`, and `TTFB` layer timings with HTTP status code.
- **1-Click DEM Promotion (`+ DEM`)** 🎯:
  - Added 1-click action button on application rows to instantly promote any business app into continuous 1-minute synthetic monitoring probes with SLA tracking (`POST /api/probes/promote-app`).
- **Global Provisioning `cloud-config` Bundle (9th Bundle)** 🌐:
  - Integrated `cloud-config` (`cloud-config.json`) into Central Global Provisioning with revisioning, checksums, and audit logs.
  - Automatic broadcast to all connected branch peers on saving credentials in Settings, with instant Zero-Touch hot reload via `targetManager.reload()`.
- **Dedicated Synthetic Probes Settings Tab** ☁️:
  - Extracted Cloudflare Worker credentials, Master Key, and POP diagnostic tests out of Target Controller into a clean, dedicated **Synthetic Probes** tab.

---

## [2.0.8] - 2026-09-08

### Added / Changed
- **Global Appliance-Level Custom TCP Controls** 🎛️:
  - **Start All / Stop All**: Added one-click global appliance actions to simultaneously start or stop all configured TCP application listeners and outbound client workloads across the node.
  - **REST Endpoints**: `/api/custom-tcp-apps/actions/start-all` and `/api/custom-tcp-apps/actions/stop-all` for programmatic fleet automation.
- **Dedicated EICAR Anti-Virus / Security Target Endpoint (Port 8082)** 🛡️:
  - Streamlined `engines/http_server.py` to a dedicated EICAR security endpoint (`http://<ip>:8082/eicar.com.txt`) specifically designed for NGFW, SASE, and AV/IPS automated test suites.
  - Removed legacy HTTP delay simulation modes (`NORMAL`, `ALWAYS_SLOW`, `RANDOM_SLOW`, `LOOPING_SLOW`) as latency and brownout simulations are now handled with higher precision in Custom TCP Apps.
  - Added 1-click EICAR URL copying and direct browser test links in Settings.
- **Targets Dashboard Simplification & Visual Density** 🎯:
  - **Single Unified Origin Badge**: Cleaned up conflicting and redundant badges (`REMOTE PEER`, `STATIC`, `LEARNED`). Every target now displays exactly one authoritative origin tag: `🟢 LOCAL NODE`, `⚡ Learned · <time>`, or `📌 Static`.
  - **Compact Service Indicator (Mini-Dots + Tooltips)**: Replaced bulky 6-box text pills with 6 color-coded status indicator dots and an `All Services (6)` / `X/6 Services` badge, reducing card height by 50%.
  - **Inlined IP & Telemetry**: Host IP, reachability status (`🟢`/`🔴`), and RTT telemetry (`1.2ms • v2.0`) are consolidated onto a single compact line.
- **Custom TCP Apps Live Telemetry Alignment** 📐:
  - **Strict Table Layout (`table-fixed`)**: Column widths locked to 30% / 24% / 46% across `Incoming Sessions` and `Outgoing Sessions` tables, eliminating layout shifting when reconnect badges appear.
  - **Sparkline Header Synchronization**: RTT Trend header positioned directly above the micro-sparkline, with tabular latency numbers (`avg / p50 / p95`) and jitter metrics aligned to the right.
  - Streamlined live status badges and removed extraneous UUID clutter from header bars.
- **SCM Traffic Log Viewer & Palo Alto SASE Security Analysis** 🔒:
  - Integrated full SSL Decryption rule evaluation, dynamically resolving HTTPS threat bypasses (`Allowed (No SSL Decryption)`).
  - Enhanced DNS security evaluation across Allowed, Sinkholed, and Blocked dispositions with dynamic rule correlation.
  - URL Access Profile single-active evaluation preventing false blocks on allowed categories.
  - CLI search shortcuts (`--dst`, `--threat-id`) and instant modal rendering with zero latency.

---

## [2.0.5] - 2026-09-03

### Added / Changed
- **Prisma SD-WAN Custom Application Integration (Flow Browser Ready)** ☁️:
  - **Automated AppDef Provisioning**: 1-click registration of Stigix custom TCP applications directly into Prisma SD-WAN tenants as `STX_<AppName>` with exact L3/L4 port ranges (`server_port: {start, end}`).
  - **Flow Browser & Policy Visibility**: All synthetic inter-site TCP flows between Stigix branch and datacenter instances are immediately recognized, named, and classified in Flow Browser, Bandwidth Analytics, and QoS/Path Steering policies.
  - **Delta Synchronization**: Single-pass synchronization detects existing definitions on the tenant, applies deltas preserving `_etag`, and skips unchanged configurations without redundant API calls.
  - **Clean All & Teardown**: Safe bulk teardown of all `STX_`-prefixed and `stigix`-tagged custom applications.
  - **Interactive Sync Center (`PrismaAppSyncModal.tsx`)**: Dedicated dashboard modal with live tenant status, per-application status pills (`SYNCED` vs `NOT SYNCED`), inline single-app action buttons, batch actions, and error boundary isolation.
  - **Python Engine (`engines/prisma_custom_apps.py`)**: Official `prisma_sase` SDK engine with CLI support (`--list`, `--create`, `--delete`, `--sync-all`, `--clean-all`).
  - **REST API Endpoints**: 5 new endpoints under `/api/custom-tcp-apps/prisma/*`.

---

## [2.0.4] - 2026-09-03

### Added / Changed
- **Interactive Underlay Topology Direct Actions** ⚡: Execute instant network control operations directly from the Topology canvas by clicking any router port chip or underlay cable:
  - **Live Port State & Shut / No-Shut Toggle** 🔴🟢: Toggles interface administrative state on VyOS routers with real-time write-through synchronization between router hardware, backend cache, and canvas LED indicators.
  - **Inject WAN Impairment (Netem Modal)** 🎛️: Interactive modal with latency (0–500ms) and packet loss (0–50%) sliders and presets.
  - **Persistent QoS State & Canvas Badges** ⏱️: Impairment states persist across page/topology refreshes, render amber micro-badges (`⏱️ +120ms`) directly on port chips, and illuminate the **Clear QoS** button.
- **High-Capacity VyOS Router Canvas Layout** 🖧: Expanded vertical clearance (`HUB_Y = -850`, `SPOKE_Y = 850`, `min-h-[440px]`, `min-h-[76px]` chips) accommodating 14+ interfaces without clipping or scrolling.
- **CI & Docker Hub Build Stability** 🐳: Disabled buildx provenance attestations (`provenance: false`) in GitHub Actions workflow to prevent Docker Hub layer push failures (`invalid content range`).

---

## [2.0.3] - 2026-09-02

### Added / Changed
- **Zero-Touch Provisioning (ZTP) Client Auto-Start** ⚡: Added an automated `startup.startClientWorkload` toggle in the Custom Application Wizard (Step 3 & 4). When enabled on the central Leader, remote peer branches immediately start generating synthetic client traffic against configured datacenter servers upon syncing or booting without requiring any manual intervention.
- **Target Capability `custom_app`** 🏷️: Added official `custom_app` capability to Stigix node heartbeat advertisements, merged target synthesis, and Target cards, allowing automatic tagging of nodes capable of hosting and answering Custom TCP workloads.
- **Interactive On-Demand Target Connection Test** 📡: Added a quick diagnostic test action (`Activity` button) on all target cards in Settings, running real-time multi-protocol diagnostics (ICMP Ping RTT, HTTP Stigix Node detection & site info, and active service reachability) with instant visual badges and notifications.
- **Documentation & Website Portal Refresh** 🌐: Updated `stigix.io` FAQ and `CUSTOM_TCP_APPS.md` with Zero-Touch Auto-Start architecture, orchestration guidelines, and automated workflow recipes.

---

## [2.0.2] - 2026-09-02

### Added / Changed
- **Custom TCP Apps Smart Merge** 🔄: Pulling global provisioning bundles from the Leader now automatically preserves local peer targets, local application profiles, and instance identities configured on the peer node without overwriting them.
- **Global Provisioning Resilient Checksums** 🛡️: Implemented multi-algorithm backward-compatible checksum validation (modern sanitized, legacy sorted-key, and raw payload hashes) resolving sync checksum mismatches on legacy published revisions.
- **Navigation & Settings Refinement** 🧭: Renamed "IoT Simulation" to "IoT", repositioned "Custom Apps" directly after "Voice" in the main navigation bar, and ordered tabs in Settings (`Synthetic Probes` ➔ `Custom TCP Apps` ➔ `Failover`).
- **Workload & Server Behaviors Reference** 📚: Added comprehensive reference tables and deep-dive documentation for all 5 client traffic patterns and 8 server simulation behaviors in [`docs/CUSTOM_TCP_APPS.md`](./docs/CUSTOM_TCP_APPS.md).

---

## [2.0.1] - 2026-09-02

### Fixed
- **Onboarding & Install URLs** 🔗: Updated all remote peer onboarding commands and quickstart script references across the UI dashboard (`Settings.tsx`), CLI (`stigix-cli.py`), installer (`install.sh`), and website documentation to pull from the official `main` branch instead of `v2`.

---

## [2.0.0] - 2026-09-02 — Stigix V2 Official Release

### Summary of Major V2 Capabilities
* **Custom TCP Inter-Site Applications** 🔄: Multi-application East-West simulation engine, binary length-prefixed protocol, 8 server simulation modes, 5 client workload patterns with exponential backoff & jitter, live session inspectors, and rolling RTT percentiles ($p50/p95$).
* **Central Global Provisioning & Config Bundles** 🌐: Leader-to-peer distribution of 8 configuration bundles (Custom Apps, Applications, Probes, SLA Thresholds, Security Schedules, Voice, IoT, Prisma SASE Credentials) with fine-grained diff tracking, instant hot-reload, and CLI management.
* **Direct Controller Peer Onboarding** 🔗: Single-command Linux onboarding (`--controller <URL>`) bypassing third-party discovery, dynamic target synthesis on Leader nodes, and robust heartbeat resilience.
* **Physical Underlay & Multi-Router VyOS Chassis** 🖧: High-density chassis canvas component, direct 1:1 port cable wiring, anti-crossing spatial interface alignment, and floating link trace inspector drawer.
* **stigix-cli V2 Management Suite** 🎛️: Added interactive `tcp-app`, `provision`, and `controller` command suites with full tab completion.
* **Refreshed Global Showcase & FAQ Portal** 🌍: Modernized [stigix.io](https://stigix.io) with V2 architecture, enterprise use cases, onboarding quickstart, and comprehensive FAQ documentation.

---

## [v1.4.1-patch.43] - 2026-09-02
### Added / Changed
- **Stigix Custom TCP Inter-Site Applications** 🔄:
  - **Dual Server / Client Architecture**: Every Stigix instance can run multiple custom TCP application workloads simultaneously, acting both as a host TCP listener and an outbound client workload generator.
  - **4-Byte Length-Prefixed Streaming Protocol**: Binary `UInt32BE` length framing parsing frames reliably through stream fragmentation, buffer splitting, and concatenation.
  - **Server Chaos & Behavior Simulation**: Implemented 8 rich server simulation modes (`echo`, `acknowledge`, `fixed_delay`, `random_delay`, `looping_delay`, `drop_response`, `close_connection`, `error_response`).
  - **Client Workload Modes**: 5 workload generation modes (`persistent_request_reply`, `transactional`, `heartbeat`, `bulk_burst`, `continuous_stream`) with bounded exponential backoff & full jitter (1s–30s).
  - **Security & Access Control**: IPv4 CIDR allowlisting (`allowCidrs`), mandatory 5s handshake timeout (`CLIENT_HELLO` $\rightarrow$ `SERVER_HELLO`), and pre-shared token authentication.
  - **Dedicated "Custom Apps" Navigation View & Operational Control Center**: Real-time traffic overview cards, rolling RTT percentile metrics ($p50, p95, \text{min}, \text{avg}, \text{max}$), live incoming client sessions table (Declared Site ID vs Socket Remote IP), and outgoing workload monitor.
  - **4-Step Application Creation & Edition Wizard**: Interactive modal wizard covering Identity & Listener, Server Simulation, Client Workload & Peers, and Review with non-destructive live host port availability test.
  - **Central Global Provisioning Integration (8th Bundle `custom-tcp-apps`)** 🌐: Create and edit custom applications once on the Leader, publish changes with fine-grained diff tracking, and automatically distribute and hot-reload listeners and peer workloads across all connected branch nodes (`provision publish custom-tcp-apps`).
  - **Settings Configuration Tab**: Added Custom TCP Apps tab under Settings for full application profile lifecycle management (CRUD, duplicate, JSON export/import).
  - **stigix-cli Support (`tcp-app` / `custom-app` / `app`)**: Comprehensive CLI commands for `list`, `status`, `start-listener`, `stop-listener`, `start-client`, `stop-client`, `test`, `sessions`, and `reset-metrics`.
  - **Complete Technical Documentation**: Added [`docs/CUSTOM_TCP_APPS.md`](file:///Users/jsuzanne/Github/stigix/docs/CUSTOM_TCP_APPS.md).

## [v1.4.1-patch.42] - 2026-09-02
### Added / Changed
- **Underlay Topology & Multi-Router Physical Chassis** 🖧:
  - **`VyOSRouterNode` Component**: Multi-tier chassis layout on topology canvas with DC/Hub uplinks on top row, Branch/Spoke downlinks on bottom row, and management banner (hostname, management IP, live status, circuit count).
  - **Direct 1:1 Port Cable Wiring** 🔌: React Flow handles on individual port chips (`vyos-port:ethX`) connect directly to Prisma SD-WAN WAN circuits with animated amber edges.
  - **Anti-Cable-Crossing Spatial Routing** 📐: Interfaces sorted dynamically by connected site X-coordinates (left-to-right matching DC1, DC2, BR1, BR2, BR3) and link types (INET before MPLS) for straight, parallel cables.
  - **Full IP CIDR Visibility** 🏷️: Port chips show complete IP CIDR alongside interface name, status LED, site badge, and description.
  - **Interactive Floating Link Trace Drawer** 🔍: Side-by-side verification comparing Prisma ION circuit parameters, transit CIDR subnet, and VyOS next-hop IP with a one-click button to open the full diagnostics side panel.
  - **Theme Support** 🌓: Full light and dark mode styling across all chassis cards, port chips, and inspector drawers.
  - **Dynamic External Cloud Spacing** ☁️: Dynamic router width calculation ensures `cloud:EXTERNAL` is positioned safely without overlapping chassis elements.
- **stigix-cli Central Global Provisioning (`provision` / `provisioning` / `prov`)** 🌐:
  - `provision on / off / enable / disable`: Turn Global Provisioning pull mode on or off.
  - `provision status`: View Global Provisioning state and a table of all 7 configuration bundles (Applications, Probes, SLA, Security Policies, Voice, IoT, Prisma SASE) with published revisions, locally applied revisions, item counts, and pending diffs.
  - `provision publish [type|all]`: Publish local configurations to all registered peers with change summaries (`+added -removed ~modified`).
  - `provision rollback <type> <revision>`: Rollback a bundle to an earlier revision and redistribute.
  - `provision history` & `provision pending`: Audit trail of distributions and list of unpublished local changes.
- **stigix-cli Target Controller & Leader Registry (`controller` / `registry` / `leader`)** 🎛️:
  - `controller status`: View node role (👑 Hybrid Leader vs 🔗 Remote Peer), site name, detected IP, discovery mode, active Leader, and registered peer count.
  - `controller peers`: List all connected remote branch nodes with IP, capabilities, last heartbeat, and status.
  - `controller set-leader <ip|url>`: Point node to a central Leader with automatic HTTP handshake testing.
  - `controller autodiscover`: Revert to Cloudflare dynamic peer autodiscovery.
  - `controller test <url>`: Test connectivity and latency to a remote Leader.
  - `controller site-name [name]`: View or update local node site name in the registry.
  - `controller onboard-command`: Output ready-to-run curl one-liner to onboard remote Linux peer nodes.
- **stigix-cli Status Enhancement** 📊:
  - Integrated Controller role and Global Provisioning state directly into the `status` overview card.
  - Full tab auto-completion support for all new commands and sub-verbs.
- **Documentation Updates** 📖:
  - [`docs/UNDERLAY_TOPOLOGY.md`](file:///Users/jsuzanne/Github/stigix/docs/UNDERLAY_TOPOLOGY.md), [`docs/STIGIX_CLI.md`](file:///Users/jsuzanne/Github/stigix/docs/STIGIX_CLI.md), and [`README.md`](file:///Users/jsuzanne/Github/stigix/README.md) updated.

## [v1.4.1-patch.41] - 2026-08-05
### Added / Changed
- **Security.tsx** 🛡️ **Inline EICAR Verdict Badges**: Added `getEicarResult` helper and inline status badges (`✓ Blocked` / `⊗ Allowed` / `⚠ Unreachable`) directly inside each EICAR target card row and custom URL section.
- **Security.tsx** ⚡ Clicking the Play `▶` button on an individual EICAR target now immediately updates and displays its verdict badge in the widget (matching URL Filtering and DNS Security UI).

## [v1.4.1-patch.40] - 2026-07-30
### Added / Changed
- **ConnectivityPerformance.tsx** 🎨 Replaced Pause/Play action button with a **Pencil Edit** button (`<Pencil size={16} />`) on each probe row in the Digital Experience list.
- **ConnectivityPerformance.tsx** ✨ **In-place Probe Edit Modal**: Clicking the pencil icon opens a modal directly from the Digital Experience view to edit probe parameters (Name, Protocol, Target URL/IP, Timeout, Frequency, and Content Matching options).
- **ConnectivityPerformance.tsx** 💡 Clicking anywhere else on the probe row continues to open the telemetry details modal.

## [v1.4.1-patch.39] - 2026-07-30
### Added
- **ConnectivityPerformance.tsx** ✨ **Option A — Ghost pending probes**: probes added in Settings appear immediately in the Digital Experience list with a `⏳ PENDING` badge and a slow-spinning icon. They show `—` for Score/Latency/Reliability until the first result arrives, then automatically transition to a normal row.
- **server.ts** ✨ **Option B — Immediate first check**: after `POST /api/connectivity/custom`, newly added probes (not previously in the config) are checked immediately in a non-blocking `setImmediate` async loop. `lastRunMap` is pre-set to prevent double execution on the next 10s tick. First result should be available in ~5-10s after save.
- **ConnectivityPerformance.tsx** 🔧 Empty-state text updated to reflect type-aware default frequencies.

### Fixed / Cosmetic
- **ConnectivityPerformance.tsx** 🎨 Merged HTTP Code and Match columns into a single inline column.
  - Header: `HTTP Code` when no content_match, `HTTP · Match` when enabled.
  - Cell: `200 ✓ matched` / `200 ✗ text not found` on a **single line** using `flex items-center gap-1.5 flex-nowrap`.
  - Removed the separate Match column that caused horizontal overflow and cut-off text.
  - HTTP Code badge uses `shrink-0` to never compress; match text uses `whitespace-nowrap shrink-0`.
  - Header is now `whitespace-nowrap` so "HTTP · Match" never wraps to 2 lines.

## [v1.4.1-patch.37] - 2026-07-30
### Fixed
- **ConnectivityPerformance.tsx** 🐛 **Root cause fix**: `content_match` from probe config was never added to the `endpoint` object built by the `useMemo`. As a result `selectedEndpoint.content_match` was always `undefined`, making the banner, Match column and HTTP Code annotation invisible. Fixed by adding `content_match: config?.content_match` to the endpoint object. No new data fetching required — `endpointConfigs` already loaded full probe config including `content_match`.
- **Settings.tsx** 🐛 2 remaining `setNewProbe({ frequency: 60 })` occurrences corrected to `frequency: 300` (patch.36 only fixed the `useState` initial value but missed the reset-after-save and the "Add New" card click handlers).

## [v1.4.1-patch.36] - 2026-07-30
### Fixed / Changed
- **Settings.tsx** 🔧: Changed default probe frequency from 60s to **300s** (5 min) to match the realistic effective polling interval. Added "default 300" label hint in the form. Fallbacks in onChange also updated.
- **server.ts** ⚡: Reduced content_match body curl timeouts (`--max-time 5 → 3`, `--connect-timeout 5 → 3`, `getTimeoutCmd(8) → 4`, `--max-filesize 51200 → 10240`). Reduces per-probe content-match overhead from up to 13s to up to 7s, improving sequential queue throughput.
- **stigix-cli.py** 🔧: `probes add` now defaults to `frequency: 300`. Added `--freq` / `--frequency` flags. Confirmation message includes `--freq` value.

## [v1.4.1-patch.35] - 2026-07-30
### Fixed / Improved
- **Digital Experience / Content Match visibility** 🎨 `ConnectivityPerformance.tsx`: Added a prominent info banner below the probe modal header showing mode, expected text, case sensitivity, and last match result (✓/✗ + reason). Banner color: green when matched, red when failed, violet when waiting for first result.
- **Digital Experience / HTTP Code disambiguation** 🎨 `ConnectivityPerformance.tsx`: HTTP Code column now shows `match ok` / `match fail` annotation below the HTTP code when content matching is active — makes it unambiguous that `200 / match fail` means HTTP succeeded but content check failed (score forced to 0).
- **CLI / probes add** ✨ `stigix-cli.py`: Added interactive content_match prompts for HTTP/HTTPS probes: "Enable content matching?", mode (contains/not_contains), expected text, case sensitive. Stored in probe JSON.
- **CLI / probes list** 👁 `stigix-cli.py`: Added "Content Match" column showing mode + expected text (truncated) when content_match is enabled.
- **CLI / probes stats** 👁 `stigix-cli.py`: Added "Content Match" column with last result (✓ matched / ✗ reason / ? no data) per probe.
- **connectivity-logger.ts** 🔧: Added `content_match_enabled`, `content_match_mode`, `content_match_value`, `content_match_result`, `content_match_ok` to `ConnectivityResult` interface so these fields are properly persisted and returned in results history. This was the root cause of the Match column not appearing in Recent Captures.

## [v1.4.1-patch.34] - 2026-07-30
### Added
- **Digital Experience / Synthetic Probes** ✨ `server.ts` + `Settings.tsx` + `ConnectivityPerformance.tsx`: Added optional **HTTP/HTTPS content matching** feature. When enabled on a probe, a bounded body fetch (50 KB cap, 5 s timeout) verifies the response contains or does not contain a specified text string. Timing metrics (DNS/TCP/TLS/TTFB) are completely unaffected — the body fetch uses a separate curl call. Score is forced to 0 on match failure. New observability fields: `content_match_enabled`, `content_match_mode`, `content_match_value`, `content_match_result`, `content_match_ok`. Backward-compatible — probes without `content_match` block are unchanged. 🔍
- **Digital Experience UI** 🎨 Probe detail modal now shows a **✦ Content Match** badge next to the probe type badge when matching is active. Recent Captures table gains a **Match** column (✓/✗ + reason) for content-match probes.
- **FAQ** 📖 `site/faq.html`: Added Digital Experience content matching Q&A covering setup steps, modes, observability fields, backward compatibility, and typical use cases.
- **FAQ** 📖 `site/faq.html`: Added 3 new Digital Experience Q&As: dashboard panels overview (Global Experience / Score Trend / Flaky Probes), DNS/TCP/TLS/TTFB timing breakdown with SASE-specific interpretation tips, and Prisma SD-WAN probe auto-discovery.
- **FAQ** 📖 Fixed 3 UI label mismatches across Settings tabs: `Download Config → Export`, `Settings → Network → Settings → System Info → Network Interfaces`, `Add Target → Add Stigix Target`.

## [v1.4.1-patch.33] - 2026-07-29
### Fixed
- **CLI & Security API** 🐛 `stigix-cli.py` & `server.ts`: Fixed HTTP 400 error in `security eicar` CLI command. Updated `/api/security/threat-test` to accept both `endpoint` and `endpoints` parameters, and aligned CLI payload key. 🛡️

## [v1.4.1-patch.32] - 2026-07-29
### Fixed
- **web-dashboard** 🎨 `Security.tsx`: Fixed unselected EICAR row title color — changed from `text-text-primary` (white) to `text-text-secondary` (grayed) to match URL Filtering and DNS Security unselected row styling.

## [v1.4.1-patch.31] - 2026-07-29
### Fixed
- **web-dashboard** ✅ `Security.tsx`: Fixed EICAR checkbox appearance — replaced `CheckCircle` icon (rendered as a circle) with `Check` icon (`strokeWidth={3}`) to match the standard checkbox checkmark used in URL Filtering and DNS Security sections. Added `Check` to lucide-react imports.

## [v1.4.1-patch.30] - 2026-07-29
### Changed
- **web-dashboard** 🎨 `Security.tsx`: Redesigned EICAR section for visual consistency with URL Filtering and DNS Security sections — replaced red background (`bg-red-500/10`) with neutral `bg-card-secondary`, changed checkboxes from red to blue, removed red tint on selected row titles. Warning icon updated to amber (like other alert icons). Selection state now uses a subtle blue highlight matching the rest of the UI.

## [v1.4.1-patch.29] - 2026-07-29
### Fixed
- **web-dashboard** 🔧 `Security.tsx`: Fixed EICAR target row buttons not being visible — removed `opacity-0 group-hover:opacity-100` and made Copy 📋 and Play ▶ buttons always visible, consistent with the URL Filtering section. Also moved the status dot before the action buttons and added a per-row Copy button to copy the `curl` EICAR command for each target.

## [v1.4.1-patch.28] - 2026-07-29
### Added
- **web-dashboard** ▶️ `Security.tsx`: Added an individual **play button** on each EICAR target row (Stigix Cloud Worker and dynamic targets). The button appears on hover and launches the EICAR test for that single target without affecting the multi-target selection. A spinner replaces the play icon while the test is running, and all other play buttons are disabled during a run to prevent concurrent tests.

## [v1.4.1-patch.27] - 2026-07-28
### Fixed
- **web-dashboard** 🛡️ Awaited asynchronous `addTestResult` calls in security test loops and endpoints (URL, DNS, and Threat tests) to resolve a race condition that caused `generateRunScore` to calculate scores before the results were fully saved. This fixes the "NO DNS DATA" display issue.

## [v1.4.1-patch.26] - 2026-07-08
### Changed
- **web-dashboard** 🖱️ `Speedtest.tsx`: Made each row in the Bandwidth Test History table fully clickable to open the Test Details modal — `onClick` moved to the `<tr>` element with `cursor-pointer`. The `ExternalLink` icon column is now a visual indicator (passive `div`) that highlights on row hover, reinforcing the clickable affordance without requiring a precise click on the button.

## [v1.4.1-patch.25] - 2026-07-08
### Changed
- **web-dashboard** 🎨 `Speedtest.tsx`: Redesigned Test Details modal for a more compact, information-dense layout. Reduced modal width (`max-w-2xl` → `max-w-lg`), replaced isolated large-text cards with a compact 3×2 inline param grid (Protocol / Duration / Streams / DSCP / Src Port / Jitter|Congestion), refactored Data Transfer and Loss Analysis sections into smaller `text-sm` column grids with section headers and dividers. Integrated close button directly into the header bar instead of absolute positioning. Removed verbose `text-3xl font-black` values that were visually overscaled relative to the modal content.

### Documentation
- **docs** 📖 `docs/VYOS_CONTROL.md`: Added `🔍 Troubleshooting VyOS HTTP-API` section documenting the `service https api unavailable at this proxy address` error — context, symptoms, probable cause (unstable internal state after uptime or partial config change), 5-step resolution (verify config → clean API keys → `sudo systemctl restart vyos-http-api.service` → check logs → retry from Stigix), and lab best practices.

## [v1.4.1-patch.24] - 2026-06-16
### Fixed
- **web-dashboard** 🎨: Added `whitespace-nowrap` class to the Time column in the probe captures table inside Connectivity Performance view to prevent dates/times from wrapping to two lines.

## [v1.4.1-patch.23] - 2026-06-16
### Changed
- **web-dashboard** 🚀: Updated the "Target / Params" column in the Speedtest history table to display additional test parameters (bitrate, duration, parallel streams, and client source port) if set.

## [v1.4.1-patch.22] - 2026-06-16
### Fixed
- **MCP / VyOS** 🤖: Fixed Claude picking wrong Stigix node as VyOS controller. Removed hardcoded `Raspi4-Ubuntu` example from `list_vyos_routers` docstring that caused Claude to default to that node. Removed misleading `BR1-Ubuntu` example from `list_vyos_scenarios`. Added a `CONTROLLER DISCOVERY` section to `get_vyos_interfaces` explaining the central-controller topology (one Stigix node manages the underlay VyOS router with all-branch WAN interfaces) and the step-by-step discovery workflow Claude must follow before acting.
- **MCP / VyOS** 🤖: Updated correct workflow in `get_vyos_interfaces` to require controller identification before calling the tool, with clear precedence rules (user-stated > session-established > auto-discover via `list_vyos_routers` on candidates > ask user).

### Added
- **Testing** 🧪: New targeted test plan `mcp-server/Exemple/VyOS_Controller_Discovery_Test.md` with 10 specific test cases validating the VyOS controller discovery fix and regression coverage.

## [v1.4.1-patch.21] - 2026-06-15
### Changed
- **web-dashboard** 🎨: Made the "Distribution Overview" panel collapsible in the Traffic Distribution tab of Settings to save vertical space.
- **web-dashboard** 🎨: Removed the "Probe Icons Legend" widget from the Probes tab in Settings to declutter the dashboard.

## [v1.4.1-patch.20] - 2026-06-15
### Refactored
- **web-dashboard** 🎨: Simplified the Connectivity Performance UI by removing "Show Deleted" and "Show Inactive" filters.
- **web-dashboard** 🔄: Moved the "Sync Prisma SD-WAN" trigger from Connectivity Performance view to the Probes tab in Settings next to EXPORT and IMPORT.

## [v1.4.1-patch.19] - 2026-06-15
### Changed
- **web-dashboard** 🌐: Improved Public IP detection in the top Network Status bar by prioritizing the Cloudflare Stigix Target worker (`egress-info` probe) for better reliability and zero rate-limiting.
- **web-dashboard** 🌐: Implemented a robust fallback to `ipapi.co` when Cloudflare is unconfigured, unreachable, or missing authentication credentials.

## [v1.4.1-patch.18] - 2026-06-15
### Added
- **web-dashboard** ✨: Added a new "Registry Role Override" UI in the Target Controller Dashboard to force a node's discovery role without needing to restart containers or edit `.env`.
### Documentation
- **docs** 📖 `HYBRID_REGISTRY.md`: Updated step-by-step implementation guide to reflect the new UI-driven approach for configuring registry roles.

## [v1.4.1-patch.17] - 2026-06-15
### Changed
- **web-dashboard** 🎨: Added a top margin to the Score Trend chart section in the modal for better visual spacing.

## [v1.4.1-patch.16] - 2026-06-15
### Changed
- **web-dashboard** 🎨: Updated Prisma SASE Integration settings to reflect SD-WAN capabilities and removed the Global Security Context block.

## [v1.4.1-patch.15] - 2026-06-14
### Changed
- **web-dashboard** 🎨: Renamed the PRISMA filter label to PRISMA SDWAN in the Connectivity Performance view.

## [v1.4.1-patch.14] - 2026-06-14
### Changed
- **web-dashboard** 🎨: Standardized top row dashboard headers to be visually aligned and identical in styling.

## [v1.4.1-patch.13] - 2026-06-14
### Changed
- **web-dashboard** 🎨: Unified Global Experience, Score Trend, and Flaky Probes into a single cohesive UI top panel to improve dashboard aesthetics.

## [v1.4.1-patch.12] - 2026-06-14
### Changed
- **web-dashboard** 🎨: Adjusted Connectivity Performance layout by increasing chart height, replacing "Endpoint" terminologies with "Probe", and updating modal component titles. Removed discovery parameters view from Prisma SD-WAN probes.

## [v1.4.1-patch.11] - 2026-06-14
### Changed
- **web-dashboard** 🎨: Compacted the Connectivity Performance layout: merged Global Score and Trend into a single card, removed HTTP coverage widget, moved Flaky endpoints to the right, and placed Performance Trends in a single line.

## [v1.4.1-patch.10] - 2026-06-14
### Changed
- **web-dashboard** 🎨: Replaced visual occurrences of `CLOUD` with `STIGIX CLOUD` and `Stigix Cloud Target` with `Stigix Cloud` in the Connectivity Performance and Settings views.

## [v1.4.1-patch.9] - 2026-06-14
### Security
- **server.ts** 🔒 Added `authenticateToken` middleware to 8 previously unauthenticated API routes (proactive fix following responsible disclosure report):
  - `GET /api/config/cloud` — exposed masterKey and registry baseUrl
  - `POST /api/traffic/start` and `POST /api/traffic/stop` — traffic control without auth
  - `GET /api/config/applications/export` and `POST /api/config/applications/import` — config read/write
  - `GET /api/config/interfaces` and `POST /api/config/interfaces` — network interface config
  - `GET /api/logs` — raw traffic log access
  - No functional impact: CLI (`stigix-cli.py`) and MCP server (`agent_client.py`) already send JWT Bearer tokens on all requests.

## [v1.4.1-patch.8] - 2026-06-12
### Changed
- **web-dashboard** 🧹 `Settings.tsx` Prisma SASE API tab: Removed the "Region" select dropdown from the UI. Default value `'americas'` is preserved in the saved JSON; backend falls back to PRD (Americas) when absent.

## [v1.4.1-patch.7] - 2026-06-12
### Changed
- **web-dashboard** 🧹 `Settings.tsx` Prisma SASE API tab: (1) Removed the standalone "Service Status" block — toggle now integrated inline in the section header (smaller, less intrusive); (2) Removed the "Auto-Enrich" dropdown (unused by backend); (3) Removed the "Sync from System" button from the UI (API endpoint preserved server-side).

## [v1.4.1-patch.6] - 2026-06-12
### Changed
- **web-dashboard** ✨ `App.tsx`: Traffic Control panel visual polish — (1) pill groups (Speed + Density) now centered horizontally (`justify-center`); (2) active pill has a subtle glow ring (blue for speed, purple for density); (3) Stop Traffic button shows an animated pulsing ring when traffic is running; (4) delay label uses ms for sub-second values (e.g. "100ms" instead of "0.1s").

## [v1.4.1-patch.5] - 2026-06-12
### Changed
- **web-dashboard** 🎛️ `App.tsx`: Replaced the two range sliders (Traffic Speed + Traffic Density) in the Traffic Control panel with compact pill button groups. Speed: Turbo (0.1s) / Fast (0.5s) / Normal (2s) / Slow (10s). Density: 1 / 2 / 3 / 5 / 10 clients. Active selection highlighted in blue (Speed) and purple (Density). Removes all slider chrome, side emojis, and redundant labels. Sub-text still shows current raw values (e.g. "0.5s delay", "x3 parallel").

## [v1.4.1-patch.4] - 2026-06-11
### Changed
- **web-dashboard** ⚙️ `Settings.tsx`: Renamed tab/menu label "Targets" to "Stigix Targets".

## [v1.4.1-patch.3] - 2026-06-05
### Added
- **web-dashboard** 🕸️ `Voice.tsx`: QoS Spider Chart modal on the Per-Target QoS Statistics table. Clicking any site row opens a centered modal with a recharts RadarChart showing 4 normalized axes (Loss, RTT, MOS, Jitter, each scored 0–100). Radar color matches quality level (blue=excellent, orange=fair, red=poor). Raw metric values displayed below the chart in a 4-column card grid. Click outside or press × to dismiss. Table unchanged.

## [v1.4.1-patch.2] - 2026-06-05
### Changed
- **web-dashboard** 🎨 `ConnectivityPerformance.tsx`: Visual polish on B2-inline probe table. Sub-stats (avg/min/max) now use `text-text-secondary` at `opacity-70` for better contrast in both light and dark mode. Latency values no longer show decimals (`1319ms` instead of `1319.0ms` — values are already integer-rounded in the memo). DonutRing stroke thinned from `4` to `2.5` and size increased from `28px` to `32px` for a more elegant ring appearance.

## [v1.4.1-patch.1] - 2026-06-05
### Changed
- **web-dashboard** ✨ `ConnectivityPerformance.tsx`: Redesigned DEM probe table columns (Score, Latency, Reliability) with the B2-inline visual treatment. Score and Latency columns now each feature an inline SVG sparkline (showing recent trend) alongside a colored pill badge (current value), plus whisper-quiet AVG·MIN·MAX sub-stats on the same row. Reliability replaced by a compact 28px SVG donut ring. Row height unchanged vs previous version. No new dependencies — sparkline and donut are pure inline SVG components. Added `minLatency` and `scoreHistory`/`latencyHistory` arrays to the endpoint aggregation memo.

## [v1.4.1] - 2026-06-05
### Changed
- **Release** 🚀 Promoted `v1.4.0-patch.156` to stable release `v1.4.1`. Triggers multi-platform Docker image build (AMD64 + ARM64) for Raspberry Pi compatibility. Includes all fixes and improvements from the `v1.4.0` patch series.

## [v1.4.0-patch.156] - 2026-06-05
### Fixed
- **web-dashboard** 🐛 `Security.tsx`: Fixed visibility of schedule toggle switches in light mode by using `bg-card-hover` instead of `bg-card` when disabled. This ensures the toggle track has proper contrast against the light container background, preventing the switch and its knob from blending in and appearing invisible. 🎨

## [v1.4.0-patch.155] - 2026-06-05
### Fixed
- **web-dashboard** 🐛 `server.ts`: Regression fix — restored missing `iface` and `ifaceFlag` variable declarations in the HTTP/HTTPS probe block (accidentally dropped in v1.4.0-patch.154 when adding retry logic). Without these, the curl command contained an undefined `${ifaceFlag}` template literal causing the HTTP/HTTPS probes to fail on non-default network interfaces.

## [v1.4.0-patch.154] - 2026-06-05
### Added
- **web-dashboard** 🌐 `server.ts` & `target-manager.ts`: Implemented dynamic retry delays and command execution timeouts for all DEM probes (HTTP, HTTPS, PING, TCP, DNS, UDP, CLOUD). Timeout wrapper limits now scale with configured endpoint timeouts, and retry delays adjust automatically (e.g. from 1s up to 5s for 60s timeouts). Also added native curl retries to HTTP/HTTPS probes. ⏱️
- **documentation** 📚 `docs/DIGITAL_EXPERIENCE_TESTING.md`: Renamed `docs/CONNECTIVITY_ENDPOINTS.md` to `docs/DIGITAL_EXPERIENCE_TESTING.md`, updated all internal links (including in `README.md`), and added a comprehensive parameters table detailing default polling frequencies, timeouts, retries, and dynamic retry delay logic. 📖

## [v1.4.0-patch.153] - 2026-06-05
### Added
- **web-dashboard** 🌐 `Vyos.tsx`: Added VyOS interface descriptions to the interface names inside both the History table logs (grouped/flat) and the Sequence list table. Also adjusted the CSS grid column width of the sequence list interface column from `90px` to `120px` to prevent text truncation. 🏷️

## [v1.4.0-patch.152] - 2026-06-05
### Fixed
- **ci/cd** ⚙️ `.github/workflows/build-stigix-allinone.yml`: Upgraded `docker/build-push-action` from `v5` to `v6` to resolve Docker buildx layer blob exporting errors (`error writing layer blob: not_found`) when writing to the GitHub Actions cache. 🔄

## [v1.4.0-patch.151] - 2026-06-04
### Changed
- **web-dashboard** 🌐 `Vyos.tsx`: Replaced fixed column width table layout (`table-fixed`) with an auto-adjusting table layout (`table-auto`) and appropriate `min-w-` classes. Added horizontal scrolling (`overflow-x-auto`) to the container. This fixes overlapping parameter and result values, allowing columns to adjust automatically to content. 📐
- **web-dashboard** 🌐 `Vyos.tsx`: Fixed colSpan of the empty history message from `5` to `6` to correctly span all columns. 🛠️

## [v1.4.0-patch.150] - 2026-06-04
### Added
- **web-dashboard** 🔁 `server.ts`: Added retry resilience to all DEM probe types (HTTP, HTTPS, PING, TCP, DNS, UDP). A new `retryProbe()` helper retries failed probes up to 2 times (3 total attempts) with a 1-second delay. Score is reduced by 20 points per retry used to distinguish transient micro-failures from true outages. 🛡️
- **web-dashboard** 🔁 `target-manager.ts`: Added native curl retries (`--retry 2 --retry-delay 1 --connect-timeout 5`) to CLOUD probe execution. Uses `-f -sS` flags to capture retry counts from stderr and apply the same scoring penalty logic. 🌐

## [v1.4.0-patch.149] - 2026-06-03

### Changed
- **web-dashboard** 🌐 `Vyos.tsx`: Increased the Sequence column width in the VyOS History table by an additional 20% (now `360px`) to prevent truncation of descriptive sequence names. 📐

## [v1.4.0-patch.148] - 2026-06-03
### Changed
- **web-dashboard** 🌐 `Vyos.tsx`: Replaced relative "Today" and "Yesterday" date labels with standardized `DD/MM` format in History table. ⏱️
- **web-dashboard** 🌐 `Vyos.tsx`: Increased horizontal width of the Sequence column in the History table to reduce truncation of long sequence names. 📐

## [v1.4.0-patch.147] - 2026-06-03
### Added
- **web-dashboard** 🌐 `server.ts`: Write a trace of VyOS RAZ (cleanup) events to `vyos-history.jsonl` so they are fully traceable. 🧹
- **web-dashboard** 🌐 `Vyos.tsx`: Redesigned History table to fit single-line entries. Split action column into distinct Command and Parameter columns, added relative time format with full timestamp tooltips, and truncated long sequence names. ⏱️

### Fixed
- **web-dashboard** 🌐 `vyos-scheduler.ts`: Fixed `pauseSequence` to actually clear/cancel active timers (instead of just deleting references), and `resumeSequence` to restart timers cleanly. ⏱️

## [v1.4.0-patch.146] - 2026-06-03
### Fixed
- **web-dashboard** 🌐 `server.ts` & `target-manager.ts`: Pass configured timeout (`endpoint.timeout`) to CLOUD target probes instead of using the hardcoded 15-second timeout. ⏱️

## [v1.4.0-patch.145] - 2026-06-01
### Added
- **stigix-cli** 🚦 `Scripts/stigix-cli.py`: Added the `SD-WAN FLOWS` section and `flows query` command to the main help / description screen.

## [v1.4.0-patch.144] - 2026-06-01
### Fixed
- **stigix-cli** 🚦 `Scripts/stigix-cli.py`: Increased the API request timeout for `flows query` to 60 seconds (up from default 10 seconds) to accommodate slow queries when calling Prisma SD-WAN Flow Browser APIs.

## [v1.4.0-patch.143] - 2026-06-01
### Added
- **stigix-cli** 🚦 `Scripts/stigix-cli.py`: Added interactive prompting to `flows query` when run without parameters. Features auto-detection of local site name and local IP as defaults, optional port prompts, and prints the equivalent full CLI command at the end for easy copy-paste.

## [v1.4.0-patch.142] - 2026-06-01
### Added
- **web-dashboard** 🌐 `server.ts`: Added `/api/prisma/flows` POST API endpoint to run `getflow.py` and query flow browser records dynamically using stored Prisma credentials.
- **stigix-cli** 🚦 `Scripts/stigix-cli.py`: Integrated `flows query` command with formatted table reporting total bytes, packets, path IDs, and friendly timestamps.
- **mcp-server** 🤖 Exposed `get_prisma_flows` MCP tool to allow querying Prisma Flow Browser via Claude.

## [v1.4.0-patch.141] - 2026-06-01
### Added
- **getflow** 🆕 `/app/engines/getflow.py` and `Scripts/getflow.py`: Added support for `--tcp-src-port` and `--tcp-dst-port` parameters to allow filtering flow queries by TCP ports (maps protocol automatically to 6).

## [v1.4.0-patch.140] - 2026-06-01
### Added
- **getflow** 🆕 `/app/engines/getflow.py` and `Scripts/getflow.py`: Added support for `--udp-dst-port` parameter to allow filtering flow browser queries by UDP destination port.

## [v1.4.0-patch.139] - 2026-06-01
### Fixed
- **getflow** 🐛 `/app/engines/getflow.py` and `Scripts/getflow.py`: Fixed silent authentication failures. Raised ValueError if `sdk.interactive.login_secret` returns `False` to prevent execution from proceeding with uninitialized token objects and crashing on missing `'jwt_expires_at'` attribute.

## [v1.4.0-patch.138] - 2026-06-01
### Added
- **docs** 📖 `docs/GETFLOW_ENGINE.md`: Added comprehensive user documentation for the `getflow.py` integration engine (roles in Stigix, command-line arguments, standalone usage examples, and troubleshooting).
- **web-dashboard** 🔍 `Settings.tsx`: Added an interactive search probe input field in the Synthetic Probes tab to filter custom probes by name or target with case-insensitive pattern matching.

## [v1.4.0-patch.137] - 2026-05-31
### Fixed
- **mcp-server** 🏷️ `orchestrator.py`: Implemented a centralized exception helper `_handle_exception` and updated `get_node_status`, `get_traffic_stats`, and `get_traffic_logs` to ensure all remote agent connection failures consistently output descriptive exception details instead of returning empty error strings.

## [v1.4.0-patch.136] - 2026-05-31
### Fixed
- **mcp-server** 🏷️ `orchestrator.py`: Prevent blank error responses when remote nodes are unreachable during DEM summary or details requests. Added a fallback to type-specific error details (e.g. `Connection failed: ConnectError`) when the exception's string representation is empty.

## [v1.4.0-patch.135] - 2026-05-31
### Fixed
- **mcp-server** 🔄 `bridge.py`: Added robust background reconnection and self-healing logic to the Claude local Python bridge. The bridge now keeps the STDIO session with Claude Desktop alive during remote node reboots, automatically trying to re-establish the remote SSE connection on subsequent requests instead of crashing the bridge process.

## [v1.4.0-patch.134] - 2026-05-31
### Fixed
- **mcp-server** 🐛 `orchestrator.py`: Fixed `get_dem_summary` and `get_probe_performance` returning empty stats. Updated their backend targets to query the independent `/api/connectivity/stats` endpoint instead of `/api/admin/system/dashboard-data` (where DEM data was previously removed to optimize performance).

## [v1.4.0-patch.133] - 2026-05-31
### Fixed
- **web-dashboard** 🐛 `server.ts`: Fixed HTTP 500 error in the `/api/traffic/settings` endpoint (called by `set_traffic_rate` MCP tool). Refactored internal route aliasing to use a shared helper function instead of `app._router.handle`, preventing TypeError crashes in token authentication middleware.

## [v1.4.0-patch.132] - 2026-05-31
### Fixed
- **mcp-server** 🏷️ `orchestrator.py`: Convergence tests launched via MCP now auto-derive a label from the target's registry name (`meta.site_name`) when the caller does not provide one — eliminates the "Unknown" label in the Failover dashboard history and live view.

## [v1.4.0-patch.131] - 2026-05-31
### Documentation
- **docs** 📖 `docs/MCP_SERVER.md`: Enriched MCP server documentation with comprehensive usage examples covering all major tool categories (node status, convergence, security, VyOS chaos, DEM probes).

## [v1.4.0-patch.130] - 2026-05-31
### Changed
- **mcp-server** 📄 `Exemple/MCP_Claude_Desktop_Test_BR8.md`: Translated MCP test plan to English, added Table of Contents, enforced stigix-lang skill for repo-facing content.

## [v1.4.0-patch.129] - 2026-05-31
### Added
- **mcp-server** 🔁 `clone_node_config` MCP tool: copies traffic app config, DEM probes, and fabric targets from one Stigix node to another in one command. Useful for bootstrapping new branches from a reference site.

## [v1.4.0-patch.128] - 2026-05-31
### Fixed
- **mcp-server** 🐛 `run_test` silent failure: when the backend returned a non-2xx response, the orchestrator swallowed the error and returned an empty result. Now raises and surfaces the HTTP error to Claude.
- **docs** 📋 Updated MCP test plan with corrected `run_test` parameter examples.

## [v1.4.0-patch.127] - 2026-05-31
### Fixed
- **web-dashboard** 🔴 `Failover.tsx`: Live active test card and history table now correctly handle tests launched from a remote MCP source agent (target IP lookup against local endpoint list). Badge and label display improvements.
- **mcp-server** 🏷️ `orchestrator.py`: EICAR MCP badge (`mcp_source: "mcp"`) correctly propagated through the convergence result payload.

## [v1.4.0-patch.126] - 2026-05-31
### Fixed
- **mcp-server** 🎯 `orchestrator.py` EICAR target resolution: now mirrors `Security.tsx` logic exactly — resolves cloud EICAR URL from `/api/security/cloud-eicar-url` and uses fabric target IPs from the registry for physical targets.

## [v1.4.0-patch.125] - 2026-05-31
### Fixed
- **mcp-server** 🏷️ `orchestrator.py`: EICAR targets are now mapped to fabric target names (e.g. `DC1-Ubuntu`) instead of raw IPs when displaying test labels in the Security dashboard.

## [v1.4.0-patch.124] - 2026-05-30
### Fixed
- **mcp-server** 🔴 `server.py`: `get_security_test_options` était entièrement statique (5 URLs Palo Alto hardcodées). Remplacé par un appel dynamique à `get_security_profile_dynamic` — retourne maintenant les vraies catégories configurées sur le node (toutes les catégories URL + tous les domaines DNS du profil Stigix). Requiert maintenant `agent_id` en paramètre.
- **mcp-server** 🔴 `orchestrator.py`: `get_security_profile_dynamic` avait un mapping de clés incorrect (`dns`/`url` au lieu de `dns_security.items`/`url_filtering.items`). Les listes retournées étaient vides — corrigé pour lire la vraie structure de l'API.
- **mcp-server** 🔴 `orchestrator.py`: Pour `probe_type=threat`, retourne maintenant l'URL cloud réelle depuis `/api/security/cloud-eicar-url` au lieu d'une liste vide.
- **mcp-server** 🔵 `orchestrator.py`: `mcp_source: "mcp"` maintenant inclus dans le payload envoyé au serveur (url-test et dns-test) — stocké dans le JSONL, permet l'affichage du badge MCP dans Security.tsx.
- **web-dashboard** 🔵 `server.ts`: `url-test` et `dns-test` lisent `mcp_source` depuis le body et l'incluent dans tous les objets result stockés (succès, erreur curl, DNS error).

## [v1.4.0-patch.123] - 2026-05-30
### Fixed
- **mcp-server** 🏷️ `orchestrator.py`: Tous les tests via MCP utilisent désormais un **nom identique au format UI** (ex: `EICAR Test (https://...)`, `Phishing`, `DNS C2 Infiltration`) — plus de suffixe `(MCP)` dans le nom.
- **mcp-server** 🏷️ `orchestrator.py`: Pour les scénarios EICAR Cloud (STIGIX-*), l'URL réelle est résolue via `/api/security/cloud-eicar-url` et affichée dans le nom (`EICAR Test (https://...)`).
- **mcp-server** 🔵 `orchestrator.py`: Ajout de `mcp_source: "mcp"` dans le résultat pour permettre la détection MCP côté UI.
- **web-dashboard** 🔵 `Security.tsx`: Ajout d'un badge violet `MCP` dans la colonne nom pour les tests déclenchés via MCP — distinct et non intégré au nom du test.
- **web-dashboard** `test-logger.ts`: Ajout des champs `mcp_source` et `mcp_target` dans l'interface `TestResult.details`.

## [v1.4.0-patch.122] - 2026-05-31
### Fixed
- **mcp-server** 🐛 `registry.py`: Fixed JWT_SECRET default mismatch — MCP was signing tokens with `"stigix-default-secret-2026"` while Stigix nodes use `"your-secure-secret-here"` (docker-compose default). This caused `403 Forbidden` on all remote nodes (e.g. BR5) when `JWT_SECRET` env var was not explicitly set. Defaults now aligned. Added a startup warning log when the insecure default is in use.
- **mcp-server** 🔍 `registry.py`: Improved `get_endpoint()` with 4-pass fuzzy matching. Natural language node references like `"BR5"` now resolve to `"ubuntubr5"`, `"BR8"` to `"BR8-Ubuntu"`, etc. — without requiring Claude to call `list_endpoints()` first. Match priority: exact → case-insensitive exact → partial substring → reverse partial.
- **mcp-server** 🔖 `orchestrator.py`: MCP security probes now resolve the **friendly category/test name** from the security profile (e.g., `Phishing (MCP)` au lieu de l'URL brute). Ajout des helpers `_get_url_category_name` et `_get_dns_test_name`.
- **mcp-server** 🔖 `orchestrator.py`: Les tests EICAR via MCP sont désormais labellisés `EICAR Test (MCP)` au lieu de `EICAR Test (Cloud: STIGIX-EICAR-01)`.
- **mcp-server** 🔢 `orchestrator.py`: Le `test_id` séquentiel est maintenant exposé dans la réponse MCP (`data["test_id"]`) pour permettre à Claude de référencer le numéro exact du test.
- **web-dashboard** 🔄 `Security.tsx`: L'auto-refresh inclut désormais `fetchResults()` dans le poll de 30s — les tests lancés via MCP ou planifiés apparaissent automatiquement.
- **web-dashboard** 🏷️ `server.ts`: L'endpoint `threat-test` accepte un champ `testName` optionnel pour stocker un label lisible sur les tests EICAR MCP.


## [v1.4.0-patch.121] - 2026-05-30
### Added
- **web-dashboard** 📈 Enhanced the "Global Experience Over Time" chart:
  - Enabled data point dots for better visibility of individual samples, particularly on the 6H and 24H intervals.
  - Added visual threshold regions and dotted reference lines for Warning (80) and Critical (50) status.
  - Added dynamic indicators to display the Min and Max scores achieved in the current view.

## [v1.4.0-patch.120] - 2026-05-30
### Removed
- **Repository cleanup** 🧹 Removed 15 files that were no longer needed:
  - `engines/rtp_enhanced.py`, `engines/srt_orchestrator.py`, `engines/srt_responder.py` — no references in codebase (SRT feature inactive, rtp_enhanced superseded)
  - `engines/rtp.py.scapy_backup` — manual backup, no longer needed
  - `web-dashboard/Dockerfile`, `build-and-push.sh` — old multi-container build system, replaced by `stigix-all-in-one/Dockerfile`
  - `test_probe.js`, `test_resolve.py`, `scratch/tag_tracer.py` — ad-hoc dev scripts
  - `web-dashboard/.txt`, `web-dashboard/test-route.js`, `stigix-registry/test/x` — test artifacts
  - `engines/.echo_server.py.swp`, `engines/.!35649!.echo_server.py.swp` — vim swap files (should never have been committed)
  - `sample config/.DS_Store` — macOS metadata file
- **`.gitignore`** 🛡️ Added `*.swp`, `*.swo`, `*/.DS_Store` patterns to prevent future accidental commits of swap and macOS metadata files.
- **Rollback**: Any deleted file can be restored with `git checkout v1.4.0-patch.119 -- <path>`.

## [v1.4.0-patch.119] - 2026-05-30
### Fixed
- **mcp-server** ⚡ `setup-bridge.sh`: Upgraded Python detection to dynamically search for Python 3.10+ executables (e.g. `python3.11` installed via Homebrew) even if the default system `python3` command refers to an older version (like Apple's 3.9.6).

## [v1.4.0-patch.118] - 2026-05-30
### Fixed
- **mcp-server** 🐛 `setup-bridge.sh`: Added Python 3.10+ version check and detailed installation instructions to prevent installation failures due to older Python versions (like Python 3.9).
- **docs** 📖 `docs/MCP_SERVER.md`: Updated documentation to specify Python 3.10+ requirement for Option B (Python Bridge Method).

## [v1.4.0-patch.117] - 2026-05-30
### Fixed
- **web-dashboard** 🐛 `Vyos.tsx`: Fixed React compilation build error by nesting the RAZ confirmation modal correctly inside the `Vyos` component scope.

## [v1.4.0-patch.116] - 2026-05-30
### Added
- **web-dashboard** 🎨 `Vyos.tsx`: Added an 👁️ Eye button (state panel per router card) and a 🧹 Eraser button (RAZ modal).
- **web-dashboard** 🌐 `POST /api/vyos/routers/:id/reset`: Added authenticated endpoint for router state reset.

## [v1.4.0-patch.115] - 2026-05-30
### Added
- **vyos** 🆕 `op_get_state()` in `vyos_sdwan_ctl.py`: new read-only function and `get-state` CLI subcommand. Single `api_retrieve()` call returns full router state: per-interface `admin_state` (up/down), `qos_active` params (delay_ms, loss_pct, rate, corruption), and all blackhole IP blocks (tag-999). Auto-detects VyOS 1.4 (`traffic-policy/`) and 1.5 (`qos/`) policy namespaces. Zero regression risk — no existing function modified.
- **web-dashboard** 🔌 `VyosManager.getState(routerId)`: new method spawning `vyos_sdwan_ctl.py get-state`. Pattern mirrors existing `getBlocks()`.
- **web-dashboard** 🌐 `GET /api/vyos/routers/:id/state`: new authenticated route returning live VyOS router state from HTTP API.
- **mcp-server** 🤖 `get_vyos_router_state` MCP tool: live state audit — Claude displays 🟢/🔴 per interface, QoS params, IP blocks. Use on *"What is the current VyOS state?"*.
- **mcp-server** ⚡ `vyos_bulk_reset` MCP tool: scope-based bulk reset (`all-qos`, `all-blocks`, `unshut-all`, `full-reset`). Queries state first, presents plan, waits for confirmation, then executes via existing `vyos_execute_adhoc` calls.
- **mcp-server** 🔗 `orchestrator.get_vyos_state(agent_id, router_id)`: calls `GET /api/vyos/routers/{id}/state` on the Stigix agent.

## [v1.4.0-patch.114] - 2026-05-30
### Added
- **mcp-server** 🟢 `get_vyos_interfaces` now includes `status: 'up'|'down'|'unknown'` for each interface in the MCP response. Data was already stored in `vyos-config.json` (set by `vyos_sdwan_ctl.py get-info` from the `disable` flag) — just not forwarded to Claude.
- **web-dashboard** 🔧 `VyosRouterInterface` TypeScript type: added `status?: 'up' | 'down' | 'unknown'` field.
- **mcp-server** 📝 `get_vyos_interfaces` docstring: updated disambiguation workflow to display 🟢/🔴 per interface and warn before acting on a `down` interface.

## [v1.4.0-patch.113] - 2026-05-30
### Fixed
- **web-dashboard** 🎨 `Vyos.tsx` History table — **Time column**: date now stacked under time (`flex-col`) instead of inline, eliminating overlap with the Sequence column.
- **web-dashboard** 🎨 `Vyos.tsx` History table — **Sequence column**: when `sequence_name` is `"Unknown"`, falls back to displaying `sequence_id` in muted monospace instead of the confusing "Unknown" label.
- **mcp-server** ⏱️ `orchestrator.py vyos_execute_adhoc`: added `asyncio.sleep(0.4)` after running the adhoc sequence and before fetching history. Prevents race condition where the temp sequence was deleted before the server finished writing the history entry with the correct `sequence_name` → caused "Unknown" in history.
### Documentation
- **docs** 📖 `VYOS_CONTROL.md`: added "MCP Session — Validated Behaviors (30/05/2026)" section with full topology diagram, confirmed interaction table (9 scenarios), key behaviors, and prompt best practices.

## [v1.4.0-patch.112] - 2026-05-30
### Fixed
- **mcp-server** 🧭 `get_vyos_interfaces` docstring: added **CRITICAL SITE NAME RESOLUTION** rule — Claude must never claim a VyOS node is missing if a site name like `"BR1"` or `"DC1"` matches an interface description. Must always scan descriptions first before concluding a node doesn't exist.
### Added
- **mcp-server** 📋 `mcp-server/Exemple/MCP_VyOS_Test_Exhaustif.md`: comprehensive test guide mapping site names (BR1/BR2/DC1) to physical router interfaces (`vyosrouter eth1`, `vyoslandc1`) with full test scenarios and cleanup steps.

## [v1.4.0-patch.111] - 2026-05-30
### Fixed
- **mcp-server** 🔀 `orchestrator.py`: unified `set-impairment` → `set-qos` command mapping. `set-impairment` is now the canonical MCP command name; the orchestrator maps it (and legacy `set-latency`, `set-loss`, `set-rate`, `set-corruption`) to `set-qos` which handles combined latency+loss+rate in a single VyOS policy.
- **web-dashboard** 🎨 `Vyos.tsx` History table column widths: adjusted `table-fixed` column proportions to reduce Time/Sequence overlap on smaller screens.

## [v1.4.0-patch.110] - 2026-05-30
### Fixed
- **mcp-server** 🐛 `get_security_results_stats`: removed `raw_counters` from the MCP response payload. Raw counters were causing Claude to compute incorrect enforcement percentages (e.g. 49%) instead of using the real weighted posture scores (URL 35.1, DNS 97.6, Threat 100.0). Claude now always leads with `posture_scores`.

## [v1.4.0-patch.109] - 2026-05-30
### Fixed
- **mcp-server** 🐛 `get_security_results_stats`: was returning raw counters only — Claude was computing wrong enforcement % (49%) instead of real weighted scores (URL 35.1, DNS 97.6, Threat 100.0).
### Added
- **mcp-server** 📊 `get_security_results_stats` now fetches 3 sources in parallel: `posture_scores` (real weighted 0–100 scores matching dashboard), `raw_counters` (volume context), `score_trend` (last 24 runs, url/dns/threat per entry for trend reporting).
- **mcp-server** 📝 Explicit docstring instructions: Claude must lead with `posture_scores`, never compute a ratio from `raw_counters` and call it a score.

## [v1.4.0-patch.108] - 2026-05-30
### Changed
- **mcp-server** 🎯 `get_vyos_interfaces`: interfaces without a description are now **silently excluded** from what Claude sees — they are management interfaces, not chaos targets. Claude only receives chaos-eligible interfaces (those with a configured description).
- **mcp-server** 📝 Per-router `_note` added when a router has zero chaos-eligible interfaces, with the exact VyOS CLI command to add descriptions. A `_global_warning` is surfaced when no interface at all is eligible across the entire node.
- **mcp-server** 📝 Updated `vyos_execute_action` and `get_vyos_interfaces` docstrings: explicit disambiguation workflow (propose→confirm), offline router handling, case where no interface matches.

## [v1.4.0-patch.107] - 2026-05-30
### Added
- **mcp-server** 📊 MCP interaction logger: monkey-patches all public async orchestrator methods at startup to transparently log every Claude tool call to `mcp-history.jsonl` (tool name, target agent, duration ms, status ok/error). Zero impact on Claude / MCP protocol — purely Stigix-side.
- **web-dashboard** 🔴 `GET /api/admin/mcp/history` route reads `mcp-history.jsonl` and returns the last N entries with computed stats (total calls, avg duration, error count).
- **web-dashboard** ✨ Settings → MCP Server tab: replaced static "Architecture Mesh" placeholder with a live, color-coded interaction feed — tool category icons (purple=VyOS, red=security, cyan=traffic, blue=DEM...), duration mini-bar (green<300ms, amber<800ms, red≥800ms), node badge, relative timestamps, LIVE pulse indicator, and header stats. Refreshes every 3 seconds.

## [v1.4.0-patch.106] - 2026-05-30
### Added
- **mcp-server** 🤖 2 new VyOS ad-hoc MCP tools for natural language network control:
  - `get_vyos_interfaces`: List VyOS router interfaces with descriptions, IPs, and status. Detects missing descriptions and guides the user to configure them. Required first step before any ad-hoc action.
  - `vyos_execute_action`: Execute any VyOS network action directly via Claude Desktop — shutdown/enable interface, add latency/loss/corruption/rate-limiting (netem), block/unblock IPs (firewall). No pre-built sequence needed: creates a temp sequence, runs it, deletes it.
- **docs** 📖 Added "Interface Naming Best Practices" section to `VYOS_CONTROL.md` — explains how to format VyOS interface descriptions for Claude MCP natural language targeting (e.g., `MPLS-Link-DC1`, `WAN-Internet-Bouygues`).

## [v1.4.0-patch.105] - 2026-05-29
### Fixed
- **mcp-server** 🐛 Fixed `run_eicar_test` returning HTTP 400 — payload was sending `{endpoints: [url]}` (array) but backend expects `{endpoint: url}` (string).

## [v1.4.0-patch.104] - 2026-05-29
### Fixed
- **web-dashboard** 🐳 Fixed `stigix-upgrader` container not cleaning up after upgrade — helper container was left running after upgrade completion, blocking future upgrade attempts.

## [v1.4.0-patch.103] - 2026-05-29
### Fixed
- **web-dashboard** 🐛 Code review: 3 bug fixes (details in commit `5fcadae`).

## [v1.4.0-patch.102] - 2026-05-29
### Fixed
- **mcp-server** 🐛 Fixed `generate_report` crashing with `AttributeError: 'StigixEndpoint' has no attribute 'agent_id'` when called without arguments. Now correctly uses `meta.get("site_name") or id` matching the `get_endpoint()` lookup pattern.

## [v1.4.0-patch.101] - 2026-05-29
### Added
- **mcp-server** 🚀 Phase 4 MCP tool expansion — 4 new compound/analytical tools completing the full feature set:
  - `get_convergence_history`: Past failover test results with max blackout (ms) and verdict (PERFECT/GOOD/DEGRADED/BAD/CRITICAL)
  - `list_security_results`: Last N individual security test results across all types (URL, DNS, Threat)
  - `compare_nodes`: Side-by-side comparison of two nodes — health, version, traffic, DEM health, security %, peer count, with auto-diff
  - `generate_report`: Fabric-wide report across all (or specified) nodes fetched in parallel, with global summary
- **mcp-server** 🔧 Added `asyncio` top-level import to `orchestrator.py` for parallel `asyncio.gather()` in compound methods
- **mcp-server** 🔧 Added `_fetch_node_snapshot` internal helper for efficient parallel node data collection
- **agent** 📋 Created `stigix-mcp-sync` skill — automated workflow to detect CLI→MCP gaps after CLI changes, with living CLI-to-MCP registry at `.agent/skills/stigix-mcp-sync/references/cli_to_mcp_map.md`
- **mcp-server** 📊 MCP server now has **48 tools** total (was 18 before Phase 1), achieving full CLI feature parity

## [v1.4.0-patch.100] - 2026-05-29
### Added
- **mcp-server** 🚀 Phase 3 MCP tool expansion — 6 new tools completing the CLI feature parity:
  - `run_full_security_audit`: Complete security suite (URL batch + DNS batch + EICAR) in one command with global summary — mirrors CLI `security suite`
  - `run_eicar_test`: Standalone EICAR threat prevention test with optional custom URL; auto-fetches cloud EICAR URL from node
  - `get_public_ip`: Fetch the WAN exit IP of a node to verify SD-WAN routing/VPN path
  - `list_apps`: List all apps configured in the traffic simulation profile
  - `export_app_config`: Export full app config as JSON for backup or cross-node cloning
  - `import_app_config`: Import app config JSON to a node (overwrites current config)
- **mcp-server** 🔧 Added 6 corresponding orchestrator methods; `run_full_security_audit` reuses Phase 2 batch methods internally for consistency
- **mcp-server** 📊 MCP server now has **44 tools** total (was 18 before Phase 1), covering ~95% of stigix-cli capabilities

## [v1.4.0-patch.99] - 2026-05-29
### Added
- **mcp-server** 🚀 Phase 2 MCP tool expansion — 8 new tools for batch security audits, DEM probe management, fabric target management, and traffic density control:
  - `run_security_url_batch`: Full URL filtering audit — auto-reads enabled categories from node config, tests all at once, returns blocked/allowed/unknown summary
  - `run_security_dns_batch`: Full DNS security audit — same approach for DNS test domains (up to 180s timeout)
  - `add_dem_probe`: Add a DEM experience probe (HTTP/HTTPS/PING/TCP/UDP/DNS) to a node, preserving existing probes
  - `remove_dem_probe`: Remove a DEM probe by name (case-insensitive match)
  - `add_fabric_target`: Register a new Stigix peer/branch into the mesh with full capability flags
  - `remove_fabric_target`: Remove a fabric target by name, host, or ID prefix
  - `set_fabric_target_enabled`: Enable or disable a fabric target without removing it
  - `set_traffic_client_count`: Set parallel traffic worker count (1–20) for density control
- **mcp-server** 🔧 Added 8 corresponding orchestrator methods in `lib/orchestrator.py`; batch methods auto-resolve config+profile before calling batch endpoints

## [v1.4.0-patch.98] - 2026-05-29
### Added
- **mcp-server** 🚀 Phase 1 MCP tool expansion — 12 new tools aligned with stigix-cli capabilities:
  - `get_node_status`: Aggregated health, version, traffic, site info, and convergence state in one call
  - `get_traffic_stats`: Live per-app request counts, error rates, and client count
  - `get_traffic_logs`: Recent traffic generation logs (with configurable limit)
  - `get_security_results_stats`: Security test scorecard (DNS/URL/Threat pass/fail summary)
  - `get_security_config`: Security policy module config + full dynamic test target profile
  - `get_security_test_options_dynamic`: Live security test options fetched from node profile (replaces hardcoded list)
  - `list_dem_probes`: List all configured DEM experience probes on a node
  - `run_dem_probes_now`: Trigger an immediate DEM probe run and return results
  - `get_dem_probe_stats`: Historical DEM stats — global health score, per-probe latency, reliability (1h window)
  - `list_fabric_targets`: List manually-managed Stigix peer targets with capabilities
  - `list_speedtest_history`: XFR speedtest history with throughput, RTT, and status
- **mcp-server** 🔧 Added 11 corresponding orchestrator methods in `lib/orchestrator.py` following the existing async/httpx pattern

## [v1.4.0-patch.97] - 2026-05-29
### Fixed
- **web-dashboard** 🔄 Fixed `system upgrade` and `redeploy` container recreation failing to start the new container. It now spawns the `docker compose up -d` command in a detached background helper container (`stigix-upgrader`) via the Docker socket, preventing the compose process from being killed when the Stigix container shuts down.

## [v1.4.0-patch.96] - 2026-05-29
### Removed
- **stigix-cli** 🗑️ Removed idle timeout feature (`--idle-timeout`) — was not cross-platform compatible (used `signal.SIGALRM` unavailable on Windows, and `prompt_toolkit` `timeout=` kwarg unavailable in older versions). REPL is back to a simple clean loop.

## [v1.4.0-patch.95] - 2026-05-29
### Added
- **stigix-cli** 📋 `history dump` command: prints all unique commands (persistent file + current session) clean to stdout — one command per line, ready to copy-paste into a script. Reads prompt_toolkit `.stigix-cli.history` and strips the `+` format markers automatically.
- **docker-compose** 💾 Added `.stigix-cli.history` and `.stigix-cli.json` volume mounts to all 4 compose files — CLI history and session token now survive container upgrades/recreations.
- **install.sh / install-latest-beta.sh** 🏗️ `touch` pre-creates `.stigix-cli.history` and `.stigix-cli.json` before container start so Docker mounts them as files (not directories).
### Fixed
- **stigix-cli** 🔄 `system upgrade` monitoring timeout now shows a clear message when the container stops before finishing restart, with exact command to run: `cd stigix && docker compose up -d`.

## [v1.4.0-patch.94] - 2026-05-29
### Added
- **stigix-cli** ⏰ Idle timeout: CLI automatically exits after N seconds of inactivity. Default: **300s** (5 min). Set `--idle-timeout 0` to disable entirely.
  - prompt_toolkit path: uses `session.prompt(timeout=N)`, catches `TimeoutError`
  - Fallback plain-input path: uses `signal.SIGALRM` (Unix only)
  - Startup banner shows active timeout value
  - `--idle-timeout SECONDS` CLI argument added (e.g. `stigix-cli --idle-timeout 600`)

## [v1.4.0-patch.93] - 2026-05-29
### Fixed
- **stigix-cli** ⏱️ `security url-batch` and `security dns-batch` were timing out at 10s when running 66 URL + 24 DNS tests. Timeout raised to **180s** per batch call.
- **stigix-cli** 🔧 `security suite` EICAR step was triggering an interactive endpoint prompt (blocking in headless/exec mode) and could return a 400 error. Suite now auto-selects the Cloud EICAR URL without user interaction.
### Added
- **stigix-cli** ⠹ Live spinner with elapsed-time counter shown during long-running batch security tests (`url-batch`, `dns-batch`): `⠙ Testing 66 URL categories  [12s]` — updates every 100ms and shows total elapsed on completion.

## [v1.4.0-patch.92] - 2026-05-29
### Fixed
- **stigix-cli** 🔧 Fixed status card table alignment — ANSI escape codes in label column were inflating visible width, causing right border to overflow. Now uses correct visible-length calculation for padding.
### Added
- **stigix-cli** 📂 `status` command now shows the history file path (`~/.stigix-cli.history`) below the status card so users know where prompt history is stored.
- **stigix-cli** 📂 `history` command now shows the history file path in the list footer and when the session is empty.
- **install.sh** 📦 Installed Docker image version is now displayed at the end of the install output (`📦 Installed version: vX.Y.Z-patch.N`).
- **install-latest-beta.sh** 📦 Same version display added, with `(beta/latest)` suffix.
- **install.sh / install-latest-beta.sh** 🧹 Removed interactive mode selection prompt — all Stigix deployments are always Source+Target (both), simplifying the install output.

## [v1.4.0-patch.91] - 2026-05-29
### Added
- **cli** 💻 Introduced the `--autocomplete` flag to programmatically query and output autocompletion suggestions from the command line, enabling external shell integrations.

## [v1.4.0-patch.90] - 2026-05-29
### Added
- **cli** 💻 Added in-memory command logging/recording (`history` suite) to save interactive session inputs to script files for easy replay.

## [v1.4.0-patch.89] - 2026-05-29
### Added
- **cli** 💻 Added dynamic auto-completion suggestions for saved profile names when using the `connect` and `connect forget` commands.

## [v1.4.0-patch.88] - 2026-05-29
### Refactored / Fixed
- **cli** 💻 Revamped the CLI status overview screen (`status` command) into a clean, card-based aligned panel layout.
- **cli** 💻 Added real uptime calculations fetched directly from the backend API health check.
- **cli** 💻 Corrected double `v` version prefix bug in startup header.
- **cli** 💻 Restructured and compacted console stats grids (traffic and digital experience dashboard cards) to fit perfectly within 64-column widths, avoiding line wraps on smaller terminals.

## [v1.4.0-patch.87] - 2026-05-29
### Added
- **install** ⚙️ Added `docker exec -it stigix stigix-cli` hint to installer success message to guide users operating in headless environments or preferring terminal-based control.

## [v1.4.0-patch.86] - 2026-05-29
### Added
- **install** ⚙️ Added note in installer success message instructing the user how to modify the Web UI port later (editing `PORT` in `stigix/.env` and restarting via `docker compose up -d`).

## [v1.4.0-patch.85] - 2026-05-29
### Added
- **install** ⚙️ Added interactive confirmation prompt when port `8080` is in use, letting the user choose whether to proceed with the alternative port or cancel the installation.
- **install** ⚙️ Implemented `dump_process_on_port` helper function to print the PID, process name, and details of the program occupying port `8080` when a conflict is encountered.

## [v1.4.0-patch.84] - 2026-05-29
### Fixed
- **install** ⚙️ Refactored the `find_free_port` function in both installers (`install.sh` and `install-latest-beta.sh`) to execute all port checks sequentially (rather than in an if-elif block). This ensures that if a tool (like `lsof` run without root privileges) fails to find the conflict, fallback checks like `ss`, `netstat`, or dynamic `/dev/tcp` socket opening will still correctly flag the port as busy.

## [v1.4.0-patch.83] - 2026-05-29
### Added
- **install** ⚙️ Added an interactive, real-time CLI progress bar during the post-deployment Web Dashboard connectivity check loop (using `\r` carriage return to draw visual blocks on a single line).

## [v1.4.0-patch.82] - 2026-05-29
### Added
- **install** ⚙️ Implemented dynamic port auto-selection in `install.sh` and `install-latest-beta.sh` (scanning the `8080-8090` range if `8080` is in use) and writing the chosen port to the generated `.env` file.
- **install** ⚙️ Added automated post-deployment diagnostic connectivity assessment checks to confirm container state and HTTP responsiveness of the dashboard at the end of the installation.

## [v1.4.0-patch.81] - 2026-05-28
### Fixed
- **web-dashboard** ⚙️ Implemented robust fallbacks (by querying container name `stigix` or scanning running images) in the host project directory detection module to support Docker hosts configured with `network_mode: host` (where `os.hostname()` returns the host's hostname rather than the container ID).

## [v1.4.0-patch.80] - 2026-05-28
### Fixed
- **stigix-cli** ⚙️ Suppressed display of HTTP 500 error messages when the public IP address cannot be retrieved (e.g. in offline environments).

## [v1.4.0-patch.79] - 2026-05-28
### Fixed
- **web-dashboard** ⚙️ Resolved Docker-in-Docker relative path resolution issues during upgrade/redeploy by auto-detecting host project directory and passing it via the `--project-directory` flag in Docker Compose commands.

## [v1.4.0-patch.78] - 2026-05-28
### Added
- **install** ⚙️ Added `BETA` feature flag variable default mapping to all docker compose files and configured installers (`install.sh` and `install-latest-beta.sh`) to output `BETA=false/true` by default in `.env` to enable the System Maintenance menu visibility for beta releases.

## [v1.4.0-patch.77] - 2026-05-28
### Added
- **stigix-cli** ⚙️ Enriched `status` command output to display Local IP (with default interface), Default Gateway IP, configured Traffic Interfaces, and fixed the Prisma SASE site name key checking.

## [v1.4.0-patch.76] - 2026-05-28
### Added
- **install** ⚙️ Added commented-out `TAG` environment variable template to generated `.env` file during installation as self-documenting guidance to easily switch and lock update tags.

## [v1.4.0-patch.75] - 2026-05-28
### Fixed
- **install** ⚙️ Aligned downloaded compose file's internal volume mount name dynamically in `install.sh` and `install-latest-beta.sh` using `sed` to match its final destination name on the host.

## [v1.4.0-patch.74] - 2026-05-28
### Added
- **stigix-cli** ⚙️ Added interactive tag/version selector to `system upgrade` command that displays local vs remote version.
- **stigix-cli** ⚙️ Supported direct tag argument passing in `system upgrade <tag>` to skip prompt.
### Changed
- **web-dashboard** ⚙️ Aligned backend upgrade fallback default pull target tag from `stable` to `latest` when version is not specified.

## [v1.4.0-patch.73] - 2026-05-28
### Added
- **stigix-cli** ⚙️ Added `autocomplete <on|off|status>` (and `autocompletion` alias) command to configure tab completion preferences, which persist in the session config file.
### Fixed
- **stigix-cli** ⚙️ Fixed nesting key mismatch for CPU/memory/disk stats in `system info` output.
- **stigix-cli** ⚙️ Fixed key mismatch in logs subcommands (`traffic logs`, `system logs`) to properly print streaming backend logs.
- **stigix-cli** ⚙️ Added dedicated help handling (`--help`, `-h`, `help` subcommands) for all remaining CLI commands (`connect`, `auth`, `status`).
- **stigix-cli** ⚙️ Removed the deprecated `traffic watch` command.

## [v1.4.0-patch.72] - 2026-05-28
### Added
- **stigix-cli** ⚙️ Implemented real-time upgrade log output streaming and status monitoring for the `system upgrade` command, handling connection drop and automatic recovery when containers restart.

## [v1.4.0-patch.71] - 2026-05-28
### Fixed
- **web-dashboard** 📞 Improved Voice target checklist checkbox visibility and interaction by removing inherited row opacity, enhancing checkbox border/hover colors, and making the entire Site cell clickable.

## [v1.4.0-patch.70] - 2026-05-28
### Added
- **stigix-cli** ⚙️ Added `traffic speed [val]` and `traffic density [val]` subcommands to dynamically adjust traffic delay/rate and parallel client counts.
- **stigix-cli** 📊 Updated `traffic status` to display current traffic speed (with visual preset badges matching the dashboard UI) and density parallel client count.
- **stigix-cli** 🧠 Enhanced CLI auto-completer (`StigixCompleter`) to suggest non-flag subkeys at level 3+ of the tree.
- **docs** 📘 Documented the new traffic commands in `docs/STIGIX_CLI.md` and updated `STIGIX_CLI.pdf`.

## [v1.4.0-patch.69] - 2026-05-28
### Fixed
- **stigix-cli** ⚙️ Fixed the VyOS sequence run command execution issues by adding command redirection for `vyos sequences run/stop` and implementing client-side prefix matching to resolve truncated sequence IDs to full unique IDs before calling the backend.
- **stigix-cli** 📊 Increased the displayed ID limit in the `vyos sequences` table to 24 characters to make sure unique suffixes are visible.

## [v1.4.0-patch.68] - 2026-05-28
### Added
- **maintenance** 🐳 Improved container upgrade flow by adding automatic docker system pruning (`docker system prune -a -f`) to purge unused image layers.
- **maintenance** 📊 Added real-time step-by-step progress logging of prune, pull, and recreate processes into the upgrade status view.
- **maintenance** ⚙️ Implemented dynamic recreate using `--force-recreate` with graceful fallback logic if the option is not supported.
- **maintenance** 🔌 Consolidated docker compose executable command detection into a shared utility to handle both `docker compose` and `docker-compose` layouts consistently.

## [v1.4.0-patch.67] - 2026-05-28
### Fixed
- **maintenance** 🐳 Fixed the system container upgrade workflow by dynamically interpolating the version tag (`TAG=${version}`) when pulling and recreating the Docker container.
- **docker-compose** 📦 Updated the beta compose configurations (`docker-compose-latest-beta.yml` and `docker-compose-latest-beta.bridge.yml`) to use dynamic image tagging (`jsuzanne/stigix:${TAG:-latest}`) to support upgrade tag injection.

## [v1.4.0-patch.66] - 2026-05-28
### Added
- **stigix-cli** 🏷️ Renamed CLI command `peer` to `target` to match the Stigix Targets UI dashboard. A backward-compatible `peer` alias is preserved.
- **stigix-cli** 📡 Renamed CLI command `experience` (and its previous alias `target`) to `probes` (with `probe` and `experience` preserved as aliases) to match the Synthetic Probes UI dashboard.
- **docs** 📘 Updated `docs/STIGIX_CLI.md` with latest command definitions and documented new VyOS/IoT config import/export capabilities.
### Fixed
- **stigix-cli** ⚙️ Fixed `iot start` and `iot stop` batch commands (run without argument) by dynamically querying active device IDs and sending them in the POST body to resolve the `IDs array required` backend error.

## [v1.4.0-patch.65] - 2026-05-28
### Added
- **stigix-cli** 📥 Added `vyos import <file>` subcommand to import VyOS routers and sequences unified configuration from a local JSON file.
- **stigix-cli** 📤 Added `vyos export [file]` subcommand to export configured VyOS routers and sequences to a local JSON file (defaults to `vyos-config.json`).
- **stigix-cli** 🧠 Enabled autocomplete file suggestions for local `.json` files when using `vyos import` and `vyos export` commands.

## [v1.4.0-patch.64] - 2026-05-28
### Added
- **stigix-cli** 🔍 Added an interactive search-based category lookup for `security url` and `security dns` commands. Allows typing a search term to dynamically filter predefined categories instead of showing only the top 10.
### Fixed
- **stigix-cli** 📊 Resolved a key mapping mismatch in `security results` command. The Type and Name columns now display the correct output instead of displaying `?`.

## [v1.4.0-patch.63] - 2026-05-28
### Fixed
- **stigix-cli** 🔑 Fixed a session token restoring bug when switching profiles or connecting directly by URL. Prevents falling back to the wrong active token from a different instance/URL.

## [v1.4.0-patch.62] - 2026-05-28
### Added
- **stigix-cli** ⚙️ Added `iot import` subcommand supporting JSON configs, Prisma IoT Security Assets Inventory CSV reports, and Palo Alto CVE/Vulnerability Report CSV exports.
- **stigix-cli** 📥 Added `iot export` subcommand to export simulated IoT device profiles into standard JSON configurations.
- **stigix-cli** 🧠 Enabled autocomplete file suggestions of `.csv` files alongside `.json` files when writing path inputs for the `import` commands.

## [v1.4.0-patch.61] - 2026-05-28
### Added
- **stigix-cli** 🛡️ Added `select-all` subcommand to toggle enabling/disabling all URL filtering categories or DNS tests at once.
- **stigix-cli** ⏰ Added `schedule` subcommand to configure scheduled execution for URL filtering, DNS, and Threat tests with custom/predefined intervals.
- **stigix-cli** 💬 Enabled interactive selection menus and name-to-IP/peer mapping for `url`, `dns`, and `eicar` commands when executed without arguments.
- **stigix-cli** 📊 Rewrote the `status` command to align with the backend `LogStats` schema and display accurate Verdict counters.
### Fixed
- **web-dashboard** 🐛 Swapped route registration order in Express backend (`/api/security/results/stats` before `/:id`) to resolve route shadowing and fix the security status 404 error.
- **stigix-cli** 🐛 Corrected configuration key parsing (`url_filtering`, `dns_security`, `threat_prevention`) in `url-batch`, `dns-batch`, and `eicar` subcommands to match the backend JSON structure.

## [v1.4.0-patch.60] - 2026-05-28
### Fixed
- **stigix-cli** 🔌 Implemented connection pooling via a global `requests.Session()` with HTTP keepalive to speed up toolbar updates, reduce socket overhead, and prevent connection drops.
- **stigix-cli** 🛡️ Wrapped the bottom toolbar rendering logic in a robust exception-handler to prevent UI freezes or lockups in prompt_toolkit during network instability or host sleep states.

## [v1.4.0-patch.59] - 2026-05-28
### Fixed
- **stigix-cli** 🎨 Fixed box alignment overflow in the Traffic Dashboard (`traffic stats` / `traffic watch`) to prevent border duplication and trailing vertical separator glitches.

## [v1.4.0-patch.58] - 2026-05-28
### Added
- **stigix-cli** 🧠 Added `stats` subcommand to autocompletion options under `experience` and `target` commands.
- **stigix-cli** 📁 Added local `.json` file suggestions to the autocompletion menu for `import` and `export` file path inputs.
- **stigix-cli** ⚠️ Added interactive safety overwrite warnings to all `import` subcommands (`traffic`, `experience`, `peer`) to prevent accidental remote config deletion or overrides.

## [v1.4.0-patch.57] - 2026-05-28
### Added
- **stigix-cli** 🔌 Added support for a custom `timeout` parameter in API request helpers (`api_get`, `api_post`, `api_put`, and `api_delete`).
- **stigix-cli** 🧠 Enabled dynamic version loading in the interactive CLI start header, automatically reading from `/app/VERSION` or the root `VERSION` file, with a fallback default.
### Changed
- **stigix-cli** ⏳ Increased the `experience probe` timeout limit to 90 seconds to handle sequential testing of multiple synthetic endpoints without timing out.

## [v1.4.0-patch.56] - 2026-05-28
### Added
- **stigix-cli** 📈 Implemented the `experience stats` command to display digital experience connectivity performance statistics. Draws a global experience summary banner and outputs a detailed table listing synthetic probe name, target URL/IP, type, last score (along with historical average), average latency, and reliability (uptime %).

## [v1.4.0-patch.55] - 2026-05-28
### Added
- **stigix-cli** 📊 Implemented a premium terminal-based Traffic Dashboard for `traffic stats` and `traffic watch` commands. Displays running status, success rate, active apps count, total requests, total errors, real-time traffic rate (req/min & pps), and a detailed table of per-application stats (sorted by volume, resolving category group names from the backend configuration). Added a `--all` option to display the full list of active applications.

## [v1.4.0-patch.54] - 2026-05-28
### Added
- **stigix-cli** 🔑 Upgraded session persistence to support multi-instance token storage. The CLI now stores tokens in a URL-indexed mapping (`instance_tokens` in `~/.stigix-cli.json`), automatically restoring and preserving credentials when connecting to or switching between multiple Stigix instances.

## [v1.4.0-patch.53] - 2026-05-28
### Added
- **stigix-cli** 📁 Improved CLI import/export features (`experience`, `peer`, `traffic`) by supporting standard input (passing `-` as filepath) and automatically falling back to / routing relative paths to the host-mounted `config/` directory. Added a clear instructions note about Docker environment limitations on file not found.

## [v1.4.0-patch.52] - 2026-05-28
### Fixed
- **stigix-cli** 🔌 Wrapped script module-level imports and the main execution entrypoint in a try-except block to cleanly intercept `KeyboardInterrupt` (Ctrl+C) and exit with a message, preventing tracebacks.

## [v1.4.0-patch.51] - 2026-05-28
### Added
- **stigix-cli** 🔌 Enhanced `experience add` to support guided interactive prompting, with type-specific target/timeout defaults, and displaying the equivalent CLI command.
- **stigix-cli** 🎛️ Switched `experience list` to friendly 1-based index numbers and correctly mapped the probe targets.
- **stigix-cli** ❌ Upgraded `experience remove` to support deleting probes by index or by name.
- **stigix-cli** 💬 Integrated `shlex.split` for command tokenization to parse quoted strings correctly (e.g. `--name "My Custom Name"`).
### Fixed
- **stigix-cli** 🐛 Corrected the POST endpoint payload schema for custom connectivity targets.

## [v1.4.0-patch.50] - 2026-05-28
### Added
- **stigix-cli** 🔌 Implemented `peer export [file]` and `peer import <file>` commands to import/export peer targets from/to JSON files.
- **stigix-cli** 🧪 Implemented `experience export [file]` and `experience import <file>` commands to import/export custom digital experience probes from/to JSON files.
- **stigix-cli** ⚡ Implemented `traffic export [file]` and `traffic import <file>` commands to import/export traffic applications/distribution configuration from/to JSON files.
- **stigix-cli** 🧠 Added tab autocomplete completions and help screen definitions for the new configuration import/export commands.

## [v1.4.0-patch.49] - 2026-05-28
### Refactored
- **stigix-cli** 🔀 Renamed the `convergence` command group to `failover` to align with the UX, while maintaining `convergence` as a backward-compatible alias.
- **stigix-cli** 🔌 Mapped the `"convergence"` peer capability to `"failover"` in the `peer list` command output, and supported both `--failover` and `--convergence` flags in `peer add`.
- **web-dashboard** 🎨 Updated the "Convergence Lab" and other user-facing UI labels, headers, and descriptions to use the "Failover" terminology.
- **docker-compose** 🐳 Updated comments mapping UDP port 6200 and describing the failover features to say "Failover probes".
### Fixed
- **stigix-cli** 🐛 Fixed list-type status crash in `cmd_status` and updated the status string format.

## [v1.4.0-patch.48] - 2026-05-28
### Fixed
- **stigix-cli** 🐛 Fixed a bug in `convergence history` where Blackout and Verdict columns printed `?` for tests with 0ms max blackout due to python's falsy behavior on `0`.

## [v1.4.0-patch.47] - 2026-05-28
### Fixed
- **stigix-cli** 🐛 Fixed a crash in `convergence status` and `convergence watch` commands caused by trying to call `.get()` on a list object returned by the backend status API. It now correctly iterates over the active test status list.

## [v1.4.0-patch.46] - 2026-05-28
### Added
- **stigix-cli** 🔀 Enhanced `convergence start` command to query and present available Stigix targets with the `convergence` capability in a selection menu (similar to voice start and speedtest run), allowing manual IP/Host input or target name resolution (e.g. `DC1`).

## [v1.4.0-patch.45] - 2026-05-28
### Added
- **stigix-cli** ⚙️ Implemented comprehensive parameter validation and interactive prompting for speedtest options (`port`, `protocol`, `direction`, `duration`, `bitrate`, `streams`, `psk`), proposing default choices in square brackets for each option.
- **stigix-cli** 🐛 Fixed a bug in `speedtest list` where target hosts were incorrectly displayed as `?` due to an incorrect key lookup path in the job params schema.

## [v1.4.0-patch.44] - 2026-05-28
### Added
- **stigix-cli** ⚡ Enhanced `speedtest run` command to propose a list of available Stigix targets with the `xfr` capability (similar to the voice simulation target selector) or allow entering a manual IP/Host.
- **stigix-cli** 🔌 Added support for resolving friendly target names (e.g. `DC1`) specified in `speedtest run` commands to their configured host IPs.

## [v1.4.0-patch.43] - 2026-05-28
### Added
- **stigix-cli** 🎙️ Enhanced `voice stats` command to output a beautiful metrics dashboard consisting of an Overall QoS Summary, a Per-Target QoS Statistics table (with site mapping and quality ratings), and a detailed Call History table of recent events.
- **stigix-cli** 🎨 Refactored the `table()` utility function to be ANSI escape-aware, ensuring perfect column alignments when using color badges in table rows.

## [v1.4.0-patch.42] - 2026-05-28
### Added
- **stigix-cli** 🧪 Added `(Beta)` notice to interactive console start and help banners.
- **stigix-cli** 🎙️ Implemented interactive target selection/proposals and configuration auto-sync on `voice start`.
- **stigix-cli** 🔍 Added target name, host IP, and prefix matching for `peer remove/enable/disable` commands, and added an interactive deletion confirmation prompt.
- **README.md** 📊 Enhanced the post-installation verification guide with step-by-step checks including checking containers, querying system health, monitoring logs, and utilizing the CLI.
### Fixed
- **stigix-cli** 🎙️ Corrected `voice start` and `voice stop` to send `enabled: true/false` payload, fixing a bug where they inadvertently disabled the voice orchestrator.

## [v1.4.0-patch.41] - 2026-05-27
### Fixed
- **install.sh** 🐛 macOS and Windows installs were silently using `docker-compose.yml` (host networking) instead of bridge mode, despite the correct platform detection message being displayed. All three OS branches previously pointed to the same file. Fixed: macOS and WSL/Windows now correctly download `docker-compose.bridge.yml`.
- **docker-compose.bridge.yml** ✨ New dedicated bridge-mode compose file for macOS/Windows with explicit port mappings for all services (8080, 8082, 9000, 5201 TCP/UDP, 6100/6101 UDP, 6200 UDP, 3100).

## [v1.4.0-patch.40] - 2026-05-27
### Added
- **stigix-cli** 🖥️ New interactive local CLI (`Scripts/stigix-cli.py`) — full-featured terminal console for Stigix instances without browser access. Features: live bottom toolbar (auth/traffic/version status), JWT session persistence (`~/.stigix-cli.json`), named instance profiles (`connect save lab1` / `connect lab1`) for quick multi-instance switching, Tab autocompletion, command history, F1/F5/Ctrl+L shortcuts, and `traffic watch` / `convergence watch` live monitoring. Also supports `--exec` (headless single command) and `--script` (batch file) modes.
- **stigix-cli in Docker** 🐳 `stigix-cli` is now available directly inside the container — run `docker exec -it stigix stigix-cli` for zero-install local access. `prompt_toolkit` added to Python dependencies; wrapper script installed at `/usr/local/bin/stigix-cli`.
- **install-cli.sh** 📦 Improved host-side installer: auto-detects root vs user prefix (`/usr/local/bin` or `~/.local/bin`), verifies Python 3, installs deps, checks PATH, supports `--uninstall` flag.

## [v1.4.0-patch.39] - 2026-05-22
### Changed
- **VyOS Sequences**: Implemented clickable columns for sorting in the sequence list. Columns (Name, Router, Command, Last) can now be toggled between ascending and descending order.

## [v1.4.0-patch.38] - 2026-05-22
### Fixed
- **VyOS Sequences**: Fixed an issue where the sequence execution state could get permanently "stuck" in the frontend after an action finishes (especially in loop scenarios), preventing the user from running any other sequences manually without refreshing the page. 🔄
- **VyOS Sequences**: Added an automatic 15-second retry mechanism for any sequence action that fails due to a `500 Internal Server Error` or a timeout, drastically improving reliability for intermittent connection drops. ⏳

## [v1.4.0-patch.37] - 2026-05-21
### Changed
- **VyOS Sequence & History UI**: Swapped the "Router" and "Command" columns in the Sequence list so "Router" appears first, making it consistent with the History view. Compacted the column widths in the History tab to reduce empty space and improve readability. 🔄

## [v1.4.0-patch.36] - 2026-05-21
### Changed
- **IoT Edit Modal**: Further widened the Edit Device modal from `max-w-2xl` to `max-w-3xl` (768px) to guarantee that all Attack Types and Protocols fit comfortably on a single line without any visual truncation or scrolling, even with the longest badge labels. 📱

## [v1.4.0-patch.35] - 2026-05-21
### Changed
- **IoT Edit Modal**: Widened the Edit Device modal from `max-w-xl` to `max-w-2xl` and reduced badge sizing (`px-2 py-1`, `text-[10px]`, tighter gap) so Attack Types and Protocol chips fit on a single visible line without needing to scroll. 📱

## [v1.4.0-patch.34] - 2026-05-21
### Fixed
- **IoT Edit Modal**: Applied `w-full` constraint to the horizontal scrolling containers for "Attack Types" and "Protocols" to prevent them from expanding past the form boundaries and clipping at the card border. 📱

## [v1.4.0-patch.33] - 2026-05-21
### Changed
- **VyOS Sequence Edit**: Shortened the IP address/FQDN parameter input placeholder from `"e.g. 8.8.8.8/32 or google.com"` to `"8.8.8.8/32 or FQDN"` to prevent truncation and make it fully readable in the edit dialog columns. 🔧

## [v1.4.0-patch.32] - 2026-05-21
### Added
- **Widget Search Bars**: Integrated local search bars into the four security widgets (URL Filtering, DNS Security, C2 Scenarios, and AI Security Tests) in the `Security.tsx` header blocks. Typing in the search input automatically filters matching items, restricts the "Select All" checkbox toggle action to only visible items, displays elegant empty states when no items match, and automatically expands the accordions. Implemented harmonized focus outlines per widget type (red for URL, blue for DNS, purple for C2, cyan for AI) and stopped event propagation to prevent the inputs from collapsing or expanding the accordion panels. 🔍

## [v1.4.0-patch.31] - 2026-05-21
### Added
- **Security Search Bar**: Added a dynamic autocomplete search bar at the top of the Security page (`web-dashboard/src/Security.tsx`) to search and select/enable categories and tests across URL Filtering, DNS Security, C2 Scenarios, and AI Security tests. Selecting a suggestion auto-expands the relevant accordion, enables the test, scrolls it into view, and displays a temporary glowing visual highlight. 🔍

## [v1.4.0-patch.30] - 2026-05-21
### Changed
- **IoT Edit Modal**: Redesigned the "Attack Types" and "Protocols" selections in the device configuration modal to display as single-line horizontal lists. Items do not wrap or shrink, and are scrollable with a custom-styled thin scrollbar matching the dark theme. 📱

## [v1.4.0-patch.29] - 2026-05-21
### Fixed
- **VyOS Sequence Validation**: Blocked saving a VyOS sequence in the UI if it contains a block action with an FQDN and the targeted router is running VyOS 1.4. 🛡️

## [v1.4.0-patch.28] - 2026-05-21
### Documentation
- **Changelog**: Backfilled and updated changelog entries for VyOS FQDN and description patches. 📝

## [v1.4.0-patch.27] - 2026-05-21
### Added
- **VyOS Sequence FQDN Restrictions**: Added explicit validation to strictly block FQDN usage on VyOS 1.4 routers (returns an error if attempted). FQDN blocking is now officially only supported on VyOS 1.5+.
- **VyOS Sequence Descriptions**: Restored the `description` attribute tracking (e.g., `block google.com 8.8.8.8/32`) on static blackhole routes, but specifically gated it to only execute on VyOS 1.5 routers since VyOS 1.4 does not support the description attribute on static routes.

## [v1.4.0-patch.26] - 2026-05-21
### Fixed
- **VyOS Backend**: Removed the `description` attribute from `simple-block` static routes to resolve a severe `400 BAD REQUEST` error on VyOS 1.4. VyOS 1.4 does not support descriptions on `protocols static route <prefix>`.

## [v1.4.0-patch.25] - 2026-05-21
### Fixed
- **VyOS UI**: Updated the "VyOS CLI Equivalent" text generator in the frontend. It now explicitly adds a comment noting that FQDNs (like `google.com`) are dynamically resolved into IPs by the Stigix backend, preventing user confusion when they see the FQDN directly embedded in the UI's simulated CLI output.

## [v1.4.0-patch.24] - 2026-05-21
### Added
- **VyOS Sequence FQDN Support**: The `simple-block` action now accepts FQDNs (e.g., `google.com`) in addition to IP addresses. The backend resolves the FQDN to all associated IPv4 addresses and creates blackhole routes using the route description field to store the relationship (`block google.com <IP>`). The `simple-unblock` action intelligently cleans up by matching this description rather than relying on a secondary, potentially shifted DNS resolution.
- **VyOS UI**: Updated the IP input placeholder for block/unblock actions to specify `e.g. 8.8.8.8/32 or google.com`.

## [v1.4.0-patch.23] - 2026-05-21
### Changed
- **VyOS Sequences List** (`Vyos.tsx`): Moved the "+ New Sequence" button from the global header down to the Sequences toolbar (next to Search and Sort controls). This improves ergonomics significantly on ultra-wide screens, where the centered table and right-aligned header previously created a large visual disconnect.

## [v1.4.0-patch.22] - 2026-05-21
### Fixed
- **VyOS Edit Modal** (`Vyos.tsx`): Completely replaced the custom `ActionSelector` dropdown (for selecting `Shut`, `Deny Traffic`, etc.) with a native HTML `<select>` element. The previous custom dropdown used absolute positioning which became trapped inside the modal's `overflow-y-auto` boundary, making it "impossible to scroll" or view all actions without scrolling the entire modal body. The native `<select>` effortlessly breaks out of CSS overflow constraints, providing a perfect OS-native experience.

## [v1.4.0-patch.21] - 2026-05-21

### Fixed
- **VyOS Edit Modal** (`Vyos.tsx`): Further refined modal scrolling behavior. Added `min-h-0` to the scrolling body container to ensure the flex child is allowed to shrink below its intrinsic content height (standard CSS Flexbox fix for nested scrolling).

## [v1.4.0-patch.20] - 2026-05-21

### Fixed
- **VyOS Sequences List** (`Vyos.tsx`): Centered the main sequences table and constrained its maximum width (`max-w-6xl mx-auto`) to prevent it from stretching uncomfortably wide on large screens.
- **VyOS Edit Modal** (`Vyos.tsx`): Fixed the modal container height constraints. Restored `overflow-hidden` and `max-h-[85vh]` on the modal wrapper, and added `min-h-0` to the scrollable `flex-1` body. This ensures the modal shrinks appropriately when it only contains one action (avoiding unnecessary empty vertical space), while correctly enabling vertical scrolling when actions exceed the screen height.

## [v1.4.0-patch.19] - 2026-05-21

### Fixed
- **VyOS Edit Modal** (`Vyos.tsx`): Fixed scroll in actions list when adding actions to a new or existing sequence. Root cause: modal container had `max-h-[90vh]` but no explicit height, so `flex-1` inside had no real parent height to fill — replaced with `h-[82vh]` fixed height so `overflow-y-auto` on the body div works correctly.
- **VyOS Edit Modal** (`Vyos.tsx`): Narrowed modal to `max-w-3xl` (centered, less horizontal dead space). Reduced body padding (`p-5 → px-4 py-3`) and footer padding. Cancel/Save buttons more compact (`py-3 → py-2`).

## [v1.4.0-patch.18] - 2026-05-21

### Refactored
- **VyOS Sequences table** (`Vyos.tsx`): Removed accordion — all data now on a single flat line per sequence. Layout: Run button · Name+badge · Command · Router · Interface · Params · Enable toggle · Last run · Clone/Delete. Color-coded left border per command type. Clicking anywhere on the row opens the edit modal.
- **VyOS Edit Modal** (`Vyos.tsx`): Wider (`max-w-4xl`). Header bar collapsed into one horizontal strip: icon · label · Name input (flex-1) · Mode select · Duration select · Close. Removed stacked grid form in favor of the compact single-line header. Consistent `text-[12px]` font size throughout.

## [v1.4.0-patch.17] - 2026-05-21

### Refactored
- **VyOS Sequences** (`Vyos.tsx`): Replaced 3-column card grid with a compact table layout (one row per sequence). Clicking a row expands an inline accordion showing all actions (T+min, command, router, interface, params) with left-border color coding by command type. Controls (Run/Edit/Clone/Delete) use `stopPropagation` so they operate independently of the accordion toggle.
- **VyOS Sequence Edit Modal** (`Vyos.tsx`): Replaced stacked vertical action cards with a horizontal grid table (one action per row). Columns: T+min · Command · Router · Interface · Params · Delete. The Interface column is hidden (shows —) for commands that don't need it (deny-traffic, allow-traffic, clear-all-blocks, show-denied). QoS params (latency/loss/rate) display as three inline mini-inputs.

## [v1.4.0-patch.16] - 2026-05-21

### Added
- **IoT Dashboard** (`Iot.tsx`): Enabled the pencil/edit action on IoT device items in list (compact) mode, matching the edit capability of grid cards.
### Changed
- **Connectivity Performance** (`ConnectivityPerformance.tsx`): Streamlined the probes list view by removing the redundant "View Details" (BarChart3) button on the right, relying entirely on row click to show the detailed modal.

## [v1.4.0-patch.15] - 2026-05-20
### Fixed
- **IoT Advanced Debug Monitor** (`Settings.tsx`, `server.ts`): Moved the historical data collection (last 6 hours / 720 points) from the frontend state to the backend memory. The UI now reliably loads the actual history of system/IoT metrics as soon as you open it, instead of starting from an empty graph and only tracking data while the tab is open.

## [v1.4.0-patch.14] - 2026-05-20
### Fixed
- **Security Modal** (`Security.tsx`): Add "Threat Prevention — Allowed" verdict panel for IPS/EICAR tests that passed. Displays target URL, HTTP response code with label, execution output (bytes downloaded), conclusion and recommended next step. Previously the modal was empty when a threat test was allowed.
- **Security Backend** (`server.ts`): Enrich scheduled EICAR test results with `url`, `command`, `http_code`, `output` and `reason` fields in both allowed and blocked cases. Previously only `{ success, status, endpoint }` was stored, leaving the modal with no data to display.

## [v1.4.0-patch.13] - 2026-05-19
### Fixed
- **IoT Import** (`server.ts`): Call `iotManager.stopAll()` before writing the new device config when importing from a Prisma CSV or Vulnerability Report CSV (non-merge mode). Previously, old devices kept running alongside new ones — when both imports used the same DHCP pool, the new devices could not obtain IP addresses. Cleanup now happens automatically at import time.

## [v1.4.0-patch.12] - 2026-05-19
### Fixed
- **IoT Daemon**: Detect duplicate MAC addresses when starting devices — auto-generate a fresh locally-administered MAC (LAA) if a collision is found, preventing `_sniff_dhcp()` race conditions that caused Vulnerability Report imported devices to never receive a DHCP OFFER when the same MACs were already active from a Device Security Asset import running concurrently.
- **IoT Daemon**: Reduce per-device stagger delay from 2 s/slot to 1 s/slot — 30 devices now boot in ~30 s instead of ~60 s.

## [v1.4.0-patch.0-docs] - 2026-05-12
### Documentation
- **IoT Simulation** 📖 Added complete documentation for `import_prisma_devices.py` in both `IOT_SIMULATION.md` (new Method 3 in device generation section) and `IOT_DEVICE_GENERATOR.md` (full dedicated section with CLI reference, bad behavior logic table, protocol mapping, DHCP fingerprint table, output format, workflow diagram, and updated 3-way comparison table).
- **IoT Simulation** 📸 Added real-world example output (163 devices CSV → 100 by risk → 64 bad-behavior) to illustrate the importer's practical value in customer demo contexts.

## [v1.4.0-patch.11] - 2026-05-19
### Fixed
- **IoT Import Modals** 📱 Wider, scrollable import dialogs for both Device Security Assets and Vulnerability Report importers:
  - `max-w-lg` → `max-w-2xl` (672px) — prevents overflow of long Prisma export filenames (e.g. `cloudsasedemo_vulnerability_detail_..._report.csv`)
  - `flex-col + max-h-[90vh]` on modal container — modal never overflows the screen
  - Content area: `overflow-y-auto` — options scroll independently of header/footer
  - Footer (Cancel / Import button): `shrink-0 + border-t` — always visible, visually separated
  - Filename: `truncate + title={file.name}` — ellipsis on long names, full name on hover

## [v1.4.0-patch.10] - 2026-05-19
### Fixed
- **IoT Import** 🏷️ MAC-address device names now resolved to human-readable profile-based names in both `import_vuln_csv.py` and `import_prisma_devices.py`:
  - `is_mac_like()`: detects `xx:xx:xx:xx:xx:xx` pattern in Device Name field
  - `resolve_device_name()` / updated `make_name()`: fallback chain Profile → Vendor+Model → Vendor+"Device" → "IoT Device"
  - Shared `name_counters` dict per import run: same base name auto-increments (`Raspberry Pi Device #1`, `#2`, `#3`...)
  - Real non-MAC names pass through unchanged

## [v1.4.0-patch.9] - 2026-05-19
### Added
- **IoT Device Cards** 🔍 Description and vulnerability threat intel now displayed on each device card (non-compact mode):
  - **Vuln-imported devices** (`_vuln_meta`): orange threat intel panel with Danger Score badge, CVE count, severity breakdown (Critical/High), Max CVSS, APT group count, ICS-CERT warning, top CVE pills (mono font), APT group names list, OS + Site info
  - **Other devices**: description field shown as inline chip-tags (split by ` | `) or plain italic text
- **Docs** 📖 Updated `IOT_SIMULATION.md`:
  - Added Method 4 — Vulnerability Report Import with full CLI reference, Danger Score formula, expected CSV format, and UI walkthrough
  - New `behavior_type` reference table with cycle/burst/protocol details per attack type (post patch.7 tuning)
  - New Bad Behavior import modes comparison table (Auto vs All vs Percentage vs None) for both importers
  - Auto mode APT/ICS-CERT → behavior_type mapping table
  - Updated all bad behavior timing docs (beacon 10s→45s, dns_flood 15s→60s, etc.)
  - Added Example 7: Full Threat Profile (beacon + port_scan + pan_test_domains)

## [v1.4.0-patch.8] - 2026-05-19
### Added
- **IoT Simulation** 🧨 New **Vulnerability Report** import (Import → Vulnerability Report in IoT toolbar):
  - New script `iot/import_vuln_csv.py` handles Palo Alto CVE/Vulnerability CSV format (one row per CVE per device)
  - Aggregates rows by device (Device Name + IP + MAC), computes a composite **Danger Score** = Risk Score + Critical CVEs×15 + High CVEs×8 + Medium×3 + APT groups×5 + ICS-CERT×10 + Max CVSS×2
  - Selects top N devices by danger score (30 / 50 / 100 / All)
  - APT group associations drive `beacon` behavior; ICS-CERT flag drives `port_scan`; Critical/High CVEs drive `pan_test_domains`
  - Stores CVE metadata in `_vuln_meta` per device (top CVEs, APT groups, ICS flag, danger score)
  - New `POST /api/iot/import-vuln-csv` endpoint in `server.ts`
  - Orange-themed import modal with danger score formula explanation, ICS-CERT count in success banner

## [v1.4.0-patch.7] - 2026-05-19
### Performance
- **IoT Bad Behavior** ⚡ Option B — reduced Scapy raw socket load across all attack handlers to prevent D-state process accumulation under concurrent device load:
  - `dns_flood`: burst 10→**3** queries, sleep 0.5s→1s between, cycle 15s→**60s**
  - `port_scan`: sleep 0.1s→**0.5s** between ports, cycle 30s→**120s**
  - `beacon`: inter-packet 1s→2s, cycle 10s→**45s**
  - `data_exfil`: burst 5→**2** packets, sleep 0.5s→1s between, cycle 20s→**90s**
  - `pan_test_domains`: burst 5→**2** DNS queries, 3→**1** URL targets per cycle, inter-packet 1→2s, cycle 20s→**90s**
  - `random` mix: cycle 5–15s→**20–60s**

## [v1.4.0-patch.6] - 2026-05-19
### Fixed
- **IoT Simulation** 🔢 Device cards are now always sorted by their original sequence index (#1, #2, … #N) regardless of the active state filter (ALL / ACTIVE / QUEUED / IDLE / STOPPED). Previously, the display order was non-deterministic depending on which devices matched the filter.

## [v1.4.0-patch.5] - 2026-05-19
### Added
- **Settings › System** 🔍 New collapsible **IoT Advanced Debug Monitor** section, placed above the Live Docker stats. Polls every **30s** (low-overhead) and stores up to 720 data points in memory (6h coverage). Features 4 time-series charts: Device States (Active/Queued/Idle stacked area), System Health (CPU% · D-state · UDP errors), Traffic Rate (pps · ppm), and Global Experience Score + Voice MOS. Time window selector: **15m / 1h / 6h**. Purple reference lines mark `MaxConcurrent` config changes. Attack Mode (bad behavior) status shown in the toolbar. Designed to capture slow Scapy-induced degradation (D-state process blocking) correlated with concurrency settings.

## [v1.4.0-patch.4] - 2026-05-19
### Fixed
- **IoT Simulation** 🐛 Fixed a critical concurrency starvation bug where devices at the end of the list would never leave the QUEUED state. A proper FIFO queue replaces the map iteration for fairer rotation.
### Added
- **IoT Simulation** 🏷️ Added a persistent absolute device number (e.g., #12) next to each device's name in the UI to easily track devices across filters and states.

## [v1.4.0-patch.3] - 2026-05-19
### Added
- **IoT Simulation** ⏱️ Added cumulative tracking for IoT traffic and state time (Active/Queued/Idle). A beautiful segmented progress bar at the bottom of device cards replaces the old running indicator.

## [v1.4.0-patch.2] - 2026-05-19
### Changed
- **Settings** 🔧 UX: renamed Convergence to Failover in Settings menu for consistency.

## [v1.4.0-patch.1] - 2026-05-18
### Added
- **UI** 📈 Feat: synchronized crosshair + connecting line between Timing & Score charts.

## [v1.4.0] - 2026-05-17
### Changed
- **Release** 🚀 Stable release 1.4.0

## [v1.3.0-patch.106] - 2026-05-17
### Changed
- **IoT** 📱 UX: compact IoT control panel + clickable state filter pills.

## [v1.3.0-patch.105] - 2026-05-17
### Added
- **IoT** 📊 Feat: IoT traffic rate (pps/ppm) in System Health panel.

## [v1.3.0-patch.104] - 2026-05-17
### Performance
- **RTP** ⚡ Perf: replace Scapy with raw UDP socket in rtp.py.

## [v1.3.0-patch.103] - 2026-05-17
### Fixed
- **RTP** 🐛 Fix: revert rtp.py audio to 30ms/33pps (was 20ms/50pps).

## [v1.3.0-patch.102] - 2026-05-17
### Added
- **Voice** 🐶 Feat: watchdog for rtp.py processes in voice_orchestrator.

## [v1.3.0-patch.101] - 2026-05-17
### Fixed
- **IoT** 🐛 Fix: use cached DHCP lease if server unreachable.

## [v1.3.0-patch.100] - 2026-05-17
### Documentation
- **IoT** 📖 Docs: refresh IOT_SIMULATION.md.

## [v1.3.0-patch.99] - 2026-05-17
### Fixed
- **IoT** 🐛 Fix: Shut and Dequeue buttons had no effect.

## [v1.3.0-patch.98] - 2026-05-16
### Fixed
- **IoT** 🐛 Fix: CRITICAL — devices stuck in IDLE/QUEUED, 0 ACTIVE.

## [v1.3.0-patch.97] - 2026-05-16
### Added
- **IoT** ⏱️ Feat: per-device timing info in IoT cards.

## [v1.3.0-patch.96] - 2026-05-16
### Fixed
- **IoT** 🐛 Fix: remove confusing 'Cancel' button on IDLE devices.

## [v1.3.0-patch.95] - 2026-05-16
### Fixed
- **IoT** 🐛 Fix: IoT QUEUED devices never rotating (cycle timers).

## [v1.3.0-patch.94] - 2026-05-16
### Fixed
- **IoT** 🐛 Fix: 3 bugs — MAC normalization, bad behavior none, Clean Mode.

## [v1.3.0-patch.93] - 2026-05-16
### Fixed
- **IoT** 🐛 Fix: IoT UI — QUEUED/IDLE devices no longer show Stopped.

## [v1.3.0-patch.92] - 2026-05-16
### Fixed
- **IoT** 🐛 Fix: IoT semaphore race condition on batch start.

## [v1.3.0-patch.91] - 2026-05-16
### Added
- **IoT** 🚦 Feat: IoT concurrency throttle + live system health.

## [v1.3.0-patch.90] - 2026-05-16
### Added
- **Registry** 🔄 Feat: Registry hot-reload after cloud test / Prisma config save.

## [v1.3.0-patch.89] - 2026-05-16
### Fixed
- **Cloud Target Security — Master Key TEST bug** : Après navigation (ex. Settings → Targets → retour), le champ Master Key se vidait (`cloudMasterKey = ''`). Le bouton TEST envoyait alors `masterKey: ""` au backend au lieu de `undefined`, ce qui empêchait le fallback sur la clé sauvée sur disque → HTTP 401. Fix : `cloudMasterKey.trim() || undefined` pour laisser le backend utiliser `cloud-config.json` quand le champ est vide.
- Ajout de `autoComplete="new-password"` sur l'input pour empêcher l'autofill du navigateur d'injecter une valeur incorrecte dans le champ password vide.
- Placeholder changé en "Leave empty to keep saved key" pour indiquer clairement le comportement attendu.

## [v1.3.0-patch.88] - 2026-05-16
### Added
- **Global Experience Score — sélection des types de probes** : Le score global n'était calculé que sur HTTP/HTTPS et ignorait PING, DNS, UDP, TCP et CLOUD (y compris les probes Stigix Cloud). Désormais, par défaut **tous les types sont inclus**. Un nouveau bloc "Global Experience Score — Probe Types" dans Settings > Probes permet d'activer/désactiver chaque type via des boutons colorés, avec un avertissement orange si des types sont exclus.
- **`connectivity-logger.ts`** : `getStats()` accepte maintenant `globalScoreTypes[]` et filtre dynamiquement les résultats en conséquence. Le compteur HTTP Coverage reste toujours basé sur HTTP/HTTPS uniquement.
- **`server.ts`** : L'API `/api/config/ui` GET et POST supporte maintenant `globalScoreTypes`. Le endpoint `/api/connectivity/stats` lit les types depuis `ui-config.json` et les passe à `getStats()`.

## [v1.3.0-patch.87] - 2026-05-16
### Added
- **Settings.tsx** ⚠️ Validation non-bloquante (Option B) : un badge orange "Not tested" apparaît dans le header Cloud Target Security et un avertissement sous "Save Configuration" de Prisma SASE dès qu'un champ est modifié sans avoir cliqué "Test". Le badge disparaît automatiquement après un test réussi. La sauvegarde reste toujours possible.

## [v1.3.0-patch.86] - 2026-05-16
### Fixed
- **server.ts** 🔗 Normalisation automatique de l'URL du Cloudflare Worker : `https://` est ajouté si absent (ex: `target.stigix.io` → `https://target.stigix.io`), évitant l'erreur "Invalid URL" lors du test de connexion.

## [v1.3.0-patch.85] - 2026-05-16
### Fixed
- **server.ts** 🔧 Les endpoints de test `/api/config/cloud/test` et `/api/security/config/test` lisent maintenant les credentials sauvegardés sur disque (`cloud-config.json`, `prisma-config.json`) comme fallback, résolvant le "Network error" quand aucun champ n'est modifié dans l'UI.
- **server.ts** 🐛 Ajout d'un timeout explicite (`AbortSignal.timeout(10000)`) sur le test Cloudflare Worker. Amélioration du parsing d'erreur Prisma (recherche dans stdout + stderr, détection `ModuleNotFoundError`).

## [v1.3.0-patch.84] - 2026-05-16
### Added
- **Settings.tsx & server.ts** 🔐 Ajout de la validation des "Stigix Master Key" et identifiants "Prisma SASE".
- **Settings.tsx** 🚀 Intégration de boutons "Test" pour vérifier la validité de la clé maître auprès du worker Cloudflare et l'authentification Prisma SASE via `getflow.py`.

## [v1.3.0-patch.83] - 2026-05-16
### Fixed
- **ConnectivityPerformance.tsx** 🎯 Alignement horizontal des graphes Score Over Time et Timing Analysis : les deux axes Y gauches ont maintenant width=50 identique, les zones de dessin démarrent au même pixel.

## [v1.3.0-patch.82] - 2026-05-16
### Added
- **ConnectivityPerformance.tsx** 📈 Global Experience Over Time : carte full-width avec tabs 15m/1H/6H/24H/7D, AreaChart du score global buckété par période, placée entre les KPI et Performance Trends. Le sélecteur de période est partagé avec le reste de la vue.
- **ConnectivityPerformance.tsx** 📊 Per-probe Score Over Time : dans le modal de détail, nouveau graphe LineChart dual-axe (Score couleur type + Latency orange dashed), avec tabs 1H/6H/24H indépendants, placé avant Recent Captures.

## [v1.3.0-patch.81] - 2026-05-16
### Documentation
- **README.md** Version badge mis à jour v1.3.0-patch.80. Ajout de State Persistence dans Features et What's New highlights.
- **docs/IOT_SIMULATION.md** Nouvelle section "State Persistence" : table start/stop → enabled flag → effect at boot.
- **docs/VOICE_SIMULATION.md** Mise à jour "Clean Slate Architecture" → conditionnel selon le toggle State Persistence. Nouvelle section State Persistence.

## [v1.3.0-patch.80] - 2026-05-16
### Improved
- **Settings.tsx** 🏷️ Renomme "Startup Behaviour / Auto-restart" en "State Persistence / Preserve service state across reboots". Les descriptions de chaque toggle reflètent la vraie sémantique : les services reprennent leur état d'avant le reboot, ils ne démarrent pas tous automatiquement.

## [v1.3.0-patch.79] - 2026-05-16
### Fixed
- **server.ts** 🔄 IoT auto-restart on boot now respects the last running state. Start/stop routes (single + batch) now persist `enabled: true/false` in `iot-devices.json`. The boot hook only restarts devices that were actually running (enabled:true) before the shutdown, consistent with Voice behavior.

## [v1.3.0-patch.78] - 2026-05-16
### Improved
- **Settings.tsx** 🔧 4 toggles Startup Behaviour (Traffic, Probes, IoT, Voice) en grille 2x2. Traffic et Probes actifs par defaut (retrocompat). Redesign dark mode : card sobre avec border-border, textes text-text-primary/secondary, lisibles en dark et light mode.
- **Settings.tsx** 🐛 Fix check validite Voice : l'API retourne servers comme une string brute (et non un tableau). Le toggle Voice se debloque maintenant correctement si des serveurs sont configures.
- **server.ts** 🔒 auto_restart_traffic (defaut: true) et auto_restart_probes (defaut: true) dans system-settings.json. Gate startConnectivityMonitor() et traffic force-disable au boot selon les flags.

## [v1.3.0-patch.77] - 2026-05-16
### Improved
- **Settings.tsx** 🔒 Les toggles "Startup Behaviour" (IoT + Voice) sont désormais désactivés avec un message explicatif si aucune configuration valide n'existe (aucun device IoT activé, aucun serveur Voice configuré). Le toggle reste cliquable uniquement si la config est présente et valide. Pendant le chargement, le toggle est en état "pulse" (loading).

## [v1.3.0-patch.76] - 2026-05-16
### Added
- **system-settings.json** 🆕 Nouveau fichier de settings système dédié (`config/system-settings.json`), rétrocompatible (si absent → defaults false = comportement actuel).
- **Settings.tsx** ⚡ Section "Startup Behaviour" proéminente dans l'onglet System Info : 2 toggles pour activer l'auto-restart IoT et Voice au boot.
- **server.ts** 🔄 Hook de démarrage : si `auto_restart_iot=true`, démarre automatiquement les devices IoT activés 15s après le boot du container.
- **voice_orchestrator.py** 🔄 Respect du flag `auto_restart_voice` : ne force plus `enabled=false` au boot si le paramètre est actif, permettant la reprise des appels voix.
- **server.ts** 🛣️ Nouvelles routes `GET/POST /api/config/system-settings`.

## [v1.3.0-patch.75] - 2026-05-16
### Added
- **iot_emulator.py** 📋 Persistance des baux DHCP (RFC 2131 INIT-REBOOT) : chaque IP obtenue par DHCP est sauvegardée dans `/app/config/dhcp_leases.json` (volume persistant Docker).
- **iot_emulator.py** 🔄 Au redémarrage du container, le device tente de reclaimer la même IP via un REQUEST direct (sans DISCOVER) — si le serveur DHCP accepte, même IP garantie.
- **iot_emulator.py** 🛡️ Si le serveur NAK ou ne répond pas (IP hors subnet), fallback automatique sur le DISCOVER classique.
- **iot_emulator.py** 🔒 Si le device n'avait jamais eu d'IP, aucune lease n'est sauvée : comportement inchangé.

## [v1.3.0-patch.74] - 2026-05-16
### Fixed
- **ConnectivityPerformance.tsx** 🐛 Le filtre TimeRange fonctionne maintenant réellement : la limite API est désormais dynamique selon la plage (15m=300, 1h=1500, 6h=5000, 24h=12000, 7d=30000).
- **ConnectivityPerformance.tsx** 🗑️ Suppression des boutons graphTimeRange morts (jamais connectés aux données).
- **connectivity-logger.ts** 🐛 Ajout du case manquant '15m' dans getResults() (existait dans getStats mais pas dans getResults).
- **ConnectivityPerformance.tsx** ⚡ Plage par défaut changée de '24h' à '1h' pour un chargement initial plus rapide.

## [v1.3.0-patch.73] - 2026-05-15
### Changed
- **Iot.tsx** 🗑️ Suppression du widget "Scale & Monitoring" — bruit visuel inutile.
- **Iot.tsx** 📐 Correction de l'alignement du header (min-w-0, flex-shrink, whitespace-nowrap sur les liens).

## [v1.3.0-patch.72] - 2026-05-15
### Fixed
- **Iot.tsx** 🎯 Correction de l'alignement de la barre de sélection dans l'en-tête (flex-shrink-0 + whitespace-nowrap).
- **Iot.tsx** 🔵 Agrandissement du bouton Start/Shut sur les cartes d'appareils (py-3.5, text-sm, Power size=18).

## [v1.3.0-patch.71] - 2026-05-15
### Fixed
- **voice_orchestrator.py** ⏱️ Correction du calcul de `num_packets` pour utiliser l'intervalle de 20ms (0.02s) — les appels durent maintenant exactement la durée configurée.
- **voice_orchestrator.py** 🔧 Passage du paramètre `--stream-type` à `rtp.py` depuis la configuration serveur.

## [v1.3.0-patch.70] - 2026-05-15
### Fixed
- **rtp.py** 🐛 Correction de l'erreur `AttributeError: ssrc` (Scapy utilise le nom de paramètre `sourcesync` au lieu de `ssrc`).

## [v1.3.0-patch.69] - 2026-05-15
### Fixed
- **rtp.py** 🛠️ Correction critique de la gestion des timestamps RTP (incrément de 160 pour l'audio, 900 pour la vidéo) pour la conformité App-ID.
- **rtp.py** 🎲 Randomisation du SSRC pour simuler un véritable équipement de téléphonie/vidéo.

## [v1.3.0-patch.68] - 2026-05-15
### Improved
- **rtp.py** 🎙️ Optimisation du flux audio par défaut (20ms / 160 octets) pour une meilleure reconnaissance App-ID (rtp-audio).
- **rtp.py** 📹 Ajout du support expérimental pour la simulation de flux vidéo (--stream-type video).
- **rtp.py** ⚙️ Calcul dynamique des longueurs d'en-tête IP/UDP pour une conformité protocolaire parfaite.

## [v1.3.0-patch.67] - 2026-05-15
### Documentation
- **IoT Simulation** 📚 Mise à jour de la documentation avec les nouvelles captures d'écran de l'interface d'import.
- **IoT Simulation** 📖 Amélioration du guide d'importation des actifs Device Security.

## [v1.3.0-patch.66] - 2026-05-15
### Changed
- **IoT Simulation** 🤖 Refonte de l'interface d'importation : regroupement des actions dans un menu déroulant unique.
- **IoT Simulation** 📄 Clarification de l'import CSV (Palo Alto Device Security) avec des descriptions détaillées pour guider l'utilisateur.
- **UI/UX** ✨ Amélioration des animations et de la structure visuelle de la barre d'outils IoT.

## [v1.3.0-patch.65] - 2026-05-15
### Fixed
- **rtp.py** 📞 Correction d'un bug d'affichage dans les logs : le port source affichait `31000+N` alors que le code utilisait bien `30000+N`.
- **rtp.py** 🧹 Nettoyage du code source (suppression des blocs commentés obsolètes) et ajout de logs de debug pour la dérivation du port source via le CALL-ID.

## [v1.3.0-patch.64] - 2026-05-13
### Fixed
- **ConnectivityPerformance** 📊 Le graphe de décomposition de latence dans le modal de détail d'un probe utilisait `slice(0, 30)` en dur — remplacé par `slice(0, maxCaptures)` pour respecter le paramètre "Number of Recent Captures" configuré dans Settings
- **Settings** 📝 Texte de la section "History Display Settings" clarifié : précise maintenant que le slider contrôle la table ET le graphe du modal, et que la fréquence des probes (1 min) est fixée côté serveur et ne peut pas être changée depuis l'UI

## [v1.3.0-patch.63] - 2026-05-13
### Added
- **Security History** 🏷️ Dropdown filter renommé : options désormais `URL Filtering`, `DNS Security`, `Threat Prevention`, `C2 Scenario`, `AI Security` et `All Types` (plus clair que `URL Lists` etc.)
- **Security History** 📊 Colonne `Change` renommée en `Delta` — reflète mieux le contenu (variation de statut entre deux runs)
- **URL Test Modal** 🔍 Panel verdict enrichi pour les URL filtering tests :
  - **Allowed** : confirme le code HTTP, indique si la vraie page PANDB Palo Alto a été servie, message rassurant
  - **Blocked** : code HTTP reçu, mécanisme de blocage (in-band block page vs policy drop), catégorie concernée, Next Step vers les logs NGFW

## [v1.3.0-patch.62] - 2026-05-13
### Fixed
- **VyOS History CLI** 🐛 Correction du CLI généré pour `deny-traffic` / `allow-traffic` / `clear-all-blocks` : le mécanisme réel utilise des **routes blackhole statiques avec tag 999** (et non des règles firewall). Les commandes affichées sont maintenant :
  - Block : `set protocols static route <prefix> blackhole tag 999`
  - Unblock : `delete protocols static route <prefix>`
  - Clear all : `delete protocols static route <prefix>` (une par route)

## [v1.3.0-patch.61] - 2026-05-13
### Added
- **VyOS History** 🖥️ CLI accordion expand: click any row in the History table to reveal a dark terminal panel with the exact VyOS CLI commands pushed. Works in both flat and grouped views.
  - New entries store `cli_equivalent` directly in `vyos-history.jsonl` (backend fix in `vyos-scheduler.ts`).
  - Legacy entries (pre-patch.61) fall back to client-side CLI generation from `command + interface + parameters` via `generateCliEquivalent()`.
  - Subtle `>_` indicator on each row lights up cyan when the terminal is open.
  - COPY button clips the commands to clipboard without closing the accordion.

## [v1.3.0-patch.60] - 2026-05-13
### Changed
- **Settings** 📊 Traffic Distribution Overview: redesigned as **dual-zone bar**. Left zone (w-24, fixed) = blue gradient gauge normalized to the heaviest category — preserves visual comparison between groups. Right zone (flex-1) = always 100% filled with app icons/names — zero wasted gray space. The % label moves inside the gauge. Header hint "◀ weight · apps ▶" explains the two zones.

## [v1.3.0-patch.59] - 2026-05-13
### Changed
- **Docs** 🖼️ Reduced screenshot sizes in `docs/IOT_SIMULATION.md` for better readability.

## [v1.3.0-patch.58] - 2026-05-13
### Changed
- **Settings** 📐 Traffic Distribution Overview: reverted 2-column grid in favour of **maximised single-column bars** — label column narrowed `w-56` → `w-32` (128px) giving bars ~80% more horizontal room. Bar height raised `h-5` → `h-7`. App label threshold lowered (icon+text visible at >12% instead of >18%, icon-only at >3% instead of >6%) so more apps show their favicon and name directly in the bar.

## [v1.3.0-patch.57] - 2026-05-13
### Changed
- **Settings** 📐 Traffic Distribution Overview: switched from single-column list to **2-column grid** layout. Reduces vertical space by ~50% (from 17 full-width rows to 9 rows × 2 columns). Label column narrowed from `w-56` → `w-40`, bar height `h-6` → `h-5`, row gap tightened.

## [v1.3.0-patch.56] - 2026-05-13
### Changed
- **IoT** 🏷️ Renamed "Import Prisma CSV" button to **"IoT Security CSV"** — clearer reference to the actual Palo Alto product (Prisma Access → Device Security → IoT Security). Updated button label, modal title, and doc.

## [v1.3.0-patch.55] - 2026-05-13
### Added
- **IoT** 🧬 Prisma CSV import — three enrichment improvements to `import_prisma_devices.py`:
  1. **OS-aware DHCP fingerprinting**: added `OS_DHCP_FINGERPRINTS` dict (Windows → `MSFT 5.0`, iOS → `dhcpcd-9.4.1`, Linux/Embedded → `udhcp`, Enea OSE, FortiOS, macOS). OS fingerprint overrides vendor-based default when `os group` or `OS` column is populated.
  2. **Fix protocol column**: switched from `display_apps` (always empty in real exports) to `Applications` → `display_apps` → `display_protos` fallback chain. Devices now get much richer protocol sets.
  3. **Asset Criticality as secondary bad-behavior signal**: when `ml_risk_level` is missing, `Asset Criticality = Critical|High` triggers bad behavior.
  4. **Enriched description**: now includes OS, risk level, criticality, wire/wireless, and VLAN info.
### Changed
- **Docs** 📖 Updated `docs/IOT_SIMULATION.md` Prisma CSV Import section to document OS-aware DHCP, UI import button, enriched description, and correct CLI examples.

## [v1.3.0-patch.54] - 2026-05-13
### Fixed
- **IoT** 🔤 Prisma CSV import: fixed vendor name duplication in generated device names ("HP HP Computer" → "HP Computer", "Atlas Atlas Copco" → "Atlas Copco Torque Controller"). Added `make_name()` helper that checks if the model string already starts with the vendor first-word (case-insensitive, ignoring punctuation like commas) before prepending it.

## [v1.3.0-patch.53] - 2026-05-13
### Fixed
- **IoT** 🐛 Prisma CSV import: script path now uses `PROJECT_ROOT` (same mechanism as other Python scripts) instead of `__dirname`-relative path. Fixes `No such file or directory` error in Docker where `__dirname = /app` and `../iot/` resolved to `/iot/` instead of `/app/iot/`.

## [v1.3.0-patch.52] - 2026-05-13
### Added
- **IoT** 📥 New **Import Prisma CSV** button in the IoT Simulation header. Uploads a Prisma Access / IoT Security device export CSV, runs `import_prisma_devices.py` server-side, and imports the resulting devices directly — no manual CLI steps required. Options: max devices (30/50/100/All), IoT-only filter, bad behavior mode (Auto from risk level / All / Percentage / None), and Merge vs Replace. Includes client-side CSV header validation to detect invalid or wrong file format before the backend is called.

## [v1.3.0-patch.51] - 2026-05-13
### Fixed
- **Targets** 🐛 Fixed infinite re-appear cycle when deleting a target that was also present in `convergence-endpoints.json` or `voice-config.json`. `deleteTarget()` now removes the host directly from those source files instead of relying on a "promote + disable" workaround that users could break by deleting the disabled entry. The promote+disable path is preserved only for registry (`reg-*`) and env-var-derived targets that cannot be edited locally.

## [v1.3.0-patch.50] - 2026-05-13
### Fixed
- **IoT** 📐 Device cards in the grid view now maintain consistent height whether or not bad behavior badges are shown. The behavior badge container always renders with `min-h-[22px]`, preventing the Start button from shifting down on cards with active attack types.

## [v1.3.0-patch.49] - 2026-05-13
### Fixed
- **Registry** 🛡️ Defense-in-depth self-exclusion in `getPeers()` — node now explicitly skips its own `instance_id` from the peer cache, regardless of whether the registry (local or Cloudflare) filtered it out. Prevents inflated `peer_count`, loopback XFR/Voice/Convergence tests, and self-loops in the topology view.

## [v1.3.0-patch.48] - 2026-05-13
### Changed
- **Traffic Control** 🌐 Renamed `Speedtest` button to `Internet Speedtest` and replaced the `Gauge` icon with `Globe` to clearly distinguish it from the XFR/iperf internal bandwidth test.

## [v1.3.0-patch.47] - 2026-05-13
### Added
- **Traffic Control** ⚡ Added a `Configure Distribution` shortcut button below the Traffic Generation status line. Clicking it deep-links directly to Settings → Traffic Distribution — same mechanism as the "Manage Probes" button.

## [v1.3.0-patch.46] - 2026-05-13
### Fixed
- **Traffic Distribution** 📐 Distribution Overview panel now wrapped in `max-w-7xl mx-auto` to align with the slider blocks below it. Group name column widened from `w-40` (160px) to `w-56` (224px) to prevent truncation of long category names.

## [v1.3.0-patch.45] - 2026-05-13
### Added
- **Traffic Distribution** 🗂️ Category groups are now collapsible — click the header to fold/unfold. App count badge visible in header even when collapsed. Chevron rotates on state change.
### Fixed
- **Traffic Distribution** 🔓 Removed the artificial 4-app limit per group. All apps now render with individual sliders regardless of group size.

## [v1.3.0-patch.44] - 2026-05-13
### Fixed
- **Build** 🐛 Docker build failure: `Cannot find name 'BarChart3'` — added missing `BarChart3` import from `lucide-react` in `Settings.tsx`.

## [v1.3.0-patch.43] - 2026-05-13
### Added
- **Traffic Distribution** 📊 New **Distribution Overview** panel above the sliders — one compact row per category showing a stacked horizontal bar. Each segment is proportional to the app's global traffic weight, displays the app favicon + domain name (adaptive to segment width), and shows a tooltip with exact % on hover.

## [v1.3.0-patch.42] - 2026-05-13
### Fixed
- **Navigation UX** 🧭 The "Manage Probes" button in Digital Experience now correctly selects the **Synthetic Probes** sub-menu when navigating to Settings, instead of defaulting to Traffic Distribution.

## [v1.3.0-patch.41] - 2026-05-13
### Changed
- **Security Dashboard** 🏷️ Unified all test verdict labels under a single vocabulary: `Blocked` / `Allowed` / `Inconclusive` — applies to URL Filtering, DNS Security, EICAR, C2 Scenarios, and AI Security tests.
  - `Enforced` (C2/AI) → displayed as **Blocked** (red)
  - `Bypass` (C2/AI) → displayed as **Allowed** (green)
  - `Inconclusive` and `Completed` added as proper states in the unified `getStatusBadge` component
  - Removed `getAIVerdictBadge` / `getC2VerdictBadge` — all test types now use a single `getStatusBadge`
  - Fixed "Bypass" label in EICAR statistics card and Cloud probe summary → now reads "Allowed"
  - Toast notifications for C2/AI results updated accordingly
- **docs/SECURITY_TESTING.md** 📖 Updated all verdict tables and descriptions to reflect the new Blocked/Allowed vocabulary.

## [v1.3.0-patch.40] - 2026-05-13
### Fixed
- **URL Filtering Tests** 🔍 Added `preDnsCheck` pre-resolution step before every curl URL test. A fast `nslookup -timeout=4` now runs first; if the hostname is unresolvable (NXDOMAIN or DNS timeout), the test immediately returns `dns_error` without launching curl. This eliminates the "first test = misleading 10s CONNECTION_TIMEOUT, second test = correct DNS_RESOLUTION_FAILURE" artifact caused by slow first-query DNS proxy resolution in the container.

## [v1.3.0-patch.39] - 2026-05-12
### Added
- **Security Dashboard** 🔗 The "Requires STIGIX_TARGET_MASTER_KEY" warning on the Stigix Cloud EICAR target is now a clickable link. Clicking it navigates directly to Settings → Cloud Target Security and auto-scrolls to the key configuration panel, eliminating the need for manual navigation.

## [v1.3.0-patch.38] - 2026-05-12
### Changed
- **UI Readability** 🎨 Proportional font scale: bumped base `font-size` from `16px` to `17px` so all rem-based Tailwind sizes (text-xs, text-sm, text-base, KPI numbers) scale ~6% together. Added CSS overrides for hardcoded pixel sizes (`text-[9px]` → 10px, `text-[10px]` → 11px, `text-[11px]` → 12px) to preserve visual hierarchy across widget labels.

## [v1.3.0-patch.37] - 2026-05-12
### Changed
- **UI Readability** 🎨 Dark-mode contrast improvements: brightened `--text-muted` CSS token (from `#64748b` to `#7c8fa8`) for improved legibility of secondary labels. Updated font stack to use native system fonts (SF Pro on macOS, Segoe UI on Windows) for sharper text rendering. Navigation tabs bumped from `text-xs` (12px) to `text-sm` (14px). Accent pills and active tab colors updated to `blue-300`/`purple-300` variants for better contrast on dark backgrounds.

## [v1.3.0-patch.36] - 2026-05-12
### Changed
- **Security Dashboard** 🏷️ Renamed test history table headers for better semantic clarity: "Test #" → "Type" (showing URL/DNS/EICAR/C2/AI badge), "Disposition" → "Result" for more intuitive reading of test outcomes.

## [v1.3.0-patch.35] - 2026-05-12
### Fixed
- **Deploy** 🐛 Corrected `COMPOSE_URL` override in `install-latest-beta.sh` to point to the correct beta compose file instead of the production stable one.

## [v1.3.0-patch.34] - 2026-05-12
### Added
- **Deploy** 🧪 New `install-latest-beta.sh` script for testing pre-release deployments. Uses the `latest` Docker image tag and a dedicated beta compose file to allow safe testing of new features before stable promotion.
### Fixed
- **Deploy** 🔑 Applied `JWT_SECRET` auto-generation fix to `install.sh` to prevent fresh installs from using an empty or default secret.

## [v1.3.0-patch.33] - 2026-05-12
### Fixed
- **Security** 🛡️ Resolved a false-positive "offline" status for EICAR targets. Reachability checks now use the UDP convergence port instead of a generic HTTP probe, eliminating incorrect offline classification for EICAR cloud targets.

## [v1.3.0-patch.32] - 2026-05-11
### Documentation
- **Changelog** 📝 Backfilled CHANGELOG with all patches since `patch.16`, bringing the release history up to date.

## [v1.3.0-patch.31] - 2026-05-11
### Changed
- **IoT Simulation** 🔧 Replaced dynamic local sample generation with a direct download link to a clean, centralized `iot-devices.json` configuration file hosted on GitHub.

## [v1.3.0-patch.30] - 2026-05-11
### Fixed
- **IoT Simulation** 🧹 Sanitized IoT device persistence logic: runtime states (`running` flags and raw execution logs) are now automatically stripped before saving or exporting configurations, preventing config file bloat and import issues.

## [v1.3.0-patch.29] - 2026-05-11
### Refactored
- **IoT Simulation** 🔄 Replaced dynamic local sample generation with a direct GitHub download link for the sample `iot-devices.json`. Renamed the uploaded sample config for clarity.

## [v1.3.0-patch.28] - 2026-05-11
### Added
- **Security Dashboard** ⚠️ Added visual warnings and disabled Cloud EICAR targets when the `STIGIX_TARGET_MASTER_KEY` environment variable is missing, preventing silent execution failures.

## [v1.3.0-patch.27] - 2026-05-10
### Fixed
- **System** 🐛 Resolved a critical Temporal Dead Zone (TDZ) startup crash on fresh installations caused by uninitialized path references in the `fs.writeFileSync` interceptor.

## [v1.3.0-patch.26] - 2026-05-10
### Fixed
- **Security Dashboard** 🎨 Cleaned up test detail modal typography: consistent `curl` command display formatting and removed excessive uppercase styling from modal content.

## [v1.3.0-patch.25] - 2026-05-10
### Fixed
- **Security Dashboard** 🧹 Removed duplicate "Disposition Reasoning" block that appeared twice in the Security Test Details modal.

## [v1.3.0-patch.24] - 2026-05-10
### Fixed
- **Security Dashboard** 🔡 Removed `text-transform: uppercase` from modal content in Security test details for improved readability of long URLs and hostnames.

## [v1.3.0-patch.23] - 2026-05-10
### Fixed
- **Security Dashboard** 🔧 Enriched URL test diagnostic views with explicit `curl` error classification (connection refused, timeout, SSL error, HTTP code) and consistent curl command string display in the execution log.

## [v1.3.0-patch.22] - 2026-05-10
### Added
- **Security Dashboard** 📤 Introduced full Import and Export capabilities for Security Profiles, enabling backup and transfer of custom testing catalogs between Stigix instances.

## [v1.3.0-patch.21] - 2026-05-10
### Fixed
- **Security Framework** 🛡️ Used `EMBEDDED_SECURITY_PROFILE` as fallback in `getSecurityProfile()` when the JSON file is missing or corrupted, preventing a blank security profile on upgrade.

## [v1.3.0-patch.20] - 2026-05-10
### Fixed
- **Security Framework** 🔄 Force-overwrite `security-profile.json` if the file exists but is empty or malformed (e.g. after a failed upgrade), ensuring a valid catalog is always present.

## [v1.3.0-patch.19] - 2026-05-10
### Fixed
- **Security Framework** 🐛 Fixed a `TDZ ReferenceError` (`Cannot access 'X' before initialization`) in `ensureSecurityProfile()` caused by a circular import ordering issue on Node.js startup.

## [v1.3.0-patch.18] - 2026-05-10
### Fixed
- **Security Framework** 🔁 Added automatic `security-profile.json` generation on container upgrade: if the file is absent (first install or upgrade from older version), it is bootstrapped from the embedded catalog without requiring a manual reset.

## [v1.3.0-patch.17] - 2026-05-10
### Added
- **Security Framework** ⚙️ Phase 1 — Externalized the previously hardcoded security test catalog into a standalone `security-profile.json` file. Enables per-instance customization of test targets, categories, and expected verdicts without rebuilding the image.
### Documentation
- **Documentation** 📖 Added a comprehensive Azure deployment guide (`AZURE_INSTALL.md`) covering VM sizing, NSG rules, Docker setup, and one-liner install.

## [v1.3.0-patch.16] - 2026-05-10
### Added
- **Documentation Overhaul** 📖 Massive visual update across all core modules:
    - **Convergence Lab**: Added 5 high-fidelity screenshots documenting live failover monitoring and historical timeline deep-dives.
    - **IoT Simulation**: Added 4 screenshots covering the new device gallery, bad behavior configuration, and real-time Scapy logs.
    - **VoIP Simulation**: Added 4 screenshots illustrating the deterministic source port mapping (31000+) and per-target QoS statistics.
    - **VyOS Control**: Added 6 screenshots showcasing automated impairment missions, sequence editing, and live mission timelines.
- **Documentation Style** 🎨 Harmonized all visual assets with descriptive, premium-style captions for improved technical clarity.
- **README** 📊 Updated Statistics and VoIP counts in the main project gallery to reflect the new documentation depth.

## [v1.3.0-patch.15] - 2026-05-10
### Added
- **Network Status** 🌍 Added a country flag emoji next to the Public IP address in the Network Status widget, derived from a geo-IP lookup, for instant visual identification of the egress region.

## [v1.3.0-patch.14] - 2026-05-10
### Fixed
- **Connectivity Dashboard** 🎨 Fixed vertical alignment of `TYPE` and `STATUS` badge elements in the Connectivity probes table so they align consistently across all row heights.

## [v1.3.0-patch.13] - 2026-05-10
### Fixed
- **Connectivity Dashboard** 📐 Fixed text alignment of metrics values (Avg/Min/Max scores) displayed in the Last Score column to ensure consistent right-alignment and prevent visual misalignment on varying screen widths.

## [v1.3.0-patch.12] - 2026-05-10
### Changed
- **Connectivity Dashboard** 📈 Displayed the `Avg`, `Min`, and `Max` scores directly under the `Last Score` column in the main probes table for immediate visibility.


## [v1.3.0-patch.11] - 2026-05-10
### Changed
- **Connectivity Dashboard** 🎨 Improved the Probe detail modal:
  - Hidden HTTP-specific timing columns (DNS, TCP, TLS, TTFB, HTTP Code) for non-HTTP/CLOUD probes (e.g., PING, UDP) for a cleaner UI.
  - Added a distinct probe type badge directly in the modal title.
  - The entire row in the main dashboard table is now clickable to open probe details.
  - Renamed "Manage Endpoints" button to "Manage Probes".
- **Connectivity Dashboard** 📊 Added underlying data model tracking for minimum and maximum probe scores to support future notification triggers.

## [v1.3.0-patch.10] - 2026-05-09
### Fixed
- **VyOS Engine** 🛡️ Added a fallback mechanism for `deny-traffic` (simple-block) to automatically support mixed fleets of VyOS devices. If a router rejects the modern VyOS 1.4/1.5 syntax (tag as a child of blackhole), the engine will seamlessly catch the 400 error and retry with the legacy syntax (tag as a sibling of blackhole).

## [v1.3.0-patch.9] - 2026-05-09
### Fixed
- **VyOS Engine** 🐛 Fixed an issue where `deny-traffic` (simple-block) failed on newer VyOS versions (1.4/1.5) with a `400 Bad Request`. The API payload now correctly places the `tag` node as a child of the `blackhole` node instead of a sibling, aligning with the updated VyOS CLI syntax.

## [v1.3.0-patch.8] - 2026-05-09
### Changed
- **Security Dashboard** 🎨 Added a "BETA" badge to the **C2 Attack Scenarios** and **AI Security Tests** panels to indicate their new status.
- **Security Dashboard** 📏 Fixed header alignment in the AI Security Tests and C2 Attack Scenarios panels for better visual consistency.

## [v1.3.0-patch.7] - 2026-05-09
### Changed
- **Security Dashboard** 🎨 Refined the detailed test result modal:
    - Renamed **Telemetry Diagnostic** to **Security Test Details** for better clarity.
    - Renamed **Detailed Observation Log** to **Detailed Execution Log**.
    - Renamed **Diagnostic Error Signature** to **Test Error Signature**.
    - Renamed **Cloud Diagnostic** to **Cloud Execution Context**.
    - Renamed the footer button to **Close Details**.
- **Security Dashboard** 🧹 Cleaned up typography and spacing in the detail modal headers.

## [v1.3.0-patch.6] - 2026-05-08
### Added
- **AI Security Tests** 🤖 New dedicated **AI Security** panel in the Security dashboard mirroring the Palo Alto AISA PowerShell simulation script. Includes 5 scenarios: DLP Credit Card extraction, Prompt Injection/Jailbreak, Misfortune Cookie (CVE-2014-9222), EICAR Malware Upload to AI apps, and Volume Traffic Generator (24 AI apps across 6 categories). 🚀
- **AI Security Backend** `POST /api/security/ai-test` and `POST /api/security/ai-test-batch` routes — each scenario runs `curl` against live AI app endpoints (ChatGPT, Grok, Gemini, Perplexity) and aggregates verdicts across all targets.
- **AI Security Scheduler** ⏰ Configurable periodic scheduler for AI Security scenarios — identical to DNS/URL/C2 scheduler controls. Config key: `scheduled_execution.ai`.
- **Verdict System** `Enforced` (green) / `Bypass` (red) / `Completed` (cyan, volume test only) / `Inconclusive` (orange) — inverted logic consistent with C2 module.
- **Security Log** 🏷️ `AIS` badge type (cyan) in the Security Test Log; `AI Security` filter option in the history dropdown.
- **shared/security-categories.ts** `AI_SECURITY_SCENARIOS`, `AI_PRIORITY_APPS`, `AI_VOLUME_APPS` exports with `AISecurityScenario` interface.
- **test-logger.ts** Extended `TestResult` to support `type:'ai'` and status `'completed'`; updated `LogStats` stats counters.
### Documentation
- **docs/SECURITY_TESTING.md** (v3.1) Comprehensive **AI Security Tests** section documenting all 5 scenarios with exact execution sequences, PowerShell script equivalents, verdict rules, troubleshooting guides, and SSL Inspection requirements. 📖

## [v1.3.0-patch.5] - 2026-05-08
### Fixed
- **Build** 🐛 Docker build failed with `TS2304: Cannot find name 'SchedulerControl'` — renamed to the correct `SchedulerSettings` component and widened its `type` prop union to include `'c2'`. Previously the C2 scheduler panel referenced a non-existent component name.
- **Security.tsx** Widened `updateSchedule` function type from `'url' | 'dns' | 'threat'` to `'url' | 'dns' | 'threat' | 'c2'` to resolve implicit `any` TypeScript errors on C2 scheduler callbacks.

## [v1.3.0-patch.4] - 2026-05-08
### Fixed
- **Security Log** 🐛 C2 entries now show badge `C2S` (was incorrectly showing `THREAT`) — root cause: `TestLogger` was receiving `type:'threat'` instead of `type:'c2'` for all c2_scenario entries
- **Security Log** 🐛 C2 disposition now shows `Enforced` / `Bypass` / `Inconclusive` (was showing `Unknown`) — root cause: `TestResult.status` type union didn't include C2 verdict values, and `result` object wasn't reconstructed with full details from logger
- **Test Logger** Extended `TestResult` interface to support `type:'c2'` and status values `'enforced' | 'bypass' | 'inconclusive'`; updated `LogStats` accordingly

### Added
- **C2 Panel** ⏰ C2 Scheduler — configurable interval (5/10/15/30/45/60m) + enable toggle + next run time display, identical to DNS and URL scheduler controls
- **Backend** Scheduled C2 runner (`runScheduledC2Tests`) fires all 7 scenarios sequentially on the configured interval; integrated into `startSchedulers()` with 800ms inter-test delay
- **Backend** `scheduled_execution.c2` added to `DEFAULT_SECURITY_CONFIG` and auto-migration guard for existing configs

## [v1.3.0-patch.3] - 2026-05-08
### Added
- **Security Dashboard** 📋 C2 scenario cards now show the last verdict badge inline (Enforced/Bypass/Inconclusive) — same behavior as DNS and URL cards in the screenshot.
- **Backend** 🔍 Each C2 scenario now produces a detailed step-by-step sequence log in `details.output`, visible in the Telemetry Diagnostic modal. Includes exact command, intent, engine, raw output, and verdict decision per step.
- **Documentation** 📖 New comprehensive `C2 Attack Scenarios` section in `docs/SECURITY_TESTING.md` (v3.0): exact test sequence, PowerShell equivalents, verdict rules tables, per-scenario firewall engine requirements, and full troubleshooting guide for each of the 7 scenarios.

## [v1.3.0-patch.2] - 2026-05-08
### Added
- **Security Dashboard** 🎯 New **C2 Attack Scenarios** panel in the Security page, reproducing the exact 7-step Prisma Access security simulation script (SQL Injection, DNS C2 Infiltration, Greyware DNS, Compromised DNS, Sliver C2 Emulation, EICAR over HTTPS, DNS Tunneling Burst).
- **Backend** 🔌 Two new API routes: `POST /api/security/c2-test` (individual scenario) and `POST /api/security/c2-test-batch` (batch). Each scenario mirrors the PowerShell reference script: `nslookup ... 8.8.8.8` for DNS scenarios, `curl` for HTTP/HTTPS ones.
- **Verdict System** 🚦 Inverted verdict logic for C2 tests: `Enforced` (green) = threat was blocked/sinkholed, `Bypass` (red) = policy gap detected, `Inconclusive` = timeout/error.
- **Security Test Log** 📋 New `C2S` badge type in the log table, dedicated filter option "C2 Scenarios" in the dropdown, and correct "C2 Simulation" label in the Telemetry Diagnostic modal.
- **shared/security-categories.ts** 📦 New `C2_SCENARIOS` export with `C2Scenario` interface including CLI hint commands for each scenario.

## [v1.3.0-patch.1] - 2026-05-05
### Fixed
- **Web Dashboard**: 🐛 Fixed an issue where the `PORT` environment variable specified in `docker-compose.yml` was ignored. The dashboard port is no longer hardcoded to `8080` in `supervisord.conf`, allowing custom port bindings like `- PORT=8085` to work correctly.


## [v1.3.0] - 2026-05-04
### Changed
- **Version Bump**: 🚀 Milestone release bumping the version to 1.3.0. This release consolidates all recent feature additions, VyOS orchestration integrations, and UI enhancements into a stable minor version.

## [v1.2.2-patch.172] - 2026-05-04
### Fixed
- **Web Dashboard**: 🐛 Fixed an issue in the Failover Monitoring (Convergence Lab) view where the stop button for an individual target in the "Stigix Targets" list remained greyed out and unclickable while a test was actively running.

## [v1.2.2-patch.171] - 2026-05-04
### Fixed
- **VyOS Engine**: 🐛 Fixed a bug where `allow-traffic` (simple-unblock) failed with "not blocked (tag 999 not found)" because the REST API parser was incorrectly looking for the `tag` attribute nested inside the `blackhole` presence node instead of as a sibling route attribute.
- **Web Dashboard**: 🧹 Fixed visual clutter in the Sequence Timeline where impairment parameters (latency, loss, rate) were incorrectly rendered for non-QoS actions like `deny-traffic`.
- **Web Dashboard**: 🧹 Fixed the Sequence Editor so that switching an action command (e.g. from `set-qos` to `deny-traffic`) automatically scrubs incompatible parameters from the configuration payload.

## [v1.2.2-patch.170] - 2026-04-30
### Changed
- **Web Dashboard**: 🔎 Enhanced history search. The sequence history search bar now comprehensively filters through human-readable router names, executed commands, target interfaces, parameters, and execution results (errors & status) simultaneously.

## [v1.2.2-patch.169] - 2026-04-30
### Added
- **Web Dashboard**: 🔍 Introduced a dynamic search bar in the VyOS sequence manager to instantly filter sequences by name, router focus, or underlying actions.
- **Web Dashboard**: 🔀 Added intelligent sorting to group sequences by target router, action command type, alphabetical name, or most recently executed.
- **Web Dashboard**: 🔄 Implemented "Clone to Reverse" functionality to automatically generate inverse automation sequences (e.g., swapping `interface-down` for `interface-up`, `set-qos` for `clear-qos`) with a single click.

## [v1.2.2-patch.168] - 2026-04-28
### Added
- **IoT DHCP**: In-kernel **BPF filter** (`udp src port 67 dst port 68`) replaces slow Python `lfilter` for DHCP packet capture — runs in the kernel before Python, no more missed ACKs under load. `stop_filter` terminates sniff immediately on XID match. ⚡
- **IoT DHCP**: **OFFER-without-ACK fallback** — 3-level hierarchy:
  1. ✅ Full ACK received → IP confirmed from DHCP server (best)
  2. 🟡 OFFER received but ACK timed out (unicast ACK dropped by kernel, DHCP snooping, etc.) → uses offered IP + detects host gateway from `ip route show default` → sends gratuitous ARP
  3. ❌ No OFFER at all → device stays silent until renewal loop retries
- **IoT DHCP**: `_get_host_gateway()` helper reads the host routing table as gateway fallback when no DHCP ACK is available. 🌐
- **IoT DHCP**: `_sniff_dhcp()` reusable helper shared by OFFER and ACK capture steps.
- **IoT DHCP**: `_dhcp_attempt()` now returns `'ack_ok' | 'offer_no_ack' | 'no_offer' | 'error'` instead of `bool` for full fallback context. 🔄

## [v1.2.2-patch.167] - 2026-04-28
### Fixed
- **IoT DHCP**: `self.ip` was assigned at REQUEST time (from the OFFER) before ACK confirmation. If ACK timed out, the stale offered IP leaked into `self.ip` — `_boot_sequence()` saw a non-null IP and started protocol threads with a ghost IP and no gateway (`HTTP SYN to None:80`). 🐛
  - Fix: removed premature `self.ip = dhcp_offered_ip` from REQUEST block.
  - `self.ip` is now exclusively set at line `msg_type == 5` (ACK confirmed).
  - `do_dhcp_sequence()` explicitly resets `self.ip = None` and `self.gateway = None` after all retries exhaust without success.

## [v1.2.2-patch.166] - 2026-04-28
### Fixed
- **IoT Daemon**: `SyntaxError: name 'ENABLE_BAD_BEHAVIOR' is assigned to before global declaration` crashing the daemon on Python 3.12. 🔥
  - Root cause: two `global ENABLE_BAD_BEHAVIOR` declarations in different `elif` branches of the same `daemon_loop()` function.
  - Fix: moved the single `global ENABLE_BAD_BEHAVIOR` declaration to the very top of `daemon_loop()`, removing the per-branch declarations.

## [v1.2.2-patch.165] - 2026-04-28
### Fixed
- **IoT Bad Behavior**: Added early exit guard inside inner loops for all remaining behavior types — Clean Mode now stops ALL attack traffic within < 0.5s of clicking the button. 🛑
  - **C2 Beacon**: between DNS send and HTTP send (was waiting 1s)
  - **Data Exfil**: inside the 5-packet upload burst (was waiting 0.5s per packet)
  - **PAN Test DNS**: inside the 5-query burst (was waiting 1s per query)
  - **PAN Test URL**: inside the 3-URL burst (was waiting 2s per URL)

## [v1.2.2-patch.164] - 2026-04-28
### Fixed
- **IoT Bad Behavior**: `disable_bad_behavior` daemon command was missing `global ENABLE_BAD_BEHAVIOR` declaration → Python created a local variable that disappeared immediately, leaving the global flag `True`. Clean Mode appeared to activate in the UI but had zero effect — devices stopped then restarted would still launch attacks. 🐛
- **IoT DNS Flood**: Added early exit inside the 10-query burst loop — thread stops within 0.5s of clean mode toggle instead of finishing the full burst. ⚡
- **IoT Port Scan**: Same early exit inside the 10-port scan loop — stops within 0.1s. ⚡

## [v1.2.2-patch.163] - 2026-04-28
### Performance
- **IoT Daemon**: Staggered device boot — each new device waits `(index × 2s + 0–1s jitter)` before calling `start()`. 30 devices spread over ~62 seconds instead of simultaneously → eliminates DHCP Discover storm on the router. ⏳
### Fixed
- **IoT Boot Sequence**: Refactored `start()` into a `_boot_sequence()` inner function:
  1. DHCP runs **blocking** (no more `time.sleep(2)` hack)
  2. If no IP after DHCP → abort silently, protocol threads and bad behavior **do NOT start**
  3. Protocol threads start only after IP is confirmed
  4. Bad behavior starts only after IP is confirmed — eliminates `💀 RANDOM MIX started` with no IP or gateway

## [v1.2.2-patch.162] - 2026-04-28
### Added
- **IoT**: Global **Bad Behavior toggle** button (`🗡️ Clean Mode` / `💀 Attack ON`) in the IoT filter bar — enables or disables attack mode across all configured devices in one click without restarting. 🔴
- **IoT Filter**: Search field now matches **MAC addresses** — type any OUI prefix or full MAC to filter devices. 🔍
### Fixed
- **DHCP**: Retry logic upgraded to **3 full attempts** with exponential backoff (2s, 4s between retries). Each attempt re-runs the full Discover→Offer→Request→ACK cycle. Timeout per phase raised to 4s. Eliminates fallback to hardcoded `192.168.207.x`. 🔄
- **DHCP**: Bad behavior threads now respect the global `ENABLE_BAD_BEHAVIOR` flag — toggling clean mode stops attack traffic on the next loop iteration without device restart. ✅

## [v1.2.2-patch.161] - 2026-04-28
### Performance
- **IoT Architecture**: Migrated from **N processes (1 per device)** to a single persistent Python daemon managing all devices as internal threads. 🚀
  - RAM: ~600MB (30 devices) → ~50MB. CPU overhead dramatically reduced.
  - Practical device limit: ~15–20 → **100+ devices** on the same container.
  - Single process reads JSON commands from stdin: `start`, `stop`, `stop_all`, `status`, `enable_bad_behavior`, `disable_bad_behavior`.
  - All UI events (`device:log`, `device:stats`, `device:started`, `device:stopped`) unchanged — fully transparent to the frontend.
- **IoT Daemon**: Exponential backoff restart strategy in `iot-manager.ts` — 5 max retries (2s→4s→8s→16s→30s), re-sends start commands for all tracked devices on recovery. 🔁
- **IoT UI**: Persistent red banner displayed when daemon gives up after 5 crash-restart cycles. 🔴

## [v1.2.2-patch.160] - 2026-04-28
### Added
- **IoT DHCP**: `BOOTP` broadcast flag (`0x8000`), explicit `htype=1` / `hlen=6`, DHCP Option 57 (`max_dhcp_size=1500`) for realistic network stack fingerprinting. 📡
- **IoT ARP**: Gratuitous ARP (`is-at`) sent immediately after DHCP ACK — critical MAC↔IP binding signal for Prisma IoT Security classification. 📣
- **IoT DHCP**: ARP thread now waits for valid IP+gateway from DHCP before initiating requests. ⏳
### Fixed
- **IoT Bad Behavior**: Bad behavior threads skip gateway-targeted actions when gateway has not been learned yet (no more spurious traffic to unrelated IPs). 🛡️

## [v1.2.2-patch.159] - 2026-04-28
### Fixed
- **IoT UI**: Replaced vendor `<select>` dropdown with a free-text `<input>` field — vendor names from imported JSON (e.g., "Apple Inc.", "VMware, Inc.") are now preserved instead of defaulting to "Generic". ✅
- **IoT Emulator**: Default gateway changed from hardcoded `192.168.207.1` to `None` — emulator now waits for the gateway address from the DHCP ACK dynamically. 🌐

## [v1.2.2-patch.158] - 2026-04-28
### Changed
- **IoT Import**: Removed `ip_start` field from `import_prisma_devices.py` JSON export — devices now use the site DHCP server exclusively, no subnet assignment. 🔄

## [v1.2.2-patch.157] - 2026-04-28
### Added
- **IoT Import**: `--max-devices N` option on `import_prisma_devices.py` — limits generated output to the top N highest-risk devices (default 30, sorted by risk score descending). 📋
### Documentation
- Updated `generate_iot_devices.md` with `--max-devices` option reference. 📚

## [v1.2.2-patch.156] - 2026-04-28
### Fixed
- **API**: Increased `express.json()` body limit to `10mb` to support large IoT configuration file imports. 🛠️

## [v1.2.2-patch.155] - 2026-04-27
### Added
- **Cloudflare Worker**: Integrated advanced latency scenario controls from the Cloudflare Worker into the Stigix dashboard — selectable patterns (flap, wave, random) directly from the UI. ☁️⏱️

## [v1.2.2-patch.154] - 2026-04-27
### Added
- **Voice/RTP**: Full legacy behavior emulation in RTP debug mode — `tos=0`, randomized source port for DPI bypass during media classification testing. 🎙️

## [v1.2.2-patch.153] - 2026-04-27
### Fixed
- **Voice/RTP**: Debug logs from `rtp.py` forwarded to `stderr` to prevent orchestrator `stdout` capture from mixing log and data streams. 🛠️

## [v1.2.2-patch.152] - 2026-04-27
### Added
- **Voice/RTP**: DEBUG mode in `rtp.py` — strips CID prefix from RTP payload to support DPI media classification by Prisma Access. 🔬

## [v1.2.2-patch.151] - 2026-04-27
### Fixed
- **VyOS Control**: Improved unblock error handling when IP is part of a larger subnet — displays actionable error message instead of silent failure. 🛡️

## [v1.2.2-patch.150] - 2026-04-27
### Added
- **VyOS Control**: Detailed error messages from the VyOS API are now surfaced directly in the history view for faster troubleshooting. 📋

## [v1.2.2-patch.140] - 2026-04-27
### Fixed
- **Target Manager**: Resolved resource leak where temp files were not deleted when `curl` threw an exception during probe execution. 🧹

## [v1.2.2-patch.139] - 2026-04-27
### Added
- **System**: Automated rolling backups for all configuration files — prevents data loss on container restart or corruption. 💾
- **DevOps**: Added Docker logging limits to prevent unbounded log file growth. 🐳

## [v1.2.2-patch.138] - 2026-04-26
### Changed
- **System**: Increased JSONL log retention to **10,000 lines** per file for better historical coverage. 📋

## [v1.2.2-patch.137] - 2026-04-26
### Added
- **System**: Automated log rotation — growing log files are pruned automatically to prevent disk exhaustion. 🗂️
### Fixed
- **System**: Corrupted counter parsing in log rotation logic. 🛠️

## [v1.2.2-patch.136] - 2026-04-26
### Fixed
- **Cloud Probes**: Validation now blocks saving Cloud Probe configuration if Master Key or TSG ID is missing — prevents silent misconfiguration. 🔐

## [v1.2.2-patch.135] - 2026-04-26
### Added
- **Connectivity UI**: Timing Analysis area chart now available for **CLOUD probes** (DNS, TCP, TLS, TTFB breakdown). 📊

## [v1.2.2-patch.134] - 2026-04-26
### Added
- **Connectivity UI**: DNS, TCP, TLS, and TTFB columns added to the **Recent Captures** table for detailed timing visibility. 📋

## [v1.2.2-patch.133] - 2026-04-26
### Fixed
- **Connectivity UI**: IP Address and HTTP status code now correctly mapped and displayed for CLOUD probes in the Recent Captures table. 🛠️

## [v1.2.2-patch.132] - 2026-04-26
### Changed
- **Cloud Probes**: Replaced `fetch()` with `curl` for CLOUD probe execution — exposes granular DNS/TCP/TLS/TTFB timing metrics unavailable via the Fetch API. ⚡

## [v1.2.2-patch.131] - 2026-04-26
### Added
- **Probe Configuration**: TCP/UDP placeholder text and helper hints added to the Probe Configuration modal for better user guidance. ℹ️

## [v1.2.2-patch.130] - 2026-04-26
### Added
- **Cloud Targets**: Subdomains added to Cloudflare Target URLs to support granular SD-WAN application steering and traffic classification. 🌐

## [v1.2.2-patch.129] - 2026-04-26
### Added
- **Reachability**: Concurrent processing and a **3-retry mechanism** added to all target reachability checks for improved accuracy. ⚡

## [v1.2.2-patch.128] - 2026-04-26
### Added
- **Targets UI**: Search bar and scrollable container added to the targets list — supports large numbers of targets without overflow. 🔍

## [v1.2.2-patch.127] - 2026-04-26
### Changed
- **Failover UI**: Rearranged failover header layout; improved Play/Stop visual states for clearer mission control UX. ✨

## [v1.2.2-patch.126] - 2026-04-26
### Fixed
- **Security Score**: Fixed a React Hook conditional rendering violation in `ScoreDetails` causing a UI crash on mount. 🛠️

## [v1.2.2-patch.125] - 2026-04-26
### Fixed
- **Security Score**: Resolved TypeScript and import errors introduced during the UI refactor. 🛠️

## [v1.2.2-patch.124] - 2026-04-26
### Changed
- **Security Score**: Reorganized `ScoreDashboard` layout — Gap Analysis integrated directly into Security panels for a unified view. 📊

## [v1.2.2-patch.123] - 2026-04-26
### Changed
- **UI**: Refinements for Speedtest and Failover modules — improved visual hierarchy and interactive states. ✨

## [v1.2.2-patch.122] - 2026-04-26
### Changed
- **Failover & Security UI**: UX refinements for target management and operational state display. ✨

## [v1.2.2-patch.121] - 2026-04-25
### Added
- **Security Score**: **Threat Prevention Score** widget — tracks EICAR test outcomes alongside URL and DNS scores in the Score Dashboard. 🛡️

## [v1.2.2-patch.120] - 2026-04-25
### Added
- **Security Score**: **Latest Changes** timestamps now include full date context for cross-day comparisons. 📅

## [v1.2.2-patch.119] - 2026-04-25
### Added
- **Failover & Voice**: Individual **Play buttons** on each target card for direct single-target test launch. ▶️

## [v1.2.2-patch.118] - 2026-04-25
### Fixed
- **Security**: Scheduled EICAR tests now correctly save and execute against multiple configured targets. 🛠️

## [v1.2.2-patch.117] - 2026-04-25
### Added
- **Security**: Multi-target EICAR testing UI — select multiple Stigix targets for simultaneous threat prevention validation. 🎯

## [v1.2.2-patch.116] - 2026-04-25
### Added
- **Targets**: **Export and Import** functionality for the Targets Registry — back up and restore all configured targets as JSON. 📤📥

## [v1.2.2-patch.115] - 2026-04-25
### Added
- **Speedtest**: Quick launch **Play button** on Speedtest target cards for instant single-click test execution. ▶️

## [v1.2.2-patch.114] - 2026-04-25
### Changed
- **Speedtest UI**: Unified target selection with **radar ping animations** — active reachability state displayed per target. 📡

## [v1.2.2-patch.113] - 2026-04-25
### Changed
- **Targets UI**: Improved reachability indicator visibility — clearer color coding and animation for online/offline/checking states. ✨

## [v1.2.2-patch.112] - 2026-04-25
### Fixed
- **Targets**: Fixed reachability ping payload key mismatch causing incorrect reachability states. 🛠️

## [v1.2.2-patch.111] - 2026-04-25
### Added
- **Targets**: Global **target reachability monitoring** — all targets are continuously pinged and status is displayed in real-time across all modules. 📡

## [v1.2.2-patch.110] - 2026-04-25
### Fixed
- **CI/CD**: Retried build after GitHub transient 502 error. 🔄

## [v1.2.2-patch.109] - 2026-04-25
### Fixed
- **Failover**: Resolved TypeScript syntax error introduced during failover refactor. 🛠️

## [v1.2.2-patch.108] - 2026-04-25
### Added
- **Failover**: Auto-populate targets from the Targets Registry; live reachability checks before test execution. 🎯⚡

## [v1.2.2-patch.107] - 2026-04-25
### Fixed
- **Speedtest**: Clarified Stigix target host field and documented `xfr` binary dependency in the UI. 📋

## [v1.2.2-patch.106] - 2026-04-25
### Added
- **Topology**: Toggle branch gateway nodes between **Hub** and **Branch** roles directly in the topology overlay. 🗺️

## [v1.2.2-patch.105] - 2026-04-25
### Changed
- **Registry**: Updated base URLs for registry and target services to `stigix.io` domain. 🌐

## [v1.2.2-patch.104] - 2026-04-25
### Fixed
- **Traffic History**: Fixed spike artifacts in traffic history chart; corrected time range filter logic. 📈🛠️

## [v1.2.2-patch.103] - 2026-04-24
### Added
- **Security Score**: Score Trend chart **time range selector** (1h / 6h / 24h) + dynamic dot sizing based on data density. 📊

## [v1.2.2-patch.102] - 2026-04-24
### Added
- **Security Score**: **Δ CHG toggle** on Score Trend chart — highlights score delta from the previous data point directly on the chart. 📈

## [v1.2.2-patch.101] - 2026-04-24
### Added
- **Security Score**: Score Trend chart with configurable time range and improved dot rendering for dense data sets. 📊

## [v1.2.2-patch.100] - 2026-04-22
### Refactored
- **Target Worker Auth**: Removed `SHARED_KEY` / `STIGIX_TARGET_SHARED_KEY` — `MASTER_SIGNATURE_KEY` is now the only supported authentication method. Derived key per request: `SHA256(TSGID:MASTER_KEY)`. Worker falls through to open-access if no master key is configured. 🔐
- **target-manager.ts**: Removed `STIGIX_TARGET_SHARED_KEY` env fallback and the PoC derived key (`SHA256(tsg:clientId:stigix-v1)`). Clear warnings logged when key is missing. 🧹
### Changed
- **docker-compose.yml**: Removed `STIGIX_TARGET_SHARED_KEY` env variable. 🐳
- **install.sh**: Removed `STIGIX_TARGET_SHARED_KEY` from generated `.env` template.
- **docs**: Updated `ENVIRONMENT_VARIABLES.md` and `.env.example` to reflect single-key auth model. 📚

## [v1.2.2-patch.99] - 2026-04-22
### Performance
- **Traffic Generator**: Added `--ipv4` flag to all `curl` calls. Host has no IPv6 route — without this, curl tried all AAAA addresses first (each failing with "Network is unreachable") before falling back to A records, wasting 1–2s per request on dual-stack destinations. ⚡

## [v1.2.2-patch.98] - 2026-04-22
### Fixed
- **Traffic Rate Card**: `currentRpm` was never persisted — Traffic Rate always showed `0` on browser refresh. Now seeded from the last history entry on init and written to `localStorage` as `stigix_rpm_cache` on every update. 📊
- **History Writer**: The 60s snapshot collector (`traffic-history.jsonl`) was reading `stats.json` directly (the old single-client file) instead of calling `aggregateStats()`. With multi-client traffic, this recorded ~1/N of actual traffic, causing chart totals to diverge from stat cards and seeding wrong RPM on refresh. Fixed to use `aggregateStats()` consistently. 🛠️
- **Rotation**: Replaced `exec(wc -l / tail)` in history rotation with pure `fs` to avoid exec buffer limit issues.

## [v1.2.2-patch.97] - 2026-04-22
### Added
- **Dashboard Persistence**: Stats and chart history now survive browser refresh via `localStorage` caching. 💾
  - `stats` initialized from `stigix_stats_cache` on load — no flash to zero on refresh.
  - History cached per time-range key (`stigix_history_1h/6h/24h`, last 300 points).
  - `fetchHistory()` and live `processStats()` both write to localStorage on every update.
  - Switching time ranges immediately shows the cached history while the API loads.

## [v1.2.2-patch.96] - 2026-04-22
### Fixed
- **Traffic Control Dashboard**: Switching to another tab caused the entire Traffic Control view (including `LineChart`) to unmount. On return, recharts re-animated the line from zero. Fixed by keeping the dashboard always mounted in the DOM with CSS `hidden` class — component never unmounts. 🔒
- **Chart**: Added `isAnimationActive={false}` on the `Line` component as a safety net against edge-case remounts.

## [v1.2.2-patch.95] - 2026-04-22
### Fixed
- **Polling Intervals**: Tab switching triggered a full teardown and restart of all polling intervals because `view` was in the main `useEffect` dependency array. Split into two separate effects — initialization (runs once on login) and view-specific polling — preventing interval churn on navigation. ⏱️

## [v1.2.2-patch.94] - 2026-04-22
### Fixed
- **Chart Axes**: Y/X axis labels were invisible in light mode. SVG elements inside recharts cannot inherit CSS custom properties. Replaced dynamic `var(--color-text-muted)` with concrete `#64748b` (neutral slate). 🎨
- **Stats Aggregation**: Implemented 3-minute recency filter in `aggregateStats()` — only stats files modified within the last 3 minutes are included, preventing stale files from previous container runs or crashed workers from polluting totals. 🧹
- **Density Default**: Stop API endpoint now explicitly resets `client_count` to `1` on disk, ensuring the UI slider correctly reflects the state on fresh startups. 🎛️

## [v1.2.2-patch.93] - 2026-04-22
### Fixed
- **Dashboard API**: `/api/admin/system/dashboard-data` was reading `stats.json` (legacy single-client file) directly instead of calling `aggregateStats()`. Multi-client stats were never reflected in the stat cards. 🛠️

## [v1.2.2-patch.92] - 2026-04-22
### Fixed
- **Traffic Generator**: `STATS_FILE` variable was assigned before `CLIENTID` was set — all workers wrote to `stats-.json` (empty suffix) instead of their own `stats-client-XX-YYY.json` file. Fixed initialization order. 🐛

## [v1.2.2-patch.91] - 2026-04-22
### Fixed
- **Traffic Generator**: `getWeightedApp()` was called inside a `$(...)` subshell for process detection — the app cache array built inside never persisted to the parent shell, so `jq` ran on every single request. Refactored to use an internal PID registry and moved cache initialization to the parent scope. ⚡
- **Backend**: Fixed `maxBuffer` crash in `exec()` calls when log output exceeded the Node.js default buffer limit. 🛠️

## [v1.2.2-patch.90] - 2026-04-22
### Fixed
- **Traffic Generator**: Replaced `pgrep` (unreliable for detecting worker processes by name) with an internal PID registry array in the master loop, ensuring accurate worker count tracking and scale-up/scale-down decisions. 🔄

## [v1.2.2-patch.89] - 2026-04-22
### Performance
- **Traffic Generator**: Three targeted optimizations for density scaling: pre-cached application list, reduced sleep granularity for faster ramp-up, and improved worker lifecycle management. ⚡

## [v1.2.2-patch.88] - 2026-04-22
### Fixed
- **Traffic Generator**: Stabilized multi-client scaling logic and fixed stats aggregation across parallel worker processes. 🛠️

## [v1.2.2-patch.87] - 2026-04-22
### Added
- **Traffic Generator**: Multi-client scaling — the master process dynamically spawns/terminates worker instances based on the configured `client_count` density slider. Each worker writes its own `stats-client-XX-YYY.json` file. Workers are identified by a shared session suffix. 📈
- **Dashboard**: Traffic Density slider (1–10 parallel clients) and Traffic Speed slider exposed in the Traffic Control panel. 🎛️

## [v1.2.2-patch.82] - 2026-04-22
### Added
- **Security Score**: Min/max score display on gauge cards. 📊
- **Security Score**: "Change" column in test result tables showing delta vs. previous run.
- **Security Score**: "Changes Only" filter to focus the result list on categories that shifted status.
- **Security Score**: 24h score trend visualization. 📈

## [v1.2.2-patch.75] - 2026-04-21
### Changed
- **Security Score**: Added score description subtitles on each gauge card — URL Score explains "Weighted % of malicious URL categories correctly blocked by firewall", DNS Score explains "Weighted % of malicious DNS domains correctly blocked or sinkholed". 📝
- **Security Score**: Added `ⓘ` tooltip on the BASELINE label explaining the purpose of pinning a reference run and how gap alerting works. 💡

## [v1.2.2-patch.74] - 2026-04-21
### Added
- **Security Score**: Added **Latest Changes** panel — client-side diff between the two most recent consecutive runs per type (URL/DNS). Shows exactly which categories changed status with `↓ GAP` / `↑ FIXED` / `CHG` badges and a time range. No baseline required. 🔍
- **Security Score**: Chart dot decimation — dots now only appear every 5-minute window to prevent clutter when tests run every minute. The score line itself still renders all data points. ⚡

## [v1.2.2-patch.73] - 2026-04-21
### Added
- **Security Score**: Run markers on the Score Trend chart — colored dots (🟣 URL, 🔵 DNS) appear at each actual test execution. Scheduled runs display an additional outer ring to distinguish them from manual runs. 📍
- **Security Score**: Rich custom chart tooltip showing exact date/time, trigger type (▶ Manual / 🕐 Scheduled), and both URL+DNS scores on hover. 🎯
- **Security Score**: Legend in chart header: `● URL  ● DNS  ○ Scheduled`. 📊

## [v1.2.2-patch.72] - 2026-04-21
### Fixed
- **Security Score**: Fixed `ScoreDashboard` not showing any data — all 5 `fetch()` calls were missing `Authorization: Bearer <token>` headers, causing silent 401 responses. Added `token` prop to `ScoreDashboard`, passed from `Security.tsx` parent. 🔐

## [v1.2.2-patch.71] - 2026-04-21
### Fixed
- **Security Score**: Fixed `runId` missing from `TestResult` interface in `test-logger.ts`. TypeScript was silently dropping the `runId` field on every logged entry, making score grouping impossible — `generateRunScore()` always found 0 results and returned early. 🛠️

## [v1.2.2-patch.42] - 2026-04-17
### Changed
- **Settings UI**: Restructured the Custom Probe Configuration form layout. Upgraded from a cramped 4-column layout into a spacious 2-column grid layout spanning two rows to completely eliminate tight text wrapping. 📐

## [v1.2.2-patch.41] - 2026-04-17
### Added
- **Probes**: Implemented dynamically configurable probe frequencies natively within the Settings UI (tunable from `30s` to `3600s`). ⏱️
- **Backend Engine**: Demolished the legacy 60-second blocking scheduler and deployed a non-blocking asynchronous multiplexer. Probes now execute simultaneously relying on their precise individual intervals without overlapping or blocking! 🚀

## [v1.2.2-patch.40] - 2026-04-17
### Added
- **Speedtest**: Enforced a dynamic 10s minimum and 300s maximum duration constraint on the UI, coupled with clear visual indicator text `MIN 10 — MAX 300` right above the input field to perfectly align user expectations. ⏱️

## [v1.2.2-patch.39] - 2026-04-17
### Added
- **Settings UI**: Re-styled the Probe form, injecting an explicit `MIN 1000 — MAX 60000` helper text directly opposite the Timeout label for superior transparency. ✨

## [v1.2.2-patch.38] - 2026-04-17
### Added
- **Probes**: Introduced an editable `Timeout (ms)` property natively into the Synthetic Probes UI builder, giving users maximum tuning control over execution limits. ⚙️
- **Probes**: Injected a bulletproof `1000ms` safe-minimum limit to protect the backend bash-level tools from zero-timeout infinite execution traps. 🛡️

## [v1.2.2-patch.37] - 2026-04-17
### Added
- **Convergence Dashboard**: Added Live Packet Loss tracking chart to the convergence timeline display. 📉
### Changed
- **Convergence Dashboard**: Compressed the left outage stats panel to dynamically increase the horizontal charting space for better timeline analysis. ✨

## [v1.2.2-patch.36] - 2026-04-17
### Fixed
- **Speedtest**: Fixed an issue where the speedtest graph X-axis would stall after 60 seconds by modifying the sliding window array logic and dynamically expanding it up to 300 seconds (5 minutes). 📈

## [v1.2.2-patch.35] - 2026-04-16
### Added
- **Probes**: Enriched custom connectivity export (`connectivity-custom.json`) with an `effectiveUrl` field for CLOUD probes, providing administrators with the exact signed URLs and credentials used by the engine. 🔍

## [v1.2.2-patch.31] - 2026-04-16
### Added
- **Cloud Targets**: Implemented dynamic subdomain routing for custom SaaS applications (e.g., `slow-saas`). 🌩️

## [v1.2.2-patch.30] - 2026-04-16
### Added
- **Cloud Targets**: Introduced Cloud Target Security UI directly into the Target Controller tab. 🛡️

## [v1.2.2-patch.29] - 2026-04-16
### Added
- **Cloud Targets**: Exposed a global, configurable delay override parameter allowing custom synthetic simulation of long-polling and sluggish applications across all cloud scenarios. ⏱️

## [v1.2.2-patch.28] - 2026-04-15
### Added
- **Probes**: Injected highly detailed diagnostics and connectivity probe logging for advanced troubleshooting. 📝

## [v1.2.2-patch.27] - 2026-04-15
### Fixed
- **UI**: Modified probe management lists so that action buttons are permanently visible, eliminating browser compatibility issues with CSS hover states. 🖱️

## [v1.2.2-patch.26] - 2026-04-15
### Fixed
- **DevOps**: Restored accurate `stigix` container renaming schemes and fixed security CLI command executions. 🐳

## [v1.2.2-patch.25] - 2026-04-15
### Added
- **Probes**: Enhanced frontend visibility of Synthetic probe execution URLs. 🌐

## [v1.2.2-patch.24] - 2026-04-14
### Fixed
- **SLS Integration**: Temporarily isolated and disabled the SLS/Prisma API enrichment check due to connectivity stabilization. 🛡️

## [v1.2.2-patch.23] - 2026-04-14
### Fixed
- **Build**: Resolved `TS6133` TypeScript build failures by eliminating unused `onVersionUpdate` property bindings. 🛠️

## [v1.2.2-patch.22] - 2026-04-12
### Changed
- **Performance Dashboard**: Harmonized background probe execution frequencies and introduced a user-configurable history timeline display for cleaner analysis. ⏱️

## [v1.2.2-patch.21] - 2026-04-10
### Added
- **Website**: Launched the official product website at `stigix.io` with a full SEO pass, including meta tags, Open Graph cards, and JSON-LD structured data. 🌐✨
- **Website**: Integrated automated sitemap and robots.txt for search engine discovery.
- **Probes**: Implemented advanced payload parsing for custom test configurations and forced full URL display for all probe types. 🔗
### Fixed
- **Website**: Resolved Cloudflare Pages infinite loop caused by incorrect `_redirects` rules and updated all canonical URLs to the `.io` domain. 🛠️

## [v1.2.2-patch.19] - 2026-04-09
### Added
- **Probes**: Introduced the **Advanced Stigix Probes UI Builder**, enabling granular configuration of custom test hooks and advanced network parameters. 🛠️
### Fixed
- **Settings**: Resolved a critical TypeScript build error in `Settings.tsx` caused by redundant unused variables.

## [v1.2.2-patch.15] - 2026-04-08
### Added
- **Probes**: Implemented advanced filtering for Synthetic Probes and integrated **SD-WAN Auto-Sync** for discovered endpoints. 📡🔄
### Changed
- **UI**: Enhanced protocol-specific advanced layout for the Detail Modal and implemented **Dynamic TCP/UDP Context Widget Mapping** for protocol-specific telemetry. 📊
- **UI**: Reduced typography weight of Advanced Test Parameter modals for improved visual balance.

## [v1.2.2-patch.10] - 2026-04-08
### Fixed
- **API**: Restored missing telemetry binding for `ActiveJob` and ensured Custom Advanced UI Flags are correctly forwarded to the XFR Job Engine. 🛠️
- **Logging**: Elevated cloud probe debug logs to info level and reverted target manager noise to debug for cleaner terminal output.

## [v1.2.2-patch.9] - 2026-04-08
### Added
- **Speedtest**: Introduced dynamic strict format `<datalist>` validation for DSCP / TOS input fields to automatically prevent execution of malformed network QoS class identifiers.
- **Speedtest**: Enhanced the Test Details modal view by injecting granular telemetry for executed TCP Congestion configurations, source protocol ports, and injected QoS markings.
### Changed
- **UI**: Rebranded the label 'Diagnostic History' to 'Bandwidth Test History' to enforce consistency. Modals formerly classified as diagnostics are now correctly rendered as 'Test Details'.

## [v1.2.2-patch.7] - 2026-04-08
### Added
- **Speedtest**: Introduced advanced `DSCP / TOS` markings inside the Custom mode (supporting classes like `EF`, `AF11`, or raw bytes).
- **Speedtest**: Implemented a dynamic Flow Source Port (`--cport`) tracker interface utilizing `30000 + N` mapping logic to enhance granular router metric inspection. Supported on both TCP and UDP methodologies.
- **Speedtest**: Added a selective dropdown to enforce explicitly constrained TCP Congestion mechanisms (`Cubic` or `Reno`).
### Changed
- **UI**: Rebranded the label 'Speedtest Config' to 'Bandwidth Test' for better clarity.

## [v1.2.2-patch.6] - 2026-04-04
### Fixed
- **Speedtest**: Removed the `RTT (ms)` trace overlay from live charts during UDP tests, as UDP avoids latency instrumentation at the transport level.
- **Speedtest**: Injected explicit units (`Bandwidth (Mbps)` and `RTT (ms) / Rxmt`) as vertically aligned left and right Y-Axis chart labels to improve graphical readability without expanding the legend footprint.

## [v1.2.2-patch.5] - 2026-04-04
### Added
- **Speedtest**: Integrated a dynamically scaled `RTT (ms)` trace into the live Bandwidth visualization chart to track the correlation between latency and throughput under congestion. 📈
- **Speedtest**: Added live `RTT (ms)` monitoring to the interactive chart tooltip.
- **Speedtest**: Renamed final metrics modal to `Test Details` and implemented a payload reconstruction engine to calculate and display Total Data Transferred, Total Data Uploaded, and Total Data Downloaded (including Bidirectional test payload ratios). 💽

## [v1.2.2-patch.4] - 2026-04-04
### Added
- **UI**: Implemented modern, dark-themed custom CSS tooltips for navigational elements. ✨
- **UI**: Overhauled navigation sidebar labels with concise titles (e.g., `System & Settings` -> `Settings`) and rich explanatory hover tooltips. 

## [v1.2.2-patch.3] - 2026-04-04
### Fixed
- **Speedtest**: Fixed an issue where `tcp_info.cwnd` and `tcp_info.retransmits` metrics were dropped during backend JSON mapping, preventing them from propagating to the UI.
- **Speedtest**: Normalised `cwnd` metrics for Linux platforms to display dynamically as Bytes/KB by converting the default OS MSS packet measurements natively inside the backend.
- **Speedtest**: Implemented a workaround for an `xfr` edge case where the final snapshot summary zeroes out TCP retransmissions, properly recovering the max counter from earlier intervals.

## [v1.2.2-patch.2] - 2026-04-04
### Added
- **Speedtest**: Integrated robust UDP packet loss calculation (`lost` and `loss_percent`) into the real-time UI during Live Tests. 📉🛡️
- **Speedtest**: Introduced real-time tracking and visual tooltips for TCP Congestion Window (`cwnd`) size (in KB). Added dedicated TCP Windows Size block in Job Analysis. 🚀
### Fixed
- **Speedtest**: Resolved macOS-specific latency tracking bug where Apple's `tcpi_rtt` kernel metrics were misreported as microseconds instead of milliseconds, leading to artificially low `0.2 ms` readings.
- **Speedtest**: Automatically fallback `Packet Loss` live tracking to `N/A` for UDP interval streams, avoiding inaccurate `0.00%` UI states during mid-flight generation.

## [v1.2.1-patch.250] - 2026-03-19
### Fixed
- **Maintenance**: Fixed "System Maintenance" menu functionality. 🛠️🔄
    - Added **Docker CLI** and **Docker Compose** to the All-in-One image.
    - Implemented **Soft Service Restart** using `supervisorctl` for instant internal reloads.
    - Added mandatory **Docker Socket mount** in `docker-compose.yml` to support full upgrades and redeployments from the UI.
    - Corrected upgrade logic to target the unified `stigix` container instead of legacy images.

## [v1.2.1-patch.249] - 2026-03-19
### Fixed
- **Topology**: Resolved overlay tunnel misalignment where lines terminated outside branch circuit boxes when a Hub was selected. 🛠️📍

## [v1.2.1-patch.248] - 2026-03-19
### Added
- **Deployment**: Consolidated all Stigix components into a single **All-in-One** container managed by `supervisord`. 🐳📦
- **Installation**: Unified installation experience with the new `install.sh` script (renamed from `install-stigix.sh`). 🚀
- **UX**: Refined **Targets Repository** with a balanced 50/50 layout and enhanced "Local Target Service" controls. ✨
- **UX**: Implemented **Segmented Control** for mode switching and high-visibility **Status Chips** (READY/IMPAIRED/OFFLINE). 📊
- **UX**: Added **Recently Added** quick-list and **Demo Tips** to the New Remote Target card to optimize space. 💡
- **UX**: Renamed **XFR** to **Speedtest** for better clarity and alignment with user expectations. 📊
### Removed
- **Beta**: Officially removed "Beta" flags for **Bandwidth Test** and **Vyos Control**, marking them as stable platform features. ✅

## [v1.2.1-patch.245] - 2026-03-19
### Added
- **Targets**: Integrated **Local Target Service Control** widget into Settings. 🌐⚡
- **Persistence**: Target service mode now survives restarts via `target-config.json` persistence. 💾
- **Documentation**: Refreshed `docs/TARGET_CAPABILITIES.md` to reflect integrated services and dashboard control. 📚
### Refactored
- **UI**: Redesigned the **Targets** tab with a responsive grid layout for better organization. ✨

## [v1.2.1-patch.244] - 2026-03-18
### Added
- **Connectivity**: Added **PRISMA** filter to Connectivity Performance view to isolate auto-discovered probes. 🛡️🔍
### Fixed
- **Dashboard**: Improved **Docker stats** error reporting. Displays specific connectivity errors (e.g., daemon unreachable on Mac) instead of an empty table. 🐳🩺

## [v1.2.1-patch.243] - 2026-03-18
### Added
- **Dashboard**: Integrated **Live Docker Container Stats** (CPU %, Mem Usage/%, Net/Block I/O, PIDs) into System Info. 📊🐳
- **Settings**: Renamed "Strata Logging" to **Prisma SASE API**. 🛡️
- **Settings**: Implemented UI-based Prisma credential management with local persistence in `prisma-config.json`. ⚙️
- **Connectivity**: Standardized probe icons (🌐 Cloud, 🛡️ Prisma, ⚡ Manual) across all views for visual consistency. ✨🌐

## [v1.2.1-patch.239] - 2026-03-17
### Added
- **Build Optimization**: Implemented **Fast Patch Builds**. Patch versions now default to `linux/amd64` only, significantly reducing CI turnaround time. ⚡
- **Dashboard**: Added **Cloud Egress Context** card in System Info, showing real-time IP, Geo, and ASN data from Stigix Cloud. 🌍
- **UX**: Automatic scrolling to probe form in Settings when editing. 🖱️
- **UX**: New "Update Mode" visual feedback for probes (orange button, cancel option). ✨
### Fixed
- **MCP Server**: Fixed Docker healthcheck (switched from `/health` to `/sse`) and corrected build paths in `Dockerfile`. 🩺
- **MCP Server**: Updated Claude config to support remote **Ubuntu-BR5** instance connectivity. 🔌

## [v1.2.1-patch.236] - 2026-03-17
### Added
- **Documentation**: New `docs/ENVIRONMENT_VARIABLES.md` providing a comprehensive reference for all Stigix settings. 📚
- **DevOps**: Enhanced `docker-compose.yml` with descriptive inline comments and refreshed `.env.example`. 🐳

## [v1.2.1-patch.235] - 2026-03-17
### Added
- **Security**: Implemented **Multi-Tenant Master Signature** security for Cloud Probes. Uses SHA-256 HMAC of TSG and Master Key for stateless verification. 🔐🛡️

## [v1.2.1-patch.234] - 2026-03-17
### Added
- **Security**: Introduced dynamic key derivation for Cloud Probes (MD5 hash of TSG, ClientID, and salt). 🔑
### Performance
- **Dashboard**: Optimized data fetching by reducing polling frequency to 3s and streamlining `/api/admin/system/dashboard-data`. 🚀

## [v1.2.1-patch.231] - 2026-03-16
### Fixed
- **SLS**: Fixed authentication endpoint and scope in `SLSClient`. Added support for `PRISMA_SDWAN_TSG_ID` env var. 🛠️🛡️

## [v1.2.1-patch.229] - 2026-03-16
### Added
- **SLS**: Automatic credential population from system environment. 🩺
### Fixed
- **SLS**: Resolved configuration page "loading forever" issue. 🛠️

## [v1.2.1-patch.213] - 2026-03-17
### Fixed
- **Connectivity**: Enabled robust URL parsing for cloud probes to handle complex scenarios and query strings. 🌐🛠️

## [v1.2.1-patch.210] - 2026-03-17
### Added
- **Cloud Connectivity**: Integrated Stigix Cloud shared probes directly into the Performance dashboard. 📡✨

## [v1.2.1-patch.208] - 2026-03-17
### Added
- **MCP Server**: Implemented "Absolute Silent Mode" and improved `bridge.py` robustness for long-running orchestration. 🔇🤝

## [v1.2.1-patch.207] - 2026-03-17
### Added
- **MCP Server**: Support for `STIGIX_CONTROLLER_URL` environment variable for remote orchestration workflows. 🌐
### Fixed
- **SSE**: Suppressed redundant log noise for clean terminal output. 📝

## [v1.2.1-patch.205] - 2026-03-16
### Added
- **MCP Server**: Added target validation and profile compatibility documentation to the `run_test` natural language tool. 📚🛡️

## [v1.2.1-patch.204] - 2026-03-16
### Changed
- **MCP Server**: Enabled **Distributed Orchestration**. Removed the `check_leader()` safety check, allowing any node (Leader or Peer) to host the Claude Desktop entry point. 🌐✨
- **DevOps**: Enforced `MCP_PORT=3100` via environment variables for reliable external access. 🔌

## [v1.2.1-patch.203] - 2026-03-16
### Added
- **MCP Server**: Production-ready deployment via `docker-compose.yml`. Supports SSE transport on port 3100. 🐳
- **Dashboard**: New MCP Server settings tab with real-time health and Claude config generator. 🚀
- **Orchestration**: New `set_traffic_rate` tool to adjust global generation speed (0.1s - 10.0s). 🚦

## [v1.2.1-patch.192] - 2026-03-12
### Added
- **Registry**: Implemented flexible registry bootstrap snapshot for faster cold starts. 📡🚀

## [v1.2.1-patch.182] - 2026-03-12
### Added
- **Cloud Probes**: Integrated Stigix Cloud performance probes. 📡✨
### Fixed
- **Express**: Resolved critical wildcard route crash in Express 5 by migrating to path-to-regexp v8 compatible syntax. 🛠️🔥

## [v1.2.1-patch.181] - 2026-03-12
### Performance
- **Registry**: Moved leader recovery to the discovery loop (30s retry) for better failover resilience. 🚀

## [v1.2.1-patch.179] - 2026-03-12
### Changed
- **Registry**: Implemented **Adaptive Heartbeats** (60s local / 300s remote) and faster discovery cycles (30s). ⏲️📡

## [v1.2.1-patch.169] - 2026-03-11
### Added
- **Registry**: Implemented automatic **Leader Election** with quota protection to prevent split-brain scenarios. 👑🛡️
- **Registry**: New hybrid UI for monitoring Peer and Leader health status. 📊

## [v1.2.1-patch.163] - 2026-03-11
### Added
- **Autodiscovery**: Initial release of specialized `stigix-registry-debug` Skill. 📚
- **Documentation**: Finalized troubleshooting and autodiscovery guides. 📖

## [v1.2.1-patch.162] - 2026-03-11
### Changed
- **DevOps**: Added optional `STIGIX_REGISTRY_ENABLED`, `STIGIX_SITE_NAME`, and `STIGIX_INSTANCE_ID` overrides to `docker-compose.stigix.yml` for easier configuration discovery. 🐳

## [v1.2.1-patch.161] - 2026-03-11
### Added
- **Registry**: Implemented **Auto-Enable** logic. Registry discovery is now active by default if `PRISMA_SDWAN_TSGID` and `PRISMA_SDWAN_CLIENT_ID` are present in the environment. 🎯✨

## [v1.2.1-patch.160] - 2026-03-11
### Added
- **Identity**: Implemented **Smart Identity**. The system now automatically falls back to the local **hostname** if `STIGIX_INSTANCE_ID` or `STIGIX_SITE_NAME` are not provided. 🆔

## [v1.2.1-patch.159] - 2026-03-11
### Fixed
- **Deployment**: Resolved a critical `ERR_MODULE_NOT_FOUND` error by including the missing `registry-manager.ts` and `stigix-registry-client.ts` in the production Docker image. 🛠️🐳

## [v1.2.1-patch.158] - 2026-03-11
### Added
- **Registry**: Introduced **Stateless Autodiscovery** via Stigix Registry (Cloudflare Worker). 📡🌐
  - **Security**: Implemented a stateless hashing mechanism (`X-PoC-Key`) derived from Prisma credentials, eliminating local identity persistence.
  - **Discovery**: Automated peer-to-peer target discovery with background heartbeats (60s) and discovery sweeps (30s).
  - **UI**: Added "Auto" badge in Settings > Targets to distinguish discovered peers. 🏷️
  - **Tooling**: Created `docs/AUTODISCOVERY_GUIDE.md` and a specialized `stigix-registry-debug` Skill. 📚

## [v1.2.1-patch.151] - 2026-03-05
### Added
- **Convergence Thresholds**: Implemented dynamic, configurable thresholds (Good, Degraded, Bad, Critical) via a new "Convergence" settings tab. ⚡
- **Failover Logic**: Refined failover status logic to support a 4-zone classification (Good/Degraded/Bad/Critical) with dynamic polling and instant UI updates. 📊
- **UX**: Refined VyOS router edit modal with premium purple theme, descriptive labels, and simplified impairment targeting language. 🎨
- **Infrastructure**: Added backend persistence for convergence thresholds using dedicated `convergence-config.json` management. 🏗️

## [v1.2.1-patch.150] - 2026-03-05
### Added
- **Topology Overlay**: Implemented **Bidirectional Hub Tunnels**. Selecting a Hub or DC in Logical Overlay now displays all incoming tunnels from all branches, providing a complete "Hub-Spoke" visibility. 🛣️
- **Infrastructure**: Unified version synchronization across all root and sub-component `VERSION` files, `package.json`, and security documentation. 🏗️
### Fixed
- **Topology Performance**: Resolved infinite re-render loops and viewport centering issues. Transitioned to `ReactFlowProvider` with a debounced imperative `fitView` for perfect mathematical centering on every load. 📐
- **Layout**: Optimized vertical spacing (`HUB_Y: -700`, `SPOKE_Y: 700`) and centered all node origins for a cleaner, balanced aesthetic. ✨
- **UX**: Moved search/filter widget to a compact, vertical middle-left panel to prevent overlap with Hub nodes. ⚙️

## [v1.2.1-patch.140] - 2026-03-04
### Added
- **Prisma Access (SSE) View**: Initial release of the "PRISMA ACCESS" logical overlay. 📡
  - **Logic**: Dynamic "POP" cloud node generation based on real-time Prisma service endpoints.
  - **Visuals**: Status-aware bespoke edges (Green/Solid for Up, Blue/Dotted for Standby, Red for Down) connecting sites directly to Prisma POPs.
  - **UI**: Added "[SITE] OVERLAY" button in site details for on-demand SD-WAN logical tunnel inspection. 🔍
### Fixed
- **Backend**: Implemented robust fallback for `prisma_sase` SDK missing `servicelinks` methods using raw `rest_call` logic. 🛡️

## [v1.2.1-patch.130] - 2026-03-02
### Fixed
- **Voice UI**: Disabled "Start Voice Simulation" button when no target probes are defined, preventing engine start with empty configuration. 🛡️
- **Voice UI**: Added "No Targets Defined" status indicator for better UX when the simulation is unavailable. ✨

## [v1.2.1-patch.129] - 2026-03-02
### Performance
- **Digital Experience Dashboard**: Resolved 4.35s loading bottleneck on `stats?range=24h` endpoint. 🚀
  - **Backend**: Extended `ConnectivityLogger` stats cache from 5s to 5 minutes (aligned with probe interval). Cache is now invalidated on each `logResult()` write, guaranteeing fresh data without expensive recalculation on every page load.
  - **Backend**: Improved `readAllResults()` early-exit logic with a stale-streak counter to stop scanning log files sooner when matching time-bound data.
  - **Frontend**: Split data fetching into 2 non-blocking phases — fast probes config (active-probes + custom, < 200ms) loads first, then heavy stats + results load asynchronously without blocking the UI.
  - **Frontend**: Added skeleton loading animations on KPI cards (Global Experience, HTTP Coverage, Flaky Endpoints) during phase 2 loading.
  - **Frontend**: Added `useMemo` on detail modal results filter to avoid redundant re-computation on every parent render.

## [v1.2.1-patch.126] - 2026-03-01
### Added
- **VyOS UI Enhancements**: Implemented a custom premium `ActionSelector` component utilizing Lucide icons and intelligent backdrop blur for a high-end mission control experience. 💎
- **Visual Feedback**: Integrated action-specific icons (Shut, No Shut, Traffic Control) across the sequence timeline, manual trigger buttons, and sequence card views. 🎨
- **Layout Optimization**: Redesigned the sequence detailed view with a more compact layout and fixed timeline alignment issues for variable card heights. 🛠️

## [v1.2.1-patch.125] - 2026-03-01
### Added
- **Favicon Discovery**: Implemented an automated favicon discovery and caching system for SaaS applications, utilizing `cheerio` for intelligent HTML parsing and persistent JSON caching. 🌐✨
- **UI**: Created a reusable `Favicon` component with intelligent fallbacks (deterministic colored circles with `Mail` or `Globe` icons) for when a domain-specific icon cannot be found. 🎨
- **Configuration**: Added high-resolution manual `icon_url` overrides for major SaaS applications including Outlook, Teams, Gmail, Slack, Zoom, Salesforce, and GitHub. 🚀
### Fixed
- **Favicon System**: Improved error handling for image load failures and ensured manual configuration overrides are prioritized over automatic discovery. 🛠️

## [v1.2.1-patch.122] - 2026-02-28
### Changed
- **System Info UI**: Enhanced Network I/O metrics to actively compute and display real-time throughput in **Mb/s** (megabits per second) instead of static bytes, improving monitoring visibility over the 5-second polling interval. 🚀

## [v1.2.1-patch.121] - 2026-02-28
### Added
- **UI**: Added a comprehensive System Information tab to Settings displaying active Host/Bridge execution context, Memory, Network I/O, and Disk capacity metrics. 🖥️
### Fixed
- **Backend API**: Abstracted Network I/O reads to dynamically find the correct host/container interface instead of hardcoding `eth0`, fixing compatibility for Ubuntu Host deployments. 🛠️

## [v1.2.1-patch.120] - 2026-02-28
### Added
- **IoT Simulation**: Interactive visual badges ("Pills") on device cards dynamically indicating active attack modes (C2 Beacon, DNS Flood, etc). 💀
### Changed
- **Settings UI**: Re-labelled "Initialize" button to "Add Probe" on the Connectivity configuration page for clarity. ✨

## [v1.2.1-patch.112] - 2026-02-28
### Added
- **Branding**: Comprehensive rebrand across the dashboard migrating all headers, assets, and typography from the generic "SD-WAN Traffic Generator" to "Stigix - Engine for SASE Validation". 🚀
- **Branding**: Implemented a pixel-perfect font-based SVG wordmark with customized "glow" and tracking for the primary header. ✨
### Changed
- **UI Softening**: Aggressively removed fully capitalized labels across all modals, configuration sheets, and sidebar navigation to adopt a premium, softened Title Case design aesthetic. 🎨
- **Theme**: Finalized the Traffic Generation and Maintenance System interface modules to seamlessly align with the dark glassmorphism standards.

## [v1.2.1-patch.111] - 2026-02-21
### Added
- **Documentation**: Significant rewrites to `SPECIFICATION.md`, `XFR_TESTING.md`, and `TARGET_CAPABILITIES.md` outlining the latest API and Prisma metrics capabilities. 📚
### Fixed
- **Convergence Engine**: Eliminated false blackouts for 0% packet loss metrics. Implemented intelligent rate-aware gap thresholds. 📉

## [v1.2.1-patch.109] - 2026-02-21
### Added
- **XFR Target**: Re-established native macOS (Colima/Orbstack) documentation and Docker instructions. 🍎
- **Speedtest**: Automatic pre-flight ICMP connectivity check preventing frozen tests before initiating the XFR bandwidth engine. 🩺
## [v1.2.1-patch.103] - 2026-02-20
### Added
- **Convergence Lab**: Automatic async enrichment of convergence test results with SD-WAN egress path data using Prisma Flow Browser (`getflow.py`). 🛣️🔍
  - After each test, a 60s fire-and-forget timer queries flow data using the deterministic source port (`30000 + testNum`).
  - Results are atomically merged into `convergence-history.jsonl` with an `egress_path` field.
  - Fully silent on failures (no credentials, no flow found, script missing). 🛡️
- **UI**: New **EGRESS PATH** widget (5th position) in the Convergence History card, showing path, `⏳ fetching...` for recent tests, or `—` for older records. 🎯✨

## [v1.2.1-patch.102] - 2026-02-20
### Fixed
- **Speedtest (XFR)**: Pivot to a modern pill-based layout for Quick Targets selection, replacing the problematic dropdown for better reliability and UX. 💊✨

## [v1.2.1-patch.101] - 2026-02-19
### Changed
- **Speedtest (XFR)**: Attempted dropdown UI refinements and auto-close logic (superseded by .102). 🛠️
- **Speedtest (XFR)**: Refined Quick Targets UI and improved auto-close behavior. ✨

## [v1.2.1-patch.100] - 2026-02-19
### Fixed
- **Backend**: Definitive removal of `FEATURE_FLAG_XFR` references in `server.ts` to resolve `ReferenceError` crashes. 🛠️
- **Frontend**: Removed the "Beta" tag from the Speedtest menu item. ✅

## [v1.2.1-patch.99] - 2026-02-19
### Fixed
- **XFR Phase 2 Cleanup**: Definitive removal of `FEATURE_FLAG_XFR` and "Beta" UI tags. ✅🛠️

## [v1.2.1-patch.98] - 2026-02-19
### Changed
- **DevOps**: Updated default XFR port to 9000 for consistency across environments. 🔢

## [v1.2.1-patch.97] - 2026-02-19
### Added
- **Speedtest (XFR)**: Support for `XFR_QUICK_TARGETS` environment variable to pre-populate targets. 🎯
- **Speedtest (XFR)**: XFR is now fully integrated and enabled by default (removed experimental feature flag). ✅
- **DevOps**: Switched `voice-echo` and `xfr-target` to `network_mode: host` in Docker Compose for improved performance and measurement accuracy. 🏗️
- **Documentation**: New [XFR Testing Guide](docs/XFR_TESTING.md) with configuration details. 📚

## [v1.2.1-patch.96] - 2026-02-19
### Fixed
- **DevOps**: Implemented dynamic XFR binary download in `xfr-target` Dockerfile to support multi-arch (AMD64/ARM64) builds. 🐳🏗️

## [v1.2.1-patch.95] - 2026-02-19
### Fixed
- **CI/CD**: Aligned GitHub Actions workflow secrets with existing repository settings for automated deployments. 🚀

## [v1.2.1-patch.94] - 2026-02-19
### Fixed
- **Connectivity**: Restricted `cport` protocol and automated `xfr-target` build process. 🛠️

## [v1.2.1-patch.93] - 2026-02-19
### Added
- **Speedtest (XFR)**: Enhanced custom options and implemented deterministic source port mapping. 🚀

## [v1.2.1-patch.92] - 2026-02-19
### Fixed
- **Speedtest (XFR)**: Refined XFR refinements including `target_ip` defaults, chart fixes, and enhanced logging. 📈📝

## [v1.2.1-patch.91] - 2026-02-19
### Added
- **DevOps**: Added multi-arch (AMD64/ARM64) build support for the `xfr-target` component. 🏗️

## [v1.2.1-patch.90] - 2026-02-19
### Added
- **Speedtest (XFR)**: Enhanced UI with searchable history widget and detailed results modal. 🔍📋
- **Backend**: Implemented SSE buffering fix (`X-Accel-Buffering`) for more reliable real-time telemetry. 📡

## [v1.2.1-patch.89] - 2026-02-19
### Added
- **Speedtest (XFR)**: Persistent results history storage (`xfr-history.json`) and RTT tracking. 📈💾
- **Backend**: Added robust authentication support via query string tokens for SSE metrics. 🛡️

## [v1.2.1-patch.88] - 2026-02-19
### Fixed
- **System Maintenance**: Further improved restart reliability by explicitly installing `docker-compose` in the container and adding robust binary detection (checking both standalone and plugin versions). 🛡️
- **System Maintenance**: Increased reliability of GitHub version detection by adding retries and a 10s timeout to the API fetch. 📡

## [v1.2.1-patch.78] - 2026-02-19
### Fixed
- **System Maintenance**: Improved version detection logic by switching to GitHub Tags API. 🔍
- **System Maintenance**: Fixed service restart and reload failures (exit code 125) by mounting `docker-compose.yml` into the dashboard container and implementing command fallback logic. 🛠️🔄

## [v1.2.1-patch.77] - 2026-02-19
### Changed
- **Documentation**: Updated README.md with detailed macOS installation output example and platform-specific bridge mode notices. 🍎📦

## [v1.2.1-patch.75] - 2026-02-18
### Added
- **VyOS Control**: Implemented manual "Refresh Info" for routers, enabling real-time detection of interface changes, hostname updates, and version changes. 🔄📡
- **VyOS Control**: Added safety dependency checks to prevent deleting routers that are still referenced by mission sequences. 🛡️🚫

## [v1.2.1-patch.74] - 2026-02-18
### Added
- **VyOS Control**: Implemented "Step-by-Step" sequence mode, allowing manual advancement of actions via "Next", "Rewind", and "Restart" controls in the timeline. ⏯️🪜
- **UI**: Added conditional Mission Parameters and interactive manual control bar for sequential demonstrations. 📊🕹️

## [v1.2.1-patch.73] - 2026-02-18
### Changed
- **Logs**: Enhanced server-side debug logging for Voice and VyOS import/export workflows to facilitate troubleshooting in production environments. 📝🔍

## [v1.2.1-patch.72] - 2026-02-18
### Fixed
- **Voice & VyOS**: Fixed configuration import processes by switching to JSON payloads and implementing real-time scheduler reloads in the backend. 📥🔄

## [v1.2.1-patch.71] - 2026-02-18
### Fixed
- **Dashboard**: Fixed weight persistence for object-based configurations in `server.ts`, ensuring UI changes are correctly saved and applied to traffic generation. ⚖️💾

## [v1.2.1-patch.70] - 2026-02-18
### Changed
- **Import/Export**: Modernized application configuration export/import to use structured JSON format by default, replacing legacy text formats. 📥📤

## [v1.2.1-patch.69] - 2026-02-18
### Added
- **Configuration**: Implemented robust migration logic for application configurations and standardized object-based defaults for new installations. 📦⚙️

## [v1.2.1-patch.68] - 2026-02-18
### Fixed
- **Traffic Engine**: Fixed `jq` parsing for legacy string formats in `traffic-generator.sh` to prevent script crashes. 🛠️🐚

## [v1.2.1-patch.67] - 2026-02-18
### Changed
- **Maintenance**: General stability updates and version alignment across all engine components. 🔢

## [v1.2.1-patch.66] - 2026-02-18
### Fixed
- **Traffic Engine**: Resolved parsing issues in the traffic generator and forced categorical migration for application configurations. 🚦⚙️
### Changed
- **UI**: General cleanup and refinement of dashboard components for better visual consistency. ✨

## [v1.2.1-patch.65] - 2026-02-18
### Fixed
- **Migration**: Refined categorized configuration migration logic and performed UI styling updates in the dashboard. 🛠️🎨

## [v1.2.1-patch.64] - 2026-02-18
### Changed
- **VyOS**: Unified VyOS configuration management and improved UI component interaction for sequences and routers. 🛡️⚙️

## [v1.2.1-patch.63] - 2026-02-18
### Fixed
- **Traffic Generator**: Fixed `jq` raw output handling in `traffic-generator.sh` to ensure correct application matching. 🛠️🐚

## [v1.2.1-patch.62] - 2026-02-18
### Added
- **Traffic Generator**: Added support for reading `applications-config.json` directly in the shell-based traffic generator. 🚦📦

## [v1.2.1-patch.61] - 2026-02-18
### Changed
- **Healthcheck**: Synchronized healthcheck syntax with user preferences and standard system requirements. 🩺🔄

## [v1.2.1-patch.60] - 2026-02-18
### Fixed
- **Healthcheck**: Improved healthcheck resilience during configuration migrations to prevent false positives. 🩺🛡️

## [v1.2.1-patch.59] - 2026-02-18
### Fixed
- **Deployment**: Fixed Docker healthcheck configuration and synchronized version strings across all service components. 🐳🔢

## [v1.2.1-patch.58] - 2026-02-18
### Fixed
- **Orchestrator**: Resolved `interfacesFile` ReferenceError and updated IoT device types for better simulation accuracy. 🛠️🤖

## [v1.2.1-patch.57] - 2026-02-18
### Added
- **Convergence & VyOS**: Implemented convergence testing fixes, configuration consolidation, and VyOS pre-flight connectivity checks. 📉🛡️

## [v1.2.1-patch.56] - 2026-02-17
### Fixed
- **Backend**: Resolved critical `TransformError` (variable redeclaration) causing container startup failure. 🛠️🔥
- **UI Versioning**: Fixed stale version reporting in the dashboard by updating API fallbacks and synchronizing `VERSION` files across all directories. 🔢🔄

## [v1.2.1-patch.55] - 2026-02-17
### Added
- **Voice UI**: Added specialized **Import/Export** buttons for Voice configuration bundles. 📥📤
### Changed
- **Voice Architecture**: Finalized configuration consolidation by moving the call counter from a standalone file into the unified `voice-config.json`. 🎙️⚙️
- **Version Sync**: Synchronized versioning across all components (`engines`, `web-dashboard`, root).

## [v1.2.1-patch.54] - 2026-02-17
### Fixed
- **Voice Control**: Fixed state synchronization issue where UI toggles were not persisting to the unified configuration file. 🎙️🔄
- **Backend**: Removed obsolete legacy configuration files (`voice-control.json`, `voice-servers.txt`) and updated all API endpoints to use `voice-config.json`.

## [v1.2.1-patch.53] - 2026-02-17
### Fixed
- **Voice Orchestrator**: Fixed a critical Python syntax error (indentation) introduced in the voice consolidation refactor. 🛠️🐛

## [v1.2.1-patch.52] - 2026-02-17
### Added
- **Voice Configuration Consolidation**: Merged `voice-control.json` and `voice-servers.txt` into a single `voice-config.json` for easier management. 🎙️📦
- **Security History Refactor**: Moved security test results to a dedicated line-delimited JSON log file (`security-history.jsonl`) for better persistence and observability. 🛡️📋
### Changed
- **Backend Architecture**: Optimized configuration handlers to support unified data structures and automated migration for legacy files. 🚀
- **Performance**: Improved security statistics tracking with dedicated counters and historical trend logging.

## [v1.2.1-patch.51] - 2026-02-17
### Fixed
- **IoT Device Launch**: Corrected argument passing to `iot_emulator.py`. 🛠️
  - Fixed `--behavior-type` error (replaced with `--security` JSON structure).
  - Restored missing `--fingerprint` argument for proper DHCP identification.
  - Ensured `--enable-bad-behavior` flag is passed when security is active.
- **Documentation**: Updated `README.md` with latest feature list and version info. 📚

## [v1.2.1-patch.50] - 2026-02-17
### Added
- **IoT Lab Generation**: Updated `generate_iot_devices.py` with new security options. 🔐
  - Added `--enable-security` to force enable attack mode on all devices.
  - Added `--security-percentage` to randomize security configuration in large labs.
- **Security Protocols**: Added official PAN-test-domains to IoT attack profiles for guaranteed detection. 🛡️

## [v1.2.1-patch.49] - 2026-02-17
### Changed
- **IoT Engine**: Included the latest version of the Scapy emulator script in the core package. 🚀
- **Version Alignment**: Standardized versioning across all engines and documentation.

## [v1.2.1-patch.48] - 2026-02-17
### Added
- **IoT Security Testing**: Initial release of "Bad Behavior" mode for IoT devices. 💀
  - New attack profiles: DNS Flood, C2 Beacon, Port Scan, Data Exfiltration.
  - Interactive UI with security toggles in device settings.
  - "ATTACK MODE" visual badges for real-time threat identification on cards.

## [v1.2.1-patch.47] - 2026-02-17
### Fixed
- **Rollback to Stable**: Reverted to `v1.2.1-patch.43` logic for Convergence Lab. 🛡️
  - Reverted recent stop sequence optimizations (patch.44, .45, .46) due to history reporting regressions.
  - Restored stable baseline for further investigation.

## [v1.2.1-patch.46] - 2026-02-17
### Fixed
- **Convergence History**: Restored history persistence that was broken in recent optimizations. 📋
- **Performance**: Optimized PPS (Packets Per Second) limit handling for more reliable high-load testing. ⚡

## [v1.2.1-patch.45] - 2026-02-17
### Fixed
- **Convergence Lab**: Finalized stop sequence logic and corrected packet counter discrepancies. 🔢
- **Regression Fix**: Resolved a critical regression that prevented correct RX loss calculation.

## [v1.2.1-patch.44] - 2026-02-16
### Changed
- **UX Optimization**: Improved the Convergence Lab stop sequence for a smoother user experience. ✨

## [v1.2.1-patch.43] - 2026-02-16
### Added
- **Traffic Volume History**: Persisted real-time stats to `traffic-history.jsonl` on the backend. 📈
  - New API endpoint `GET /api/traffic/history` with time range support.
  - Snapshot collector saves traffic metricsEvery 60 seconds.
- **Improved Dashboard UI**:
  - Added time range selector (1h, 6h, 24h) for traffic visualization.
  - Upgraded "Traffic Volume" chart with monotone area gradients and smooth curves.
  - Added glassmorphism effects and loading states for historical data synchronization.

## [v1.2.1-patch.42] - 2026-02-16
### Added
- **DC Cluster Discovery**: Enabled discovery of multiple IPs for Data Center (DC) sites. 🏢🏢
  - DC sites now generate distinct probes for every discovered IP/interface.
  - New naming convention for DC probes: `Site Name (IP Address)`.
  - Unique `discoveryKey` per IP to independently track enabled/disabled status in clusters.
  - Maintained single-probe logic for Branch sites.

## [v1.2.1-patch.41] - 2026-02-16
### Changed
- **Site Discovery UI Tuning**: Renamed "Sync Discovery" back to "Sync Prisma SD-WAN" for better clarity. ⚡
- **Discovery Metadata**: Added support for `interface_label` (e.g., "1 (Users VLAN)") in Site Discovery probes.
  - Updated `DiscoveryManager` to capture and persist the new `interface_label` field.
  - Enhanced detailed modal in Connectivity dashboard to display discovery parameters (Site ID, Interface, Network).
  - Config view now displays interface labels next to IP targets for discovered probes.

## [v1.2.1-patch.40] - 2026-02-16
### Fixed
- **Docker Build**: Fixed `ERR_MODULE_NOT_FOUND` by adding `discovery-manager.ts` to the Dockerfile runtime stage. 🐳

## [v1.2.1-patch.39] - 2026-02-16
### Added
- **Site Discovery Probes (DEM)**: Automatic discovery of Prisma SD-WAN sites. 🌐
  - New `DiscoveryManager` to fetch LAN interfaces via `getflow.py`.
  - Deterministic selection of one ICMP probe per site (Interface '1' preference).
  - Separate persistence in `connectivity-discovered.json` with user overrides support.
  - "Sync Discovery (ICMP)" action in the Connectivity dashboard with real-time status reporting.
  - "DISCOVERED" and "STALE" badges in performance and configuration views.

## [v1.2.1-patch.38] - 2026-02-15
### Fixed
- **Endpoint Status Display**: Fixed critical bug where disabled endpoints showed as "Active". 🐛
  - Corrected endpoint ID mapping to use name-based format matching backend (server.ts:1499)
  - Disabled endpoints now properly display "Inactive" status badge
- **UI Cosmetics**: Fixed horizontal shift and icon spacing issues. ✨
  - Added permanent scrollbar to prevent page shift when toggling inactive filter
  - Improved trash icon spacing in probe cards with better right padding

### Changed
- **Navigation Menu**: Improved menu organization and removed beta flags. 🎯
  - Removed "BETA" badge from IoT menu item
  - Reordered menu: Performance now appears before Security
  - New order: Dashboard → Statistics → Configuration → Performance → Security → IoT → Voice → Failover → NTOP → System

## [v1.2.1-patch.30] - 2026-02-15
### Fixed
- **Connectivity Performance**: Endpoint status now correctly displays Active/Inactive based on enabled field. 🐛
  - Fixed endpoint ID mapping to use name-based format matching backend
  - Disabled endpoints now properly show "Inactive" status badge

### Changed
- **Config Page UX**: Improved form layout and labels. ✨
  - Renamed "Profile Name" → "Probe Name"
  - Renamed "Protocol Type" → "Protocol"
  - Replaced Save icon with Edit (pen) icon
  - Widened "Target URI/IP" field (2 columns)
  - Renamed "Commit Update" → "Update"
  - Better vertical alignment of form fields
- **Performance Metrics**: Reduced font sizes for better visual balance. 📊
  - Global Experience: text-5xl → text-4xl
  - HTTP Coverage: text-4xl → text-3xl
- **Widget Layout**: Separated "Recent Performance Trends" from "Flaky Endpoints" widget. 🎨

## [v1.2.1-patch.29] - 2026-02-15
### Added
- **Connectivity Endpoints**: Enable/disable functionality for proactive monitoring control. 🔌
  - Power toggle in Config page and bulk "Enable/Disable All" actions.
  - "Show/Hide Inactive" filter and reduced opacity for disabled items.
- **IoT Emulator**: Added `--fingerprint` CLI support for manual device simulation. 🔐
### Changed
- **Config UX**: Improved form layout with better labels, wider fields, and edit icons. ✨
### Fixed
- **UI Styling**: Balanced font sizes in performance cards and fixed IoT markdown formatting. 📊

### Added
- **Convergence Lab**: Sync loss detection for long outages (>60s). 🕵️
- **UI**: Conditional display hiding directional ms metrics if server sync is lost, ensuring data reliability. 🛡️

## [v1.2.1-patch.24] - 2026-02-14
### Fixed
- **Convergence Tracking**: Improved tracking for long outages (>60s) with sync loss safety hooks. ⏱️
- **Echo Server**: Increased maintenance timeout and implemented cumulative counter logic. 🛡️
- **UI**: Refined metric casing ("ms") and polished directional loss labels. ✨

## [v1.2.1-patch.23] - 2026-02-14
### Fixed
- **Session Tracking**: Echo server now uses Test ID to maintain counters during failovers. 🔄
- **Safety**: Added safeguards to prevent artificial TX loss reporting on invalid counters. 🛡️

## [v1.2.1-patch.22] - 2026-02-14
### Added
- **Enriched Metrics**: Added directional loss duration (ms) and packet loss counters to history. ⏱️
### Changed
- **UI**: Refined Convergence History layout with dedicated source port columns. ✨

## [v1.2.1-patch.21] - 2026-02-14
### Fixed
- **Server**: Resolved `ReferenceError: require is not defined` in API endpoints (full migration to ESM for child_process calls). 🚀

## [v1.2.1-patch.20] - 2026-02-14
### Fixed
- **Orchestrator**: Restored missing `server_received` counter in stats output (fixes "Echo: -" display). 🛠️
- **UI**: Improved clarity in Convergence Lab history by renaming "TX" and "RX" to "TX Loss" and "RX Loss". 🔢

## [v1.2.1-patch.19] - 2026-02-14
### Fixed
- **UI**: Removed enforced uppercase styling from input fields in Login and Configuration pages (Profile Name, Target URI, Interface) to allow mixed-case entry. 🔡

## [v1.2.1-patch.18] - 2026-02-14
### Added
- **Convergence History**: Enhanced UI with detailed packet loss statistics and visual indicators. 🔢
- **UI Build**: Fixed missing Globe icon import preventing build in patch.17. 🌐


## [1.2.1-patch.17] - 2026-02-14
### Added
- **Networking**: Added Public IP detection and display in the main dashboard 🌍
- **Maintenance**: Added "Power & Restart" controls (Restart Services / Full System Reload) 🔌
### Fixed
- **UI**: Fixed version display format (removed duplicate 'v') 🔢
### Changed
- **UX**: Removed "Export" button from Connectivity Performance component 🗑️

## [1.2.1-patch.16] - 2026-02-14
### Added
- **Voice**: Added "Reset ID" button to reset CALL-ID counter to 0000 🔄
- **Failover**: Added "RESET ID" button to reset CONV-ID counter to 0000 🔄
## [1.2.1-patch.15] - 2026-02-08
### Fixed
- **System Maintenance**: Fixed version detection to use GitHub Releases API instead of Tags API for correct chronological ordering (was showing v1.2.1 instead of latest patch version) 🔧

## [1.2.1-patch.14] - 2026-02-08
### Fixed
- **CRITICAL**: Restored `/iot` directory and IoT emulator that was accidentally deleted in patch.9 🚨
- **Dockerfile**: Re-added IoT directory COPY and pip install commands
- **IoT Manager**: Reverted unnecessary safety check (script is now present)

## [1.2.1-patch.13] - 2026-02-08
### Fixed
- **IoT Manager**: Added safety check to prevent attempting to spawn missing Python emulator script (gracefully handles IoT feature removal) 🛡️

## [1.2.1-patch.12] - 2026-02-08
### Fixed
- **Docker Build**: Removed `/iot` directory references from Dockerfile (directory was deleted in patch.9 causing build failures since patch.8) 🔧

## [1.2.1-patch.11] - 2026-02-08
### Changed
- **VyOS Control**: New mission sequences now default to "Manual Trigger Only" instead of "60 Minute Cycle" for better UX 🎯

## [1.2.1-patch.10] - 2026-02-08
### Fixed
- **VyOS Controller**: Made discovery timeout configurable via `VYOS_DISCOVERY_TIMEOUT_MS` env var (default 30s, was hardcoded 15s with incorrect error message) 🔧
- **Web UI Container**: Added `vim-tiny` editor for easier debugging and troubleshooting inside the container 📝

## [1.2.1-patch.9] - 2026-02-08
### Changed
- **Documentation**: Comprehensive README.md improvements with table of contents, organized screenshot gallery (9 categories), What's New section, and reorganized documentation by user journey 📚

## [1.2.1-patch.8] - 2026-02-08
### Changed
- **Voice Dashboard**: Renamed "Diagnostic Monitoring" to "Call Monitoring" and "Commit Configuration" to "Save" for better clarity 📝

## [1.2.1-patch.7] - 2026-02-08
### Fixed
- **Docker Build**: Fixed syntax error in `ConnectivityPerformance.tsx` that caused build failure in v1.2.1-patch.6 🏗️

## [1.2.1-patch.6] - 2026-02-08
### Fixed
- **Security Dashboard**: Added "Allowed" statistics column to the DNS dashboard to visualize allowed DNS queries 🛡️
- **Connectivity Performance**: Fixed "Flaky Endpoints" widget to correctly filter out deleted endpoints unless "Show Deleted" is enabled 🐛

## [1.2.1-patch.5] - 2026-02-08
### Added
- **Synthetic Probes Import/Export**: Added full JSON configuration export and import for Synthetic Probes (DEM) in the Configuration tab. 📤📥
- **Voice MOS Score**: Real-time **Average MOS Score** display in the Voice Dashboard QoS summary. 🎙️📊
- **Green Favicon**: Implemented a new Green Digital Globe favicon for the Target App (`engines/http_server.py`). 🌍💚
### Fixed
- **Version Synchronization**: Aligned version numbers across all components (`engines`, `web-dashboard`, documentation) to `v1.2.1-patch.5`. 🔄✅

## [1.2.1-patch.4] - 2026-02-08
### Fixed
- **Security Configuration**: Resolved EICAR config overwrite issue preventing proper threat prevention test execution. 🛡️
- **Help Integration**: Added help link button to Security tab for quick access to documentation. 📚

## [1.2.1-patch.3] - 2026-02-08
### Added
- **HTTP Target Service**: Introduced dedicated HTTP echo service for application testing scenarios. 🎯
- **Target Server Improvements**: Enhanced target infrastructure for more realistic testing patterns.

## [1.2.1-patch.2] - 2026-02-08
### Fixed
- **Version Rollback**: Rolled back to stable v1.2.0-patch.5 due to instability detected in v1.2.1. ⏪
- **Stability Priority**: Ensured production reliability by reverting breaking changes.

## [1.2.1-patch.1] - 2026-02-08
### Fixed
- **DEM Status Badge**: Corrected status badge logic for synthetic probe endpoints with no history. 🏷️
- **UI Consistency**: Improved display of monitoring status across all probe types.

## [1.2.1] - 2026-02-08
### Added
- **Enhanced DEM Scoring**: Implemented improved Digital Experience Monitoring (DEM) scoring algorithm. 📊
- **Advanced Metrics**: Enhanced synthetic probe analytics with more granular scoring methodology.

## [1.2.0-patch.5] - 2026-02-08
### Fixed
- **Convergence Engine**: Disabled debug mode by default to reduce log verbosity in production environments. 🔇

## [1.2.0-patch.4] - 2026-02-08
### Added
- **Failover Display**: Enhanced failover visualization with improved status indicators. 📡
### Fixed
- **Flaky Endpoints**: Improved detection and handling of intermittently unreachable endpoints. 🔍

## [1.2.0-patch.3] - 2026-02-08
### Added
- **Convergence Debug Mode**: Added debug mode toggle for convergence testing with detailed packet logging. 🐛
- **Signal Handling**: Improved graceful shutdown and signal handling for long-running tests.

## [1.2.0-patch.2] - 2026-02-08
### Fixed
- **Packet Loss Accuracy**: Improved packet loss count accuracy in convergence test results. 📈

## [1.2.0-patch.1] - 2026-02-08
### Fixed
- **UI Consistency**: Standardized BETA badge colors to blue across all beta features. 🎨

## [1.1.2-patch.33.104] - 2026-02-08
### Changed
- **Performance Limit**: Increased global PPS (Packets Per Second) limit from 500 to 1000 for high-throughput failover testing. ⚡

## [1.1.2-patch.33.103] - 2026-02-08
### Fixed
- **VyOS UI**: Hidden parameters display for `clear-blocks` and `get-blocks` commands (no parameters required). 🔧

## [1.1.2-patch.33.102] - 2026-02-08
### Added
- **VyOS UI Polish**: Added BETA badge to VyOS features and improved interface display with enhanced labeling. ✨

## [1.1.2-patch.33.101] - 2026-02-08
### Fixed
- **VyOS Parameters**: Removed parameters from `clear-blocks` and `get-blocks` commands (not required by API). 🛠️

## [1.1.2-patch.33.100] - 2026-02-08
### Fixed
- **CRITICAL VyOS Fix**: Stopped sending `--iface` parameter for block/unblock commands (causes command failures). 🚨

## [1.1.2-patch.33.99] - 2026-02-07
### Added
- **VyOS Save Tooltip**: Added tooltip to save button showing requirements (at least one router configured). 💡

## [1.1.2-patch.33.98] - 2026-02-07
### Fixed
- **VyOS Interface Handling**: Improved default interface selection for newly created VyOS actions. 🔧

## [1.1.2-patch.33.97] - 2026-02-07
### Changed
- **VyOS Script Update**: Replaced control script with updated version supporting global blackhole routes. 🚀

## [1.1.2-patch.33.96] - 2026-02-07
### Fixed
- **VyOS Block Actions**: Hidden interface field for block/unblock actions (uses global routing). 🔒
- **Enhanced Logging**: Added detailed execution logging for troubleshooting.

## [1.1.2-patch.33.95] - 2026-02-07
### Added
- **Global Blackhole Routes**: Simplified VyOS block/unblock with system-wide blackhole routing instead of per-interface rules. 🌐

## [1.1.2-patch.33.94] - 2026-02-07
### Fixed
- **Voice Icons**: Added missing imports for voice call status icons (call active, completed, failed). 📞

## [1.1.2-patch.33.93] - 2026-02-07
### Changed
- **Route Validation**: Removed unreliable route validation log that caused false positive warnings. 🗑️

## [1.1.2-patch.33.92] - 2026-02-07
### Added
- **Voice Call Status**: Refined voice call status symbols with intuitive icons. 🎙️
### Fixed
- **IoT Log Viewer**: Fixed theme inconsistency in IoT device log viewer. 🎨

## [1.1.2-patch.33.91] - 2026-02-07
### Fixed
- **Convergence Metadata**: Properly populated convergence test metadata in stats JSON output. 📝

## [1.1.2-patch.33.90] - 2026-02-07
### Added
- **Failover Display v3**: Further refined failover status display with improved visual hierarchy. 📊
### Changed
- **Modal Ports**: Disabled modal port configuration (moved to advanced settings).

## [1.1.2-patch.33.89] - 2026-02-07
### Fixed
- **Failover Layout**: Rolled back experimental failover layout and added descriptive details text. ⏪

## [1.1.2-patch.33.88] - 2026-02-07
### Added
- **Failover Redundancy**: Refined failover redundancy visualization. 🔄
- **Voice Alignment**: Improved voice metrics alignment in dashboard.

## [1.1.2-patch.33.87] - 2026-02-07
### Changed
- **Voice History Layout**: Refined voice call history table layout for better readability. 📋

## [1.1.2-patch.33.86] - 2026-02-07
### Changed
- **VyOS Sequence Display**: Refined command display in VyOS sequence timeline. 📅

## [1.1.2-patch.33.85] - 2026-02-07
### Fixed
- **Voice Call ID Display**: Display full voice call ID without truncation in web dashboard. 🔍

## [1.1.2-patch.33.84] - 2026-02-07
### Added
- **MCP with SSE Transport**: Implemented Server-Sent Events (SSE) transport for MCP server using FastMCP. 🌐
### Documentation
- **LLM Prompt Section**: Added LLM prompt guidance to IoT simulation documentation. 🤖

## [1.1.2-patch.33.83] - 2026-02-06
### Fixed
- **MCP Container**: Changed Dockerfile CMD to keep MCP server container running continuously. 🐳

## [1.1.2-patch.33.82] - 2026-02-06
### Changed
- **MCP Configuration**: Configured MCP server to use pre-built Docker images from registry. 📦

## [1.1.2-patch.33.81] - 2026-02-06
### Added
- **MCP Server**: Added Model Context Protocol (MCP) server for multi-agent orchestration via Claude Desktop. 🤝

## [1.1.2-patch.33.80] - 2026-02-06
### Changed
- **Auto-Start Traffic**: Enabled automatic traffic generation on startup by default. 🚀

## [1.1.2-patch.33.79] - 2026-02-06
### Added
- **Live Streaming Logs**: Improved background contrast for Live Streaming Logs in light mode. ☀️
- **VyOS Sequence Display**: Enhanced sequence timeline with smart command labels and filtering capabilities. 🎯

## [1.1.2-patch.33.78] - 2026-02-05
### Removed
- **UI Cleanup**: Removed redundant Environment Discovery block from Configuration page. 🗑️

## [1.1.2-patch.33.77] - 2026-02-05
### Added
- **Compact Sequences UI**: Implemented compact VyOS sequences interface for better space utilization. 📐
- **Professional Terminology**: Finalized professional naming conventions across VyOS features. 📖
- **IoT Documentation**: Updated IoT generator documentation and tooling. 📚

## [1.1.2-patch.33.76] - 2026-02-04
### Fixed
- **VyOS Control**: Fixed a bug in `vyos_sdwan_ctl.py` where clearing combined QoS policies could fail due to incorrect argument handling. 🛠️🐛
- **Version Display**: Removed redundant 'v' prefix in version display across all modules. 🔢
### Changed
- **Script Refactoring**: Refactored `vyos_sdwan_ctl.py` for better CLI ergonomics, streamlined argument descriptions, and improved auto-detection logic for router versions. 🚀📝
- **VyOS Beta Warning**: Added a caution regarding VyOS Firewall automation. Still in **Beta** due to significant CLI disparities between legacy (1.4 2021/2022) and modern (1.5) releases. 🛡️⚠️
### Documentation
- **Version Backfill**: Added missing version entries to CHANGELOG and documentation updates.


## Earlier Versions

_For versions 1.1.2-patch.33.75 and earlier, please refer to the existing CHANGELOG.md file._

_Full version history continues with entries for v1.1.2-patch.33.75, v1.1.2-patch.33.71-74, v1.1.2-patch.33.65-70, and all earlier releases down to v1.0.0._

## [2.0.76] - 2026-09-28

### Added
- **Custom TCP Apps — EICAR curl URL**: Wizard now shows a copyable `curl -v http://<node-ip>:{port}/` command when `eicar_response` + `http_1_1` are selected. Explains that `stigix_tcp` mode requires binary handshake and won't work with raw curl. Live Incoming Sessions card also shows the curl URL when the listener is running in EICAR HTTP mode.

## [2.0.75] - 2026-09-28

### Added
- **Custom TCP Apps — EICAR probe frequency control**: `eicar_response` server mode now sends the EICAR string only periodically (default every **5 minutes**) instead of on every request. Between probes, the server returns a normal ACK to keep the session alive without flooding SASE/NGFW security logs. Minimum period: 1 minute.
- **Custom TCP Apps Wizard**: New **EICAR Probe Frequency** preset buttons (1 min / 2 min / 5 min / 10 min / 30 min) shown only when `eicar_response` mode is selected. Active preset highlighted in amber. Inline summary shows configured interval and explains the fallback ACK behavior.
