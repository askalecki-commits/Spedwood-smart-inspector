#!/usr/bin/env bash
# SPEDWOOD Smart Inspector – installation and maintenance on your own server (Ubuntu + Docker).
#
#   sudo ./spedwood.sh install                 first installation (asks for the address, generates keys)
#   sudo ./spedwood.sh status | logs [service] | start | stop | restart
#   sudo ./spedwood.sh backup                  database + photos -> $SPEDWOOD_HOME/backups
#   sudo ./spedwood.sh restore <db.dump> <files.tar.gz>
#   sudo ./spedwood.sh update                  backup, git pull, rebuild, migrations, restart
#   sudo ./spedwood.sh copy-from-cloud         move data and photos from Supabase Cloud (Vercel version)
#   sudo ./spedwood.sh install-backup-cron     nightly backup at 02:30
#   sudo ./spedwood.sh ca                      where the HTTPS certificate of the internal CA is
#
# Settings, data and backups live in SPEDWOOD_HOME (default /srv/spedwood), NOT in this code folder,
# so the code can be replaced (git pull / new ZIP) without touching data.
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SPEDWOOD_HOME="${SPEDWOOD_HOME:-/srv/spedwood}"
ENV_FILE="$SPEDWOOD_HOME/.env"

say() { printf '\n\033[1m== %s\033[0m\n' "$*"; }
die() { printf '\033[31mBŁĄD: %s\033[0m\n' "$*" >&2; exit 1; }

dc() { docker compose -f "$HERE/docker-compose.yml" --env-file "$ENV_FILE" "$@"; }

need_env() { [ -f "$ENV_FILE" ] || die "Brak $ENV_FILE – najpierw: sudo ./spedwood.sh install"; }

env_get() { grep -E "^$1=" "$ENV_FILE" | tail -1 | cut -d= -f2-; }

rand_hex() { openssl rand -hex "$1"; }

b64url() { openssl base64 -A | tr '+/' '-_' | tr -d '='; }

# HS256 JWT for the Supabase API keys (role anon / service_role), valid 10 years
make_jwt() {
  local role="$1" secret="$2" now exp h p s
  now=$(date +%s); exp=$((now + 10 * 365 * 24 * 3600))
  h=$(printf '%s' '{"alg":"HS256","typ":"JWT"}' | b64url)
  p=$(printf '{"role":"%s","iss":"supabase","iat":%s,"exp":%s}' "$role" "$now" "$exp" | b64url)
  s=$(printf '%s' "$h.$p" | openssl dgst -sha256 -hmac "$secret" -binary | b64url)
  printf '%s.%s.%s' "$h" "$p" "$s"
}

wait_healthy() {
  local svc="$1" i
  for i in $(seq 1 90); do
    if [ "$(docker inspect -f '{{.State.Health.Status}}' "$(dc ps -q "$svc")" 2>/dev/null)" = "healthy" ]; then return 0; fi
    sleep 2
  done
  dc logs --tail 50 "$svc"; die "usługa $svc nie wystartowała"
}

start_backend() {
  dc up -d db auth rest realtime storage gateway
  for s in db auth rest storage; do wait_healthy "$s"; done
}

migrate() {
  say "Migracje bazy danych"
  dc --profile tools run --rm --no-deps tools node apps/web/scripts/deploy-db.mjs
}

export_ca() {
  local ca="$SPEDWOOD_HOME/caddy/caddy/pki/authorities/local/root.crt"
  if [ "$(env_get TLS_MODE)" = "internal" ]; then
    for _ in $(seq 1 30); do [ -f "$ca" ] && break; sleep 1; done
    if [ -f "$ca" ]; then
      cp "$ca" "$SPEDWOOD_HOME/certs/spedwood-ca.crt"
      echo "Certyfikat urzędu (CA) do zainstalowania na telefonach/komputerach:"
      echo "  plik:  $SPEDWOOD_HOME/certs/spedwood-ca.crt"
      echo "  link:  http://$(env_get DOMAIN)$( [ "$(env_get HTTP_PORT)" != "80" ] && echo ":$(env_get HTTP_PORT)")/spedwood-ca.crt"
    else
      echo "Certyfikat CA jeszcze nie powstał – Caddy tworzy go przy pierwszym połączeniu HTTPS. Uruchom później: sudo ./spedwood.sh ca"
    fi
  fi
}

cmd_install() {
  command -v docker >/dev/null || die "Docker nie jest zainstalowany (instrukcja: docs/SELF_HOSTING.md, krok 3)."
  docker compose version >/dev/null 2>&1 || die "Brak 'docker compose' (plugin compose)."
  mkdir -p "$SPEDWOOD_HOME"/{db,storage,caddy,certs,backups}
  chmod 700 "$SPEDWOOD_HOME"

  if [ ! -f "$ENV_FILE" ]; then
    say "Konfiguracja"
    local domain="${DOMAIN:-}" tls="${TLS_MODE:-}" email="${ACME_EMAIL:-}" demo="${DEMO_PASSWORD:-}"
    local http_port="${HTTP_PORT:-80}" https_port="${HTTPS_PORT:-443}"
    if [ -z "$domain" ]; then read -rp "Adres serwera (np. inspektor.spedwood.pl albo 192.168.1.50): " domain; fi
    [[ "$domain" =~ ^[A-Za-z0-9.-]+$ ]] || die "Nieprawidłowy adres: $domain"
    if [ -z "$tls" ]; then
      echo "Certyfikat HTTPS:"
      echo "  1) internal – własny urząd certyfikacji serwera (sieć firmowa; certyfikat trzeba raz zainstalować na telefonach)"
      echo "  2) files    – certyfikat firmowy (pliki cert.pem i key.pem w $SPEDWOOD_HOME/certs)"
      echo "  3) acme     – Let's Encrypt (adres publiczny w internecie, porty 80/443 otwarte z zewnątrz)"
      read -rp "Wybierz 1/2/3 [1]: " t
      case "${t:-1}" in 1) tls=internal ;; 2) tls=files ;; 3) tls=acme ;; *) die "zły wybór" ;; esac
    fi
    [[ "$tls" =~ ^(internal|files|acme)$ ]] || die "TLS_MODE musi być internal, files albo acme"
    if [ "$tls" = acme ] && [ -z "$email" ]; then read -rp "E-mail administratora (powiadomienia Let's Encrypt): " email; fi
    local public_url="https://$domain"; [ "$https_port" != "443" ] && public_url="$public_url:$https_port"
    local jwt; jwt=$(rand_hex 32)
    umask 077
    cat > "$ENV_FILE" <<EOF
# SPEDWOOD Smart Inspector – settings of this server. Keep a copy in a safe place (password manager).
# Generated by spedwood.sh install on $(date -Iseconds).
DATA_DIR=$SPEDWOOD_HOME
DOMAIN=$domain
PUBLIC_URL=$public_url
HTTP_PORT=$http_port
HTTPS_PORT=$https_port
TLS_MODE=$tls
ACME_EMAIL=$email
POSTGRES_PASSWORD=$(rand_hex 24)
JWT_SECRET=$jwt
ANON_KEY=$(make_jwt anon "$jwt")
SERVICE_ROLE_KEY=$(make_jwt service_role "$jwt")
SECRET_KEY_BASE=$(rand_hex 32)
REALTIME_DB_ENC_KEY=$(rand_hex 8)
# Demo company + demo accounts (<role>@demo.spedwood.local) with this password; leave empty for none.
DEMO_PASSWORD=$demo
BACKUP_KEEP_DAYS=14
# Optional extra copy of every backup (e.g. a mounted Windows share): BACKUP_COPY_DIR=/mnt/kopie
BACKUP_COPY_DIR=
EOF
    echo "Zapisano $ENV_FILE"
  else
    echo "Używam istniejących ustawień: $ENV_FILE"
  fi
  if [ "$(env_get TLS_MODE)" = files ]; then
    [ -f "$SPEDWOOD_HOME/certs/cert.pem" ] && [ -f "$SPEDWOOD_HOME/certs/key.pem" ] \
      || die "Brak $SPEDWOOD_HOME/certs/cert.pem i key.pem (certyfikat firmowy w formacie PEM)."
  fi

  if [ "${SPEDWOOD_SKIP_BUILD:-}" != 1 ]; then
    say "Budowanie aplikacji (kilka minut)"
    dc --profile tools build web tools
  fi
  say "Uruchamianie bazy i usług"
  start_backend
  migrate
  say "Uruchamianie panelu"
  dc up -d web
  wait_healthy web
  # first HTTPS request makes Caddy issue the certificate (and its internal CA)
  curl -sk -o /dev/null --resolve "$(env_get DOMAIN):$(env_get HTTPS_PORT):127.0.0.1" "$(env_get PUBLIC_URL)/login" || true
  export_ca
  say "Gotowe: $(env_get PUBLIC_URL)"
  if [ -n "$(env_get DEMO_PASSWORD)" ]; then echo "Konto administratora DEMO: super.admin@demo.spedwood.local (hasło = DEMO_PASSWORD z $ENV_FILE)"; fi
}

cmd_backup() {
  need_env
  local ts dir keep copy
  ts=$(date +%Y%m%d-%H%M%S); dir="$SPEDWOOD_HOME/backups"; keep=$(env_get BACKUP_KEEP_DAYS); copy=$(env_get BACKUP_COPY_DIR)
  mkdir -p "$dir"
  say "Kopia bazy danych"
  dc exec -T db pg_dump -U supabase_admin -h localhost -d postgres -Fc > "$dir/db-$ts.dump.part"
  mv "$dir/db-$ts.dump.part" "$dir/db-$ts.dump"
  say "Kopia zdjęć i plików (oraz urzędu certyfikacji HTTPS)"
  # exit code 1 = a file changed while being read (e.g. a photo uploaded right now) – the archive is still usable
  tar -C "$SPEDWOOD_HOME" --warning=no-file-changed -czf "$dir/files-$ts.tar.gz.part" storage caddy || [ $? -eq 1 ]
  mv "$dir/files-$ts.tar.gz.part" "$dir/files-$ts.tar.gz"
  find "$dir" -maxdepth 1 -name 'db-*.dump' -mtime +"${keep:-14}" -delete
  find "$dir" -maxdepth 1 -name 'files-*.tar.gz' -mtime +"${keep:-14}" -delete
  if [ -n "$copy" ]; then
    if [ -d "$copy" ]; then cp "$dir/db-$ts.dump" "$dir/files-$ts.tar.gz" "$copy/" && echo "Skopiowano też do $copy";
    else echo "UWAGA: katalog BACKUP_COPY_DIR=$copy nie istnieje – kopia została tylko lokalnie" >&2; fi
  fi
  ls -lh "$dir/db-$ts.dump" "$dir/files-$ts.tar.gz"
}

cmd_restore() {
  need_env
  local dump="${1:-}" files="${2:-}" yes="${3:-}"
  [ -f "$dump" ] && [ -f "$files" ] || die "Użycie: sudo ./spedwood.sh restore <db-....dump> <files-....tar.gz> [--yes]"
  if [ "$yes" != "--yes" ]; then
    read -rp "Przywrócenie ZASTĄPI obecne dane danymi z kopii. Wpisz TAK, aby kontynuować: " a
    [ "$a" = "TAK" ] || die "przerwano"
  fi
  dump="$(cd "$(dirname "$dump")" && pwd)/$(basename "$dump")"; files="$(cd "$(dirname "$files")" && pwd)/$(basename "$files")"
  say "Zatrzymanie panelu"
  dc stop web
  start_backend
  migrate
  say "Przywracanie bazy danych"
  local c; c=$(dc ps -q db)
  docker cp "$dump" "$c:/tmp/restore.dump"
  dc exec -T db sh -ec 'pg_restore -l /tmp/restore.dump \
    | grep -E "(TABLE DATA|SEQUENCE SET) (public|auth|storage) " \
    | grep -vE "TABLE DATA (auth schema_migrations|storage migrations) " > /tmp/restore.list'
  dc exec -T db psql -v ON_ERROR_STOP=1 -U supabase_admin -h localhost -d postgres -q < "$HERE/db/truncate-data.sql"
  dc exec -T db pg_restore -U supabase_admin -h localhost -d postgres --data-only --disable-triggers --exit-on-error \
    -L /tmp/restore.list /tmp/restore.dump
  dc exec -T db rm -f /tmp/restore.dump /tmp/restore.list
  say "Przywracanie zdjęć i plików"
  dc stop storage
  rm -rf "$SPEDWOOD_HOME/storage.old"; mv "$SPEDWOOD_HOME/storage" "$SPEDWOOD_HOME/storage.old"
  tar -C "$SPEDWOOD_HOME" -xzf "$files" storage
  rm -rf "$SPEDWOOD_HOME/storage.old"
  dc up -d
  wait_healthy web
  say "Przywrócono dane z kopii"
}

cmd_update() {
  need_env
  say "Kopia zapasowa przed aktualizacją"
  cmd_backup
  if git -C "$HERE" rev-parse --git-dir >/dev/null 2>&1; then
    say "Pobieranie nowej wersji (git pull)"
    git -C "$HERE" pull --ff-only
  else
    echo "Folder bez git – zakładam, że nowa wersja (ZIP) jest już rozpakowana w $HERE/../.."
  fi
  say "Budowanie"
  dc --profile tools build --pull web tools
  start_backend
  migrate
  dc up -d --remove-orphans
  wait_healthy web
  say "Zaktualizowano: $(env_get PUBLIC_URL)"
}

cmd_copy_from_cloud() {
  need_env
  local src_db="${SOURCE_DB_URL:-}" src_url="${SOURCE_SUPABASE_URL:-}" src_key="${SOURCE_SECRET_KEY:-}"
  if [ -z "$src_db" ]; then read -rp "Connection string bazy w chmurze (Session pooler, postgresql://...): " src_db; fi
  if [ -z "$src_url" ]; then read -rp "Adres projektu Supabase (https://....supabase.co): " src_url; fi
  if [ -z "$src_key" ]; then read -rsp "Klucz secret / service_role projektu w chmurze: " src_key; echo; fi
  start_backend
  migrate
  dc stop web
  SOURCE_DB_URL="$src_db" SOURCE_SUPABASE_URL="$src_url" SOURCE_SECRET_KEY="$src_key" \
    dc --profile tools run --rm --no-deps -e SOURCE_DB_URL -e SOURCE_SUPABASE_URL -e SOURCE_SECRET_KEY \
    tools node tools/copy-from-cloud.mjs "$@"
  dc up -d web
  wait_healthy web
  say "Dane przeniesione. Pracownicy logują się tym samym loginem i hasłem pod adresem $(env_get PUBLIC_URL)"
}

cmd_install_backup_cron() {
  need_env
  local f=/etc/cron.d/spedwood-backup
  printf 'SHELL=/bin/bash\n30 2 * * * root SPEDWOOD_HOME=%s %s backup >> /var/log/spedwood-backup.log 2>&1\n' "$SPEDWOOD_HOME" "$HERE/spedwood.sh" > "$f"
  chmod 644 "$f"
  echo "Kopia zapasowa codziennie o 02:30 ($f). Log: /var/log/spedwood-backup.log"
}

case "${1:-}" in
  install) cmd_install ;;
  start) need_env; dc up -d ;;
  stop) need_env; dc stop ;;
  restart) need_env; dc restart ;;
  status) need_env; dc ps ;;
  logs) need_env; shift; dc logs --tail 200 -f "$@" ;;
  migrate) need_env; migrate ;;
  backup) cmd_backup ;;
  restore) shift; cmd_restore "$@" ;;
  update) cmd_update ;;
  copy-from-cloud) shift; cmd_copy_from_cloud "$@" ;;
  install-backup-cron) cmd_install_backup_cron ;;
  ca) need_env; export_ca ;;
  *) sed -n '2,14p' "$0"; exit 1 ;;
esac
