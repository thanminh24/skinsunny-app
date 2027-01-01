# Deployment Guide

## Infrastructure Overview

```
yourdomain.com
    └── Cloudflare (DNS proxy + DDoS + SSL edge)
            └── VPS Host — <YOUR_SERVER_IP> (Ubuntu 22.04)
                    └── nginx (reverse proxy, port 80/443)
                            └── Docker Compose stack (port 5173 internal)
                                    ├── frontend   — nginx:alpine, port 5173→80
                                    ├── admin-portal — nginx:alpine, port 5174→80
                                    ├── backend    — FastAPI, port 8000 (internal)
                                    ├── db         — PostgreSQL 16, port 5432 (internal)
                                    └── ai-service — PyTorch + HuggingFace, port 8001 (internal)
```

## CI/CD Pipeline

Trigger: push or merge to release branch

```
GitHub Actions (ubuntu-latest)
  build job:
    ├── Build frontend image     → push ghcr.io/<YOUR_ORG>/skinsunny-frontend:latest + :<sha>
    ├── Build admin-portal image → push ghcr.io/<YOUR_ORG>/skinsunny-admin:latest + :<sha>
    ├── Build backend image      → push ghcr.io/<YOUR_ORG>/skinsunny-backend:latest + :<sha>
    └── Build ai-service image   → push ghcr.io/<YOUR_ORG>/skinsunny-ai:latest + :<sha>
  deploy job (needs: build):
    ├── SCP docker-compose.prod.yml → /opt/skinsunny/
    ├── SSH: docker compose pull (new images)
    ├── SSH: docker compose up -d --remove-orphans
    └── SSH: docker image prune (keep last 2 SHA tags per service)
```

Manual trigger: GitHub → Actions → Build & Deploy → Run workflow

## Server SSH Access

```bash
ssh -i ~/.ssh/your_deploy_key deploy@<YOUR_SERVER_IP>
# or with config:
ssh skinsunny
```

Local `~/.ssh/config`:
```
Host skinsunny
    HostName <YOUR_SERVER_IP>
    User deploy
    IdentityFile ~/.ssh/your_deploy_key
```

Root access: `ssh root@<YOUR_SERVER_IP>`

## GitHub Secrets Required

| Secret | Purpose |
|--------|---------|
| `HOSTINGER_HOST` | Production server IP or hostname (`<YOUR_SERVER_IP>`) |
| `HOSTINGER_USER` | Deploy SSH user (e.g., `deploy`) |
| `HOSTINGER_SSH_KEY` | Deploy private key (`~/.ssh/your_deploy_key`) |
| `GHCR_TOKEN` | GitHub PAT — scopes: `repo`, `read/write/delete:packages` |
| `GHCR_OWNER` | GitHub container registry owner (`<YOUR_GITHUB_ORG>`) |

## Production Files on Server

All secret environment files should be configured directly on the server host and never checked into git.

| File | Purpose |
|------|---------|
| `/opt/skinsunny/docker-compose.prod.yml` | Production compose (GHCR images) |
| `/opt/skinsunny/backend/.env` | Backend config with production database and API credentials |
| `/opt/skinsunny/.env` | `POSTGRES_PASSWORD`, `PRELOAD_HF_MODEL` |

## Health Monitoring

```bash
# All containers status
docker compose -f /opt/skinsunny/docker-compose.prod.yml ps

# RAM + CPU
free -h && docker stats --no-stream

# Disk
df -h /

# Backend logs
docker compose -f /opt/skinsunny/docker-compose.prod.yml logs --tail=50 backend

# AI service logs
docker compose -f /opt/skinsunny/docker-compose.prod.yml logs --tail=50 ai-service

# nginx status
systemctl status nginx --no-pager | head -5
```

Expected resource usage at idle:

| Container | RAM |
|-----------|-----|
| frontend | ~4 MB |
| admin-portal | ~4 MB |
| backend | ~90 MB |
| db | ~46 MB |
| ai-service (PRELOAD_HF_MODEL=true) | ~750 MB |
| **Total** | **~895 MB** of 8 GB |

## Rollback

```bash
# List available SHA tags
docker images ghcr.io/<YOUR_ORG>/skinsunny-backend

# Roll back backend to previous SHA
docker tag ghcr.io/<YOUR_ORG>/skinsunny-backend:<PREV_SHA> ghcr.io/<YOUR_ORG>/skinsunny-backend:latest
docker compose -f /opt/skinsunny/docker-compose.prod.yml up -d backend
# repeat for frontend and ai-service if needed
```

## SSL Certificate

Cert managed by certbot (Let's Encrypt). Auto-renews via systemd timer.

```bash
# Check cert expiry
certbot certificates

# Test auto-renewal
certbot renew --dry-run

# Manual renew if needed
certbot renew
systemctl reload nginx
```

Cloudflare SSL/TLS mode: **Full (strict)**

## Swap Space

2 GB swap configured at `/swapfile` — persists across reboots via `/etc/fstab`.

```bash
swapon --show    # verify swap is active
free -h          # check usage
```

## Database Backup

Daily automated backup via cron:

```bash
# Stored at /opt/backups/skinsunny-YYYYMMDD.sql.gz
# Keeps last 7 days

# Manual backup
docker exec skinsunny-db-1 pg_dump -U skinsunny skinsunny \
  | gzip > /opt/backups/skinsunny-manual-$(date +%Y%m%d-%H%M).sql.gz

# List backups
ls -lh /opt/backups/

# Restore from backup
gunzip -c /opt/backups/skinsunny-YYYYMMDD.sql.gz \
  | docker exec -i skinsunny-db-1 psql -U skinsunny skinsunny
```

## nginx Scanner Protection

`/etc/nginx/sites-available/skinsunny` blocks common probe paths before they reach Docker:

```nginx
location ~* ^(/\.env|/\.git|/swagger|/graphql|/wp-admin|/phpinfo|/api/\.env|/api/shared) {
    return 444;  # silent close — no response to scanner
}
```

Cloudflare Bot Fight Mode is also recommended.

## Cloudflare Settings

| Setting | Value |
|---------|-------|
| DNS A `@` | `<YOUR_SERVER_IP>` Proxied |
| DNS A `www` | `<YOUR_SERVER_IP>` Proxied |
| SSL/TLS mode | Full (strict) |
| Always Use HTTPS | On |
| Bot Fight Mode | On |
| Security Level | Medium |

## First-Time Server Setup (reference)

If the server ever needs to be reprovisioned from scratch:

```bash
# 1. Install Docker, nginx, certbot
curl -fsSL https://get.docker.com | sh
apt install -y nginx certbot python3-certbot-nginx ufw

# 2. Firewall
ufw allow OpenSSH && ufw allow 'Nginx Full' && ufw --force enable

# 3. nginx config
# Copy /etc/nginx/sites-available/skinsunny from this repo docs
ln -s /etc/nginx/sites-available/skinsunny /etc/nginx/sites-enabled/
rm /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx

# 4. SSL cert (after DNS propagates)
certbot --nginx -d yourdomain.com -d www.yourdomain.com

# 5. Project directory
mkdir -p /opt/skinsunny
chown -R deploy:deploy /opt/skinsunny

# 6. Swap
fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab

# 7. Deploy user SSH key
# Add ~/.ssh/your_deploy_key.pub to /home/deploy/.ssh/authorized_keys

# 8. First deploy
# Push/merge to release branch — GitHub Actions handles the rest
```
