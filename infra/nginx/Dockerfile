# ─────────────────────────────────────────────────────────────────────────────
# EGX Portal — nginx reverse proxy image
# ─────────────────────────────────────────────────────────────────────────────
FROM nginx:1.27-alpine

# Copy our nginx configuration
COPY nginx.conf /etc/nginx/nginx.conf
COPY conf.d/ /etc/nginx/conf.d/

# Make sure required runtime dirs exist (cert mount point) and remove default
# site config that ships with the base image (we provide our own conf.d).
RUN rm -f /etc/nginx/conf.d/default.conf \
    && mkdir -p /etc/nginx/ssl /var/www/certbot

EXPOSE 80 443

# Healthcheck hits the public /health endpoint exposed on port 80
HEALTHCHECK --interval=30s --timeout=3s \
    CMD wget --quiet --tries=1 --spider http://localhost/health || exit 1

CMD ["nginx", "-g", "daemon off;"]
