# Instalacja na własnym serwerze firmy (Windows Server + Hyper-V)

Instrukcja dla informatyka. Po jej wykonaniu SPEDWOOD Smart Inspector działa w całości na serwerze firmy:
panel, widok obchodu dla telefonów, baza danych, konta użytkowników i zdjęcia. Nic nie zostaje w chmurze.

Czas: ok. 2–3 godziny (z czego większość to instalacja Ubuntu i budowanie aplikacji).

## Jak to jest zbudowane

```
Telefony / komputery w sieci firmy
        │  https://inspektor.twojafirma.pl   (jeden adres, port 443)
        ▼
Windows Server ── Hyper-V ── maszyna wirtualna Ubuntu 24.04 ── Docker
                                   ├─ gateway  (Caddy: HTTPS i rozdział ruchu)
                                   ├─ web      (panel i widok obchodu)
                                   ├─ db       (PostgreSQL 17)
                                   └─ auth, rest, realtime, storage (usługi Supabase)
Dane: /srv/spedwood  (ustawienia .env, baza, zdjęcia, kopie zapasowe)
```

Aplikacja nie działa bezpośrednio na Windows: Docker z bazą Supabase wymaga Linuksa, dlatego stawiamy małą
maszynę wirtualną. Dla użytkowników nie ma różnicy.

**Wymagania maszyny wirtualnej:** 4 rdzenie (min. 2), 8 GB RAM (min. 4 GB), dysk 100 GB (zdjęcia z obchodów rosną
o ok. 1–3 GB rocznie przy kilkudziesięciu obchodach dziennie), stały adres IP w sieci firmy.

## Krok 0. Trzy decyzje przed startem

1. **Adres aplikacji.** Najlepiej nazwa w firmowym DNS, np. `inspektor.twojafirma.pl` lub `inspektor.firma.local`.
   Może to być też sam adres IP (np. `192.168.1.50`), ale nazwę łatwiej później przenieść na inny serwer.
   **Adres trafia do kodów QR** – po wydrukowaniu etykiet nie należy go zmieniać.
2. **Certyfikat HTTPS** (bez HTTPS iPhone nie włączy aparatu do skanowania kodów):
   - `internal` – serwer sam wystawia certyfikat (własny urząd certyfikacji). Działa bez internetu.
     Każdy telefon i komputer musi raz zaufać temu urzędowi (instrukcja w kroku 6). **Zalecane na start.**
   - `files` – certyfikat firmowy (np. z firmowego CA w Active Directory albo kupiony). Pliki PEM: `cert.pem`
     (certyfikat z łańcuchem) i `key.pem` (klucz prywatny). Firmowe urządzenia zwykle już ufają firmowemu CA.
   - `acme` – darmowy certyfikat Let's Encrypt. Tylko gdy adres jest publiczny w internecie i porty 80/443
     są otwarte z zewnątrz na ten serwer.
3. **Dostęp spoza firmy.** Jeśli telefony mają działać tylko w firmowej sieci Wi-Fi – nic więcej. Jeśli także
   z zewnątrz (np. z innego zakładu) – zalecany VPN; alternatywnie przekierowanie portu 443 na routerze
   (wtedy dobrze użyć wariantu `acme` albo `files` z certyfikatem publicznym).

## Krok 1. Hyper-V i sieć (Windows Server)

W PowerShell **uruchomionym jako administrator** na Windows Server (2019, 2022 lub 2025):

```powershell
# 1a. Rola Hyper-V (serwer uruchomi się ponownie). Pomiń, jeśli Hyper-V już jest.
Install-WindowsFeature -Name Hyper-V -IncludeManagementTools -Restart

# 1b. Przełącznik wirtualny podłączony do firmowej sieci (nazwę karty sprawdź: Get-NetAdapter).
#     Pomiń, jeśli istnieje już przełącznik typu "External".
New-VMSwitch -Name "LAN" -NetAdapterName "Ethernet" -AllowManagementOS $true
```

Pobierz obraz **Ubuntu Server 24.04 LTS** (plik `ubuntu-24.04.x-live-server-amd64.iso`) ze strony
https://ubuntu.com/download/server i zapisz np. w `D:\ISO\`.

## Krok 2. Maszyna wirtualna

```powershell
$vm  = "spedwood"
$iso = "D:\ISO\ubuntu-24.04.3-live-server-amd64.iso"   # dokładna nazwa pobranego pliku
New-VM -Name $vm -Generation 2 -MemoryStartupBytes 8GB -SwitchName "LAN" `
       -NewVHDPath "D:\Hyper-V\$vm.vhdx" -NewVHDSizeBytes 100GB
Set-VMProcessor $vm -Count 4
Set-VMMemory    $vm -DynamicMemoryEnabled $false
# Ubuntu uruchamia się z bezpiecznym rozruchem tylko z tym szablonem:
Set-VMFirmware  $vm -SecureBootTemplate MicrosoftUEFICertificateAuthority
Add-VMDvdDrive  $vm -Path $iso
Set-VMFirmware  $vm -FirstBootDevice (Get-VMDvdDrive $vm)
# start razem z serwerem, poprawne wyłączenie przy restarcie Windows:
Set-VM $vm -AutomaticStartAction Start -AutomaticStartDelay 30 -AutomaticStopAction ShutDown
Start-VM $vm
vmconnect localhost $vm
```

W oknie maszyny zainstaluj Ubuntu (instalator tekstowy, wszystko domyślnie poza):
- **Network**: ustaw **stały adres IP** (Edit IPv4 → Manual: adres, maska np. `192.168.1.0/24`, brama, DNS firmy),
- **Storage**: cały dysk (domyślnie),
- **Profile**: nazwa użytkownika np. `admin` i mocne hasło,
- **SSH**: zaznacz **Install OpenSSH server**,
- nie zaznaczaj żadnych dodatkowych pakietów (Docker zainstalujemy niżej, nie przez „snap”).

Po instalacji: *Reboot Now* (gdyby maszyna znów startowała z płyty – w Hyper-V Manager → Settings → DVD Drive → None).
Dalsze kroki wygodniej robić przez SSH z komputera administratora: `ssh admin@192.168.1.50`
(Windows 10/11 ma polecenie `ssh` w PowerShell).

## Krok 3. Ubuntu: aktualizacje, strefa czasowa, Docker, zapora

```bash
sudo apt update && sudo apt -y full-upgrade
sudo timedatectl set-timezone Europe/Warsaw
# Docker z oficjalnego repozytorium Dockera (razem z "docker compose")
curl -fsSL https://get.docker.com | sudo sh
sudo docker run --rm hello-world          # test: ma się wypisać "Hello from Docker!"
# Zapora: tylko SSH i HTTP/HTTPS
sudo ufw allow OpenSSH && sudo ufw allow 80/tcp && sudo ufw allow 443/tcp && sudo ufw --force enable
sudo reboot
```

## Krok 4. Pobranie aplikacji

Repozytorium jest prywatne. Wybierz jeden sposób:

**A. git (zalecane – aktualizacje jednym poleceniem).** Właściciel repozytorium tworzy na GitHubie token tylko do
odczytu: *Settings → Developer settings → Fine-grained tokens → Generate new token*, *Repository access*: tylko
`spedwood-smart-inspector`, *Permissions → Contents: Read-only*. Następnie na serwerze:

```bash
sudo apt -y install git
sudo git clone https://github.com/askalecki-commits/spedwood-smart-inspector.git /opt/spedwood
#   Username: dowolny (np. spedwood), Password: wklej token
```

**B. ZIP.** Na GitHubie: *Code → Download ZIP*, skopiuj plik na serwer (np. WinSCP) i rozpakuj:
`sudo apt -y install unzip && sudo unzip spedwood-smart-inspector-main.zip -d /opt && sudo mv /opt/spedwood-smart-inspector-main /opt/spedwood`

## Krok 5. Instalacja

Dla wariantu `files` najpierw skopiuj certyfikat: `sudo mkdir -p /srv/spedwood/certs` i umieść tam `cert.pem`
oraz `key.pem`.

```bash
cd /opt/spedwood/deploy/selfhost
sudo ./spedwood.sh install
```

Skrypt zapyta o adres (krok 0) i wariant certyfikatu, sam wygeneruje hasła i klucze (plik `/srv/spedwood/.env`),
zbuduje aplikację (5–10 minut), uruchomi bazę, wgra jej strukturę i na końcu wypisze adres oraz – w wariancie
`internal` – link do certyfikatu dla telefonów.

> Chcesz od razu firmę DEMO do przetestowania? Uruchom instalację tak: `sudo DEMO_PASSWORD='min-12-znakow' ./spedwood.sh install`.
> Powstaną konta `<rola>@demo.spedwood.local` (np. `super.admin@demo.spedwood.local`) z tym hasłem.
> Przy przenoszeniu danych z chmury (krok 7) nie jest to potrzebne – konta przyjdą z chmury.

**Skopiuj plik `/srv/spedwood/.env` w bezpieczne miejsce** (np. menedżer haseł). Są w nim hasło bazy i klucze.

## Krok 6. Adres w sieci i zaufanie do certyfikatu

1. **DNS:** w firmowym DNS dodaj rekord A: `inspektor.twojafirma.pl` → stały adres IP maszyny
   (Active Directory: *DNS Manager → Forward Lookup Zones → strefa firmy → New Host (A or AAAA)*).
   Sprawdzenie z komputera w sieci: `ping inspektor.twojafirma.pl`.
2. **Tylko wariant `internal`** – każdy telefon i komputer raz instaluje certyfikat serwera:
   - **iPhone/iPad**: w **Safari** otwórz `http://inspektor.twojafirma.pl/spedwood-ca.crt` → *Zezwól* →
     *Ustawienia → Pobrano profil → Instaluj* (kod telefonu) → potem
     *Ustawienia → Ogólne → To urządzenie (Informacje) → Ustawienia zaufania certyfikatów* → włącz **Caddy Local Authority**.
   - **Android**: pobierz ten sam plik → *Ustawienia → Bezpieczeństwo → Więcej → Szyfrowanie i dane logowania →
     Zainstaluj certyfikat → Certyfikat CA* (nazwy menu różnią się między producentami).
   - **Komputery z Windows**: najprościej zasadą grupy (GPO) – plik `/srv/spedwood/certs/spedwood-ca.crt` do
     *Computer Configuration → Policies → Windows Settings → Security Settings → Public Key Policies → Trusted Root
     Certification Authorities*. Pojedynczo: dwuklik na pliku → *Zainstaluj certyfikat → Komputer lokalny → Zaufane
     główne urzędy certyfikacji*.
   - Telefony zarządzane przez MDM (Intune, Apple Business Manager itp.) – roześlij ten plik jako profil certyfikatu.

   Urząd certyfikacji jest ważny 10 lat; serwer sam odnawia certyfikat strony. Jest w kopii zapasowej (krok 8).
3. Otwórz `https://inspektor.twojafirma.pl` – ma się pojawić strona logowania, bez ostrzeżeń przeglądarki.

## Krok 7. Przeniesienie danych z chmury (obecna wersja na Vercel)

Przenosi wszystkie firmy, użytkowników (**z ich hasłami** – logują się tak jak dotąd), punkty, kody QR, obchody,
wyniki, niezgodności, instrukcje i zdjęcia. Chmura jest tylko odczytywana – nic tam nie jest zmieniane ani usuwane.

**Przygotowanie (5 minut, w przeglądarce):**
1. Vercel → projekt `spedwood-smart-inspector` → **Storage** → baza Supabase → **Open in Supabase**.
2. W Supabase: przycisk **Connect** (u góry) → zakładka *Direct* / *Connection string* → wybierz **Session pooler** →
   skopiuj adres `postgresql://postgres.<id>:[YOUR-PASSWORD]@aws-....pooler.supabase.com:5432/postgres`.
   Hasło bazy: w Vercel → *Settings → Environment Variables* → `POSTGRES_PASSWORD`, albo nadaj nowe w Supabase:
   *Project Settings → Database → Reset database password* (aplikacja na Vercelu ma wtedy stare hasło – robimy to
   i tak przy wyłączaniu chmury).
3. Supabase → *Project Settings → API Keys*: skopiuj **Project URL** (`https://<id>.supabase.co`) i klucz **secret**
   (`sb_secret_...`; w zakładce *Legacy* to `service_role`).

**Przeniesienie (najlepiej po zakończeniu zmiany, gdy nikt nie wykonuje obchodów):**

```bash
cd /opt/spedwood/deploy/selfhost
sudo ./spedwood.sh copy-from-cloud
# wklej po kolei: connection string (z hasłem), Project URL, klucz secret
```

Na końcu skrypt porównuje liczbę wierszy w każdej tabeli i liczbę plików po obu stronach i wypisuje
`OK – all tables and files copied`. Jeśli serwer miał już dane (np. DEMO), zapyta o potwierdzenie (`TAK`) – zostaną zastąpione.
Polecenie można powtórzyć (np. tuż przed ostatecznym przełączeniem) – za każdym razem kopiuje stan bieżący.

**Po przeniesieniu:**
- Wszyscy logują się ponownie (pod nowym adresem), tym samym loginem i hasłem.
- **Kody QR**: etykiety wydrukowane wcześniej wskazują adres z Vercela. Wydrukuj je ponownie z panelu
  (*Kody QR → zaznacz → Drukuj etykiety*) – nowe mają już adres firmowego serwera. Kody (tokeny) się nie zmieniają.
- Wersję w chmurze wyłącza się dopiero, gdy wszystko działa na serwerze (osobny krok, nie jest częścią tej instalacji).

## Krok 8. Kopie zapasowe

```bash
sudo /opt/spedwood/deploy/selfhost/spedwood.sh install-backup-cron   # codziennie o 02:30
sudo /opt/spedwood/deploy/selfhost/spedwood.sh backup                # ręcznie, od razu
```

Kopia to dwa pliki w `/srv/spedwood/backups`: `db-<data>.dump` (cała baza) i `files-<data>.tar.gz` (zdjęcia i
urząd certyfikacji HTTPS). Przechowywane 14 dni (`BACKUP_KEEP_DAYS` w `.env`). Zasada: kopia **poza maszyną
wirtualną**. Najprościej udział sieciowy Windows:

```bash
sudo apt -y install cifs-utils && sudo mkdir -p /mnt/kopie
echo 'username=kopie_spedwood
password=HASLO
domain=FIRMA' | sudo tee /root/.smb-kopie >/dev/null && sudo chmod 600 /root/.smb-kopie
echo '//serwer-plikow/Kopie/spedwood /mnt/kopie cifs credentials=/root/.smb-kopie,uid=0,gid=0,_netdev,nofail 0 0' | sudo tee -a /etc/fstab
sudo mount -a
# w /srv/spedwood/.env ustaw:  BACKUP_COPY_DIR=/mnt/kopie
```

Dodatkowo można kopiować całą maszynę wirtualną narzędziem *Windows Server Backup* lub posiadanym systemem kopii
(Veeam itp.).

**Odtworzenie z kopii** (zastępuje obecne dane):

```bash
cd /opt/spedwood/deploy/selfhost
sudo ./spedwood.sh restore /srv/spedwood/backups/db-20270115-023000.dump /srv/spedwood/backups/files-20270115-023000.tar.gz
```

Odtwarzaj kopię na tej samej wersji aplikacji, z której pochodzi (albo nowszej). Awaria całej maszyny: nowa maszyna
(kroki 2–4), skopiuj zachowany plik `.env` do `/srv/spedwood/.env`, rozpakuj z ostatniej kopii katalog urzędu
certyfikacji (`sudo tar -C /srv/spedwood -xzf files-....tar.gz caddy`), `sudo ./spedwood.sh install`, a potem
`restore` jak wyżej. Telefony nie muszą wtedy ponownie instalować certyfikatu.

## Krok 9. Aktualizacje

```bash
cd /opt/spedwood/deploy/selfhost
sudo ./spedwood.sh update
```

Robi kopię zapasową, pobiera nową wersję (`git pull`), buduje aplikację, wgrywa zmiany w bazie i uruchamia ponownie
(przerwa ok. minuty). Przy instalacji z ZIP: rozpakuj nową wersję w miejsce `/opt/spedwood` (dane są w
`/srv/spedwood`, więc nic nie ginie) i uruchom to samo polecenie.

## Codzienna obsługa

| Polecenie (w `/opt/spedwood/deploy/selfhost`, z `sudo`) | Co robi |
|---|---|
| `./spedwood.sh status` | stan usług (wszystkie powinny być `Up`, przy części `healthy`) |
| `./spedwood.sh logs` / `./spedwood.sh logs web` | dziennik (wyjście: Ctrl+C) |
| `./spedwood.sh restart` | ponowne uruchomienie wszystkiego |
| `./spedwood.sh ca` | gdzie jest certyfikat dla telefonów |
| `df -h /srv` | wolne miejsce na dysku (zdjęcia) |

Usługi startują same po restarcie maszyny i Windows Server.

**Typowe problemy**
- *Telefon: „To połączenie nie jest prywatne”* – certyfikat nie zainstalowany albo nie włączone pełne zaufanie (krok 6.2).
- *Strona nie otwiera się z telefonu, a z serwera tak* – DNS (telefon w Wi-Fi gościnnym?) albo zapora między sieciami.
- *Skaner QR nie włącza aparatu* – strona otwarta przez `http://` albo bez zaufanego certyfikatu; tylko `https://`.
- *Brak miejsca na dysku* – powiększ dysk maszyny w Hyper-V (*Edit Disk → Expand*), potem w Ubuntu:
  `sudo growpart /dev/sda 3 && sudo pvresize /dev/sda3 && sudo lvextend -r -l +100%FREE /dev/ubuntu-vg/ubuntu-lv`.

## Bezpieczeństwo

- Na zewnątrz maszyny otwarte są tylko porty 80 i 443 (oraz 22 do administracji – można ograniczyć do sieci IT:
  `sudo ufw delete allow OpenSSH && sudo ufw allow from 192.168.10.0/24 to any port 22`).
  Baza danych nie jest dostępna z sieci.
- Konta zakładają wyłącznie administratorzy w panelu; samodzielna rejestracja jest wyłączona.
- Aplikacja nie wysyła e-maili ani nie potrzebuje internetu do pracy (internet potrzebny do instalacji i aktualizacji).
- Asystent AI jest domyślnie wyłączony (wymaga klucza dostawcy AI w `.env`: `AI_GATEWAY_MODEL`, `AI_GATEWAY_API_KEY`).

## Co zostało sprawdzone, a czego nie

Sprawdzone w środowisku testowym (Linux + Docker, 2026-12-17): instalacja od zera skryptem `install`, test
end-to-end aplikacji przez HTTPS z certyfikatem `internal` (obchód, synchronizacja, zdjęcie, niezgodność, instrukcje,
PDF, kody QR, wszystkie ekrany panelu, odmowy dla pracownika), logowanie w przeglądarce w emulacji iPhone'a,
odświeżanie na żywo (realtime), kopia → uszkodzenie danych → odtworzenie, przeniesienie danych z drugiej instalacji
Supabase (symulacja chmury, nowsza wersja Postgresa) z zachowaniem haseł i zdjęć.

**Nie sprawdzone:** Hyper-V i Windows Server (kroki 1–3), firmowa sieć, DNS i certyfikat firmowy (`files`),
Let's Encrypt (`acme`), instalacja certyfikatu na fizycznym iPhonie, przeniesienie z prawdziwego projektu w chmurze
(test odbył się na lokalnej kopii z tymi samymi migracjami) oraz polecenie `update` w całości (jego części – kopia,
budowa, migracje, start – były testowane osobno).
